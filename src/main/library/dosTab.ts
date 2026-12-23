import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanDos, type DosGame } from './dos'
import { discContent, dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { RETROARCH, DOSBOX_CORE } from './emulators'

export function dosRoot(config: Config): string {
  return process.env.STEAMTV_DOS_ROMS ?? join(romRoot(config), 'dos')
}

export async function loadDosGames(config: Config): Promise<DosGame[]> {
  return scanDos(dosRoot(config), config.dosTitles)
}

function asEmulated(game: DosGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'dos', artKey: `dos:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function dosGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadDosGames(config)).map(asEmulated))
}

export async function loadDosTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await dosGames(config), config.dosLayout ?? 'rows', recentsLayout(config, 'dos'))
}

export function fillDosArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('dos', config.steamGridDbKey, () => dosGames(config), onUpdate)
}

/**
 * What RetroArch opens: the game's file, or a .m3u of every disk, so DOSBox Pure can change disks. Zipped disks aren't
 * listed (each is a game to DOSBox Pure): the first opens.
 */
export async function dosContent(game: DosGame): Promise<string> {
  return game.discs.some((disc) => /\.(zip|dosz)$/i.test(disc)) ? game.path : discContent(game)
}

/** RetroArch (Flatpak) with DOSBox Pure, full-screen: it opens a zip itself, asks which program to start and remembers it. No BIOS needed. */
export function dosboxCommand(config: Config, content: string): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.dosboxCore ?? DOSBOX_CORE, '-f', content] }
}
