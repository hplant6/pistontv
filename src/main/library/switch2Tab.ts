import type { Config } from '../config'
import { romRoot } from './emudeck'
import { fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { scanSwitch, type SwitchGame } from './switch'

export function switch2Root(config: Config): string {
  return `${romRoot(config)}/switch2`
}

export async function loadSwitch2Games(config: Config): Promise<SwitchGame[]> {
  return scanSwitch(switch2Root(config), config.switch2Titles, 'switch2')
}

function asEmulated(game: SwitchGame): EmulatedGame {
  // Art is cached by Switch title id when known, else by folder.
  return { id: game.id, path: game.path, title: game.title, platform: 'switch2', artKey: `switch2:${game.titleId ?? game.id}` }
}

export async function switch2Games(config: Config): Promise<EmulatedGame[]> {
  return withNames(config, (await loadSwitch2Games(config)).map(asEmulated))
}

export function fillSwitch2Art(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('switch2', config.steamGridDbKey, () => switch2Games(config), onUpdate)
}
