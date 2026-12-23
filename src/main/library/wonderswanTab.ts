import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanWonderSwan, type WonderSwanGame } from './wonderswan'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { BEETLE_WSWAN_CORE, RETROARCH } from './emulators'

// One WonderSwan Color tab for EmuDeck's roms/wonderswancolor (ids wonderswancolor:) and roms/wonderswan (the
// black-and-white ones, ids wonderswan:), which the Color plays as well.

export function wonderSwanColorRoot(config: Config): string {
  return process.env.STEAMTV_WONDERSWANCOLOR_ROMS ?? join(romRoot(config), 'wonderswancolor')
}

export function wonderSwanMonoRoot(config: Config): string {
  return process.env.STEAMTV_WONDERSWAN_ROMS ?? join(romRoot(config), 'wonderswan')
}

export function loadWonderSwanColorGames(config: Config): Promise<WonderSwanGame[]> {
  return scanWonderSwan(wonderSwanColorRoot(config), config.wonderswancolorTitles)
}

export function loadWonderSwanMonoGames(config: Config): Promise<WonderSwanGame[]> {
  return scanWonderSwan(wonderSwanMonoRoot(config), config.wonderswanTitles, 'wonderswan')
}

/** Both folders' games, A–Z. */
export async function loadWonderSwanGames(config: Config): Promise<WonderSwanGame[]> {
  const [color, mono] = await Promise.all([loadWonderSwanColorGames(config), loadWonderSwanMonoGames(config)])
  return [...color, ...mono].sort((a, b) => a.title.localeCompare(b.title))
}

function asEmulated(game: WonderSwanGame): EmulatedGame {
  const platform = game.id.startsWith('wonderswan:') ? 'wonderswan' : 'wonderswancolor'
  return { id: game.id, path: game.path, title: game.title, platform, artKey: `${platform}:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function wonderSwanGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadWonderSwanGames(config)).map(asEmulated))
}

export async function loadWonderSwanTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await wonderSwanGames(config), config.wonderswancolorLayout ?? 'rows', recentsLayout(config, 'wonderswancolor'))
}

export function fillWonderSwanArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('wonderswancolor', config.steamGridDbKey, () => wonderSwanGames(config), onUpdate)
}

/** RetroArch (Flatpak) with Beetle Cygne, full-screen. No BIOS needed. */
export function beetleWswanCommand(config: Config, game: WonderSwanGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.beetleWswanCore ?? BEETLE_WSWAN_CORE, '-f', game.path] }
}
