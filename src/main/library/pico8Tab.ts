import { dirname, join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanPico8, type Pico8Game } from './pico8'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { pico8Path, RETRO8_CORE, RETROARCH } from './emulators'

export function pico8Root(config: Config): string {
  return process.env.STEAMTV_PICO8_ROMS ?? join(romRoot(config), 'pico8')
}

export async function loadPico8Games(config: Config): Promise<Pico8Game[]> {
  return scanPico8(pico8Root(config), config.pico8Titles)
}

function asEmulated(game: Pico8Game): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'pico8', artKey: `pico8:${game.title}`, localPortrait: /\.png$/i.test(game.path) ? game.path : undefined }
}

export async function pico8Games(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadPico8Games(config)).map(asEmulated))
}

export async function loadPico8Tab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await pico8Games(config), config.pico8Layout ?? 'rows', recentsLayout(config, 'pico8'))
}

// No SteamGridDB: these small games share their names with other ones there, and would get the wrong art.
export function fillPico8Art(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('pico8', undefined, () => pico8Games(config), onUpdate)
}

/** PICO-8 itself where it's installed (it's sold; it plays every cartridge), else RetroArch (Flatpak) with the Retro8 core, full-screen. */
export function pico8Command(config: Config, game: Pico8Game): { command: string; args: string[] } {
  const pico8 = pico8Path(config)
  if (pico8) return { command: pico8, args: ['-root_path', dirname(game.path), '-run', game.path] }
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.retro8Core ?? RETRO8_CORE, '-f', game.path] }
}
