import { existsSync } from 'node:fs'
import { readdir, readFile, rm, stat } from 'node:fs/promises'
import { basename, dirname, join, resolve, sep } from 'node:path'
import type { EmulatorChoice, GameOptions } from '../../shared/types'
import type { Config } from '../config'
import { arcadeCoreChoices, arcadeGames } from './arcade'
import { cleanNoIntroTitle, discContent, dumpName, type DiscGame } from './discs'
import { dreamcastRoot, loadDreamcastGames } from './dreamcastTab'
import { romRoot } from './emudeck'
import { CORES } from './emulators'
import { gamecubeRoot, loadGameCubeGames } from './gamecubeTab'
import { genesisRoot, loadGenesisGames } from './genesisTab'
import { libretroSystems } from './libretroThumbnails'
import { loadN64Games, n64Root } from './n64Tab'
import { loadNesGames, nesRoot } from './nesTab'
import { loadRegionalGames, REGIONAL_PLATFORMS, regionalRoot } from './regionalTab'
import { famicomRoot, fdsRoot, loadFamicomGames, loadFdsGames } from './famicomTab'
import { loadPs2Games, ps2Root } from './ps2Tab'
import { loadPs3Games, ps3Folders } from './ps3Tab'
import { loadPspGames, pspRoot } from './pspTab'
import { loadPsxGames, psxRoot } from './psxTab'
import { loadSaturnGames, saturnRoot } from './saturnTab'
import { loadSega32xGames, sega32xRoot } from './sega32xTab'
import { gbcRoot, gbRoot, loadGbcGames, loadGbGames } from './gameboyTab'
import { gbaRoot, loadGbaGames } from './gbaTab'
import { loadLynxGames, lynxRoot } from './lynxTab'
import { loadNdsGames, ndsRoot } from './ndsTab'
import { atari7800Root, loadAtari7800Games } from './atari7800Tab'
import { pico8Root, loadPico8Games } from './pico8Tab'
import { wasm4Root, loadWasm4Games } from './wasm4Tab'
import { ngageRoot, loadNgageGames } from './ngageTab'
import { cdIRoot, loadCdIGames } from './cdimono1Tab'
import { colecoVisionRoot, loadColecoVisionGames } from './colecovisionTab'
import { intellivisionRoot, loadIntellivisionGames } from './intellivisionTab'
import { odyssey2Root, loadOdyssey2Games } from './odyssey2Tab'
import { gameandwatchRoot, loadGameAndWatchGames } from './gameandwatchTab'
import { pokeminiRoot, loadPokeMiniGames } from './pokeminiTab'
import { megaduckRoot, loadMegaDuckGames } from './megaduckTab'
import { supervisionRoot, loadSupervisionGames } from './supervisionTab'
import { atari2600Root, loadAtari2600Games } from './atari2600Tab'
import { virtualBoyRoot, loadVirtualBoyGames } from './virtualboyTab'
import { ngpcRoot, loadNgpcGames } from './ngpcTab'
import { ngpRoot, loadNgpGames } from './ngpTab'
import { loadWonderSwanColorGames, loadWonderSwanMonoGames, wonderSwanColorRoot, wonderSwanMonoRoot } from './wonderswanTab'
import { gx4000Root, loadGx4000Games } from './gx4000Tab'
import { loadN3dsGames, n3dsRoot } from './n3dsTab'
import { gameGearRoot, loadGameGearGames } from './gamegearTab'
import { loadSegaCdGames, segaCdRoot } from './segacdTab'
import { loadNeoGeoCdGames, neoGeoCdRoot } from './neogeocdTab'
import { loadPcfxGames, pcfxRoot } from './pcfxTab'
import { loadThreeDoGames, threeDoRoot } from './threedoTab'
import { amigaCd32Root, loadAmigaCd32Games } from './amigacd32Tab'
import { loadVectrexGames, vectrexRoot } from './vectrexTab'
import { amigaRoot, loadAmigaGames } from './amigaTab'
import { c64Root, loadC64Games } from './c64Tab'
import { dosRoot, loadDosGames } from './dosTab'
import { loadTg16HuCards, loadTgCdGames, tg16Root, tgCdRoot } from './tg16Tab'
import { loadMasterSystemGames, masterSystemRoot } from './mastersystemTab'
import { jaguarRoot, loadJaguarGames } from './jaguarTab'
import { loadSnesGames, snesRoot } from './snesTab'
import { loadSwitch2Games, switch2Root } from './switch2Tab'
import { loadSwitchGames, switchRoot } from './switchTab'
import { loadWiiGames, wiiRoot } from './wiiTab'
import { loadWiiUGames, wiiURoot } from './wiiuTab'
import { loadXbox360Games, xbox360Root } from './xbox360Tab'
import { loadXboxGames, xboxRoot } from './xboxTab'

