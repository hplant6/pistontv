import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { PassthroughState } from '../../shared/types'
import { onBox } from '../power'

// Passthrough: a film's DTS or Dolby soundtrack sent to the TV or receiver as it is, for that to decode
// (Atmos and DTS:X with it, where they're in the film), rather than decoded here (surround.ts).
//
// Such a stream needs the output to itself, or WirePlumber refuses it. Two things are always linked there: a
// silent stream SteamOS's speech-dispatcher keeps (sd_dummy) and pistonTV's own sounds. Both are moved to an
// output that goes nowhere for as long as the film plays. Steam's menu sounds hold on to it too, for some
// seconds after each; a film then starts with decoded sound and changes over once they've let go.
// (That the silent stream is what's in the way on SteamOS: slaapliedje, ValveSoftware/SteamOS issue 989.)

const exec = promisify(execFile)
type Run = (command: string, args: string[]) => Promise<string>
const runIt: Run = async (command, args) => (await exec(command, args, { maxBuffer: 8 << 20, timeout: 5000 })).stdout

const ASIDE = 'pistontv_aside'
/** Streams that can be moved out of the way unheard, by their program: SteamOS's silent one, and pistonTV. */
const MOVABLE = /^(sd_dummy|vaportv|steamtv|pistontv|electron)$/

/** PipeWire's names for what the output takes (from the TV or receiver itself) → mpv's. */
const CODECS: Record<string, { mpv: string; name: string }> = {
  AC3: { mpv: 'ac3', name: 'Dolby Digital' },
  EAC3: { mpv: 'eac3', name: 'Dolby Digital Plus' },
  TrueHD: { mpv: 'truehd', name: 'Dolby TrueHD' },
  DTS: { mpv: 'dts', name: 'DTS' },
  'DTS-HD': { mpv: 'dts-hd', name: 'DTS-HD' }
}

interface Sink {
  index: number
  name: string
  properties?: Record<string, string>
}
interface SinkInput {
  index: number
  sink: number
  properties?: Record<string, string>
}

/** The formats `sink` takes untouched, of those a film can have. */
export function codecsOf(sink: Sink | undefined): (keyof typeof CODECS)[] {
  const listed = sink?.properties?.['iec958.codecs'] ?? ''
  return Object.keys(CODECS).filter((codec) => new RegExp(`"${codec}"`).test(listed))
}

/** What else is on `sink`: streams that can be moved aside, and how many can't (mpv's own don't count). */
export function streamsOn(sink: number, inputs: SinkInput[]): { movable: SinkInput[]; others: number } {
  const on = inputs.filter((input) => input.sink === sink && !/mpv/i.test(`${input.properties?.['application.process.binary'] ?? ''} ${input.properties?.['application.name'] ?? ''}`))
  const movable = on.filter((input) => MOVABLE.test(input.properties?.['application.process.binary'] ?? ''))
  return { movable, others: on.length - movable.length }
}

async function defaultSink(run: Run): Promise<Sink | undefined> {
  const [sinks, name] = await Promise.all([run('pactl', ['-f', 'json', 'list', 'sinks']), run('pactl', ['get-default-sink'])])
  return (JSON.parse(sinks) as Sink[]).find((sink) => sink.name === name.trim())
}

/** What the TV or receiver takes untouched now, by name; 'none' where there's nothing. */
export async function passthroughState(): Promise<PassthroughState> {
  if (!onBox()) return 'none'
  try {
    const names = codecsOf(await defaultSink(runIt)).map((codec) => CODECS[codec].name)
    return names.length ? names : 'none'
  } catch {
    return 'none'
  }
}

export interface Passthrough {
  /** mpv's --audio-spdif list. */
  codecs: string
  /** Moves aside what can be; whether the output is now free for a film. */
  clear: () => Promise<boolean>
  /** Puts everything back. */
  restore: () => Promise<void>
}

