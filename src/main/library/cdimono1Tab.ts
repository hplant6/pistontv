import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanCdI, type CdIGame } from './cdimono1'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { cdiCoreFile, RETROARCH } from './emulators'

export function cdIRoot(config: Config): string {
  return process.env.STEAMTV_CDIMONO1_ROMS ?? join(romRoot(config), 'cdimono1')
}

export async function loadCdIGames(config: Config): Promise<CdIGame[]> {
  return scanCdI(cdIRoot(config), config.cdimono1Titles)
}

function asEmulated(game: CdIGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'cdimono1', artKey: `cdimono1:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function cdIGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadCdIGames(config)).map(asEmulated))
}

export async function loadCdITab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await cdIGames(config), config.cdimono1Layout ?? 'rows', recentsLayout(config, 'cdimono1'))
}

export function fillCdIArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('cdimono1', config.steamGridDbKey, () => cdIGames(config), onUpdate)
}

/** RetroArch (Flatpak) with SAME CDi (else CDi 2015), full-screen. It wants the console's ROMs (cdimono1.zip) in RetroArch's system/same_cdi/bios folder. */
export function cdiCommand(config: Config, game: CdIGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', cdiCoreFile(config), '-f', game.path] }
}
