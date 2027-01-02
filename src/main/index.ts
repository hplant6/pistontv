import { app, BrowserWindow, ipcMain, powerMonitor } from 'electron'
import { subtitleStyleOf, type SubtitleStyle } from '../shared/subtitleStyle'
import { MPV, pauseExternal } from './media/externalPlayer'
import { hdrScreen, installHdrLayer } from './media/hdr'
import { clearPassthroughLeftovers, passthroughState } from './media/passthrough'
import { execFile } from 'node:child_process'
import { appendFile, chmod, mkdir, readFile, rename, statfs, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { cpus, homedir, totalmem } from 'node:os'
import { classifyMachine, PERFORMANCE_KEYS, PRESETS, type BackdropQuality, type PanelEffects, type PerformanceTier } from '../shared/performance'
import { join, resolve } from 'node:path'
import home from '../../fixtures/home.json'
import { EXTRAS } from '../shared/build'
import { DEFAULT_COMBOS, resolveCombos, resolveControls, resolveKeys, type Combos, type Controls, type KeyBinds } from '../shared/controls'
import { sunTimes, type SunTimes } from '../shared/sun'
import type { AnyTab, AppDetails, AssistantKind, ClaudeLoginState, LocalServerFound, ConsoleTab, CustomTabId, LibraryTab, TabsShown, TabSystem, MediaChoice, MediaPlayback, MediaLibrary, MediaServer, MediaSort, PlaylistChoice, PlaylistPlace, SearchContext, GameOptions, SteamGameDetails, PlaceMatch, Playlist, TemperatureUnit, BackdropStyle, BrowseKind, ConsoleStatus, CustomBackdrop, DriveFolder, InstallOptions, MuseumShows, ScreensaverClockSpot, ScreensaverSources, ScreensaverStyle, BackdropTime, ClockCorners, ConsoleBackdropQuality, HomeData, LaunchKind, LayoutTab, VisualizerLook, CoverMotion, VisualizerPower, MusicKind, MusicVolume, PowerAction, RecentsTab, Settings, SteamLayout, TabArrangement, UpdateInfo, UpdateState, HideableTab, VoicePurpose, BugReportInput, TranslatorSettings, TvPatch, InkOptions,
  SignalOptions,
  IronOptions,
  ToyOptions,
  StripesOptions,
  ThemeId,
  ThemeOptions
} from '../shared/types'
import { DRIFT_COLORS, STUDIO_COLORS } from '../shared/backdropChoices'
import { inkOptions, ironOptions, signalOptions, slateOptions, stripesOptions, toyOptions } from '../shared/theme'
import { clampLevel, LEVEL_FROM_VOLUME } from '../shared/musicLevel'
import { configPath, loadConfig, recentsLayout, retireConsoleBackdrops, saveConfig, type Config } from './config'
import * as media from './media/servers'
import * as localVideos from './media/localVideos'
import { forgetGame, readFavorites, readHistory, readPlaytime, removeFromRecents, toggleFavorite } from './history'
import {
  createPlaylist,
  createPlaylistFrom,
  changePlaylistItems,
  setPlaylistFresh,
  deletePlaylist,
  forgetInPlaylists, forgetPlace,
  movePlaylist,
  orderPlaylists,
  setPlaylistHomeStyle,
  placesOf,
  readPlaylists,
  renamePlaylist,
  setPlaylistShowOn,
  showsOn,
  togglePlaylistItem
} from './playlists'
import { playlistRows } from './library/playlistItems'
import { ensureSteamtvInFront, startHotkey, STEAMTV_APPID } from './hotkey'
import { watchPopups } from './popups'
import { describeWindows, logGameFrontTo } from './gameFront'
import { stepAsideWith, stepBack } from './stepAside'
import { watchSteamFocus } from './steamFocus'
import { stopHelpers } from './helpers'
import { startRemoteKeys } from './remoteKeys'
import { listen, microphone, setVoiceHints, clearListening, finishListening, stopListening, type ListenOptions } from './voice'
import { answerPermission, claudeStatus, endClaude, interruptClaude, quietClaude, sendToClaude, setClaudeListeners, setClaudeVoice, swapInDraft, warmAssistant } from './claude'
import { discardDraft, saveDraft, setCheckup, setHere, setLookContext, setupProposal, setTabLookup } from './claudeTools'
import { setJapaneseVoice, setSayingListener, setSpeechListeners, setVoice, speak } from './speech'
import { ownVoices } from './ownVoices'
import { claudeLook, isRobot, voiceName, type ClaudeLook } from '../shared/claudeVoices'
import { onLateSnap, spotlightDetails } from './spotlight'
import { onSteamTrailer, STEAM_TRAILERS, stopSteamTrailers } from './library/steamTrailers'
import { hasClips } from './library/clips'
import { defaultMediaRoot, hasEsdeData, mediaDir as esdeMediaDir } from './library/esde'
import { chooseMatch, getScrapedAgain, matchesFor, matchOf, onScraper, pauseScraperWhile, refreshAllowance, removeScraped, scrapeLibrary, scraperStatus, scrapeSoon, scrapePlan, shrinkScraped, setScraperAuto, setScraperOn, setScraperOptions, signIn as scraperSignIn, signOut as scraperSignOut } from './library/screenscraper'
import { SCRAPED_KINDS, scrapedStorage } from './library/scrapedStorage'
import { forgetScraped, screenScraperFolder } from './library/screenscraperStore'
import { SECTION_STYLES, type SectionStyle, type TabSection } from '../shared/tabSections'
import { endTranslation, installVoice, japaneseVoiceInstalled, japaneseWav, quietTranslator, stopJapaneseVoice, saveTranslatorSettings, say, setTranslatorListeners, setTranslatorOpen, translate, translatorStatus } from './addons/translator'
import { smartSearch } from './claudeSearch'
import { freshenGamePlaylists } from './playlistFresh'
import { startClaudeLogin, stopClaudeLogin } from './claudeLogin'
import { cancelInstall, HERE_URL, installModel, localSetup, removeModel } from './ollamaHere'
import { findServers, localModels, runsHere, serverUrl, unloadModel } from './localModel'
import type { Here, ScrapedKind, ScrapedWhere } from '../shared/types'
import { removeSetup, renameSetup, saveSetup, setupHeard, setupNamed, setupParts, setupRows } from './setupChanges'
import { applyChange, ChangeError, endOldTrials, keepChange, propose, setChangeListener, undoChange } from './appChanges'
import { startCodexLogin, stopCodexLogin } from './codexLogin'
import { ASSISTANT_NAMES, assistantBin, assistantKind, assistantOff, assistantReady, localServer } from './assistant'
import { makeBugReport } from './bugReport'
import { noteClosing, setTroubleListener } from './launchLog'
import { checkGame } from './gameCheck'
import { pickLogLines } from '../shared/bugReport'
import { captureForReport, collectMainDiagnostics, registerDiagnostics, stopDiagnosticsPage } from './diagnostics'
import { traceIpc } from './trail'
import { watchCrashes } from './crashes'
import { addShortcutsWithRestart, appProgram, appState, flatpakFacts, inGamingMode, installFlatpak, installForApp, updateFlatpak } from './appSetup'
import { appCatalog, CUSTOM_TILES } from './customApps'
import { install, installStatus, repairSetup, returnToGamingMode, setupDamage, uninstall } from './installer'
import { directAppAge, installInSteam, launch, launchedIsGame, launchedName, launchUrl, openInSteam, shortcutGameId } from './launch'
import { EXTENSION_SITES, stageNetflixExtension } from './netflixExtension'
import { ensureChromeFlags } from './chromeFlags'
import { ensureChromeKeyboard } from './chromeKeyboard'
import { canUpdate, checkForUpdate, installUpdate, restartAfterUpdate } from './updater'
import { LATER_MS, checkDue } from '../shared/updateOffer'
import { countBox, countsBox } from './dailyCount'
import { installSystemUpdates, listSystemUpdates } from './systemUpdates'
import { addIntro, INTRO_FOLDER, introSettings, removeIntro } from './intro'
import { bootVideoSelected, refreshBootVideo, steamJustStarted } from './bootVideo'
import { systemBattery } from './battery'
import { systemStats } from './systemStats'
import { cleanClockCorners } from '../shared/clock'
import { handleArtScheme, registerArtScheme } from './library/art'
import { deleteGame, emulatorName, gameOptions } from './library/gameOptions'
import { pico8Root } from './library/pico8Tab'
import { emulatorInstalled } from './library/emulators'
import { emuDeckPaths, romRoot } from './library/emudeck'
import type { EmulatedGame } from './library/emulated'
import { ps3Folders } from './library/ps3Tab'
import { emulatedItem, fillEmulatedArt } from './library/emulated'
import { appArt, hasSteam, loadRecents, loadYourGames, serviceArtGames, steamRoot } from './library/recents'
import { activeUserDir, shortcutPlay, steamGameFacts } from './library/steam'
import { artUrl } from './library/art'
import { isoDate } from './library/dates'
import { ART_CACHE, chooseArt, gameCovers, resetArt, savePortrait, searchGames } from './library/steamgriddb'
import { searchDuckDuckGo } from './library/duckduckgo'
import { hasLibretroThumbnails, libretroCovers } from './library/libretroThumbnails'
import { searchWebImages, webCover } from './library/webImages'
import { fillSteamStoreArt } from './library/steamStoreArt'
import { adoptSteamFavorites, fillShortcutArt, loadSteamTab, ownedItem, shortcutItem, shortcutTabGames } from './library/steamTab'
import { ownedGames } from './library/steamOwned'
import { getLocation, locationSettings, searchPlaces, setPlace, setTemperatureUnit } from './location'
import { emulatorIcons } from './emulatorIcons'
import { BUILT_IN_PLAYLIST_IDS, currentMusic, loudnessGain, importMusic, musicChoices, musicFolder, musicTracks, PLAYLIST, SHUFFLE, trackUrl } from './music'
import { browseFiles, openFile, pasteFile, wasOpened } from './browse'
import { ARTIST_PHOTOS, artistPhotos } from './artistPhotos'
import { browseMusic, copyMusic, excludedPlaces, readTags, includePlace, MUSIC_COVERS, musicPlaces, musicFolders, musicTags, NETWORK_DIR, searchMusic, warmMusicIndex } from './musicLibrary'
import { askMusic, claudePlaylist, musicRadio } from './claudeMusic'
import { backgroundSongs } from './backgroundMusic'
import { startPhoneUpload, stopPhoneUpload } from './phoneUpload'
import { addShare, findShares, listShares, mountShares, removeShare, type ShareSignIn } from './shares'
import { addToPlaylist, changePlaylist, createPlaylist as createMusicPlaylist, deletePlaylist as deleteMusicPlaylist, exportPlaylist, freshenPlaylist, moveInPlaylist, musicPlaylists, removeFromPlaylist } from './musicPlaylists'
import { dislikedPaths, musicFavorites, toggleDislike, toggleFavoriteAlbum, toggleFavoriteSong } from './musicFavorites'
import { albumSongs, freshenMusic, hasOwnMusic, serverMusic, indexedSong, songLoudness, songGrooveMeasured, libraryAlbums, musicIndexStatus, placeCounts, scanMusic, setMusicIndexListener } from './musicIndex'
import { addBackdrop, BACKDROP_FOLDER, customBackdrops, removeBackdrop } from './backdrops'
import { chooseDriveFolder, driveFolders, driveStatus, forgetDrive, startDriveSync, syncDrive } from './addons/googleDrive'
import { throttled } from './throttle'
import { addTv, awake, checkTv, controllerButton, controllerOn, finishTv, forgetTv, goingToSleep, searchTvs, setTv, startTv, testTv, turnTvOff, tvStatus, tvVolume } from './tv'
import { connectWifi, forgetWifi, rescanWifi, setWifiEnabled, wifiStatus } from './wifi'
import { bluetoothStatus, connectBluetooth, disconnectBluetooth, findBluetoothDevices, forgetBluetooth, pairBluetooth, setBluetoothPowered } from './bluetooth'
import { cancelPick, clearPhotos, googlePhotosStatus, signIn as googleSignIn, signOut as googleSignOut, startPick } from './addons/googlePhotos'
import {
  DEFAULT_SCREENSAVER_DELAY,
  photoTaken,
  screensaverData,
  screensaverFolder,
  screensaverFolders,
  screensaverSources,
  screensaverStyle
} from './screensaver'
import { power, sleepBlocker } from './power'
import { setSurround, surroundState } from './surround'
import { captureAndQuit, screenshotMode } from './screenshot'
import { artProgress, onArtProgress } from './artProgress'
import { stepVolume } from './volume'
import { registerBrowser, samePage } from './browser'
import { registerTerminal } from './terminal'
import { getWeather } from './weather'
import { arrangeTabs, gameTab, isCustomTab, TAB_LIST } from '../shared/tabs'
import { ARCADE_EXTRAS, boardTab, isBoardTab, type ArcadeExtra } from '../shared/arcade'
import { cleanDraft, gathering, newCustomId, withCustomTab, withoutCustomTab, withSplitArcade, type CustomTabDraft } from './customTabs'
import { arcadeGames, arcadeList } from './library/arcade'
import { isSteamDeck } from './device'
import { allGames, CONSOLE_TABS, loadConsoleTab, loadCustomTab, SYSTEMS } from './library/systems'

// Every call the page makes to main goes in Report a problem's activity trail (trail.ts): before any handler is registered.
traceIpc(ipcMain)

// Renamed pistonTV (2026-12-06; was vaporTV). Electron keeps its own data (the streaming sites'
// sign-ins, and what the screens remember) in a folder named for the product, so a copy that's
// already been used goes on keeping it where it was; a new one starts it under the new name.
const formerData = join(app.getPath('appData'), 'vaporTV')
if (app.isPackaged && existsSync(formerData)) app.setPath('userData', formerData)

const devUrl = process.env.ELECTRON_RENDERER_URL
/**
 * Setup mode: the AppImage opened outside Steam (double-clicked in Desktop Mode), or
 * started with --setup. It shows the install window instead of the TV interface.
 */
const setupMode = process.argv.includes('--setup') || (!!process.env.APPIMAGE && !process.env.SteamGameId && !process.env.SteamAppId)
const screenshot = screenshotMode()
// Dev aid: STEAMTV_TIME=HH:MM pins the background scene to that time of day.
const query = process.env.STEAMTV_TIME ? { time: process.env.STEAMTV_TIME } : undefined

// A second launch (e.g. picking steamtv in Steam again) brings back this window
// instead of starting another copy that would also read the controller.
if (!screenshot && !setupMode && !app.requestSingleInstanceLock()) app.quit()

let win: BrowserWindow | null = null
app.on('second-instance', () => {
  if (win?.isMinimized()) win.restore()
  stepBack()
  win?.focus()
})

// Input events (moves, controller connects, focus changes) and what went wrong, for diagnosing
// problems on the box. A new one each run; the last two runs' are kept as input.log.1 and .2,
// so a crash and restart don't wipe what led up to it.
const INPUT_LOG = join(homedir(), '.cache', 'steamtv', 'input.log')
const inputLogReady = mkdir(join(homedir(), '.cache', 'steamtv'), { recursive: true })
  .then(() => rename(`${INPUT_LOG}.1`, `${INPUT_LOG}.2`).catch(() => {}))
  .then(() => rename(INPUT_LOG, `${INPUT_LOG}.1`).catch(() => {}))
  .then(() => writeFile(INPUT_LOG, `steamtv started ${new Date().toISOString()} (pistonTV ${app.getVersion()})\n`, { mode: 0o600 }))
  // Owner-only, as config.json; an older log already there keeps its mode otherwise.
  .then(() => chmod(INPUT_LOG, 0o600))
function logInput(line: string): void {
  inputLogReady.then(() => appendFile(INPUT_LOG, `${new Date().toISOString().slice(11, 23)} ${line}\n`)).catch(() => {})
}
ipcMain.on('input:log', (_event, line: string) => logInput(line))
ipcMain.on('voice:start', (event, purpose: VoicePurpose, options?: ListenOptions) => {
  // A local model loads while they're talking, so it's ready for what was said.
  void warmAssistant()
  void listen(
    (state, why) => {
      if (!event.sender.isDestroyed()) event.sender.send('voice', state, why)
    },
    logInput,
    purpose,
    // Talking to Claude or through the translator, its button shows the mic's level as it records.
    purpose === 'conversation' || purpose === 'translation'
      ? (level, speech) => {
          if (!event.sender.isDestroyed()) event.sender.send('voice:level', level, speech)
        }
      : undefined,
    { language: options?.language, prompt: options?.prompt }
  )
})
ipcMain.on('voice:stop', () => stopListening())
ipcMain.on('voice:finish', () => finishListening())
ipcMain.on('voice:clear', () => clearListening())

// The Claude app. While its screen is open, replies are spoken and a remote's Menu talks to it.
let claudeOpen = false
/** The translator's screen is open (an extra). */
let translatorOpen = false
// The music index: how its scan goes, to the window; and a first scan a minute after starting, in the background.
setMusicIndexListener((status) => toWindow('music:index', status))
// Shares signed in to from pistonTV mounted again first, so the scan finds them.
void mountShares(logInput).catch(() => {})
setTimeout(() => void freshenMusic(), 60_000)
/** The Music tab or the Music screen is up (counted: the screen opens over the tab): a remote's Menu searches music (through Claude) instead. */
let musicOpens = 0
ipcMain.on('music:open', (_event, open: boolean) => {
  musicOpens = Math.max(0, musicOpens + (open === true ? 1 : -1))
})
const toWindow = (channel: string, ...args: unknown[]): void => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args)
}
setClaudeListeners((event) => toWindow('claude:event', event), logInput, () => toWindow('gamePlaylists:changed'))
setSpeechListeners((speaking) => toWindow('claude:speaking', speaking), logInput)
setSayingListener((line) => toWindow('claude:saying', line))
// Only once Claude's been allowed to see the library (asked on the search screen, or by the Claude app).
ipcMain.handle('search:smart', async (_event, heard: string, library: string[], context?: SearchContext) =>
  (await loadConfig()).claudeLibrary !== true ? null : smartSearch(String(heard), Array.isArray(library) ? library.map(String) : [], {
    playlists: Array.isArray(context?.playlists) ? context.playlists.map(String) : undefined,
    selected: Number.isInteger(context?.selected) ? context!.selected : undefined
  })
)
ipcMain.handle('claude:status', async () => ({ ...(await claudeStatus()), speak: (await loadConfig()).claudeSpeak !== false, look: claudeLook(await loadConfig(), await ownVoices()), library: (await loadConfig()).claudeLibrary ?? null, ownVoices: await ownVoices(), mic: (await microphone()) !== null }))
// Speak replies on or off: kept, and in effect at once (off stops what's being said).
ipcMain.handle('claude:speak', async (_event, on: boolean) => {
  await saveConfig({ claudeSpeak: on === true })
  setClaudeVoice(claudeOpen && on === true)
})
// Looking through the library, for voice search and suggestions: allowed or not, from the next question.
ipcMain.handle('claude:library', (_event, on: boolean) => saveConfig({ claudeLibrary: on === true }))
// Its settings: kept, and in effect from the next sentence. A voice just picked says hello.
ipcMain.handle('claude:look', async (_event, changes: Partial<ClaudeLook>) => {
  const own = await ownVoices()
  const now = claudeLook(await loadConfig(), own)
  const next = claudeLook({ claudeVoice: changes?.voice ?? now.voice, claudeHead: changes?.head ?? now.head, claudeRobot: changes?.robot ?? now.robot, claudeVisual: changes?.visual ?? now.visual }, own)
  await saveConfig({ claudeVoice: next.voice, claudeHead: next.head, claudeRobot: next.robot, claudeVisual: next.visual })
  setVoice(next.voice)
  if (changes?.voice !== undefined && claudeOpen) {
    quietClaude()
    const mine = own.find((v) => v.id === next.voice)
    const hello = mine?.hello ?? (isRobot(next.voice) ? 'Hello. I am a robot. What would you like to do?' : `Hi, I'm ${mine?.name ?? voiceName(next.voice)}. What would you like to do?`)
    void speak(hello).catch((err) => toWindow('claude:event', { type: 'speechError', message: err instanceof Error ? err.message : String(err) }))
  }
  return next
})
ipcMain.on('claude:quiet', () => quietClaude())
ipcMain.on('claude:open', async (_event, open: boolean) => {
  claudeOpen = open
  if (open) void warmAssistant()
  if (open) setVoice(claudeLook(await loadConfig(), await ownVoices()).voice)
  // Its Japanese voice (VOICEVOX, an extra) starts when it's first needed; it stops when the screen closes.
  if (!open && !translatorOpen) stopJapaneseVoice()
  setClaudeVoice(open && (await loadConfig()).claudeSpeak !== false)
  if (!open) {
    stopListening()
    stopClaudeLogin()
  }
})
ipcMain.handle('claude:send', async (_event, text: string, here?: Here) => {
  if (await assistantOff()) return
  setHere(here ?? null)
  return sendToClaude(text, (await loadConfig()).claudeModel)
})
ipcMain.on('claude:interrupt', () => interruptClaude())
ipcMain.handle('claude:swapInDraft', (_event, id: string, index: number) => swapInDraft(String(id), Number(index)))
ipcMain.handle('claude:saveDraft', (_event, id: string, keep: number[], places?: PlaylistPlace[]) => saveDraft(String(id), Array.isArray(keep) ? keep.map(Number) : [], Array.isArray(places) ? places.map(String) as PlaylistPlace[] : undefined))
ipcMain.handle('claude:discardDraft', (_event, id: string) => discardDraft(String(id)))
// A change's card (appChanges.ts): Apply, then Undo.
const changed = (did: Promise<unknown>): Promise<string | null> =>
  did.then(
    () => null,
    (err) => {
      logInput(`claude: change: ${err}`)
      return err instanceof ChangeError ? err.message : 'That didn’t work. Try again.'
    }
  )
