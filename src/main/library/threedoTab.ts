import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { OPERA_CORE, RETROARCH } from './emulators'
import { scanThreeDo, type ThreeDoGame } from './threedo'

export function threeDoRoot(config: Config): string {
  return process.env.STEAMTV_3DO_ROMS ?? join(romRoot(config), '3do')
}

export async function loadThreeDoGames(config: Config): Promise<ThreeDoGame[]> {
  return scanThreeDo(threeDoRoot(config), config['3doTitles'])
}

function asEmulated(game: ThreeDoGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: '3do', artKey: `3do:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function threeDoGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadThreeDoGames(config)).map(asEmulated))
}

export async function loadThreeDoTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await threeDoGames(config), config['3doLayout'] ?? 'rows', recentsLayout(config, '3do'))
}

export function fillThreeDoArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('3do', config.steamGridDbKey, () => threeDoGames(config), onUpdate)
}

/** RetroArch (Flatpak) with Opera, full-screen. It needs a 3DO BIOS (panafz1.bin, panafz10.bin…) in RetroArch's system folder. */
export function threeDoCommand(config: Config, game: ThreeDoGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.operaCore ?? OPERA_CORE, '-f', game.path] }
}