/** Takes away the silent output if a crash left it behind (whatever was on it goes back to the TV). */
export async function clearPassthroughLeftovers(run: Run = runIt): Promise<void> {
  const modules = await run('pactl', ['list', 'modules', 'short'])
  for (const line of modules.split('\n')) if (line.includes(`sink_name=${ASIDE}`)) await run('pactl', ['unload-module', line.split('\t')[0]])
}

/** Ready to send a film's sound untouched, or null where the TV or receiver takes none of the formats. */
export async function passthroughReady(log: (line: string) => void, run: Run = runIt): Promise<Passthrough | null> {
  const sink = await defaultSink(run).catch(() => undefined)
  const codecs = codecsOf(sink)
  if (!sink || !codecs.length) return null
  let module: string | null = null
  const moved = new Map<number, string>()
  let over = false

  const clear = async (): Promise<boolean> => {
    if (over) return false
    const { movable } = streamsOn(sink.index, JSON.parse(await run('pactl', ['-f', 'json', 'list', 'sink-inputs'])) as SinkInput[])
    if (movable.length) {
      module ??= (await run('pactl', ['load-module', 'module-null-sink', `sink_name=${ASIDE}`, 'sink_properties=device.description=pistonTV-silent'])).trim()
      for (const input of movable) {
        await run('pactl', ['move-sink-input', String(input.index), ASIDE])
        const id = input.properties?.['object.id']
        if (id) moved.set(input.index, id)
      }
    }
    // Looked at again, as a move can be refused and something else may have begun.
    const now = streamsOn(sink.index, JSON.parse(await run('pactl', ['-f', 'json', 'list', 'sink-inputs'])) as SinkInput[])
    return now.movable.length + now.others === 0
  }

  return {
    codecs: codecs.map((codec) => CODECS[codec].mpv).join(','),
    clear: () =>
      clear().catch((err) => {
        log(`passthrough: couldn't free the output: ${err}`)
        return false
      }),
    restore: async () => {
      over = true
      // Their place is forgotten, rather than set to the TV's output: they follow whichever is in use, as before.
      for (const id of moved.values()) for (const key of ['target.object', 'target.node']) await run('pw-metadata', ['-d', id, key]).catch(() => undefined)
      if (module) await run('pactl', ['unload-module', module]).catch((err) => log(`passthrough: couldn't put the sound back: ${err}`))
      module = null
      moved.clear()
    }
  }
}

/** How long a film may stand still with its sound passed through before it's decoded here instead. */
const STALLED_MS = 5000
const RETRY_MS = 2000

export interface PassthroughFilm {
  /** mpv's sound: passed through (the codecs), or decoded (''). */
  set: (codecs: string) => void
  /** Where the film is, or null while it's paused or loading. */
  position: () => number | null
  /** It's being passed through now, and the volume is the TV's. */
  onPassing: () => void
  log: (line: string) => void
}

/** Sees a film through: changes over to passthrough once the output's free, and back for good if the film then stands still. */
export function passthroughWatch(parts: Pick<Passthrough, 'codecs' | 'clear'>, film: PassthroughFilm, passing: boolean): { stop: () => void } {
  let given = false
  let last: number | null = null
  let since = Date.now()
  let tried = Date.now()
  let busy = false
  let stopped = false
  const look = async (): Promise<void> => {
    if (busy || given || stopped) return
    const at = film.position()
    if (passing) {
      if (at === null || at !== last) {
        last = at
        since = Date.now()
      } else if (Date.now() - since >= STALLED_MS) {
        given = true
        film.log('passthrough: the film stood still; decoding its sound here instead')
        film.set('')
      }
      return
    }
    if (at === null || Date.now() - tried < RETRY_MS) return
    tried = Date.now()
    busy = true
    const free = await parts.clear()
    busy = false
    if (!free || stopped) return
    passing = true
    since = Date.now()
    film.log('passthrough: the output is free; changing over')
    film.set(parts.codecs)
    film.onPassing()
  }
  const timer = setInterval(() => void look(), 500)
  return {
    stop: () => {
      stopped = true
      clearInterval(timer)
    }
  }
}