// Select on a console game: its name, which emulator opens it, and deleting it from the drive.

type Loader = (config: Config) => Promise<DiscGame[]>

/** Consoles whose games are files under one folder (a disc, a cartridge dump, a set of discs). */
const DISC_PLATFORMS: Record<string, { load: Loader; root: (config: Config) => string }> = {
  ps2: { load: loadPs2Games, root: ps2Root },
  psx: { load: loadPsxGames, root: psxRoot },
  psp: { load: loadPspGames, root: pspRoot },
  xbox: { load: loadXboxGames, root: xboxRoot },
  xbox360: { load: loadXbox360Games, root: xbox360Root },
  gamecube: { load: loadGameCubeGames, root: gamecubeRoot },
  wii: { load: loadWiiGames, root: wiiRoot },
  dreamcast: { load: loadDreamcastGames, root: dreamcastRoot },
  saturn: { load: loadSaturnGames, root: saturnRoot },
  n64: { load: loadN64Games, root: n64Root },
  nes: { load: loadNesGames, root: nesRoot },
  famicom: { load: loadFamicomGames, root: famicomRoot },
  fds: { load: loadFdsGames, root: fdsRoot },
  snes: { load: loadSnesGames, root: snesRoot },
  genesis: { load: loadGenesisGames, root: genesisRoot },
  sega32x: { load: loadSega32xGames, root: sega32xRoot },
  gb: { load: loadGbGames, root: gbRoot },
  gbc: { load: loadGbcGames, root: gbcRoot },
  gba: { load: loadGbaGames, root: gbaRoot },
  lynx: { load: loadLynxGames, root: lynxRoot },
  nds: { load: loadNdsGames, root: ndsRoot },
  atari7800: { load: loadAtari7800Games, root: atari7800Root },
  pico8: { load: loadPico8Games, root: pico8Root },
  wasm4: { load: loadWasm4Games, root: wasm4Root },
  ngage: { load: loadNgageGames, root: ngageRoot },
  cdimono1: { load: loadCdIGames, root: cdIRoot },
  colecovision: { load: loadColecoVisionGames, root: colecoVisionRoot },
  intellivision: { load: loadIntellivisionGames, root: intellivisionRoot },
  odyssey2: { load: loadOdyssey2Games, root: odyssey2Root },
  gameandwatch: { load: loadGameAndWatchGames, root: gameandwatchRoot },
  pokemini: { load: loadPokeMiniGames, root: pokeminiRoot },
  megaduck: { load: loadMegaDuckGames, root: megaduckRoot },
  supervision: { load: loadSupervisionGames, root: supervisionRoot },
  atari2600: { load: loadAtari2600Games, root: atari2600Root },
  virtualboy: { load: loadVirtualBoyGames, root: virtualBoyRoot },
  ngpc: { load: loadNgpcGames, root: ngpcRoot },
  ngp: { load: loadNgpGames, root: ngpRoot },
  wonderswancolor: { load: loadWonderSwanColorGames, root: wonderSwanColorRoot },
  wonderswan: { load: loadWonderSwanMonoGames, root: wonderSwanMonoRoot },
  gx4000: { load: loadGx4000Games, root: gx4000Root },
  n3ds: { load: loadN3dsGames, root: n3dsRoot },
  gamegear: { load: loadGameGearGames, root: gameGearRoot },
  segacd: { load: loadSegaCdGames, root: segaCdRoot },
  neogeocd: { load: loadNeoGeoCdGames, root: neoGeoCdRoot },
  pcfx: { load: loadPcfxGames, root: pcfxRoot },
  '3do': { load: loadThreeDoGames, root: threeDoRoot },
  amigacd32: { load: loadAmigaCd32Games, root: amigaCd32Root },
  vectrex: { load: loadVectrexGames, root: vectrexRoot },
  amiga: { load: loadAmigaGames, root: amigaRoot },
  c64: { load: loadC64Games, root: c64Root },
  dos: { load: loadDosGames, root: dosRoot },
  tg16: { load: loadTg16HuCards, root: tg16Root },
  tgcd: { load: loadTgCdGames, root: tgCdRoot },
  mastersystem: { load: loadMasterSystemGames, root: masterSystemRoot },
  jaguar: { load: loadJaguarGames, root: jaguarRoot },
  ...Object.fromEntries(REGIONAL_PLATFORMS.map((p) => [p, { load: (config: Config) => loadRegionalGames(config, p), root: (config: Config) => regionalRoot(config, p) }]))
}

