import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanAtari2600, type Atari2600Game } from './atari2600'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { RETROARCH, STELLA_CORE } from './emulators'

export function atari2600Root(config: Config): string {
  return process.env.STEAMTV_ATARI2600_ROMS ?? join(romRoot(config), 'atari2600')
}

export async function loadAtari2600Games(config: Config): Promise<Atari2600Game[]> {
  return scanAtari2600(atari2600Root(config), config.atari2600Titles)
}

function asEmulated(game: Atari2600Game): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'atari2600', artKey: `atari2600:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function atari2600Games(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadAtari2600Games(config)).map(asEmulated))
}

export async function loadAtari2600Tab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await atari2600Games(config), config.atari2600Layout ?? 'rows', recentsLayout(config, 'atari2600'))
}

export function fillAtari2600Art(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('atari2600', config.steamGridDbKey, () => atari2600Games(config), onUpdate)
}

/** RetroArch (Flatpak) with the Stella core, full-screen. RetroArch unzips zipped dumps itself. */
export function stellaCommand(config: Config, game: Atari2600Game): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.stellaCore ?? STELLA_CORE, '-f', game.path] }
}
