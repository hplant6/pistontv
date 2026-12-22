import { join } from 'node:path'
import type { LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { scanAmigaCd32, type AmigaCd32Game } from './amigacd32'
import { dumpName } from './discs'
import { emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { PUAE_CORE, RETROARCH } from './emulators'

export function amigaCd32Root(config: Config): string {
  return process.env.STEAMTV_AMIGACD32_ROMS ?? join(romRoot(config), 'amigacd32')
}

export async function loadAmigaCd32Games(config: Config): Promise<AmigaCd32Game[]> {
  return scanAmigaCd32(amigaCd32Root(config), config.amigacd32Titles)
}

function asEmulated(game: AmigaCd32Game): EmulatedGame {
  return { id: game.id, path: game.path, title: game.title, platform: 'amigacd32', artKey: `amigacd32:${game.title}`, thumbnailNames: [dumpName(game)] }
}

export async function amigaCd32Games(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadAmigaCd32Games(config)).map(asEmulated))
}

export async function loadAmigaCd32Tab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await amigaCd32Games(config), config.amigacd32Layout ?? 'rows', recentsLayout(config, 'amigacd32'))
}

export function fillAmigaCd32Art(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('amigacd32', config.steamGridDbKey, () => amigaCd32Games(config), onUpdate)
}

/** RetroArch (Flatpak) with PUAE, full-screen: a CD makes it a CD32. It needs the console's ROMs (kick40060.CD32 and kick40060.CD32.ext) in RetroArch's system folder. */
export function puaeCommand(config: Config, game: AmigaCd32Game): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.puaeCore ?? PUAE_CORE, '-f', game.path] }
}
