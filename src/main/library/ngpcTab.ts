import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanNgpc, type NgpcGame } from './ngpc'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { BEETLE_NGP_CORE, RETROARCH } from './emulators'

export function ngpcRoot(config: Config): string {
  return process.env.STEAMTV_NGPC_ROMS ?? join(romRoot(config), 'ngpc')
}

export async function loadNgpcGames(config: Config): Promise<NgpcGame[]> {
  return scanNgpc(ngpcRoot(config), config.ngpcTitles)
}

function asEmulated(game: NgpcGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'ngpc', artKey: `ngpc:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function ngpcGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadNgpcGames(config)).map(asEmulated))
}

export async function loadNgpcTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await ngpcGames(config), config.ngpcLayout ?? 'rows', recentsLayout(config, 'ngpc'))
}

export function fillNgpcArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('ngpc', config.steamGridDbKey, () => ngpcGames(config), onUpdate)
}

/** RetroArch (Flatpak) with the Beetle NeoPop core, full-screen. RetroArch unzips zipped dumps itself. */
export function beetleNgpCommand(config: Config, game: NgpcGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.beetleNgpCore ?? BEETLE_NGP_CORE, '-f', game.path] }
}