/** What each console opens in unless a game is moved, and the RetroArch core that is, if it's one. */
export const DEFAULT_EMULATORS: Record<string, { name: string; core?: string }> = {
  switch: { name: 'Ryujinx' },
  switch2: { name: 'Switch 2 emulator' },
  ps3: { name: 'RPCS3' },
  ps4: { name: 'ShadPS4' },
  psvita: { name: 'Vita3K' },
  xbox: { name: 'xemu' },
  xbox360: { name: 'Xenia' },
  ps2: { name: 'PCSX2' },
  psx: { name: 'DuckStation' },
  psp: { name: 'PPSSPP' },
  gamecube: { name: 'Dolphin' },
  wii: { name: 'Dolphin' },
  wiiu: { name: 'Cemu' },
  dreamcast: { name: 'Flycast', core: 'flycast' },
  saturn: { name: 'Kronos', core: 'kronos' },
  saturnjp: { name: 'Kronos', core: 'kronos' },
  n64: { name: 'Mupen64Plus-Next', core: 'mupen64plus_next' },
  nes: { name: 'Mesen', core: 'mesen' },
  famicom: { name: 'Mesen', core: 'mesen' },
  fds: { name: 'Mesen', core: 'mesen' },
  snes: { name: 'Snes9x', core: 'snes9x' },
  sfc: { name: 'Snes9x', core: 'snes9x' },
  'sg-1000': { name: 'Genesis Plus GX', core: 'genesis_plus_gx' },
  genesis: { name: 'Genesis Plus GX', core: 'genesis_plus_gx' },
  megadrivejp: { name: 'Genesis Plus GX', core: 'genesis_plus_gx' },
  megadrive: { name: 'Genesis Plus GX', core: 'genesis_plus_gx' },
  sega32x: { name: 'PicoDrive', core: 'picodrive' },
  gb: { name: 'Gambatte', core: 'gambatte' },
  gbc: { name: 'Gambatte', core: 'gambatte' },
  gba: { name: 'mGBA', core: 'mgba' },
  lynx: { name: 'Handy', core: 'handy' },
  nds: { name: 'melonDS' },
  atari7800: { name: 'ProSystem', core: 'prosystem' },
  pico8: { name: 'Retro8', core: 'retro8' },
  wasm4: { name: 'WASM-4', core: 'wasm4' },
  ngage: { name: 'EKA2L1' },
  cdimono1: { name: 'SAME CDi', core: 'same_cdi' },
  colecovision: { name: 'Gearcoleco', core: 'gearcoleco' },
  intellivision: { name: 'FreeIntv', core: 'freeintv' },
  odyssey2: { name: 'O2EM', core: 'o2em' },
  gameandwatch: { name: 'GW', core: 'gw' },
  pokemini: { name: 'PokeMini', core: 'pokemini' },
  megaduck: { name: 'SameDuck', core: 'sameduck' },
  supervision: { name: 'Potator', core: 'potator' },
  msx: { name: 'blueMSX', core: 'bluemsx' },
  msx1: { name: 'blueMSX', core: 'bluemsx' },
  msx2: { name: 'blueMSX', core: 'bluemsx' },
  msxturbor: { name: 'blueMSX', core: 'bluemsx' },
  x68000: { name: 'PX68k', core: 'px68k' },
  fmtowns: { name: 'Geartowns', core: 'geartowns' },
  pc88: { name: 'QUASI88', core: 'quasi88' },
  pc98: { name: 'Neko Project II Kai', core: 'np2kai' },
  apple2: { name: 'AppleWin', core: 'applewin' },
  zxspectrum: { name: 'Fuse', core: 'fuse' },
  apple2gs: { name: 'MAME', core: 'mame' },
  macintosh: { name: 'Mini vMac', core: 'minivmac' },
  atarist: { name: 'Hatari', core: 'hatari' },
  arduboy: { name: 'Arduous', core: 'arduous' },
  gamecom: { name: 'MAME', core: 'mame' },
  vic20: { name: 'VICE', core: 'vice_xvic' },
  atari5200: { name: 'a5200', core: 'a5200' },
  pv1000: { name: 'MAME', core: 'mame' },
  supracan: { name: 'MAME', core: 'mame' },
  channelf: { name: 'FreeChaF', core: 'freechaf' },
  arcadia: { name: 'MAME', core: 'mame' },
  laseractive: { name: 'ares' },
  scv: { name: 'MAME', core: 'mame' },
  tic80: { name: 'TIC-80', core: 'tic80' },
  cdtv: { name: 'PUAE', core: 'puae' },
  archimedes: { name: 'MAME', core: 'mame' },
  atarijaguarcd: { name: 'BigPEmu' },
  gamate: { name: 'MAME', core: 'mame' },
  gmaster: { name: 'MAME', core: 'mame' },
  laserdisc: { name: 'Hypseus Singe' },
  daphne: { name: 'Hypseus Singe' },
  vpinball: { name: 'Visual Pinball' },
  'type-x': { name: 'Proton' },
  pet: { name: 'VICE', core: 'vice_xpet' },
  'trs-80': { name: 'MAME', core: 'mame' },
  bbcmicro: { name: 'B2', core: 'b2' },
  astrocde: { name: 'MAME', core: 'mame' },
  atom: { name: 'MAME', core: 'mame' },
  palm: { name: 'Mu', core: 'mu' },
  amstradcpc: { name: 'Caprice32', core: 'cap32' },
  crvision: { name: 'JollyCV', core: 'jollycv' },
  vsmile: { name: 'MAME', core: 'mame' },
  ti99: { name: 'MAME', core: 'mame' },
  vmu: { name: 'VeMUlator', core: 'vemulator' },
  zx81: { name: 'EightyOne', core: '81' },
  moto: { name: 'Theodore', core: 'theodore' },
  dragon32: { name: 'MAME', core: 'mame' },
  pocketstation: { name: 'MAME', core: 'mame' },
  adam: { name: 'MAME', core: 'mame' },
  plus4: { name: 'VICE', core: 'vice_xplus4' },
  oric: { name: 'MAME', core: 'mame' },
  supergrafx: { name: 'Beetle SuperGrafx', core: 'mednafen_supergrafx' },
  x1: { name: 'x1', core: 'x1' },
  atari800: { name: 'Atari800', core: 'atari800' },
  atarixe: { name: 'Atari800', core: 'atari800' },
  atari2600: { name: 'Stella', core: 'stella' },
  virtualboy: { name: 'Beetle VB', core: 'mednafen_vb' },
  ngpc: { name: 'Beetle NeoPop', core: 'mednafen_ngp' },
  ngp: { name: 'Beetle NeoPop', core: 'mednafen_ngp' },
  wonderswancolor: { name: 'Beetle Cygne', core: 'mednafen_wswan' },
  wonderswan: { name: 'Beetle Cygne', core: 'mednafen_wswan' },
  gx4000: { name: 'Caprice32', core: 'cap32' },
  n3ds: { name: 'Azahar' },
  gamegear: { name: 'Genesis Plus GX', core: 'genesis_plus_gx' },
  segacd: { name: 'Genesis Plus GX', core: 'genesis_plus_gx' },
  neogeocd: { name: 'NeoCD', core: 'neocd' },
  pcfx: { name: 'Beetle PC-FX', core: 'mednafen_pcfx' },
  '3do': { name: 'Opera', core: 'opera' },
  amigacd32: { name: 'PUAE', core: 'puae' },
  vectrex: { name: 'vecx', core: 'vecx' },
  amiga: { name: 'PUAE', core: 'puae' },
  c64: { name: 'VICE', core: 'vice_x64sc' },
  dos: { name: 'DOSBox Pure', core: 'dosbox_pure' },
  tg16: { name: 'Beetle PCE', core: 'mednafen_pce' },
  pcengine: { name: 'Beetle PCE', core: 'mednafen_pce' },
  tgcd: { name: 'Beetle PCE', core: 'mednafen_pce' },
  pcenginecd: { name: 'Beetle PCE', core: 'mednafen_pce' },
  mastersystem: { name: 'Genesis Plus GX', core: 'genesis_plus_gx' },
  jaguar: { name: 'BigPEmu' }
}

