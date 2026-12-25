import { existsSync } from 'node:fs'
import { copyFile, mkdir, readdir, readFile, readlink, stat, symlink, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join, relative } from 'node:path'
import type { Config } from '../config'
import { discContent, dumpName, type DiscGame } from './discs'
import { A5200_CORE, arcadeCoreFile, ARDENS_CORE, ARDUOUS_CORE, ARES, FREECHAF_CORE, jaguarEmulator, PUAE_CORE, RETROARCH, sgxCoreFile, B2_CORE, TIC80_CORE, JOLLYCV_CORE, EIGHTYONE_CORE, THEODORE_CORE, VEMULATOR_CORE, XPET_CORE, XPLUS4_CORE, XVIC_CORE } from './emulators'
import { romRoot } from './emudeck'
import { gameDisks } from './x68000'

// The Arduboy, the VIC-20 and the Atari 5200, each in a RetroArch core that needs no BIOS; the
// SuperGrafx likewise (its CDs do need the System Card); and in RetroArch's MAME the PV-1000 and Arcadia 2001, which have
// no ROMs of their own, and the Game.com, Super A'Can and Super Cassette Vision, which need theirs. The Channel F's
// core needs its BIOS. The LaserActive opens in ares, the one emulator there is for it. The TIC-80 is a core of its own, no
// BIOS; the CDTV opens in the Amiga's, the Archimedes in MAME with its ROMs, and the Jaguar CD in BigPEmu, which alone plays it.
// The Gamate and the Game Master are MAME's too, as are the TRS-80 and the Astrocade. The PET is VICE's, the BBC Micro B2's.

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