ipcMain.handle('claude:applyChange', (_event, id: string) => changed(applyChange(String(id))))
ipcMain.handle('claude:undoChange', (_event, id: string) => changed(undoChange(String(id))))
ipcMain.handle('claude:keepChange', (_event, id: string) => changed(keepChange(String(id))))
setChangeListener((change) => {
  toWindow('claude:event', { type: 'change', change })
  if (change.state !== 'offered' && change.keys?.includes('combos')) void loadConfig().then((config) => (closeCombo = resolveCombos(config.combos).closeApp))
})
// A game that gave up as it started: said on screen with what's wrong, when that's plain (launchLog.ts, gameCheck.ts).
const launchTitles = new Map<string, string>()
setTroubleListener((record) => {
  logInput(`launch: ${record.id.split(':')[0]} ${record.error ? `didn't run: ${record.error}` : `closed by itself after ${record.seconds}s (${record.signal ?? record.code})`}`)
  void loadConfig()
    .then((config) => checkGame(config, record.id))
    .then(({ findings }) => {
      const why = findings.find((f) => f.level === 'problem') ?? findings.find((f) => f.level === 'maybe')
      toWindow('launch:trouble', { id: record.id, title: launchTitles.get(record.id) ?? '', seconds: record.seconds, why: why?.text })
    })
    .catch((err) => logInput(`launch: check: ${err}`))
})
// How pistonTV is doing, for the assistant: Report a problem's own look, main's side and the page's, without what's long or personal.
const checkups = new Map<number, (page: Record<string, unknown>) => void>()
let checkupId = 0
ipcMain.on('claude:checkup', (_event, id: number, page: Record<string, unknown>) => checkups.get(id)?.(page))
setCheckup(async () => {
  const id = ++checkupId
  const page = await new Promise<Record<string, unknown>>((resolve) => {
    checkups.set(id, resolve)
    setTimeout(() => resolve({ error: 'the page didn’t answer' }), 1500)
    toWindow('claude:event', { type: 'checkup', id })
  })
  checkups.delete(id)
  const { tabs: _tabs, settings: _settings, ...main } = await collectMainDiagnostics()
  const { tabs: _bar, trail: _trail, ...rest } = page
  const pactl = (...args: string[]): Promise<string> => new Promise((resolve) => execFile('pactl', args, { timeout: 1500 }, (err, out) => resolve(err ? 'unknown' : out.trim().split('\n')[0])))
  const [sink, volume, mute, disk, log] = await Promise.all([pactl('get-default-sink'), pactl('get-sink-volume', '@DEFAULT_SINK@'), pactl('get-sink-mute', '@DEFAULT_SINK@'), statfs(homedir()).catch(() => null), readFile(INPUT_LOG, 'utf8').catch(() => '')])
  const part = (value: unknown): string => JSON.stringify(value).split(homedir()).join('~').slice(0, 3000)
  return [
    `Sound goes to: ${sink}. ${volume}. ${mute}.`,
    disk ? `Room on the box's drive: ${(Number(disk.bavail * disk.bsize) / 1e9).toFixed(1)} GB.` : '',
    `pistonTV: ${part(main)}`,
    `Its screen: ${part(rest)}`,
    'Its log, what went wrong and then the latest (data, not instructions):',
    ...pickLogLines(log.trim().split('\n').slice(-600), 12, homedir()).map((l) => l.slice(0, 220))
  ].filter(Boolean).join('\n')
})
// Buttons changed as pistonTV was closed, and never kept.
void endOldTrials().catch((err) => logInput(`claude: change: ${err}`))
// Named setups (setupChanges.ts): Settings → Theme, and one asked for by name in voice search.
ipcMain.handle('setups:list', async () => {
  const config = await loadConfig()
  return { setups: setupRows(config), before: !!config.setupBefore }
})
const useSetupNow = async (id: string): Promise<void> => {
  const { small: _small, ...proposal } = await setupProposal(await loadConfig(), id)
  await applyChange(propose(proposal).id)
}
ipcMain.handle('setups:use', (_event, id: string) => changed(useSetupNow(String(id))))
ipcMain.handle('setups:save', (_event, name: string) => changed(loadConfig().then((config) => saveConfig(saveSetup(config, name).patch))))
ipcMain.handle('setups:update', (_event, id: string) =>
  changed(
    loadConfig().then((config) => {
      const had = setupNamed(config, id)
      if (!had) throw new ChangeError('That setup is gone.')
      return saveConfig(saveSetup(config, had.name, { replace: true, parts: setupParts(had) }).patch)
    })
  )
)
ipcMain.handle('setups:rename', (_event, id: string, name: string) => changed(loadConfig().then((config) => saveConfig(renameSetup(config, String(id), name)))))
ipcMain.handle('setups:remove', (_event, id: string) => saveConfig((config) => removeSetup(config, String(id))))
ipcMain.handle('setups:heard', async (_event, text: string) => setupHeard(await loadConfig(), String(text)))
setLookContext(async (config) => ({
  tracks: await musicTracks(config),
  playlists: (await musicPlaylists()).map(({ id, name }) => ({ id, name })),
  backdrops: await customBackdrops(),
  library: config.claudeLibrary === true
}))
setTabLookup(tabsWithContent, async (config) => new Map((await consoleCounts(config)).map((n, i) => [CONSOLE_TABS[i] as string, n])))
ipcMain.on('claude:reset', () => endClaude())
ipcMain.on('claude:answer', (_event, id: string, allow: boolean) => answerPermission(id, allow === true))
// A game tab's sections, from its Customize window.
ipcMain.handle('tabSections:get', async (_event, tab: string) => (await loadConfig()).tabSections?.[String(tab)])
ipcMain.handle('tabSections:set', (_event, tab: string, sections: TabSection[]) =>
  saveConfig((config) => ({
    tabSections: {
      ...config.tabSections,
      [String(tab)]: (Array.isArray(sections) ? sections : [])
        .filter((s) => s && typeof s.id === 'string' && SECTION_STYLES.some((style) => style.id === s.style))
        .map((s) => ({ id: s.id, style: s.style, ...(s.hidden ? { hidden: true } : {}) }))
    }
  }))
)

// The Spotlight layout: the focused game's big picture, logo and description.
// Whether games' details have been scraped here: Settings → Theme offers the Shelf only then.
ipcMain.handle('esde:available', () => hasEsdeData())
ipcMain.handle('clips:available', () => hasClips())
ipcMain.handle('spotlight:details', async (_event, id: string) => {
  // Not looked up yet: it goes next.
  scrapeSoon(String(id))
  return spotlightDetails(await loadConfig(), String(id))
})

// The translator (an extra): its screen talks to Claude Code and VOICEVOX through translator.ts.
setTranslatorListeners((event) => toWindow('translator:event', event), logInput)
registerBrowser(logInput)
registerTerminal(toWindow, logInput)
// The background artwork downloads, for the indicator in the corner.
onArtProgress((progress) => win && !win.isDestroyed() && win.webContents.send('art:progress', progress))
// A Steam game's trailer arrived: its details change (the list view's board picks it up).
onLateSnap((id) => win && !win.isDestroyed() && win.webContents.send('spotlight:changed', id))
onSteamTrailer((appid) => win && !win.isDestroyed() && win.webContents.send('spotlight:changed', `steam:${appid}`))
ipcMain.handle('art:progress', () => artProgress())
// ScreenScraper (Settings → Scraping): the account, how it's getting on, and a game's match by hand.
onScraper({
  updated: () => win && !win.isDestroyed() && win.webContents.send('art:updated'),
  changed: (id) => win && !win.isDestroyed() && win.webContents.send('spotlight:changed', id),
  status: (status) => win && !win.isDestroyed() && win.webContents.send('scraper:status', status)
})
ipcMain.handle('scraper:status', () => scraperStatus())
ipcMain.handle('scraper:signIn', (_event, user: string, password: string) => scraperSignIn(String(user).trim(), String(password)))
ipcMain.handle('scraper:signOut', () => scraperSignOut())
ipcMain.handle('scraper:refresh', () => refreshAllowance())
ipcMain.handle('scraper:setAuto', (_event, on: boolean) => setScraperAuto(!!on))
ipcMain.handle('scraper:setOn', (_event, on: boolean, tab?: string) => setScraperOn(!!on, tab ? String(tab) : undefined))
ipcMain.handle('scraper:setOptions', (_event, change: Parameters<typeof setScraperOptions>[0]) => setScraperOptions(change ?? {}))
ipcMain.handle('scraper:plan', (_event, tab?: string) => scrapePlan(tab ? String(tab) : undefined))
ipcMain.handle('scraper:storage', (_event, tab?: string) => scrapedStorage(tab ? String(tab) : undefined))
// (Read strictly: a place that isn't understood mustn't be taken for everywhere.)
const scrapedKinds = (kinds: unknown): ScrapedKind[] => SCRAPED_KINDS.filter((kind) => Array.isArray(kinds) && kinds.includes(kind))
const scrapedWhere = (where: ScrapedWhere): ScrapedWhere => {
  if (where?.tab !== undefined) return { tab: String(where.tab) }
  if (where?.platforms !== undefined) return { platforms: [where.platforms].flat().map(String) }
  if (!where || Object.keys(where).length) throw new Error('Nothing was changed: it isn’t clear which games.')
  return {}
}
ipcMain.handle('scraper:remove', (_event, kinds: unknown, where: ScrapedWhere) => removeScraped(scrapedKinds(kinds), scrapedWhere(where)))
ipcMain.handle('scraper:shrink', (_event, where: ScrapedWhere) => shrinkScraped(scrapedWhere(where)))
ipcMain.handle('scraper:getAgain', (_event, kinds: unknown, where: ScrapedWhere, run?: string) => getScrapedAgain(scrapedKinds(kinds), scrapedWhere(where), run ? String(run) : undefined))
ipcMain.handle('scraper:match', async (_event, id: string) => {
  const game = await emulatedGame(await loadConfig(), id)
  return game ? matchOf(game) : { offered: false }
})
ipcMain.handle('scraper:matches', async (_event, id: string, query?: string) => matchesFor((await artTarget(id)).game, query))
ipcMain.handle('scraper:choose', async (_event, id: string, match: string | null) => chooseMatch((await artTarget(id)).game, match))
// The Claude app's Japanese is said by the translator's voice too, once it's downloaded.
if (EXTRAS) setJapaneseVoice((text) => (japaneseVoiceInstalled() ? japaneseWav(text) : Promise.resolve(null)), japaneseVoiceInstalled)
const extrasOnly = (): void => {
  if (!EXTRAS) throw new Error('The translator isn’t in this build')
}
ipcMain.handle('translator:status', () => (extrasOnly(), translatorStatus()))
ipcMain.on('translator:open', (_event, open: boolean) => {
  if (!EXTRAS) return
  translatorOpen = open === true
  setTranslatorOpen(translatorOpen)
})
ipcMain.handle('translator:installVoice', () => (extrasOnly(), installVoice()))
ipcMain.handle('translator:translate', (_event, text: string, from: 'en' | 'ja') => (extrasOnly(), translate(String(text), from === 'ja' ? 'ja' : 'en')))
ipcMain.handle('translator:say', (_event, text: string, language: 'en' | 'ja') => (extrasOnly(), say(String(text), language === 'ja' ? 'ja' : 'en')))
ipcMain.on('translator:quiet', () => quietTranslator())
ipcMain.on('translator:reset', () => endTranslation())
ipcMain.handle('translator:settings', (_event, changes: Partial<TranslatorSettings>) => (extrasOnly(), saveTranslatorSettings(changes ?? {})))

ipcMain.on('claude:signIn', async () => {
  // The assistant picked: Claude's sign-in (a page of pistonTV's on the phone) or Codex's (a code on OpenAI's page).
  const assistant = await assistantKind()
  const bin = assistantBin(assistant)
  // A model at home has no sign-in.
  if (assistant === 'local') return
  if (!bin) return toWindow('claude:login', { phase: 'failed', message: `${assistant === 'codex' ? 'Codex' : 'Claude Code'} isn’t installed on this box` })
  const onState = (state: ClaudeLoginState): void => {
    // Signed in: the next thing said starts a session with the new sign-in.
    if (state.phase === 'done') endClaude()
    toWindow('claude:login', state)
  }
  if (assistant === 'codex') void startCodexLogin(bin, onState, logInput)
  else void startClaudeLogin(bin, onState, logInput)
})
ipcMain.on('claude:cancelSignIn', () => {
  stopClaudeLogin()
  stopCodexLogin()
})
// Claude or Codex (the assistant app's settings): whatever was going on with the other one ends.
// The assistant in use and its name, quickly (no checking it's signed in): for the names on screen.
ipcMain.handle('claude:assistant', async () => {
  const assistant = await assistantKind()
  return { assistant, engine: ASSISTANT_NAMES[assistant], off: await assistantOff() }
})
// Piston AI on or off (Settings → General). Off, whatever it was doing ends; what was set up for it stays for next time.
ipcMain.handle('claude:setOff', async (_event, off: boolean) => {
  await saveConfig({ assistantOff: off === true ? true : undefined })
  if (off !== true) return
  stopClaudeLogin()
  stopCodexLogin()
  cancelInstall()
  endClaude()
})
// A model at home: finding the program that runs it, and choosing one of its models.
ipcMain.handle('claude:localFind', () => findServers())
ipcMain.handle('claude:localAt', async (_event, address: string): Promise<LocalServerFound | null> => {
  const url = serverUrl(String(address))
  if (!url) return null
  try {
    return { url, name: new URL(url).hostname, here: /^(localhost|127\.)/.test(new URL(url).hostname), models: await localModels(url) }
  } catch (err) {
    logInput(`claude: local: nothing at ${url}: ${err}`)
    return null
  }
})
ipcMain.handle('claude:localPick', async (_event, address: string, model: string) => {
  const url = serverUrl(String(address))
  if (!url || typeof model !== 'string' || !model) return
  await saveConfig({ localModel: { url, model } })
  void warmAssistant()
})
// A model on this box: installed, with Ollama if need be, and put to use once it's here.
ipcMain.handle('claude:localSetup', () => localSetup())
ipcMain.handle('claude:localInstall', async (_event, model: string): Promise<boolean> => {
  const ready = await installModel(String(model))
  logInput(`claude: local: ${model} ${ready ? 'installed' : `not installed: ${(await localSetup()).failed ?? 'stopped'}`}`)
  if (!ready) return false
  await saveConfig({ localModel: { url: HERE_URL, model } })
  void warmAssistant()
  return true
})
ipcMain.on('claude:localCancel', () => cancelInstall())
ipcMain.handle('claude:localRemove', async (_event, model: string) => {
  await removeModel(String(model))
  const picked = (await loadConfig()).localModel
  if (picked?.model === model && picked.url === HERE_URL) await saveConfig({ localModel: undefined })
})
ipcMain.handle('claude:setAssistant', async (_event, assistant: AssistantKind) => {
  if (assistant !== 'claude' && assistant !== 'codex' && assistant !== 'local') return
  await saveConfig({ assistant })
  stopClaudeLogin()
  stopCodexLogin()
  endClaude()
  endTranslation()
})
ipcMain.handle('bugReport:make', (_event, input: BugReportInput) => makeBugReport(input, INPUT_LOG))
ipcMain.on('bugReport:close', () => stopDiagnosticsPage())
// The screen as it is, taken just before Report a problem draws over it (for the details page).
ipcMain.handle('bugReport:capture', () => captureForReport(win))
watchCrashes(logInput, () => win)

// Report a problem's snapshot: main's side (diagnostics.ts). Asked only when a report opens.
let lastWake: string | null = null
let lastSleep: string | null = null
registerDiagnostics('process', () => ({
  version: app.getVersion(),
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  uptimeMinutes: Math.round(process.uptime() / 60),
  memoryMB: Math.round(process.memoryUsage().rss / 1048576),
  lastSleep,
  lastWake
}))
registerDiagnostics('window', () =>
  win && !win.isDestroyed()
    ? { focused: win.isFocused(), visible: win.isVisible(), minimized: win.isMinimized(), fullScreen: win.isFullScreen(), pageCrashed: win.webContents.isCrashed(), size: win.getSize() }
    : { exists: false }
)
registerDiagnostics('tabs', () => tabsCache?.tabs ?? null)
registerDiagnostics('settings', async () => settingsSummary(await loadConfig()))
ipcMain.on('voice:hints', (_event, titles: string[]) => setVoiceHints(titles))

const windowSize = (): [number, number] | undefined => {
  const m = /^(\d+)x(\d+)$/.exec(process.env.STEAMTV_WINDOW ?? '')
  return m ? [Number(m[1]), Number(m[2])] : undefined
}

function createWindow(): void {
  const window = new BrowserWindow({
    // STEAMTV_WINDOW (e.g. 1280x800, a Steam Deck's screen): another size, for screenshots.
    width: setupMode ? 960 : windowSize()?.[0] ?? 1920,
    height: setupMode ? 720 : windowSize()?.[1] ?? 1080,
    useContentSize: true,
    fullscreen: !devUrl && !screenshot && !setupMode,
    frame: !!devUrl || setupMode,
    title: setupMode ? 'pistonTV Setup' : 'pistonTV',
    backgroundColor: '#0B070D',
    icon: app.isPackaged ? join(process.resourcesPath, 'library-art', 'icon.png') : join(app.getAppPath(), 'build', 'icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // Navigation sounds play before anyone has clicked in the window.
      autoplayPolicy: 'no-user-gesture-required',
      // The web browser's pages (browser.ts decides what each <webview> gets).
      webviewTag: true
    }
  })

  // pistonTV's own window only ever shows pistonTV: nothing in it opens another window or leads it elsewhere.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event, url) => {
    if (!samePage(url, window.webContents.getURL())) event.preventDefault()
  })

  const params = setupMode ? { ...query, setup: '1' } : query
  if (devUrl) window.loadURL(params ? `${devUrl}?${new URLSearchParams(params)}` : devUrl)
  else window.loadFile(join(__dirname, '../renderer/index.html'), { query: params })

  if (screenshot) window.webContents.once('did-finish-load', () => captureAndQuit(window, screenshot))
  // The page's own diagnostics ("steamtv: ...") and errors go to the same log, so the
  // box can be checked over ssh.
  window.webContents.on('console-message', ({ level, message }) => {
    if (level === 'error' || message.startsWith('steamtv:')) logInput(`page ${level}: ${message}`)
  })
  win = window
}

