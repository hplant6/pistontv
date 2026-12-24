import { mkdir, open, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, extname, join } from 'node:path'
import type { Config } from '../config'
import { a2rImage } from './a2r'
import type { DiscGame } from './discs'
import { arcadeCoreFile, MINIVMAC_CORE, RETROARCH } from './emulators'
import { gameDisks } from './x68000'
import { romRoot } from './emudeck'

// The Apple IIGS, in RetroArch's MAME, and the first Macintosh, in its Mini vMac. Both want the machine's own ROM.

const DATA = join(homedir(), '.local', 'share', 'steamtv')
const IIGS_DISKS = ['2mg', 'po', 'dsk', 'do', 'nib', 'woz', 'dc42', 'img', 'a2r']
const MAC_DISKS = ['dsk', 'img', 'hvf']

/** A flux recording as the disk image it holds, made once and kept in `data`; anything else is as it was. */
async function playable(disk: string, data: string): Promise<string> {
  if (!/\.a2r$/i.test(disk)) return disk
  const image = disk.startsWith(data) ? disk.replace(/\.a2r$/i, '.po') : join(data, `${basename(disk, extname(disk))}.po`)
  if (!(await stat(image).catch(() => undefined))) {
    const bytes = a2rImage(await readFile(disk))
    // Our own unpacked copy, 20 MB and more; the player's file stays.
    if (disk.startsWith(data)) await rm(disk, { force: true })
    if (!bytes) throw new Error(`${basename(disk)} is a flux recording that can't be made into a plain disk image: it's copy-protected or a 5.25" disk`)
    await mkdir(data, { recursive: true })
    await writeFile(image, bytes)
  }
  return image
}

/** Whether an image is of a 5.25" disk, which goes in a drive of its own. */
async function isSmallDisk(disk: string): Promise<boolean> {
  if (/\.(nib|do)$/i.test(disk)) return true
  if (!/\.woz$/i.test(disk)) return (await stat(disk).catch(() => undefined))?.size === 143_360
  const file = await open(disk)
  try {
    // The header, INFO's own, its version, then the kind of disk.
    return (await file.read(Buffer.alloc(1), 0, 1, 21)).buffer[0] === 1
  } finally {
    await file.close()
  }
}

/** Every disk of a game: those in its zip or beside it, or its other discs' own zips. */
async function allDisks(game: DiscGame, data: string): Promise<string[]> {
  const files = game.discs.length ? game.discs : [game.path]
  const lists = await Promise.all(files.map((path) => gameDisks({ ...game, path }, data, IIGS_DISKS)))
  return [...new Set(lists.flat())]
}

/**
 * RetroArch (Flatpak) with the MAME core, full-screen. It takes a command line in a file: the machine, where its ROMs are
 * (apple2gs.zip, beside the games) and the first two disks, 3.5" ones in drives 3 and 4, 5.25" ones in 1 and 2.
 */
export async function iigsCommand(config: Config, game: DiscGame, data = join(DATA, 'apple2gs')): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  const disks: string[] = []
  for (const disk of (await allDisks(game, data)).slice(0, 2)) disks.push(await playable(disk, data))
  const drives = { small: 1, large: 3 }
  let line = `apple2gs -rompath "${join(romRoot(config), 'apple2gs')}" -gameio joy`
  for (const disk of disks.length ? disks : [game.path]) line += ` -flop${(await isSmallDisk(disk)) ? drives.small++ : drives.large++} "${disk}"`
  await mkdir(data, { recursive: true })
  const content = join(data, `${game.title.replace(/[/\\:*?"<>|]/g, '_')}.cmd`)
  await writeFile(content, line + '\n')
  return { command, args: [...args, '-L', arcadeCoreFile(config, 'mame'), '-f', content] }
}

/** RetroArch (Flatpak) with the Mini vMac core, full-screen, on the game's first disk. It wants MacII.ROM in RetroArch's system folder. */
export async function miniVmacCommand(config: Config, game: DiscGame, data = join(DATA, 'macintosh')): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  const [disk = game.path] = await gameDisks(game, data, MAC_DISKS)
  return { command, args: [...args, '-L', config.miniVmacCore ?? MINIVMAC_CORE, '-f', disk] }
}
