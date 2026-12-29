import { isBoardTab } from './arcade'
import type { AnyTab, ConsoleTab, CustomTab, CustomTabId, HideableTab, LayoutTab, PlaylistPlace, TabArrangement } from './types'

// The top bar's tabs, their labels and default order, and how many the bar holds. Past
// Home and nine more, the rest go in the More screen, opened by the bar's More tab (last,
// once anything's in it), which holds any number. Settings → Tabs can move any tab (but
// Home, always first) between the bar and More, reorder them, or switch them off. (More is
// `more` in code and config; for a while it was a second row under the bar, which now shows
// the music.)

/** A tab as listed: `empty` is said when it has no games, or else worked out from the console's full name and its folder. */
interface TabInfo {
  id: string
  label: string
  fullName?: string
  /** Its folder under roms/, where that isn't the tab's id. */
  folder?: string
  empty?: string
}

/** Every tab. The tab types (types.ts) are made from this list: a new tab starts as a line here. */
const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'steam', label: 'Steam', empty: 'No Steam games installed.' },
  { id: 'apps', label: 'Apps' },
  // Video (its id stays media: saved tab layouts and playlists use it).
  { id: 'media', label: 'Video' },
  { id: 'music', label: 'Music' },
  { id: 'switch2', label: 'Switch 2', empty: 'No Switch 2 games found. pistonTV looks in roms/switch2, beside your EmuDeck roms/switch folder.' },
  { id: 'switch', label: 'Switch' },
  { id: 'ps3', label: 'PS3', empty: "No PS3 games found. They're read from RPCS3's game folders." },
  { id: 'ps4', label: 'PS4', empty: 'No PS4 games found. pistonTV looks in your EmuDeck roms/ps4 folder for game folders (each with eboot.bin and sce_sys inside).' },
  { id: 'xbox', label: 'Xbox' },
  { id: 'xbox360', label: 'Xbox 360', empty: 'No Xbox 360 games found. pistonTV looks in your EmuDeck roms/xbox360/roms folder.' },
  { id: 'ps2', label: 'PS2' },
  { id: 'psx', label: 'PSX' },
  { id: 'psp', label: 'PSP' },
  { id: 'psvita', label: 'PS Vita', empty: 'No PS Vita games found. pistonTV lists the games installed in Vita3K: install them there in Desktop Mode (File → Install .pkg or .zip).' },
  { id: 'gamecube', label: 'GameCube', folder: 'gc' },
  { id: 'wii', label: 'Wii' },
  { id: 'wiiu', label: 'Wii U' },
  { id: 'dreamcast', label: 'Dreamcast' },
  { id: 'saturn', label: 'Saturn' },
  { id: 'saturnjp', label: 'Saturn (Japan)' },
  { id: 'n64', label: 'N64' },
  { id: 'virtualboy', label: 'Virtual Boy' },
  { id: 'nes', label: 'NES' },
  { id: 'famicom', label: 'Famicom' },
  { id: 'fds', label: 'Famicom Disk System' },
  { id: 'snes', label: 'SNES' },
  { id: 'sfc', label: 'Super Famicom' },
  { id: 'sg-1000', label: 'SG-1000' },
  { id: 'mastersystem', label: 'Master System' },
  { id: 'genesis', label: 'Genesis' },
  { id: 'megadrive', label: 'Mega Drive' },
  { id: 'megadrivejp', label: 'Mega Drive (Japan)' },
  { id: 'sega32x', label: '32X' },
  { id: 'segacd', label: 'Sega CD' },
  { id: 'tg16', label: 'TurboGrafx-16', empty: 'No TurboGrafx-16 games found. pistonTV looks in your EmuDeck roms/tg16 (HuCards) and roms/tg-cd (CDs) folders.' },
  { id: 'pcengine', label: 'PC Engine', empty: 'No PC Engine games found. pistonTV looks in your EmuDeck roms/pcengine (HuCards) and roms/pcenginecd (CDs) folders.' },
  { id: 'supergrafx', label: 'SuperGrafx' },
  { id: 'pcfx', label: 'PC-FX' },
  { id: '3do', label: '3DO' },
  { id: 'amiga', label: 'Amiga' },
  { id: 'amigacd32', label: 'Amiga CD32' },
  { id: 'vectrex', label: 'Vectrex' },
  { id: 'c64', label: 'Commodore 64' },
  { id: 'vic20', label: 'VIC-20' },
  { id: 'dos', label: 'DOS' },
  { id: 'atari2600', label: 'Atari 2600' },
  { id: 'atari5200', label: 'Atari 5200' },
  { id: 'pv1000', label: 'PV-1000' },
  { id: 'supracan', label: "Super A'Can" },
  { id: 'channelf', label: 'Channel F' },
  { id: 'arcadia', label: 'Arcadia 2001' },
  { id: 'laseractive', label: 'LaserActive' },
  { id: 'scv', label: 'Super Cassette Vision' },
  { id: 'tic80', label: 'TIC-80' },
  { id: 'cdtv', label: 'Commodore CDTV' },
  { id: 'archimedes', label: 'Acorn Archimedes' },
  { id: 'atarijaguarcd', label: 'Jaguar CD' },
  { id: 'gamate', label: 'Gamate' },
  { id: 'gmaster', label: 'Game Master' },
  { id: 'laserdisc', label: 'LaserDisc Arcade' },
  { id: 'vpinball', label: 'Pinball' },
  { id: 'type-x', label: 'Taito Type X' },
  { id: 'pet', label: 'Commodore PET' },
  { id: 'trs-80', label: 'TRS-80' },
  { id: 'bbcmicro', label: 'BBC Micro' },
  { id: 'astrocde', label: 'Bally Astrocade' },
  { id: 'atom', label: 'Acorn Atom' },
  { id: 'palm', label: 'Palm' },
  { id: 'amstradcpc', label: 'Amstrad CPC' },
  { id: 'flash', label: 'Flash' },
  { id: 'symbian', label: 'Symbian' },
  { id: 'crvision', label: 'CreatiVision' },
  { id: 'vsmile', label: 'V.Smile' },
  { id: 'ti99', label: 'TI-99/4A' },
  { id: 'vmu', label: 'Dreamcast VMU' },
  { id: 'zx81', label: 'ZX81' },
  { id: 'moto', label: 'Thomson MO5' },
  { id: 'dragon32', label: 'Dragon 32' },
  { id: 'pocketstation', label: 'PocketStation' },
  { id: 'adam', label: 'Coleco Adam' },
  { id: 'plus4', label: 'Commodore Plus/4' },
  { id: 'oric', label: 'Oric' },
  { id: 'colecovision', label: 'ColecoVision' },
  { id: 'intellivision', label: 'Intellivision' },
  { id: 'odyssey2', label: 'Odyssey 2' },
  { id: 'gameandwatch', label: 'Game & Watch', empty: 'No Game & Watch games found. pistonTV looks in your EmuDeck roms/gameandwatch and roms/lcdgames folders.' },
  { id: 'pokemini', label: 'Pokémon Mini' },
  { id: 'megaduck', label: 'Mega Duck' },
  { id: 'supervision', label: 'Watara Supervision' },
  { id: 'arduboy', label: 'Arduboy' },
  { id: 'gamecom', label: 'Game.com' },
  { id: 'msx1', label: 'MSX', empty: 'No MSX games found. pistonTV looks in your EmuDeck roms/msx1 or roms/msx folder.' },
  { id: 'msx2', label: 'MSX2' },
  { id: 'msxturbor', label: 'MSX turbo R' },
  { id: 'x68000', label: 'X68000' },
  { id: 'fmtowns', label: 'FM Towns' },
  { id: 'pc88', label: 'PC-88' },
  { id: 'pc98', label: 'PC-98' },
  { id: 'apple2', label: 'Apple II' },
  { id: 'zxspectrum', label: 'ZX Spectrum' },
  { id: 'apple2gs', label: 'Apple IIGS' },
  { id: 'macintosh', label: 'Macintosh' },
  { id: 'atarist', label: 'Atari ST' },
  { id: 'x1', label: 'Sharp X1' },
  { id: 'atari800', label: 'Atari 800' },
  { id: 'atarixe', label: 'Atari XEGS' },
  { id: 'gx4000', label: 'GX4000', fullName: 'Amstrad GX4000' },
  { id: 'cdimono1', label: 'CD-i' },
  { id: 'ngage', label: 'N-Gage' },
  { id: 'pico8', label: 'PICO-8' },
  { id: 'wasm4', label: 'WASM-4' },
  { id: 'atari7800', label: 'Atari 7800' },
  { id: 'jaguar', label: 'Jaguar', fullName: 'Atari Jaguar', folder: 'atarijaguar' },
  { id: 'gb', label: 'Game Boy' },
  { id: 'gbc', label: 'Game Boy Color' },
  { id: 'gba', label: 'Game Boy Advance' },
  { id: 'nds', label: 'DS', fullName: 'Nintendo DS' },
  { id: 'n3ds', label: '3DS', empty: 'No Nintendo 3DS games found. pistonTV looks in your EmuDeck roms/n3ds folder for decrypted .3ds, .cci, .cxi and .3dsx files.' },
  { id: 'gamegear', label: 'Game Gear' },
  { id: 'lynx', label: 'Lynx', fullName: 'Atari Lynx', folder: 'atarilynx' },
  { id: 'ngpc', label: 'Neo Geo Pocket Color' },
  { id: 'ngp', label: 'Neo Geo Pocket' },
  { id: 'wonderswancolor', label: 'WonderSwan Color', empty: 'No WonderSwan Color games found. pistonTV looks in your EmuDeck roms/wonderswancolor and roms/wonderswan folders.' },
  { id: 'neogeo', label: 'Neo Geo' },
  { id: 'neogeocd', label: 'Neo Geo CD' },
  { id: 'arcade', label: 'Arcade', empty: "No arcade games to show. pistonTV looks in your EmuDeck roms folders (model2, model3, atomiswave, naomi, naomi2, stv, cps and arcade), and shows the systems switched on in the tab's Customize." },
  // Arcade's boards, each on its own: off until switched on (arrangeTabs), so they come last.
  { id: 'model2', label: 'Model 2' },
  { id: 'model3', label: 'Model 3' },
  { id: 'atomiswave', label: 'Atomiswave' },
  { id: 'naomi', label: 'NAOMI', empty: 'No NAOMI games found. pistonTV looks in your EmuDeck roms/naomi and roms/naomigd folders.' },
  { id: 'naomi2', label: 'NAOMI 2' },
  { id: 'stv', label: 'ST-V' },
  { id: 'cps1', label: 'CPS1', empty: "No CPS1 games found. pistonTV looks in your EmuDeck roms/cps1, roms/cps and MAME folders for Capcom's CPS1 sets." },
  { id: 'cps2', label: 'CPS2', empty: "No CPS2 games found. pistonTV looks in your EmuDeck roms/cps2, roms/cps and MAME folders for Capcom's CPS2 sets." },
  { id: 'cps3', label: 'CPS3', empty: "No CPS3 games found. pistonTV looks in your EmuDeck roms/cps3, roms/cps and MAME folders for Capcom's CPS3 sets." },
  { id: 'mame', label: 'MAME', empty: 'No MAME games found. pistonTV looks in your EmuDeck roms/arcade, roms/mame and roms/fbneo folders.' }
] as const satisfies TabInfo[]