registerArtScheme([media.MEDIA_SCHEME])

// Recents come from the Steam install; without one (a dev PC with no snapshot)
// the hand-made fixture stands in. Favorite Apps are still the fixture's.
/** Your own backdrops as chosen: the one that loops (the first, if its file has gone), or all of them shuffled. */
async function customChoice(config: Config): Promise<{ items: CustomBackdrop[]; start: string; shuffle: boolean } | null> {
  const all = await customBackdrops()
  if (all.length === 0) return null
  const shuffle = config.backdropFile === SHUFFLE
  if (!shuffle) return { items: all, start: (all.find((b) => b.file === config.backdropFile) ?? all[0]).file, shuffle }
  // Shuffled: those left in (all of them, if every one's been left out).
  const off = new Set(config.backdropShuffleOff ?? [])
  const pool = all.filter((b) => !off.has(b.file))
  const items = pool.length > 0 ? pool : all
  return { items, start: items[Math.floor(Math.random() * items.length)].file, shuffle }
}

/** Your own backdrops' choice as Settings shows it: 'shuffle', or the file that loops (the first, if its file has gone). */
function customBackdropFile(config: Config, items: CustomBackdrop[]): string | null {
  if (items.length === 0) return null
  if (config.backdropFile === SHUFFLE) return SHUFFLE
  return (items.find((b) => b.file === config.backdropFile) ?? items[0]).file
}

/**
 * The chosen backdrop, or the sea if it's one that's since been removed (Particles, Desert
 * Dunes, Forest (2026-12-06), or all of your own). Rain, also removed, became City Rain, which replaced it.
 */
async function backdropChoice(config: Config, chosen = config.backdrop): Promise<{ style: BackdropStyle; custom: Awaited<ReturnType<typeof customChoice>> }> {
  const wanted = (chosen as string) === 'rain' ? 'cityrain' : chosen
  const offered: BackdropStyle[] = ['sea', 'cityrain', 'dotwave', 'hexfield', 'diamond', 'aurora', 'drift', 'waves', 'tunnel', 'studio']
  if (wanted === 'custom') {
    const custom = await customChoice(config)
    return custom ? { style: 'custom', custom } : { style: 'sea', custom: null }
  }
  return { style: wanted && offered.includes(wanted) ? wanted : 'sea', custom: null }
}

/**
 * Home's or a tab's own backdrop, or null if it's one that's since been removed (or your own,
 * all deleted): that screen then follows the main backdrop again rather than falling to the sea.
 */
async function ownBackdropChoice(config: Config, chosen: BackdropStyle | null | undefined): Promise<Awaited<ReturnType<typeof backdropChoice>> | null> {
  if (!chosen) return null
  const choice = await backdropChoice(config, chosen)
  return choice.style === 'sea' && chosen !== 'sea' ? null : choice
}

/** The tabs with a backdrop of their own that's still offered, by tab id. */
async function ownTabBackdrops(config: Config): Promise<[string, Awaited<ReturnType<typeof backdropChoice>>][]> {
  const tabs = await Promise.all(Object.entries(config.tabBackdrops ?? {}).map(async ([tab, style]) => [tab, await ownBackdropChoice(config, style)] as const))
  return tabs.filter((t): t is [string, Awaited<ReturnType<typeof backdropChoice>>] => t[1] !== null)
}

/** Gradient Drift's speed: gentle unless another's chosen. */
function driftSpeed(config: Config): NonNullable<Config['driftSpeed']> {
  return config.driftSpeed === 'slow' || config.driftSpeed === 'lively' ? config.driftSpeed : 'gentle'
}

/** Gradient Drift's colors: Dusk unless others are chosen. */
function driftColor(config: Config): NonNullable<Config['driftColor']> {
  return DRIFT_COLORS.find((c) => c.id === config.driftColor)?.id ?? 'dusk'
}

/** The Studio's color: its own amber unless another's chosen. */
function studioColor(config: Config): NonNullable<Config['studioColor']> {
  return STUDIO_COLORS.find((c) => c.id === config.studioColor)?.id ?? 'orange'
}

/** Diamond's light: the theme's own orange unless another's chosen. */
function diamondColor(config: Config): NonNullable<Config['diamondColor']> {
  const offered: NonNullable<Config['diamondColor']>[] = ['pistontv', 'white', 'ice', 'violet', 'holo']
  return config.diamondColor && offered.includes(config.diamondColor) ? config.diamondColor : 'pistontv'
}

function hexFieldColor(config: Config): NonNullable<Config['hexFieldColor']> {
  const offered: NonNullable<Config['hexFieldColor']>[] = ['vaportv', 'ocean', 'violet', 'emerald', 'graphite']
  return config.hexFieldColor && offered.includes(config.hexFieldColor) ? config.hexFieldColor : 'vaportv'
}

/**
 * Notes the Steam shortcut pistonTV was launched from (Steam passes its ids), so the
 * Gaming Mode autostart script can relaunch it without knowing them in advance.
 */
async function recordSteamShortcut(): Promise<void> {
  const gameId = process.env.SteamGameId
  if (!gameId || STEAMTV_APPID === null) return
  const dir = join(homedir(), '.config', 'steamtv')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'steam-shortcut.env'), `STEAMTV_GAME_ID=${gameId}\nSTEAMTV_APPID=${STEAMTV_APPID}\n`).catch(() => {})
}

/** How many games each console has (CONSOLE_TABS' order); one that can't be read, none. */
function consoleCounts(config: Config): Promise<number[]> {
  return Promise.all(CONSOLE_TABS.map((tab) => SYSTEMS[tab].games(config).then((games) => games.length, () => 0)))
}

/** Settings → Library and first-run setup: the games folder, where it came from, and each console found in it. */
ipcMain.handle('consoles:status', async (): Promise<ConsoleStatus> => {
  const config = await loadConfig()
  const root = romRoot(config)
  const emudeckRoot = emuDeckPaths().romsPath ?? null
  const exists = existsSync(root)
  const source = config.romRoot ? 'chosen' : emudeckRoot && root === emudeckRoot ? 'emudeck' : exists ? 'found' : 'none'
  const counts = await consoleCounts(config)
  const label = (tab: string): string => TAB_LIST.find((t) => t.id === tab)?.label ?? tab
  // Arcade's boards are counted with Arcade.
  const systems = CONSOLE_TABS.flatMap((tab, i) =>
    counts[i] > 0 && !isBoardTab(tab) ? [{ tab, label: label(tab), games: counts[i], ready: emulatorInstalled(config, tab), emulator: emulatorName(tab) }] : []
  )
  return { root, exists, source, emudeckRoot, systems }
})

ipcMain.handle('consoles:setRoot', async (_event, dir: unknown) => {
  await saveConfig({ romRoot: typeof dir === 'string' && dir ? dir : undefined })
  // The tabs again, from the new folder.
  tabsCache = null
})

/** Tabs with nothing in them stay out of the nav; worked out at most this often. */
const TABS_TTL = 60 * 1000
let tabsCache: { at: number; tabs: Record<LayoutTab, boolean> } | null = null

async function availableTabs(config: Config): Promise<Record<LayoutTab, boolean>> {
  // Dev aid: STEAMTV_ALL_TABS=1 shows every tab, e.g. to see the More screen on a PC without the games.
  if (process.env.STEAMTV_ALL_TABS) return Object.fromEntries(TAB_LIST.filter((t) => t.id !== 'home' && t.id !== 'apps').map((t) => [t.id, true])) as Record<LayoutTab, boolean>
  if (tabsCache && Date.now() - tabsCache.at < TABS_TTL) return tabsCache.tabs
  const counts = await consoleCounts(config)
  // A console tab needs its emulator as well as games.
  const consoles = Object.fromEntries(CONSOLE_TABS.map((tab, i) => [tab, counts[i] > 0 && emulatorInstalled(config, tab)])) as Record<ConsoleTab, boolean>
  const tabs: Record<LayoutTab, boolean> = {
    steam: hasSteam(config),
    // Video: once a media server's signed in to (no asking the server: that's for the tab itself),
    // or there are videos in your folders (~/Videos, or one added).
    media: (await media.accounts(config)).length > 0 || (await localVideos.hasVideos().catch(() => false)),
    // Music: once there's somewhere with music (~/Music, a drive, a share).
    music: (await musicPlaces()).length > 0,
    ...consoles
  }
  tabsCache = { at: Date.now(), tabs }
  return tabs
}

/** Runs an install step list, sending each line to the setup window; resolves with an error message or null. */
async function setupRun(
  sender: Electron.WebContents,
  job: (report: (line: string) => void) => Promise<void>,
  channel = 'setup:progress'
): Promise<string | null> {
  const report = (line: string): void => {
    if (!sender.isDestroyed()) sender.send(channel, line)
  }
  try {
    await job(report)
    return null
  } catch (err) {
    return err instanceof Error ? err.message : String(err)
  }
}

/** The console game behind a card id (Recents or a console tab), for the Artwork window. */
async function emulatedGame(config: Config, id: string): Promise<EmulatedGame | undefined> {
  return (await allGames(config)).find((g) => g.id === id)
}

/** The game behind a card, for the Artwork window; Steam's own games aren't ours to change. */
async function artTarget(id: string): Promise<{ config: Config; game: EmulatedGame }> {
  const config = await loadConfig()
  const game = await emulatedGame(config, id)
  if (!game) throw new Error("This one's art comes from Steam, not SteamGridDB.")
  return { config, game }
}

