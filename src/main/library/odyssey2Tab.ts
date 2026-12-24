import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanOdyssey2, type Odyssey2Game } from './odyssey2'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { O2EM_CORE, RETROARCH } from './emulators'

export function odyssey2Root(config: Config): string {
  return process.env.STEAMTV_COLECOVISION_ROMS ?? join(romRoot(config), 'odyssey2')
}

export async function loadOdyssey2Games(config: Config): Promise<Odyssey2Game[]> {
  return scanOdyssey2(odyssey2Root(config), config.odyssey2Titles)
}

function asEmulated(game: Odyssey2Game): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'odyssey2', artKey: `odyssey2:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function odyssey2Games(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadOdyssey2Games(config)).map(asEmulated))
}

export async function loadOdyssey2Tab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await odyssey2Games(config), config.odyssey2Layout ?? 'rows', recentsLayout(config, 'odyssey2'))
}

export function fillOdyssey2Art(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('odyssey2', config.steamGridDbKey, () => odyssey2Games(config), onUpdate)
}

/** RetroArch (Flatpak) with O2EM, full-screen. It wants the console's BIOS (o2rom.bin) in RetroArch's system folder. */
export function odyssey2Command(config: Config, game: Odyssey2Game): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.odyssey2Core ?? O2EM_CORE, '-f', game.path] }
}
