import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanGameAndWatch, type GameAndWatchGame } from './gameandwatch'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { GW_CORE, RETROARCH } from './emulators'

function hasGames(dir: string): boolean {
  try {
    return readdirSync(dir).some((file) => /\.(mgw|zip|7z)$/i.test(file))
  } catch {
    return false
  }
}

/** roms/gameandwatch, or roms/lcdgames if the games are only there (ES-DE has both, often with the same games in each). */
export function gameandwatchRoot(config: Config): string {
  if (process.env.STEAMTV_GAMEANDWATCH_ROMS) return process.env.STEAMTV_GAMEANDWATCH_ROMS
  const own = join(romRoot(config), 'gameandwatch')
  const lcd = join(romRoot(config), 'lcdgames')
  return !hasGames(own) && hasGames(lcd) ? lcd : own
}

export async function loadGameAndWatchGames(config: Config): Promise<GameAndWatchGame[]> {
  return scanGameAndWatch(gameandwatchRoot(config), config.gameandwatchTitles)
}

function asEmulated(game: GameAndWatchGame): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'gameandwatch', artKey: `gameandwatch:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function gameandwatchGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadGameAndWatchGames(config)).map(asEmulated))
}

export async function loadGameAndWatchTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await gameandwatchGames(config), config.gameandwatchLayout ?? 'rows', recentsLayout(config, 'gameandwatch'))
}

export function fillGameAndWatchArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('gameandwatch', config.steamGridDbKey, () => gameandwatchGames(config), onUpdate)
}

/** RetroArch (Flatpak) with GW, full-screen. No BIOS needed. */
export function gameandwatchCommand(config: Config, game: GameAndWatchGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.gameandwatchCore ?? GW_CORE, '-f', game.path] }
}
