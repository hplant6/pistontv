import type { ControllerFamily } from './controllers'
import type { SubtitleStyle } from './subtitleStyle'
import type { ArcadeExtra } from './arcade'
import type { ListedTab } from './tabs'
import type { InkOptions, IronOptions, SignalOptions, StripesOptions, ThemeId, ThemeOptions, ToyOptions } from './theme'
import type { BackdropQuality, PanelEffects, PerformanceTier } from './performance'
import type { SectionStyle } from './tabSections'
import type { Combos, Controls, KeyBinds } from './controls'
import type { SunTimes } from './sun'
import type { ClaudeLook, OwnVoice } from './claudeVoices'

export interface RecentItem {
  id: string
  title: string
  platform: string
  /** An arcade game with a cabinet of its own in the 3D game view: Capcom's CPS or the Neo Geo's MVS in the MAME folders, and driving, light gun, motorcycle and four-player games'. */
  cabinet?: 'cps' | 'mvs' | 'racing' | 'shooting' | 'riding' | 'party' | 'table'
  /** ISO date (YYYY-MM-DD); missing if never played. */
  lastPlayed?: string
  /** Total time played, in minutes, where it's known (Steam's count, or pistonTV's for what it launches). */
  playtime?: number
  /** Portrait art. */
  cover?: string
  /** 16:9 art; an item with this and no `cover` (a YouTube video) gets a wide card. */
  wide?: string
  /** A wide banner without a logo on it (SteamGridDB's hero), for the Shelf's picture. */
  hero?: string
  /** The real box scan, in its own shape (ES-DE's cover: square for PlayStation, wide for N64), for list view's 3D box. */
  box?: string
  /** Marked as a favourite in steamtv (shows a star). */
  favorite?: boolean
  /** A console tab's games, for its left bar: main genre and release year (from ES-DE's scraped data), and when its file was added (ms). */
  genre?: string
  year?: number
  added?: number
  /** A film, show or episode from a media server (in a playlist): drawn and played as one, not as a game. */
  media?: MediaItem
  /** A Steam game owned but not on this box: A opens Steam's install window instead of playing it. */
  notInstalled?: boolean
  /** Downloading for the first time: how far (0–1). */
  installing?: number
}

export interface AppItem {
  id: string
  name: string
  tile: string
  /** On Home's Favorite Apps (set on the Apps tab's list). */
  favorite?: boolean
  /** Whether it opens on this box, and if not how it's set up (the Apps tab's list). */
  state?: AppState
}

/**
 * An app tile's readiness. setup: 'install' a Flathub program; 'web' a streaming site
 * (Chrome, plus a Steam shortcut); 'emudeck' comes with EmuDeck; 'shortcut' only by
 * adding a Steam shortcut by hand.
 */
export interface AppState {
  ready: boolean
  setup?: 'install' | 'web' | 'emudeck' | 'shortcut'
  /** For 'install': the program installed (the YouTube tile installs VacuumTube). */
  program?: string
}

/** Which kind of media server: they share Continue watching and the player. */
export type MediaKind = 'emby' | 'jellyfin'

/** A media server found on the network, or at an address typed in. */
export interface MediaServer {
  kind: MediaKind
  url: string
  id: string
  name: string
}

/** A server signed in to, as Settings lists it. */
export interface MediaAccountInfo {
  key: string
  kind: MediaKind
  serverName: string
  userName: string
  url: string
}

/** A film or episode in Continue watching. */
export interface MediaItem {
  /** The account it's from (MediaAccountInfo.key). */
  source: string
  id: string
  /** The film, or the episode's show. */
  title: string
  /** An episode's "S2 · E5 · Name", a film's year. */
  subtitle: string
  /** A 16:9 picture: the episode's still, or a backdrop. */
  wide?: string
  /** A big picture with no title on it (the film's or show's backdrop), to fill the screen: Home in List. */
  backdrop?: string
  /** A poster: the film's, or the show's. */
  cover?: string
  /** How far in, 0–1. */
  progress: number
  remainingMinutes?: number
  lastPlayed?: string
  /** A film plays, an episode plays, a show opens its seasons. */
  kind: 'movie' | 'episode' | 'series' | 'video'
  /** Watched all the way (a show: every episode). */
  watched?: boolean
  /** A show's episodes not yet watched. */
  unwatched?: number
  /** When it came to the server (ISO), its release (ISO), and its community rating. */
  added?: string
  released?: string
  rating?: number
  /** The critics' score, Rotten Tomatoes' Tomatometer (0–100), where the server has it (Emby and Jellyfin get it from OMDb). */
  criticRating?: number
  /** Marked favourite on the server (Y). */
  favorite?: boolean
  /** The details panel's (Start): its summary, genres and age rating. */
  overview?: string
  genres?: string[]
  officialRating?: string
  /** An episode's own name and number, its season, and its length (the show page lists them). */
  episodeName?: string
  episodeNumber?: number
  seasonId?: string
  runtimeMinutes?: number
}

/** A show's page: what it is, its seasons, and the episode to watch next. */
export interface MediaShow {
  source: string
  id: string
  title: string
  /** "2016–2022", or the year it began. */
  years?: string
  overview?: string
  backdrop?: string
  seasons: { id: string; name: string; unwatched?: number }[]
  /** The next episode not yet watched (the season it's in opens first, the cursor on it). */
  next?: MediaItem
}

/** A folder of your own videos (Video tab → Customize → Sources): ~/Videos, or one added. */
export interface LocalVideoFolder {
  path: string
  name: string
  /** ~/Videos: always read, can't be removed. */
  builtIn: boolean
  /** It's there (a drive's folder isn't while the drive's unplugged). */
  present: boolean
  movies: number
  shows: number
  episodes: number
}

/** A library on a media server (Movies, TV Shows…), as the Media tab's bar lists it. */
export interface MediaLibrary {
  /** The account it's on. */
  source: string
  id: string
  /** As the server names it; with several servers, its server's name after it. */
  name: string
  /** The server's kind of library: movies, tvshows, homevideos… (none: mixed). */
  type?: string
}

/** Sort's orders on the Media tab. */
export type MediaSort = 'name' | 'added' | 'released' | 'played' | 'rating'

/** A page of a library: its titles from `start`, and how many there are in all. */
/** A poster a media server's metadata sources offer, with a preview (a data URL) to choose it by. */
export interface MediaCoverChoice {
  url: string
  thumb: string
  provider: string
  width?: number
  height?: number
}

export interface MediaPage {
  items: MediaItem[]
  total: number
}

/** The Media tab's top lists, from every server, merged. */
export interface MediaLists {
  continueWatching: MediaItem[]
  nextUp: MediaItem[]
  recentlyAdded: MediaItem[]
  favorites: MediaItem[]
}

/** Audio and subtitle tracks picked (subtitle -1: none); unset, the server's defaults. */
export interface MediaChoice {
  audio?: number
  subtitle?: number
}

/** How to play a media server's item, and what to tell the server about it. */
export interface MediaPlayback {
  /** The account it's from. */
  source: string
  itemId: string
  mediaSourceId: string
  playSessionId: string
  method: 'DirectPlay' | 'Transcode'
  url: string
  /** An HLS playlist (the server converting it), played through hls.js; otherwise the file itself. */
  hls: boolean
  title: string
  subtitle: string
  backdrop?: string
  startSeconds: number
  durationSeconds?: number
  /** Its audio and subtitle tracks, by Emby's stream index, and the ones playing (subtitle -1: none). */
  audioTracks: { index: number; name: string }[]
  subtitleTracks: { index: number; name: string }[]
  audio?: number
  subtitleIndex: number
  /** The subtitles chosen, as WebVTT, when they're text (picture ones are burned into the video instead). */
  subtitleUrl?: string
}

/** The background artwork downloads, for the indicator in the corner. */
export interface ArtProgress {
  /** Anything downloading. */
  active: boolean
  /** Of the covers, tiles and photos still to get, how many are done. */
  done: number
  total: number
  /** What's being got: "SNES", "App tiles", "Artist photos". */
  label: string
}

export interface HomeData {
  recents: RecentItem[]
  /** While Recents is empty (a fresh box): installed games, played or not, as Home's top row. */
  yourGames: RecentItem[]
  /** Games starred from any tab, newest star first (list view's Favorites column). */
  favoriteGames: RecentItem[]
  /** Favorite Apps on Home, in the order they were added. */
  apps: AppItem[]
  /** Every app, for the Apps tab, favorites marked. */
  allApps: AppItem[]
  platformLogos: Record<string, string>
  recentsLayout: SteamLayout
  /** Favorite Apps: one sideways row ('rows') or the grid. */
  favoritesLayout: SteamLayout
  /** Your game playlists that have games to show, each a row under Favorite Apps. */
  playlists: PlaylistRow[]
}

/** Where a game playlist shows: as a row on Home, or in a tab's left bar (a console's, Steam's, Arcade's). */
export type PlaylistPlace = 'home' | AnyTab

/** A game playlist as stored: games from any console or Steam, by id, in the order added. */
export interface GamePlaylist {
  id: string
  name: string
  items: string[]
  /** Where it shows, in no set order; missing (playlists made before there was a choice) is Home only; empty, nowhere. */
  showOn?: PlaylistPlace[]
  /** How it shows on Home (Settings → Home): a carousel unless set. */
  homeStyle?: SectionStyle
  /** What was asked of Claude to make it ("co-op games"), to make it again. */
  request?: string
  /** Keep it fresh: Claude makes it again from `request` once a day (new games and films included). */
  fresh?: boolean
  /** When its games were last chosen by Claude (ms), for Keep it fresh. */
  updated?: number
}

/** A game playlist with its games as cards (the ones pistonTV can find now). */
export interface PlaylistRow {
  id: string
  name: string
  items: RecentItem[]
  /** Where it shows (empty: nowhere, switched off). */
  showOn: PlaylistPlace[]
  /** How it shows on Home. */
  homeStyle: SectionStyle
  /** Claude's (voice search): what was asked, whether it's kept fresh, and when it was last made (ms). */
  request?: string
  fresh?: boolean
  updated?: number
}

/** A playlist as the game menu lists it: whether this game is in it. */
export interface PlaylistChoice {
  id: string
  name: string
  count: number
  has: boolean
  /** Where it shows (never empty). */
  showOn: PlaylistPlace[]
}

export type TemperatureUnit = 'auto' | 'fahrenheit' | 'celsius'

/** Where the weather is for (Settings → General). */
export interface LocationSettings {
  /** e.g. "Riverside, California"; null if not known yet. */
  place: string | null
  /** Picked in Settings, rather than guessed from the internet connection. */
  chosen: boolean
  unit: TemperatureUnit
}

export interface PlaceMatch {
  name: string
  latitude: number
  longitude: number
  /** ISO country code: decides °F or °C when the unit is automatic. */
  country?: string
}

export interface Weather {
  /** Null when it couldn't be fetched and there's no recent one to show (the town still is). */
  temperature: number | null
  unit: 'fahrenheit' | 'celsius'
  /** The town it's for, e.g. "Long Beach"; absent if not known. */
  city?: string
}

/**
 * What a corner of the top bar can show (Settings → Home), after Henry's Figma set. Each
 * corner holds a row of them, in order.
 */
export type ClockWidget = 'dateTemp' | 'time' | 'date' | 'weather' | 'cpuUsage' | 'cpuTemp' | 'gpuUsage' | 'gpuTemp' | 'battery' | 'logo'

export interface ClockCorners {
  left: ClockWidget[]
  right: ClockWidget[]
  /** The CPU and GPU temperatures' unit, apart from the weather's. */
  sensorUnit: 'celsius' | 'fahrenheit'
}

/** The box's load and temperatures (°C); null where it can't be read (e.g. not on Linux). */
export interface SystemStats {
  cpuUsage: number | null
  cpuTemp: number | null
  gpuUsage: number | null
  gpuTemp: number | null
}

