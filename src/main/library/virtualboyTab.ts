import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanVirtualBoy, type VirtualBoyGame } from './virtualboy'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { BEETLE_VB_CORE, RETROARCH } from './emulators'

export function virtualBoyRoot(config: Config): string {
  return process.env.STEAMTV_VIRTUALBOY_ROMS ?? join(romRoot(config), 'virtualboy')
}

export async function loadVirtualBoyGames(config: Config): Promise<VirtualBoyGame[]> {
  return scanVirtualBoy(virtualBoyRoot(config), config.virtualboyTitles)
}

function asEmulated(game: VirtualBoyGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'virtualboy', artKey: `virtualboy:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function virtualBoyGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadVirtualBoyGames(config)).map(asEmulated))
}

export async function loadVirtualBoyTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await virtualBoyGames(config), config.virtualboyLayout ?? 'rows', recentsLayout(config, 'virtualboy'))
}

export function fillVirtualBoyArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('virtualboy', config.steamGridDbKey, () => virtualBoyGames(config), onUpdate)
}

/** RetroArch (Flatpak) with the Beetle VB core, full-screen. RetroArch unzips zipped dumps itself. */
export function beetleVbCommand(config: Config, game: VirtualBoyGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.beetleVbCore ?? BEETLE_VB_CORE, '-f', game.path] }
}