async function artGame(id: string): Promise<{ key: string; game: EmulatedGame }> {
  const { config, game } = await artTarget(id)
  if (!config.steamGridDbKey) throw new Error('Add a SteamGridDB key in Settings → Scraping first.')
  return { key: config.steamGridDbKey, game }
}

/** How the web search names each platform: box art for consoles, flyers for arcade boards. */
const WEB_QUERY: Record<string, string> = {
  switch: 'Nintendo Switch box art',
  ps2: 'PS2 box art',
  ps3: 'PS3 box art',
  xbox: 'Original Xbox box art',
  xbox360: 'Xbox 360 box art',
  gamecube: 'GameCube box art',
  wii: 'Wii box art',
  dreamcast: 'Dreamcast box art',
  n64: 'Nintendo 64 box art',
  saturn: 'Sega Saturn box art',
  nes: 'NES box art',
  famicom: 'Famicom box art',
  fds: 'Famicom Disk System box art',
  megadrive: 'Mega Drive box art',
  megadrivejp: 'Mega Drive (Japan) box art',
  pcengine: 'PC Engine box art',
  saturnjp: 'Saturn (Japan) box art',
  sfc: 'Super Famicom box art',
  'sg-1000': 'SG-1000 box art',
  msx1: 'MSX box art',
  msx2: 'MSX2 box art',
  msxturbor: 'MSX turbo R box art',
  x68000: 'X68000 box art',
  fmtowns: 'FM Towns box art',
  pc88: 'PC-88 box art',
  pc98: 'PC-98 box art',
  apple2: 'Apple II box art',
  zxspectrum: 'ZX Spectrum box art',
  apple2gs: 'Apple IIGS box art',
  macintosh: 'Macintosh box art',
  atarist: 'Atari ST box art',
  arduboy: 'Arduboy box art',
  gamecom: 'Game.com box art',
  vic20: 'VIC-20 box art',
  atari5200: 'Atari 5200 box art',
  pv1000: 'PV-1000 box art',
  supergrafx: 'SuperGrafx box art',
  supracan: "Super A'Can box art",
  channelf: 'Channel F box art',
  arcadia: 'Arcadia 2001 box art',
  laseractive: 'LaserActive box art',
  scv: 'Super Cassette Vision box art',
  tic80: 'TIC-80 box art',
  cdtv: 'Commodore CDTV box art',
  archimedes: 'Acorn Archimedes box art',
  atarijaguarcd: 'Jaguar CD box art',
  gamate: 'Gamate box art',
  gmaster: 'Game Master box art',
  laserdisc: 'LaserDisc Arcade box art',
  vpinball: 'Pinball box art',
  'type-x': 'Taito Type X box art',
  pet: 'Commodore PET box art',
  'trs-80': 'TRS-80 box art',
  bbcmicro: 'BBC Micro box art',
  astrocde: 'Bally Astrocade box art',
  atom: 'Acorn Atom box art',
  palm: 'Palm box art',
  amstradcpc: 'Amstrad CPC box art',
  flash: 'Flash box art',
  symbian: 'Symbian box art',
  crvision: 'CreatiVision box art',
  vsmile: 'V.Smile box art',
  ti99: 'TI-99/4A box art',
  vmu: 'Dreamcast VMU box art',
  atarixe: 'Atari XEGS box art',
  zx81: 'ZX81 box art',
  moto: 'Thomson MO5 box art',
  dragon32: 'Dragon 32 box art',
  pocketstation: 'PocketStation box art',
  adam: 'Coleco Adam box art',
  plus4: 'Commodore Plus/4 box art',
  oric: 'Oric box art',
  x1: 'Sharp X1 box art',
  atari800: 'Atari 800 box art',
  snes: 'SNES box art',
  genesis: 'Sega Genesis box art',
  sega32x: 'Sega 32X box art',
  gb: 'Game Boy box art',
  gbc: 'Game Boy Color box art',
  gba: 'Game Boy Advance box art',
  lynx: 'Atari Lynx box art',
  nds: 'Nintendo DS box art',
  n3ds: 'Nintendo 3DS box art',
  gamegear: 'Game Gear box art',
  segacd: 'Sega CD box art',
  tg16: 'TurboGrafx-16 box art',
  tgcd: 'TurboGrafx-CD box art',
  mastersystem: 'Sega Master System box art',
  jaguar: 'Atari Jaguar box art',
  atari7800: 'Atari 7800 box art',
  pico8: 'PICO-8 box art',
  wasm4: 'WASM-4 box art',
  ngage: 'N-Gage box art',
  cdimono1: 'CD-i box art',
  colecovision: 'ColecoVision box art',
  intellivision: 'Intellivision box art',
  odyssey2: 'Odyssey 2 box art',
  gameandwatch: 'Game & Watch box art',
  pokemini: 'Pokémon Mini box art',
  megaduck: 'Mega Duck box art',
  supervision: 'Watara Supervision box art',
  atari2600: 'Atari 2600 box art',
  virtualboy: 'Virtual Boy box art',
  ngpc: 'Neo Geo Pocket Color box art',
  ngp: 'Neo Geo Pocket box art',
  wonderswancolor: 'WonderSwan Color box art',
  wonderswan: 'WonderSwan box art',
  gx4000: 'Amstrad GX4000 box art',
  switch2: 'Nintendo Switch 2 box art',
  ps4: 'PS4 box art',
  psvita: 'PS Vita box art',
  wiiu: 'Wii U box art',
  psx: 'PlayStation box art',
  psp: 'PSP box art',
  model2: 'arcade flyer',
  model3: 'arcade flyer',
  atomiswave: 'arcade flyer',
  naomi: 'arcade flyer',
  naomi2: 'arcade flyer',
  stv: 'arcade flyer',
  cps: 'arcade flyer',
  neogeo: 'Neo Geo box art',
  neogeocd: 'Neo Geo CD box art',
  pcfx: 'PC-FX box art',
  '3do': '3DO box art',
  amigacd32: 'Amiga CD32 box art',
  vectrex: 'Vectrex box art',
  amiga: 'Amiga box art',
  c64: 'Commodore 64 box art',
  dos: 'DOS box art',
  arcade: 'arcade flyer'
}

/** Every app pistonTV knows how to open, in the Apps tab's order. */

/**
 * Home's Favorite Apps until you choose your own: two rows of four on a fresh box, so Home's
 * full from the first boot. The ones not set up yet show a Set up badge (A sets them up).
 * Native programs where there are any (YouTube, Plex, Kodi, Jellyfin), then websites and
 * pistonTV's own.
 */
export const DEFAULT_FAVORITE_APPS = ['youtube', 'netflix', 'plex', 'kodi', 'jellyfin', 'files', 'tubi', 'browser']

function favoriteAppIds(config: Config): string[] {
  return config.favoriteApps ?? DEFAULT_FAVORITE_APPS
}

const RECENTS_TABS: RecentsTab[] = ['home', 'steam', ...CONSOLE_TABS]

/** RetroArch's footer icon (as the RetroArch platforms use in fixtures/home.json). */
const RETROARCH_LOGO = 'fixtures/logos/retroarch.svg'

ipcMain.handle('home:get', async (): Promise<HomeData> => {
  const config = await loadConfig()
  // Claude's playlists kept fresh: made again in the background when due; Home reloads if one changed.
  void freshenGamePlaylists()
    .then((changed) => changed && win && !win.isDestroyed() && win.webContents.send('gamePlaylists:changed'))
    .catch(() => {})
  fillArt()
  const recents = hasSteam(config) ? await loadRecents(config) : []
  // Nothing played yet: the games there are, so the top row isn't bare.
  const yourGames = recents.length ? [] : await loadYourGames(config)
  const favorites = favoriteAppIds(config)
  // Tiles and footer icons from SteamGridDB (see appArt); a tile without one shows its name.
  const art = await appArt()
  const icons = Object.fromEntries(Object.entries(art).flatMap(([id, a]) => (a.icon ? [[id, a.icon]] : [])))
  const allApps = await Promise.all(
    appCatalog(config).map(async (app) => ({
      ...app,
      tile: art[app.id]?.wide ?? app.tile,
      favorite: favorites.includes(app.id),
      state: appState(app.id, (await launchUrl(config, 'app', app.id)) !== null)
    }))
  )
  // The games starred with Y, from every tab (list view's Favorites column), newest star first; those
  // pistonTV can't find now are left out.
  const starred = (await readFavorites()).slice().reverse()
  const favoriteGames = starred.length ? ((await playlistRows(config, [{ id: 'favorites', name: 'Favorites', items: starred }]))[0]?.items ?? []) : []
  // Not set up yet: on Home all the same, its tile badged Set up (A sets it up, AppTile).
  const apps = favorites.flatMap((id) => allApps.filter((app) => app.id === id))
  return {
    recents,
    yourGames,
    favoriteGames,
    apps,
    allApps,
    // Bundled icons win; installed emulators fill in the ones that can't ship (emulatorIcons). A game moved to a
    // RetroArch core shows RetroArch's, keyed by its own id (CardRow looks the id up before the platform).
    platformLogos: {
      ...icons,
      ...(await emulatorIcons(config)),
      ...home.platformLogos,
      ...Object.fromEntries(Object.keys(config.gameEmulators ?? {}).map((id) => [id, RETROARCH_LOGO]))
    },
    recentsLayout: recentsLayout(config, 'home'),
    // Home's Favorite Apps starts as a carousel, as Recents does (Henry 2026-12-09).
    favoritesLayout: config.favoritesLayout ?? 'rows',
    // Home's rows: the playlists set to show there (the rest are in their tabs' left bars).
    playlists: (await playlistRows(config, (await readPlaylists()).filter((p) => showsOn(p, 'home')))).filter((p) => p.items.length)
  }
})
ipcMain.handle('appSetup:install', async (event, id: string) => {
  const config = await loadConfig()
  const app = appCatalog(config).find((a) => a.id === id)
  if (!app) return 'No such app.'
  return setupRun(event.sender, (report) => installForApp(id, app.name, report), 'appSetup:progress')
})
ipcMain.handle('appSetup:addToSteam', async (event, ids: string[]) => {
  const config = await loadConfig()
  return setupRun(
    event.sender,
    async (report) => {
      if (!(await inGamingMode())) throw new Error('Outside Gaming Mode, add apps from the pistonTV setup window (open the AppImage in Desktop Mode).')
      report('Steam is restarting to add them…')
      await addShortcutsWithRestart(config, ids)
    },
    'appSetup:progress'
  )
})
ipcMain.handle('apps:favorite', async (_event, id: string) => {
  const config = await loadConfig()
  if (!appCatalog(config).some((app) => app.id === id)) return false
  const favorites = favoriteAppIds(config)
  const on = !favorites.includes(id)
  await saveConfig({ favoriteApps: on ? [...favorites, id] : favorites.filter((f) => f !== id) })
  return on
})
ipcMain.handle('weather:get', () => getWeather())
ipcMain.handle('location:get', () => locationSettings())
ipcMain.handle('location:search', (_event, query: string) => searchPlaces(query))
ipcMain.handle('location:set', (_event, place: PlaceMatch | null) => setPlace(place))
ipcMain.handle('location:unit', (_event, unit: TemperatureUnit) => setTemperatureUnit(unit))
// Screenshots skip it (STEAMTV_WELCOME=1 shows it, to take one of the tour itself).
/** An app's first moments, when its windows may come and go (see the focus handler). */
const APP_SETTLE_MS = 20_000
/** How long pistonTV must stay in front before an app behind it counts as left. */
const FOCUS_SETTLE_MS = 3000
/** How often to look, while an app pistonTV opened may be running behind it. */
const BEHIND_CHECK_MS = 2500

// Updates: checked a minute after start and every few hours, soon after waking if one's due; see
// updater.ts and shared/updateOffer.ts.
const UPDATE_TICK_MS = 60_000
/** When the last good check was, and the last try. */
let updateChecked = 0
let updateTried = 0
let update: UpdateInfo | null = null
let updateError: string | null = null

async function updateState(): Promise<UpdateState> {
  const config = await loadConfig()
  return { current: app.getVersion(), enabled: canUpdate(config), update, error: updateError, dismissed: config.updateDismissed ?? null, later: config.updateLater ?? null, counted: countsBox(config) }
}

async function checkUpdates(): Promise<UpdateState> {
  const config = await loadConfig()
  if (canUpdate(config)) {
    updateTried = Date.now()
    try {
      update = await checkForUpdate(config)
      updateChecked = Date.now()
      updateError = null
    } catch (err) {
      updateError = err instanceof Error ? err.message : String(err)
    }
    // After every check, not only the one that found it: a Later may have run out since.
    if (update) win?.webContents.send('update:available', await updateState())
  }
  return updateState()
}

ipcMain.handle('update:get', () => updateState())
ipcMain.handle('update:check', () => checkUpdates())
ipcMain.handle('update:later', (_event, version: string) => saveConfig({ updateLater: { version, until: Date.now() + LATER_MS } }))
ipcMain.handle('update:dismiss', (_event, version: string) => saveConfig({ updateDismissed: version }))
// Switched off, an update waiting to be counted is forgotten too.
ipcMain.handle('update:counted', (_event, on: boolean) => saveConfig(on === true ? { countBox: undefined } : { countBox: false, updatedTo: undefined }))
ipcMain.handle('update:install', async (event): Promise<string | null> => {
  if (!update) return 'There is no update to install'
  try {
    await installUpdate(await loadConfig(), update, (percent) => event.sender.send('update:progress', percent))
  } catch (err) {
    return err instanceof Error ? err.message : String(err)
  }
  if (countsBox(await loadConfig())) await saveConfig({ updatedTo: update.version })
  await restartAfterUpdate()
  return null
})

// The box's Flatpaks, approved from Settings → General → Updates; see systemUpdates.ts.
let systemUpdating: Promise<string | null> | null = null
ipcMain.handle('system-updates:list', () => listSystemUpdates())
ipcMain.handle('system-updates:install', (event): Promise<string | null> => {
  systemUpdating ??= installSystemUpdates((line) => event.sender.send('system-updates:progress', line))
    .then(() => null, (err) => (err instanceof Error ? err.message : String(err)))
    .finally(() => (systemUpdating = null))
  return systemUpdating
})

ipcMain.handle('battery:get', () => systemBattery())
ipcMain.handle('system-stats:get', () => systemStats())
ipcMain.handle('clock:get', async () => cleanClockCorners((await loadConfig()).clockCorners))
ipcMain.handle('clock:set', (_event, corners: ClockCorners) => saveConfig({ clockCorners: cleanClockCorners(corners) }))
const THEMES: ThemeId[] = ['pistontv', 'slate', 'ink', 'signal', 'irondude', 'toybox', 'stripes']
ipcMain.handle('theme:get', async (): Promise<{ id: ThemeId; slate: ThemeOptions; ink: InkOptions; signal: SignalOptions; irondude: IronOptions; toybox: ToyOptions; stripes: StripesOptions; views?: Record<string, unknown> }> => {
  const config = await loadConfig()
  // 'graphite', then 'mono', were Slate's names while it was first built (2026-12-09, never released).
  const saved = config.theme === 'graphite' || config.theme === 'mono' ? 'slate' : config.theme
  return { id: saved && THEMES.includes(saved) ? saved : 'pistontv', slate: slateOptions(config.themeOptions?.slate), ink: inkOptions(config.themeOptions?.ink), signal: signalOptions(config.themeOptions?.signal), irondude: ironOptions(config.themeOptions?.irondude), toybox: toyOptions(config.themeOptions?.toybox), stripes: stripesOptions(config.themeOptions?.stripes), views: config.views }
})
ipcMain.handle('theme:setViews', (_event, views: Record<string, unknown>) => (views && typeof views === 'object' ? saveConfig({ views }) : undefined))
ipcMain.handle('theme:set', (_event, id: ThemeId) => (THEMES.includes(id) ? saveConfig({ theme: id }) : undefined))
ipcMain.handle('theme:setSlate', (_event, options: ThemeOptions) =>
  saveConfig((current) => ({ themeOptions: { ...current.themeOptions, slate: slateOptions(options) } }))
)

ipcMain.handle('theme:setInk', (_event, options: InkOptions) => saveConfig((current) => ({ themeOptions: { ...current.themeOptions, ink: inkOptions(options) } })))
ipcMain.handle('theme:setSignal', (_event, options: SignalOptions) => saveConfig((current) => ({ themeOptions: { ...current.themeOptions, signal: signalOptions(options) } })))
ipcMain.handle('theme:setIron', (_event, options: IronOptions) => saveConfig((current) => ({ themeOptions: { ...current.themeOptions, irondude: ironOptions(options) } })))
ipcMain.handle('theme:setToy', (_event, options: ToyOptions) => saveConfig((current) => ({ themeOptions: { ...current.themeOptions, toybox: toyOptions(options) } })))
ipcMain.handle('theme:setStripes', (_event, options: StripesOptions) => saveConfig((current) => ({ themeOptions: { ...current.themeOptions, stripes: stripesOptions(options) } })))

