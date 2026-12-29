import type { ConsoleTab, CustomTabId, LibraryTab } from '../../shared/types'
import { layoutOf, recentsLayout, type Config } from '../config'
import { BOARD_TABS, boardList, isBoardTab, type BoardTab } from '../../shared/arcade'
import { tabLabel } from '../../shared/tabs'
import { arcadeParts, arcadeTabGames, boardGames, fillArcadeArt, neoGeoGames } from './arcade'
import { combinedTab, emulatedTab, type EmulatedGame, type TabPart } from './emulated'
import { emulatorInstalled } from './emulators'
import { amigaGames, fillAmigaArt } from './amigaTab'
import { amigaCd32Games, fillAmigaCd32Art } from './amigacd32Tab'
import { atari2600Games, fillAtari2600Art } from './atari2600Tab'
import { atari7800Games, fillAtari7800Art } from './atari7800Tab'
import { c64Games, fillC64Art } from './c64Tab'
import { cdIGames, fillCdIArt } from './cdimono1Tab'
import { colecoVisionGames, fillColecoVisionArt } from './colecovisionTab'
import { dosGames, fillDosArt } from './dosTab'
import { dreamcastGames, fillDreamcastArt } from './dreamcastTab'
import { famicomGames, fdsGames, fillFamicomArt, fillFdsArt } from './famicomTab'
import { fillGameAndWatchArt, gameandwatchGames } from './gameandwatchTab'
import { fillGbArt, fillGbcArt, gbGames, gbcGames } from './gameboyTab'
import { fillGameCubeArt, gamecubeGames } from './gamecubeTab'
import { fillGameGearArt, gameGearGames } from './gamegearTab'
import { fillGbaArt, gbaGames } from './gbaTab'
import { fillGenesisArt, genesisGames } from './genesisTab'
import { fillGx4000Art, gx4000Games } from './gx4000Tab'
import { fillIntellivisionArt, intellivisionGames } from './intellivisionTab'
import { fillJaguarArt, jaguarGames } from './jaguarTab'
import { fillLynxArt, lynxGames } from './lynxTab'
import { fillMasterSystemArt, masterSystemGames } from './mastersystemTab'
import { fillMegaDuckArt, megaduckGames } from './megaduckTab'
import { fillN3dsArt, n3dsGames } from './n3dsTab'
import { fillN64Art, n64Games } from './n64Tab'
import { fillNdsArt, ndsGames } from './ndsTab'
import { fillNeoGeoCdArt, neoGeoCdGames } from './neogeocdTab'
import { fillNesArt, nesGames } from './nesTab'
import { fillNgageArt, ngageGames } from './ngageTab'
import { fillNgpArt, ngpGames } from './ngpTab'
import { fillNgpcArt, ngpcGames } from './ngpcTab'
import { fillOdyssey2Art, odyssey2Games } from './odyssey2Tab'
import { fillPcfxArt, pcfxGames } from './pcfxTab'
import { fillPico8Art, pico8Games } from './pico8Tab'
import { fillPokeMiniArt, pokeminiGames } from './pokeminiTab'
import { fillPs2Art, ps2Games } from './ps2Tab'
import { fillPs3Art, ps3Games } from './ps3Tab'
import { fillPs4Art, ps4Games } from './ps4Tab'
import { fillPspArt, pspGames } from './pspTab'
import { fillPsxArt, psxGames } from './psxTab'
import { fillSaturnArt, saturnGames } from './saturnTab'
import { fillSega32xArt, sega32xGames } from './sega32xTab'
import { fillSegaCdArt, segaCdGames } from './segacdTab'
import { fillSnesArt, snesGames } from './snesTab'
import { fillSupervisionArt, supervisionGames } from './supervisionTab'
import { fillSwitch2Art, switch2Games } from './switch2Tab'
import { fillSwitchArt, switchGames } from './switchTab'
import { fillTg16Art, tg16Games } from './tg16Tab'
import { fillThreeDoArt, threeDoGames } from './threedoTab'
import { fillVectrexArt, vectrexGames } from './vectrexTab'
import { fillVirtualBoyArt, virtualBoyGames } from './virtualboyTab'
import { fillVitaArt, vitaGames } from './vitaTab'
import { fillWasm4Art, wasm4Games } from './wasm4Tab'
import { fillWiiArt, wiiGames } from './wiiTab'
import { fillWiiUArt, wiiUGames } from './wiiuTab'
import { fillWonderSwanArt, wonderSwanGames } from './wonderswanTab'
import { fillXbox360Art, xbox360Games } from './xbox360Tab'
import { fillXboxArt, xboxGames } from './xboxTab'
import { REGIONAL_SYSTEMS } from './regionalTab'

