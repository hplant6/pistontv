import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { scanFamicom, scanFds, type FamicomGame } from './famicom'

// The Famicom and its Disk System: two tabs, both played in Mesen as NES games are (nesTab.ts, mesenCommand). The
// Disk System needs its BIOS, disksys.rom, in RetroArch's system folder.

export function famicomRoot(config: Config): string {
  return process.env.STEAMTV_FAMICOM_ROMS ?? join(romRoot(config), 'famicom')
}

export function fdsRoot(config: Config): string {
  return process.env.STEAMTV_FDS_ROMS ?? join(romRoot(config), 'fds')
}

export async function loadFamicomGames(config: Config): Promise<FamicomGame[]> {
  return scanFamicom(famicomRoot(config), config.famicomTitles)
}

export async function loadFdsGames(config: Config): Promise<FamicomGame[]> {
  return scanFds(fdsRoot(config), config.fdsTitles)
}

const asEmulated = (platform: 'famicom' | 'fds') => (game: FamicomGame): EmulatedGame => ({
  id: game.id, path: game.path, title: game.title, platform, artKey: `${platform}:${game.title}`, thumbnailNames: [dumpName(game)]
})

export async function famicomGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadFamicomGames(config)).map(asEmulated('famicom')))
}

export async function fdsGames(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadFdsGames(config)).map(asEmulated('fds')))
}

export async function loadFamicomTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await famicomGames(config), config.famicomLayout ?? 'rows', recentsLayout(config, 'famicom'))
}

export async function loadFdsTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await fdsGames(config), config.fdsLayout ?? 'rows', recentsLayout(config, 'fds'))
}

export function fillFamicomArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('famicom', config.steamGridDbKey, () => famicomGames(config), onUpdate)
}

export function fillFdsArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('fds', config.steamGridDbKey, () => fdsGames(config), onUpdate)
}