export type LaunchKind = 'recent' | 'app'

/** What only the page knows for a bug report (Settings → General → Report a problem). */
export interface BugReportInput {
  /** WebGL's name for the GPU. */
  gpu?: string
  /** The connected controllers' names. */
  controllers: string[]
  /** e.g. "3840×2160" */
  display: string
  /** What each part of the page is doing right now (diagnostics.ts), for the full details. */
  snapshot?: Record<string, unknown>
}

/** The report as a GitHub new-issue link and its QR code; logLines says how many log lines fit. */
export interface BugReport {
  url: string
  qr: string
  logLines: number
  /** The full details' page on the home network, and its QR code (absent off a network). */
  detailsUrl?: string
  detailsQr?: string
}

/** What voice is listening for: a search (a few words, the library's names expected) or dictation (sentences). */
export type VoicePurpose = 'search' | 'dictation' | 'conversation' | 'music' | 'translation'

/** The translator's two people and how it speaks for them (config.json `translator`). */
export interface TranslatorSettings {
  /** The English speaker, in English and as Japanese writes it. */
  you: string
  youJa: string
  /** The Japanese speaker, in English and in Japanese (with -san, as they're called). */
  them: string
  themJa: string
  /** Who they are to each other, in a sentence, for the interpreter. */
  context: string
  /** What the English speaker's words call the Japanese speaker: お義母さん, お母さん or their name (themJa). */
  address: 'okaasan' | 'mother' | 'name'
  /** How politely the English speaker's words come out in Japanese. */
  tone: 'polite' | 'casual'
  /** The Japanese voice (a VOICEVOX style id). */
  voice: number
}

export interface TranslatorStatus {
  claudeInstalled: boolean
  signedIn: boolean
  /** VOICEVOX is downloaded. */
  voiceInstalled: boolean
  settings: TranslatorSettings
  voices: { id: number; name: string }[]
}

export type TranslatorEvent = { type: 'installing'; done: number; total: number; unpacking?: boolean }

/** The Claude app's view of what it needs: Claude Code installed, speech built in, a conversation going, a reply on its way. */
/** Which assistant pistonTV's AI features use (Henry 2026-12-21): Claude (Claude Code), Codex (OpenAI's Codex CLI), or a model on a computer at home (2026-12-27). */
/** pistonTV's own assistant (Henry 2026-12-27: it runs on Claude, Codex or a model at home, so it's named for none of them). */
export const AI_NAME = 'Piston AI'

export type AssistantKind = 'claude' | 'codex' | 'local'

/** A model on a computer at home. */
export interface LocalModel {
  name: string
  /** Bytes, where the server says. */
  size?: number
  /** It can use pistonTV's tools (your library and music); undefined where the server doesn't say. */
  tools?: boolean
}

/** A program that runs models (Ollama, LM Studio…), found on this machine or the home network. */
export interface LocalServerFound {
  url: string
  name: string
  /** It's this machine. */
  here: boolean
  models: LocalModel[]
}

/** Local AI on this box: its graphics card, what's installed, and what's being fetched. */
export interface LocalSetup {
  /** pistonTV can install Ollama here (Linux on a PC). */
  possible: boolean
  /** Where this box's Ollama answers. */
  url: string
  /** It's here already. */
  ollama: boolean
  /** The graphics card's memory and the disk's free room, in bytes; null when they can't be told. */
  vram: number | null
  free: number | null
  /** The models here. */
  models: string[]
  busy: { model: string; step: 'ollama' | 'model'; done: number; total: number } | null
  /** Why the last install didn't work. */
  failed: string | null
}

export interface ClaudeStatus {
  /** The assistant in use (picked in its settings; unpicked, the one installed), and its own name ("Claude"). */
  assistant: AssistantKind
  engine: string
  /** Which of them are installed on this machine (for the choice in settings). */
  available: Record<AssistantKind, boolean>
  installed: boolean
  /** The model at home that's been chosen, if one has. */
  local: { url: string; model: string } | null
  /** The assistant has a sign-in it can use (false also when it expired). */
  signedIn: boolean
  speech: boolean
  running: boolean
  busy: boolean
  /** Replies are spoken aloud (the Claude app's speaker button); off, only written. */
  speak: boolean
  /** Its settings: the voice, and what shows Claude speaking. */
  look: ClaudeLook
  /** It may look through the library and what's been played, to find and suggest things; null until it's been asked. */
  library: boolean | null
  /** Voices of your own on this machine. */
  ownVoices: OwnVoice[]
  /** A microphone's plugged in (most TVs have none): without one, the Claude screen types instead. */
  mic: boolean
}

/** Voice search's picks from Claude: library line numbers, best first, and whether to start the first. */
export interface SmartPicks {
  picks: number[]
  /** Asked to play or open one thing, and the first pick is surely it. */
  start: boolean
  /** Asked for a playlist: its name, the picks being what goes in it. */
  playlist?: string
  /** Asked to add to one of their playlists, or take out of it (its number in the list sent): the picks are what. */
  change?: { playlist: number; add: boolean }
  /** Asked to show one of their playlists (its number in the list sent). */
  open?: number
  /** A question or a chat, not a search: for the Claude app. */
  ask?: boolean
}

/** What voice search sends Claude beside what was heard: their playlists, and the line that was selected. */
export interface SearchContext {
  playlists?: string[]
  selected?: number
}

/** Where the Music app starts: ~/Music, a network share (mounted under ~/Network) or a drive. */
export interface MusicPlace {
  name: string
  path: string
  /** A media server's music ("server"): its path is media:<account>. */
  kind: 'folder' | 'network' | 'drive' | 'server'
}

/** In a music folder: a subfolder or a song. */
export interface MusicEntry {
  name: string
  path: string
  kind: 'folder' | 'track'
  /** A folder's last change (ms), for Recently added. */
  modified?: number
}

/** A song as the Music app shows it: from its tags, or its file's name; its cover (or its folder's) as an address. */
export interface MusicTags {
  path: string
  title: string
  artist?: string
  album?: string
  /** The album's artist, when its tags name one (a compilation's "Various Artists"). */
  albumArtist?: string
  track?: number
  disc?: number
  /** Release year, when its tags say. */
  year?: number
  /** The first genre its tags name. */
  genre?: string
  /** Included with pistonTV: where the page plays it from (its path is builtin:…), and its licence's credit. */
  url?: string
  credit?: string
  /** How loud it is (integrated LUFS): from its ReplayGain tag, or measured once; background music evens songs out by it. */
  loudness?: number
  /** How much it grooves, 0 (a harp) to 1 (a drum machine): measured once (shared/musicGroove.ts); the cover dances by it. */
  groove?: number
  /** Seconds, when its headers say. */
  duration?: number
  cover?: string
}

/** Claude's answer to a spoken request in the Music app: the albums it means, and what to do with them (their songs, to play or shuffle). */
export interface MusicAnswer {
  albums: MusicEntry[]
  songs: MusicEntry[]
  /** "playlist": Claude made one (its songs, in order, and `name`), to save. */
  action: 'play' | 'shuffle' | 'show' | 'playlist'
  name?: string
}

/** One of your playlists, its songs found in the index. */
export interface MusicPlaylist {
  id: string
  name: string
  songs: MusicTags[]
  /** On Home's Music row. */
  home: boolean
  /** Keep it fresh: made again once a day. */
  fresh: boolean
  /** Made from a station or by Claude, so it can be kept fresh. */
  canFresh: boolean
  /** A playlist file in your music (.m3u): shown as it is, read-only; Make a copy to change it. */
  file?: string
  updated: number
}

/** An album in the music index (musicIndex.ts): songs grouped by their tags, across folders and places. */
export interface MusicAlbum {
  /** Stable while its tags are: album artist and album (or its folder). */
  id: string
  title: string
  artist?: string
  year?: number
  genre?: string
  cover?: string
  /** Its first song's folder. */
  folder: string
  /** Its newest song's file time (ms), for Recently added. */
  added: number
  /** Included with pistonTV (Ambient, Retro), not from your library. */
  included?: boolean
  /** Seconds, as far as its songs' headers say. */
  duration: number
  songs: number
}

/** A place music comes from (Music sources): whether the library reads it, and what it found there. */
export interface MusicSource extends MusicPlace {
  included: boolean
  songs: number
  albums: number
  /** A media server: how many music libraries it has (0: none to bring in). */
  libraries?: number
}

/** Liked songs and favorite albums, newest first. */
export interface MusicFavorites {
  songs: MusicTags[]
  albums: MusicAlbum[]
}

/** How the music index's scan is going. */
export interface MusicIndexStatus {
  scanning: boolean
  /** Songs whose tags have been read this scan, of `toRead` new or changed. */
  read: number
  toRead: number
  /** Songs in the index. */
  songs: number
}

/** A music folder as a card in the grid: its cover, and the album and artist its songs name (or its name). */
export interface MusicFolder {
  path: string
  /** The album (from the first song's tags), else the folder's name less an "Artist - " in front. */
  title: string
  artist?: string
  /** Release year, from the first song's tags. */
  year?: number
  /** Genre, from the first song's tags (an artist's folder: their first album's). */
  genre?: string
  cover?: string
}

/** Signing in from a phone: the page to scan (and why the last code failed), a code being checked, signed in, or stopped. */
export type ClaudeLoginState =
  /** Claude: `url` is pistonTV's page on the phone. Codex: `url` is OpenAI's sign-in page, and `code` the one to type in there. */
  | { phase: 'waiting'; url: string; message?: string; code?: string }
  | { phase: 'checking' }
  | { phase: 'done' }
  | { phase: 'failed'; message: string }

/** A reply as it arrives: text so far, a tool in use (and what it's doing, in words), a request
 *  to approve on the TV (and that one withdrawn), the end of it, or why not. */
/** One of Claude's suggestions, as a card: the game, film or show, why, and a line about it. */
export interface ClaudePick {
  item: RecentItem
  reason: string
  /** "SNES · 1995 · Never played". */
  about: string
}

/** A playlist Claude made, not saved yet: songs (music) or cards (games, films, shows), in order. */
export interface ClaudeDraft {
  id: string
  kind: 'music' | 'library'
  name: string
  songs?: MusicTags[]
  items?: RecentItem[]
}

/** A named setup: how the tabs, looks and sound were when it was saved. */
export interface Setup {
  id: string
  name: string
  /** When it was saved (ms). */
  made: number
  /** Config keys with their values then; null for one that wasn't set. */
  settings: Record<string, unknown>
}

/** One as Settings lists it. */
export interface SetupRow {
  id: string
  name: string
  about: string
  on: boolean
}

/** A game that closed as it started. */
export interface LaunchTrouble {
  id: string
  title: string
  /** How long it ran; missing if it never did. */
  seconds?: number
  /** What pistonTV found wrong, when it's plain. */
  why?: string
}

/** Where someone was when they spoke to the assistant, for "this tab" and "more like this one". */
export interface Here {
  /** The screen they're on, and the ones before it, latest first. */
  screen: string
  before: string[]
  /** The card the cursor's on, or was last: on which screen, and how long ago. */
  item?: { id: string; title: string; screen: string; seconds: number }
  /** The controller in hand, for its buttons' names. */
  controller?: ControllerFamily
  /** The song playing, or paused. */
  song?: { title: string; artist?: string; playing: boolean }
}

/** A change to pistonTV the assistant offers or has made (its tabs, to begin with): a card with Apply, then Undo. */
export interface AppChange {
  id: string
  title: string
  state: 'offered' | 'applied' | 'undone'
  /** The top bar as it would be: its tabs' names, in order. */
  bar?: string[]
  /** What it does, a line each. */
  lines: string[]
  /** Once it's made or undone: the settings it changed (config keys, and those of appChanges.ts's stores), for the page to look at again. */
  keys?: string[]
  /** On trial: put back by itself at this time (ms) unless it's kept. */
  keepBy?: number
  /** Put back because no one kept it. */
  timedOut?: boolean
}

