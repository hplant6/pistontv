import type { HideableTab, LayoutTab, PlaylistPlace, TabArrangement } from './types'

// The top bar's tabs, their labels and default order, and how many the bar holds. Past
// Home and nine more, the rest go in the More screen, opened by the bar's More tab (last,
// once anything's in it), which holds any number. Settings → Tabs can move any tab (but
// Home, always first) between the bar and More, reorder them, or switch them off. (More is
// `more` in code and config; for a while it was a second row under the bar, which now shows
// the music.)

export const TAB_LIST: { id: 'home' | HideableTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'steam', label: 'Steam' },
  { id: 'apps', label: 'Apps' },
  // Video (its id stays media: saved tab layouts and playlists use it).
  { id: 'media', label: 'Video' },
  { id: 'music', label: 'Music' },
  { id: 'switch2', label: 'Switch 2' },
  { id: 'switch', label: 'Switch' },
  { id: 'ps3', label: 'PS3' },
  { id: 'ps4', label: 'PS4' },
  { id: 'xbox', label: 'Xbox' },
  { id: 'xbox360', label: 'Xbox 360' },
  { id: 'ps2', label: 'PS2' },
  { id: 'psx', label: 'PSX' },
  { id: 'psp', label: 'PSP' },
  { id: 'psvita', label: 'PS Vita' },
  { id: 'gamecube', label: 'GameCube' },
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
  { id: 'tg16', label: 'TurboGrafx-16' },
  { id: 'pcengine', label: 'PC Engine' },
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
  { id: 'gameandwatch', label: 'Game & Watch' },
  { id: 'pokemini', label: 'Pokémon Mini' },
  { id: 'megaduck', label: 'Mega Duck' },
  { id: 'supervision', label: 'Watara Supervision' },
  { id: 'arduboy', label: 'Arduboy' },
  { id: 'gamecom', label: 'Game.com' },
  { id: 'msx1', label: 'MSX' },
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
  { id: 'gx4000', label: 'GX4000' },
  { id: 'cdimono1', label: 'CD-i' },
  { id: 'ngage', label: 'N-Gage' },
  { id: 'pico8', label: 'PICO-8' },
  { id: 'wasm4', label: 'WASM-4' },
  { id: 'atari7800', label: 'Atari 7800' },
  { id: 'jaguar', label: 'Jaguar' },
  { id: 'gb', label: 'Game Boy' },
  { id: 'gbc', label: 'Game Boy Color' },
  { id: 'gba', label: 'Game Boy Advance' },
  { id: 'nds', label: 'DS' },
  { id: 'n3ds', label: '3DS' },
  { id: 'gamegear', label: 'Game Gear' },
  { id: 'lynx', label: 'Lynx' },
  { id: 'ngpc', label: 'Neo Geo Pocket Color' },
  { id: 'ngp', label: 'Neo Geo Pocket' },
  { id: 'wonderswancolor', label: 'WonderSwan Color' },
  { id: 'neogeo', label: 'Neo Geo' },
  { id: 'neogeocd', label: 'Neo Geo CD' },
  { id: 'arcade', label: 'Arcade' }
]

/** Names the bar holds, Home and More included. */
export const BAR_TABS = 11
/** Tabs Settings can put in the bar: all but Home and More. */
export const BAR_ROOM = BAR_TABS - 2
/** The bar's tab for the More screen. */
export const MORE_LABEL = 'More'

/**
 * Where the tabs that show go: those with something in them and not switched off. With a
 * saved arrangement, in its order (a tab it doesn't mention yet joins the bar if there's
 * room, else More); without one, in bar order, filling the bar first. The bar never takes
 * more than it holds; what doesn't fit moves to the front of More, which holds any number.
 */
export function arrangeTabs(available: Iterable<HideableTab>, hidden: Iterable<HideableTab>, saved?: TabArrangement): TabArrangement {
  const has = new Set(available)
  const off = new Set(hidden)
  const shows = (tab: HideableTab): boolean => has.has(tab) && !off.has(tab)
  const bar = (saved?.bar ?? []).filter(shows)
  const more = (saved?.more ?? []).filter(shows)
  const room = BAR_ROOM
  for (const { id } of TAB_LIST) {
    if (id === 'home' || !shows(id) || bar.includes(id) || more.includes(id)) continue
    // Without a saved arrangement, More only starts once the bar is full.
    if (bar.length < room && (saved || more.length === 0)) bar.push(id)
    else more.push(id)
  }
  more.unshift(...bar.splice(room))
  return { bar, more }
}

/** The tabs a game playlist can show on besides Home: every tab with games or films (not Apps or Music). */
export const PLAYLIST_TABS = TAB_LIST.flatMap(({ id }) => (id === 'home' || id === 'apps' || id === 'music' ? [] : [id as LayoutTab]))

/**
 * Where a playlist made on `screen` shows to begin with: the left bar of the tab it was made
 * on (a console's, Arcade's or Steam's), or Home when made from Home, Apps or Settings.
 */
export function newPlaylistPlace(screen: string): PlaylistPlace {
  return (PLAYLIST_TABS as string[]).includes(screen) ? (screen as LayoutTab) : 'home'
}

/**
 * The tab a game is listed on, for its own tab's playlists: by its id's prefix (snes:…,
 * steam:…). Non-Steam games are on Steam's; Neo Geo sets, kept as arcade:neogeo/…, on Neo
 * Geo's; TurboGrafx-CD games (tgcd:…) on the TurboGrafx-16's, PC Engine CDs on the PC Engine's, the msx folder's on the MSX1's, the daphne folder's on LaserDisc Arcade, WonderSwan games on the Color's. Null for anything that isn't a game on a tab (an app, a streaming service).
 */
export function gameTab(id: string): LayoutTab | null {
  const prefix = id.slice(0, id.indexOf(':'))
  const tab = prefix === 'shortcut' ? 'steam' : prefix === 'arcade' && id.startsWith('arcade:neogeo/') ? 'neogeo' : prefix === 'tgcd' ? 'tg16' : prefix === 'wonderswan' ? 'wonderswancolor' : prefix === 'pcenginecd' ? 'pcengine' : prefix === 'msx' ? 'msx1' : prefix === 'daphne' ? 'laserdisc' : prefix
  return (PLAYLIST_TABS as string[]).includes(tab) ? (tab as LayoutTab) : null
}

/** Whether a playlist showing on `places` can take a game on `tab`: one on Home takes any game, one on a tab only its own. */
export function playlistTakes(places: PlaylistPlace[], tab: LayoutTab | null): boolean {
  return places.includes('home') || (tab !== null && places.includes(tab))
}

/** e.g. "Home, Switch", in the bar's order. */
export function playlistPlacesLabel(places: PlaylistPlace[]): string {
  if (!places.length) return 'Not shown'
  return TAB_LIST.filter(({ id }) => (places as string[]).includes(id))
    .map(({ label }) => label)
    .join(', ')
}

/** Tabs with a left bar (their lists: All games, Recents, Favorites, playlists...): every tab with games, Media and Music. */
export function hasSideBar(tab: string): tab is LayoutTab {
  return tab === 'music' || (PLAYLIST_TABS as string[]).includes(tab)
}
