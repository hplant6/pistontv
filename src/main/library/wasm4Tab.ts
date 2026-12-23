import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanWasm4, type Wasm4Game } from './wasm4'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { RETROARCH, WASM4_CORE } from './emulators'

export function wasm4Root(config: Config): string {
  return process.env.STEAMTV_WASM4_ROMS ?? join(romRoot(config), 'wasm4')
}

export async function loadWasm4Games(config: Config): Promise<Wasm4Game[]> {
  return scanWasm4(wasm4Root(config), config.wasm4Titles)
}

function asEmulated(game: Wasm4Game): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'wasm4', artKey: `wasm4:${game.title}` }
}

export async function wasm4Games(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadWasm4Games(config)).map(asEmulated))
}

export async function loadWasm4Tab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await wasm4Games(config), config.wasm4Layout ?? 'rows', recentsLayout(config, 'wasm4'))
}

// No SteamGridDB: these small games share their names with other ones there, and would get the wrong art.
export function fillWasm4Art(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('wasm4', undefined, () => wasm4Games(config), onUpdate)
}

/** RetroArch (Flatpak) with the WASM-4 core, full-screen. RetroArch unzips zipped ones itself. */
export function wasm4Command(config: Config, game: Wasm4Game): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.wasm4Core ?? WASM4_CORE, '-f', game.path] }
}
