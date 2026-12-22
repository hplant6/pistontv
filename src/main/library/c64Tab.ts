import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanC64, type C64Game } from './c64'
import { discContent, dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { RETROARCH, VICE_CORE } from './emulators'

export function c64Root(config: Config): string {
  return process.env.STEAMTV_C64_ROMS ?? join(romRoot(config), 'c64')
}

export async function loadC64Games(config: Config): Promise<C64Game[]> {
  return scanC64(c64Root(config), config.c64Titles)
}

function asEmulated(game: C64Game): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'c64', artKey: `c64:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function c64Games(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadC64Games(config)).map(asEmulated))
}

export async function loadC64Tab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await c64Games(config), config.c64Layout ?? 'rows', recentsLayout(config, 'c64'))
}

export function fillC64Art(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('c64', config.steamGridDbKey, () => c64Games(config), onUpdate)
}

/**
 * What RetroArch opens: the game's file, or a .m3u of every disk, so VICE can change disks. Zipped disks aren't
 * listed (each is a game to VICE): the first opens.
 */
export async function c64Content(game: C64Game): Promise<string> {
  return game.discs.some((disc) => /\.(zip|7z)$/i.test(disc)) ? game.path : discContent(game)
}

/** RetroArch (Flatpak) with VICE (x64sc, the accurate one), full-screen: it loads and runs the game itself. No BIOS needed. */
export function viceCommand(config: Config, content: string): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.viceCore ?? VICE_CORE, '-f', content] }
}
