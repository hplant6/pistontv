import { mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Config } from '../config'
import type { DiscGame } from './discs'
import { NP2KAI_CORE, QUASI88_CORE, RETROARCH } from './emulators'
import { gameDisks } from './x68000'

// NEC's two families of home computers. Their games come on several floppies, zipped or not, and mostly want the
// first two in the two drives from the start.

const DATA = join(homedir(), '.local', 'share', 'steamtv')
const PC88_DISKS = ['d88', 'u88', 't88', 'cmt']
const PC98_DISKS = ['d98', '98d', 'fdi', 'fdd', '2hd', 'tfd', 'd88', '88d', 'hdm', 'xdf', 'dup', 'hdi', 'thd', 'nhd', 'hdd', 'hdn']

async function writeList(data: string, game: DiscGame, ext: string, text: string): Promise<string> {
  await mkdir(data, { recursive: true })
  const list = join(data, `${game.title.replace(/[/\\:*?"<>|]/g, '_')}.${ext}`)
  await writeFile(list, text + '\n')
  return list
}

/** RetroArch (Flatpak) with the QUASI88 core, full-screen. It wants the PC-8801's ROMs (n88.rom and the rest) in RetroArch's system/quasi88 folder. */
export async function quasi88Command(config: Config, game: DiscGame, data = join(DATA, 'pc88')): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  const disks = /\.m3u$/i.test(game.path) ? [game.path] : await gameDisks(game, data, PC88_DISKS)
  const content = disks.length > 1 ? await writeList(data, game, 'm3u', disks.join('\n')) : (disks[0] ?? game.path)
  return { command, args: [...args, '-L', config.quasi88Core ?? QUASI88_CORE, '-f', content] }
}

/** RetroArch (Flatpak) with the Neko Project II Kai core, full-screen. It takes no disk lists, but a command line in a file: the first two disks, one for each drive. */
export async function np2kaiCommand(config: Config, game: DiscGame, data = join(DATA, 'pc98')): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  const disks = await gameDisks(game, data, PC98_DISKS)
  const content = disks.length > 1 ? await writeList(data, game, 'cmd', `np2kai "${disks[0]}" "${disks[1]}"`) : (disks[0] ?? game.path)
  return { command, args: [...args, '-L', config.np2kaiCore ?? NP2KAI_CORE, '-f', content] }
}
