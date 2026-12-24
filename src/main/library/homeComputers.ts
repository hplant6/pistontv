import { mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Config } from '../config'
import type { DiscGame } from './discs'
import { APPLEWIN_CORE, FUSE_CORE, HATARI_CORE, RETROARCH } from './emulators'
import { gameDisks } from './x68000'

// The Apple II, the ZX Spectrum and the Atari ST: their games come on one or more disks or tapes, zipped or not.
// Only the Atari ST's core needs a BIOS: tos.img in RetroArch's system folder.

const DATA = join(homedir(), '.local', 'share', 'steamtv')
const APPLE2_DISKS = ['do', 'dsk', 'nib', 'po', 'gz', 'woz', '2mg', '2img', 'hdv']
const SPECTRUM_FILES = ['tzx', 'tap', 'z80', 'rzx', 'scl', 'trd', 'dsk', 'dck', 'sna', 'szx', 'ipf']
const ATARIST_DISKS = ['st', 'msa', 'stx', 'dim', 'ipf']

/** RetroArch (Flatpak), full-screen, on the game's disk, or on a list of them all so they can be swapped. */
async function open(config: Config, core: string, game: DiscGame, data: string, kinds: string[]): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  const disks = /\.m3u$/i.test(game.path) ? [game.path] : await gameDisks(game, data, kinds)
  let content = disks[0] ?? game.path
  if (disks.length > 1) {
    await mkdir(data, { recursive: true })
    content = join(data, `${game.title.replace(/[/\\:*?"<>|]/g, '_')}.m3u`)
    await writeFile(content, disks.join('\n') + '\n')
  }
  return { command, args: [...args, '-L', core, '-f', content] }
}

export const appleWinCommand = (config: Config, game: DiscGame, data = join(DATA, 'apple2')): Promise<{ command: string; args: string[] }> => open(config, config.appleWinCore ?? APPLEWIN_CORE, game, data, APPLE2_DISKS)

export const fuseCommand = (config: Config, game: DiscGame, data = join(DATA, 'zxspectrum')): Promise<{ command: string; args: string[] }> => open(config, config.fuseCore ?? FUSE_CORE, game, data, SPECTRUM_FILES)

export const hatariCommand = (config: Config, game: DiscGame, data = join(DATA, 'atarist')): Promise<{ command: string; args: string[] }> => open(config, config.hatariCore ?? HATARI_CORE, game, data, ATARIST_DISKS)
