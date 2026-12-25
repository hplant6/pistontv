import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, extname, join } from 'node:path'
import type { Config } from '../config'
import { cleanNoIntroTitle, type DiscGame } from './discs'
import { hypseusPath, protonPath, steamDir, vpinballPath } from './emulators'

// The machines RetroArch has nothing good for: the arcade's LaserDisc games, in Hypseus Singe, and pinball tables, in
// Visual Pinball. Each is its own program in ~/Applications. Taito's Type X was a Windows PC in a cabinet: its games are
// Windows programs, run under Proton.

/** Hypseus's own short names, which the games' folders carry. */
const LASERDISC_TITLES: Record<string, string> = {
  ace: 'Space Ace',
  astron: 'Astron Belt',
  badlands: 'Badlands',
  bega: "Bega's Battle",
  blazer: 'Star Blazer',
  cliff: 'Cliff Hanger',
  cobra: 'Cobra Command',
  cobraab: 'Cobra Command (Astron Belt hardware)',
  esh: "Esh's Aurunmilla",
  firefox: 'Firefox',
  galaxy: 'Galaxy Ranger',
  gpworld: 'GP World',
  interstellar: 'Interstellar Laser Fantasy',
  lair: "Dragon's Lair",
  lair2: "Dragon's Lair II: Time Warp",
  lgp: 'Laser Grand Prix',
  mach3: 'M.A.C.H. 3',
  roadblaster: 'Road Blaster',
  sdq: 'Super Don Quix-ote',
  starrider: 'Star Rider',
  timetrav: 'Time Traveler',
  tq: "Thayer's Quest",
  uvt: 'Us vs. Them'
}

/** The LaserDisc games in ES-DE's folders: each a folder of its own ("lair.daphne") with its film and its frame list. */
export async function laserdiscGames(root: string, platform: string): Promise<DiscGame[]> {
  const folders = (await readdir(root).catch(() => [] as string[])).filter((name) => /\.daphne$/i.test(name))
  return folders
    .map((folder) => {
      const path = join(root, folder)
      const name = folder.slice(0, -'.daphne'.length)
      return { id: `${platform}:${folder}`, title: LASERDISC_TITLES[name.toLowerCase()] ?? name, path, discs: [path] }
    })
    .filter((game) => existsSync(frameFile(game)))
    .sort((a, b) => a.title.localeCompare(b.title))
}

const shortName = (game: DiscGame): string => basename(game.path).replace(/\.daphne$/i, '')
const frameFile = (game: DiscGame): string => join(game.path, `${shortName(game)}.txt`)

/** Hypseus with a LaserDisc game: its frame list, then the options its own .commands file asks for (as ES-DE does). */
export async function hypseusCommand(config: Config, game: DiscGame): Promise<{ command: string; args: string[] }> {
  const command = hypseusPath(config)
  const name = shortName(game)
  const asked = (await readFile(join(game.path, `${name}.commands`), 'utf8').catch(() => '')).split(/\s+/).filter(Boolean)
  // Its pictures and sounds come beside it.
  const data = existsSync(join(dirname(command), 'pics')) ? ['-datadir', dirname(command)] : []
  return { command, args: [name, 'vldp', '-framefile', frameFile(game), '-fullscreen', '-gamepad', ...data, ...asked] }
}

/** A table's name from its file's: "Funhouse (Williams 1990)2.0b.vpx", "JP's Space Cadet v570_VPX8.vpx", "Gargamel_Park_v4.vpx". */
export function tableTitle(file: string): string {
  return cleanNoIntroTitle(file.replace(/_/g, ' ').replace(/\s+VPX\d*(?=\.\w+$)/i, ''))
}

export const vpinballCommand = (config: Config, game: DiscGame): { command: string; args: string[] } => ({ command: vpinballPath(config), args: ['-play', game.path] })

/** What a Type X game's folder starts: a script of the user's own, the program named as the folder, game.exe, or its only program. */
function typexProgram(folder: string, files: string[]): string | undefined {
  const programs = files.filter((file) => /\.exe$/i.test(file) && !/^(unins|setup|config)/i.test(file))
  const named = (name: string): string | undefined => programs.find((file) => file.toLowerCase() === `${name.toLowerCase()}.exe`)
  return files.find((file) => /\.sh$/i.test(file)) ?? named(folder.replace(/\.exe$/i, '')) ?? named('game') ?? (programs.length === 1 ? programs[0] : undefined)
}

/** The Type X's games: programs and scripts in roms/type-x, as ES-DE keeps them, or a folder for each game. */
export async function typexGames(root: string, platform: string): Promise<DiscGame[]> {
  const entries = (await readdir(root).catch(() => [] as string[])).filter((name) => !name.startsWith('.'))
  const games = await Promise.all(
    entries.map(async (name): Promise<DiscGame | undefined> => {
      // A file isn't a folder: reading it as one fails.
      const files = await readdir(join(root, name)).catch(() => null)
      const program = files ? typexProgram(name, files) : /\.(exe|sh|appimage)$/i.test(name) ? '' : undefined
      if (program === undefined) return undefined
      const path = join(root, name, program)
      return { id: `${platform}:${name}`, title: cleanNoIntroTitle(name.replace(/\.(exe|sh|appimage)$/i, '')), path, discs: [path] }
    })
  )
  return games.filter((game) => game !== undefined).sort((a, b) => a.title.localeCompare(b.title))
}

/** A Type X game: a Windows program under Proton, in its own folder (they look for their files there); a script by itself. */
export function typexCommand(config: Config, game: DiscGame): { command: string; args: string[]; cwd: string; env?: Record<string, string> } {
  const cwd = dirname(game.path)
  const kind = extname(game.path).toLowerCase()
  if (kind === '.sh') return { command: 'bash', args: [game.path], cwd }
  if (kind === '.appimage') return { command: game.path, args: [], cwd }
  return {
    command: protonPath(config),
    args: ['run', game.path],
    cwd,
    env: {
      STEAM_COMPAT_DATA_PATH: join(homedir(), '.local', 'share', 'steamtv', 'proton', 'type-x'),
      STEAM_COMPAT_CLIENT_INSTALL_PATH: steamDir(config)
    }
  }
}