export const tic80Command = (config: Config, game: DiscGame): { command: string; args: string[] } => open(config, config.tic80Core ?? TIC80_CORE, game.path)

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
export async function mameCommand(config: Config, game: DiscGame, data: string, machine: string, roms: string, slot: string, rom = game.path): Promise<{ command: string; args: string[] }> {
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

export const gamateCommand = (config: Config, game: DiscGame, data = join(DATA, 'gamate')): Promise<{ command: string; args: string[] }> =>
  mameCommand(config, game, data, 'gamate', join(romRoot(config), 'gamate'), 'cart')

/** The Game Master, its ROM under MAME's name for it, copied from the usual dump beside the games ("[BIOS] Hartung Game Master (Germany).zip"). */
export async function gmasterCommand(config: Config, game: DiscGame, data = join(DATA, 'gmaster')): Promise<{ command: string; args: string[] }> {
  const roms = join(romRoot(config), 'gmaster')
  const kept = join(data, 'gmaster', 'd78c11agu_e19.u1')
  const dump = (await readdir(roms).catch(() => [] as string[])).find((name) => /^\[BIOS\].*\.(bin|zip)$/i.test(name))
  if (dump && !existsSync(kept)) {
    await mkdir(join(data, 'gmaster'), { recursive: true })
    const [rom] = await gameDisks({ path: join(roms, dump) } as DiscGame, data, ['bin'])
    if (rom) await copyFile(rom, kept)
  }
  return mameCommand(config, game, data, 'gmaster', `${roms};${data}`, 'cart')
}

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

/** MAME's A3000, the Archimedes of the tab's model, with RISC OS 3.11 and the game's first disk in its drive. */
export const archimedesCommand = (config: Config, game: DiscGame, data = join(DATA, 'archimedes')): Promise<{ command: string; args: string[] }> =>
  mameCommand(config, game, data, 'aa3000 -bios 311', join(romRoot(config), 'archimedes'), 'flop1')

/** A link at `link` to `target`, made anew if it leads elsewhere. */
async function linkTo(target: string, link: string): Promise<string> {
  const now = await readlink(link).catch(() => undefined)
  if (now === target) return link
  if (now !== undefined) await unlink(link)
  await symlink(target, link)
  return link
}

/**
 * PUAE with a CDTV's disc. It takes any CD for a CD32's unless its path has "CDTV" in it, in capitals, which roms/cdtv
 * hasn't. So a disc is opened through a link to that folder, named CDTV; a zip, which PUAE unpacks elsewhere and calls
 * by its own file name, through a link of its own. Both keep the dump's name: PUAE tells PAL from NTSC by its region.
 */
export async function cdtvCommand(config: Config, game: DiscGame, data = join(DATA, 'cdtv')): Promise<{ command: string; args: string[] }> {
  await mkdir(data, { recursive: true })
  const run = (content: string): { command: string; args: string[] } => open(config, config.puaeCore ?? PUAE_CORE, content)
  const zip = /\.(zip|7z)$/i.exec(game.discs[0] ?? game.path)
  if (zip) return run(await linkTo(game.discs[0] ?? game.path, join(data, `${basename(game.discs[0] ?? game.path, zip[0])} (CDTV)${zip[0]}`)))
  const roms = join(romRoot(config), 'cdtv')
  const link = await linkTo(roms, join(data, 'CDTV'))
  const inside = (file: string): string => join(link, relative(roms, file))
  if (game.discs.length < 2) return run(inside(game.path))
  const list = join(data, `${dumpName(game)} (CDTV).m3u`)
  await writeFile(list, game.discs.map(inside).join('\n') + '\n')
  return run(list)
}

const SECTOR = 2352

/**
 * A CloneCD image's tracks as a .cue. A Jaguar CD has two sessions, all of it audio tracks. The .ccd counts the disc's sectors
 * from its start, but its .img leaves out the gap between the sessions, so the second one's tracks are that much earlier in it.
 */
export function ccdToCue(ccd: string, img: string, size: number): string {
  const entries = ccd.split(/^\[Entry \d+\]\s*$/m).slice(1).map((part) => {
    const value = (key: string): number => Number(new RegExp(`^${key}=(\\S+)`, 'm').exec(part)?.[1])
    return { session: value('Session'), point: value('Point'), control: value('Control'), at: value('PLBA') }
  })
  const end = Math.max(...entries.filter((e) => e.point === 0xa2).map((e) => e.at))
  const sessions = Math.max(...entries.map((e) => e.session))
  const gap = sessions > 1 ? (end - size / SECTOR) / (sessions - 1) : 0
  const tracks = entries.filter((e) => e.point >= 1 && e.point <= 99).sort((a, b) => a.point - b.point)
  if (!tracks.length || !Number.isInteger(gap) || gap < 0) throw new Error('not a disc image this can read')
  const two = (n: number): string => String(n).padStart(2, '0')
  const lines = [`FILE "${img}" BINARY`]
  let session = 0
  for (const track of tracks) {
    if (sessions > 1 && track.session !== session) lines.push(`REM SESSION ${two(track.session)}`)
    session = track.session
    const at = track.at - gap * (track.session - 1)
    lines.push(`  TRACK ${two(track.point)} ${track.control & 4 ? 'MODE1/2352' : 'AUDIO'}`, `    INDEX 01 ${two(Math.floor(at / 4500))}:${two(Math.floor(at / 75) % 60)}:${two(at % 75)}`)
  }
  return lines.join('\n') + '\n'
}

/** BigPEmu with a Jaguar CD's disc. It can't read a .ccd, so that opens by a .cue written for it. */
export async function jaguarCdCommand(config: Config, game: DiscGame, data = join(DATA, 'atarijaguarcd')): Promise<{ command: string; args: string[] }> {
  const command = jaguarEmulator(config)
  if (!command) throw new Error('BigPEmu not found')
  if (!/\.ccd$/i.test(game.path)) return { command, args: [game.path] }
  const base = game.path.slice(0, -4)
  const img = [`${base}.img`, `${base}.IMG`].find((path) => existsSync(path))
  if (!img) throw new Error(`no .img beside ${game.path}`)
  await mkdir(data, { recursive: true })
  const cue = join(data, `${game.title.replace(/[/\\:*?"<>|]/g, '_')}.cue`)
  await writeFile(cue, ccdToCue(await readFile(game.path, 'utf8'), img, (await stat(img)).size))
  return { command, args: [cue] }
}

export const petCommand = async (config: Config, game: DiscGame): Promise<{ command: string; args: string[] }> =>
  open(config, config.xpetCore ?? XPET_CORE, game.discs.some((disc) => /\.(zip|7z)$/i.test(disc)) ? game.path : await discContent(game))

/** B2 with a BBC Micro disk. It doesn't open zips, so a zipped disk is unpacked first. */
export async function bbcMicroCommand(config: Config, game: DiscGame, data = join(DATA, 'bbcmicro')): Promise<{ command: string; args: string[] }> {
  const [disk] = await gameDisks(game, data, ['ssd', 'dsd'])
  return open(config, config.b2Core ?? B2_CORE, disk ?? game.path)
}

/** MAME's TRS-80 Model I with Level II BASIC: a program loaded straight into its memory, or a disk in its first drive. */
export async function trs80Command(config: Config, game: DiscGame, data = join(DATA, 'trs-80')): Promise<{ command: string; args: string[] }> {
  const [file = game.path] = await gameDisks(game, data, ['cmd', 'dsk', 'dmk', 'jv1'])
  return mameCommand(config, game, data, 'trs80l2', join(romRoot(config), 'trs-80'), /\.cmd$/i.test(file) ? 'quickload' : 'floppydisk1', file)
}

export const astrocadeCommand = (config: Config, game: DiscGame, data = join(DATA, 'astrocde')): Promise<{ command: string; args: string[] }> =>
  mameCommand(config, game, data, 'astrocde', join(romRoot(config), 'astrocde'), 'cart')

/** JollyCV, which takes a .rom or .bin for a CreatiVision's, a zip by what's in it. It needs bioscv.rom in RetroArch's system folder. */
export const crvisionCommand = (config: Config, game: DiscGame): { command: string; args: string[] } => open(config, config.jollyCvCore ?? JOLLYCV_CORE, game.path)

/** VeMUlator with a Dreamcast memory card's game. No BIOS. */
export const vmuCommand = (config: Config, game: DiscGame): { command: string; args: string[] } => open(config, config.vemulatorCore ?? VEMULATOR_CORE, game.path)

export const vsmileCommand = (config: Config, game: DiscGame, data = join(DATA, 'vsmile')): Promise<{ command: string; args: string[] }> =>
  mameCommand(config, game, data, 'vsmile', join(romRoot(config), 'vsmile'), 'cart')

export const ti99Command = (config: Config, game: DiscGame, data = join(DATA, 'ti99')): Promise<{ command: string; args: string[] }> =>
  mameCommand(config, game, data, 'ti99_4a', join(romRoot(config), 'ti99'), 'cart')

/** EightyOne, which loads and starts a ZX81's tape by itself. No BIOS. */
export const zx81Command = (config: Config, game: DiscGame): { command: string; args: string[] } => open(config, config.eightyOneCore ?? EIGHTYONE_CORE, game.path)

/** Theodore, which picks the Thomson (MO5, TO8...) by the file's name and starts it. No BIOS. */
export const motoCommand = (config: Config, game: DiscGame): { command: string; args: string[] } => open(config, config.theodoreCore ?? THEODORE_CORE, game.path)

/** What to type to start a Dragon's tape: its first block says if it holds BASIC (type 0) or machine code (2). */
export function dragonTapeCommand(tape: Buffer): string {
  const at = tape.indexOf(Buffer.from([0x55, 0x3c, 0x00, 0x0f]))
  return at >= 0 && tape[at + 12] === 0 ? 'CLOAD\\nRUN\\n' : 'CLOADM:EXEC\\n'
}

/** MAME's Dragon 32: a cartridge starts by itself, a tape by the command typed for it. */
export async function dragon32Command(config: Config, game: DiscGame, data = join(DATA, 'dragon32')): Promise<{ command: string; args: string[] }> {
  const [file = game.path] = await gameDisks(game, data, ['cas', 'wav', 'ccc', 'rom'])
  const roms = join(romRoot(config), 'dragon32')
  if (!/\.(cas|wav)$/i.test(file)) return mameCommand(config, game, data, 'dragon32', roms, 'cart', file)
  const typed = /\.cas$/i.test(file) ? dragonTapeCommand(await readFile(file)) : 'CLOADM:EXEC\\n'
  return mameCommand(config, game, data, `dragon32 -autoboot_delay 4 -autoboot_command ${typed}`, roms, 'cass', file)
}

/** VICE's Plus/4, which loads and starts disks, tapes and programs by itself. No BIOS. */
export const xplus4Command = async (config: Config, game: DiscGame): Promise<{ command: string; args: string[] }> =>
  open(config, config.xplus4Core ?? XPLUS4_CORE, game.discs.some((disc) => /\.(zip|7z)$/i.test(disc)) ? game.path : await discContent(game))

/** MAME's PocketStation, which reads .gme saves only (the 128 KB card and its header). */
export const pocketstationCommand = (config: Config, game: DiscGame, data = join(DATA, 'pocketstation')): Promise<{ command: string; args: string[] }> =>
  mameCommand(config, game, data, 'pockstat', join(romRoot(config), 'pocketstation'), 'cart')

/** MAME's Coleco Adam: Digital Data Packs, disks and cartridges all start by themselves. */
export async function adamCommand(config: Config, game: DiscGame, data = join(DATA, 'adam')): Promise<{ command: string; args: string[] }> {
  const [file = game.path] = await gameDisks(game, data, ['ddp', 'dsk', 'col', 'rom', 'bin'])
  return mameCommand(config, game, data, 'adam', join(romRoot(config), 'adam'), /\.ddp$/i.test(file) ? 'cass1' : /\.dsk$/i.test(file) ? 'flop1' : 'cart1', file)
}

/** MAME's Oric Atmos: a tape by the command typed for it, a disk with Oric's own Microdisc drive plugged in. */
export async function oricCommand(config: Config, game: DiscGame, data = join(DATA, 'oric')): Promise<{ command: string; args: string[] }> {
  const [file = game.path] = await gameDisks(game, data, ['tap', 'dsk', 'wav'])
  const roms = join(romRoot(config), 'oric')
  if (/\.dsk$/i.test(file)) return mameCommand(config, game, data, 'orica -ext microdisc', roms, 'flop1', file)
  return mameCommand(config, game, data, 'orica -autoboot_delay 4 -autoboot_command CLOAD""\\n', roms, 'cass', file)
}
