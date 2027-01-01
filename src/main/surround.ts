import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { SurroundState } from '../shared/types'
import { onBox } from './power'

// 5.1 sound over HDMI. SteamOS opens a TV's sound as stereo even where the TV takes more, so a film's
// DTS or Dolby 5.1 was mixed down to two speakers. Switched to the card's surround profile, mpv (which
// decodes DTS, DTS-HD, Dolby Digital and TrueHD itself) and games send all six channels, uncompressed.
//
// Not passthrough (the original DTS or Dolby stream sent to the TV): that needs the output to itself,
// and SteamOS's speech-dispatcher keeps a silent stream linked to it always, so WirePlumber refuses it.

const exec = promisify(execFile)

/** What's used of `pactl -f json list cards`. */
export interface Card {
  name: string
  active_profile: string
  profiles: Record<string, { available?: boolean | number }>
}

interface Output {
  card: string
  stereo: string
  surround: string
  on: boolean
}

const HDMI = /^output:hdmi-(stereo|surround|surround71)(-extra\d+)?$/

/** The HDMI output `sink` is on, if its card can play both stereo and surround there: 7.1 where the TV takes it, else 5.1. */
export function surroundOutput(cards: Card[], sink: string): Output | null {
  const card = cards.find((c) => sink.startsWith(`${c.name.replace(/^alsa_card\./, 'alsa_output.')}.`))
  const now = card && HDMI.exec(card.active_profile)
  if (!card || !now) return null
  const port = now[2] ?? ''
  const has = (kind: string): string | undefined => {
    const name = `output:hdmi-${kind}${port}`
    return card.profiles[name]?.available ? name : undefined
  }
  const stereo = has('stereo')
  const surround = has('surround71') ?? has('surround')
  return stereo && surround ? { card: card.name, stereo, surround, on: now[1] !== 'stereo' } : null
}

async function output(): Promise<Output | null> {
  if (!onBox()) return null
  try {
    const [cards, sink] = await Promise.all([exec('pactl', ['-f', 'json', 'list', 'cards'], { maxBuffer: 8 << 20 }), exec('pactl', ['get-default-sink'])])
    return surroundOutput(JSON.parse(cards.stdout) as Card[], sink.stdout.trim())
  } catch (err) {
    console.error('steamtv: surround sound:', err)
    return null
  }
}

/** Whether the TV's sound is going out in surround now; 'none' where it can't. */
export async function surroundState(): Promise<SurroundState> {
  const out = await output()
  return out ? (out.on ? 'on' : 'off') : 'none'
}

/** Switches the TV's sound to surround or back to stereo, at the volume it was; how it ended up. */
export async function setSurround(on: boolean): Promise<SurroundState> {
  const out = await output()
  if (!out) return 'none'
  if (out.on !== on) {
    const volume = await exec('pactl', ['get-sink-volume', '@DEFAULT_SINK@']).then(({ stdout }) => /(\d+)%/.exec(stdout)?.[1], () => undefined)
    await exec('pactl', ['set-card-profile', out.card, on ? out.surround : out.stereo])
    if (volume) await exec('pactl', ['set-sink-volume', '@DEFAULT_SINK@', `${volume}%`]).catch(() => undefined)
  }
  return surroundState()
}
