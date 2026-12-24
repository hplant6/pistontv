import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanPokeMini, type PokeMiniGame } from './pokemini'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { POKEMINI_CORE, RETROARCH } from './emulators'

export function pokeminiRoot(config: Config): string {
  return process.env.STEAMTV_POKEMINI_ROMS ?? join(romRoot(config), 'pokemini')
}

export async function loadPokeMiniGames(config: Config): Promise<PokeMiniGame[]> {
  return scanPokeMini(pokeminiRoot(config), config.pokeminiTitles)
}

function asEmulated(game: PokeMiniGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'pokemini', artKey: `pokemini:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function pokeminiGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadPokeMiniGames(config)).map(asEmulated))
}

export async function loadPokeMiniTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await pokeminiGames(config), config.pokeminiLayout ?? 'rows', recentsLayout(config, 'pokemini'))
}

export function fillPokeMiniArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('pokemini', config.steamGridDbKey, () => pokeminiGames(config), onUpdate)
}

/** RetroArch (Flatpak) with PokeMini, full-screen. No BIOS needed (it uses bios.min if it's there). */
export function pokeminiCommand(config: Config, game: PokeMiniGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.pokeminiCore ?? POKEMINI_CORE, '-f', game.path] }
}