export type ClaudeEvent =
  /** A change offered, applied or undone: its card, new or as it is now. */
  | { type: 'change'; change: AppChange }
  /** The assistant wants the page's side of how pistonTV is doing (answered with claude.checkup). */
  | { type: 'checkup'; id: number }
  /** A setup was saved: Settings lists them again. */
  | { type: 'setups' }
  /** Suggestions to show with the reply. */
  | { type: 'picks'; picks: ClaudePick[] }
  /** Asked to start something: it opens, and the conversation closes. */
  | { type: 'start'; item: RecentItem }
  /** Songs to play now (play_music), in order. */
  | { type: 'playMusic'; songs: MusicTags[]; shuffle: boolean }
  /** A music playlist was made: the screens that list them load them again. */
  | { type: 'musicPlaylists' }
  /** A playlist Claude made, as a draft: shown to review, saved only by Save. */
  | { type: 'draft'; draft: ClaudeDraft }
  /** One place in a draft given another song or item (Swap). */
  | { type: 'draftSlot'; id: string; index: number; song?: MusicTags; item?: RecentItem }
  | { type: 'delta'; text: string }
  | { type: 'tool'; name: string; detail?: string }
  | { type: 'permission'; id: string; tool: string; description: string; detail: string }
  | { type: 'permissionDone'; id: string }
  | { type: 'done'; text: string }
  | { type: 'error'; message: string; signIn?: boolean }
  | { type: 'speechError'; message: string }

/** A sentence being said aloud: its words, when it began (Date.now()), how long it lasts, and its loudness (0 to 1, 50 a second). */
export interface SpokenLine {
  text: string
  at: number
  seconds: number
  levels: number[]
}

/** Voice search, as it goes: the model downloading (first use), listening, working out the words, then the words or why not. */
export type VoiceState =
  | { phase: 'starting' }
  | { phase: 'preparing' }
  | { phase: 'listening' }
  | { phase: 'thinking' }
  | { phase: 'heard'; text: string }
  | { phase: 'error'; message: string }

/** The power menu's choices. */
export type PowerAction = 'desktop' | 'steam' | 'sleep' | 'restart' | 'poweroff'

export interface CollectionRow {
  id: string
  name: string
  /** Installed games in the collection. */
  items: RecentItem[]
  /** Games in the collection that aren't installed (not shown). */
  notInstalled: number
  /** Small help text beside the title, e.g. which button favourites a game. */
  hint?: string
  /**
   * Starts hidden: a Steam collection or Arcade system that was switched off in Settings
   * (before that moved to the tab's Customize). Only counts until the tab's sections are saved.
   */
  startsHidden?: boolean
  /** Always at the top of the page and the bar (Steam's New in your library). */
  pinned?: boolean
  /** In the bar only, at its foot: chosen, it fills the page on its own (Steam's Not installed). */
  aside?: boolean
}

/** What can be scraped for a game: its words (they come with its one lookup), and each kind of picture or clip (a lookup each). */
export type ScrapeItem = 'details' | 'rating' | 'covers' | 'marquees' | 'screenshots' | 'titlescreens' | 'fanart' | 'physicalmedia' | 'videos'

/** The pictures and clips scraping fetches. */
export type ScrapedKind = Exclude<ScrapeItem, 'details' | 'rating'>
/** Some consoles' folders, or one tab's games; neither for everything. */
export interface ScrapedWhere {
  platforms?: string[]
  tab?: string
}
interface ScrapedSize {
  kind: ScrapedKind
  files: number
  bytes: number
  /** How many were deleted, and aren't fetched again until they're asked for. */
  removed: number
  /** Fanart that can be made smaller: how many, and about how much room it frees. */
  shrink?: { files: number; bytes: number }
}
/** What scraping has put on the drive, biggest first. */
export interface ScrapedStorage {
  kinds: ScrapedSize[]
  /** By console (none for one tab's); `id` is its tab's. */
  consoles: { id: string; label: string; platforms: string[]; kinds: ScrapedSize[] }[]
  /** pistonTV's other downloads, for comparison. */
  others: { label: string; files: number; bytes: number }[]
  /** Room left on the drive, in bytes. */
  free?: number
}

/** What scraping would do, as it's set: each console's games and how many still need something, and the most lookups those chosen would take. */
export interface ScrapePlan {
  consoles: { id: string; label: string; games: number; left: number }[]
  games: number
  lookups: number
}

/** How ScreenScraper is getting on (Settings → Scraping). */
export interface ScraperStatus {
  /** This build may use it (it has pistonTV's own credentials). */
  available: boolean
  /** Who's signed in. */
  user: string | null
  /** Fanart being made smaller. */
  shrinking?: { done: number; total: number }
  /** It scrapes by itself: every game that's missing something, and new ones as they're added. */
  auto: boolean
  /** Under way: by itself, or started by hand and neither done nor stopped. */
  on: boolean
  /** What it gets for each game. */
  items: ScrapeItem[]
  /** The consoles it's for (their tabs' ids); null for all. */
  consoles: string[] | null
  /** The one tab it's going through (its Customize window), if that's what was started. */
  tab: string | null
  working: boolean
  /** Why it stopped: a wrong password, the day's lookups used up, the site too busy, this version turned away, or no answer. */
  trouble: 'login' | 'quota' | 'closed' | 'busy' | 'refused' | 'offline' | null
  /** This run's games: gone through, in all, and found. */
  done: number
  total: number
  found: number
  /** The account's lookups today, and how many it may have. */
  today?: number
  perDay?: number
  /** When they start over (ms): midnight in France. */
  resetsAt?: number
}
/** A game on ScreenScraper that one of yours might be. */
export interface ScraperMatch {
  id: string
  name: string
  year?: number
  publisher?: string
}

/** Rows: a sideways-scrolling row of poster cards per collection. Grid: wide cards, scrolling down. */
/** 'spotlight': an old saved layout (Spotlight was removed); read as rows. */
export type SteamLayout = 'rows' | 'grid' | 'spotlight'

/** The Shelf's picture, logo and description for the item the cursor's on (each where it's known). */
export interface SpotlightDetails {
  backdrop?: string
  /** The backdrop is a console game's screenshot (small, often pixel art), not a wide hero. */
  snap?: boolean
  logo?: string
  description?: string
  /** A console game's screenshot and gameplay clip (ES-DE's), for the Shelf's Screenshot and Video pictures. */
  screenshot?: string
  /** Its title screen, for Home's Title screen picture. */
  titlescreen?: string
  video?: string
  /** The video is the console's commercial (the Alpha theme's default media), the game having no clip of its own. */
  videoIsDefault?: boolean
  /** All its pictures in play (title screen, screenshot), for Game art: Screenshot's slideshow. */
  screenshots?: string[]
  /** A picture of its own disc, floppy or cartridge (ES-DE's physicalmedia), for Game art: Physical media. */
  medium?: string
  /** What its file says it came on, where a system had more than one: a PlayStation 2 game's CD (a blue one, not a DVD), a home computer's tape or disk. */
  cameOn?: 'cd' | 'tape' | 'disk'
  /** From ES-DE's gamelist, for a console game: who made it, how many can play, its rating (0–1). */
  developer?: string
  players?: string
  rating?: number
  /** And its main genre and year, for lists whose cards don't carry them (Home's). */
  genre?: string
  year?: number
}

/** The tabs with lists of things in them: every one in tabs.ts's list but Home and Apps. */
export type LayoutTab = Exclude<ListedTab, 'home' | 'apps'>
/** The consoles' tabs, Arcade's with them (main/library/systems.ts has each one's games). */
export type ConsoleTab = Exclude<LayoutTab, 'steam' | 'media' | 'music'>
/** A tab you made, gathering several systems. */
export type CustomTabId = `custom:${string}`
export interface CustomTab {
  id: CustomTabId
  name: string
  /** The systems it gathers, in the order chosen: consoles, Arcade, or its boards. */
  systems: ConsoleTab[]
  /** The system whose logo it wears; without one, its name. */
  logo?: ConsoleTab
  /** Its systems' own tabs are switched off while it has them. */
  hideOwn?: boolean
}
/** Any tab with lists of things in them, yours included. */
export type AnyTab = LayoutTab | CustomTabId
/** Tabs that can be switched off in Settings (Home always shows). */
export type HideableTab = AnyTab | 'apps'
/** Where the tabs go, in order: the top bar (after Home) and the More screen. */
export type TabArrangement = { bar: HideableTab[]; more: HideableTab[] }
/** The tabs that show, and the ones you made (their names and systems). `scroll`: the bar scrolls through every tab, so they're all in `bar`, with none in More. */
export type TabsShown = TabArrangement & { custom: CustomTab[]; scroll: boolean }
/** A system a combined tab can gather, and how many games it has. */
export interface TabSystem {
  tab: ConsoleTab
  games: number
}

/** Screens with a recently played row, which can be laid out apart from the rest. */
export type RecentsTab = 'home' | 'steam' | ConsoleTab

/** A library tab (Steam, Switch): sections of games and how to lay them out. */
/** Select on a console game: the game options window. */
export interface EmulatorChoice {
  /** A RetroArch core's name (`swanstation`), or '' for the console's own default. */
  id: string
  name: string
}

export interface GameOptions {
  title: string
  /** The name before any rename. */
  originalTitle: string
  renamed: boolean
  emulators: EmulatorChoice[]
  /** The choice in use ('' = the default). */
  emulator: string
  /** What Delete removes. */
  files: { count: number; bytes: number }
  /** Its card's art: the cover, else the wide picture. */
  cover?: string
  /** Minutes pistonTV has timed it running; missing if never played. */
  playtime?: number
  /** ISO date (YYYY-MM-DD); missing if never played. */
  lastPlayed?: string
}

/** Start on an app: what it opens in, its use, and (a program of its own) its version and size. */
export interface AppDetails {
  /** Its tile's id (`netflix`), whichever card Start was pressed on. */
  id: string
  name: string
  tile?: string
  /** "Chrome", "VacuumTube", "a Steam shortcut". */
  opensIn: string
  /** Minutes it's been open; missing if never opened. */
  playtime?: number
  /** ISO date (YYYY-MM-DD); missing if never opened. */
  lastPlayed?: string
  /** "312.4 MB", for a program of its own. */
  size?: string
  version?: string
  /** Its Flatpak can be updated from here. */
  updatable: boolean
  /** On Home's Favorite Apps. */
  onHome: boolean
}

/** Start on a Steam game: what's known of it from Steam's own files. */
export interface SteamGameDetails {
  title: string
  cover?: string
  /** Minutes Steam has counted; missing if never played. */
  playtime?: number
  /** ISO date (YYYY-MM-DD); missing if never played. */
  lastPlayed?: string
  /** Bytes the install takes. */
  bytes?: number
  /** Unlocked of all there are, where the game has achievements. */
  achievements?: { achieved: number; total: number }
  /** A non-Steam game added to Steam (Heroic, Lutris...): Steam can open its page but not verify it. */
  shortcut?: boolean
  /** Owned, not on this box: the panel offers Install. */
  notInstalled?: boolean
}

export interface LibraryTab {
  layout: SteamLayout
  /** For the "Recently played" row, which can differ from the others. */
  recentsLayout: SteamLayout
  rows: CollectionRow[]
  /** Switches for the tab's Customize window (Steam's Free-to-play games, Not installed). */
  switches?: { id: string; label: string; detail?: string; on: boolean }[]
}

export interface MusicTrack {
  /** Path relative to the music folder; what's saved. */
  file: string
  /** Shown in Settings. */
  name: string
  /** Who made a built-in track and its licence, shown beside it (CC BY asks for credit). */
  credit?: string
  /** Ships with pistonTV (else it's one of yours, from the music folder). */
  builtIn?: boolean
  /** Yours: the artist, from a file named "Artist - Title". */
  artist?: string
  /** Yours: the subfolder it's in, as an album ("Album/Track.wav"). */
  album?: string
}

