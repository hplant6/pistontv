import { execFile, spawn } from 'node:child_process'
import { mkdir, readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { LaunchKind } from '../shared/types'
import type { Config } from './config'
import { addPlaytime, recordPlay } from './history'
import { closeOutput, noteEnd, noteStart, outputFile, watchOutput } from './launchLog'
import { steamRoot } from './library/recents'
import { activeUserDir, isServiceName } from './library/steam'
import { arcadeCommand, arcadeEmulatorName, arcadeGames } from './library/arcade'
import { dreamcastContent, flycastCommand, loadDreamcastGames } from './library/dreamcastTab'
import { loadN64Games, mupen64Command } from './library/n64Tab'
import { kronosCommand, loadSaturnGames, saturnContent } from './library/saturnTab'
import { loadNesGames, mesenCommand } from './library/nesTab'
import { loadRegionalGames, regionalCommand, regionalPlatform, type RegionalPlatform } from './library/regionalTab'
import { loadFamicomGames, loadFdsGames } from './library/famicomTab'
import { loadSnesGames, snes9xCommand } from './library/snesTab'
import { loadGenesisGames, genesisPlusGxCommand } from './library/genesisTab'
import { loadSega32xGames, picodriveCommand } from './library/sega32xTab'
import { gameBoyCommand, loadGbcGames, loadGbGames } from './library/gameboyTab'
import { loadGbaGames, mgbaCommand } from './library/gbaTab'
import { loadLynxGames, lynxCommand } from './library/lynxTab'
import { loadNdsGames, melondsCommand } from './library/ndsTab'
import { loadAtari7800Games, prosystemCommand } from './library/atari7800Tab'
import { loadPico8Games, pico8Command } from './library/pico8Tab'
import { loadWasm4Games, wasm4Command } from './library/wasm4Tab'
import { loadNgageGames, eka2l1Command } from './library/ngageTab'
import { loadCdIGames, cdiCommand } from './library/cdimono1Tab'
import { loadColecoVisionGames, colecoCommand } from './library/colecovisionTab'
import { loadIntellivisionGames, intellivisionCommand } from './library/intellivisionTab'
import { loadOdyssey2Games, odyssey2Command } from './library/odyssey2Tab'
import { loadGameAndWatchGames, gameandwatchCommand } from './library/gameandwatchTab'
import { loadPokeMiniGames, pokeminiCommand } from './library/pokeminiTab'
import { loadMegaDuckGames, megaduckCommand } from './library/megaduckTab'
import { loadSupervisionGames, supervisionCommand } from './library/supervisionTab'
import { loadAtari2600Games, stellaCommand } from './library/atari2600Tab'
import { loadVirtualBoyGames, beetleVbCommand } from './library/virtualboyTab'
import { loadNgpcGames, beetleNgpCommand } from './library/ngpcTab'
import { loadNgpGames } from './library/ngpTab'
import { loadWonderSwanGames, beetleWswanCommand } from './library/wonderswanTab'
import { loadGx4000Games, cap32Command, setCap32Options } from './library/gx4000Tab'
import { loadSwitch2Games } from './library/switch2Tab'
import { azaharCommand, loadN3dsGames } from './library/n3dsTab'
import { gameGearCommand, loadGameGearGames } from './library/gamegearTab'
import { loadSegaCdGames, segaCdCommand, segaCdContent } from './library/segacdTab'
import { loadNeoGeoCdGames, neoGeoCdCommand, neoGeoCdContent } from './library/neogeocdTab'
import { loadPcfxGames, pcfxCommand, pcfxContent } from './library/pcfxTab'
import { loadThreeDoGames, threeDoCommand } from './library/threedoTab'
import { loadAmigaCd32Games, puaeCommand } from './library/amigacd32Tab'
import { loadVectrexGames, vecxCommand } from './library/vectrexTab'
import { amigaContent, loadAmigaGames } from './library/amigaTab'
import { c64Content, loadC64Games, viceCommand } from './library/c64Tab'
import { dosContent, loadDosGames, dosboxCommand } from './library/dosTab'
import { loadTg16Games, pceCommand, tg16Content } from './library/tg16Tab'
import { loadMasterSystemGames, masterSystemCommand } from './library/mastersystemTab'
import { jaguarCommand, loadJaguarGames } from './library/jaguarTab'
import { loadPs4Games, shadps4Command } from './library/ps4Tab'
import { loadVitaGames, vita3kCommand } from './library/vitaTab'
import { cemuCommand, loadWiiUGames } from './library/wiiuTab'
import { duckstationCommand, loadPsxGames } from './library/psxTab'
import { discContent } from './library/discs'
import { loadPspGames, ppssppCommand } from './library/pspTab'
import { RETROARCH, rpcs3Path, ryujinxPath, switch2Path } from './library/emulators'
import { dolphinCommand, loadGameCubeGames } from './library/gamecubeTab'
import { loadPs2Games, pcsx2Command } from './library/ps2Tab'
import { loadXboxGames, xemuCommand } from './library/xboxTab'
import { loadWiiGames } from './library/wiiTab'
import { loadPs3Games, rpcs3Args } from './library/ps3Tab'
import { loadSwitchGames } from './library/switchTab'
import { loadXbox360Games, xeniaCommand } from './library/xbox360Tab'
import { directCommand } from './appSetup'
import { ensurePlexController } from './plexController'
import { customApps } from './customApps'
import { childObject, childString, parseBinaryVdf, type VdfObject } from './library/vdf'
import { coreLaunch } from './library/gameOptions'
import { bringGameForward } from './gameFront'
import { onDesktop, stepAside } from './stepAside'

// Steam games and shortcuts launch through Steam, so Steam Input, the overlay menu
// and Gaming Mode's window switching behave as they would from Steam's own library.
// Emulated games (Switch, PS2, PSX, PSP, PS3, Xbox, Xbox 360, GameCube, Wii, Wii U, Dreamcast, Saturn, N64, NES, SNES, Genesis, 32X, arcade incl. Neo Geo) open in their emulator directly.

// Favorite Apps tile id -> the Steam shortcut it opens (matched by name, case-insensitive;
// the first of several names that exists). Override or extend with `favorites` in config.json.
const DEFAULT_FAVORITES: Record<string, string | string[]> = {
  youtube: 'VacuumTube',
  netflix: 'Netflix',
  disney: 'Disney+',
  emby: 'Emby Theater',
  prime: 'Prime Video',
  max: 'Max',
  hulu: 'Hulu',
  paramount: 'Paramount+',
  peacock: 'Peacock',
  tubi: 'Tubi',
  twitch: 'Twitch',
  jellyfin: 'Jellyfin',
  plex: ['Plex HTPC', 'Plex'],
  kodi: 'Kodi',
  stremio: 'Stremio',
  // EmuDeck names its shortcut EmulationStationDE; added by hand it's usually ES-DE.
  esde: ['EmulationStationDE', 'ES-DE', 'EmulationStation-DE']
}

// Tiles that open part of Steam itself rather than a shortcut.
const STEAM_PAGES: Record<string, string> = {
  steam: 'steam://open/games'
}

/** Non-Steam shortcuts launch by a 64-bit game id built from their 32-bit app id. */
export function shortcutGameId(appid: number): string {
  return ((BigInt(appid) << 32n) | 0x02000000n).toString()
}

/** shortcuts.vdf as last read: Home looks up every app tile's shortcut at each load, so it's read once a change. */
let shortcutsRead: { path: string; mtimeMs: number; size: number; vdf: VdfObject } | null = null

/**
 * The Steam account's shortcuts.vdf, or null when there's none to read (no shortcuts yet)
 * or it can't be read (caught mid-write): then no app has a shortcut, rather than Home
 * failing to load.
 */
async function shortcutsVdf(config: Config): Promise<VdfObject | null> {
  const userDir = await activeUserDir(steamRoot(config))
  if (!userDir) return null
  const path = join(userDir, 'config', 'shortcuts.vdf')
  try {
    const { mtimeMs, size } = await stat(path)
    if (shortcutsRead?.path === path && shortcutsRead.mtimeMs === mtimeMs && shortcutsRead.size === size) return shortcutsRead.vdf
    const vdf = parseBinaryVdf(await readFile(path))
    shortcutsRead = { path, mtimeMs, size, vdf }
    return vdf
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error(`steamtv: could not read ${path}:`, err)
    return null
  }
}

async function shortcutAppId(config: Config, name: string): Promise<number | null> {
  const vdf = await shortcutsVdf(config)
  if (!vdf) return null
  for (const entry of Object.values(childObject(vdf, 'shortcuts') ?? {})) {
    if (typeof entry === 'object' && childString(entry, 'AppName')?.toLowerCase() === name.toLowerCase()) {
      return Number(childString(entry, 'appid'))
    }
  }
  return null
}

/** The steam:// URL for a Recents card or Favorite Apps tile, or null if it can't be launched. */
export async function launchUrl(config: Config, kind: LaunchKind, id: string): Promise<string | null> {
  if (kind === 'recent') {
    const [source, appid] = id.split(':')
    if (source === 'steam') return `steam://rungameid/${appid}`
    if (source === 'shortcut') return `steam://rungameid/${shortcutGameId(Number(appid))}`
    return null
  }
  if (STEAM_PAGES[id]) return STEAM_PAGES[id]
  const names = [config.favorites?.[id] ?? DEFAULT_FAVORITES[id] ?? customApps(config).find((app) => app.id === id)?.shortcuts ?? []].flat()
  for (const name of names) {
    const appid = await shortcutAppId(config, name)
    if (appid) return `steam://rungameid/${shortcutGameId(appid)}`
  }
  return null
}

// What steamtv launched, for naming it in the closing animation.
const launchedNames = new Map<number, string>()
let emulatorGame: string | undefined
/** Whether what pistonTV runs itself is an app (Kodi, Plex) rather than an emulated game. */
let directIsApp = false
/** When that app was opened. */
let directAppOpenedAt = 0
/** Steam app ids pistonTV launched that are apps (streaming shortcuts), not games. */
const launchedApps = new Set<number>()

/** Name of what steamtv launched for a Steam app id, or of its running emulator game. */
export function launchedName(target: number | 'emulator'): string | undefined {
  return target === 'emulator' ? emulatorGame : launchedNames.get(target)
}

/**
 * Whether what's running is a game, so a remote's Home asks twice before closing it.
 * Anything pistonTV didn't launch counts as one: closing a game unsaved is the worse mistake.
 */
export function launchedIsGame(target: number | 'emulator'): boolean {
  return target === 'emulator' ? !directIsApp : !launchedApps.has(target)
}

/** How long ago pistonTV opened the app it runs itself (Kodi, Plex), or null if what it runs is a game. */
export function directAppAge(): number | null {
  return directIsApp ? Date.now() - directAppOpenedAt : null
}

/** The 32-bit app id gamescope reports for a steam://rungameid/<id> launch. */
function appIdOf(url: string): number | null {
  const id = /^steam:\/\/rungameid\/(\d+)$/.exec(url)?.[1]
  if (!id) return null
  const big = BigInt(id)
  // Steam games use their app id; shortcuts a 64-bit id with the app id on top.
  return Number(big >> 32n ? big >> 32n : big)
}

/**
 * Runs a program on its own. `played`: the game (or app) it is, whose play time grows by how
 * long it runs. Timed on the monotonic clock, which stops while the box sleeps, so a game
 * left open overnight in sleep doesn't count the night.
 */
function run(
  command: string,
  args: string[],
  { env = {}, cwd, played }: { env?: Record<string, string>; cwd?: string; played?: string } = {}
): Promise<boolean> {
  // What a game's emulator says is kept, with how it ended (launchLog.ts), for when one won't start.
  const output = played ? outputFile() : null
  const said = output?.fd ?? 'ignore'
  const child = spawn(command, args, { detached: true, stdio: ['ignore', said, said], cwd, env: { ...process.env, ...env } })
  closeOutput(output)
  const record = played ? noteStart(played, [command, ...args]) : null
  const stopWatching = watchOutput(output?.path)
  // Whether it started at all: a program that isn't there (an emulator not installed, no Flatpak) fails
  // at once, and the launch then says so, rather than the "Launching" overlay waiting out its timeout.
  const started = new Promise<boolean>((resolve) => {
    child.once('spawn', () => resolve(true))
    child.once('error', (err) => {
      console.error(`steamtv: could not run ${command}:`, err)
      stopWatching()
      void record?.then((r) => noteEnd(r, { error: (err as NodeJS.ErrnoException).code === 'ENOENT' ? 'the program isn’t there' : err.message }, output?.path))
      resolve(false)
    })
  })
  if (played) {
    const began = performance.now()
    const seconds = (): number => (performance.now() - began) / 1000
    child.on('exit', (code, signal) => {
      addPlaytime(played, seconds()).catch((err) => console.error('steamtv: play time:', err))
      void record?.then((r) => noteEnd(r, { code, signal }, output?.path, child.pid, seconds)).finally(stopWatching)
    })
  }
  child.unref()
  if (played) {
    const closed = new Promise((resolve) => child.once('exit', resolve).once('error', resolve))
    // On a desktop, pistonTV gets out of the way until it closes; in Gaming Mode, only if the game stays behind.
    stepAside(closed)
    bringGameForward(closed)
  }
  return started
}

/**
 * Switch games open straight in Ryujinx; Steam can't hand a game file to a
 * shortcut. Ryujinx runs inside steamtv's Steam session, so the Steam button and
 * returning to steamtv work as for any game.
 */
async function launchSwitch(config: Config, id: string): Promise<boolean> {
  const game = (await loadSwitchGames(config)).find((g) => g.id === id)
  if (!game) return false
  const ryujinx = ryujinxPath(config)
  console.log(`steamtv: launching ${game.path} in ${ryujinx}`)
  if (!(await run(ryujinx, ['--fullscreen', game.path], { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** PS3 games open straight in RPCS3, like Switch games in Ryujinx. */
async function launchPs3(config: Config, id: string): Promise<boolean> {
  const game = (await loadPs3Games(config)).find((g) => g.id === id)
  if (!game) return false
  const rpcs3 = rpcs3Path(config)
  console.log(`steamtv: launching ${game.titleId} in ${rpcs3}`)
  if (!(await run(rpcs3, rpcs3Args(game), { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Xbox 360 games open in Xenia, a Windows program, under Proton. */
async function launchXbox360(config: Config, id: string): Promise<boolean> {
  const game = (await loadXbox360Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args, env } = xeniaCommand(config, game)
  await mkdir(env.STEAM_COMPAT_DATA_PATH, { recursive: true })
  console.log(`steamtv: launching ${game.path} in Xenia`)
  if (!(await run(command, args, { env, played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Xbox games open in xemu. */
async function launchXbox(config: Config, id: string): Promise<boolean> {
  const game = (await loadXboxGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = xemuCommand(config, game)
  console.log(`steamtv: launching ${game.path} in xemu`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** PS2 games open in PCSX2. */
async function launchPs2(config: Config, id: string): Promise<boolean> {
  const game = (await loadPs2Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = pcsx2Command(config, game)
  console.log(`steamtv: launching ${game.path} in PCSX2`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Wii games open in Dolphin, as GameCube's do. */
async function launchWii(config: Config, id: string): Promise<boolean> {
  const game = (await loadWiiGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = dolphinCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Dolphin`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** GameCube games open in Dolphin. */
async function launchGameCube(config: Config, id: string): Promise<boolean> {
  const game = (await loadGameCubeGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = dolphinCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Dolphin`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Dreamcast games open in RetroArch's Flycast core. */
async function launchDreamcast(config: Config, id: string): Promise<boolean> {
  const game = (await loadDreamcastGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = flycastCommand(config, await dreamcastContent(game))
  console.log(`steamtv: launching ${game.path} in Flycast`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** NES games open in RetroArch's Mesen core. */
async function launchNes(config: Config, id: string): Promise<boolean> {
  const game = (await loadNesGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = mesenCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Mesen`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Famicom and Famicom Disk System games open in Mesen too. */
async function launchFamicom(config: Config, id: string): Promise<boolean> {
  const games = id.startsWith('fds:') ? await loadFdsGames(config) : await loadFamicomGames(config)
  const game = games.find((g) => g.id === id)
  if (!game) return false
  const { command, args } = mesenCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Mesen`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** SNES games open in RetroArch's Snes9x core. */
async function launchSnes(config: Config, id: string): Promise<boolean> {
  const game = (await loadSnesGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = snes9xCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Snes9x`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Genesis games open in RetroArch's Genesis Plus GX core. */
async function launchGenesis(config: Config, id: string): Promise<boolean> {
  const game = (await loadGenesisGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = genesisPlusGxCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Genesis Plus GX`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Mega Drive, PC Engine, Super Famicom… games open in their Western twin's emulator. */
async function launchRegional(config: Config, platform: RegionalPlatform, id: string): Promise<boolean> {
  const game = (await loadRegionalGames(config, platform)).find((g) => g.id === id)
  if (!game) return false
  const opened = await regionalCommand(config, platform, game).catch((e) => console.error(`steamtv: ${game.path}:`, e))
  if (!opened) return false
  const { command, args, env, cwd, emulator } = opened
  // Proton keeps a Windows of its own there, and wants the folder to exist.
  if (env?.STEAM_COMPAT_DATA_PATH) await mkdir(env.STEAM_COMPAT_DATA_PATH, { recursive: true })
  console.log(`steamtv: launching ${game.path} in ${emulator}`)
  if (!(await run(command, args, { env, cwd, played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Game Boy and Game Boy Color games open in RetroArch's Game Boy core. */
async function launchGameBoy(config: Config, id: string): Promise<boolean> {
  const game = (await (id.startsWith('gbc:') ? loadGbcGames : loadGbGames)(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = gameBoyCommand(config, game)
  console.log(`steamtv: launching ${game.path} in RetroArch (${args[args.indexOf('-L') + 1]})`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** PS Vita games open in Vita3K, by title id. */
async function launchVita(config: Config, id: string): Promise<boolean> {
  const game = (await loadVitaGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = vita3kCommand(config, game)
  console.log(`steamtv: launching ${game.titleId} in Vita3K`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** PS4 games open in ShadPS4, straight into the game. */
async function launchPs4(config: Config, id: string): Promise<boolean> {
  const game = (await loadPs4Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = shadps4Command(config, game)
  console.log(`steamtv: launching ${game.eboot} in ShadPS4`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Atari Jaguar games open in BigPEmu, else RetroArch's Virtual Jaguar core. */
async function launchJaguar(config: Config, id: string): Promise<boolean> {
  const game = (await loadJaguarGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args, emulator } = jaguarCommand(config, game)
  console.log(`steamtv: launching ${game.path} in ${emulator}`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Master System games open in RetroArch's Genesis Plus GX core. */
async function launchMasterSystem(config: Config, id: string): Promise<boolean> {
  const game = (await loadMasterSystemGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = masterSystemCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Genesis Plus GX`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** TurboGrafx-16 HuCards and CDs open in RetroArch's Beetle PCE core (a multi-disc game as a disc list). */
async function launchTg16(config: Config, id: string): Promise<boolean> {
  const game = (await loadTg16Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = pceCommand(config, await tg16Content(game))
  console.log(`steamtv: launching ${game.path} in RetroArch (${args[args.indexOf('-L') + 1]})`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Sega CD games open in RetroArch's Genesis Plus GX core (a multi-disc game as a disc list). */
async function launchSegaCd(config: Config, id: string): Promise<boolean> {
  const game = (await loadSegaCdGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = segaCdCommand(config, await segaCdContent(game))
  console.log(`steamtv: launching ${game.path} in Genesis Plus GX`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** PC-FX games open in RetroArch's Beetle PC-FX core. */
async function launchPcfx(config: Config, id: string): Promise<boolean> {
  const game = (await loadPcfxGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = pcfxCommand(config, await pcfxContent(game))
  console.log(`steamtv: launching ${game.path} in Beetle PC-FX`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** 3DO games open in RetroArch's Opera core. */
async function launchThreeDo(config: Config, id: string): Promise<boolean> {
  const game = (await loadThreeDoGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = threeDoCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Opera`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Amiga CD32 games open in RetroArch's PUAE core. */
async function launchAmigaCd32(config: Config, id: string): Promise<boolean> {
  const game = (await loadAmigaCd32Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = puaeCommand(config, game)
  console.log(`steamtv: launching ${game.path} in PUAE`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Vectrex games open in RetroArch's vecx core. */
async function launchVectrex(config: Config, id: string): Promise<boolean> {
  const game = (await loadVectrexGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = vecxCommand(config, game)
  console.log(`steamtv: launching ${game.path} in vecx`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Amiga games open in RetroArch's PUAE core. */
async function launchAmiga(config: Config, id: string): Promise<boolean> {
  const game = (await loadAmigaGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = puaeCommand(config, { ...game, path: await amigaContent(game) })
  console.log(`steamtv: launching ${game.path} in PUAE`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Commodore 64 games open in RetroArch's VICE core. */
async function launchC64(config: Config, id: string): Promise<boolean> {
  const game = (await loadC64Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = viceCommand(config, await c64Content(game))
  console.log(`steamtv: launching ${game.path} in VICE`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** DOS games open in RetroArch's DOSBox Pure core. */
async function launchDos(config: Config, id: string): Promise<boolean> {
  const game = (await loadDosGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = dosboxCommand(config, await dosContent(game))
  console.log(`steamtv: launching ${game.path} in DOSBox Pure`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Neo Geo CD games open in RetroArch's NeoCD core. */
async function launchNeoGeoCd(config: Config, id: string): Promise<boolean> {
  const game = (await loadNeoGeoCdGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = neoGeoCdCommand(config, await neoGeoCdContent(game))
  console.log(`steamtv: launching ${game.path} in NeoCD`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Game Gear games open in RetroArch's Genesis Plus GX core. */
async function launchGameGear(config: Config, id: string): Promise<boolean> {
  const game = (await loadGameGearGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = gameGearCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Genesis Plus GX`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Nintendo 3DS games open in Azahar. */
async function launchN3ds(config: Config, id: string): Promise<boolean> {
  const game = (await loadN3dsGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = azaharCommand(config, game)
  console.log(`steamtv: launching ${game.path} in ${command}`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Atari 7800 games open in RetroArch's ProSystem core. */
async function launchAtari7800(config: Config, id: string): Promise<boolean> {
  const game = (await loadAtari7800Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = prosystemCommand(config, game)
  console.log(`steamtv: launching ${game.path} in ProSystem`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** PICO-8 games open in PICO-8 itself, else in RetroArch's Retro8 core. */
async function launchPico8(config: Config, id: string): Promise<boolean> {
  const game = (await loadPico8Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = pico8Command(config, game)
  console.log(`steamtv: launching ${game.path} in ${command}`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** WASM-4 games open in RetroArch's own WASM-4 core. */
async function launchWasm4(config: Config, id: string): Promise<boolean> {
  const game = (await loadWasm4Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = wasm4Command(config, game)
  console.log(`steamtv: launching ${game.path} in WASM-4`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** N-Gage games open in EKA2L1. */
async function launchNgage(config: Config, id: string): Promise<boolean> {
  const game = (await loadNgageGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = eka2l1Command(config, game)
  console.log(`steamtv: launching ${game.path} in EKA2L1`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** CD-i games open in RetroArch's SAME CDi core. */
async function launchCdI(config: Config, id: string): Promise<boolean> {
  const game = (await loadCdIGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = cdiCommand(config, game)
  console.log(`steamtv: launching ${game.path} in SAME CDi`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** ColecoVision games open in RetroArch's Gearcoleco core. */
async function launchColecoVision(config: Config, id: string): Promise<boolean> {
  const game = (await loadColecoVisionGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = colecoCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Gearcoleco`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Intellivision games open in RetroArch's FreeIntv core. */
async function launchIntellivision(config: Config, id: string): Promise<boolean> {
  const game = (await loadIntellivisionGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = intellivisionCommand(config, game)
  console.log(`steamtv: launching ${game.path} in FreeIntv`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Odyssey 2 games open in RetroArch's O2EM core. */
async function launchOdyssey2(config: Config, id: string): Promise<boolean> {
  const game = (await loadOdyssey2Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = odyssey2Command(config, game)
  console.log(`steamtv: launching ${game.path} in O2EM`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Game & Watch games open in RetroArch's GW core. */
async function launchGameAndWatch(config: Config, id: string): Promise<boolean> {
  const game = (await loadGameAndWatchGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = gameandwatchCommand(config, game)
  console.log(`steamtv: launching ${game.path} in GW`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Pokémon Mini games open in RetroArch's PokeMini core. */
async function launchPokeMini(config: Config, id: string): Promise<boolean> {
  const game = (await loadPokeMiniGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = pokeminiCommand(config, game)
  console.log(`steamtv: launching ${game.path} in PokeMini`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Mega Duck games open in RetroArch's SameDuck core. */
async function launchMegaDuck(config: Config, id: string): Promise<boolean> {
  const game = (await loadMegaDuckGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = megaduckCommand(config, game)
  console.log(`steamtv: launching ${game.path} in SameDuck`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Watara Supervision games open in RetroArch's Potator core. */
async function launchSupervision(config: Config, id: string): Promise<boolean> {
  const game = (await loadSupervisionGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = supervisionCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Potator`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

async function launchAtari2600(config: Config, id: string): Promise<boolean> {
  const game = (await loadAtari2600Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = stellaCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Stella`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

async function launchVirtualBoy(config: Config, id: string): Promise<boolean> {
  const game = (await loadVirtualBoyGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = beetleVbCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Beetle VB`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

async function launchNgpc(config: Config, id: string): Promise<boolean> {
  const game = (await loadNgpcGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = beetleNgpCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Beetle NeoPop`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

async function launchNgp(config: Config, id: string): Promise<boolean> {
  const game = (await loadNgpGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = beetleNgpCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Beetle NeoPop`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

async function launchWonderSwan(config: Config, id: string): Promise<boolean> {
  const game = (await loadWonderSwanGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = beetleWswanCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Beetle Cygne`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

async function launchGx4000(config: Config, id: string): Promise<boolean> {
  const game = (await loadGx4000Games(config)).find((g) => g.id === id)
  if (!game) return false
  await setCap32Options(game)
  const { command, args } = cap32Command(config, game)
  console.log(`steamtv: launching ${game.path} in Caprice32`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Switch 2 games open straight in its emulator; those there are so far come from Eden, and take its options. */
async function launchSwitch2(config: Config, id: string): Promise<boolean> {
  const game = (await loadSwitch2Games(config)).find((g) => g.id === id)
  if (!game) return false
  const emulator = switch2Path(config)
  if (!emulator) return false
  console.log(`steamtv: launching ${game.path} in ${emulator}`)
  if (!(await run(emulator, ['-f', '-g', game.path], { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Nintendo DS games open in melonDS. */
async function launchNds(config: Config, id: string): Promise<boolean> {
  const game = (await loadNdsGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = melondsCommand(config, game)
  console.log(`steamtv: launching ${game.path} in melonDS`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Atari Lynx games open in RetroArch's Lynx core. */
async function launchLynx(config: Config, id: string): Promise<boolean> {
  const game = (await loadLynxGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = lynxCommand(config, game)
  console.log(`steamtv: launching ${game.path} in RetroArch (${args[args.indexOf('-L') + 1]})`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Game Boy Advance games open in RetroArch's mGBA core. */
async function launchGba(config: Config, id: string): Promise<boolean> {
  const game = (await loadGbaGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = mgbaCommand(config, game)
  console.log(`steamtv: launching ${game.path} in mGBA`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** 32X games open in RetroArch's PicoDrive core. */
async function launchSega32x(config: Config, id: string): Promise<boolean> {
  const game = (await loadSega32xGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = picodriveCommand(config, game)
  console.log(`steamtv: launching ${game.path} in PicoDrive`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Saturn games open in RetroArch's Kronos core. */
async function launchSaturn(config: Config, id: string): Promise<boolean> {
  const game = (await loadSaturnGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = kronosCommand(config, await saturnContent(game))
  console.log(`steamtv: launching ${game.path} in Kronos`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** PSX games open in DuckStation. */
async function launchPsx(config: Config, id: string): Promise<boolean> {
  const game = (await loadPsxGames(config)).find((g) => g.id === id)
  if (!game) return false
  // A multi-disc game opens as a disc list, so DuckStation can change discs.
  const { command, args } = duckstationCommand(config, await discContent(game))
  console.log(`steamtv: launching ${game.path} in DuckStation`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** PSP games open in PPSSPP. */
async function launchPsp(config: Config, id: string): Promise<boolean> {
  const game = (await loadPspGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = ppssppCommand(config, game)
  console.log(`steamtv: launching ${game.path} in PPSSPP`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Wii U games open in Cemu. */
async function launchWiiU(config: Config, id: string): Promise<boolean> {
  const game = (await loadWiiUGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = cemuCommand(config, game)
  console.log(`steamtv: launching ${game.path} in Cemu`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** N64 games open in RetroArch's Mupen64Plus-Next core. */
async function launchN64(config: Config, id: string): Promise<boolean> {
  const game = (await loadN64Games(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args } = mupen64Command(config, game)
  console.log(`steamtv: launching ${game.path} in Mupen64Plus-Next`)
  if (!(await run(command, args, { played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Arcade games open in RetroArch with their board's core (Flycast, FBNeo or MAME); Model 2 and 3 sets in their own emulators. */
async function launchArcade(config: Config, id: string): Promise<boolean> {
  const game = (await arcadeGames(config)).find((g) => g.id === id)
  if (!game) return false
  const { command, args, env, cwd } = arcadeCommand(config, game)
  if (env?.STEAM_COMPAT_DATA_PATH) await mkdir(env.STEAM_COMPAT_DATA_PATH, { recursive: true })
  console.log(`steamtv: launching ${game.path} in ${arcadeEmulatorName(game)}`)
  if (!(await run(command, args, { env, cwd, played: id }))) return false
  emulatorGame = game.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Hands the URL to the running Steam client. Returns false if there is nothing to launch. */
/** A console game moved to another RetroArch core in Select's game options. */
async function launchInCore(config: Config, id: string, core: string): Promise<boolean> {
  const target = await coreLaunch(config, id, core)
  if (!target) return false
  const [command, ...args] = config.retroarch ?? RETROARCH
  console.log(`steamtv: launching ${target.content} in RetroArch's ${core} core`)
  if (!(await run(command, [...args, '-L', target.core, '-f', target.content], { played: id }))) return false
  emulatorGame = config.gameTitles?.[id] ?? target.title
  directIsApp = false
  await recordPlay(id)
  return true
}

/** Start on a Steam game: its page in Steam's library, or Steam checking its files. */
export function openInSteam(appid: string, what: 'page' | 'verify'): void {
  void run('steam', [what === 'page' ? `steam://nav/games/details/${appid}` : `steam://validate/${appid}`])
}

/** Steam's own install window for a game owned but not installed (drive, size, confirm). */
export function installInSteam(appid: string): void {
  void run('steam', [`steam://install/${appid}`])
}

export async function launch(config: Config, kind: LaunchKind, id: string, name?: string): Promise<boolean> {
  const core = config.gameEmulators?.[id]
  if (core && (await launchInCore(config, id, core))) return true
  if (id.startsWith('switch:')) return launchSwitch(config, id)
  if (id.startsWith('ps3:')) return launchPs3(config, id)
  if (id.startsWith('xbox360:')) return launchXbox360(config, id)
  if (id.startsWith('ps2:')) return launchPs2(config, id)
  if (id.startsWith('xbox:')) return launchXbox(config, id)
  if (id.startsWith('gamecube:')) return launchGameCube(config, id)
  if (id.startsWith('wii:')) return launchWii(config, id)
  if (id.startsWith('dreamcast:')) return launchDreamcast(config, id)
  if (id.startsWith('n64:')) return launchN64(config, id)
  if (id.startsWith('saturn:')) return launchSaturn(config, id)
  if (id.startsWith('nes:')) return launchNes(config, id)
  if (id.startsWith('famicom:') || id.startsWith('fds:')) return launchFamicom(config, id)
  const regional = regionalPlatform(id)
  if (regional) return launchRegional(config, regional, id)
  if (id.startsWith('snes:')) return launchSnes(config, id)
  if (id.startsWith('genesis:')) return launchGenesis(config, id)
  if (id.startsWith('sega32x:')) return launchSega32x(config, id)
  if (id.startsWith('gb:') || id.startsWith('gbc:')) return launchGameBoy(config, id)
  if (id.startsWith('gba:')) return launchGba(config, id)
  if (id.startsWith('lynx:')) return launchLynx(config, id)
  if (id.startsWith('nds:')) return launchNds(config, id)
  if (id.startsWith('atari7800:')) return launchAtari7800(config, id)
  if (id.startsWith('pico8:')) return launchPico8(config, id)
  if (id.startsWith('wasm4:')) return launchWasm4(config, id)
  if (id.startsWith('ngage:')) return launchNgage(config, id)
  if (id.startsWith('cdimono1:')) return launchCdI(config, id)
  if (id.startsWith('colecovision:')) return launchColecoVision(config, id)
  if (id.startsWith('intellivision:')) return launchIntellivision(config, id)
  if (id.startsWith('odyssey2:')) return launchOdyssey2(config, id)
  if (id.startsWith('gameandwatch:')) return launchGameAndWatch(config, id)
  if (id.startsWith('pokemini:')) return launchPokeMini(config, id)
  if (id.startsWith('megaduck:')) return launchMegaDuck(config, id)
  if (id.startsWith('supervision:')) return launchSupervision(config, id)
  if (id.startsWith('atari2600:')) return launchAtari2600(config, id)
  if (id.startsWith('virtualboy:')) return launchVirtualBoy(config, id)
  if (id.startsWith('ngpc:')) return launchNgpc(config, id)
  if (id.startsWith('ngp:')) return launchNgp(config, id)
  if (id.startsWith('wonderswancolor:') || id.startsWith('wonderswan:')) return launchWonderSwan(config, id)
  if (id.startsWith('gx4000:')) return launchGx4000(config, id)
  if (id.startsWith('switch2:')) return launchSwitch2(config, id)
  if (id.startsWith('n3ds:')) return launchN3ds(config, id)
  if (id.startsWith('gamegear:')) return launchGameGear(config, id)
  if (id.startsWith('segacd:')) return launchSegaCd(config, id)
  if (id.startsWith('neogeocd:')) return launchNeoGeoCd(config, id)
  if (id.startsWith('pcfx:')) return launchPcfx(config, id)
  if (id.startsWith('3do:')) return launchThreeDo(config, id)
  if (id.startsWith('amigacd32:')) return launchAmigaCd32(config, id)
  if (id.startsWith('vectrex:')) return launchVectrex(config, id)
  if (id.startsWith('amiga:')) return launchAmiga(config, id)
  if (id.startsWith('c64:')) return launchC64(config, id)
  if (id.startsWith('dos:')) return launchDos(config, id)
  if (id.startsWith('tg16:') || id.startsWith('tgcd:')) return launchTg16(config, id)
  if (id.startsWith('mastersystem:')) return launchMasterSystem(config, id)
  if (id.startsWith('jaguar:')) return launchJaguar(config, id)
  if (id.startsWith('ps4:')) return launchPs4(config, id)
  if (id.startsWith('psvita:')) return launchVita(config, id)
  if (id.startsWith('wiiu:')) return launchWiiU(config, id)
  if (id.startsWith('psx:')) return launchPsx(config, id)
  if (id.startsWith('psp:')) return launchPsp(config, id)
  if (id.startsWith('arcade:')) return launchArcade(config, id)
  // An app opened directly before (from Recents) opens the same way.
  if (id.startsWith('app:')) return launch(config, 'app', id.slice(4), name)
  if (kind === 'app' && id === 'plex') await ensurePlexController().catch((err) => console.error("steamtv: Plex's controller map:", err))
  const url = await launchUrl(config, kind, id)
  if (!url) {
    // A Flathub program without a Steam shortcut runs directly, like the emulators.
    const direct = kind === 'app' ? directCommand(id) : null
    if (!direct) {
      console.error(`steamtv: nothing to launch for ${kind} ${id}`)
      return false
    }
    console.log(`steamtv: launching ${direct.args.join(' ')} directly`)
    if (!(await run(direct.command, direct.args, { played: `app:${id}` }))) return false
    emulatorGame = name
    directIsApp = true
    directAppOpenedAt = Date.now()
    await recordPlay(`app:${id}`)
    return true
  }
  console.log(`steamtv: launching ${url}`)
  const appid = appIdOf(url)
  if (appid !== null && name) launchedNames.set(appid, name)
  if (appid !== null && (kind === 'app' || (name && isServiceName(name)))) launchedApps.add(appid)
  // `steam <url>` forwards to the running client and exits. Steam launched us with
  // LD_PRELOAD cleared (see the shortcut's launch options), which suits it too.
  if (!(await run('steam', [url]))) return false
  // An app (not a Steam game, which may be showing an update or EULA dialog) is made sure of.
  const isShortcut = appid !== null && BigInt(/\d+$/.exec(url)![0]) >> 32n > 0n
  if (appid !== null && (kind === 'app' || isShortcut)) ensureStarted(url, appid)
  if (appid !== null && onDesktop()) stepAside(steamClosed(appid))
  return true
}

/** Resends a launch Steam ignored at these times after the first (ms), then gives up. */
const RESEND_AT = [6000, 14000, 24000, 36000]
let launchGeneration = 0

/** Whether Steam has started `appid`: its `reaper SteamLaunch AppId=<appid>` is running. */
async function steamStarted(appid: number): Promise<boolean> {
  const want = `SteamLaunch\0AppId=${appid}\0`
  for (const pid of await readdir('/proc').catch(() => [] as string[])) {
    if (!/^\d+$/.test(pid)) continue
    const cmdline = await readFile(`/proc/${pid}/cmdline`, 'latin1').catch(() => '')
    if (cmdline.includes(want)) return true
  }
  return false
}

/** How long Steam gets to start something (it may ask a question, or update the game, first). */
const STEAM_START_MS = 90_000

/** Resolves when `appid`, just asked of Steam, has run and closed, or never started. */
async function steamClosed(appid: number): Promise<void> {
  const until = Date.now() + STEAM_START_MS
  const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 1000))
  while (!(await steamStarted(appid))) {
    if (Date.now() > until) return
    await wait()
  }
  // Gone twice running: a launcher can hand over to the game.
  for (let gone = 0; gone < 2; gone = (await steamStarted(appid)) ? 0 : gone + 1) await wait()
}

/** What gamescope is drawing: an app id, or null if that can't be read. */
async function onScreenApp(): Promise<number | null> {
  return new Promise((resolve) =>
    execFile('xprop', ['-root', 'GAMESCOPE_FOCUSED_APP_GFX'], { env: { ...process.env, DISPLAY: ':0' }, timeout: 2000 }, (err, stdout) => {
      const id = /=\s*(\d+)/.exec(stdout ?? '')?.[1]
      resolve(err || !id ? null : Number(id))
    })
  )
}

/**
 * Steam silently drops a launch now and then, most of all just after it has closed another app (it
 * took three presses to open YouTube after Netflix). Until the app's started, while pistonTV is still
 * what's on screen, the launch is sent again a few times. A newer launch, or anything else coming up
 * on screen (the app, a Steam dialog), ends the watch.
 */
function ensureStarted(url: string, appid: number): void {
  const generation = ++launchGeneration
  const ownApp = Number(process.env.SteamAppId) || null
  const began = Date.now()
  let resent = 0
  const check = async (): Promise<void> => {
    if (generation !== launchGeneration || (await steamStarted(appid))) return
    const showing = await onScreenApp()
    if (ownApp !== null && showing !== null && showing !== ownApp) return
    if (resent < RESEND_AT.length && Date.now() - began >= RESEND_AT[resent]) {
      resent++
      console.log(`steamtv: ${url} hasn't started; asking Steam again (${resent})`)
      void run('steam', [url])
    }
    if (resent < RESEND_AT.length || Date.now() - began < RESEND_AT[RESEND_AT.length - 1] + 6000) setTimeout(check, 1000)
    else console.log(`steamtv: ${url} didn't start`)
  }
  setTimeout(check, 1000)
}