/** A console's emulator as Settings → Consoles names it: "DuckStation", "RetroArch (Flycast)". */
export function emulatorName(tab: string): string {
  if (tab === 'neogeo') return 'RetroArch (FinalBurn Neo)'
  if (tab === 'arcade') return 'MAME and the arcade emulators'
  const known = DEFAULT_EMULATORS[tab]
  if (!known) return 'its emulator'
  return known.core ? `RetroArch (${known.name})` : known.name
}

const platformOf = (id: string): string => id.slice(0, id.indexOf(':'))

/** A disc platform's game, found by its card id. */
async function discGame(config: Config, id: string): Promise<{ game: DiscGame; root: string; all: DiscGame[] } | undefined> {
  const platform = DISC_PLATFORMS[platformOf(id)]
  if (!platform) return undefined
  const all = await platform.load(config)
  const game = all.find((g) => g.id === id)
  return game && { game, root: platform.root(config), all }
}

/** A core's name from its info file: "Sony - PlayStation (SwanStation)" → "SwanStation". */
async function installedCores(): Promise<{ id: string; name: string; systems: string[]; extensions: string[] }[]> {
  const info = join(dirname(CORES), 'info')
  const cores = await readdir(CORES).catch(() => [] as string[])
  const found = []
  for (const file of cores.filter((f) => f.endsWith('_libretro.so'))) {
    const id = file.replace(/_libretro\.so$/, '')
    const text = await readFile(join(info, `${id}_libretro.info`), 'utf8').catch(() => '')
    const field = (key: string): string => new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, 'm').exec(text)?.[1] ?? ''
    const display = field('display_name')
    found.push({
      id,
      name: /\(([^)]+)\)\s*$/.exec(display)?.[1] ?? (display || id),
      systems: field('database').split('|'),
      extensions: field('supported_extensions').split('|')
    })
  }
  return found
}