export type MusicVolume = 'low' | 'medium' | 'high'
/** The bar's second row, the song playing: drops down as each starts then folds away, stays open, or never shows. */
export type MusicBar = 'auto' | 'always' | 'off'

/** The app's look (Settings → Theme): shared/theme.ts. */
export type { InkOptions, IronOptions, SignalOptions, StripesOptions, ThemeId, ThemeOptions, ToyOptions } from './theme'
/** Now playing's visualizer, beside the cover: a broken neon orb, a glowing wave of the spectrum, a ring of light, all of them taking turns on the beat ('both', shown as Mix), or none. */
export type VisualizerLook = 'orb' | 'wave' | 'ring' | 'horizon' | 'scope' | 'nebula' | 'corridor' | 'ribbon' | 'lightspeed' | 'storm' | 'both' | 'off'
/** How Now playing's cover moves: 'lots' is Dance; 'groove' rocks in time; 'cycle' is All (taking turns). ('little', a smaller dance, was
 *  dropped 2026-12-13: read as Dance.) */
export type CoverMotion = 'lots' | 'groove' | 'pulse' | 'record' | 'glow' | 'drift' | 'speaker' | 'holo' | 'still' | 'cycle' | 'hidden'
/** How hard the visualizer works: all of it (a fast machine), a lighter version (a slow one), or none. */
export type VisualizerPower = 'fast' | 'slow' | 'off'

/** Background sound plays in two layers at once: music, and ambience under it. */
export type MusicKind = 'music' | 'ambience'

/** One layer as the page plays it: one track looping, or several in random order. */
export interface MusicLayer {
  /** One track loops; several play in this order, or at random when `shuffle`. */
  urls: string[]
  /** Each url's track file (as MusicTrack.file), so Settings can name what's playing. */
  files: string[]
  shuffle: boolean
  volume: number
  /**
   * Each track's own volume against the included music's loudness (1: as loud; a loud master
   * less), or null where it isn't known yet (the page asks music.loudness as it starts). Unset: all 1.
   */
  gains?: (number | null)[]
}

/** A named list of music tracks, chosen in Settings → Music like a single track. */
export interface Playlist {
  id: string
  name: string
  /** Track files (as MusicTrack.file), in play order. */
  files: string[]
  shuffle: boolean
}

/** What a file browser shows besides folders: audio (music), pictures and videos (backdrops), or everything (the Files app). */
/** The games folder and the consoles found in it (Settings → Library). */
export interface ConsoleStatus {
  /** The folder holding a folder per console (roms/psx, roms/snes...). */
  root: string
  exists: boolean
  /** Where it came from: chosen in Settings, EmuDeck's, found (an Emulation/roms folder), or none found (the default, missing). */
  source: 'chosen' | 'emudeck' | 'found' | 'none'
  /** EmuDeck's own roms folder, when EmuDeck is installed. */
  emudeckRoot: string | null
  /** Each console with games, whether its emulator's installed (it has a tab), and which emulator that is. */
  systems: { tab: string; label: string; games: number; ready: boolean; emulator: string }[]
}

export type BrowseKind = 'audio' | 'backdrop' | 'video' | 'all'

/** A place in the file browser (adding your own music or backdrops): a home folder, a drive, a subfolder, or a file. */
export interface BrowseEntry {
  name: string
  path: string
  kind: 'folder' | 'drive' | 'file'
  /** Files, browsing 'all': bytes, when it last changed (ms), and what the Files app can show of it. */
  size?: number
  modified?: number
  media?: 'image' | 'video' | 'audio'
}

/** The backdrop's time of day: following the clock, or held at one moment. */
export type BackdropTime = 'auto' | 'dawn' | 'day' | 'sunset' | 'night'
/** How sharp (and how much work) the consoles' own tab backdrops are: background/products.ts. */
export type ConsoleBackdropQuality = 'high' | 'medium' | 'low'

/** Which animated backdrop is drawn behind every screen. */
/** Dot Wave's colours, and its speeds. */
export type DotWaveColor = 'grey' | 'orange' | 'cyan' | 'violet'
/** Hex Field's colours. */
export type HexFieldColor = 'vaportv' | 'ocean' | 'violet' | 'emerald' | 'graphite'
/** Gradient Drift's colors. */
export type DriftColor = 'ember' | 'tide' | 'dusk' | 'aurora' | 'piston'
export type StudioColor = 'orange' | 'black' | 'purple' | 'red' | 'green' | 'blue'
export type DiamondColor = 'pistontv' | 'white' | 'ice' | 'violet' | 'holo'
/** How fast Gradient Drift's pretend pointer goes round the screen. */
export type DriftSpeed = 'slow' | 'gentle' | 'lively'
export type DotWaveSpeed = 'still' | 'slow' | 'gentle' | 'lively'

export type BackdropStyle = 'sea' | 'cityrain' | 'dotwave' | 'hexfield' | 'diamond' | 'aurora' | 'drift' | 'waves' | 'tunnel' | 'studio' | 'custom'

/** One of your own backdrops: a picture or video in ~/Pictures/pistonTV Backdrops. */
export interface CustomBackdrop {
  /** Its file name in the folder; what's saved. */
  file: string
  name: string
  kind: 'image' | 'video'
  url: string
}

export interface Settings {
  /** Each screen's Recents layout (by default, its tab's layout; Rows on Home). */
  recentsLayouts: Record<RecentsTab, SteamLayout>
  favoritesLayout: SteamLayout
  /** Each layer's tracks: built in, then those in the music folder (Ambience/ for ambience, the rest music). */
  musicTracks: Record<MusicKind, MusicTrack[]>
  /** Music's playlists: those made in Settings, or the built-in one until any are changed. */
  playlists: Playlist[]
  /** Each layer's choice: a track (its file), 'shuffle' for all of them at random, 'playlist:<id>', or null for none. */
  music: string | null
  ambience: string | null
  musicVolume: MusicVolume
  /** Music's one volume, 0–100: background music and the songs you play alike (shared/musicLevel.ts). */
  musicLevel: number
  ambienceVolume: MusicVolume
  /** Ambience's volume, 0–100 (Settings → Audio → Volume). */
  ambienceLevel: number
  musicVisualizer: VisualizerLook
  musicCoverMotion: CoverMotion
  musicVisualizerPower: VisualizerPower
  backdrop: BackdropStyle
  /** Home's own backdrop, or null when it shows the same as the other screens. */
  homeBackdrop: BackdropStyle | null
  /** Tabs with a backdrop of their own, by tab id (the stored choice, as Customize shows it). */
  tabBackdrops: Partial<Record<string, BackdropStyle>>
  /** Your own backdrops: the one that loops (its file), or 'shuffle' for all of them. */
  backdropFile: string | null
  /** Your own backdrops left out of the shuffle (their files). */
  backdropShuffleOff: string[]
  customBackdrops: CustomBackdrop[]
  backdropTime: BackdropTime
  /** How fast Gradient Drift moves. */
  driftSpeed: DriftSpeed
  /** Star Tunnel's colours. */
  tunnelColors: 'nebula' | 'starlight' | 'ice' | 'ember'
  /** Dot Wave's colour and how fast its swells roll. */
  dotWaveColor: DotWaveColor
  dotWaveSpeed: DotWaveSpeed
  /** Hex Field's colours. */
  hexFieldColor: HexFieldColor
  diamondColor: DiamondColor
  studioColor: StudioColor
  driftColor: DriftColor
  consoleBackdropQuality: ConsoleBackdropQuality
  /** Settings → Performance: each console's tab shows it turning slowly; off, just its logo. */
  spinningConsoles: boolean
  /** Settings → Performance → Studio motion: the Studio backdrop's camera follows your scrolling and dust drifts in it; off, it holds still. */
  studioMotion: boolean
  backdropQuality: BackdropQuality
  panelEffects: PanelEffects
  /** The preset picked for this machine on its first run (Performance marks it Recommended). */
  performanceDetected: PerformanceTier | null
  /** Where music is read from, for the hint in Settings. */
  musicFolder: string
  /** Switching the controller off puts the box to sleep (while pistonTV is on screen). */
  sleepOnControllerOff: boolean
  /** With sleepOnControllerOff: a few seconds' warning first, cancelled by switching it back on. */
  sleepWarning: boolean
  /** Installed Steam games' trailers fetched from Steam's store for the list view (default on). */
  steamTrailers: boolean
  /** HDR films shown in HDR (default off). */
  videoHdr: boolean
  passthrough: boolean
  /** What each controller button does. */
  controls: Controls
  /** The films' subtitles: font and what's behind the words (both players). */
  subtitleStyle: SubtitleStyle
  /** The two-button presses: close, sound off, Report a problem. */
  combos: Combos
  /** Keyboard keys for the actions and two-button presses ('' = none). */
  keys: KeyBinds
  /** Screensaver delay in minutes (0 = off), and where it reads photos. */
  screensaverDelay: number
  screensaverStyle: ScreensaverStyle
  screensaverClock: ScreensaverClockSpot
  /** Your photos' date and album shown over them in the slideshow. */
  screensaverDetails: boolean
  screensaverSources: ScreensaverSources
  screensaverFolder: string
  /** Which machines Console Museum shows. */
  museumShows: MuseumShows
  /** Last 4 characters of the SteamGridDB key, or null if none is set. */
  steamGridDbKeyHint: string | null
  /** The first-launch SteamGridDB key window has been shown. */
  steamGridDbAsked: boolean
  /** Last 4 characters of the Brave Search API key, or null if none is set. */
  braveSearchKeyHint: string | null
}

/** What the screensaver shows: a slideshow, the backdrop with a big clock, or a clock with the weather. */
export type ScreensaverStyle = 'slideshow' | 'backdrop' | 'consoles' | 'studio' | 'museum' | 'clock'

/** Console Museum's machines: every one there's a model of, or only those you have games for. */
export type MuseumShows = 'all' | 'yours'

/** Where the big clock sits (backdrop and clock styles): moving every minute so it can't burn in, or held still. */
export type ScreensaverClockSpot = 'moving' | 'topLeft' | 'bottomLeft' | 'center'

/** Which pictures the slideshow mixes together. */
export interface ScreensaverSources {
  /** Hero banners of your Steam and emulated games. */
  gameArt: boolean
  /** Screenshots taken in Steam. */
  screenshots: boolean
  /** Your screensaver folder, and anything add-ons sync into it. */
  photos: boolean
}

export interface ScreensaverPhoto {
  url: string
  kind: 'art' | 'screenshot' | 'photo'
  /** Game name, shown small over game art and screenshots. */
  caption?: string
  /** The game's logo, shown instead of the caption where there is one. */
  logo?: string
  /** Your photos: the folder it's in, and when it was taken (ISO date) if its folder's index says. */
  album?: string
  taken?: string
}

export interface ScreensaverData {
  /** Minutes of no input before it starts; 0 for never. */
  delayMinutes: number
  style: ScreensaverStyle
  clockSpot: ScreensaverClockSpot
  /** Show your photos' date and album. */
  photoDetails: boolean
  /** Console Museum showing only yours: the tabs with games in them, even switched off. Null: every machine. */
  museumTabs: string[] | null
  /** For the slideshow, in no particular order (empty for the other styles). */
  photos: ScreensaverPhoto[]
}

export interface BluetoothDevice {
  address: string
  name: string
  kind: 'audio' | 'controller' | 'keyboard' | 'mouse' | 'phone' | 'other'
  paired: boolean
  connected: boolean
}

export interface BluetoothStatus {
  /** There's a Bluetooth adapter. */
  available: boolean
  powered: boolean
  /** Find devices is searching. */
  scanning: boolean
  /** What's under way for one device ("Pairing…"). */
  busy: { address: string; doing: string } | null
  /** Paired devices, and while searching, ones found nearby. */
  devices: BluetoothDevice[]
}