/** The ids in TABS. */
export type ListedTab = (typeof TABS)[number]['id']

export const TAB_LIST: { id: ListedTab; label: string }[] = TABS

export const isCustomTab = (id: string): id is CustomTabId => id.startsWith('custom:')

/** The tabs of games: Steam's, the consoles' and yours, all shown by the one Library screen. */
export type GameTab = 'steam' | ConsoleTab | CustomTabId
export const isGameTab = (id: string): id is GameTab => id !== 'media' && isPlaylistTab(id)

// The tabs you made, by whose names the page labels them: kept up to date by the page's availableTabs.ts.
let customTabs: CustomTab[] = []
export function setCustomTabs(tabs: CustomTab[]): void {
  customTabs = tabs
}
export const customTab = (id: string): CustomTab | undefined => customTabs.find((tab) => tab.id === id)

export const tabLabel = (id: string): string => TAB_LIST.find((tab) => tab.id === id)?.label ?? customTab(id)?.name ?? id

/** What a games tab says when it has none: where pistonTV looks for them. */
export function tabEmptyNote(id: string): string {
  const tab: TabInfo | undefined = TABS.find((t) => t.id === id)
  if (!tab) return 'None of this tab’s systems have games now. Its Settings → Tabs → Edit chooses others.'
  return tab.empty ?? `No ${tab.fullName ?? tab.label} games found. pistonTV looks in your EmuDeck roms/${tab.folder ?? tab.id} folder.`
}