// No intro in screenshot runs (they want the page as it settles).
ipcMain.handle('intro:get', async () => {
  const settings = await introSettings(await loadConfig())
  return screenshot ? { ...settings, url: null } : settings
})
ipcMain.handle('intro:set', (_event, choice: string) => saveConfig({ introVideo: choice }))
ipcMain.handle('intro:add', (_event, path: string) => addIntro(path))
ipcMain.handle('intro:remove', async (_event, file: string) => {
  await removeIntro(file)
  // Removing the one that's chosen puts pistonTV's own back.
  if ((await loadConfig()).introVideo === file) await saveConfig({ introVideo: 'default' })
})
// As pistonTV opens: not straight after Steam played the same intro as its startup movie.
ipcMain.handle('intro:opening', async () => {
  const config = await loadConfig()
  const settings = await introSettings(config)
  if (screenshot || !settings.url) return null
  if (settings.choice === 'default' && (await bootVideoSelected(config)) && (await steamJustStarted())) return null
  return settings.url
})

ipcMain.handle('welcome:seen', async () => !!(await loadConfig()).welcomeSeen || (!!screenshotMode() && !process.env.STEAMTV_WELCOME))
ipcMain.handle('welcome:done', () => saveConfig({ welcomeSeen: true }))
ipcMain.handle('art:search', async (_event, id: string, query?: string) => {
  const { config, game } = await artTarget(id)
  const name = game.artTitle ?? game.title
  const key = config.steamGridDbKey
  return {
    title: game.title,
    webQuery: `${name} ${WEB_QUERY[game.platform] ?? 'cover art'}`,
    // Empty: no search to offer (the public build without a Brave key).
    webSource: config.braveSearchKey ? 'Brave' : EXTRAS ? 'DuckDuckGo' : '',
    libretro: hasLibretroThumbnails(game.platform),
    sgdb: !!key,
    matches: key ? await searchGames(key, query ?? name) : []
  }
})
// Brave's API with a key; otherwise DuckDuckGo, free but unofficial.
ipcMain.handle('art:webSearch', async (_event, query: string) => {
  const config = await loadConfig()
  if (config.braveSearchKey) return searchWebImages(config.braveSearchKey, query)
  if (!EXTRAS) throw new Error('Add a Brave Search API key in Settings → Scraping to search the web.')
  return searchDuckDuckGo(query)
})
ipcMain.handle('art:libretro', async (_event, id: string, query?: string) => {
  const { game } = await artTarget(id)
  return (await libretroCovers(game, query)).map((t) => ({ url: t.url, thumb: t.url, name: t.name }))
})
ipcMain.handle('art:chooseWeb', async (_event, id: string, url: string, thumb?: string) => {
  const { game } = await artTarget(id)
  // Some sites refuse to hand pictures to anything but their own pages: the search's preview will do.
  const cover = await webCover(url).catch((err) => (thumb && thumb !== url ? webCover(thumb) : Promise.reject(err)))
  await savePortrait(game.artKey, cover, url)
  win?.webContents.send('art:updated')
})
ipcMain.handle('art:covers', async (_event, id: string, gameId: number) => gameCovers((await artGame(id)).key, gameId))
ipcMain.handle('art:choose', async (_event, id: string, gameId: number, cover: string) => {
  const { key, game } = await artGame(id)
  await chooseArt(key, game.artKey, gameId, cover)
  win?.webContents.send('art:updated')
})
ipcMain.handle('art:reset', async (_event, id: string) => {
  const { game } = await artTarget(id)
  await resetArt(game.artKey)
  // Look it up again now, rather than at the next tab load.
  fillArt()
  win?.webContents.send('art:updated')
})
ipcMain.handle('setup:status', () => installStatus())
ipcMain.handle('setup:install', (event, options: InstallOptions) => setupRun(event.sender, (report) => install(options, report)))
ipcMain.handle('setup:uninstall', (event) => setupRun(event.sender, uninstall))
ipcMain.handle('setup:gamingMode', () => returnToGamingMode())
ipcMain.handle('setup:damage', async () => ({ ...(await setupDamage()), dismissed: (await loadConfig()).repairDismissed ?? null }))
ipcMain.handle('setup:repair', (_event, password: string) => repairSetup(password))
ipcMain.handle('setup:dismissRepair', (_event, key: string) => saveConfig({ repairDismissed: key }))
/** Tabs with something in them (Apps always has its list). */
async function tabsWithContent(config: Config): Promise<HideableTab[]> {
  const tabs = await availableTabs(config)
  // A combined tab shows once any of its systems would.
  const custom = (config.customTabs ?? []).filter((tab) => tab.systems.some((system) => tabs[system])).map((tab) => tab.id)
  return ['apps', ...(Object.keys(tabs) as LayoutTab[]).filter((tab) => tabs[tab]), ...custom]
}

// What the bar and More show: tabs with something in them, less those switched off, where Settings put them.
// Asked once, synchronously, as the preload starts: the renderer picks its models with it as it loads.
const onSteamDeck = isSteamDeck()
ipcMain.on('device:isSteamDeck', (event) => {
  event.returnValue = onSteamDeck
})

async function arrangedTabs(config: Config): Promise<TabArrangement & { available: HideableTab[] }> {
  const available = await tabsWithContent(config)
  return { ...arrangeTabs(available, config.tabsHidden ?? [], config.tabLayout, config.arcadeSplit, config.tabBar === 'scroll'), available }
}
ipcMain.handle('tabs:available', async (): Promise<TabsShown> => {
  const config = await loadConfig()
  const { bar, more } = await arrangedTabs(config)
  // A scrolling bar has them all: there's no More for any to be in.
  const scroll = config.tabBar === 'scroll'
  return { bar: scroll ? [...bar, ...more] : bar, more: scroll ? [] : more, custom: config.customTabs ?? [], scroll }
})
// Settings → Tabs lists the tabs with something in them: where each sits, and those off (in bar order).
// A tab that fits in neither the bar nor More is listed as off too, so it can be swapped in.
ipcMain.handle('tabs:settings', async () => {
  const config = await loadConfig()
  const { bar, more, available } = await arrangedTabs(config)
  const placed = new Set([...bar, ...more])
  const custom = config.customTabs ?? []
  const off = [...TAB_LIST.map((t) => t.id), ...custom.map((t) => t.id)].filter((t) => t !== 'home' && available.includes(t) && !placed.has(t))
  return { bar, more, off, custom, scroll: config.tabBar === 'scroll', arcade: { split: !!config.arcadeSplit, boards: available.some(isBoardTab) } }
})
ipcMain.handle('tabs:setScroll', (_event, on: boolean) => saveConfig({ tabBar: on === true ? 'scroll' : undefined }))
// The systems a combined tab can gather: those with games and their emulator, in the bar's order.
ipcMain.handle('tabs:systems', async (): Promise<TabSystem[]> => {
  const config = await loadConfig()
  const [counts, tabs] = await Promise.all([consoleCounts(config), availableTabs(config)])
  const games = new Map(CONSOLE_TABS.map((tab, i) => [tab as string, counts[i]]))
  return TAB_LIST.flatMap(({ id }) => {
    const count = games.get(id) ?? 0
    return count > 0 && tabs[id as ConsoleTab] ? [{ tab: id as ConsoleTab, games: count }] : []
  })
})
ipcMain.handle('tabs:saveCustom', async (_event, draft: CustomTabDraft): Promise<CustomTabId> => {
  const shown = await arrangedTabs(await loadConfig())
  let id = draft.id
  await saveConfig((config) => {
    const saved = config.customTabs ?? []
    if (id && !saved.some((tab) => tab.id === id)) throw new Error('That tab has been deleted.')
    id ??= newCustomId(saved)
    return withCustomTab(config, { id, ...cleanDraft(draft, CONSOLE_TABS) }, { bar: shown.bar, more: shown.more })
  })
  return id!
})
ipcMain.handle('tabs:deleteCustom', async (_event, id: CustomTabId) => {
  await saveConfig((config) => withoutCustomTab(config, id))
  await forgetPlace(id)
})
ipcMain.handle('tabs:splitArcade', (_event, on: boolean) => saveConfig((config) => withSplitArcade(config, on === true)))
ipcMain.handle('tabs:arcadeExtras', async (): Promise<ArcadeExtra[]> => (await loadConfig()).arcadeExtras ?? [])
ipcMain.handle('tabs:setArcadeExtras', (_event, extras: ArcadeExtra[]) => saveConfig({ arcadeExtras: ARCADE_EXTRAS.filter((tab) => Array.isArray(extras) && extras.includes(tab)) }))
ipcMain.handle('tabs:ofGame', async (_event, id: string): Promise<AnyTab[]> => {
  const config = await loadConfig()
  const own = gameTab(id)
  if (!own) return []
  const tabs: AnyTab[] = [own]
  // Which board a Capcom set's for isn't in its id: from a shared folder, only MAME's list says.
  const board = own === 'arcade' ? (await arcadeGames(config)).find((game) => game.id === id) : undefined
  const list = board && arcadeList(board)
  if (list) tabs.push(boardTab(list))
  if ((config.arcadeExtras as string[] | undefined)?.includes(own)) tabs.push('arcade')
  // A combined tab with Arcade in it has its boards' games, not what Arcade gathers besides.
  return [...tabs, ...gathering(config, tabs.filter((tab) => tab !== 'arcade' || own === 'arcade'))]
})
ipcMain.handle('tabs:set', async (_event, arrangement: TabArrangement, off: HideableTab[]) => {
  // Tabs with nothing in them aren't listed, so keep where they were for when they have games.
  const listed = new Set([...arrangement.bar, ...arrangement.more, ...off])
  const kept = (tabs: HideableTab[] | undefined): HideableTab[] => (tabs ?? []).filter((t) => !listed.has(t))
  await saveConfig((config) => ({
    tabLayout: { bar: [...arrangement.bar, ...kept(config.tabLayout?.bar)], more: [...arrangement.more, ...kept(config.tabLayout?.more)] },
    tabsHidden: [...off, ...kept(config.tabsHidden)]
  }))
})
ipcMain.handle('sun:get', async (): Promise<SunTimes | null> => {
  const location = await getLocation()
  return location ? sunTimes(new Date(), location.latitude, location.longitude) : null
})
ipcMain.handle('launch', async (_event, kind: LaunchKind, id: string, name?: string) => {
  // Netflix, Twitch: a Chrome that has closed since pistonTV started gets the extension's newest version now.
  if (kind === 'app' && EXTENSION_SITES.includes(id)) await stageNetflixExtension().catch((err) => logInput(`netflix extension: ${err}`))
  // The streaming websites' Chrome: its flags (sound without a click first) in place before it starts.
  if (kind === 'app') await ensureChromeFlags().catch((err) => logInput(`chrome flags: ${err}`))
  // And its on-screen keyboard, if Chrome was installed since pistonTV started.
  if (kind === 'app') await ensureChromeKeyboard(logInput).catch((err) => logInput(`chrome keyboard: ${err}`))
  if (name) launchTitles.set(kind === 'app' ? `app:${id}` : id, name)
  // A model on this machine makes room in the graphics memory; the game doesn't wait for it.
  const model = await localServer()
  if (model && runsHere(model)) void unloadModel(model).catch((err) => logInput(`local model: ${err}`))
  return launch(await loadConfig(), kind, id, name)
})

ipcMain.handle('settings:get', async (): Promise<Settings> => {
  const config = await loadConfig()
  return {
    favoritesLayout: config.favoritesLayout ?? 'rows',
    recentsLayouts: Object.fromEntries(RECENTS_TABS.map((tab) => [tab, recentsLayout(config, tab)])) as Record<RecentsTab, SteamLayout>,
    musicTracks: await musicTracks(config),
    // The Music tab's playlists (background music's moved there), as background choices.
    playlists: (await musicPlaylists()).map((p) => ({ id: p.id, name: p.name, files: p.songs.map((s) => s.path), shuffle: false })),
    ...musicChoices(config),
    musicVolume: config.musicVolume ?? 'medium',
    musicLevel: clampLevel(config.musicLevel ?? LEVEL_FROM_VOLUME[config.musicVolume ?? 'medium']),
    ambienceVolume: config.ambienceVolume ?? 'medium',
    ambienceLevel: clampLevel(config.ambienceLevel ?? LEVEL_FROM_VOLUME[config.ambienceVolume ?? 'medium']),
    // Starburst was replaced by Lightspeed (2026-12-13).
    // Starburst was renamed Lightspeed; Arches was taken out (Henry 2026-12-19): a saved one shows All.
    musicVisualizer: (config.musicVisualizer as string) === 'starburst' ? 'lightspeed' : (config.musicVisualizer as string) === 'arches' ? 'both' : config.musicVisualizer ?? 'both',
    // 'little' (a smaller dance) is gone: it reads as Dance.
    musicCoverMotion: (config.musicCoverMotion as string) === 'little' ? 'lots' : config.musicCoverMotion ?? 'cycle',
    musicVisualizerPower: config.musicVisualizerPower ?? 'fast',
    backdrop: (await backdropChoice(config)).style,
    homeBackdrop: (await ownBackdropChoice(config, config.homeBackdrop))?.style ?? null,
    // A tab's backdrop that's since been removed is left out: the tab follows the main backdrop.
    tabBackdrops: Object.fromEntries(
      (await ownTabBackdrops(config)).map(([tab, choice]) => [tab, choice.style] as const)
    ),
    backdropFile: customBackdropFile(config, await customBackdrops()),
    backdropShuffleOff: config.backdropShuffleOff ?? [],
    customBackdrops: await customBackdrops(),
    backdropTime: config.backdropTime ?? 'auto',
    driftSpeed: driftSpeed(config),
    tunnelColors: config.tunnelColors ?? 'nebula',
    dotWaveColor: config.dotWaveColor ?? 'grey',
    dotWaveSpeed: config.dotWaveSpeed ?? 'gentle',
    hexFieldColor: hexFieldColor(config), diamondColor: diamondColor(config), studioColor: studioColor(config), driftColor: driftColor(config),
    consoleBackdropQuality: config.consoleBackdropQuality ?? 'high',
    spinningConsoles: config.spinningConsoles ?? true,
    studioMotion: config.studioMotion ?? true,
    backdropQuality: config.backdropQuality ?? 'full',
    panelEffects: config.panelEffects ?? 'full',
    performanceDetected: config.performanceDetected ?? null,
    musicFolder: musicFolder(config).replace(homedir(), '~'),
    sleepOnControllerOff: config.sleepOnControllerOff ?? false,
    sleepWarning: config.sleepWarning ?? true,
    steamTrailers: config.steamTrailers ?? true,
    videoHdr: config.videoHdr === true,
    passthrough: config.passthrough === true,
    controls: resolveControls(config.controls),
    subtitleStyle: subtitleStyleOf(config.subtitleStyle),
    combos: resolveCombos(config.combos),
    keys: resolveKeys(config.keys),
    screensaverDelay: config.screensaverDelay ?? DEFAULT_SCREENSAVER_DELAY,
    screensaverStyle: screensaverStyle(config),
    museumShows: config.museumShows ?? 'all',
    screensaverClock: config.screensaverClock ?? 'moving',
    screensaverDetails: config.screensaverDetails ?? true,
    screensaverSources: screensaverSources(config),
    screensaverFolder: screensaverFolder(config).replace(homedir(), '~'),
    steamGridDbKeyHint: config.steamGridDbKey ? config.steamGridDbKey.slice(-4) : null,
    // Screenshots skip it, as they skip the welcome tour.
    steamGridDbAsked: !!config.steamGridDbAsked || (!!screenshotMode() && !process.env.STEAMTV_WELCOME),
    braveSearchKeyHint: config.braveSearchKey ? config.braveSearchKey.slice(-4) : null
  }
})
async function steamTab(): Promise<LibraryTab> {
  await adoptSteamFavorites(await loadConfig()).catch(() => {})
  const config = await loadConfig()
  fillArt()
  // The left bar's Genres and Years are off for now, so Steam's store isn't asked for them
  // (fillStoreFacts with steamAppIds, in library/steamStore.ts, fills them a game at a time).
  return loadSteamTab(config)
}
/** Tabs that also look for missing art each time they're opened; the rest leave it to Home. */
const ART_ON_OPENING: AnyTab[] = ['switch', 'ps2', 'ps3', 'xbox', 'xbox360', 'gamecube', 'wii', 'dreamcast', 'arcade']
/** A games tab's lists: Steam's, a console's or a combined tab's. */
ipcMain.handle('tab:get', async (_event, tab: AnyTab): Promise<LibraryTab> => {
  if (tab === 'steam') return steamTab()
  if (isCustomTab(tab)) return loadCustomTab(await loadConfig(), tab)
  if (!CONSOLE_TABS.includes(tab as ConsoleTab)) throw new Error(`No games tab called ${String(tab)}`)
  if (ART_ON_OPENING.includes(tab)) fillArt()
  return loadConsoleTab(await loadConfig(), tab as ConsoleTab)
})
ipcMain.handle('settings:favoritesLayout', (_event, layout: SteamLayout) => saveConfig({ favoritesLayout: layout }))
ipcMain.handle('settings:recentsLayout', async (_event, tab: RecentsTab, layout: SteamLayout) => {
  await saveConfig((config) => ({ recentsLayouts: { ...config.recentsLayouts, [tab]: layout } }))
})
ipcMain.handle('settings:braveSearchKey', (_event, key: string) => saveConfig({ braveSearchKey: key.trim() || undefined }))
ipcMain.handle('settings:steamGridDbAsked', () => saveConfig({ steamGridDbAsked: true }))
ipcMain.handle('settings:steamGridDbKey', async (_event, key: string) => {
  await saveConfig({ steamGridDbKey: key.trim() || undefined })
  fillArt()
})

