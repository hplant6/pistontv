import { existsSync } from 'node:fs'
import { open, readdir, readFile, stat, statfs } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import type { ConsoleTab } from '../shared/types'
import type { Config } from './config'
import { launches, tellingLines, type LaunchRecord } from './launchLog'
import { CORES, emulatorInstalled } from './library/emulators'
import { romRoot } from './library/emudeck'
import { DEFAULT_EMULATORS, emulatorName, gameFiles } from './library/gameOptions'
import { steamRoot } from './library/recents'
import { steamState } from './library/steam'

// Why a game won't start (Henry 2026-12-27): what pistonTV can see for itself, said plainly, for the card that comes up
// when one closes as it starts and for the assistant to work from. It only looks: nothing here changes anything.

export interface Finding {
  /** 'problem': this alone would stop it. 'maybe': worth a look. */
  level: 'problem' | 'maybe' | 'fine'
  text: string
}

/** The console's own files RetroArch's core wants in its system folder: every group needs one of its names. (docs/guides/emulators.md) */
const SYSTEM_FILES: Record<string, { groups: string[][]; must: boolean }> = {
  segacd: { groups: [['bios_CD_U.bin', 'bios_CD_E.bin', 'bios_CD_J.bin']], must: true },
  neogeocd: { groups: [['neocd/neocd_z.rom', 'neocd/neocd.bin', 'neocd/uni-bioscd.rom', 'neocd/front-sp1.bin', 'neocd/top-sp1.bin', 'neocd/000-lo.lo', 'neocd_z.rom']], must: true },
  pcfx: { groups: [['pcfx.rom']], must: true },
  '3do': { groups: [['panafz1.bin', 'panafz10.bin', 'panafz10-norsa.bin', 'panafz10e-anvil.bin', 'goldstar.bin', 'sanyotry.bin', '3do_arcade_saot.bin']], must: true },
  intellivision: { groups: [['exec.bin'], ['grom.bin']], must: true },
  odyssey2: { groups: [['o2rom.bin', 'c52.bin', 'g7400.bin', 'jopac.bin']], must: true },
  lynx: { groups: [['lynxboot.img']], must: true },
  fds: { groups: [['disksys.rom']], must: true },
  tgcd: { groups: [['syscard3.pce', 'syscard2.pce', 'syscard1.pce', 'gexpress.pce']], must: true },
  pcenginecd: { groups: [['syscard3.pce', 'syscard2.pce', 'syscard1.pce', 'gexpress.pce']], must: true },
  colecovision: { groups: [['colecovision.rom', 'coleco.rom']], must: false },
  macintosh: { groups: [['MacII.ROM']], must: true },
  atarist: { groups: [['tos.img']], must: true },
  crvision: { groups: [['bioscv.rom']], must: true },
  channelf: { groups: [['sl31253.bin', 'sl90025.bin'], ['sl31254.bin']], must: true },
  cdtv: { groups: [['kick34005.A500'], ['kick34005.CDTV']], must: true },
  amigacd32: { groups: [['kick40060.CD32']], must: false },
  palm: { groups: [['palmos41-en-m515.rom']], must: true },
  saturn: { groups: [['kronos/saturn_bios.bin', 'saturn_bios.bin']], must: false },
  saturnjp: { groups: [['kronos/saturn_bios.bin', 'saturn_bios.bin']], must: false }
}
/** MAME's own sets for a computer or console, kept beside its games. */
const BESIDE: Record<string, string[]> = {
  apple2gs: ['apple2gs.zip'], scv: ['scv.zip'], gamate: ['gamate.zip'], 'trs-80': ['trs80l2.zip'], astrocde: ['astrocde.zip'], atom: ['atom.zip'], vsmile: ['vsmile.zip'],
  ti99: ['ti99_4a.zip'], dragon32: ['dragon32.zip'], pocketstation: ['pockstat.zip'], adam: ['adam.zip'], oric: ['orica.zip'], archimedes: ['aa310.zip', 'aa3000.zip']
}
/** Where the bigger emulators keep a log of their own. */
const OWN_LOGS: Record<string, string[]> = {
  switch: ['.config/Ryujinx/Logs', 'Applications/publish/Logs', 'Applications/publish/portable/Logs'],
  ps3: ['.cache/rpcs3/RPCS3.log', '.cache/rpcs3/log'],
  ps2: ['.config/PCSX2/logs/emulog.txt'],
  psx: ['.local/share/duckstation/duckstation.log'],
  wiiu: ['.local/share/Cemu/log.txt'],
  gamecube: ['.var/app/org.DolphinEmu.dolphin-emu/data/dolphin-emu/Logs/dolphin.log'],
  wii: ['.var/app/org.DolphinEmu.dolphin-emu/data/dolphin-emu/Logs/dolphin.log']
}

