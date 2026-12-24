import { existsSync } from 'node:fs'
import type { Config } from '../config'
import { discContent, type DiscGame } from './discs'
import { A5200_CORE, ARDENS_CORE, ARDUOUS_CORE, RETROARCH, XVIC_CORE } from './emulators'

// The Arduboy, the VIC-20 and the Atari 5200, each in a RetroArch core that needs no BIOS.

const open = (config: Config, core: string, content: string): { command: string; args: string[] } => {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', core, '-f', content] }
}

/** Arduous, ES-DE's first choice; Ardens for an .arduboy file, which Arduous can't read, or if it's the only one there. */
export function arduboyCommand(config: Config, game: DiscGame, has = existsSync): { command: string; args: string[] } {
  const arduous = config.arduousCore ?? ARDUOUS_CORE
  const ardens = config.ardensCore ?? ARDENS_CORE
  return open(config, has(ardens) && (/\.arduboy$/i.test(game.path) || !has(arduous)) ? ardens : arduous, game.path)
}

/** VICE's VIC-20; a game on several disks or tapes as a list of them (zipped ones aren't listed: the first opens), as the Commodore 64's. */
export const xvicCommand = async (config: Config, game: DiscGame): Promise<{ command: string; args: string[] }> =>
  open(config, config.xvicCore ?? XVIC_CORE, game.discs.some((disc) => /\.(zip|7z)$/i.test(disc)) ? game.path : await discContent(game))

export const a5200Command = (config: Config, game: DiscGame): { command: string; args: string[] } => open(config, config.a5200Core ?? A5200_CORE, game.path)
