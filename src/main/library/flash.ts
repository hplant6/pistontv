import { dirname } from 'node:path'
import type { Config } from '../config'
import type { DiscGame } from './discs'
import { RUFFLE } from './emulators'

/** A controller's buttons, as the keys most Flash games are played with. The mouse is a mouse's, or a trackpad's. */
const BUTTONS = ['d-pad-up=up', 'd-pad-down=down', 'd-pad-left=left', 'd-pad-right=right', 'south=space', 'east=x', 'west=z', 'north=c', 'start=return', 'select=escape']

/**
 * Ruffle, full-screen. What it would stop to ask about on a TV (a game's links to web sites, its calls home, the files
 * beside it) it's told to refuse. The Flatpak sees the home folder only, so it's let into the games' folder, to read.
 */
export function ruffleCommand(config: Config, game: DiscGame): { command: string; args: string[] } {
  const [command, ...args] = config.ruffle ?? RUFFLE
  const start = command === 'flatpak' && args[0] === 'run' ? ['run', `--filesystem=${dirname(game.path)}:ro`, ...args.slice(1)] : args
  const quiet = ['--open-url-mode', 'deny', '--tcp-connections', 'deny', '--filesystem-access-mode', 'deny']
  return { command, args: [...start, '--fullscreen', '--no-gui', '--letterbox', 'on', ...quiet, ...BUTTONS.flatMap((button) => ['-B', button]), game.path] }
}
