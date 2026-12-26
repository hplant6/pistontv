import { join } from 'node:path'
import type { Config } from '../config'
import { scanNgp, type NgpGame } from './ngp'
import { dumpName } from './discs'
import { fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'

export function ngpRoot(config: Config): string {
  return process.env.STEAMTV_NGPC_ROMS ?? join(romRoot(config), 'ngp')
}

export async function loadNgpGames(config: Config): Promise<NgpGame[]> {
  return scanNgp(ngpRoot(config), config.ngpTitles)
}

function asEmulated(game: NgpGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'ngp', artKey: `ngp:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function ngpGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadNgpGames(config)).map(asEmulated))
}

export function fillNgpArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('ngp', config.steamGridDbKey, () => ngpGames(config), onUpdate)
}