// Every console tab's system: what finds its games and fetches their art. The one list of them in
// the main process: the tabs, counts, Recents, search, the screensaver and the art fill all go by
// it. A new console is an entry here (or, being one folder and one emulator, in regionalTab.ts),
// its tab's line in shared/tabs.ts and its emulator in emulators.ts; the types say what's missing.

export interface System {
  games: (config: Config) => Promise<EmulatedGame[]>
  /** Fetches missing art in the background; none for the Neo Geo and the arcade boards, whose sets are fetched with Arcade's. */
  fillArt?: (config: Config, onUpdate: () => void) => void
}

/** Arcade's boards, each its share of the one set of folders. */
const BOARD_SYSTEMS = Object.fromEntries(BOARD_TABS.map((tab) => [tab, { games: (config: Config) => boardGames(config, boardList(tab)) }])) as unknown as Record<BoardTab, System>

export const SYSTEMS: Record<ConsoleTab, System> = {
  switch: { games: switchGames, fillArt: fillSwitchArt },
  ps2: { games: ps2Games, fillArt: fillPs2Art },
  psx: { games: psxGames, fillArt: fillPsxArt },
  psp: { games: pspGames, fillArt: fillPspArt },
  ps3: { games: ps3Games, fillArt: fillPs3Art },
  ps4: { games: ps4Games, fillArt: fillPs4Art },
  psvita: { games: vitaGames, fillArt: fillVitaArt },
  xbox: { games: xboxGames, fillArt: fillXboxArt },
  xbox360: { games: xbox360Games, fillArt: fillXbox360Art },
  gamecube: { games: gamecubeGames, fillArt: fillGameCubeArt },
  wii: { games: wiiGames, fillArt: fillWiiArt },
  wiiu: { games: wiiUGames, fillArt: fillWiiUArt },
  dreamcast: { games: dreamcastGames, fillArt: fillDreamcastArt },
  saturn: { games: saturnGames, fillArt: fillSaturnArt },
  n64: { games: n64Games, fillArt: fillN64Art },
  nes: { games: nesGames, fillArt: fillNesArt },
  famicom: { games: famicomGames, fillArt: fillFamicomArt },
  fds: { games: fdsGames, fillArt: fillFdsArt },
  snes: { games: snesGames, fillArt: fillSnesArt },
  genesis: { games: genesisGames, fillArt: fillGenesisArt },
  sega32x: { games: sega32xGames, fillArt: fillSega32xArt },
  segacd: { games: segaCdGames, fillArt: fillSegaCdArt },
  mastersystem: { games: masterSystemGames, fillArt: fillMasterSystemArt },
  gamegear: { games: gameGearGames, fillArt: fillGameGearArt },
  gb: { games: gbGames, fillArt: fillGbArt },
  gbc: { games: gbcGames, fillArt: fillGbcArt },
  gba: { games: gbaGames, fillArt: fillGbaArt },
  nds: { games: ndsGames, fillArt: fillNdsArt },
  n3ds: { games: n3dsGames, fillArt: fillN3dsArt },
  lynx: { games: lynxGames, fillArt: fillLynxArt },
  tg16: { games: tg16Games, fillArt: fillTg16Art },
  pcfx: { games: pcfxGames, fillArt: fillPcfxArt },
  '3do': { games: threeDoGames, fillArt: fillThreeDoArt },
  amigacd32: { games: amigaCd32Games, fillArt: fillAmigaCd32Art },
  vectrex: { games: vectrexGames, fillArt: fillVectrexArt },
  amiga: { games: amigaGames, fillArt: fillAmigaArt },
  c64: { games: c64Games, fillArt: fillC64Art },
  dos: { games: dosGames, fillArt: fillDosArt },
  jaguar: { games: jaguarGames, fillArt: fillJaguarArt },
  atari7800: { games: atari7800Games, fillArt: fillAtari7800Art },
  pico8: { games: pico8Games, fillArt: fillPico8Art },
  wasm4: { games: wasm4Games, fillArt: fillWasm4Art },
  ngage: { games: ngageGames, fillArt: fillNgageArt },
  cdimono1: { games: cdIGames, fillArt: fillCdIArt },
  colecovision: { games: colecoVisionGames, fillArt: fillColecoVisionArt },
  intellivision: { games: intellivisionGames, fillArt: fillIntellivisionArt },
  odyssey2: { games: odyssey2Games, fillArt: fillOdyssey2Art },
  gameandwatch: { games: gameandwatchGames, fillArt: fillGameAndWatchArt },
  pokemini: { games: pokeminiGames, fillArt: fillPokeMiniArt },
  megaduck: { games: megaduckGames, fillArt: fillMegaDuckArt },
  supervision: { games: supervisionGames, fillArt: fillSupervisionArt },
  atari2600: { games: atari2600Games, fillArt: fillAtari2600Art },
  virtualboy: { games: virtualBoyGames, fillArt: fillVirtualBoyArt },
  ngpc: { games: ngpcGames, fillArt: fillNgpcArt },
  ngp: { games: ngpGames, fillArt: fillNgpArt },
  wonderswancolor: { games: wonderSwanGames, fillArt: fillWonderSwanArt },
  gx4000: { games: gx4000Games, fillArt: fillGx4000Art },
  switch2: { games: switch2Games, fillArt: fillSwitch2Art },
  neogeocd: { games: neoGeoCdGames, fillArt: fillNeoGeoCdArt },
  ...REGIONAL_SYSTEMS,
  neogeo: { games: neoGeoGames },
  arcade: { games: arcadeTabGames, fillArt: fillArcadeArt },
  ...BOARD_SYSTEMS
}