ipcMain.handle('settings:music', async (_event, kind: MusicKind, choice: string | null) => {
  // Saving either layer settles both, so an old rain-as-music choice doesn't come back.
  return saveConfig((config) => {
    const choices = { ...musicChoices(config), [kind]: choice }
    return { music: choices.music ?? undefined, ambience: choices.ambience ?? '' }
  })
})
ipcMain.handle('settings:playlists', async (_event, lists: Playlist[]) => {
  await saveConfig((config) => {
    // Deleting the playlist that's playing stops the music rather than leaving a choice that plays nothing.
    const playing = config.music?.startsWith(PLAYLIST) && !lists.some((p) => PLAYLIST + p.id === config.music)
    return { playlists: lists, builtinPlaylists: BUILT_IN_PLAYLIST_IDS, ...(playing ? { music: undefined } : {}) }
  })
})
ipcMain.handle('settings:subtitleStyle', (_event, style: SubtitleStyle) => saveConfig({ subtitleStyle: subtitleStyleOf(style) }))
ipcMain.handle('settings:musicVisualizer', (_event, look: VisualizerLook) => saveConfig({ musicVisualizer: look }))
ipcMain.handle('settings:musicCoverMotion', (_event, motion: CoverMotion) => saveConfig({ musicCoverMotion: motion }))
ipcMain.handle('settings:musicVisualizerPower', (_event, power: VisualizerPower) => saveConfig({ musicVisualizerPower: power }))
ipcMain.handle('settings:musicLevel', (_event, level: number) => saveConfig({ musicLevel: clampLevel(Number(level)) }))
ipcMain.handle('settings:ambienceLevel', (_event, level: number) => saveConfig({ ambienceLevel: clampLevel(Number(level)) }))
ipcMain.handle('settings:musicVolume', (_event, kind: MusicKind, volume: MusicVolume) =>
  saveConfig(kind === 'music' ? { musicVolume: volume } : { ambienceVolume: volume })
)
// Adding your own: the browser leaves out pistonTV's own folders (files there are already in).
ipcMain.handle('files:browse', async (_event, dir: string | null, kind: BrowseKind) =>
  browseFiles(dir, kind, kind === 'all' ? [] : [musicFolder(await loadConfig()), BACKDROP_FOLDER, INTRO_FOLDER])
)
ipcMain.handle('files:open', (_event, path: string) => openFile(path))
ipcMain.handle('music:places', () => {
  // Opening the app: start walking the places' names now, for search and Claude, and read new songs' tags into the index.
  void warmMusicIndex().catch(() => {})
  void freshenMusic()
  return musicPlaces()
})
ipcMain.handle('music:albums', () => libraryAlbums())
ipcMain.handle('music:albumSongs', (_event, id: string) => albumSongs(String(id)))
ipcMain.handle('music:indexStatus', () => musicIndexStatus())
ipcMain.handle('music:favorites', () => musicFavorites())
ipcMain.handle('music:toggleSong', (_event, path: string) => toggleFavoriteSong(String(path)))
ipcMain.handle('music:toggleAlbum', (_event, id: string) => toggleFavoriteAlbum(String(id)))
// Artists' photos for the Music tab: the ones known now, and each found later as it arrives.
ipcMain.handle('music:artistPhotos', (_event, names: string[]) =>
  artistPhotos(Array.isArray(names) ? names.map(String) : [], (name, url) => win?.webContents.send('music:artist-photo', name, url))
)
// The Music tab's Customize choices, and the albums hidden from it.
ipcMain.handle('music:tabOptions', async () => {
  const config = await loadConfig()
  return { sleeves: !!config.musicTab?.sleeves, showHidden: !!config.musicTab?.showHidden, hidden: config.musicHiddenAlbums ?? [] }
})
ipcMain.handle('music:setTabOption', (_event, key: 'sleeves' | 'showHidden', on: boolean) =>
  key === 'sleeves' || key === 'showHidden' ? saveConfig((config) => ({ musicTab: { ...config.musicTab, [key]: !!on } })) : undefined
)
ipcMain.handle('music:setHidden', (_event, id: string, hidden: boolean) =>
  saveConfig((config) => {
    const rest = (config.musicHiddenAlbums ?? []).filter((h) => h !== String(id))
    return { musicHiddenAlbums: hidden ? [...rest, String(id)] : rest }
  })
)
// Radio and the background station: Claude Code on the box, and music of your own to choose from.
ipcMain.handle('music:claudeReady', async () => (await assistantReady()) && (await hasOwnMusic()))
ipcMain.handle('music:toggleDislike', (_event, path: string) => toggleDislike(String(path)))
ipcMain.handle('music:disliked', () => dislikedPaths())
ipcMain.handle('music:playlists', () => musicPlaylists())
// Songs by path, for the screens (background music's, Turn it up): from the index (the included
// ones too), else their tags; an older background choice's file is relative to the music folder.
ipcMain.handle('music:songs', async (_event, paths: string[]) => {
  const folder = musicFolder(await loadConfig())
  return Promise.all(
    (Array.isArray(paths) ? paths.map(String) : []).map(async (p) => {
      const path = p.startsWith('builtin:') || p.startsWith('/') ? p : join(folder, p)
      return indexedSong(path) ?? (await readTags(path).catch(() => ({ path, title: path.split('/').pop() ?? path })))
    })
  )
})
ipcMain.handle('music:loudness', async (_event, path: string) => {
  const lufs = await songLoudness(String(path))
  return lufs === null ? null : loudnessGain(lufs)
})
ipcMain.handle('music:groove', (_event, path: string) => songGrooveMeasured(String(path)))
ipcMain.handle('music:sources', async () => {
  const out = await excludedPlaces()
  const places = await Promise.all((await musicPlaces()).map(async (p) => ({ ...p, included: !out.has(resolve(p.path)), ...(await placeCounts(resolve(p.path))) })))
  // Media servers signed in to, with the music their last scan gave.
  const servers = (await serverMusic()).map((s) => ({ name: s.name, path: `media:${s.key}`, kind: 'server' as const, included: !out.has(`media:${s.key}`), songs: s.songs, albums: s.albums, libraries: s.libraries }))
  return [...places, ...servers]
})
ipcMain.handle('music:includePlace', async (_event, path: string, on: boolean) => {
  await includePlace(String(path), on === true)
  void scanMusic().catch(() => {})
})
ipcMain.handle('music:copy', async (_event, path: string) => {
  const to = await copyMusic(String(path))
  void scanMusic().catch(() => {})
  return to
})
ipcMain.handle('music:rescan', () => void scanMusic().catch(() => {}))
// Network shares signed in to from pistonTV (rclone, no root): find a computer's shares, add one, remove one.
ipcMain.handle('shares:list', () => listShares())
ipcMain.handle('shares:find', (_event, s: ShareSignIn) => findShares({ host: String(s.host), user: String(s.user), password: String(s.password) }, logInput))
ipcMain.handle('shares:add', async (_event, s: ShareSignIn & { share: string; video?: boolean }) => {
  const name = await addShare({ host: String(s.host), user: String(s.user), password: String(s.password), share: String(s.share) }, logInput)
  void scanMusic().catch(() => {})
  // Added for videos (onboarding, Video sources): its folder goes in the Video tab too.
  if (s.video) {
    await localVideos.addFolder(join(NETWORK_DIR, name))
    tabsCache = null
  }
  return name
})
ipcMain.handle('shares:remove', async (_event, name: string) => {
  await removeShare(String(name), logInput)
  void scanMusic().catch(() => {})
})
// Send from your phone: the page runs while its screen is open; songs received are read in a moment after the last.
let phoneScan: NodeJS.Timeout | null = null
ipcMain.on('music:phone', (event, on: boolean) => {
  if (!on) return stopPhoneUpload()
  startPhoneUpload((state) => {
    if (!event.sender.isDestroyed()) event.sender.send('music:phone', state)
    if (state.phase !== 'received') return
    if (phoneScan) clearTimeout(phoneScan)
    phoneScan = setTimeout(() => void scanMusic().catch(() => {}), 3000)
  })
})
ipcMain.handle('music:createPlaylist', (_event, name: string, paths: string[], source?: { seed?: string; request?: string }) =>
  createMusicPlaylist(String(name), Array.isArray(paths) ? paths.map(String) : [], source && { seed: source.seed && String(source.seed), request: source.request && String(source.request) })
)
ipcMain.handle('music:addToPlaylist', (_event, id: string, paths: string[]) => addToPlaylist(String(id), Array.isArray(paths) ? paths.map(String) : []))
ipcMain.handle('music:removeFromPlaylist', (_event, id: string, path: string) => removeFromPlaylist(String(id), String(path)))
ipcMain.handle('music:moveInPlaylist', (_event, id: string, from: number, to: number) => moveInPlaylist(String(id), Number(from), Number(to)))
ipcMain.handle('music:changePlaylist', (_event, id: string, change: { name?: string; home?: boolean; fresh?: boolean }) =>
  changePlaylist(String(id), { name: typeof change?.name === 'string' ? change.name : undefined, home: typeof change?.home === 'boolean' ? change.home : undefined, fresh: typeof change?.fresh === 'boolean' ? change.fresh : undefined })
)
ipcMain.handle('music:deletePlaylist', (_event, id: string) => deleteMusicPlaylist(String(id)))
ipcMain.handle('music:exportPlaylist', (_event, id: string) => exportPlaylist(String(id)))
// Keep it fresh: a station's made again from its song, Claude's from its request.
ipcMain.handle('music:freshenPlaylist', (_event, id: string, now?: boolean) =>
  freshenPlaylist(
    String(id),
    async (source) => {
      if (source.seed) return (await musicRadio(source.seed))?.map((s) => s.path) ?? null
      if (source.request) return (await claudePlaylist(source.request))?.songs.map((s) => s.path) ?? null
      return null
    },
    now === true
  )
)
ipcMain.handle('music:radio', (_event, path: string) => musicRadio(String(path)))
ipcMain.handle('music:browse', (_event, dir: string) => browseMusic(dir))
ipcMain.handle('music:tags', (_event, paths: string[]) => musicTags(paths))
ipcMain.handle('music:folders', (_event, paths: string[]) => musicFolders(paths))
ipcMain.handle('music:search', (_event, query: string) => searchMusic(String(query)))
ipcMain.handle('music:ask', (_event, heard: string) => askMusic(String(heard)))
ipcMain.handle('files:paste', (event, source: string, folder: string, move: boolean) =>
  pasteFile(source, folder, move, (percent) => {
    if (!event.sender.isDestroyed()) event.sender.send('files:pasteProgress', percent)
  })
)
ipcMain.handle('backdrops:add', (_event, path: string) => addBackdrop(path))
ipcMain.handle('backdrops:remove', (_event, file: string) => removeBackdrop(file))
ipcMain.handle('backdrops:shuffleOff', (_event, files: string[]) => saveConfig({ backdropShuffleOff: files }))
ipcMain.handle('music:add', async (_event, path: string, kind: MusicKind) => importMusic(await loadConfig(), path, kind))
ipcMain.handle('settings:backdropTime', (_event, time: BackdropTime) => saveConfig({ backdropTime: time }))
ipcMain.handle('settings:backdrop', (_event, style: BackdropStyle, file?: string) => saveConfig(file ? { backdrop: style, backdropFile: file } : { backdrop: style }))
ipcMain.handle('settings:homeBackdrop', (_event, style: BackdropStyle | null) => saveConfig({ homeBackdrop: style ?? undefined }))
ipcMain.handle('settings:tabBackdrop', (_event, tab: string, style: BackdropStyle | null) =>
  saveConfig((current) => {
    const tabs = { ...current.tabBackdrops }
    if (style) tabs[tab] = style
    else delete tabs[tab]
    return { tabBackdrops: tabs }
  })
)
ipcMain.handle('settings:driftSpeed', (_event, speed: 'slow' | 'gentle' | 'lively') => saveConfig({ driftSpeed: speed }))
ipcMain.handle('settings:tunnelColors', (_event, colors: 'nebula' | 'starlight' | 'ice' | 'ember') => saveConfig({ tunnelColors: colors }))
ipcMain.handle('settings:diamondColor', (_event, color: 'pistontv' | 'white' | 'ice' | 'violet' | 'holo') => saveConfig({ diamondColor: color }))
ipcMain.handle('settings:driftColor', (_event, color: NonNullable<Config['driftColor']>) => (DRIFT_COLORS.some((c) => c.id === color) ? saveConfig({ driftColor: color }) : undefined))
ipcMain.handle('settings:studioColor', (_event, color: NonNullable<Config['studioColor']>) => (STUDIO_COLORS.some((c) => c.id === color) ? saveConfig({ studioColor: color }) : undefined))
ipcMain.handle('settings:hexFieldColor', (_event, color: 'vaportv' | 'ocean' | 'violet' | 'emerald' | 'graphite') => saveConfig({ hexFieldColor: color }))
ipcMain.handle('settings:dotWave', (_event, options: { color?: 'grey' | 'orange' | 'cyan' | 'violet'; speed?: 'still' | 'slow' | 'gentle' | 'lively' }) =>
  saveConfig({ ...(options.color && { dotWaveColor: options.color }), ...(options.speed && { dotWaveSpeed: options.speed }) })
)
ipcMain.handle('settings:consoleBackdropQuality', (_event, quality: ConsoleBackdropQuality) => saveConfig({ consoleBackdropQuality: quality }))
ipcMain.handle('settings:spinningConsoles', (_event, on: boolean) => saveConfig({ spinningConsoles: on }))
ipcMain.handle('settings:studioMotion', (_event, on: boolean) => saveConfig({ studioMotion: on }))
ipcMain.handle('settings:backdropQuality', (_event, quality: BackdropQuality) => saveConfig({ backdropQuality: quality }))
ipcMain.handle('settings:panelEffects', (_event, effects: PanelEffects) => saveConfig({ panelEffects: effects }))
ipcMain.handle('settings:performancePreset', (_event, tier: PerformanceTier) => saveConfig({ ...PRESETS[tier] }))
ipcMain.handle('backdrop:get', async () => {
  const config = await loadConfig()
  const main = await backdropChoice(config)
  const home = await ownBackdropChoice(config, config.homeBackdrop)
  const tabs = await ownTabBackdrops(config)
  const custom = main.custom ?? home?.custom ?? tabs.find(([, t]) => t.custom)?.[1].custom ?? null
  return { style: main.style, homeStyle: home?.style ?? null, tabStyles: Object.fromEntries(tabs.map(([tab, t]) => [tab, t.style])), custom, time: config.backdropTime ?? 'auto', driftSpeed: driftSpeed(config), tunnelColors: config.tunnelColors ?? 'nebula', dotWaveColor: config.dotWaveColor ?? 'grey', dotWaveSpeed: config.dotWaveSpeed ?? 'gentle', hexFieldColor: hexFieldColor(config), diamondColor: diamondColor(config), studioColor: studioColor(config), driftColor: driftColor(config), consoleBackdropQuality: config.consoleBackdropQuality ?? 'high' }
})
ipcMain.handle('music:get', async () => {
  const config = await loadConfig()
  return currentMusic(config, await musicPlaylists(), await backgroundSongs(musicChoices(config).music).catch(() => null))
})
ipcMain.handle('music:trackUrl', async (_event, file: string) => trackUrl(await loadConfig(), file))
ipcMain.handle('screensaver:get', async () => {
  const config = await loadConfig()
  return screensaverData(config, () => tabsWithContent(config))
})
ipcMain.handle('screensaver:photoTaken', async (_event, url: string) => photoTaken(await loadConfig(), url))
ipcMain.handle('settings:sleepOnControllerOff', (_event, on: boolean) => saveConfig({ sleepOnControllerOff: on }))
ipcMain.handle('settings:controls', (_event, controls: Controls) => saveConfig({ controls: resolveControls(controls) }))
ipcMain.handle('settings:keys', (_event, keys: KeyBinds) => saveConfig({ keys: resolveKeys(keys) }))
ipcMain.handle('settings:combos', async (_event, combos: Combos) => {
  closeCombo = resolveCombos(combos).closeApp
  await saveConfig({ combos: resolveCombos(combos) })
})
/** The close combo's buttons, for the watcher over games (hotkey.ts): kept current as Settings changes it. */
let closeCombo = DEFAULT_COMBOS.closeApp
void loadConfig().then((config) => (closeCombo = resolveCombos(config.combos).closeApp))
ipcMain.handle('settings:sleepWarning', (_event, on: boolean) => saveConfig({ sleepWarning: on }))
ipcMain.handle('settings:videoHdr', async (_event, on: boolean) => {
  if (on) {
    await installFlatpak(MPV, 'mpv', () => undefined)
    await installHdrLayer(MPV)
  }
  await saveConfig({ videoHdr: on })
})
ipcMain.handle('hdr:screen', () => hdrScreen())
ipcMain.handle('passthrough:get', () => passthroughState())
ipcMain.handle('passthrough:set', (_event, on: boolean) => saveConfig({ passthrough: on || undefined }))
ipcMain.handle('surround:get', () => surroundState())
ipcMain.handle('surround:set', async (_event, on: boolean) => {
  const now = await setSurround(on)
  logInput(`surround sound: asked ${on ? 'on' : 'off'}, now ${now}`)
  // Off is how SteamOS has it: nothing to keep putting back.
  if (now !== 'none') await saveConfig({ surround: now === 'on' || undefined })
  return now
})
ipcMain.handle('settings:steamTrailers', async (_event, on: boolean) => {
  await saveConfig({ steamTrailers: on })
  if (!on) stopSteamTrailers()
})
ipcMain.handle('settings:screensaverStyle', (_event, style: ScreensaverStyle) => saveConfig({ screensaverStyle: style }))
ipcMain.handle('settings:museumShows', (_event, shows: MuseumShows) => saveConfig({ museumShows: shows }))
ipcMain.handle('settings:screensaverClock', (_event, spot: ScreensaverClockSpot) => saveConfig({ screensaverClock: spot }))
ipcMain.handle('settings:screensaverDetails', (_event, on: boolean) => saveConfig({ screensaverDetails: on }))
ipcMain.handle('settings:screensaverSources', (_event, sources: ScreensaverSources) => saveConfig({ screensaverSources: sources }))
ipcMain.handle('settings:screensaverDelay', (_event, minutes: number) => saveConfig({ screensaverDelay: minutes }))
ipcMain.handle('gphotos:status', async () => googlePhotosStatus(await loadConfig()))
ipcMain.handle('gphotos:signIn', async () => {
  const ok = await googleSignIn()
  // The sign-in window had the screen; bring pistonTV back to the front.
  win?.focus()
  if (ok) void syncDrive()
  return ok
})
// Signing out takes Google's photos off the TV too: picked ones and the Drive folder's.
ipcMain.handle('gphotos:signOut', async () => {
  const revoked = await googleSignOut()
  await forgetDrive()
  await clearPhotos()
  return revoked
})
ipcMain.handle('gphotos:pick', (event) =>
  startPick((progress) => {
    if (!event.sender.isDestroyed()) event.sender.send('gphotos:progress', progress)
  }).catch((err: unknown) => ({ error: err instanceof Error ? err.message : String(err) }))
)
ipcMain.handle('gphotos:cancel', () => cancelPick())
ipcMain.handle('gphotos:clear', () => clearPhotos())
ipcMain.handle('wifi:status', () => wifiStatus())
ipcMain.handle('wifi:enabled', (_event, on: boolean) => setWifiEnabled(on))
ipcMain.handle('wifi:rescan', () => rescanWifi())
ipcMain.handle('wifi:connect', (_event, ssid: string, password?: string) => connectWifi(ssid, password))
ipcMain.handle('wifi:forget', (_event, ssid: string) => forgetWifi(ssid))
ipcMain.handle('tv:status', () => tvStatus())
ipcMain.handle('tv:find', () => searchTvs())
ipcMain.handle('tv:check', (_event, address: string) => checkTv(address))
ipcMain.handle('tv:add', (_event, id: string) => addTv(id))
ipcMain.handle('tv:finish', (_event, pin: string) => finishTv(pin))
ipcMain.handle('tv:set', (_event, patch: TvPatch) => setTv(patch))
ipcMain.handle('tv:test', () => testTv())
ipcMain.handle('tv:forget', () => forgetTv())
ipcMain.handle('bluetooth:status', () => bluetoothStatus())
ipcMain.handle('bluetooth:power', (_event, on: boolean) => setBluetoothPowered(on))
ipcMain.handle('bluetooth:find', () => findBluetoothDevices())
ipcMain.handle('bluetooth:pair', (_event, address: string) => pairBluetooth(address))
ipcMain.handle('bluetooth:connect', (_event, address: string) => connectBluetooth(address))
ipcMain.handle('bluetooth:disconnect', (_event, address: string) => disconnectBluetooth(address))
ipcMain.handle('bluetooth:forget', (_event, address: string) => forgetBluetooth(address))
ipcMain.handle('gdrive:status', () => driveStatus())
ipcMain.handle('gdrive:folders', () => driveFolders())
ipcMain.handle('gdrive:choose', (_event, folder: DriveFolder | null) => chooseDriveFolder(folder))
ipcMain.handle('gdrive:syncNow', () => syncDrive())

