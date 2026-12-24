import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanSupervision, type SupervisionGame } from './supervision'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { POTATOR_CORE, RETROARCH } from './emulators'

export function supervisionRoot(config: Config): string {
  return process.env.STEAMTV_SUPERVISION_ROMS ?? join(romRoot(config), 'supervision')
}

export async function loadSupervisionGames(config: Config): Promise<SupervisionGame[]> {
  return scanSupervision(supervisionRoot(config), config.supervisionTitles)
}

function asEmulated(game: SupervisionGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'supervision', artKey: `supervision:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function supervisionGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadSupervisionGames(config)).map(asEmulated))
}

export async function loadSupervisionTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await supervisionGames(config), config.supervisionLayout ?? 'rows', recentsLayout(config, 'supervision'))
}

export function fillSupervisionArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('supervision', config.steamGridDbKey, () => supervisionGames(config), onUpdate)
}

/** RetroArch (Flatpak) with Potator, full-screen. No BIOS needed. */
export function supervisionCommand(config: Config, game: SupervisionGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.supervisionCore ?? POTATOR_CORE, '-f', game.path] }
}