/** A TV found on the network (Settings → Controls). */
export interface FoundTvInfo {
  id: string
  name: string
  ip: string
}

export interface TvStatus {
  /** The TV set up, if there is one. */
  tv: { name: string; ip: string; input: number; turnOn: boolean; turnOff: boolean; volumeButton: number | null } | null
}

export interface TvPatch {
  input?: number
  turnOn?: boolean
  turnOff?: boolean
  /** The controller button that makes the D-pad the TV's volume while held; null for none. */
  volumeButton?: number | null
}

export interface WifiNetwork {
  ssid: string
  /** 0-100 */
  signal: number
  /** Needs a password. */
  secure: boolean
  /** Joined before: connects without asking. */
  saved: boolean
  connected: boolean
}

export interface WifiStatus {
  /** There's a Wi-Fi adapter. */
  available: boolean
  enabled: boolean
  /** Connected by cable too. */
  wired: boolean
  busy: { ssid: string; doing: string } | null
  networks: WifiNetwork[]
}

export interface GooglePhotosStatus {
  /** The add-on is set up (a Google client in config.json). */
  enabled: boolean
  signedIn: boolean
  /** The sign-in includes Drive (sign-ins from before the Drive sync need redoing). */
  driveAllowed: boolean
  /** Photos saved from Google Photos so far. */
  photoCount: number
}

export interface GoogleDriveStatus {
  /** The folder being mirrored (or looked for). */
  folderName: string
  /** Whether it was found at the last sync; null before the first. */
  found: boolean | null
  photoCount: number
  /** When the last sync finished (ms since epoch), or null. */
  lastSync: number | null
  syncing: boolean
  error: string | null
}

export interface DriveFolder {
  id: string
  name: string
  /** Recently changed (backed-up PC folders show up here), top of My Drive, or shared with you. */
  where: 'recent' | 'mine' | 'shared'
}

export interface GooglePhotosProgress {
  state: 'downloading' | 'done' | 'failed'
  done: number
  total: number
  error?: string
}

/** What's set up, as the Desktop Mode setup window sees it. */
/** EmuDeck: set up (its games folder is there), only downloaded, or not here. */
export type EmuDeckState = 'ready' | 'downloaded' | 'none'

export interface InstallStatus {
  emudeck: EmuDeckState
  /** Every app tile and whether it opens here yet. */
  apps: { id: string; name: string; state: AppState }[]
  /** The AppImage this window was opened from, if any. */
  running: string | null
  /** The AppImage pistonTV's Steam shortcut runs, if there is one. */
  appImage: string | null
  shortcut: boolean
  autostart: boolean
  wake: boolean
  /** Chrome's policy for pistonTV for Netflix is in place. */
  netflix: boolean
  /** Steam's startup movie is pistonTV's intro. */
  bootVideo: boolean
  steamRunning: boolean
}

/** The system's own battery (a Steam Deck's), for the top bar. */
export interface BatteryState {
  percent: number
  /** Plugged in: charging, or full. */
  charging: boolean
}

/** Settings → General → Intro, and what the intro plays. */
export interface IntroSettings {
  /** 'off', 'default' (pistonTV's own) or a file in the intro folder. */
  choice: string
  /** What to play (page-relative or a local-file URL), or null for none. */
  url: string | null
  choices: { id: string; name: string }[]
  /** Where your own intros go, for Settings to say (with ~ for home). */
  folder: string
}

/** A newer pistonTV on GitHub, with what changed in each release since this one. */
export interface UpdateInfo {
  current: string
  version: string
  /** The AppImage's size in bytes. */
  size: number
  /** Newest first: each release's notes (Markdown, from CHANGELOG.md). */
  notes: { version: string; date: string | null; body: string }[]
}

/** A Flatpak (app or runtime) with an update waiting: what Discover would offer in Desktop Mode. */
export interface SystemUpdate {
  id: string
  name: string
  branch: string
  /** A runtime or extension the apps run on, rather than an app. */
  runtime: boolean
}

/** Settings and the update window's view of updates. */
export interface UpdateState {
  current: string
  /** False in builds that don't update themselves (the author's, with extras). */
  enabled: boolean
  update: UpdateInfo | null
  /** The last check failed: why. */
  error: string | null
  /** The version skipped with Skip this version. */
  dismissed: string | null
  /** The version put off with Later, and until when (ms). */
  later: { version: string; until: number } | null
  /** Whether this box is in the daily count (main/dailyCount.ts). */
  counted: boolean
}

/** Setup's root files gone missing (SteamOS updates discard /etc changes not on their keep list). */
export interface SetupDamage {
  /** The controller wake rule (moved to /etc/previous). */
  wake: boolean
  /** The Chrome policy that installs pistonTV for Netflix (and turns off websites' notifications). */
  netflix: boolean
  /** That policy is there but from an older pistonTV (a new one changed it), rather than removed by an update. */
  netflixOutdated?: boolean
  /** The keep list that carries both through updates. */
  keep: boolean
  /** The user has an admin password to repair with. */
  password: boolean
}

export interface InstallOptions {
  /** Open pistonTV when Gaming Mode starts. */
  autostart: boolean
  /** Let a controller wake the box (needs the admin password). */
  wake: boolean
  /** Make pistonTV's intro Steam's startup movie. */
  bootVideo: boolean
  /** Apps to set up as well (ids): installed from Flathub, websites added to Steam. */
  apps: string[]
  /** Get EmuDeck if it isn't here, and open it once pistonTV is in place. */
  emudeck: boolean
}

