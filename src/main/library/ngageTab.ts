import { basename, extname, join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanNgage, type NgageGame } from './ngage'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { eka2l1Path } from './emulators'

export function ngageRoot(config: Config): string {
  return process.env.STEAMTV_NGAGE_ROMS ?? join(romRoot(config), 'ngage')
}

export async function loadNgageGames(config: Config): Promise<NgageGame[]> {
  return scanNgage(ngageRoot(config), config.ngageTitles)
}

function asEmulated(game: NgageGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'ngage', artKey: `ngage:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function ngageGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadNgageGames(config)).map(asEmulated))
}

export async function loadNgageTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await ngageGames(config), config.ngageLayout ?? 'rows', recentsLayout(config, 'ngage'))
}

export function fillNgageArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('ngage', config.steamGridDbKey, () => ngageGames(config), onUpdate)
}

/**
 * EKA2L1, full-screen, as the original N-Gage (RH-29): the zipped game card as its memory card, then the game on it by
 * its name, which is the file's (ES-DE's own command). It wants the N-Gage's ROM installed in it first.
 */
export function eka2l1Command(config: Config, game: NgageGame): { command: string; args: string[] } {
  return { command: eka2l1Path(config), args: ['--fullscreen', '--device', 'RH-29', '--mount', game.path, '--run', basename(game.path, extname(game.path))] }
}
