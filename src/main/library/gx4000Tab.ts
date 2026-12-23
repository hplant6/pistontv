import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanGx4000, type Gx4000Game } from './gx4000'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { CAP32_CORE, RETROARCH } from './emulators'

export function gx4000Root(config: Config): string {
  return process.env.STEAMTV_NGPC_ROMS ?? join(romRoot(config), 'gx4000')
}

export async function loadGx4000Games(config: Config): Promise<Gx4000Game[]> {
  return scanGx4000(gx4000Root(config), config.gx4000Titles)
}

function asEmulated(game: Gx4000Game): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'gx4000', artKey: `gx4000:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function gx4000Games(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadGx4000Games(config)).map(asEmulated))
}

export async function loadGx4000Tab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await gx4000Games(config), config.gx4000Layout ?? 'rows', recentsLayout(config, 'gx4000'))
}

export function fillGx4000Art(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('gx4000', config.steamGridDbKey, () => gx4000Games(config), onUpdate)
}

/** RetroArch (Flatpak) with Caprice32, full-screen: it opens a cartridge itself, zipped too. No BIOS needed. */
export function cap32Command(config: Config, game: Gx4000Game): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.cap32Core ?? CAP32_CORE, '-f', game.path] }
}
