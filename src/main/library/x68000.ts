import { execFile } from 'node:child_process'
import { mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, extname, join } from 'node:path'
import { promisify } from 'node:util'
import type { Config } from '../config'
import type { DiscGame } from './discs'
import { PX68K_CORE, RETROARCH } from './emulators'

const run = promisify(execFile)

/** The disk images PX68k opens; .hdf is a hard disk, the rest are floppies. */
const X68000_DISKS = ['dim', 'img', 'd88', '88d', 'hdm', 'dup', '2hd', 'xdf', 'hdf']
const HARD = /\.(hdf|hdi|thd|nhd|hdd|hdn)$/i
const isDisk = (file: string, kinds: string[]): boolean => kinds.includes(extname(file).slice(1).toLowerCase())

const DATA = join(homedir(), '.local', 'share', 'steamtv', 'x68000')

/** Python's zipfile: SteamOS may not have unzip. Keeps only the files' own names, so nothing lands outside the folder. */
const UNZIP = `import os, shutil, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    for i in z.infolist():
        name = os.path.basename(i.filename.replace('\\\\', '/'))
        if name and os.path.splitext(name)[1].lower()[1:] in sys.argv[3].split(','):
            with z.open(i) as a, open(os.path.join(sys.argv[2], name), 'wb') as b:
                shutil.copyfileobj(a, b)
`

/**
 * A game's disks in the order they go in, from the files found for it: a hard disk alone, else the floppies, a system disk
 * first. Other dumps of the same disks ("[Alt 1]") are left out when there's a plain one.
 */
export function orderDisks(files: string[], kinds = X68000_DISKS): string[] {
  const disks = files.filter((file) => isDisk(file, kinds))
  const plain = disks.filter((file) => !/\[Alt\b[^\]]*\]/i.test(basename(file)))
  const system = (file: string): number => (/\((system|boot|start)\b[^)]*\)/i.test(basename(file)) ? 0 : 1)
  const sorted = (plain.length ? plain : disks).sort((a, b) => system(a) - system(b) || basename(a).localeCompare(basename(b), undefined, { numeric: true }))
  const hard = sorted.find((file) => HARD.test(file))
  return hard ? [hard] : sorted
}

/**
 * A zipped game's disks, unpacked once and kept: games save onto their own disks, and one zip often holds several, of
 * which RetroArch would open only the first.
 */
async function unzipped(zip: string, data: string, kinds: string[]): Promise<string[]> {
  const dir = join(data, `${basename(zip, extname(zip))} ${(await stat(zip)).size}`)
  const list = async (): Promise<string[]> => orderDisks((await readdir(dir)).map((name) => join(dir, name)), kinds)
  const kept = await list().catch(() => [])
  if (kept.length) return kept
  const part = `${dir}.part`
  await rm(part, { recursive: true, force: true })
  await mkdir(part, { recursive: true })
  try {
    await run('python3', ['-I', '-c', UNZIP, zip, part, kinds.join(',')], { timeout: 120_000 })
    await rm(dir, { recursive: true, force: true })
    await rename(part, dir)
  } finally {
    await rm(part, { recursive: true, force: true })
  }
  return list()
}

/** A loose floppy's whole set: "Mad Stalker (Disk A).hdm" with "(Disk B)" and "(User disk)" beside it. */
async function loose(path: string, kinds: string[]): Promise<string[]> {
  const set = (file: string): string => basename(file).replace(/\s*\([^)]*\bdis[ck]\b[^)]*\).*$/i, '')
  if (set(path) === basename(path) || !isDisk(path, kinds)) return [path]
  const names = await readdir(dirname(path)).catch(() => [basename(path)])
  return orderDisks(names.filter((name) => set(name) === set(path)).map((name) => join(dirname(path), name)), kinds)
}

/** All of a game's disks in order, zipped ones unpacked into `data`. */
export async function gameDisks(game: DiscGame, data: string, kinds: string[]): Promise<string[]> {
  if (!/\.zip$/i.test(game.path)) return loose(game.path, kinds)
  return unzipped(game.path, data, kinds).catch((e) => {
    console.error('steamtv: zipped disks:', e)
    return []
  })
}

/** What PX68k opens: the disk, or a list of them all: the first two go in its two drives, the rest are there to change to. */
export async function x68000Content(game: DiscGame, data = DATA): Promise<string> {
  const disks = await gameDisks(game, data, X68000_DISKS)
  if (disks.length < 2) return disks[0] ?? game.path
  await mkdir(data, { recursive: true })
  const list = join(data, `${game.title.replace(/[/\\:*?"<>|]/g, '_')}.m3u`)
  await writeFile(list, disks.join('\n') + '\n')
  return list
}

/** RetroArch (Flatpak) with the PX68k core, full-screen. It wants the X68000's iplrom.dat and cgrom.dat in RetroArch's system/keropi folder. */
export async function px68kCommand(config: Config, game: DiscGame, data = DATA): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.px68kCore ?? PX68K_CORE, '-f', await x68000Content(game, data)] }
}
