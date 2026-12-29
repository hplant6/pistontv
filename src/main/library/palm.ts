import { copyFile, open as openFile, readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Config } from '../config'
import { cleanNoIntroTitle, type DiscGame } from './discs'
import { MU_CORE, RETROARCH } from './emulators'
import { gameDisks } from './x68000'

// Palm OS games, in RetroArch's Mu (a Palm m515): programs (.prc), and games sold on memory cards, dumped whole.

const DATA = join(homedir(), '.local', 'share', 'steamtv', 'palm')
const PROGRAM = /\.(prc|pqa|pdb)$/i
const CARD = /\.(img|bin)$/i

/** The names of the files in a zip; undefined when it can't be read. */
export const zipNames = (path: string): Promise<string[] | undefined> => zipEntries(path).then((entries) => entries?.map((entry) => entry.name))

/** The files in a zip, each with its size and checksum, read off its end (nothing's unpacked); undefined when it can't be read. */
export async function zipEntries(path: string): Promise<{ name: string; size: number; crc: string }[] | undefined> {
  const file = await openFile(path).catch(() => undefined)
  if (!file) return undefined
  try {
    const { size } = await file.stat()
    const read = async (at: number, length: number): Promise<Buffer> => (await file.read(Buffer.alloc(length), 0, length, at)).buffer
    const tail = await read(Math.max(0, size - 65_557), Math.min(size, 65_557))
    const end = tail.lastIndexOf(Buffer.from('PK\x05\x06'))
    if (end < 0 || end + 22 > tail.length) return undefined
    const list = await read(tail.readUInt32LE(end + 16), tail.readUInt32LE(end + 12))
    const entries: { name: string; size: number; crc: string }[] = []
    for (let at = 0; at + 46 <= list.length && list.readUInt32LE(at) === 0x02014b50; ) {
      const length = list.readUInt16LE(at + 28)
      entries.push({
        name: list.toString('utf8', at + 46, at + 46 + length),
        size: list.readUInt32LE(at + 24),
        crc: list.readUInt32LE(at + 16).toString(16).toUpperCase().padStart(8, '0')
      })
      at += 46 + length + list.readUInt16LE(at + 30) + list.readUInt16LE(at + 32)
    }
    return entries
  } catch {
    return undefined
  } finally {
    await file.close()
  }
}

/**
 * The games a Palm can open. Collections for "Palm" often hold Pocket PC games too (.cab, .exe), Windows' own handhelds':
 * a zip with only those is left out.
 */
export async function palmGames(root: string, platform: string): Promise<DiscGame[]> {
  const files = await readdir(root).catch(() => [] as string[])
  const found = await Promise.all(
    files.map(async (file) => {
      const path = join(root, file)
      // ES-DE's dummy.img is empty.
      if (/\.(prc|pqa|img)$/i.test(file)) return !!(await stat(path).catch(() => undefined))?.size
      if (!/\.zip$/i.test(file)) return false
      const names = await zipNames(path)
      return !names || names.some((name) => PROGRAM.test(name) || CARD.test(name))
    })
  )
  return files
    .filter((_, i) => found[i])
    .map((file) => ({ id: `${platform}:${file}`, title: cleanNoIntroTitle(file), path: join(root, file), discs: [join(root, file)] }))
    .sort((a, b) => a.title.localeCompare(b.title))
}

/** Mu opens zipped programs itself, but a card only loose, and only when it's called .img. */
export async function palmCommand(config: Config, game: DiscGame, data = DATA): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  let content = game.path
  const names = /\.zip$/i.test(content) ? await zipNames(content) : undefined
  if (names && !names.some((name) => PROGRAM.test(name)) && names.some((name) => CARD.test(name))) {
    const [card] = await gameDisks(game, data, ['img', 'bin'])
    if (card) {
      content = card.replace(CARD, '.img')
      // Kept: games save onto their card.
      if (content !== card && !(await stat(content).catch(() => undefined))) await copyFile(card, content)
    }
  }
  return { command, args: [...args, '-L', config.muCore ?? MU_CORE, '-f', content] }
}
