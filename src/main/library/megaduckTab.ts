import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanMegaDuck, type MegaDuckGame } from './megaduck'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { SAMEDUCK_CORE, RETROARCH } from './emulators'

export function megaduckRoot(config: Config): string {
  return process.env.STEAMTV_MEGADUCK_ROMS ?? join(romRoot(config), 'megaduck')
}

export async function loadMegaDuckGames(config: Config): Promise<MegaDuckGame[]> {
  return scanMegaDuck(megaduckRoot(config), config.megaduckTitles)
}

function asEmulated(game: MegaDuckGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'megaduck', artKey: `megaduck:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function megaduckGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadMegaDuckGames(config)).map(asEmulated))
}

export async function loadMegaDuckTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await megaduckGames(config), config.megaduckLayout ?? 'rows', recentsLayout(config, 'megaduck'))
}

export function fillMegaDuckArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('megaduck', config.steamGridDbKey, () => megaduckGames(config), onUpdate)
}

/** RetroArch (Flatpak) with SameDuck, full-screen. No BIOS needed. */
export function megaduckCommand(config: Config, game: MegaDuckGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.megaduckCore ?? SAMEDUCK_CORE, '-f', game.path] }
}