/**
 * Where a console game can open: its console's default, then the other installed RetroArch
 * cores made for that console. Only games that are plain files can move to a core.
 */
async function emulatorChoices(platform: string): Promise<EmulatorChoice[]> {
  const fallback = DEFAULT_EMULATORS[platform]
  const choices: EmulatorChoice[] = [{ id: '', name: fallback?.name ?? 'Default' }]
  if (!DISC_PLATFORMS[platform]) return choices
  const system = libretroSystems(platform)[0]
  if (!system) return choices
  for (const core of await installedCores())
    if (core.systems.includes(system) && core.id !== fallback?.core) choices.push({ id: core.id, name: core.name })
  return choices.sort((a, b) => (a.id === '' ? -1 : b.id === '' ? 1 : a.name.localeCompare(b.name)))
}

/** Every track a .cue, .gdi or .m3u names, beside it. */
async function referencedFiles(file: string): Promise<string[]> {
  const ext = file.split('.').pop()!.toLowerCase()
  if (!['cue', 'gdi', 'm3u'].includes(ext)) return []
  const text = await readFile(file, 'utf8').catch(() => '')
  const names =
    ext === 'cue'
      ? [...text.matchAll(/^\s*FILE\s+"?(.+?)"?\s+\S+\s*$/gim)].map((m) => m[1])
      : ext === 'gdi'
        ? text
            .split('\n')
            .slice(1)
            .map((line) => /^\s*\d+\s+\d+\s+\d+\s+\d+\s+("([^"]+)"|(\S+))/.exec(line))
            .flatMap((m) => (m ? [m[2] ?? m[3]] : []))
        : text.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
  return names.map((name) => resolve(dirname(file), name))
}