/** Names the bar holds, Home and More included. */
export const BAR_TABS = 11
/** Tabs Settings can put in the bar: all but Home and More. */
export const BAR_ROOM = BAR_TABS - 2
/** Longest name a tab you make can have: a longer one pushes a full bar into the gear and power button. */
export const TAB_NAME_MAX = 16
/** The bar's tab for the More screen. */
export const MORE_LABEL = 'More'

/**
 * Where the tabs that show go: those with something in them and not switched off. With a
 * saved arrangement, in its order (a tab it doesn't mention yet joins the bar if there's
 * room, else More); without one, in bar order, filling the bar first. The bar never takes
 * more than it holds; what doesn't fit moves to the front of More, which holds any number.
 * Arcade's boards stay off until they're put somewhere, or Arcade is split (`split`).
 * A bar that scrolls (`scroll`) is these two end to end, so a new tab joins the end of that.
 */
export function arrangeTabs(available: Iterable<HideableTab>, hidden: Iterable<HideableTab>, saved?: TabArrangement, split = false, scroll = false): TabArrangement {
  const has = new Set(available)
  const off = new Set(hidden)
  const shows = (tab: HideableTab): boolean => has.has(tab) && !off.has(tab)
  const bar = (saved?.bar ?? []).filter(shows)
  const more = (saved?.more ?? []).filter(shows)
  const room = BAR_ROOM
  const inOrder = [...TAB_LIST.map((tab) => tab.id), ...[...has].filter(isCustomTab)]
  for (const id of inOrder) {
    if (id === 'home' || !shows(id) || bar.includes(id) || more.includes(id) || (isBoardTab(id) && !split)) continue
    // Without a saved arrangement, More only starts once the bar is full.
    if (bar.length < room && ((saved && !scroll) || more.length === 0)) bar.push(id)
    else more.push(id)
  }
  more.unshift(...bar.splice(room))
  return { bar, more }
}