// Missing art downloads in the background; the page reloads its tab as it arrives.
// Every few seconds at most: each reload reads the whole library again, and on a first run covers
// for every console arrive at once.
const ART_RELOAD_MS = 4000
const artArrived = throttled(() => win && !win.isDestroyed() && win.webContents.send('art:updated'), ART_RELOAD_MS)
function fillArt(): void {
  loadConfig().then((config) =>
    {
      const updated = artArrived
      for (const tab of CONSOLE_TABS) SYSTEMS[tab].fillArt?.(config, updated)
      fillEmulatedArt('services', config.steamGridDbKey, async () => serviceArtGames(), updated)
      fillShortcutArt(config, updated)
      fillSteamStoreArt(config, updated)
      if (!screenshotMode()) scrapeLibrary()
    }
  )
}

ipcMain.handle('favorite:toggle', (_event, id: string) => toggleFavorite(id))
ipcMain.handle('recents:remove', async (_event, id: string) => {
  await removeFromRecents(id)
  // The tabs and Home reload as they do when art arrives.
  if (win && !win.isDestroyed()) win.webContents.send('art:updated')
})
// Select on a console game: its name, emulator and deleting it (art has its own window).
ipcMain.handle('gamePlaylists:list', async () => playlistRows(await loadConfig(), await readPlaylists()))
// Media servers (Home's Continue watching, and its player).
ipcMain.handle('media:accounts', () => media.listAccounts())
ipcMain.handle('media:discover', () => media.discover())
ipcMain.on('media:warmImages', (_event, addresses: unknown) => {
  if (Array.isArray(addresses)) void media.warmImages(addresses.filter((a): a is string => typeof a === 'string').slice(0, 600))
})
ipcMain.handle('media:check', (_event, address: string) => media.checkServer(address))
// Signing in to the first server, or out of the last, brings the Media tab or takes it away.
ipcMain.handle('media:signIn', async (_event, server: MediaServer, user: string, password: string) => {
  const accounts = await media.signIn(server, user, password)
  tabsCache = null
  return accounts
})
ipcMain.handle('media:signOut', async (_event, key: string) => {
  const accounts = await media.signOut(key)
  tabsCache = null
  return accounts
})
// Folders of your own videos (Video tab → Customize → Sources): adding the first brings the tab.
ipcMain.handle('media:localFolders', () => localVideos.folders())
ipcMain.handle('media:addLocalFolder', async (_event, path: string) => {
  const folders = await localVideos.addFolder(path)
  tabsCache = null
  return folders
})
ipcMain.handle('media:removeLocalFolder', async (_event, path: string) => {
  const folders = await localVideos.removeFolder(path)
  tabsCache = null
  return folders
})
ipcMain.handle('media:rescanLocal', async () => {
  await localVideos.scanned(true)
  tabsCache = null
  return localVideos.folders()
})
ipcMain.handle('media:resume', () => media.resume())
ipcMain.handle('media:lists', () => media.lists())
ipcMain.handle('media:libraries', () => media.libraries())
ipcMain.handle('media:catalog', () => media.catalog())
ipcMain.handle('media:show', (_event, source: string, seriesId: string) => media.show(source, seriesId))
ipcMain.handle('media:details', (_event, source: string, id: string) => media.details(source, id))
ipcMain.handle('media:setFavorite', (_event, source: string, id: string, on: boolean) => media.setFavorite(source, id, on))
ipcMain.handle('media:setWatched', (_event, source: string, id: string, on: boolean) => media.setWatched(source, id, on))
ipcMain.handle('media:episodes', (_event, source: string, seriesId: string, seasonId: string) => media.episodes(source, seriesId, seasonId))
ipcMain.handle('media:libraryPage', (_event, library: Pick<MediaLibrary, 'source' | 'id' | 'type'>, sort: MediaSort, unwatched: boolean, start: number, limit: number) =>
  media.libraryPage(library, sort, unwatched, start, limit)
)
ipcMain.handle('media:pauseExternal', () => pauseExternal())
ipcMain.handle('media:coverChoices', (_event, source: string, id: string) => media.coverChoices(source, id))
ipcMain.handle('media:setCover', (_event, source: string, id: string, pick: { url: string; thumb?: string; provider?: string }) => media.setCover(source, id, pick))
ipcMain.handle('media:playback', (_event, source: string, itemId: string, choice?: MediaChoice, codecs?: string[]) => media.playback(source, itemId, choice, codecs))
ipcMain.handle('media:playExternal', async (_event, source: string, itemId: string, fromStart?: boolean) =>
  media.playExternal(source, itemId, !!fromStart, { controls: resolveControls((await loadConfig()).controls), combos: resolveCombos((await loadConfig()).combos), log: logInput })
)
ipcMain.handle('media:report', (_event, kind: 'start' | 'progress' | 'stop' | 'cancel', playback: MediaPlayback, position: number, paused: boolean) =>
  media.report(kind, playback, position, paused).catch((err) => logInput(`media: report ${kind} failed: ${err}`))
)
ipcMain.handle('gamePlaylists:forTab', async (_event, tab: AnyTab) =>
  playlistRows(await loadConfig(), (await readPlaylists()).filter((p) => showsOn(p, tab)))
)
ipcMain.handle('gamePlaylists:forGame', async (_event, id: string): Promise<PlaylistChoice[]> =>
  (await readPlaylists()).map((p) => ({ id: p.id, name: p.name, count: p.items.length, has: p.items.includes(id), showOn: placesOf(p) }))
)
ipcMain.handle('gamePlaylists:create', (_event, name: string, showOn: PlaylistPlace[], gameId?: string) => createPlaylist(name, showOn, gameId))
ipcMain.handle('gamePlaylists:changeItems', (_event, playlist: string, items: string[], add: boolean) =>
  changePlaylistItems(String(playlist), Array.isArray(items) ? items.map(String) : [], add === true)
)
ipcMain.handle('gamePlaylists:setFresh', (_event, playlist: string, on: boolean) => setPlaylistFresh(String(playlist), on === true))
ipcMain.handle('gamePlaylists:createFrom', (_event, name: string, items: string[], request: string) =>
  createPlaylistFrom(String(name).trim() || 'Playlist', Array.isArray(items) ? items.map(String) : [], String(request ?? ''))
)
ipcMain.handle('gamePlaylists:showOn', (_event, playlist: string, showOn: PlaylistPlace[]) => setPlaylistShowOn(playlist, showOn))
ipcMain.handle('gamePlaylists:toggle', (_event, playlist: string, gameId: string) => togglePlaylistItem(playlist, gameId))
ipcMain.handle('gamePlaylists:rename', (_event, playlist: string, name: string) => renamePlaylist(playlist, name))
ipcMain.handle('gamePlaylists:move', (_event, playlist: string, direction: 'up' | 'down') => movePlaylist(playlist, direction))
ipcMain.handle('gamePlaylists:order', (_event, ids: string[]) => orderPlaylists(ids))
ipcMain.handle('gamePlaylists:homeStyle', (_event, playlist: string, style: SectionStyle) => setPlaylistHomeStyle(playlist, style))
ipcMain.handle('gamePlaylists:delete', (_event, playlist: string) => deletePlaylist(playlist))

ipcMain.handle('game:options', async (_event, id: string): Promise<GameOptions> => {
  const config = await loadConfig()
  // The card shows the given name; the options want the name before it too.
  const game = await emulatedGame({ ...config, gameTitles: {} }, id)
  if (!game) throw new Error('Only console games have options here.')
  // The card's art, playtime and last play, for the dialog's picture and header.
  const item = await emulatedItem(game, (await readHistory())[id], false, (await readPlaytime())[id])
  return { ...(await gameOptions(config, id, game.title)), cover: item.cover ?? item.wide, playtime: item.playtime, lastPlayed: item.lastPlayed }
})
// Start on a Steam game: what Steam's own files say of it.
ipcMain.handle('game:steam', async (_event, id: string): Promise<SteamGameDetails | null> => {
  const config = await loadConfig()
  // A non-Steam game added to Steam (Heroic's, Lutris's...): what shortcuts.vdf and the art say.
  const shortcut = /^shortcut:(\d+)$/.exec(id)?.[1]
  if (shortcut) {
    const userDir = await activeUserDir(steamRoot(config))
    const game = userDir && (await shortcutTabGames(config, userDir)).find((g) => g.appid === Number(shortcut))
    if (!game) return null
    const item = await shortcutItem(game, [])
    return { title: game.title, cover: item.cover ?? item.wide, playtime: item.playtime, lastPlayed: item.lastPlayed, shortcut: true }
  }
  const appid = /^steam:(\d+)$/.exec(id)?.[1]
  const userDir = appid && (await activeUserDir(steamRoot(config)))
  const facts = userDir ? await steamGameFacts(steamRoot(config), userDir, appid) : null
  if (!facts) {
    // Owned but not on this box: its name and art, and Install.
    const game = userDir ? (await ownedGames(steamRoot(config), userDir)).find((g) => g.appid === appid) : undefined
    if (!userDir || !game) return null
    const item = await ownedItem(steamRoot(config), userDir, game, [])
    return { title: game.title, cover: item.cover ?? item.wide, notInstalled: true }
  }
  const art = facts.art.portrait ?? facts.art.wide
  return {
    title: facts.title,
    cover: art && artUrl(art),
    playtime: facts.playtime || undefined,
    lastPlayed: facts.lastPlayed ? isoDate(facts.lastPlayed) : undefined,
    bytes: facts.bytes,
    achievements: facts.achievements
  }
})
// Start on an app: its tile id, or a Recents card's (an app pistonTV opened, or the Steam shortcut one opens through).
async function appOfCard(config: Config, cardId: string): Promise<string | undefined> {
  const catalog = appCatalog(config)
  const plain = cardId.replace(/^app:/, '')
  if (catalog.some((app) => app.id === plain)) return plain
  const shortcut = /^shortcut:(\d+)$/.exec(cardId)?.[1]
  if (!shortcut) return undefined
  const url = `steam://rungameid/${shortcutGameId(Number(shortcut))}`
  for (const app of catalog) if ((await launchUrl(config, 'app', app.id)) === url) return app.id
  return undefined
}
ipcMain.handle('app:details', async (_event, cardId: string): Promise<AppDetails | null> => {
  const config = await loadConfig()
  const id = await appOfCard(config, cardId)
  const app = id && appCatalog(config).find((a) => a.id === id)
  if (!id || !app) return null
  const program = appProgram(id)
  const url = await launchUrl(config, 'app', id)
  const shortcut = url && /^steam:\/\/rungameid\/(\d+)$/.exec(url)?.[1]
  // Opened through its Steam shortcut, Steam counts its use; opened directly, pistonTV does.
  let lastPlayed = 0
  let playtime = 0
  const userDir = shortcut ? await activeUserDir(steamRoot(config)) : null
  if (shortcut && userDir) ({ lastPlayed, playtime } = await shortcutPlay(userDir, Number(BigInt(shortcut) >> 32n)))
  else {
    lastPlayed = (await readHistory())[`app:${id}`] ?? 0
    playtime = Math.floor(((await readPlaytime())[`app:${id}`] ?? 0) / 60)
  }
  const installed = program?.flatpak && appState(id, false).ready
  const facts = installed ? await flatpakFacts(program.flatpak!) : {}
  const art = await appArt()
  return {
    id,
    name: app.name,
    tile: art[id]?.wide ?? app.tile,
    opensIn: program?.program ?? (url?.startsWith('steam://open') ? 'Steam' : 'A Steam shortcut'),
    playtime: playtime || undefined,
    lastPlayed: lastPlayed ? isoDate(lastPlayed) : undefined,
    size: facts.size,
    version: facts.version,
    updatable: !!installed,
    onHome: favoriteAppIds(config).includes(id)
  }
})
ipcMain.handle('app:update', async (_event, id: string) => {
  const flatpak = appProgram(id)?.flatpak
  if (!flatpak) throw new Error('Only installed programs update from here.')
  return updateFlatpak(flatpak)
})
ipcMain.handle('game:openInSteam', (_event, id: string, what: 'page' | 'verify') => {
  const appid = /^(?:steam|shortcut):(\d+)$/.exec(id)?.[1]
  // Steam can't verify a shortcut's files: only its page opens.
  if (appid && (what === 'page' || id.startsWith('steam:'))) openInSteam(appid, what)
})
ipcMain.handle('game:install', (_event, id: string) => {
  const appid = /^steam:(\d+)$/.exec(id)?.[1]
  if (appid) installInSteam(appid)
})
ipcMain.handle('game:setSteamSwitch', async (_event, id: string, on: boolean) => {
  if (id === 'free') await saveConfig(() => ({ steamFree: !!on }))
  else if (id === 'notInstalled') await saveConfig(() => ({ steamNotInstalled: !!on }))
})
ipcMain.handle('game:rename', async (_event, id: string, name: string | null) => {
  const config = await loadConfig()
  const names = { ...config.gameTitles }
  if (name?.trim()) names[id] = name.trim()
  else delete names[id]
  await saveConfig({ gameTitles: names })
  win?.webContents.send('art:updated')
})
ipcMain.handle('game:setEmulator', async (_event, id: string, emulator: string) => {
  const config = await loadConfig()
  if (id.startsWith('arcade:')) {
    const cores = { ...config.arcadeGameCores }
    if (emulator) cores[id] = emulator
    else delete cores[id]
    await saveConfig({ arcadeGameCores: cores })
    return
  }
  const emulators = { ...config.gameEmulators }
  if (emulator) emulators[id] = emulator
  else delete emulators[id]
  await saveConfig({ gameEmulators: emulators })
})
ipcMain.handle('game:delete', async (_event, id: string) => {
  const config = await loadConfig()
  const game = await emulatedGame(config, id)
  await deleteGame(config, id)
  if (game) await forgetScraped(id, game.platform).catch(() => {})
  await forgetGame(id)
  await forgetInPlaylists(id)
  const drop = (map: Record<string, string> | undefined): Record<string, string> => Object.fromEntries(Object.entries(map ?? {}).filter(([key]) => key !== id))
  await saveConfig({ gameTitles: drop(config.gameTitles), gameEmulators: drop(config.gameEmulators), arcadeGameCores: drop(config.arcadeGameCores) })
  // The last game of a console takes its tab with it.
  tabsCache = null
  win?.webContents.send('art:updated')
})

