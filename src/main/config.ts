import type { TvConfig } from './tv/link'
import type { BackdropQuality, PanelEffects, PerformanceTier } from '../shared/performance'
import { app } from 'electron'
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ArcadeRow } from '../shared/arcade'
import type { Combos, Controls, KeyBinds } from '../shared/controls'
import type { BackdropStyle, MediaKind, BackdropTime, ClockCorners, ConsoleBackdropQuality, HideableTab, MusicBar, ThemeId, ThemeOptions, MusicVolume, VisualizerLook, CoverMotion, VisualizerPower, Playlist, TabArrangement, RecentsTab, ScreensaverClockSpot, ScreensaverSources, ScreensaverStyle, SteamLayout } from '../shared/types'

/** A media server signed in to (media/servers.ts). */
export interface MediaAccount {
  /** Short and address-safe: steamtv-media://<key>/… reaches it. */
  key: string
  kind: MediaKind
  url: string
  serverId: string
  serverName?: string
  userId: string
  userName: string
  token: string
}

export interface Config {
  /** Fetch installed Steam games' trailers from Steam's store for the list view (default on; about 6 MB a game). */
  steamTrailers?: boolean
  /** The Steam tab's Customize: free-to-play games in Not installed and New (default on), and the Not installed list (default on). */
  steamFree?: boolean
  steamNotInstalled?: boolean
  /** Each game tab's sections (its Customize window): their order, style, and which are hidden. */
  tabSections?: Record<string, import('../shared/tabSections').TabSection[]>
  /** The translator's people, wording and voice (an extra). */
  translator?: Partial<import('../shared/types').TranslatorSettings>
  /** The Claude app's model (a Claude Code alias or model id; default sonnet, quick to answer aloud). */
  claudeModel?: string
  /** Which assistant the AI features use (the assistant app's settings); unset, the one installed. */
  assistant?: import('../shared/types').AssistantKind
  /** The Codex app's model (default gpt-5.5, thinking little: it's answering aloud). */
  codexModel?: string
  /** The Claude app speaks its replies (default on); off, they're only written. */
  claudeSpeak?: boolean
  /** The Claude app may look through the library and what's been played, for voice search and to suggest things: asked on the TV the first time (until then, unset). */
  claudeLibrary?: boolean
  /** The Claude app's settings (shared/claudeVoices.ts): Kokoro's speaker or a voice of your own, the robot head (default on), and what stands in for it when it's off. */
  claudeVoice?: number | string
  claudeHead?: boolean
  /** Which robot. */
  claudeRobot?: string
  claudeVisual?: string
  /** Sleep when the controller is switched off (while pistonTV is on screen). */
  sleepOnControllerOff?: boolean
  /** Count down before that sleep (default on). */
  sleepWarning?: boolean
  /** Buttons moved from their defaults in Settings → Controller (action → button index). */
  controls?: Partial<Controls>
  /** The two-button presses (Settings → Controller), each a pair of buttons. */
  combos?: Partial<Combos>
  /** Keyboard keys for the same (Settings → Controller's second column); '' = none. */
  keys?: Partial<KeyBinds>
  /** Home's Favorite Apps, by app id, in the order added (unset: the built-in eight). */
  favoriteApps?: string[]
  /**
   * Google Photos add-on: your Google Cloud OAuth client ("Desktop app") and, once
   * signed in, the refresh token. Never committed; it lives only in config.json.
   */
  googlePhotos?: { clientId: string; clientSecret: string; refreshToken?: string; scopes?: string }
  /**
   * Google Drive folder the screensaver mirrors: by id once chosen in Settings, else
   * looked up by folderName (default "pistonTV Screensaver").
   */
  googleDrive?: { folderId?: string; folderName?: string }
  /** What each corner of the top bar shows (default: temperature and date; time and battery). */
  clockCorners?: ClockCorners
  /** The app's look (default pistontv; 'mono' and 'graphite' were Slate's first names). */
  theme?: ThemeId | 'mono' | 'graphite'
  /** Each theme's own options (Settings → Theme): Slate's, so far. */
  themeOptions?: { slate?: Partial<ThemeOptions> }
  /** Minutes of no input before the screensaver; 0 turns it off. */
  screensaverDelay?: number
  screensaverStyle?: ScreensaverStyle
  /** Where the big clock sits (default moving, against burn-in). */
  screensaverClock?: ScreensaverClockSpot
  /** Your photos' date and album over them in the slideshow (default on). */
  screensaverDetails?: boolean
  /** Slideshow sources; any left out default to on. */
  screensaverSources?: Partial<ScreensaverSources>
  /** Folder of your own screensaver photos (default ~/Pictures/Screensaver). */
  screensaverFolder?: string
  /** Steam collections switched on back when Settings chose them: they start shown in the Steam tab's Customize, the rest hidden. No longer set. */
  steamCollections?: string[]
  /** Steam's Favorites collection has been copied into pistonTV's favourites (once). */
  steamFavoritesAdopted?: boolean
  /** How the Steam tab lays out collections (default rows). Set from Settings. */
  steamLayout?: SteamLayout
  /** How the Switch tab lays out its games (default rows). Set from Settings. */
  switchLayout?: SteamLayout
  /** Folder holding a subfolder per system (switch/, ...). Defaults to EmuDeck's (see emudeck.ts). */
  romRoot?: string
  /** Name overrides for Switch games, by folder (or file) name. */
  switchTitles?: Record<string, string>
  /** How the PS3 tab lays out its games (default rows). Set from Settings. */
  ps3Layout?: SteamLayout
  /** Name overrides for PS3 games, by title id (e.g. "BCUS98296"). */
  ps3Titles?: Record<string, string>
  /** RPCS3 AppImage (default ~/Applications/rpcs3.AppImage). */
  rpcs3?: string
  /** RPCS3's config folder, where vfs.yml says where games live (default ~/.config/rpcs3). */
  rpcs3Config?: string
  /** How the Xbox 360 tab lays out its games (default rows). Set from Settings. */
  xbox360Layout?: SteamLayout
  /** Name overrides for Xbox 360 games, by disc image file name. */
  xbox360Titles?: Record<string, string>
  /** Xenia Canary's Windows exe (default romRoot/xbox360/xenia_canary.exe). */
  xenia?: string
  /** Proton prefix for Xenia (default: EmuDeck's Xenia prefix, or pistonTV's own). */
  xeniaPrefix?: string
  /** Model 2 Emulator's Windows exe (default romRoot/model2/emulator_multicpu.exe). */
  model2?: string
  /** Proton prefix for Model 2 Emulator (default ~/.local/share/steamtv/proton/model2). */
  model2Prefix?: string
  /** Command that runs Supermodel, for Model 3 sets (default its Flatpak). */
  supermodel?: string[]
  /** Vita3K, for the PS Vita tab (default ~/Applications/Vita3K/Vita3K, as EmuDeck installs it). */
  vita3k?: string
  /** Vita3K's ux0 folder (default: from Vita3K's config.yml pref-path, else ~/.local/share/Vita3K/Vita3K/ux0). */
  vitaUx0?: string
  /** How the PS Vita tab lays out its games (default rows). Set from Settings. */
  psvitaLayout?: SteamLayout
  /** Name overrides for Vita games, by title id (e.g. PCSE00120). */
  vitaTitles?: Record<string, string>
  /** ShadPS4's AppImage, for the PS4 tab (default ~/Applications/Shadps4-qt.AppImage, as EmuDeck installs it). */
  shadps4?: string
  /** How the PS4 tab lays out its games (default rows). Set from Settings. */
  ps4Layout?: SteamLayout
  /** Name overrides for PS4 games, by title id (e.g. CUSA00900). */
  ps4Titles?: Record<string, string>
  /** Proton used to run Xenia (default Steam's "Proton - Experimental"). */
  proton?: string
  /** How the Xbox tab lays out its games (default rows). Set from Settings. */
  xboxLayout?: SteamLayout
  /** Name overrides for Xbox games, by folder name (relative to roms/xbox). */
  xboxTitles?: Record<string, string>
  /** Command that runs xemu (default ["flatpak", "run", "app.xemu.xemu"]). */
  xemu?: string[]
  /** How the PS2 tab lays out its games (default rows). Set from Settings. */
  ps2Layout?: SteamLayout
  /** Name overrides for PS2 games, by file name (relative to roms/ps2). */
  ps2Titles?: Record<string, string>
  /** PCSX2's AppImage (default EmuDeck's, ~/Applications/pcsx2-Qt.AppImage). */
  pcsx2?: string
  /** Cemu for the Wii U tab (default: EmuDeck's ~/Applications/Cemu.AppImage). */
  cemu?: string
  /** DuckStation for the PSX tab (default: EmuDeck's ~/Applications/DuckStation.AppImage). */
  duckstation?: string
  /** PPSSPP for the PSP tab, as a command (default: its Flatpak). */
  ppsspp?: string[]
  /** How the Wii tab lays out its games (default rows). Set from Settings. */
  wiiLayout?: SteamLayout
  /** Name overrides for Wii games, by file name (relative to roms/wii). */
  wiiTitles?: Record<string, string>
  /** How the GameCube tab lays out its games (default rows). Set from Settings. */
  gamecubeLayout?: SteamLayout
  /** Name overrides for GameCube games, by file name (relative to roms/gc). */
  gamecubeTitles?: Record<string, string>
  /** Command that runs Dolphin (default ["flatpak", "run", "org.DolphinEmu.dolphin-emu"]). */
  dolphin?: string[]
  /** How the Dreamcast tab lays out its games (default rows). Set from Settings. */
  dreamcastLayout?: SteamLayout
  /** How the N64 tab lays out its games (default rows). Set from Settings. */
  n64Layout?: SteamLayout
  /** How the Saturn tab lays out its games (default rows). Set from Settings. */
  saturnLayout?: SteamLayout
  /** How the NES tab lays out its games (default rows). Set from Settings. */
  nesLayout?: SteamLayout
  /** How the Famicom and Famicom Disk System tabs lay out their games (default rows). Set from Settings. */
  famicomLayout?: SteamLayout
  fdsLayout?: SteamLayout
  /** The regional consoles' tabs (regionalTab.ts). */
  megadriveLayout?: SteamLayout
  megadrivejpLayout?: SteamLayout
  pcengineLayout?: SteamLayout
  saturnjpLayout?: SteamLayout
  sfcLayout?: SteamLayout
  'sg-1000Layout'?: SteamLayout
  msx1Layout?: SteamLayout
  msx2Layout?: SteamLayout
  msxturborLayout?: SteamLayout
  x68000Layout?: SteamLayout
  fmtownsLayout?: SteamLayout
  pc88Layout?: SteamLayout
  pc98Layout?: SteamLayout
  apple2Layout?: SteamLayout
  zxspectrumLayout?: SteamLayout
  apple2gsLayout?: SteamLayout
  macintoshLayout?: SteamLayout
  ataristLayout?: SteamLayout
  arduboyLayout?: SteamLayout
  gamecomLayout?: SteamLayout
  vic20Layout?: SteamLayout
  atari5200Layout?: SteamLayout
  pv1000Layout?: SteamLayout
  supergrafxLayout?: SteamLayout
  supracanLayout?: SteamLayout
  channelfLayout?: SteamLayout
  arcadiaLayout?: SteamLayout
  laseractiveLayout?: SteamLayout
  scvLayout?: SteamLayout
  tic80Layout?: SteamLayout
  cdtvLayout?: SteamLayout
  archimedesLayout?: SteamLayout
  atarijaguarcdLayout?: SteamLayout
  gamateLayout?: SteamLayout
  gmasterLayout?: SteamLayout
  laserdiscLayout?: SteamLayout
  vpinballLayout?: SteamLayout
  'type-xLayout'?: SteamLayout
  petLayout?: SteamLayout
  'trs-80Layout'?: SteamLayout
  bbcmicroLayout?: SteamLayout
  astrocdeLayout?: SteamLayout
  atomLayout?: SteamLayout
  palmLayout?: SteamLayout
  amstradcpcLayout?: SteamLayout
  flashLayout?: SteamLayout
  symbianLayout?: SteamLayout
  crvisionLayout?: SteamLayout
  vsmileLayout?: SteamLayout
  ti99Layout?: SteamLayout
  vmuLayout?: SteamLayout
  atarixeLayout?: SteamLayout
  zx81Layout?: SteamLayout
  motoLayout?: SteamLayout
  dragon32Layout?: SteamLayout
  pocketstationLayout?: SteamLayout
  adamLayout?: SteamLayout
  plus4Layout?: SteamLayout
  oricLayout?: SteamLayout
  x1Layout?: SteamLayout
  atari800Layout?: SteamLayout
  /** How the SNES tab lays out its games (default rows). Set from Settings. */
  snesLayout?: SteamLayout
  /** How the Genesis tab lays out its games (default rows). Set from Settings. */
  genesisLayout?: SteamLayout
  /** How the 32X tab lays out its games (default rows). Set from Settings. */
  sega32xLayout?: SteamLayout
  /** How the Game Boy tab lays out its games (default rows). Set from Settings. */
  gbLayout?: SteamLayout
  /** How the Game Boy Color tab lays out its games (default rows). Set from Settings. */
  gbcLayout?: SteamLayout
  /** How the Game Boy Advance tab lays out its games (default rows). Set from Settings. */
  gbaLayout?: SteamLayout
  /** How the Atari Lynx tab lays out its games (default rows). Set from Settings. */
  lynxLayout?: SteamLayout
  /** How the Nintendo DS tab lays out its games (default rows). Set from Settings. */
  ndsLayout?: SteamLayout
  /** How the Atari 7800 tab lays out its games (default rows). Set from Settings. */
  atari7800Layout?: SteamLayout
  /** How the PICO-8 tab lays out its games (default rows). Set from Settings. */
  pico8Layout?: SteamLayout
  /** How the WASM-4 tab lays out its games (default rows). Set from Settings. */
  wasm4Layout?: SteamLayout
  /** How the N-Gage tab lays out its games (default rows). Set from Settings. */
  ngageLayout?: SteamLayout
  /** How the CD-i tab lays out its games (default rows). Set from Settings. */
  cdimono1Layout?: SteamLayout
  /** How the ColecoVision tab lays out its games (default rows). Set from Settings. */
  colecovisionLayout?: SteamLayout
  /** How the Intellivision tab lays out its games (default rows). Set from Settings. */
  intellivisionLayout?: SteamLayout
  /** How the Odyssey 2 tab lays out its games (default rows). Set from Settings. */
  odyssey2Layout?: SteamLayout
  /** How the Game & Watch tab lays out its games (default rows). Set from Settings. */
  gameandwatchLayout?: SteamLayout
  /** How the Pokémon Mini tab lays out its games (default rows). Set from Settings. */
  pokeminiLayout?: SteamLayout
  /** How the Mega Duck tab lays out its games (default rows). Set from Settings. */
  megaduckLayout?: SteamLayout
  /** How the Watara Supervision tab lays out its games (default rows). Set from Settings. */
  supervisionLayout?: SteamLayout
  /** How the Atari 2600 tab lays out its games (default rows). Set from Settings. */
  atari2600Layout?: SteamLayout
  /** How the Virtual Boy tab lays out its games (default rows). Set from Settings. */
  virtualboyLayout?: SteamLayout
  /** How the Neo Geo Pocket Color tab lays out its games (default rows). Set from Settings. */
  ngpcLayout?: SteamLayout
  ngpLayout?: SteamLayout
  wonderswancolorLayout?: SteamLayout
  gx4000Layout?: SteamLayout
  switch2Layout?: SteamLayout
  /** How the Nintendo 3DS tab lays out its games (default rows). Set from Settings. */
  n3dsLayout?: SteamLayout
  /** How the Game Gear tab lays out its games (default rows). Set from Settings. */
  gamegearLayout?: SteamLayout
  /** How the Sega CD tab lays out its games (default rows). Set from Settings. */
  segacdLayout?: SteamLayout
  /** How the Neo Geo CD tab lays out its games (default rows). Set from Settings. */
  neogeocdLayout?: SteamLayout
  /** How the PC-FX tab lays out its games (default rows). Set from Settings. */
  pcfxLayout?: SteamLayout
  /** How the 3DO tab lays out its games (default rows). Set from Settings. */
  '3doLayout'?: SteamLayout
  /** How the Amiga CD32 tab lays out its games (default rows). Set from Settings. */
  amigacd32Layout?: SteamLayout
  /** How the Vectrex tab lays out its games (default rows). Set from Settings. */
  vectrexLayout?: SteamLayout
  /** How the Amiga tab lays out its games (default rows). Set from Settings. */
  amigaLayout?: SteamLayout
  /** How the Commodore 64 tab lays out its games (default rows). Set from Settings. */
  c64Layout?: SteamLayout
  /** How the DOS tab lays out its games (default rows). Set from Settings. */
  dosLayout?: SteamLayout
  /** How the TurboGrafx-16 tab lays out its games (default rows). Set from Settings. */
  tg16Layout?: SteamLayout
  /** How the Master System tab lays out its games (default rows). Set from Settings. */
  mastersystemLayout?: SteamLayout
  /** How the Atari Jaguar tab lays out its games (default rows). Set from Settings. */
  jaguarLayout?: SteamLayout
  /** How the Neo Geo tab lays out its games (default rows). Set from Settings. */
  neogeoLayout?: SteamLayout
  /** How the Wii U tab lays out its games (default rows). Set from Settings. */
  wiiuLayout?: SteamLayout
  /** How the PSX and PSP tabs lay out their games (default rows). Set from Settings. */
  psxLayout?: SteamLayout
  pspLayout?: SteamLayout
  /** How the Arcade tab lays out its games (default rows). Set from Settings. */
  arcadeLayout?: SteamLayout
  /** Arcade game names by ROM set (e.g. "ngfrog": "Frog Feast"), for sets MAME's list doesn't know. */
  arcadeTitles?: Record<string, string>
  /** Arcade systems switched off back when Settings chose them: they start hidden in the Arcade tab's Customize. No longer set. */
  arcadeRowsHidden?: ArcadeRow[]
  /** RetroArch cores for the Arcade tab, by family (default the Flatpak's cores/<name>_libretro.so). */
  arcadeCores?: Partial<Record<'flycast' | 'fbneo' | 'mame', string>>
  /** RetroArch core chosen for one arcade game (game id → core name, e.g. "mame2003_plus"). */
  arcadeGameCores?: Record<string, string>
  /** Console games renamed from Select's game options (card id → name). */
  gameTitles?: Record<string, string>
  /** Console games moved to another RetroArch core from Select's game options (card id → core, e.g. "swanstation"). */
  gameEmulators?: Record<string, string>
  /** Music playlists made in Settings; unset until one is changed (then the built-in one is a saved one). */
  playlists?: Playlist[]
  /** Built-in playlists already offered (their ids): one deleted since stays deleted, a new one is added. */
  builtinPlaylists?: string[]
  /** Recents layout per screen, where chosen; see recentsLayout(). */
  recentsLayouts?: Partial<Record<RecentsTab, SteamLayout>>
  /** Home's Favorite Apps: a sideways row (default) or the grid. */
  favoritesLayout?: SteamLayout
  /** Name overrides for Dreamcast games, by file name (relative to roms/dreamcast). */
  dreamcastTitles?: Record<string, string>
  /** Name overrides for N64 games, by file name (relative to roms/n64). */
  n64Titles?: Record<string, string>
  /** Name overrides for Saturn games, by file name (relative to roms/saturn). */
  saturnTitles?: Record<string, string>
  /** Name overrides for NES games, by file name (relative to roms/nes). */
  nesTitles?: Record<string, string>
  /** Name overrides for Famicom and Disk System games, by file name (relative to roms/famicom and roms/fds). */
  famicomTitles?: Record<string, string>
  fdsTitles?: Record<string, string>
  /** Name overrides for SNES games, by file name (relative to roms/snes). */
  snesTitles?: Record<string, string>
  /** Name overrides for Genesis games, by file name (relative to roms/genesis). */
  genesisTitles?: Record<string, string>
  /** Name overrides for 32X games, by file name (relative to roms/sega32x). */
  sega32xTitles?: Record<string, string>
  /** Name overrides for Game Boy games, by file name (relative to roms/gb). */
  gbTitles?: Record<string, string>
  /** Name overrides for Game Boy Color games, by file name (relative to roms/gbc). */
  gbcTitles?: Record<string, string>
  /** Name overrides for Game Boy Advance games, by file name (relative to roms/gba). */
  gbaTitles?: Record<string, string>
  /** Name overrides for Atari Lynx games, by file name (relative to roms/atarilynx). */
  lynxTitles?: Record<string, string>
  /** Name overrides for Nintendo DS games, by file name (relative to roms/nds). */
  ndsTitles?: Record<string, string>
  /** Name overrides for Atari 7800 games, by file name (relative to roms/atari7800). */
  atari7800Titles?: Record<string, string>
  /** Name overrides for PICO-8 games, by file name (relative to roms/pico8). */
  pico8Titles?: Record<string, string>
  /** Name overrides for WASM-4 games, by file name (relative to roms/wasm4). */
  wasm4Titles?: Record<string, string>
  /** Name overrides for N-Gage games, by file name (relative to roms/ngage). */
  ngageTitles?: Record<string, string>
  /** Name overrides for CD-i games, by file name (relative to roms/cdimono1). */
  cdimono1Titles?: Record<string, string>
  /** Name overrides for ColecoVision games, by file name (relative to roms/colecovision). */
  colecovisionTitles?: Record<string, string>
  /** Name overrides for Intellivision games, by file name (relative to roms/intellivision). */
  intellivisionTitles?: Record<string, string>
  /** Name overrides for Odyssey 2 games, by file name (relative to roms/odyssey2). */
  odyssey2Titles?: Record<string, string>
  /** Name overrides for Game & Watch games, by file name (relative to roms/gameandwatch). */
  gameandwatchTitles?: Record<string, string>
  /** Name overrides for Pokémon Mini games, by file name (relative to roms/pokemini). */
  pokeminiTitles?: Record<string, string>
  /** Name overrides for Mega Duck games, by file name (relative to roms/megaduck). */
  megaduckTitles?: Record<string, string>
  /** Name overrides for Watara Supervision games, by file name (relative to roms/supervision). */
  supervisionTitles?: Record<string, string>
  /** Name overrides for Atari 2600 games, by file name (relative to roms/atari2600). */
  atari2600Titles?: Record<string, string>
  /** Name overrides for Virtual Boy games, by file name (relative to roms/virtualboy). */
  virtualboyTitles?: Record<string, string>
  /** Name overrides for Neo Geo Pocket Color games, by file name (relative to roms/ngpc). */
  ngpcTitles?: Record<string, string>
  /** Name overrides for Neo Geo Pocket games, by file name (relative to roms/ngp). */
  ngpTitles?: Record<string, string>
  /** Name overrides for WonderSwan Color games, by file name (relative to roms/wonderswancolor). */
  wonderswancolorTitles?: Record<string, string>
  /** Name overrides for WonderSwan games, by file name (relative to roms/wonderswan). */
  wonderswanTitles?: Record<string, string>
  /** Name overrides for Amstrad GX4000 games, by file name (relative to roms/gx4000). */
  gx4000Titles?: Record<string, string>
  /** Name overrides for Switch 2 games, by file name (relative to roms/switch2). */
  switch2Titles?: Record<string, string>
  /** Name overrides for Nintendo 3DS games, by file name (relative to roms/n3ds). */
  n3dsTitles?: Record<string, string>
  /** Name overrides for Game Gear games, by file name (relative to roms/gamegear). */
  gamegearTitles?: Record<string, string>
  /** Name overrides for Sega CD games, by file name (relative to roms/segacd). */
  segacdTitles?: Record<string, string>
  /** Name overrides for Neo Geo CD games, by file name (relative to roms/neogeocd). */
  neogeocdTitles?: Record<string, string>
  /** Name overrides for PC-FX games, by file name (relative to roms/pcfx). */
  pcfxTitles?: Record<string, string>
  /** Name overrides for 3DO games, by file name (relative to roms/3do). */
  '3doTitles'?: Record<string, string>
  /** Name overrides for Amiga CD32 games, by file name (relative to roms/amigacd32). */
  amigacd32Titles?: Record<string, string>
  /** Name overrides for Vectrex games, by file name (relative to roms/vectrex). */
  vectrexTitles?: Record<string, string>
  /** Name overrides for Amiga games, by file name (relative to roms/amiga). */
  amigaTitles?: Record<string, string>
  /** Name overrides for Commodore 64 games, by file name (relative to roms/c64). */
  c64Titles?: Record<string, string>
  /** Name overrides for DOS games, by file name (relative to roms/dos). */
  dosTitles?: Record<string, string>
  /** Name overrides for TurboGrafx-16 HuCards, by file name (relative to roms/tg16). */
  tg16Titles?: Record<string, string>
  /** Name overrides for TurboGrafx-CD games, by file name (relative to roms/tg-cd). */
  tgcdTitles?: Record<string, string>
  /** Name overrides for Master System games, by file name (relative to roms/mastersystem). */
  mastersystemTitles?: Record<string, string>
  /** Name overrides for Atari Jaguar games, by file name (relative to roms/atarijaguar). */
  jaguarTitles?: Record<string, string>
  /** Name overrides for Wii U games, by title folder name (in roms/wiiu). */
  wiiuTitles?: Record<string, string>
  /** Name overrides for PSX and PSP games, by file name (relative to roms/psx, roms/psp). */
  psxTitles?: Record<string, string>
  pspTitles?: Record<string, string>
  /** Command that runs RetroArch (default ["flatpak", "run", "org.libretro.RetroArch"]). */
  retroarch?: string[]
  /** Flycast core for RetroArch (default the Flatpak's cores/flycast_libretro.so). */
  flycastCore?: string
  /** RetroArch's Mupen64Plus-Next core for the N64 tab (default: the Flatpak's cores folder). */
  mupen64Core?: string
  /** RetroArch's Kronos core for the Saturn tab (default: the Flatpak's cores folder). */
  kronosCore?: string
  /** RetroArch's Mesen core for the NES tab (default: the Flatpak's cores folder). */
  mesenCore?: string
  /** RetroArch's Snes9x core for the SNES tab (default: the Flatpak's cores folder). */
  snes9xCore?: string
  /** RetroArch's Genesis Plus GX core for the Genesis tab (default: the Flatpak's cores folder). */
  genesisPlusGxCore?: string
  /** NeoCD's libretro core (the Neo Geo CD tab). */
  neocdCore?: string
  /** Beetle PC-FX's libretro core (the PC-FX tab). */
  pcfxCore?: string
  /** Opera's libretro core (the 3DO tab). */
  operaCore?: string
  /** PUAE's libretro core (the Amiga and Amiga CD32 tabs). */
  puaeCore?: string
  /** vecx's libretro core (the Vectrex tab). */
  vecxCore?: string
  /** VICE's libretro core (the Commodore 64 tab). */
  viceCore?: string
  /** DOSBox Pure's libretro core (the DOS tab). */
  dosboxCore?: string
  /** RetroArch's PicoDrive core for the 32X tab (default: the Flatpak's cores folder). */
  picodriveCore?: string
  /** RetroArch core for the Game Boy and Game Boy Color tabs (default Gambatte, else SameBoy or mGBA, from the Flatpak's cores folder). */
  gameboyCore?: string
  /** RetroArch's mGBA core for the Game Boy Advance tab (default: the Flatpak's cores folder). */
  mgbaCore?: string
  /** RetroArch core for the Atari Lynx tab (default Handy, else Beetle Lynx, from the Flatpak's cores folder). */
  lynxCore?: string
  /** Command that runs melonDS, for the Nintendo DS tab (default its Flatpak). */
  melonds?: string[]
  /** Command that runs ares, for the LaserActive tab (default its Flatpak). */
  ares?: string[]
  /** RetroArch's ProSystem core for the Atari 7800 tab (default: the Flatpak's cores folder). */
  prosystemCore?: string
  /** RetroArch's Retro8 core for the PICO-8 tab (default: the Flatpak's cores folder). */
  retro8Core?: string
  /** PICO-8 itself, used rather than Retro8 (default: found where ES-DE looks, ~/Applications/pico-8/pico8 first). */
  pico8?: string
  /** RetroArch's own WASM-4 core for the WASM-4 tab (default: the Flatpak's cores folder). */
  wasm4Core?: string
  /** EKA2L1, for the N-Gage tab (default: its AppImage in ~/Applications). */
  eka2l1?: string
  /** RetroArch's core for the CD-i tab (default: SAME CDi, else CDi 2015, from the Flatpak's cores folder). */
  cdiCore?: string
  /** RetroArch's blueMSX core, for the MSX tabs (default: the Flatpak's cores folder). */
  blueMsxCore?: string
  /** RetroArch's PX68k core, for the X68000 tab (default: the Flatpak's cores folder). */
  px68kCore?: string
  /** RetroArch's Geartowns core, for the FM Towns tab (default: the Flatpak's cores folder). */
  geartownsCore?: string
  /** RetroArch's QUASI88 core, for the PC-88 tab (default: the Flatpak's cores folder). */
  quasi88Core?: string
  /** RetroArch's Neko Project II Kai core, for the PC-98 tab (default: the Flatpak's cores folder). */
  np2kaiCore?: string
  /** RetroArch's AppleWin core, for the Apple II tab (default: the Flatpak's cores folder). */
  appleWinCore?: string
  /** RetroArch's Fuse core, for the ZX Spectrum tab (default: the Flatpak's cores folder). */
  fuseCore?: string
  /** RetroArch's Mini vMac core, for the Macintosh tab (default: the Flatpak's cores folder). */
  miniVmacCore?: string
  /** RetroArch's Hatari core, for the Atari ST tab (default: the Flatpak's cores folder). */
  hatariCore?: string
  /** RetroArch's Arduous and Ardens cores, for the Arduboy tab (default: the Flatpak's cores folder). */
  arduousCore?: string
  ardensCore?: string
  /** VICE's VIC-20 core. */
  xvicCore?: string
  /** VICE's PET core. */
  xpetCore?: string
  /** The BBC Micro's core, B2. */
  b2Core?: string
  /** Palm OS's core, Mu. */
  muCore?: string
  jollyCvCore?: string
  vemulatorCore?: string
  eightyOneCore?: string
  theodoreCore?: string
  xplus4Core?: string
  /** How to start Ruffle, for Flash games (default: its Flatpak). */
  ruffle?: string[]
  /** The phone in EKA2L1 that Symbian games play on, by its code (NHL-8, a 3650, say; default: the last one used there). */
  symbianDevice?: string
  /** RetroArch's a5200 core, for the Atari 5200 tab. */
  a5200Core?: string
  /** RetroArch's FreeChaF core, for the Channel F tab. */
  freeChafCore?: string
  /** RetroArch's TIC-80 core, for the TIC-80 tab. */
  tic80Core?: string
  /** Hypseus Singe, for the LaserDisc Arcade tab. */
  hypseus?: string
  /** Visual Pinball, for the Pinball tab. */
  vpinball?: string
  /** RetroArch's Beetle SuperGrafx core. */
  sgxCore?: string
  /** RetroArch's X1 core, for the Sharp X1 tab (default: the Flatpak's cores folder). */
  x1Core?: string
  /** RetroArch's Atari800 core, for the Atari 800 tab (default: the Flatpak's cores folder). */
  atari800Core?: string
  /** RetroArch's core for the ColecoVision tab (default: Gearcoleco, else blueMSX, from the Flatpak's cores folder). */
  colecoCore?: string
  /** RetroArch's core for the Intellivision tab (default: from the Flatpak's cores folder). */
  intellivisionCore?: string
  /** RetroArch's core for the Odyssey 2 tab (default: from the Flatpak's cores folder). */
  odyssey2Core?: string
  /** RetroArch's core for the Game & Watch tab (default: from the Flatpak's cores folder). */
  gameandwatchCore?: string
  /** RetroArch's core for the Pokémon Mini tab (default: from the Flatpak's cores folder). */
  pokeminiCore?: string
  /** RetroArch's core for the Mega Duck tab (default: from the Flatpak's cores folder). */
  megaduckCore?: string
  /** RetroArch's core for the Watara Supervision tab (default: from the Flatpak's cores folder). */
  supervisionCore?: string
  /** RetroArch's Stella core for the Atari 2600 tab (default: the Flatpak's cores folder). */
  stellaCore?: string
  /** RetroArch's Beetle VB core for the Virtual Boy tab (default: the Flatpak's cores folder). */
  beetleVbCore?: string
  /** RetroArch's Beetle NeoPop core for the Neo Geo Pocket Color tab (default: the Flatpak's cores folder). */
  beetleNgpCore?: string
  /** RetroArch's Beetle Cygne core for the WonderSwan Color tab (default: the Flatpak's cores folder). */
  beetleWswanCore?: string
  /** RetroArch's Caprice32 core for the GX4000 tab (default: the Flatpak's cores folder). */
  cap32Core?: string
  /** The Switch 2 emulator (default: a known one's AppImage in ~/Applications). Opened as Eden is: `-f -g <game>`. */
  switch2?: string
  /** RetroArch core for the TurboGrafx-16 tab (default Beetle PCE, else Beetle PCE Fast, from the Flatpak's cores folder). */
  pceCore?: string
  /** BigPEmu, for the Atari Jaguar tab (default ~/Applications/BigPEmu/bigpemu, as EmuDeck installs it). */
  bigpemu?: string
  /** RetroArch's Virtual Jaguar core, the Jaguar tab's fallback without BigPEmu (default: the Flatpak's cores folder). */
  virtualJaguarCore?: string
  /** Command that runs the 3DS emulator (default Azahar's AppImage, else Lime3DS or Citra, AppImage or Flatpak). */
  azahar?: string[]
  /** Ryujinx launcher (default ~/Applications/publish/Ryujinx.sh). */
  ryujinx?: string
  /** Background music: a file in the music folder (relative), 'shuffle' for all of it at random, or unset for none. Set from Settings. */
  music?: string
  /** Old (before one music volume): read once into musicLevel. */
  musicVolume?: MusicVolume
  /** Music's one volume, 0–100 (shared/musicLevel.ts). */
  musicLevel?: number
  /** Was when the bar's second row (the song playing) showed; no longer set: it peeks as each song starts. */
  musicBar?: MusicBar
  musicVisualizer?: VisualizerLook
  /** How Now playing's cover moves: 'cycle' (All, taking turns) when unset. */
  musicCoverMotion?: CoverMotion
  /** The Music tab's choices from its Customize window: albums in plastic sleeves, hidden albums shown (faded). */
  musicTab?: { sleeves?: boolean; showHidden?: boolean }
  /** Albums kept off the Music tab (their ids): Hide in an album's Start window. */
  musicHiddenAlbums?: string[]
  /** How hard the visualizer works: 'fast' when unset. */
  musicVisualizerPower?: VisualizerPower
  /** Ambience, the layer under the music: as `music`, from the Ambience folder and the built-in rain. */
  ambience?: string
  /** Old (before the ambience slider): read into ambienceLevel until that's set. */
  ambienceVolume?: MusicVolume
  /** Ambience's volume, 0–100, as music's (shared/musicLevel.ts): half music's gain at the same level. */
  ambienceLevel?: number
  backdrop?: BackdropStyle
  /** Home's own backdrop; without one, Home shows `backdrop` like the other screens. */
  homeBackdrop?: BackdropStyle
  /** A tab's own backdrop (its Customize → Backdrop), by tab id; a tab not here shows `backdrop`. */
  tabBackdrops?: Partial<Record<string, BackdropStyle>>
  /** Your own backdrops (~/Pictures/pistonTV Backdrops): the file that loops, or 'shuffle'. Kept when another backdrop is chosen. */
  backdropFile?: string
  /** Your own backdrops the shuffle leaves out. */
  backdropShuffleOff?: string[]
  backdropTime?: BackdropTime
  /** How fast Gradient Drift moves (default gentle). Its old driftPreset and driftDirection, from before it was replaced (2026-12-07), are left in old configs, unread. */
  driftSpeed?: 'slow' | 'gentle' | 'lively'
  /** Star Tunnel's colours (default nebula). */
  tunnelColors?: 'nebula' | 'starlight' | 'ice' | 'ember'
  /** Dot Wave's colour (default grey) and speed (default gentle). */
  dotWaveColor?: 'grey' | 'orange' | 'cyan' | 'violet'
  /** Hex Field's colours (default vaportv, the theme's own). */
  hexFieldColor?: 'vaportv' | 'ocean' | 'violet' | 'emerald' | 'graphite'
  diamondColor?: 'pistontv' | 'white' | 'ice' | 'violet' | 'holo'
  dotWaveSpeed?: 'still' | 'slow' | 'gentle' | 'lively'
  /** The consoles' own tab backdrops: how sharp, and how much work (default high). */
  consoleBackdropQuality?: ConsoleBackdropQuality
  /** Retired: Tabs backdrop → Consoles, which left the tabs showing Home's backdrop. false once
      retireConsoleBackdrops has made that the tabs' own (so it runs once). */
  consoleBackdrops?: boolean
  /** Settings → Performance → Spinning consoles: each console's tab shows it turning slowly in its left bar (and on its More tile); off, just its logo. */
  spinningConsoles?: boolean
  /** How the video player's subtitles look: picked in its Audio & subtitles menu, Style column (media/subtitleStyle.ts). */
  subtitleStyle?: { font?: string; size?: string; background?: 'bar' | 'shadow' | 'outline' }
  /** Settings → Performance → Studio motion: the Studio backdrop's camera follows your scrolling and dust drifts in it. */
  studioMotion?: boolean
  /** Was Customize → Backdrop → Spinning console, per tab (briefly, in ca3ad0a); no longer read. */
  tabSpin?: Record<string, boolean>
  /** Settings → Performance → Backdrop quality (default full). */
  backdropQuality?: BackdropQuality
  /** Settings → Performance → Panel effects (default full). */
  panelEffects?: PanelEffects
  /** The preset pistonTV picked for this machine on its first run (unset until then: picking one fills in Performance's unset controls). */
  performanceDetected?: PerformanceTier
  /** Where background music is read from (default ~/Music). */
  musicFolder?: string
  /** steamgriddb.com API key, for emulated games' art. Set from Settings. */
  steamGridDbKey?: string
  /** The first-launch window asking for a SteamGridDB key has been shown (saved or Not now). */
  steamGridDbAsked?: boolean
  /** Brave Search API key, for the Artwork window's web image search. */
  braveSearchKey?: string
  /** Folders of your own videos for the Video tab, besides ~/Videos (always read). */
  videoFolders?: string[]
  /** Media servers signed in to, for Home's Continue watching (their access tokens, never passwords). */
  mediaServers?: MediaAccount[]
  /** pistonTV's id as a device on them, made the first time it talks to one. */
  mediaDeviceId?: string
  /** The one Emby sign-in from before there could be several: moved into mediaServers when first read. */
  emby?: { url: string; serverName?: string; userId: string; userName: string; token: string }
  embyDeviceId?: string
  /** Steam's data folder. Defaults to ~/.local/share/Steam (or $STEAMTV_STEAM_ROOT). */
  steamRoot?: string
  /** How far back Recents looks, in days (default 30). */
  recentDays?: number
  /** Most cards Recents shows (default 12). */
  recentLimit?: number
  /** Favorite Apps tile id -> name of the Steam shortcut it opens, e.g. { "prime": "Prime Video" }. */
  favorites?: Record<string, string>
  /**
   * App tiles of your own: { id, name, shortcut (the Steam shortcut's name, default
   * the name), tile (a picture's file name in ~/.config/steamtv/tiles) }.
   */
  customApps?: { id: string; name: string; shortcut?: string | string[]; tile?: string }[]
  /** Location is looked up from the IP address unless latitude/longitude are set here. */
  weather?: {
    latitude?: number
    longitude?: number
    /** The chosen place's name, for Settings, and its country (for automatic units). */
    place?: string
    country?: string
    unit?: 'fahrenheit' | 'celsius'
  }
  /** The welcome tour has been shown (it shows once, on the first start). */
  welcomeSeen?: boolean
  /** The intro as pistonTV opens: 'default' (pistonTV's own, the default), 'off', or a file in ~/Videos/pistonTV Intros. */
  introVideo?: string
  /** Settings → TV: the TV that comes on with a controller and goes off with the box. */
  tv?: TvConfig
  /** Tabs switched off in Settings → Tabs. */
  tabsHidden?: HideableTab[]
  /** Where tabs go and in what order, once arranged in Settings → Tabs (before that, bar order fills the bar, then More). */
  tabLayout?: TabArrangement
  /** An update's version whose window was put off with Later: it doesn't open by itself again. */
  updateDismissed?: string
  /** The setup damage (SetupDamage's missing parts, joined) whose repair window was put off with Later. */
  repairDismissed?: string
  /** Testing the updater: a releases JSON (URL or file, shaped as GitHub's API) in place of GitHub's. */
  updateFeed?: string
}