const list = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`)
const size = (bytes: number): string => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : bytes >= 1e6 ? `${Math.round(bytes / 1e6)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`)
const tidy = (path: string): string => path.replace(homedir(), '~')

/** RetroArch's system folder: as its settings have it, else its own. */
export async function systemFolder(home = homedir()): Promise<string> {
  const base = join(home, '.var', 'app', 'org.libretro.RetroArch', 'config', 'retroarch')
  const text = await readFile(join(base, 'retroarch.cfg'), 'utf8').catch(() => '')
  const set = /^system_directory\s*=\s*"([^"]+)"/m.exec(text)?.[1]
  if (!set || set === 'default') return join(base, 'system')
  return set.startsWith('~') ? join(home, set.slice(1)) : set.startsWith(':') ? join(base, set.slice(1)) : set
}

/** Which of these a folder is short of. One there in other capitals is said: Linux tells them apart. */
export async function missingFiles(folder: string, groups: string[][]): Promise<{ want: string[]; as?: string }[]> {
  const out: { want: string[]; as?: string }[] = []
  for (const want of groups) {
    if (want.some((name) => existsSync(join(folder, name)))) continue
    let as: string | undefined
    for (const name of want) {
      const beside = await readdir(join(folder, dirname(name))).catch(() => [] as string[])
      as ??= beside.find((f) => f.toLowerCase() === basename(name).toLowerCase())
    }
    out.push({ want, ...(as && { as }) })
  }
  return out
}

/** What's wrong with a file on the face of it: empty, or not what its name says. */
export async function fileTrouble(path: string): Promise<string | null> {
  const info = await stat(path).catch(() => null)
  if (!info) return `${basename(path)} isn’t there any more`
  if (info.isDirectory()) return (await readdir(path).catch(() => ['?'])).length ? null : `${basename(path)} is an empty folder`
  if (!info.size) return `${basename(path)} is empty (0 bytes), so it didn’t copy properly`
  const file = await open(path).catch(() => null)
  if (!file) return `${basename(path)} can’t be opened: pistonTV isn’t allowed to read it`
  try {
    const head = (await file.read(Buffer.alloc(16), 0, 16, 0)).buffer.toString('latin1')
    if (/^\s*<(!doctype|html)/i.test(head)) return `${basename(path)} is a web page, not a game: the download went wrong`
    const wants = { zip: 'PK', '7z': '7z', chd: 'MComprHD' }[path.split('.').pop()!.toLowerCase()]
    if (wants && !head.startsWith(wants)) return `${basename(path)} is damaged, or isn’t really a .${path.split('.').pop()}`
  } catch {
    return `${basename(path)} can’t be read: its drive may be failing or gone`
  } finally {
    await file.close()
  }
  return null
}

async function consoleFiles(config: Config, platform: string, files: string[], moved: boolean, home: string): Promise<Finding[]> {
  const out: Finding[] = []
  const wanted = SYSTEM_FILES[platform]
  if (wanted) {
    const folder = await systemFolder(home)
    for (const { want, as } of await missingFiles(folder, wanted.groups))
      out.push(
        as
          ? { level: 'problem', text: `The console’s own file is named ${as}, but it has to be ${want.find((w) => basename(w).toLowerCase() === as.toLowerCase())}, capitals and all, in ${tidy(folder)}` }
          : { level: wanted.must && !moved ? 'problem' : 'maybe', text: `The console’s own file (its BIOS) isn’t there: ${list(want)}, in ${tidy(folder)}` }
      )
  }
  const beside = BESIDE[platform]
  if (beside && files[0]) {
    const folder = dirname(files[0])
    const root = join(romRoot(config), basename(folder))
    if (!beside.some((name) => existsSync(join(folder, name)) || existsSync(join(root, name)))) out.push({ level: moved ? 'maybe' : 'problem', text: `The machine’s own ROMs aren’t beside its games: ${list(beside)}, in ${tidy(folder)}` })
  }
  if (platform === 'switch' && !['.config/Ryujinx/system/prod.keys', 'Applications/publish/portable/system/prod.keys'].some((p) => existsSync(join(home, p)))) out.push({ level: 'maybe', text: 'Ryujinx has no keys (prod.keys) that pistonTV can find. It needs those from your own Switch, and its firmware' })
  if (platform === 'ps3' && existsSync(join(home, '.config', 'rpcs3')) && !existsSync(join(home, '.config', 'rpcs3', 'dev_flash', 'vsh'))) out.push({ level: 'problem', text: 'RPCS3 has no PS3 firmware yet. In Desktop Mode, open RPCS3 and choose File, then Install Firmware' })
  if (platform === 'xbox') {
    const toml = await readFile(join(home, '.var', 'app', 'app.xemu.xemu', 'data', 'xemu', 'xemu', 'xemu.toml'), 'utf8').catch(() => '')
    for (const [key, what] of [['bootrom_path', 'boot ROM'], ['flashrom_path', 'BIOS'], ['hdd_path', 'hard drive image']]) {
      const path = new RegExp(`^${key}\\s*=\\s*['"]([^'"]*)['"]`, 'm').exec(toml)?.[1]
      if (toml && (!path || !existsSync(path))) out.push({ level: 'problem', text: `xemu’s ${what} ${path ? `isn’t where its settings say (${tidy(path)})` : 'hasn’t been chosen in its settings'}` })
    }
  }
  if (platform === 'ps2' || platform === 'psx') {
    const folder = join(dirname(romRoot(config)), 'bios')
    const names = await readdir(folder).catch(() => null)
    const right = platform === 'ps2' ? /^(scph-?[3-9]\d{4}|ps2).*\.(bin|rom0)$/i : /^(scph-?(1|5|7|9|10)\d*|ps1|psxonpsp).*\.(bin|rom)$/i
    if (names && !names.some((n) => right.test(n))) out.push({ level: 'maybe', text: `No ${platform === 'ps2' ? 'PS2' : 'PlayStation'} BIOS that pistonTV knows by name is in ${tidy(folder)}` })
  }
  return out
}

/** The newest file at one of these places, if it was written since `since`. */
async function ownLog(platform: string, since: number, home: string): Promise<string[]> {
  for (const place of OWN_LOGS[platform] ?? []) {
    let path = join(home, place)
    let info = await stat(path).catch(() => null)
    if (info?.isDirectory()) {
      const inside = await Promise.all((await readdir(path)).map(async (n) => ({ p: join(path, n), s: await stat(join(path, n)).catch(() => null) })))
      const newest = inside.filter((f) => f.s?.isFile()).sort((a, b) => b.s!.mtimeMs - a.s!.mtimeMs)[0]
      if (!newest) continue
      path = newest.p
      info = newest.s
    }
    if (!info?.isFile() || info.mtimeMs < since) continue
    const file = await open(path).catch(() => null)
    if (!file) continue
    const length = Math.min(info.size, 128 * 1024)
    const { buffer } = await file.read(Buffer.alloc(length), 0, length, info.size - length)
    await file.close()
    return tellingLines(buffer.toString('utf8'), 14)
  }
  return []
}

export interface GameCheck {
  findings: Finding[]
  /** What it opens in. */
  opensIn: string
  /** How it's gone lately, newest first. */
  tries: LaunchRecord[]
  /** What the emulator said the last time, and its own log of it. */
  said: string[]
  log: string[]
}

/** Everything pistonTV can see about why a game might not start. */
export async function checkGame(config: Config, id: string, home = homedir()): Promise<GameCheck> {
  const platform = id.slice(0, id.indexOf(':'))
  const tries = (await launches()).filter((r) => r.id === id).slice(-4).reverse()
  const last = tries[0]
  const said = last?.said ? tellingLines(last.said) : []
  const findings: Finding[] = []

  if (platform === 'steam') {
    const appid = id.slice(6)
    const state = await steamState(steamRoot(config), appid)
    if (!state) findings.push({ level: 'problem', text: 'It isn’t installed, as far as Steam’s records on this box say' })
    else {
      if (state.missing) findings.push({ level: 'problem', text: 'Steam has marked some of its files as missing. Having Steam check its files puts them back' })
      if (state.corrupt) findings.push({ level: 'problem', text: 'Steam has marked some of its files as damaged. Having Steam check its files puts them right' })
      if (state.updating) findings.push({ level: 'problem', text: 'Steam is part-way through updating it. It starts once that’s finished' })
      else if (state.updateNeeded) findings.push({ level: 'maybe', text: 'It has an update waiting, which Steam installs before it starts' })
      if (!state.folder) findings.push({ level: 'problem', text: 'Steam says it’s installed, but its folder is gone' })
    }
    return { findings, opensIn: 'Steam', tries, said, log: [] }
  }
  if (platform === 'shortcut' || platform === 'app') return { findings, opensIn: 'Steam, as a program added to it', tries, said, log: [] }

  const core = config.gameEmulators?.[id] ?? (platform === 'arcade' ? config.arcadeGameCores?.[id] : undefined)
  const own = DEFAULT_EMULATORS[platform]
  const opensIn = core ? `RetroArch (${core}), chosen for this game` : emulatorName(platform)
  if (core && !existsSync(join(CORES, `${core}_libretro.so`))) findings.push({ level: 'problem', text: `It’s set to open in the RetroArch core ${core}, which isn’t installed` })
  // (A platform that shares another's tab isn't known to it: then nothing's said.)
  else if (!core && own && emulatorInstalled(config, platform as ConsoleTab) === false) findings.push({ level: 'problem', text: `${emulatorName(platform)} isn’t installed${own.core ? ', or RetroArch is there without that core' : ''}` })

  const files = await gameFiles(config, id).catch(() => null)
  if (!files) findings.push({ level: 'problem', text: 'Its file isn’t where it was: it’s been moved or deleted, or its drive isn’t connected' })
  else {
    for (const path of files.there) {
      const trouble = await fileTrouble(path)
      if (trouble) findings.push({ level: 'problem', text: trouble })
    }
    if (files.missing.length) findings.push({ level: 'problem', text: `Part of it is missing: ${files.missing.slice(0, 4).map((f) => basename(f)).join(', ')}${files.missing.length > 4 ? ` and ${files.missing.length - 4} more` : ''}` })
    findings.push(...(await consoleFiles(config, platform, files.there, !!core, home)))
    if (files.there[0]) {
      const bytes = (await stat(files.there[0]).catch(() => null))?.size
      if (bytes && !findings.length) findings.push({ level: 'fine', text: `Its file is there and looks whole from the outside (${basename(files.there[0])}, ${size(bytes)})` })
    }
  }
  const room = await statfs(home).catch(() => null)
  if (room && room.bavail * room.bsize < 500e6) findings.push({ level: 'problem', text: `The box’s own drive is nearly full (${size(room.bavail * room.bsize)} left), which stops emulators saving and starting` })
  return { findings, opensIn, tries, said, log: last ? await ownLog(platform, last.at, home) : [] }
}
