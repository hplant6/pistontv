import { existsSync } from 'node:fs'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Config } from '../config'
import { discContent, type DiscGame } from './discs'
import { A5200_CORE, arcadeCoreFile, ARDENS_CORE, ARDUOUS_CORE, ARES, FREECHAF_CORE, RETROARCH, sgxCoreFile, XVIC_CORE } from './emulators'
import { romRoot } from './emudeck'
import { gameDisks } from './x68000'

// The Arduboy, the VIC-20 and the Atari 5200, each in a RetroArch core that needs no BIOS; the
// SuperGrafx likewise (its CDs do need the System Card); and in RetroArch's MAME the PV-1000 and Arcadia 2001, which have
// no ROMs of their own, and the Game.com, Super A'Can and Super Cassette Vision, which need theirs. The Channel F's
// core needs its BIOS. The LaserActive opens in ares, the one emulator there is for it.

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

export const channelfCommand = (config: Config, game: DiscGame): { command: string; args: string[] } => open(config, config.freeChafCore ?? FREECHAF_CORE, game.path)

/** ares with a Mega LD disc's image, full-screen, never asking for a file. */
export function laserActiveCommand(config: Config, game: DiscGame): { command: string; args: string[] } {
  const [command, ...args] = config.ares ?? ARES
  return { command, args: [...args, '--system', 'LaserActive (SEGA PAC)', '--fullscreen', '--no-file-prompt', game.path] }
}

/**
 * The Game.com's two ROMs under the names MAME looks for, copied into `data` from the usual dumps beside the games
 * ("[BIOS] Tiger Game.com (USA) (Internal).zip" and "(External)"). MAME's own gamecom.zip there needs none of this.
 */
async function gamecomRoms(roms: string, data: string): Promise<void> {
  const names = await readdir(roms).catch(() => [] as string[])
  if (names.some((name) => /^gamecom\.(zip|7z)$/i.test(name))) return
  await mkdir(join(data, 'gamecom'), { recursive: true })
  for (const part of ['internal', 'external']) {
    const kept = join(data, 'gamecom', `${part}.bin`)
    const dump = names.find((name) => /^\[BIOS\]/i.test(name) && name.toLowerCase().includes(`(${part})`) && /\.(tgc|bin|zip)$/i.test(name))
    if (existsSync(kept) || !dump) continue
    const [rom] = await gameDisks({ path: join(roms, dump) } as DiscGame, data, ['tgc', 'bin'])
    if (rom) await copyFile(rom, kept)
  }
}

/** RetroArch's MAME, which takes a command line in a file: the machine, where its ROMs are and the game in its slot. */
async function mameCommand(config: Config, game: DiscGame, data: string, machine: string, roms: string, slot: string, rom = game.path): Promise<{ command: string; args: string[] }> {
  await mkdir(data, { recursive: true })
  const content = join(data, `${game.title.replace(/[/\\:*?"<>|]/g, '_')}.cmd`)
  await writeFile(content, `${machine} -rompath "${roms}" -${slot} "${rom}"\n`)
  return open(config, arcadeCoreFile(config, 'mame'), content)
}

const DATA = join(homedir(), '.local', 'share', 'steamtv')

export async function gamecomCommand(config: Config, game: DiscGame, data = join(DATA, 'gamecom')): Promise<{ command: string; args: string[] }> {
  const roms = join(romRoot(config), 'gamecom')
  await gamecomRoms(roms, data)
  return mameCommand(config, game, data, 'gamecom', `${roms};${data}`, 'cartridge1')
}

export const pv1000Command = (config: Config, game: DiscGame, data = join(DATA, 'pv1000')): Promise<{ command: string; args: string[] }> =>
  mameCommand(config, game, data, 'pv1000', join(romRoot(config), 'pv1000'), 'cart')

export const arcadiaCommand = (config: Config, game: DiscGame, data = join(DATA, 'arcadia')): Promise<{ command: string; args: string[] }> =>
  mameCommand(config, game, data, 'arcadia', join(romRoot(config), 'arcadia'), 'cart')

export const scvCommand = (config: Config, game: DiscGame, data = join(DATA, 'scv')): Promise<{ command: string; args: string[] }> =>
  mameCommand(config, game, data, 'scv', join(romRoot(config), 'scv'), 'cart')

/** A Super A'Can cartridge of several chips, zipped as one file each (Super Dragon Force), joined as MAME wants it: the biggest first. */
async function joinedRom(game: DiscGame, data: string): Promise<string> {
  const parts = await gameDisks(game, data, ['bin'])
  if (!/\.zip$/i.test(game.path) || parts.length < 2) return game.path
  const chips = (await Promise.all(parts.map((path) => readFile(path)))).sort((a, b) => b.length - a.length)
  const rom = join(data, `${game.title.replace(/[/\\:*?"<>|]/g, '_')}.bin`)
  await writeFile(rom, Buffer.concat(chips))
  return rom
}

export async function supracanCommand(config: Config, game: DiscGame, data = join(DATA, 'supracan')): Promise<{ command: string; args: string[] }> {
  await mkdir(data, { recursive: true })
  return mameCommand(config, game, data, 'supracan', join(romRoot(config), 'supracan'), 'cart', await joinedRom(game, data))
}

export const sgxCommand = async (config: Config, game: DiscGame): Promise<{ command: string; args: string[] }> => open(config, sgxCoreFile(config), await discContent(game))
