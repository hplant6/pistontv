import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import type { Config } from '../config'
import { mameCommand } from './cartridges'
import { cleanNoIntroTitle, type DiscGame } from './discs'
import { romRoot } from './emudeck'
import { gameDisks } from './x68000'

// The Acorn Atom, in MAME. It starts nothing by itself: a disk's program is typed for (*RUN"NAME"), and a tape's is
// taken off the tape and put straight into its memory, as an .atm, which MAME starts.

const DATA = join(homedir(), '.local', 'share', 'steamtv', 'atom')

/** The kinds of file, the best first; a game often comes as several of them. */
const KINDS = ['dsk', 'atm', 'tap', 'uef', 'zip']
const kind = (file: string): number => KINDS.indexOf(/\.([^.]+)$/.exec(file)?.[1].toLowerCase() ?? '')
/** MAME's own ROMs for the computer and its disk drive, beside its games. */
const MACHINE = /^atom(_\w+|bbc)?\.zip$/i

/** One of each game, whatever it comes as: its disk, else its tape. */
export async function atomGames(root: string, platform: string): Promise<DiscGame[]> {
  const best = new Map<string, string>()
  const files = (await readdir(root).catch(() => [] as string[])).filter((file) => kind(file) >= 0 && !MACHINE.test(file))
  for (const file of files.sort((a, b) => kind(a) - kind(b) || a.localeCompare(b))) {
    const title = cleanNoIntroTitle(file)
    if (![...best.keys()].some((known) => known.toLowerCase() === title.toLowerCase())) best.set(title, file)
  }
  return [...best]
    .map(([title, file]) => ({ id: `${platform}:${file}`, title, path: join(root, file), discs: [join(root, file)] }))
    .sort((a, b) => a.title.localeCompare(b.title))
}

/** Where the BASIC's RUN is: what a BASIC program is saved to start at. */
const RUN = 0xce86
/** A BASIC program saved plainly: loaded, not started. */
const PLAIN = 0xc2b2

/** The program a disk starts with, from its catalogue: "runme", "LOADER" or "...RUN" by name, else its first in BASIC. */
export function atomDiskStart(disk: Buffer): string | undefined {
  if (disk.length < 512) return undefined
  const files = Array.from({ length: Math.min(31, disk[0x105] >> 3) }, (_, i) => ({
    name: disk.toString('latin1', 8 + i * 8, 15 + i * 8).trim(),
    start: disk.readUInt16LE(0x100 + 10 + i * 8)
  }))
  const named = (name: RegExp): (typeof files)[number] | undefined => files.find((file) => name.test(file.name))
  return (named(/^runme$/i) ?? named(/^loader$/i) ?? named(/RUN$/i) ?? files.find((file) => file.start === RUN) ?? files[0])?.name
}

interface Part {
  name: string
  load: number
  start: number
  data: Buffer
}

/** A .tap's programs: each a name, its three addresses and its bytes, as an .atm's one. */
function tapParts(tape: Buffer): Part[] {
  const parts: Part[] = []
  for (let at = 0; at + 22 <= tape.length; ) {
    const size = tape.readUInt16LE(at + 20)
    parts.push({
      name: tape.toString('latin1', at, at + 16).split('\0')[0],
      load: tape.readUInt16LE(at + 16),
      start: tape.readUInt16LE(at + 18),
      data: tape.subarray(at + 22, at + 22 + size)
    })
    at += 22 + size
  }
  return parts
}