export const CONSOLE_TABS = Object.keys(SYSTEMS) as ConsoleTab[]
/** Without Arcade's boards, whose games are Arcade's: each game's own tab, once. */
export const OWN_TABS = CONSOLE_TABS.filter((tab) => !isBoardTab(tab))

/** Every console's games. One that can't be read has none, and doesn't take the others with it. */
export async function allGames(config: Config): Promise<EmulatedGame[]> {
  return (await gamesByConsole(config)).flatMap((console) => console.games)
}

/** Every console's games (Arcade's boards together), by its tab. */
export function gamesByConsole(config: Config): Promise<{ id: string; label: string; games: EmulatedGame[] }[]> {
  return Promise.all(
    OWN_TABS.map(async (tab) => ({
      id: tab,
      label: tabLabel(tab),
      games: await SYSTEMS[tab].games(config).catch((err): EmulatedGame[] => {
        console.error(`steamtv: reading the ${tab} games failed:`, err)
        return []
      })
    }))
  )
}

/** Dev aid: every tab shows, its emulator there or not (index.ts). */
const usable = (config: Config, tab: ConsoleTab): boolean => !!process.env.STEAMTV_ALL_TABS || emulatorInstalled(config, tab)

/** Several systems as a combined tab's lists; one without its emulator is left out, as its own tab would be. */
function partsOf(config: Config, tabs: readonly ConsoleTab[]): Promise<TabPart[]> {
  return Promise.all(
    tabs
      .filter((tab) => SYSTEMS[tab] && usable(config, tab))
      .map(async (tab) => ({
        id: tab,
        name: tabLabel(tab),
        games: await SYSTEMS[tab].games(config).catch((err): EmulatedGame[] => {
          console.error(`steamtv: reading the ${tab} games failed:`, err)
          return []
        })
      }))
  )
}

/** A console's tab, or Arcade's: its boards, and what else it's been given. */
export async function loadConsoleTab(config: Config, tab: ConsoleTab): Promise<LibraryTab> {
  const layouts = [layoutOf(config, tab), recentsLayout(config, tab)] as const
  if (tab !== 'arcade') return emulatedTab(await SYSTEMS[tab].games(config), ...layouts)
  const [boards, extras] = await Promise.all([arcadeParts(config), partsOf(config, config.arcadeExtras ?? [])])
  return combinedTab([...boards, ...extras], ...layouts)
}

/** Every game on a tab, once: a console's, one of Arcade's boards, or all of a combined tab's. None for a tab without any (Steam). */
export async function gamesOnTab(config: Config, tab: string): Promise<EmulatedGame[]> {
  const made = config.customTabs?.find((t) => t.id === tab)
  const systems = made ? made.systems : tab === 'arcade' ? (['arcade', ...(config.arcadeExtras ?? [])] as ConsoleTab[]) : [tab as ConsoleTab]
  const games = (await partsOf(config, systems)).flatMap((part) => part.games)
  return [...new Map(games.map((game) => [game.id, game])).values()]
}

/** A tab you made: its systems together. */
export async function loadCustomTab(config: Config, id: CustomTabId): Promise<LibraryTab> {
  const tab = config.customTabs?.find((t) => t.id === id)
  if (!tab) throw new Error('That tab has been deleted.')
  return combinedTab(await partsOf(config, tab.systems), 'rows', 'rows')
}
