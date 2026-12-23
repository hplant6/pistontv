import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanColecoVision, type ColecoVisionGame } from './colecovision'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { colecoCoreFile, RETROARCH } from './emulators'

export function colecoVisionRoot(config: Config): string {
  return process.env.STEAMTV_COLECOVISION_ROMS ?? join(romRoot(config), 'colecovision')
}

export async function loadColecoVisionGames(config: Config): Promise<ColecoVisionGame[]> {
  return scanColecoVision(colecoVisionRoot(config), config.colecovisionTitles)
}

function asEmulated(game: ColecoVisionGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'colecovision', artKey: `colecovision:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function colecoVisionGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadColecoVisionGames(config)).map(asEmulated))
}

export async function loadColecoVisionTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await colecoVisionGames(config), config.colecovisionLayout ?? 'rows', recentsLayout(config, 'colecovision'))
}

export function fillColecoVisionArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('colecovision', config.steamGridDbKey, () => colecoVisionGames(config), onUpdate)
}

/** RetroArch (Flatpak) with Gearcoleco (else blueMSX), full-screen. It wants the console's BIOS (colecovision.rom) in RetroArch's system folder. */
export function colecoCommand(config: Config, game: ColecoVisionGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', colecoCoreFile(config), '-f', game.path] }
}