/** A .uef's: the tape's own blocks, each "****", a name, a header (flags, number, length, start and load address), then its bytes. */
function uefParts(file: Buffer): Part[] {
  const uef = file[0] === 0x1f && file[1] === 0x8b ? gunzipSync(file) : file
  const chunks: Buffer[] = []
  for (let at = 12; at + 6 <= uef.length; ) {
    const type = uef.readUInt16LE(at)
    const data = uef.subarray(at + 6, at + 6 + uef.readUInt32LE(at + 2))
    // 0x104 says how its bytes were sent, in three bytes, before them.
    if (type === 0x100) chunks.push(data)
    else if (type === 0x104) chunks.push(data.subarray(3))
    at += 6 + uef.readUInt32LE(at + 2)
  }
  const tape = Buffer.concat(chunks)
  const parts = new Map<string, Part & { blocks: Buffer[] }>()
  for (let at = tape.indexOf('****'); at >= 0; at = tape.indexOf('****', at)) {
    const end = tape.indexOf('\r', at + 4)
    if (end < 0 || end > at + 18 || end + 9 > tape.length) {
      at++
      continue
    }
    const name = tape.toString('latin1', at + 4, end)
    const size = tape[end + 1] & 0x40 ? tape[end + 4] + 1 : 0
    const block = tape.subarray(end + 9, end + 9 + size)
    const part = parts.get(name) ?? { name, load: tape.readUInt16BE(end + 7), start: tape.readUInt16BE(end + 5), data: block, blocks: [] }
    part.blocks.push(block)
    parts.set(name, part)
    at = end + 10 + size
  }
  return [...parts.values()].map(({ blocks, ...part }) => ({ ...part, data: Buffer.concat(blocks) }))
}

/**
 * A tape as an .atm: its game, the biggest program that can start by itself, with what loads above it (a map, a
 * second half). What it opens with, instructions or a title, would load where the game goes, and is left out.
 */
export function atomTape(tape: Buffer, uef: boolean): { atm: Buffer; plain: boolean } | undefined {
  const parts = (uef ? uefParts(tape) : tapParts(tape)).filter((part) => part.data.length).sort((a, b) => b.data.length - a.data.length)
  const starts = (part: Part): boolean => part.start === RUN || part.start === PLAIN || (part.start >= part.load && part.start < part.load + part.data.length)
  const game = parts.find(starts)
  if (!game) return undefined
  const plain = game.start === PLAIN
  let data = game.data
  if (!plain) {
    for (const part of parts.filter((other) => other !== game).sort((a, b) => a.load - b.load)) {
      // Up to the end of the screen's memory.
      if (part.load < game.load + data.length || part.load + part.data.length > 0x9800) continue
      data = Buffer.concat([data, Buffer.alloc(part.load - game.load - data.length), part.data])
    }
  }
  const header = Buffer.alloc(22)
  header.write(game.name.slice(0, 16), 'latin1')
  header.writeUInt16LE(game.load, 16)
  header.writeUInt16LE(game.start, 18)
  header.writeUInt16LE(data.length, 20)
  return { atm: Buffer.concat([header, data]), plain }
}

export async function atomCommand(config: Config, game: DiscGame, data = DATA): Promise<{ command: string; args: string[] }> {
  const [file = game.path] = await gameDisks(game, data, KINDS.slice(0, -1))
  const mame = (slot: string, rom: string, typed?: string): Promise<{ command: string; args: string[] }> =>
    // MAME types it a moment after the computer's on; its line has no quoting, so nothing with a space in it.
    mameCommand(config, game, data, typed && !/\s/.test(typed) ? `atom -autoboot_delay 4 -autoboot_command ${typed}\\n` : 'atom', join(romRoot(config), 'atom'), slot, rom)
  if (/\.dsk$/i.test(file)) {
    const image = await readFile(file).catch(() => Buffer.alloc(0))
    const start = atomDiskStart(image)
    const typed = start?.toUpperCase()
    let disk = file
    if (start && typed && start !== typed) {
      // MAME types capitals only ("runme" is on many a disk): a copy with that name in them, kept, as games save onto their disk.
      image.write(typed, image.indexOf(start.padEnd(7), 8, 'latin1'), 'latin1')
      disk = join(data, basename(file))
      await mkdir(data, { recursive: true })
      await writeFile(disk, image, { flag: 'wx' }).catch(() => undefined)
    }
    return mame('floppydisk1', disk, typed && `*RUN"${typed}"`)
  }
  const bytes = await readFile(file).catch(() => Buffer.alloc(0))
  if (/\.atm$/i.test(file)) return mame('quickload', file, bytes.length > 22 && bytes.readUInt16LE(18) === PLAIN ? 'RUN' : undefined)
  const tape = atomTape(bytes, /\.uef$/i.test(file))
  if (!tape) return mame('cassette', file)
  await mkdir(data, { recursive: true })
  const atm = join(data, `${game.title.replace(/[/\\:*?"<>|]/g, '_')}.atm`)
  await writeFile(atm, tape.atm)
  return mame('quickload', atm, tape.plain ? 'RUN' : undefined)
}
