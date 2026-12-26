import { join } from 'node:path'
import type { ConsoleTab } from '../../shared/types'
import type { Config } from '../config'
import { atari800Command, x1Command, XE_TITLES } from './atari800'
import { atomCommand, atomGames } from './atom'
import { hypseusCommand, laserdiscGames, tableTitle, typexCommand, typexGames, vpinballCommand } from './arcadeMachines'
import { a5200Command, adamCommand, arcadiaCommand, archimedesCommand, arduboyCommand, astrocadeCommand, bbcMicroCommand, cdtvCommand, channelfCommand, crvisionCommand, dragon32Command, gamateCommand, gamecomCommand, gmasterCommand, jaguarCdCommand, laserActiveCommand, motoCommand, oricCommand, petCommand, pocketstationCommand, pv1000Command, scvCommand, sgxCommand, supracanCommand, ti99Command, tic80Command, trs80Command, vmuCommand, vsmileCommand, xplus4Command, xvicCommand, zx81Command } from './cartridges'
import { discContent, dumpName, scanDiscImages, type DiscGame } from './discs'
import { fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { geartownsCommand } from './fmtowns'
import { genesisPlusGxCommand } from './genesisTab'
import { blueMsxCommand, setTurboRMachine } from './msx'
import { kronosCommand } from './saturnTab'
import { np2kaiCommand, quasi88Command } from './nec'
import { appleWinCommand, fuseCommand, hatariCommand } from './homeComputers'
import { iigsCommand, miniVmacCommand } from './apples'
import { ruffleCommand } from './flash'
import { cap32Command } from './gx4000Tab'
import { palmCommand, palmGames } from './palm'
import { symbianCommand } from './symbian'
import { snes9xCommand } from './snesTab'
import { pceCommand } from './tg16Tab'
import { px68kCommand } from './x68000'

// The consoles sold under another name elsewhere, as ES-DE keeps them (Henry 2026-12-22): a folder and a tab of
// their own beside their Western twins (Genesis, TurboGrafx-16, Saturn, SNES), each opening in its twin's emulator.
// The SG-1000, never sold in the West, opens as easily here too: in the Master System's emulator.
// The MSX computers, sold in Japan, Europe and Brazil, are here as well: one emulator, a tab for each generation.
// So are Sharp's X1 and X68000, Fujitsu's FM Towns and NEC's PC-88 and PC-98, sold only in Japan, and Atari's 8-bit computers.
// The Arduboy, the VIC-20 and the Atari 5200 came last (cartridges.ts).
// A tab shows only once its folder has games in it. The Famicom, whose Disk System is a console more, is famicomTab.ts.

interface Opened {
  command: string
  args: string[]
  env?: Record<string, string>
  cwd?: string
}

type Open = (config: Config, game: DiscGame) => Promise<Opened>

interface Region {
  tab: ConsoleTab
  /** The emulator, for the log. */
  emulator: string
  images: RegExp
  /** Multi-disc games in a folder of their own, opened as a disc list. */
  discs?: boolean
  /** Names by file name, where the files' own say little. */
  titles?: Record<string, string>
  /** A title from a file's name, where No-Intro's rules don't fit. */
  titleOf?: (file: string) => string
  /** What finds the games, where they aren't single files. */
  list?: (root: string, platform: string) => Promise<DiscGame[]>
  /** The platform its games go by, when another folder's is the same machine. */
  as?: string
  open: Open
}

const genesis: Open = async (config, game) => genesisPlusGxCommand(config, game)
const pce: Open = async (config, game) => pceCommand(config, await discContent(game))

const ATARI = /\.(xfd|atr|atx|dcm|cas|car|rom|bin|com|xex|zip|7z)$/i

/** By folder under roms/, which is also the games' platform and their ids' prefix. */
const REGIONS = {
  megadrive: { tab: 'megadrive', emulator: 'Genesis Plus GX', images: /\.(md|gen|smd|bin|zip|7z)$/i, open: genesis },
  megadrivejp: { tab: 'megadrivejp', emulator: 'Genesis Plus GX', images: /\.(md|gen|smd|bin|zip|7z)$/i, open: genesis },
  // HuCards and CDs on one tab, as the TurboGrafx-16's.
  pcengine: { tab: 'pcengine', emulator: 'Beetle PCE', images: /\.(pce|sgx|zip|7z)$/i, open: pce },
  pcenginecd: { tab: 'pcengine', emulator: 'Beetle PCE', images: /\.(chd|cue|ccd)$/i, discs: true, open: pce },
  saturnjp: { tab: 'saturnjp', emulator: 'Kronos', images: /\.(cue|chd|ccd|zip)$/i, discs: true, open: async (config, game) => kronosCommand(config, await discContent(game)) },
  sfc: { tab: 'sfc', emulator: 'Snes9x', images: /\.(sfc|smc|fig|swc|bs|zip|7z)$/i, open: async (config, game) => snes9xCommand(config, game) },
  'sg-1000': { tab: 'sg-1000', emulator: 'Genesis Plus GX', images: /\.(sg|zip|7z)$/i, open: genesis },
  // ES-DE's two folders for the first MSX, on one tab.
  msx: { tab: 'msx1', emulator: 'blueMSX', images: /\.(rom|ri|mx1|mx2|dsk|cas|zip|7z)$/i, discs: true, open: blueMsxCommand },
  msx1: { tab: 'msx1', emulator: 'blueMSX', images: /\.(rom|ri|mx1|mx2|dsk|cas|zip|7z)$/i, discs: true, open: blueMsxCommand },
  msx2: { tab: 'msx2', emulator: 'blueMSX', images: /\.(rom|ri|mx1|mx2|dsk|cas|zip|7z)$/i, discs: true, open: blueMsxCommand },
  msxturbor: {
    tab: 'msxturbor',
    emulator: 'blueMSX',
    images: /\.(rom|ri|mx1|mx2|dsk|cas|zip|7z)$/i,
    discs: true,
    open: async (config, game) => {
      await setTurboRMachine().catch((e) => console.error('steamtv: turbo R option:', e))
      return blueMsxCommand(config, game)
    }
  },
  x68000: { tab: 'x68000', emulator: 'PX68k', images: /\.(dim|img|d88|88d|hdm|dup|2hd|xdf|hdf|cmd|zip)$/i, discs: true, open: (config, game) => px68kCommand(config, game) },
  // Not .bin: those are a .cue's tracks.
  fmtowns: { tab: 'fmtowns', emulator: 'Geartowns', images: /\.(cue|chd|iso|d77|d88|hdm|xdf|hdd|zip)$/i, discs: true, open: geartownsCommand },
  pc88: { tab: 'pc88', emulator: 'QUASI88', images: /\.(d88|u88|t88|cmt|zip)$/i, discs: true, open: (config, game) => quasi88Command(config, game) },
  pc98: { tab: 'pc98', emulator: 'Neko Project II Kai', images: /\.(d98|98d|fdi|fdd|2hd|tfd|d88|88d|hdm|xdf|dup|hdi|thd|nhd|hdd|hdn|zip)$/i, open: (config, game) => np2kaiCommand(config, game) },
  apple2: { tab: 'apple2', emulator: 'AppleWin', images: /\.(do|dsk|nib|po|gz|woz|2mg|2img|hdv|zip)$/i, discs: true, open: (config, game) => appleWinCommand(config, game) },
  zxspectrum: { tab: 'zxspectrum', emulator: 'Fuse', images: /\.(tzx|tap|z80|rzx|scl|trd|dsk|dck|sna|szx|ipf|zip)$/i, discs: true, open: (config, game) => fuseCommand(config, game) },
  // MAME's ROMs for the computer itself sit in the same folder.
  apple2gs: { tab: 'apple2gs', emulator: 'MAME', images: /^(?!apple2gs\w*\.(zip|7z)$).*\.(2mg|po|dsk|do|nib|woz|dc42|img|a2r|zip|7z)$/i, open: (config, game) => iigsCommand(config, game) },
  macintosh: { tab: 'macintosh', emulator: 'Mini vMac', images: /\.(dsk|img|hvf|zip)$/i, open: (config, game) => miniVmacCommand(config, game) },
  atarist: { tab: 'atarist', emulator: 'Hatari', images: /\.(st|msa|stx|dim|ipf|zip)$/i, discs: true, open: (config, game) => hatariCommand(config, game) },
  vic20: { tab: 'vic20', emulator: 'VICE', images: /\.(a0|b0|20|40|60|70|bin|crt|d64|d71|d81|g64|nib|p00|prg|rom|t64|tap|zip|7z)$/i, discs: true, open: xvicCommand },
  atari5200: { tab: 'atari5200', emulator: 'a5200', images: /\.(a52|bin|car|rom|zip|7z)$/i, open: async (config, game) => a5200Command(config, game) },
  arduboy: { tab: 'arduboy', emulator: 'Arduous', images: /\.(hex|arduboy|zip|7z)$/i, open: async (config, game) => arduboyCommand(config, game) },
  // ES-DE's folders come with an empty dummy.bin and dummy.ccd.
  pv1000: { tab: 'pv1000', emulator: 'MAME', images: /^(?!dummy\.).*\.(bin|zip|7z)$/i, open: (config, game) => pv1000Command(config, game) },
  // MAME's supracan.zip, the console's own ROMs, sits beside its games.
  supracan: { tab: 'supracan', emulator: 'MAME', images: /^(?!dummy\.|supracan\.(zip|7z)$|internal_).*\.(bin|zip|7z)$/i, open: (config, game) => supracanCommand(config, game) },
  // Not the console's own BIOS (sl31253.bin and the like), kept beside its games by some.
  channelf: { tab: 'channelf', emulator: 'FreeChaF', images: /^(?!sl\d+\.).*\.(chf|bin|zip|7z)$/i, open: async (config, game) => channelfCommand(config, game) },
  arcadia: { tab: 'arcadia', emulator: 'MAME', images: /^(?!arcadia\.(zip|7z)$).*\.(bin|zip|7z)$/i, open: (config, game) => arcadiaCommand(config, game) },
  // A disc's image is one .mmi beside its many gigabytes of picture and sound.
  laseractive: { tab: 'laseractive', emulator: 'ares', images: /\.mmi$/i, open: async (config, game) => laserActiveCommand(config, game) },
  // MAME's scv.zip, the console's own ROMs, sits beside its games.
  scv: { tab: 'scv', emulator: 'MAME', images: /^(?!scv\.(zip|7z)$|upd\w+\.s\d+).*\.(bin|zip|7z)$/i, open: (config, game) => scvCommand(config, game) },
  tic80: { tab: 'tic80', emulator: 'TIC-80', images: /\.(tic|zip|7z)$/i, open: async (config, game) => tic80Command(config, game) },
  cdtv: { tab: 'cdtv', emulator: 'PUAE', images: /\.(chd|cue|iso|ccd|mds|nrg|zip|7z)$/i, discs: true, open: (config, game) => cdtvCommand(config, game) },
  // Its own ROMs (MAME's aa3000.zip, aa310.zip and the keyboard's) sit beside its games. MAME can't open their CDs.
  archimedes: { tab: 'archimedes', emulator: 'MAME', images: /^(?!(aa\d+\w*|archimedes\w*)\.(zip|7z)$).*\.(adf|jfd|apd|hfe|zip|7z)$/i, discs: true, open: (config, game) => archimedesCommand(config, game) },
  atarijaguarcd: { tab: 'atarijaguarcd', emulator: 'BigPEmu', images: /\.(cue|ccd|cdi|bigpimg)$/i, open: (config, game) => jaguarCdCommand(config, game) },
  // MAME's gamate.zip, the handheld's own ROMs, sits beside its games.
  gamate: { tab: 'gamate', emulator: 'MAME', images: /^(?!gamate\.(zip|7z)$|gamate_bios).*\.(bin|zip|7z)$/i, open: (config, game) => gamateCommand(config, game) },
  gmaster: { tab: 'gmaster', emulator: 'MAME', images: /^(?!gmaster\.(zip|7z)$|\[BIOS\]).*\.(bin|zip|7z)$/i, open: (config, game) => gmasterCommand(config, game) },
  // ES-DE's two folders for the arcade's LaserDisc games, on one tab.
  laserdisc: { tab: 'laserdisc', emulator: 'Hypseus Singe', images: /\.daphne$/i, list: laserdiscGames, open: hypseusCommand },
  daphne: { tab: 'laserdisc', emulator: 'Hypseus Singe', images: /\.daphne$/i, list: laserdiscGames, as: 'laserdisc', open: hypseusCommand },
  vpinball: { tab: 'vpinball', emulator: 'Visual Pinball', images: /\.vp[tx]$/i, titleOf: tableTitle, open: async (config, game) => vpinballCommand(config, game) },
  'type-x': { tab: 'type-x', emulator: 'Proton', images: /\.(exe|sh|appimage)$/i, list: typexGames, open: async (config, game) => typexCommand(config, game) },
  pet: { tab: 'pet', emulator: 'VICE', images: /\.(d64|d71|d80|d81|d82|g64|p00|prg|t64|tap|zip|7z)$/i, discs: true, open: petCommand },
  // The computer's own ROMs (MAME's trs80l2.zip) sit beside its games.
  'trs-80': { tab: 'trs-80', emulator: 'MAME', images: /^(?!trs80\w*\.(zip|7z)$).*\.(cmd|dsk|dmk|jv1|zip)$/i, discs: true, open: (config, game) => trs80Command(config, game) },
  bbcmicro: { tab: 'bbcmicro', emulator: 'B2', images: /\.(ssd|dsd|zip)$/i, discs: true, open: (config, game) => bbcMicroCommand(config, game) },
  // MAME's astrocde.zip, the console's own ROM, sits beside its games.
  astrocde: { tab: 'astrocde', emulator: 'MAME', images: /^(?!astrocd\w\.(zip|7z)$|(astro|ballyhlc|bioswhit)\.bin$).*\.(bin|zip|7z)$/i, open: (config, game) => astrocadeCommand(config, game) },
  // MAME's atom.zip and atom_discpack.zip, the computer's own ROMs, sit beside its games.
  atom: { tab: 'atom', emulator: 'MAME', images: /\.(dsk|atm|tap|uef|zip)$/i, list: atomGames, open: (config, game) => atomCommand(config, game) },
  palm: { tab: 'palm', emulator: 'Mu', images: /\.(prc|pqa|img|zip)$/i, list: palmGames, open: (config, game) => palmCommand(config, game) },
  // Its .cpr cartridges are the GX4000's, on that tab.
  amstradcpc: { tab: 'amstradcpc', emulator: 'Caprice32', images: /\.(dsk|cdt|tap|tzx|voc|sna|kcr|zip)$/i, discs: true, open: async (config, game) => cap32Command(config, { ...game, path: await discContent(game) }) },
  flash: { tab: 'flash', emulator: 'Ruffle', images: /\.swf$/i, open: async (config, game) => ruffleCommand(config, game) },
  symbian: { tab: 'symbian', emulator: 'EKA2L1', images: /\.sisx?$/i, open: symbianCommand },
  // RetroArch's BIOS for the CreatiVision, should it be kept here, isn't a game; nor are MAME's ROMs for the next two.
  crvision: { tab: 'crvision', emulator: 'JollyCV', images: /^(?!bioscv\.rom$|crvision\.(zip|7z)$).*\.(rom|bin|zip|7z)$/i, open: async (config, game) => crvisionCommand(config, game) },
  vsmile: { tab: 'vsmile', emulator: 'MAME', images: /^(?!vsmile\w*\.(zip|7z)$|vsmile\w*bios).*\.(bin|zip|7z)$/i, open: (config, game) => vsmileCommand(config, game) },
  ti99: { tab: 'ti99', emulator: 'MAME', images: /^(?!ti99_\w*\.(zip|7z)$).*\.(rpk|zip)$/i, open: (config, game) => ti99Command(config, game) },
  vmu: { tab: 'vmu', emulator: 'VeMUlator', images: /\.(vms|dci|bin|zip|7z)$/i, open: async (config, game) => vmuCommand(config, game) },
  zx81: { tab: 'zx81', emulator: 'EightyOne', images: /\.(p|tzx|t81|zip|7z)$/i, open: async (config, game) => zx81Command(config, game) },
  moto: { tab: 'moto', emulator: 'Theodore', images: /\.(fd|sap|k7|m7|m5|rom|zip|7z)$/i, open: async (config, game) => motoCommand(config, game) },
  // The computer's own ROMs (MAME's dragon32.zip, and dragon_fdc.zip for its disk drive) sit beside its games.
  dragon32: { tab: 'dragon32', emulator: 'MAME', images: /^(?!dragon(32|64|_fdc)\w*\.(zip|7z)$).*\.(cas|wav|ccc|rom|zip)$/i, open: (config, game) => dragon32Command(config, game) },
  // These three's own ROMs, too, sit beside their games: MAME's pockstat.zip, adam*.zip, orica.zip and oric_microdisc.zip.
  pocketstation: { tab: 'pocketstation', emulator: 'MAME', images: /\.gme$/i, open: (config, game) => pocketstationCommand(config, game) },
  adam: { tab: 'adam', emulator: 'MAME', images: /^(?!adam(_\w+)?\.(zip|7z)$).*\.(ddp|dsk|col|rom|bin|zip)$/i, open: (config, game) => adamCommand(config, game) },
  plus4: { tab: 'plus4', emulator: 'VICE', images: /\.(bin|crt|d64|d71|d81|g64|nib|p00|prg|t64|tap|zip|7z)$/i, discs: true, open: xplus4Command },
  oric: { tab: 'oric', emulator: 'MAME', images: /^(?!(oric1|orica|oric_\w+)\.(zip|7z)$).*\.(tap|dsk|wav|zip)$/i, open: (config, game) => oricCommand(config, game) },
  supergrafx: { tab: 'supergrafx', emulator: 'Beetle SuperGrafx', images: /^(?!dummy\.).*\.(pce|sgx|chd|cue|ccd|zip|7z)$/i, discs: true, open: sgxCommand },
  // The handheld's own ROMs sit in the same folder.
  gamecom: { tab: 'gamecom', emulator: 'MAME', images: /^(?!gamecom\.(zip|7z)$|\[BIOS\]).*\.(tgc|bin|zip|7z)$/i, open: (config, game) => gamecomCommand(config, game) },
  x1: { tab: 'x1', emulator: 'X1', images: /\.(dx1|2d|2hd|tfd|d88|88d|hdm|xdf|dup|tap|cmd|zip)$/i, discs: true, open: async (config, game) => x1Command(config, game) },
  atari800: { tab: 'atari800', emulator: 'Atari800', images: ATARI, discs: true, titles: XE_TITLES, open: atari800Command },
  atarixe: { tab: 'atarixe', emulator: 'Atari800', images: ATARI, discs: true, titles: XE_TITLES, open: atari800Command }
} satisfies Record<string, Region>

export type RegionalPlatform = keyof typeof REGIONS
/** The tabs these folders are on. */
export type RegionalTab = (typeof REGIONS)[RegionalPlatform]['tab']
export const REGIONAL_PLATFORMS = Object.keys(REGIONS) as RegionalPlatform[]

/** The regional console a game's id is of (megadrivejp:…), if it's one. */
export function regionalPlatform(id: string): RegionalPlatform | undefined {
  const prefix = id.slice(0, id.indexOf(':'))
  return REGIONAL_PLATFORMS.find((platform) => platform === prefix)
}

export const regionalRoot = (config: Config, platform: RegionalPlatform): string => join(romRoot(config), platform)

export function loadRegionalGames(config: Config, platform: RegionalPlatform): Promise<DiscGame[]> {
  const { images, discs, titles = {}, titleOf, list }: Region = REGIONS[platform]
  const root = regionalRoot(config, platform)
  return list ? list(root, platform) : scanDiscImages(root, { platform, images, playlists: discs === true, titles, titleOf })
}

/** A tab's games, A–Z. */
export async function regionalGames(config: Config, tab: RegionalTab): Promise<EmulatedGame[]> {
  const lists = REGIONAL_PLATFORMS.filter((folder) => REGIONS[folder].tab === tab).map(async (folder) => {
    const { as: platform = folder }: Region = REGIONS[folder]
    return (await loadRegionalGames(config, folder)).map(
      (game): EmulatedGame => ({ id: game.id, path: game.path, title: game.title, platform, artKey: `${platform}:${game.title}`, thumbnailNames: [dumpName(game)] })
    )
  })
  return withNames(config, (await Promise.all(lists)).flat().sort((a, b) => a.title.localeCompare(b.title)))
}

const fillRegionalArt = (tab: RegionalTab) => (config: Config, onUpdate: () => void): void => {
  // TIC-80's are fans' own games and many a pinball table's a film's: SteamGridDB would take them for others of the name.
  fillEmulatedArt(tab, tab === 'tic80' || tab === 'vpinball' ? undefined : config.steamGridDbKey, () => regionalGames(config, tab), onUpdate)
}

/** Each tab's games and art, for systems.ts. */
export const REGIONAL_SYSTEMS = Object.fromEntries(
  REGIONAL_PLATFORMS.map((folder) => REGIONS[folder].tab).map((tab) => [tab, { games: (config: Config) => regionalGames(config, tab), fillArt: fillRegionalArt(tab) }])
) as Record<RegionalTab, { games: (config: Config) => Promise<EmulatedGame[]>; fillArt: (config: Config, onUpdate: () => void) => void }>

/** What opens a game: its twin console's emulator. */
export async function regionalCommand(config: Config, platform: RegionalPlatform, game: DiscGame): Promise<Opened & { emulator: string }> {
  const { open, emulator }: Region = REGIONS[platform]
  return { ...(await open(config, game)), emulator }
}