/**
 * A disc game's own folder, when it has one: the highest folder below the root named after
 * the game ("DecAthlete (Japan) (1M)/", "Resident Evil 2/… (Disc 1)/") that holds no other
 * game. Folders that group several games ("PAL/", a "Resident Evil" folder with 2 and 3 in
 * it too) stay, and only the game's own files go.
 */
function gameFolder(root: string, game: DiscGame, all: DiscGame[]): string | undefined {
  const title = cleanNoIntroTitle(dumpName(game))
  const others = all.filter((g) => g.id !== game.id).flatMap((g) => [g.path, ...g.discs])
  let folder: string | undefined
  for (let dir = dirname(game.discs[0] ?? game.path); dir.startsWith(root + sep); dir = dirname(dir)) {
    if (others.some((file) => file.startsWith(dir + sep))) break
    if (cleanNoIntroTitle(basename(dir)) === title) folder = dir
  }
  return folder
}

/** What deleting a game removes: whole folders or single files, all inside `roots`. */
async function deleteTargets(config: Config, id: string): Promise<{ paths: string[]; roots: string[] }> {
  const platform = platformOf(id)
  const key = id.slice(platform.length + 1)
  const found = await discGame(config, id)
  if (found) {
    const { game, root, all } = found
    // An Xbox game is its folder (image, default.xbe, artwork).
    if (platform === 'xbox') return { paths: [join(root, key)], roots: [root] }
    const folder = gameFolder(root, game, all)
    if (folder) return { paths: [folder], roots: [root] }
    const files = new Set([...game.discs, game.path])
    for (const file of [...files]) for (const ref of await referencedFiles(file)) files.add(ref)
    return { paths: [...files].filter((f) => existsSync(f)), roots: [root] }
  }
  if (platform === 'wiiu') {
    const root = wiiURoot(config)
    if (!(await loadWiiUGames(config)).some((g) => g.id === id)) throw new Error('Game not found')
    return { paths: [join(root, key)], roots: [root] }
  }
  if (platform === 'switch' || platform === 'switch2') {
    const root = platform === 'switch' ? switchRoot(config) : switch2Root(config)
    const game = (await (platform === 'switch' ? loadSwitchGames : loadSwitch2Games)(config)).find((g) => g.id === id)
    if (!game) throw new Error('Game not found')
    // A release folder, or a loose file with its updates and DLC (same title id) beside it.
    if ((await stat(join(root, key)).catch(() => null))?.isDirectory()) return { paths: [join(root, key)], roots: [root] }
    const loose = game.titleId ? (await readdir(root)).filter((f) => f.toUpperCase().includes(`[${game.titleId!.toUpperCase()}]`)) : []
    return { paths: [...new Set([game.path, ...loose.map((f) => join(root, f))])], roots: [root] }
  }
  if (platform === 'ps3') {
    const game = (await loadPs3Games(config)).find((g) => g.id === id)
    if (!game) throw new Error('Game not found')
    const { hdd0, discs } = await ps3Folders(config)
    return { paths: [game.path], roots: [join(hdd0, 'game'), discs] }
  }
  const arcade = (await arcadeGames(config)).find((g) => g.id === id)
  if (arcade) {
    // A set's CHDs sit in a folder named after it.
    const chds = arcade.path.replace(/\.(zip|7z)$/i, '')
    return { paths: [arcade.path, ...(existsSync(chds) ? [chds] : [])], roots: [process.env.STEAMTV_ARCADE_ROMS ?? romRoot(config)] }
  }
  throw new Error('Only console games can be deleted from here')
}