/** The top bar's names, for a card that shows it: a scrolling one's first few, and how many more. */
export function barNames(bar: string[], more: string[], scroll = false): string[] {
  if (!scroll) return ['Home', ...bar, ...(more.length ? [MORE_LABEL] : [])]
  const all = ['Home', ...bar, ...more]
  return all.length > BAR_TABS ? [...all.slice(0, BAR_TABS - 1), `and ${all.length - BAR_TABS + 1} more`] : all
}

/** The tabs a game playlist can show on besides Home: every tab with games or films (not Apps or Music). */
export const PLAYLIST_TABS = TAB_LIST.flatMap(({ id }) => (id === 'home' || id === 'apps' || id === 'music' ? [] : [id as LayoutTab]))

/** Whether playlists can show on it: PLAYLIST_TABS, and the tabs you made. */
export const isPlaylistTab = (id: string): id is AnyTab => (PLAYLIST_TABS as string[]).includes(id) || isCustomTab(id)

/**
 * Where a playlist made on `screen` shows to begin with: the left bar of the tab it was made
 * on (a console's, Arcade's or Steam's), or Home when made from Home, Apps or Settings.
 */
export function newPlaylistPlace(screen: string): PlaylistPlace {
  return isPlaylistTab(screen) ? screen : 'home'
}

/**
 * A game's own tab, for its tab's playlists (it can be on others too: an arcade board's, a combined
 * one: tabs.ofGame): by its id's prefix (snes:…,
 * steam:…). Non-Steam games are on Steam's; Neo Geo sets, kept as arcade:neogeo/…, on Neo
 * Geo's; TurboGrafx-CD games (tgcd:…) on the TurboGrafx-16's, PC Engine CDs on the PC Engine's, the msx folder's on the MSX1's, the daphne folder's on LaserDisc Arcade, WonderSwan games on the Color's. Null for anything that isn't a game on a tab (an app, a streaming service).
 */
export function gameTab(id: string): LayoutTab | null {
  const prefix = id.slice(0, id.indexOf(':'))
  const tab = prefix === 'shortcut' ? 'steam' : prefix === 'arcade' && id.startsWith('arcade:neogeo/') ? 'neogeo' : prefix === 'tgcd' ? 'tg16' : prefix === 'wonderswan' ? 'wonderswancolor' : prefix === 'pcenginecd' ? 'pcengine' : prefix === 'msx' ? 'msx1' : prefix === 'daphne' ? 'laserdisc' : prefix
  return (PLAYLIST_TABS as string[]).includes(tab) ? (tab as LayoutTab) : null
}

/** Whether a playlist showing on `places` can take a game on `tabs`: one on Home takes any game, one on a tab only the games that tab has. */
export function playlistTakes(places: PlaylistPlace[], tabs: AnyTab[]): boolean {
  return places.includes('home') || tabs.some((tab) => places.includes(tab))
}

/** e.g. "Home, Switch", in the bar's order. */
export function playlistPlacesLabel(places: PlaylistPlace[]): string {
  if (!places.length) return 'Not shown'
  const listed = TAB_LIST.filter(({ id }) => (places as string[]).includes(id)).map(({ label }) => label)
  return [...listed, ...places.filter(isCustomTab).map(tabLabel)].join(', ')
}

/** Tabs with a left bar (their lists: All games, Recents, Favorites, playlists...): every tab with games, Media and Music. */
export function hasSideBar(tab: string): tab is AnyTab {
  return tab === 'music' || isPlaylistTab(tab)
}