export interface SteamTvApi {
  /** Running on a Steam Deck (its hardware's name): Steam's console is the Deck there, a Steam Machine elsewhere. */
  isSteamDeck: boolean
  getHome(): Promise<HomeData>
  getWeather(): Promise<Weather | null>
  /** Today's sunrise/sunset for the configured location, or null when none is set. */
  getSunTimes(): Promise<SunTimes | null>
  /** Resolves false when there is nothing on this box to launch for the item. */
  launch(kind: LaunchKind, id: string, name?: string): Promise<boolean>
  /** Select + Start is closing an app (name if known), then done; returns an unsubscribe. */
  /** A game pistonTV started gave up by itself. */
  onTrouble(callback: (trouble: LaunchTrouble) => void): () => void
  onClosing(callback: (state: { active: boolean; name?: string }) => void): () => void
  /** True while another app (Steam's menu) has gamescope's input focus, which our window isn't told about. */
  onSteamFocus(callback: (away: boolean) => void): () => void
  /** Closes steamtv; under Steam this returns to Gaming Mode. */
  quit(): Promise<void>
  /** Power menu: exit to desktop or Steam, sleep, restart, power off. Resolves false if it couldn't. */
  power(action: PowerAction): Promise<boolean>
  /** Why the box must stay awake (something holds a sleep block, e.g. a long copy), or null. */
  sleepBlocker(): Promise<string | null>
  /** Raises (1) or lowers (-1) the system volume a step; the new level (0–100), or null if it couldn't. */
  stepVolume(direction: 1 | -1): Promise<{ level: number; muted: boolean } | null>
  getSettings(): Promise<Settings>
  /** ScreenScraper: console games' details, pictures and clips, with the person's own account. */
  scraper: {
    status(): Promise<ScraperStatus>
    onStatus(callback: (status: ScraperStatus) => void): () => void
    /** Checks the account and keeps it (nothing's fetched until it's started); throws in words for the person. */
    signIn(user: string, password: string): Promise<ScraperStatus>
    signOut(): Promise<ScraperStatus>
    /** The same, with the account's lookups asked for again if they aren't known, or were a while ago. */
    refresh(): Promise<ScraperStatus>
    /** Scraping by itself, on or off (off stops it). */
    setAuto(on: boolean): Promise<ScraperStatus>
    /** Goes through the games once, or stops (what's been fetched stays). */
    setOn(on: boolean, tab?: string): Promise<ScraperStatus>
    /** What to get, or for which consoles (null: all). */
    setOptions(change: { items?: ScrapeItem[]; consoles?: string[] | null }): Promise<ScraperStatus>
    /** `tab`: for that tab's games alone, whichever consoles are chosen. */
    plan(tab?: string): Promise<ScrapePlan>
    /** The room what's been scraped takes: all of it, or one tab's games'. */
    storage(tab?: string): Promise<ScrapedStorage>
    /** Deletes these kinds; everywhere, it switches them off too. */
    remove(kinds: ScrapedKind[], where: ScrapedWhere): Promise<ScraperStatus>
    /** Makes the large fanart smaller, every picture kept: how many it did, and the room that freed. */
    shrink(where: ScrapedWhere): Promise<{ files: number; bytes: number }>
    /** Fetches deleted ones again, a lookup each. `run`: the tab to go through for it. */
    getAgain(kinds: ScrapedKind[], where: ScrapedWhere, run?: string): Promise<ScraperStatus>
    /** What a game's matched to, and whether matching it can be offered. */
    match(id: string): Promise<{ offered: boolean; name?: string; none?: boolean }>
    matches(id: string, query?: string): Promise<ScraperMatch[]>
    /** The right game, by hand; null for none of them. */
    choose(id: string, match: string | null): Promise<void>
  }
  /** Artwork window for console games: SteamGridDB matches, covers, and choosing one by hand. */
  art: {
    /** The background downloads now. */
    progress(): Promise<ArtProgress>
    /** The background downloads as they go (a few times a second at most). */
    onProgress(callback: (progress: ArtProgress) => void): () => void
    /** SteamGridDB's matches (none without its key), and the web search to offer. */
    search(
      id: string,
      query?: string
    ): Promise<{
      title: string
      webQuery: string
      /** Who answers "Search the web": Brave (with a key) or DuckDuckGo. */
      webSource: string
      /** Whether the libretro thumbnails cover this platform. */
      libretro: boolean
      /** Whether a SteamGridDB key is set (no key: no matches). */
      sgdb: boolean
      matches: { id: number; name: string; year?: number }[]
    }>
    /** Web image search results. */
    webSearch(query: string): Promise<{ url: string; thumb: string; width?: number; height?: number; source?: string }[]>
    /** libretro thumbnail box art whose names match the game (or `query`). */
    libretro(id: string, query?: string): Promise<{ url: string; thumb: string; name: string }[]>
    /** Uses a picture (cropped to a cover) as the game's cover; `thumb` if the full one won't download. */
    chooseWeb(id: string, url: string, thumb?: string): Promise<void>
    covers(id: string, gameId: number): Promise<{ url: string; thumb: string }[]>
    choose(id: string, gameId: number, cover: string): Promise<void>
    reset(id: string): Promise<void>
  }
  /** Select on a console game: rename it, move it to another emulator, or delete it. */
  /** Game playlists (your own lists of games, on Home or a tab's left bar). */
  media: {
    /** The servers signed in to. */
    accounts(): Promise<MediaAccountInfo[]>
    /** Emby and Jellyfin servers answering on the network. */
    discover(): Promise<MediaServer[]>
    /** The server at a typed address; throws if none answers. */
    check(address: string): Promise<MediaServer>
    signIn(server: MediaServer, user: string, password: string): Promise<MediaAccountInfo[]>
    signOut(key: string): Promise<MediaAccountInfo[]>
    /** Continue watching from every server, newest first: empty when signed in to none; throws if every one failed. */
    /** Folders of your own videos: ~/Videos and those added; adding or removing one gives the list again. */
    localFolders(): Promise<LocalVideoFolder[]>
    addLocalFolder(path: string): Promise<LocalVideoFolder[]>
    removeLocalFolder(path: string): Promise<LocalVideoFolder[]>
    /** Reads the folders again now (they're read every minute or so anyway). */
    rescanLocal(): Promise<LocalVideoFolder[]>
    resume(): Promise<MediaItem[]>
    /** The Media tab's top lists; a server that fails just drops out. */
    lists(): Promise<MediaLists>
    /** Every server's libraries of films and shows (not music, books, photos or live TV). */
    libraries(): Promise<MediaLibrary[]>
    /** Every film and show on every server, by name (voice search's playlists); kept a few minutes. */
    catalog(): Promise<MediaItem[]>
    /** A show's page: details, seasons, the next episode. */
    show(source: string, seriesId: string): Promise<MediaShow>
    /** One film, show or episode with its summary and genres, for the details panel. */
    details(source: string, id: string): Promise<MediaItem>
    /** A list's server pictures fetched ahead into the disk cache (list view), so scrolling never waits on the server. */
    warmImages(addresses: string[]): void
    /** Marks it favourite or not, on its server; resolves to the new state. */
    setFavorite(source: string, id: string, on: boolean): Promise<boolean>
    /** Marks it (a show: every episode) watched or not, on its server. */
    setWatched(source: string, id: string, on: boolean): Promise<void>
    /** One season's episodes, in order. */
    episodes(source: string, seriesId: string, seasonId: string): Promise<MediaItem[]>
    /** A page of a library, sorted and (unwatched) filtered by the server. */
    libraryPage(library: Pick<MediaLibrary, 'source' | 'id' | 'type'>, sort: MediaSort, unwatched: boolean, start: number, limit: number): Promise<MediaPage>
    /** The posters its server's metadata sources have for a film or show (none for one they couldn't identify). */
    coverChoices(source: string, id: string): Promise<MediaCoverChoice[]>
    /** Makes a picture its poster on the server: a coverChoices one (with its provider), or any from the web. */
    setCover(source: string, id: string, pick: { url: string; thumb?: string; provider?: string }): Promise<void>
    /** `codecs`: what the player can decode beyond H.264 ('hevc'), so the server needn't convert it. */
    playback(source: string, itemId: string, choice?: MediaChoice, codecs?: string[]): Promise<MediaPlayback>
    /** Plays it in mpv, over pistonTV; true once it's been watched and closed, false if mpv couldn't run (play it in the page then). */
    /** Pauses the film or show playing in mpv, if one is. */
    pauseExternal(): Promise<void>
    playExternal(source: string, itemId: string, fromStart?: boolean): Promise<boolean>
    /** 'cancel': it's not being played after all (closed before it started); only ends the server's conversion. */
    report(event: 'start' | 'progress' | 'stop' | 'cancel', playback: MediaPlayback, positionSeconds: number, paused: boolean): Promise<void>
  }
  gamePlaylists: {
    /** Every playlist, its games as cards, for Settings. */
    list(): Promise<PlaylistRow[]>
    /** The playlists set to show on `tab`, their games as cards, for its left bar. */
    forTab(tab: AnyTab): Promise<PlaylistRow[]>
    /** Every playlist, and whether this game is in it, for its game menu. */
    forGame(id: string): Promise<PlaylistChoice[]>
    /** A new playlist showing on `showOn`, with this game in it if one is given; resolves with its id. */
    create(name: string, showOn: PlaylistPlace[], gameId?: string): Promise<string>
    /** A new Home playlist of these games, films and shows (Claude's, from voice search), remembering what was asked; resolves with its id. */
    createFrom(name: string, items: string[], request: string): Promise<string>
    /** Puts these in the playlist (`add`), or takes them out; how many changed. */
    changeItems(playlist: string, items: string[], add: boolean): Promise<number>
    /** Keep it fresh on or off (Claude's playlists). */
    setFresh(playlist: string, on: boolean): Promise<void>
    /** Claude's playlists made again when due (Keep it fresh); calls back when one changed. */
    onChanged(listener: () => void): () => void
    /** Where it shows; ignored if empty (a playlist always shows somewhere). */
    setShowOn(playlist: string, showOn: PlaylistPlace[]): Promise<void>
    /** Puts the game in the playlist or takes it out; whether it's in it now. */
    toggle(playlist: string, gameId: string): Promise<boolean>
    rename(playlist: string, name: string): Promise<void>
    move(playlist: string, direction: 'up' | 'down'): Promise<void>
    /** All of them in this order (Settings → Home's list, as moved). */
    order(ids: string[]): Promise<void>
    /** How it shows on Home (one grid at most: another grid becomes a carousel). */
    setHomeStyle(playlist: string, style: SectionStyle): Promise<void>
    delete(playlist: string): Promise<void>
  }
  game: {
    options(id: string): Promise<GameOptions>
    /** A Steam game's playtime, last play, size and achievements; null when it isn't installed. */
    steam(id: string): Promise<SteamGameDetails | null>
    /** Hands the game to Steam: its page in Steam's library, or checking its files. */
    openInSteam(id: string, what: 'page' | 'verify'): Promise<void>
    /** Steam's install window for a game owned but not installed. */
    install(id: string): Promise<void>
    /** A Steam tab Customize switch (free, notInstalled). */
    setSteamSwitch(id: string, on: boolean): Promise<void>
    /** An app tile's (`netflix`), or the app behind a Recents card (`app:…`, `shortcut:…`); null when it isn't one of the apps. */
    app(id: string): Promise<AppDetails | null>
    /** Updates an app's program; whether there was anything new. */
    updateApp(id: string): Promise<boolean>
    /** A new name, or null for the file's own. */
    rename(id: string, name: string | null): Promise<void>
    /** A RetroArch core's name, or '' for the console's default. */
    setEmulator(id: string, emulator: string): Promise<void>
    /** Deletes the game's files from the drive for good. */
    delete(id: string): Promise<void>
  }
  /** Desktop Mode setup. Install and uninstall resolve with an error message, or null when done. */
  setup: {
    status(): Promise<InstallStatus>
    install(options: InstallOptions): Promise<string | null>
    uninstall(): Promise<string | null>
    gamingMode(): Promise<void>
    onProgress(callback: (line: string) => void): () => void
    /** What a SteamOS update took from setup's root half, for the repair window in Gaming Mode. */
    damage(): Promise<SetupDamage & { dismissed: string | null }>
    /** Puts it back with the admin password: null when done, else why not. */
    repair(password: string): Promise<string | null>
    /** Later: the window doesn't open by itself again for this same damage. */
    dismissRepair(key: string): Promise<void>
  }
  /** The tabs that show, in the bar (after Home) and under More: those with something to show and not switched off. */
  getAvailableTabs(): Promise<TabsShown>
  /** A games tab's lists: Steam's, a console's, or a combined tab's. */
  getTab(tab: 'steam' | ConsoleTab | CustomTabId): Promise<LibraryTab>
  /** Voice search with Claude Code, when it's set up: which of `library` (one line each) was meant by what was heard; null without it. */
  smartSearch(heard: string, library: string[], context?: SearchContext): Promise<SmartPicks | null>
  /** Adds or removes a Switch game from Favorites; resolves with whether it's now a favourite. */
  toggleFavorite(id: string): Promise<boolean>
  /** Takes a game out of Recently played until it's next played. */
  removeFromRecents(id: string): Promise<void>
  /** Calls back when new art has been downloaded; returns an unsubscribe. */
  /** Select + Start held with pistonTV in front (the media player closes its video on it). */
  onCloseCombo(callback: () => void): () => void
  onArtUpdated(callback: () => void): () => void
  /** Listens once (for a search unless said; in English unless `language` says); what happens comes through onVoice. */
  startVoice(purpose?: VoicePurpose, options?: { language?: string; prompt?: string }): void
  stopVoice(): void
  /** Send: stops listening now and works out what was said so far. */
  finishVoice(): void
  /** Clear: forgets what's been said so far and goes on listening. */
  clearVoice(): void
  /** Titles to help speech recognition spell names. */
  setVoiceHints(titles: string[]): void
  /** Voice search's progress, whoever started it (a remote's Menu tap, or the search screen). */
  onVoice(callback: (state: VoiceState, purpose: VoicePurpose) => void): () => void
  /** Talking to Claude: the mic's level as it records (0 to 1), and whether speech has been heard yet. */
  onVoiceLevel(callback: (level: number, speech: boolean) => void): () => void
  /** The Music app's library: places to start, a folder's contents, songs' tags and covers. */
  music: {
    places(): Promise<MusicPlace[]>
    browse(dir: string): Promise<MusicEntry[]>
    tags(paths: string[]): Promise<MusicTags[]>
    /** Folders' covers and names for the grid, a few at a time; in the order asked. */
    folders(paths: string[]): Promise<MusicFolder[]>
    /** Folders and songs, in every place, whose names match. */
    search(query: string): Promise<MusicEntry[]>
    /** A spoken request through Claude Code: the albums meant, and their songs to play. Null without Claude Code. */
    ask(heard: string): Promise<MusicAnswer | null>
    /** The screen opened or closed: a remote's Menu searches music while it's up. */
    setOpen(open: boolean): void
    /** Every album in the music index (empty until its first scan has read some). */
    albums(): Promise<MusicAlbum[]>
    /** An album's songs from the index, in order. */
    albumSongs(id: string): Promise<MusicTags[]>
    indexStatus(): Promise<MusicIndexStatus>
    /** The index's scan as it goes. */
    onIndex(callback: (status: MusicIndexStatus) => void): () => void
    favorites(): Promise<MusicFavorites>
    /** Likes or unlikes a song; true if liked now. */
    toggleSong(path: string): Promise<boolean>
    /** Favorites or unfavorites an album (by index id); true if a favorite now. */
    toggleAlbum(id: string): Promise<boolean>
    /** The Music tab's Customize choices (plastic sleeves, hidden albums shown) and the hidden albums' ids. */
    tabOptions(): Promise<{ sleeves: boolean; showHidden: boolean; hidden: string[] }>
    setTabOption(key: 'sleeves' | 'showHidden', on: boolean): Promise<void>
    /** Keeps an album off the Music tab, or brings it back. */
    setHidden(id: string, hidden: boolean): Promise<void>
    /** Artists' photos known now (name → URL); the rest are looked up (Deezer) and arrive through onArtistPhoto. */
    artistPhotos(names: string[]): Promise<Record<string, string>>
    onArtistPhoto(callback: (name: string, url: string) => void): () => void
    /** Thumbs down on a song (or back up): never on radio again, and Claude hears it; true if disliked now. */
    toggleDislike(path: string): Promise<boolean>
    /** Paths given a thumbs down. */
    disliked(): Promise<string[]>
    /** A song's volume against the included music's loudness, measured once if its tags don't say; null if it can't be. */
    loudness(path: string): Promise<number | null>
    /** How much a song grooves (0 to 1), measured once and kept (a media server's from a minute streamed); null if it can't be (an included song, a short one, no ffmpeg). */
    groove(path: string): Promise<number | null>
    /** Songs by path (the index's, the included ones', else their tags). */
    songs(paths: string[]): Promise<MusicTags[]>
    /** Music sources: every place, in the library or not, with its counts. */
    sources(): Promise<MusicSource[]>
    /** A place in or out of the library (a rescan follows). */
    includePlace(path: string, on: boolean): Promise<void>
    /** Copies a song or a folder of them into ~/Music (a rescan follows); where it went. */
    copyMusic(path: string): Promise<string>
    /** Reads every place again now. */
    rescan(): Promise<void>
    /** Network shares signed in to from pistonTV (rclone mounts, no root). */
    shares: {
      list(): Promise<{ name: string; host: string; share: string; user: string; mounted: boolean }[]>
      /** A computer's shares, signed in to with these (rclone fetched the first time). */
      find(signIn: { host: string; user: string; password: string }): Promise<string[]>
      /** Signs in, mounts it under ~/Network; its folder's name. `video`: its folder goes in the Video tab too. */
      add(signIn: { host: string; user: string; password: string; share: string; video?: boolean }): Promise<string>
      remove(name: string): Promise<void>
    }
    /** Send from your phone: the page on (its events follow) or off. */
    phone(on: boolean): void
    onPhone(callback: (event: { phase: 'ready'; url: string } | { phase: 'received'; name: string; count: number } | { phase: 'stopped'; message?: string }) => void): () => void
    playlists(): Promise<MusicPlaylist[]>
    /** A new playlist (`source`: how it was made, for Keep it fresh); its id. */
    createPlaylist(name: string, paths: string[], source?: { seed?: string; request?: string }): Promise<string>
    /** Songs added to its end; how many were new. */
    addToPlaylist(id: string, paths: string[]): Promise<number>
    removeFromPlaylist(id: string, path: string): Promise<void>
    moveInPlaylist(id: string, from: number, to: number): Promise<void>
    changePlaylist(id: string, change: { name?: string; home?: boolean; fresh?: boolean }): Promise<void>
    deletePlaylist(id: string): Promise<void>
    /** Saved as ~/Music/Playlists/<name>.m3u8 for other players; where, and how many songs. */
    exportPlaylist(id: string): Promise<{ file: string; songs: number }>
    /** Keep it fresh: made again if due (or `now`); true if it changed. */
    freshenPlaylist(id: string, now?: boolean): Promise<boolean>
    /** Whether Claude Code is on this box (radio and spoken requests need it). */
    claudeReady(): Promise<boolean>
    /** A radio station from a song, through Claude: the song, then songs like it from the library. Null without Claude, or if it fails. */
    radio(path: string): Promise<MusicTags[] | null>
  }
  /** The Claude app (a spoken conversation with Claude Code). */
  claude: {
    status(): Promise<ClaudeStatus>
    /** The screen opened (true: replies are spoken, a remote's Menu talks to Claude) or closed. */
    setOpen(open: boolean): void
    send(text: string, here?: Here): Promise<void>
    /** Stops the reply being spoken and written. */
    interrupt(): void
    /** A draft playlist's Swap: Claude picks another for that place (false while it's busy). */
    swapInDraft(id: string, index: number): Promise<boolean>
    /** A draft's Save: the places kept become a playlist (a game or film one shown on `places`: Home, or tabs). */
    saveDraft(id: string, keep: number[], places?: PlaylistPlace[]): Promise<{ name: string; kind: 'music' | 'library'; playlist: string }>
    discardDraft(id: string): Promise<void>
    /** A change's card: do it, or put things back. Resolves with why not, or null. */
    applyChange(id: string): Promise<string | null>
    undoChange(id: string): Promise<string | null>
    keepChange(id: string): Promise<string | null>
    checkup(id: number, page: Record<string, unknown>): void
    /** Starts a new conversation. */
    reset(): void
    /** Stops speaking this reply (it's still written; the next is spoken). */
    quiet(): void
    /** Speak replies on or off (kept). */
    setSpeak(on: boolean): Promise<void>
    /** Whether it may look through the library and what's been played (kept). */
    setLibrary(on: boolean): Promise<void>
    /** Claude or Codex for every AI feature (Henry 2026-12-21). */
    setAssistant(assistant: AssistantKind): Promise<void>
    /** Looks for programs that run models, on this machine and the home network (some seconds). */
    localFind(): Promise<LocalServerFound[]>
    /** The models at an address someone typed; null when nothing answers there. */
    localAt(address: string): Promise<LocalServerFound | null>
    /** The model to use, and where it is. */
    localPick(url: string, model: string): Promise<void>
    /** Local AI on this box, as it stands. */
    localSetup(): Promise<LocalSetup>
    /** Installs a tested model here (and Ollama first, when there's none) and uses it; true once it's ready. */
    localInstall(model: string): Promise<boolean>
    localCancel(): void
    /** Deletes a tested model from this box. */
    localRemove(model: string): Promise<void>
    /** The assistant in use and its name (quick: for names on screen). */
    assistant(): Promise<{ assistant: AssistantKind; engine: string; off: boolean }>
    /** Switches Piston AI off (hidden everywhere, asking nothing) or back on. */
    setOff(off: boolean): Promise<void>
    /** Changes its settings (kept) and gives them all back; a new voice says hello. */
    setLook(changes: Partial<ClaudeLook>): Promise<ClaudeLook>
    /** Approves (true) or turns down a permission request. */
    answer(id: string, allow: boolean): void
    onEvent(callback: (event: ClaudeEvent) => void): () => void
    /** Speaking started (true) or finished (false). */
    onSpeaking(callback: (speaking: boolean) => void): () => void
    /** A sentence has begun: its words and loudness, for the mouth. */
    onSaying(callback: (line: SpokenLine) => void): () => void
    /** A remote's Menu tapped while the screen is open: talk. */
    onTalk(callback: () => void): () => void
    /** Starts signing in from a phone; progress comes through onLogin. */
    signIn(): void
    cancelSignIn(): void
    onLogin(callback: (state: ClaudeLoginState) => void): () => void
  }
  /** The Terminal app's shell (main/terminal.ts): one, kept running while the screen is closed. */
  terminal: {
    /** Starts the shell at this size, or carries on with the running one: what it printed so far. */
    open(cols: number, rows: number): Promise<{ kept: string; running: boolean }>
    input(data: string): void
    resize(cols: number, rows: number): void
    /** Ends the shell and what it's running. */
    end(): void
    onData(callback: (text: string) => void): () => void
    onExit(callback: (code: number) => void): () => void
  }
  /** The web browser's recent sites (pages themselves load in a <webview>: browser.ts). */
  browser: {
    recent(): Promise<BrowserVisit[]>
    visit(visit: { url: string; title: string }): Promise<void>
    /** Clears the recent sites and the pages' cookies, sign-ins and cache. */
    forget(): Promise<void>
  }
  /** The translator (an extra: absent from the public build). */
  translator: {
    status(): Promise<TranslatorStatus>
    /** The screen opened or closed (the Japanese voice runs while it's open). */
    setOpen(open: boolean): void
    /** Downloads the Japanese voice; progress comes through onEvent. */
    installVoice(): Promise<void>
    /** The translation of what was said ("???" if it couldn't be made out). */
    translate(text: string, from: 'en' | 'ja'): Promise<string>
    /** Says something aloud; resolves once it's been said or stopped. */
    say(text: string, language: 'en' | 'ja'): Promise<void>
    /** Stops speaking now. */
    quiet(): void
    /** Forgets the conversation. */
    reset(): void
    saveSettings(changes: Partial<TranslatorSettings>): Promise<TranslatorSettings>
    onEvent(callback: (event: TranslatorEvent) => void): () => void
    /** A remote's Menu tapped while the screen is open: talk. */
    onTalk(callback: () => void): () => void
  }
  /** Your consoles (Settings → Library, first-run setup): the games folder and what's in it. */
  consoles: {
    status(): Promise<ConsoleStatus>
    /** The games folder chosen, or null to find it again (EmuDeck's, else an Emulation/roms folder). */
    setRoot(dir: string | null): Promise<void>
  }
  /** A game tab's sections as saved (its Customize window); undefined until they're first changed. */
  tabSections: {
    get(tab: string): Promise<import('./tabSections').TabSection[] | undefined>
    set(tab: string, sections: import('./tabSections').TabSection[]): Promise<void>
  }
  /** The Shelf's details for a card (by its id), as far as they're known. */
  spotlight(id: string): Promise<SpotlightDetails>
  /** A game's details changed (a Steam trailer arrived): asked again when next wanted. */
  onSpotlightChanged(callback: (id: string) => void): () => void
  /** Whether games' descriptions or media have been scraped on this box, by ES-DE or pistonTV (Settings offers the Shelf only then). */
  esdeAvailable(): Promise<boolean>
  /** Whether any game has a clip: scraped, or a Steam trailer. */
  clipsAvailable(): Promise<boolean>
  /** A GitHub issue link (and its QR code) for a bug report. */
  makeBugReport(input: BugReportInput): Promise<BugReport>
  /** Report a problem closed: its details page stops. */
  closeBugReport(): void
  /** The screen as it is now, for the report's details (before the report draws over it). */
  captureForReport(): Promise<void>
  /** A remote's Menu held: open Settings. */
  onMenuHeld(callback: () => void): () => void
  setRecentsLayout(tab: RecentsTab, layout: SteamLayout): Promise<void>
  setFavoritesLayout(layout: SteamLayout): Promise<void>
  setBraveSearchKey(key: string): Promise<void>
  setSteamGridDbKey(key: string): Promise<void>
  /** The first-launch SteamGridDB key window's been shown: not again. */
  setSteamGridDbAsked(): Promise<void>
  /** A layer's choice: a track's file, 'shuffle', or null for none. */
  setMusic(kind: MusicKind, choice: string | null): Promise<void>
  /** Saves every playlist (new, changed, or without the ones deleted). */
  setPlaylists(playlists: Playlist[]): Promise<void>
  setMusicVolume(kind: MusicKind, volume: MusicVolume): Promise<void>
  setMusicLevel(level: number): Promise<void>
  setAmbienceLevel(level: number): Promise<void>
  setMusicVisualizer(look: VisualizerLook): Promise<void>
  setMusicCoverMotion(motion: CoverMotion): Promise<void>
  setMusicVisualizerPower(power: VisualizerPower): Promise<void>
  /** Adding your own: browse home folders and drives (null for the places to start), then copy a file in as music or ambience. */
  musicFiles: {
    add(path: string, kind: MusicKind): Promise<string>
  }
  /** Browse home folders and drives (null for the places to start), showing folders and files of a kind. */
  browseFiles(dir: string | null, kind: BrowseKind): Promise<BrowseEntry[]>
  /** The Files app: an address the page can show or play a file from. */
  openFile(path: string): Promise<string>
  /** The Files app: copies a file into a folder, or moves it there (`move`); resolves with where it went. */
  pasteFile(source: string, folder: string, move: boolean): Promise<string>
  /** A paste's progress, in whole percents. */
  onPasteProgress(callback: (percent: number) => void): () => void
  /** The system woke from sleep (its GPU was reset): WebGL drawing may need starting again. */
  onResume(callback: () => void): () => void
  /** Every few seconds on the box: whether pistonTV's window is the one gamescope shows. */
  onFront(callback: (front: boolean) => void): () => void
  /** Copies a picture or video in as one of your own backdrops; returns its file name. */
  addBackdrop(path: string): Promise<string>
  getBackdrop(): Promise<{
    style: BackdropStyle
    /** Home's own backdrop, or null when it shows `style` like the other screens. */
    homeStyle: BackdropStyle | null
    /** Tabs with a backdrop of their own (Customize → Backdrop), by tab id; the rest show `style`. */
    tabStyles: Partial<Record<string, BackdropStyle>>
    time: BackdropTime
    driftSpeed: DriftSpeed
    tunnelColors: 'nebula' | 'starlight' | 'ice' | 'ember'
    dotWaveColor: DotWaveColor
    dotWaveSpeed: DotWaveSpeed
    hexFieldColor: HexFieldColor
    diamondColor: DiamondColor
    studioColor: StudioColor
    driftColor: DriftColor
    consoleBackdropQuality: ConsoleBackdropQuality
    /** With style or homeStyle 'custom': your pictures and videos, the one to start on, and whether to shuffle them (else it loops). */
    custom: { items: CustomBackdrop[]; start: string; shuffle: boolean } | null
  }>
  /** For 'custom', `file` says which of your own loops, or 'shuffle' for all of them. */
  setBackdrop(style: BackdropStyle, file?: string): Promise<void>
  /** Home's own backdrop; null for the same as the other screens. */
  setHomeBackdrop(style: BackdropStyle | null): Promise<void>
  /** A tab's own backdrop (its Customize); null for the default. */
  setTabBackdrop(tab: string, style: BackdropStyle | null): Promise<void>
  /** Deletes one of your own backdrops. */
  removeBackdrop(file: string): Promise<void>
  /** Which of your own backdrops the shuffle leaves out (their files). */
  setBackdropShuffleOff(files: string[]): Promise<void>
  setDriftSpeed(speed: DriftSpeed): Promise<void>
  setTunnelColors(colors: 'nebula' | 'starlight' | 'ice' | 'ember'): Promise<void>
  setDotWave(options: { color?: DotWaveColor; speed?: DotWaveSpeed }): Promise<void>
  setHexFieldColor(color: HexFieldColor): Promise<void>
  setDiamondColor(color: DiamondColor): Promise<void>
  setStudioColor(color: StudioColor): Promise<void>
  setDriftColor(color: DriftColor): Promise<void>
  setConsoleBackdropQuality(quality: ConsoleBackdropQuality): Promise<void>
  setSpinningConsoles(on: boolean): Promise<void>
  setStudioMotion(on: boolean): Promise<void>
  setBackdropQuality(quality: BackdropQuality): Promise<void>
  setPanelEffects(effects: PanelEffects): Promise<void>
  /** Sets every Performance control to the preset's. */
  setPerformancePreset(tier: PerformanceTier): Promise<void>
  setBackdropTime(time: BackdropTime): Promise<void>
  /** The background track to play (null for none) and its volume. */
  getMusic(): Promise<Record<MusicKind, MusicLayer>>
  /** Where a music track plays from, for Settings' preview. */
  musicTrackUrl(file: string): Promise<string>
  getScreensaver(): Promise<ScreensaverData>
  setScreensaverDelay(minutes: number): Promise<void>
  setScreensaverStyle(style: ScreensaverStyle): Promise<void>
  setMuseumShows(shows: MuseumShows): Promise<void>
  setScreensaverClock(spot: ScreensaverClockSpot): Promise<void>
  setScreensaverDetails(on: boolean): Promise<void>
  /** When a screensaver photo (by URL) was taken, from its EXIF; null if unknown. */
  photoTaken(url: string): Promise<string | null>
  setScreensaverSources(sources: ScreensaverSources): Promise<void>
  setSleepOnControllerOff(on: boolean): Promise<void>
  /** Saves the button for each action (Settings → Controls). */
  setControls(controls: Controls): Promise<void>
  setSubtitleStyle(style: SubtitleStyle): Promise<void>
  setCombos(combos: Combos): Promise<void>
  setKeys(keys: KeyBinds): Promise<void>
  /** Saves which Arcade tab carousels are turned off. */
  location: {
    get(): Promise<LocationSettings>
    search(query: string): Promise<PlaceMatch[]>
    /** A place, or null to guess from the internet connection again. */
    set(place: PlaceMatch | null): Promise<void>
    setUnit(unit: TemperatureUnit): Promise<void>
  }
  /** The system's battery, or null for a box without one (controllers' batteries don't count). */
  getBattery(): Promise<BatteryState | null>
  getSystemStats(): Promise<SystemStats>
  /** Settings → Home: what each corner of the top bar shows. */
  clock: {
    get(): Promise<ClockCorners>
    set(corners: ClockCorners): Promise<void>
  }
  /** Settings → Theme: the theme in use, and Slate's options (all of them, defaults filled in). */
  theme: {
    get(): Promise<{ id: ThemeId; slate: ThemeOptions; ink: InkOptions; signal: SignalOptions; irondude: IronOptions; toybox: ToyOptions; stripes: StripesOptions; views?: Record<string, unknown> }>
    set(id: ThemeId): Promise<void>
    setSlate(options: ThemeOptions): Promise<void>
    setInk(options: InkOptions): Promise<void>
    setSignal(options: SignalOptions): Promise<void>
    setIron(options: IronOptions): Promise<void>
    setToy(options: ToyOptions): Promise<void>
    setStripes(options: StripesOptions): Promise<void>
    /** How the tabs are laid out, their art and stickers. */
    setViews(views: Record<string, unknown>): Promise<void>
  }
  /** Named setups (Settings → Theme, and by asking). Those that change something resolve with why not, or null. */
  setups: {
    list(): Promise<{ setups: SetupRow[]; /** How it was before the first one was used, while one is. */ before: boolean }>
    save(name: string): Promise<string | null>
    /** Switches to one ('before': back to how it was). */
    use(id: string): Promise<string | null>
    /** Saves how things are now over it. */
    update(id: string): Promise<string | null>
    rename(id: string, name: string): Promise<string | null>
    remove(id: string): Promise<void>
    /** The setup that was asked for by name ("90s night", "switch to 90s night"), or null. */
    heard(text: string): Promise<{ id: string; name: string } | null>
  }
  /** Settings → Tabs: the tabs with something to show, where each sits (bar, More or off), in order; the same with a scrolling bar, to go back to. */
  tabs: {
    get(): Promise<TabsShown & { off: HideableTab[]; arcade: { split: boolean; boards: boolean } }>
    /** Saves where the tabs go and which are off. */
    set(arrangement: TabArrangement, off: HideableTab[]): Promise<void>
    /** The top bar: every tab, scrolling, or the nine you chose and More. */
    setScroll(on: boolean): Promise<void>
    /** The systems with games, for a combined tab to gather. */
    systems(): Promise<TabSystem[]>
    /** Makes a combined tab (no id yet) or changes one; resolves with its id. */
    saveCustom(tab: Omit<CustomTab, 'id'> & { id?: CustomTabId }): Promise<CustomTabId>
    /** Deletes a combined tab: its games stay where they are. */
    deleteCustom(id: CustomTabId): Promise<void>
    /** Arcade's boards as tabs of their own, or not. */
    splitArcade(on: boolean): Promise<void>
    /** What Arcade gathers besides its boards. */
    arcadeExtras: {
      get(): Promise<ArcadeExtra[]>
      set(extras: ArcadeExtra[]): Promise<void>
    }
    /** Every tab a game's on: its own first, then its arcade board's, then any that gather it. */
    ofGame(id: string): Promise<AnyTab[]>
  }
  /** The intro video as pistonTV opens. */
  intro: {
    get(): Promise<IntroSettings>
    /** What to play as pistonTV opens: none just after Steam has played it as its startup movie. */
    opening(): Promise<string | null>
    set(choice: string): Promise<void>
    /** Copies a video into the intro folder; returns its choice id (its file name there). */
    add(path: string): Promise<string>
    /** Deletes one of your intros from the folder (by its choice id). */
    remove(file: string): Promise<void>
  }
  /** Updates from GitHub Releases. */
  updates: {
    get(): Promise<UpdateState>
    /** Asks GitHub now. */
    check(): Promise<UpdateState>
    /** Downloads and installs the update, then restarts pistonTV; resolves with an error message if it fails. */
    install(): Promise<string | null>
    /** Later: the window opens by itself again in a few days. */
    later(version: string): Promise<void>
    /** Skip this version: the window doesn't open by itself again for it. */
    dismiss(version: string): Promise<void>
    /** Whether this box is in the daily count of boxes running pistonTV. */
    setCounted(on: boolean): Promise<void>
    /** There's a newer version (after each check pistonTV runs, every few hours). */
    onAvailable(callback: (state: UpdateState) => void): () => void
    /** Download progress, in whole percents. */
    onProgress(callback: (percent: number) => void): () => void
  }
  /** The box's other software (Flatpak apps and runtimes), updated from Settings rather than Discover. */
  systemUpdates: {
    /** What has an update waiting; rejects if Flathub couldn't be asked. */
    list(): Promise<SystemUpdate[]>
    /** Installs every waiting update; resolves with an error message if it fails. */
    install(): Promise<string | null>
    /** What the install is doing, a line at a time. */
    onProgress(callback: (line: string) => void): () => void
  }
  /** The first-start welcome tour: whether it's been shown, and marking it shown. */
  welcome: {
    seen(): Promise<boolean>
    done(): Promise<void>
  }
  /** Setting up an app tile that doesn't open yet. */
  appSetup: {
    /** Installs what it needs from Flathub; resolves with an error message, or null when done. */
    install(id: string): Promise<string | null>
    /** Websites (ids) to add to Steam, closing and reopening Steam; resolves with an error, or null. */
    addToSteam(ids: string[]): Promise<string | null>
    onProgress(callback: (line: string) => void): () => void
  }
  /** Adds an app to Home's Favorite Apps or takes it off; resolves with whether it's now a favorite. */
  toggleFavoriteApp(id: string): Promise<boolean>
  setSleepWarning(on: boolean): Promise<void>
  setSteamTrailers(on: boolean): Promise<void>
  /** HDR films in HDR, on or off; turning it on fetches what it needs first (rejects if that failed). */
  setVideoHdr: (on: boolean) => Promise<void>
  hdrScreen: () => Promise<HdrScreen>
  /** 5.1 sound to the TV; `set` resolves with how it ended up. */
  surround: { get(): Promise<SurroundState>; set(on: boolean): Promise<SurroundState> }
  passthrough: { get(): Promise<PassthroughState>; set(on: boolean): Promise<void> }
  /** Google Photos add-on (screensaver photos). */
  googlePhotos: {
    status(): Promise<GooglePhotosStatus>
    /** Opens Google sign-in on the TV; resolves whether it worked. */
    signIn(): Promise<boolean>
    /** Signs out and removes Google's photos from the screensaver; whether Google took back its access. */
    signOut(): Promise<boolean>
    /** Starts choosing photos on a phone: a QR code for it, then progress through onProgress. */
    pick(): Promise<{ qr: string; url: string } | { error: string }>
    cancel(): Promise<void>
    clear(): Promise<void>
    onProgress(callback: (progress: GooglePhotosProgress) => void): () => void
  }
  /** Google Drive folder sync (screensaver photos), part of the same add-on and sign-in. */
  googleDrive: {
    status(): Promise<GoogleDriveStatus>
    folders(): Promise<DriveFolder[]>
    /** Another folder, or null for the default "pistonTV Screensaver" one. */
    choose(folder: DriveFolder | null): Promise<void>
    syncNow(): Promise<void>
  }
  /** Settings → Network, Bluetooth. Each action rejects with a message to show if it fails. */
  bluetooth: {
    status(): Promise<BluetoothStatus>
    setPowered(on: boolean): Promise<void>
    /** Searches for about 30 seconds; what it finds turns up in status(). */
    find(): Promise<void>
    pair(address: string): Promise<void>
    connect(address: string): Promise<void>
    disconnect(address: string): Promise<void>
    forget(address: string): Promise<void>
  }
  /** Settings → Controls. Each action rejects with a message to show if it fails. */
  tv: {
    status(): Promise<TvStatus>
    /** TVs on the network it can control; takes a few seconds. */
    find(): Promise<FoundTvInfo[]>
    /** The TV at an address typed in. */
    check(address: string): Promise<FoundTvInfo>
    /** Sets up a found TV; true if it's now showing a PIN for finish(). */
    add(id: string): Promise<boolean>
    finish(pin: string): Promise<void>
    set(patch: TvPatch): Promise<void>
    /** Turns it off and on again. */
    test(): Promise<void>
    forget(): Promise<void>
  }
  /** Settings → Network, Wi-Fi. Each action rejects with a message to show if it fails. */
  wifi: {
    status(): Promise<WifiStatus>
    setEnabled(on: boolean): Promise<void>
    rescan(): Promise<void>
    /** A saved network without `password`; a new one (or a new password) with it. */
    connect(ssid: string, password?: string): Promise<void>
    forget(ssid: string): Promise<void>
  }
  /** Appends a line to ~/.cache/steamtv/input.log. */
  logInput(line: string): void
}

/** A page visited in the web browser, for its start page. */
export interface BrowserVisit {
  url: string
  title: string
  at: number
}

/** The screen's HDR, as SteamOS has it: it can't, it's switched off, it's on, or there's no telling (outside Gaming Mode). */
export type HdrScreen = 'none' | 'off' | 'on' | 'unknown'

/** The TV's sound: in surround, in stereo though it could be, or surround not on offer. */
export type SurroundState = 'on' | 'off' | 'none'
/** The DTS and Dolby formats the TV or receiver takes untouched, by name, or none. */
export type PassthroughState = string[] | 'none'