export const configPath = (): string => join(app.getPath('home'), '.config', 'steamtv', 'config.json')

export async function loadConfig(): Promise<Config> {
  try {
    return JSON.parse(await readFile(configPath(), 'utf8'))
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error(`steamtv: could not read ${configPath()}:`, err)
    }
    return {}
  }
}

let saving: Promise<void> = Promise.resolve()

/**
 * Tabs backdrop → Consoles is gone (each console turns in its tab's left bar now). It was the
 * default, and left the tabs showing Home's backdrop: that becomes the tabs backdrop, once, so
 * nothing on screen changes. Null when it's been done.
 */
export function retireConsoleBackdrops(config: Config): Partial<Config> | null {
  if (config.consoleBackdrops === false) return null
  return { consoleBackdrops: false, ...(config.homeBackdrop ? { backdrop: config.homeBackdrop } : {}) }
}

/**
 * Merges `patch` into config.json, keeping everything else in the file as it was. One save
 * at a time: two at once would both write config.json.tmp, losing one, or leaving a mix of
 * both that isn't JSON. A patch built from what's saved (adding to a list, say) is a
 * function of the config, so it's worked out in turn too, from the config as it then is.
 */
export function saveConfig(patch: Partial<Config> | ((config: Config) => Partial<Config>)): Promise<void> {
  const run = saving.then(() => writeConfig(patch))
  saving = run.catch(() => {})
  return run
}

async function writeConfig(patch: Partial<Config> | ((config: Config) => Partial<Config>)): Promise<void> {
  const path = configPath()
  let current: Record<string, unknown> = {}
  try {
    current = JSON.parse(await readFile(path, 'utf8'))
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
  }
  await mkdir(dirname(path), { recursive: true })
  // Write then rename, so a crash mid-write can't leave a half-written config.
  const tmp = `${path}.tmp`
  const changes = typeof patch === 'function' ? patch(current as Config) : patch
  await writeFile(tmp, JSON.stringify({ ...current, ...changes }, null, 2) + '\n', { mode: 0o600 })
  // Only its owner may read it: it holds the Google sign-in and API keys. `mode` only
  // applies to a new file, and a crash can leave an old .tmp behind.
  await chmod(tmp, 0o600)
  await rename(tmp, path)
}

/** A screen's Recents layout: as chosen, else its tab's own layout (Rows on Home). */
export function recentsLayout(config: Config, tab: RecentsTab): SteamLayout {
  // Home's and Steam's recents are a carousel by default; the consoles' follow their tab.
  return config.recentsLayouts?.[tab] ?? (tab === 'home' || tab === 'steam' ? 'rows' : (config[`${tab}Layout`] ?? 'rows'))
}
