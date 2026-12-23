import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanAmiga, type AmigaGame } from './amiga'
import { discContent, dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'

export function amigaRoot(config: Config): string {
  return process.env.STEAMTV_AMIGA_ROMS ?? join(romRoot(config), 'amiga')
}

export async function loadAmigaGames(config: Config): Promise<AmigaGame[]> {
  return scanAmiga(amigaRoot(config), config.amigaTitles)
}

function asEmulated(game: AmigaGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'amiga', artKey: `amiga:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function amigaGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadAmigaGames(config)).map(asEmulated))
}

export async function loadAmigaTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await amigaGames(config), config.amigaLayout ?? 'rows', recentsLayout(config, 'amiga'))
}

export function fillAmigaArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('amiga', config.steamGridDbKey, () => amigaGames(config), onUpdate)
}

/**
 * What RetroArch opens: the game's file, or a .m3u of every disk, so PUAE can change disks. Zipped disks aren't
 * listed (each is a game to PUAE): the first opens.
 */
export async function amigaContent(game: AmigaGame): Promise<string> {
  return game.discs.some((disc) => /\.(zip|7z)$/i.test(disc)) ? game.path : discContent(game)
}
