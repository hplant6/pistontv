import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanIntellivision, type IntellivisionGame } from './intellivision'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { FREEINTV_CORE, RETROARCH } from './emulators'

export function intellivisionRoot(config: Config): string {
  return process.env.STEAMTV_INTELLIVISION_ROMS ?? join(romRoot(config), 'intellivision')
}

export async function loadIntellivisionGames(config: Config): Promise<IntellivisionGame[]> {
  return scanIntellivision(intellivisionRoot(config), config.intellivisionTitles)
}

function asEmulated(game: IntellivisionGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'intellivision', artKey: `intellivision:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function intellivisionGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadIntellivisionGames(config)).map(asEmulated))
}

export async function loadIntellivisionTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await intellivisionGames(config), config.intellivisionLayout ?? 'rows', recentsLayout(config, 'intellivision'))
}

export function fillIntellivisionArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('intellivision', config.steamGridDbKey, () => intellivisionGames(config), onUpdate)
}

/** RetroArch (Flatpak) with FreeIntv, full-screen. It wants the console's two BIOS files (exec.bin and grom.bin) in RetroArch's system folder. */
export function intellivisionCommand(config: Config, game: IntellivisionGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.intellivisionCore ?? FREEINTV_CORE, '-f', game.path] }
}