/** A game's own files: those there, and those its .cue, .gdi or .m3u names that aren't. */
export async function gameFiles(config: Config, id: string): Promise<{ there: string[]; missing: string[] }> {
  const found = await discGame(config, id)
  if (!found) return { there: (await deleteTargets(config, id)).paths, missing: [] }
  const all = new Set([found.game.path, ...found.game.discs])
  for (const file of [...all]) for (const ref of await referencedFiles(file)) all.add(ref)
  return { there: [...all].filter((f) => existsSync(f)), missing: [...all].filter((f) => !existsSync(f)) }
}

async function sizeOf(path: string): Promise<{ count: number; bytes: number }> {
  const info = await stat(path).catch(() => null)
  if (!info) return { count: 0, bytes: 0 }
  if (!info.isDirectory()) return { count: 1, bytes: info.size }
  let total = { count: 0, bytes: 0 }
  for (const entry of await readdir(path)) {
    const inner = await sizeOf(join(path, entry))
    total = { count: total.count + inner.count, bytes: total.bytes + inner.bytes }
  }
  return total
}

export async function gameOptions(config: Config, id: string, originalTitle: string): Promise<GameOptions> {
  const platform = platformOf(id)
  const renamedTo = config.gameTitles?.[id]
  let emulators: EmulatorChoice[]
  let emulator: string
  if (platform === 'arcade') {
    const game = (await arcadeGames(config)).find((g) => g.id === id)
    emulators = game ? arcadeCoreChoices(config, game).map((c) => ({ id: c.id === game.defaultCore ? '' : c.id, name: c.name })) : []
    emulator = game && game.core !== game.defaultCore ? game.core : ''
  } else {
    emulators = await emulatorChoices(platform)
    emulator = config.gameEmulators?.[id] ?? ''
  }
  const { paths } = await deleteTargets(config, id)
  let files = { count: 0, bytes: 0 }
  for (const path of paths) {
    const size = await sizeOf(path)
    files = { count: files.count + size.count, bytes: files.bytes + size.bytes }
  }
  return { title: renamedTo ?? originalTitle, originalTitle, renamed: !!renamedTo, emulators, emulator, files }
}

/** Deletes a game's files for good. Every path must sit strictly inside one of its roots. */
export async function deleteGame(config: Config, id: string): Promise<void> {
  const { paths, roots } = await deleteTargets(config, id)
  if (!paths.length) throw new Error('No files found for this game')
  const inside = (path: string): boolean => roots.some((root) => resolve(path).startsWith(resolve(root) + sep))
  const outside = paths.find((path) => !inside(path))
  if (outside) throw new Error(`Refusing to delete ${outside}: it isn't inside the game's folder`)
  for (const path of paths) {
    await rm(path, { recursive: true, force: true })
    console.log(`steamtv: deleted ${path}`)
  }
}

/** A game moved to a RetroArch core: its core file and what to open (a disc list for several discs). */
export async function coreLaunch(config: Config, id: string, core: string): Promise<{ title: string; core: string; content: string } | undefined> {
  const found = await discGame(config, id)
  if (!found) return undefined
  const coreFile = join(CORES, `${core}_libretro.so`)
  if (!existsSync(coreFile)) return undefined
  const { game } = found
  return { title: game.title, core: coreFile, content: game.discs.length > 1 ? await discContent(game) : game.path }
}
