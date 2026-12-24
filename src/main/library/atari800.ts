import type { Config } from '../config'
import { discContent, type DiscGame } from './discs'
import { ATARI800_CORE, RETROARCH, X1_CORE } from './emulators'

/** RetroArch (Flatpak) with the Atari800 core, full-screen. It has a system ROM of its own and picks the machine by the game. */
export async function atari800Command(config: Config, game: DiscGame): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  // Loose disks open as a list, to swap between; a list can't hold zipped ones, so of those the first.
  const zipped = game.discs.some((disc) => /\.(zip|7z)$/i.test(disc))
  return { command, args: [...args, '-L', config.atari800Core ?? ATARI800_CORE, '-f', zipped ? game.path : await discContent(game)] }
}

/** RetroArch (Flatpak) with the X1 core (X Millennium), full-screen. It takes no lists: a game opens on its first disk. */
export function x1Command(config: Config, game: DiscGame): { command: string; args: string[] } {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.x1Core ?? X1_CORE, '-f', game.path] }
}

/** The short names MAME gives XE cartridges, in full. */
const XE_NAMES: Record<string, string> = {
  '1on1': 'One on One', aceaces: 'Ace of Aces', airball: 'Airball', archon: 'Archon', ballblzr: 'Ballblazer', bluemax: 'Blue Max',
  brnblstr: 'Barnyard Blaster', bughunt: 'Bug Hunt', bzone: 'Battlezone', ccastles: 'Crystal Castles', choplift: 'Choplifter!',
  commando: 'Commando', crimbstr: 'Crime Buster', crossbow: 'Crossbow', crossbowa: 'Crossbow (Alternate)', deflktor: 'Deflektor',
  drkchmbr: 'Dark Chambers', dsrtflcn: 'Desert Falcon', eaglnest: "Into the Eagle's Nest", fightnit: 'Fight Night',
  flgtsim2: 'Flight Simulator II', foodf: 'Food Fight', fractlus: 'Rescue on Fractalus!', gato: 'GATO', hardball: 'HardBall!',
  karateka: 'Karateka', ldrun: 'Lode Runner', mariobro: 'Mario Bros.', mean18: 'Mean 18', midimaze: 'MIDI Maze',
  midntmgc: "David's Midnight Magic", necroman: 'Necromancer', raiders2: 'Star Raiders II', sumrgams: 'Summer Games',
  thundfox: 'Thunderfox', ttoppler: 'Tower Toppler'
}
export const XE_TITLES = Object.fromEntries(Object.entries(XE_NAMES).flatMap(([name, title]) => [[`${name}.zip`, title], [`${name}.7z`, title]]))