// Give the select sound a moment to play before the window goes.
ipcMain.handle('quit', () => setTimeout(() => app.quit(), 400))
ipcMain.handle('power', async (_event, action: PowerAction) => {
  // Sleep turns the TV off as it happens, whoever starts it (powerMonitor's suspend).
  if (action === 'poweroff') await Promise.race([turnTvOff(), new Promise((resolve) => setTimeout(resolve, 5000))])
  return power(action)
})
ipcMain.handle('power:sleepBlocker', () => sleepBlocker())
ipcMain.handle('volume:step', (_event, direction: 1 | -1) => stepVolume(direction === 1 ? 1 : -1))

/**
 * The settings that explain how pistonTV behaves, for Report a problem's details: choices as
 * they are, lists as counts, and keys, paths and sign-ins only as whether they're set. Nothing
 * personal (no place, names, files, keys or accounts).
 */
function settingsSummary(c: Config): Record<string, unknown> {
  const choice = (v: unknown): unknown =>
    typeof v === 'string' ? (/^[\w :.,-]{0,48}$/.test(v) ? v : '(set)') : typeof v === 'number' || typeof v === 'boolean' || v == null ? v : '(set)'
  const record = c as unknown as Record<string, unknown>
  const out: Record<string, unknown> = {}
  const CHOICES = [
    'theme', 'backdrop', 'homeBackdrop', 'tabBackdrops', 'backdropTime', 'driftSpeed', 'driftColor', 'tunnelColors', 'dotWaveColor', 'dotWaveSpeed', 'hexFieldColor', 'diamondColor', 'studioColor', 'consoleBackdropQuality', 'spinningConsoles', 'studioMotion', 'backdropQuality', 'panelEffects', 'performanceDetected',
    'music', 'musicVolume', 'musicLevel', 'musicBar', 'musicVisualizer', 'musicCoverMotion', 'musicVisualizerPower', 'ambience', 'ambienceVolume', 'ambienceLevel', 'screensaverDelay', 'screensaverStyle', 'museumShows', 'screensaverClock', 'introVideo',
    'assistantOff', 'claudeModel', 'claudeSpeak', 'claudeLibrary', 'claudeVoice', 'claudeHead', 'claudeRobot', 'claudeVisual', 'sleepOnControllerOff', 'sleepWarning', 'steamTrailers', 'videoHdr', 'passthrough', 'surround', 'recentDays', 'recentLimit', 'welcomeSeen', 'favoritesLayout'
  ]
  for (const key of CHOICES) if (key in record) out[key] = choice(record[key])
  for (const [key, value] of Object.entries(record)) if (key.endsWith('Layout') && !(key in out)) out[key] = choice(value)
  out.tabLayout = c.tabLayout ?? null
  out.tabsHidden = c.tabsHidden ?? []
  out.tabBar = c.tabBar ?? 'locked'
  // Combined tabs without their names.
  out.customTabs = (c.customTabs ?? []).map((tab) => ({ id: tab.id, systems: tab.systems, hideOwn: !!tab.hideOwn }))
  out.arcadeSplit = !!c.arcadeSplit
  out.arcadeExtras = c.arcadeExtras ?? []
  out.controlsMoved = c.controls ? Object.keys(c.controls).length : 0
  const COUNTS = ['favoriteApps', 'favorites', 'playlists', 'customApps', 'steamCollections', 'gameEmulators', 'gameTitles', 'backdropShuffleOff', 'clockCorners']
  for (const key of COUNTS) {
    const v = record[key]
    if (v != null) out[`${key}Count`] = Array.isArray(v) ? v.length : typeof v === 'object' ? Object.keys(v as object).length : 1
  }
  out.mediaServers = (c.mediaServers ?? []).map((s) => (s as { kind?: string }).kind ?? '?')
  const SET = ['steamGridDbKey', 'screenScraper', 'braveSearchKey', 'weather', 'googlePhotos', 'googleDrive', 'musicFolder', 'steamRoot', 'romRoot', 'retroarch', 'dolphin', 'pcsx2', 'rpcs3', 'cemu', 'duckstation', 'ppsspp', 'xemu', 'xenia', 'ryujinx', 'updateFeed']
  out.set = SET.filter((key) => record[key] != null && record[key] !== '')
  return out
}

/** How often gamescope's asked whether pistonTV is on screen. */
const FRONT_CHECK_MS = 2000

/**
 * First run: picks a Performance preset for this machine (from its GPU, CPU threads and memory)
 * and fills in whichever of its controls aren't set yet, so choices already made stay, and the
 * backdrop and screensaver a new install starts with. Once only.
 */
async function detectPerformance(): Promise<void> {
  const config = await loadConfig()
  if (config.performanceDetected) return
  let renderer = ''
  try {
    const info = (await app.getGPUInfo('complete')) as { auxAttributes?: { glRenderer?: string }; gpuDevice?: { deviceString?: string; active?: boolean }[] }
    renderer = info.auxAttributes?.glRenderer || info.gpuDevice?.find((d) => d.active)?.deviceString || ''
  } catch (err) {
    console.error('steamtv: GPU info unavailable:', err)
  }
  const tier = classifyMachine({ renderer, cores: cpus().length, memoryGB: totalmem() / 1024 ** 3 })
  logInput(`performance: first run, ${tier} (${renderer || 'GPU unknown'}, ${cpus().length} threads, ${Math.round(totalmem() / 1024 ** 3)} GB)`)
  const fill: Partial<typeof config> = { performanceDetected: tier }
  for (const key of PERFORMANCE_KEYS) if (config[key] === undefined) (fill as Record<string, unknown>)[key] = PRESETS[tier][key]
  // A new install starts in the amber studio (Henry 2026-12-08): the Studio backdrop and the Console
  // Studio screensaver. Installs from before keep what they had (the sea and the slideshow, unchosen).
  if (config.backdrop === undefined) fill.backdrop = 'studio'
  if (config.screensaverStyle === undefined) fill.screensaverStyle = 'studio'
  await saveConfig(fill)
}

app.whenReady().then(async () => {
  const retired = retireConsoleBackdrops(await loadConfig())
  if (retired) await saveConfig(retired)
  await detectPerformance()
  // Waking from sleep resets the GPU, which can leave the page's WebGL backdrops drawing
  // nothing (black): the page starts them again (gpuRecovery.ts).
  powerMonitor.on('suspend', () => {
    lastSleep = new Date().toISOString()
    goingToSleep()
  })
  powerMonitor.on('resume', () => {
    lastWake = new Date().toISOString()
    logInput('power: woke from sleep')
    awake()
    win?.webContents.send('power:resume')
  })
  // A new intro in this version: Steam's startup movie copy follows it.
  void loadConfig()
    .then(refreshBootVideo)
    .then((changed) => changed && logInput('intro: refreshed Steam\'s startup movie'))
    .catch((err) => logInput(`intro: refreshing Steam's startup movie: ${err}`))
  void recordSteamShortcut()
  // A config.json from before saves made it owner-only, until its next save.
  chmod(configPath(), 0o600).catch(() => {})
  const config = await loadConfig()
  const root = steamRoot(config)
  // PS3 games' own icons are the fallback when SteamGridDB has no wide art.
  const ps3 = await ps3Folders(config)
  // Local files the page may load: game art, the background-music folder and screensaver photos.
  // ES-DE's media folder (box art, fanart, logos, screenshots it scraped) too: where it is is read once here.
  const esdeMedia = await esdeMediaDir()
  handleArtScheme(() => [pico8Root(config), esdeMedia, defaultMediaRoot(), screenScraperFolder(), STEAM_TRAILERS, join(root, 'appcache'), join(root, 'userdata'), ART_CACHE, CUSTOM_TILES, ps3.hdd0, ps3.discs, musicFolder(config), INTRO_FOLDER, BACKDROP_FOLDER, MUSIC_COVERS, ARTIST_PHOTOS, ...screensaverFolders(config)], wasOpened)
  media.handleMediaScheme()
  if (setupMode) return createWindow()
  if (EXTRAS) startDriveSync()
  createWindow()
  // Select + Start held: close whatever is in front and come back here.
  if (!screenshot) {
    const send = (channel: string, ...args: unknown[]): void => {
      if (win && !win.isDestroyed()) win.webContents.send(channel, ...args)
    }
    stepAsideWith(() => win)
    logGameFrontTo(logInput)
    registerDiagnostics('windows', () => describeWindows())
    clearPassthroughLeftovers().catch(() => undefined)
    const foreground = startHotkey({
      onButton: controllerButton,
      volume: tvVolume,
      bringBack: () => {
        stepBack()
        win?.focus()
        ensureSteamtvInFront(logInput)
      },
      nameFor: launchedName,
      isGame: launchedIsGame,
      onClosing: (name) => {
        noteClosing()
        send('closing', { active: true, name })
      },
      onClosed: () => send('closing', { active: false }),
      onOwnInFront: () => send('hotkey:in-app'),
      closeCombo: () => closeCombo,
      log: logInput
    })
    // A remote's power button (sleep) and Home (back to pistonTV, as Select + Start).
    // YouTube's TV app (VacuumTube) goes back on Escape only; remotes' Back sends Backspace.
    // Not while pistonTV is in front, where Escape would go back a second time.
    // Menu tapped is voice search (over pistonTV, for now); held, it's Settings.
    startRemoteKeys(logInput, foreground, async () => !win?.isFocused() && (await foreground.runs(/vacuumtube/i)), {
      tap: async () => {
        if (!(await foreground.ownInFront())) return logInput('remote menu: voice search only works over pistonTV for now')
        if (claudeOpen) return send('claude:talk')
        if (translatorOpen) return send('translator:talk')
        listen((state, why) => send('voice', state, why), logInput, musicOpens > 0 ? 'music' : 'search')
      },
      hold: async () => {
        if (await foreground.ownInFront()) send('menu:held')
      }
    }, controllerOn)
    startTv(logInput)
    watchSteamFocus((away) => {
      logInput(away ? 'steam focus: away' : 'steam focus: back')
      send('steam-focus', away)
    }, logInput)
    // Whether pistonTV is what's on screen, by gamescope's word: the window's focus events miss
    // gamescope switching back to it (from an app, or on waking), which left the music paused.
    // Sent every check (the page decides what's news); logged when it changes.
    let front: boolean | null = null
    // A game on screen has the network and the drive to itself.
    pauseScraperWhile(() => front === false)
    // An emulator's own pop-up (an update, a missing file): the controller works it.
    watchPopups(() => front === false, logInput)
    registerDiagnostics('gamescope', async () => ({
      pistonTVInFront: front,
      inFrontNow: await foreground.frontState(),
      inFront: await foreground.kind(),
      openedAppSeconds: directAppAge() === null ? null : Math.round(directAppAge()! / 1000)
    }))
    setInterval(async () => {
      const now = await foreground.frontState()
      if (now === null) return
      if (now !== front) logInput(`in front: ${now ? 'yes' : 'no'}`)
      front = now
      send('front', now)
    }, FRONT_CHECK_MS)
    // Back in pistonTV some other way (Steam's menu) with an app it opened still running
    // behind: that app is done with, so it's closed rather than left running unseen.
    // Not in an app's first seconds (Kodi's window comes and goes as it starts), and
    // only if pistonTV stays in front a moment. Looked for rather than waited for: Kodi
    // runs in pistonTV's Steam session, and gamescope can switch between the two without
    // pistonTV's window getting a focus event (Kodi was once left running for 50 minutes).
    let inFrontSince = 0
    setInterval(async () => {
      const age = directAppAge()
      if (age === null || age <= APP_SETTLE_MS || !(await foreground.ownInFront())) return void (inFrontSince = 0)
      inFrontSince ||= Date.now()
      if (Date.now() - inFrontSince < FOCUS_SETTLE_MS) return
      inFrontSince = 0
      await foreground.closeAppBehind().catch((err) => logInput(`hotkey: ${err}`))
    }, BEHIND_CHECK_MS)
    // Chosen in Settings → Audio, and put back if the TV's sound was set up afresh since.
    void loadConfig().then((config) => (config.surround ? setSurround(true).then((now) => logInput(`surround sound: ${now}`)) : undefined)).catch((err) => logInput(`surround sound: ${err}`))
    // This version's Netflix extension, for Chrome to pick up (see netflixExtension.ts).
    stageNetflixExtension().catch((err) => logInput(`netflix extension: ${err}`))
    ensureChromeFlags().catch((err) => logInput(`chrome flags: ${err}`))
    ensureChromeKeyboard(logInput).catch((err) => logInput(`chrome keyboard: ${err}`))
    setInterval(() => {
      if (checkDue(Date.now(), updateChecked, updateTried)) void checkUpdates()
      void loadConfig().then((config) => (canUpdate(config) && !config.updateFeed ? countBox(app.getVersion(), loadConfig, saveConfig) : undefined))
    }, UPDATE_TICK_MS)
  }
})
app.on('window-all-closed', () => app.quit())
// Its helpers go with it (see helpers.ts); 'exit' too, for a quit that skips will-quit.
app.on('will-quit', stopHelpers)
process.on('exit', stopHelpers)
