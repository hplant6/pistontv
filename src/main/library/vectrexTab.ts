import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanVectrex, type VectrexGame } from './vectrex'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { RETROARCH, VECX_CORE } from './emulators'

export function vectrexRoot(config: Config): string {
  return process.env.STEAMTV_VECTREX_ROMS ?? join(romRoot(config), 'vectrex')
}

export async function loadVectrexGames(config: Config): Promise<VectrexGame[]> {
  return scanVectrex(vectrexRoot(config), config.vectrexTitles)
}

function asEmulated(game: VectrexGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'vectrex', artKey: `vectrex:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function vectrexGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadVectrexGames(config)).map(asEmulated))
}

export async function loadVectrexTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await vectrexGames(config), config.vectrexLayout ?? 'rows', recentsLayout(config, 'vectrex'))
}

export function fillVectrexArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('vectrex', config.steamGridDbKey, () => vectrexGames(config), onUpdate)
}

/** RetroArch (Flatpak) with vecx, full-screen: no BIOS needed. RetroArch unzips zipped dumps itself. */
export function vecxCommand(config: Config, game: VectrexGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.vecxCore ?? VECX_CORE, '-f', game.path] }
}
