import type { MusicTags } from '../../../shared/types'
import { clampLevel, DEFAULT_MUSIC_LEVEL, levelGain, loudnessGain, UNMEASURED_GAIN } from '../../../shared/musicLevel'
import { introDone } from '../components/Intro'
import { isFront, onFrontChange } from '../front'
import { registerDiagnostics } from '../diagnostics'
import { trail } from '../trail'
import { heldFactor, SOUND_HOLD_EVENT } from '../soundHold'
import { MUSIC_CHANGED_EVENT, MUSIC_HOLD_EVENT } from './musicEvents'
import { isSoundOff, SOUND_TOGGLED_EVENT } from './soundOff'

// pistonTV's music: one player, one audio element, for background music and for what you play
// alike. With nothing picked it plays background music (Settings' choice); play an album, a
// playlist or a station and that takes over, and when it ends (or is stopped) background music
// comes back where it left off. Either way it's the same volume (Music's one level, evened out
// song by song), the same fades, the same Now playing and visualizer.
//
// It fades out and pauses while a game or app is in front, while something holds it (a preview,
// a video, voice search), and with Sound off; and goes well down while Claude or Translate is
// open. It fades back in when all of that lets go. Screens subscribe for changes.

export type Repeat = 'off' | 'all' | 'one'

export interface PlayerState {
  queue: MusicTags[]
  /** Into `order`'s positions: which song is playing. -1 with nothing at all. */
  at: number
  /** The queue's indexes in play order (shuffled, or 0..n). */
  order: number[]
  playing: boolean
  /** Loading or waiting for the share. */
  loading: boolean
  shuffle: boolean
  repeat: Repeat
  time: number
  duration: number
  /** A radio station is playing (Claude's, from this song): Now playing can show its songs. */
  station: { seed: MusicTags } | null
  /** The queue is background music (Settings' choice), not something picked to play. */
  background: boolean
  /** Music's one volume, 0–100 (shared/musicLevel.ts). */
  level: number
}

/** Back goes to the start of the song after this long in; before it, the song before. */
const RESTART_AFTER_S = 3
const SKIP_S = 10
/** Coming in from silence, and going when pistonTV goes behind a game or app. */
const FADE_MS = 1200
/** Changing songs by hand, pausing, playing: out (and in) this quickly. */
const QUICK_FADE_MS = 300
/** Held (a preview, a video, voice search listening): out quickly, so it's quiet at once. */
const HOLD_FADE_MS = 300
/** How often music that should be sounding is checked, and started again if it isn't (a missed return to the front, the box waking). */
const WATCH_MS = 3000
/** A volume change is saved once the slider's been still this long. */
const SAVE_LEVEL_MS = 500

const audio = new Audio()
// Read through Web Audio for the visualizer: the art scheme sends the header that allows it.
audio.crossOrigin = 'anonymous'
audio.preload = 'auto'

let state: PlayerState = {
  queue: [],
  at: -1,
  order: [],
  playing: false,
  loading: false,
  shuffle: false,
  repeat: 'off',
  time: 0,
  duration: 0,
  station: null,
  background: false,
  level: DEFAULT_MUSIC_LEVEL
}
const listeners = new Set<(s: PlayerState) => void>()
/**
 * Play next's single songs line up after the one playing in the order they were picked: this is the play-order position just
 * past the last of them (-1, or at or before `at`: none lined up, the next goes straight after the one playing).
 */
let lineEnd = -1

function set(next: Partial<PlayerState>): void {
  state = { ...state, ...next }
  for (const listener of listeners) listener(state)
}

export function playerState(): PlayerState {
  return state
}

export function subscribe(listener: (s: PlayerState) => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function current(): MusicTags | null {
  return state.at >= 0 ? (state.queue[state.order[state.at]] ?? null) : null
}

// ── Volume: level × the song's evening-out × held (Claude) × the fade ──

let context: AudioContext | null = null
let analyser: AnalyserNode | null = null
/** After the analyser (the visualizer sees the song at full strength): the volume. */
let volume: GainNode | null = null
/** The song's gain against the included music (loudnessGain). */
let songGain = 1
/** 0 silent … 1 sounding: what fades in and out. */
let fade = 0
let fading: ReturnType<typeof setInterval> | undefined
/** Songs measured this run (their tags had no loudness), by path. */
const measured = new Map<string, number>()

function mix(seconds = 0.03): void {
  const to = levelGain(state.level) * songGain * heldFactor() * fade
  if (volume && context) volume.gain.setTargetAtTime(to, context.currentTime, seconds)
  else audio.volume = Math.min(1, to)
}

/** Fades to `to` (0 or 1) over `ms`, then `then`. A new fade replaces one under way (its `then` never runs). */
function fadeTo(to: number, ms: number, then?: () => void): void {
  clearInterval(fading)
  const step = (to - fade) / Math.max(1, ms / 50)
  if (step === 0) {
    mix()
    then?.()
    return
  }
  fading = setInterval(() => {
    if (Math.abs(to - fade) <= Math.abs(step)) {
      fade = to
      mix()
      clearInterval(fading)
      then?.()
    } else {
      fade += step
      mix()
    }
  }, 50)
}

/** The analyser (made on first use), for the visualizer; the volume goes through the same graph. */
export function musicAnalyser(): AnalyserNode | null {
  if (!analyser) {
    try {
      context = new AudioContext()
      const source = context.createMediaElementSource(audio)
      analyser = context.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.6
      volume = context.createGain()
      // A song evened up and the level high could go over full scale: held just under it.
      const limiter = context.createDynamicsCompressor()
      limiter.threshold.value = -1.5
      limiter.knee.value = 0
      limiter.ratio.value = 20
      limiter.attack.value = 0.003
      limiter.release.value = 0.25
      // The element at full volume from here on: the gain node turns it down instead.
      audio.volume = 1
      source.connect(analyser)
      analyser.connect(volume)
      volume.connect(limiter)
      limiter.connect(context.destination)
      volume.gain.value = 0
      mix()
    } catch (err) {
      console.error('steamtv: music analyser:', err)
      return null
    }
  }
  if (context?.state === 'suspended') void context.resume()
  return analyser
}

/** A song's evening-out gain: from its tags, else measured (once; until then, a modern master's). */
function gainFor(song: MusicTags): number {
  if (song.loudness !== undefined) return loudnessGain(song.loudness)
  const known = measured.get(song.path)
  if (known !== undefined) return known
  void window.steamtv.music
    .loudness(song.path)
    .then((g) => {
      if (g === null) return
      measured.set(song.path, g)
      if (current()?.path !== song.path) return
      songGain = g
      // Gently: it's mid-song.
      mix(0.4)
    })
    .catch(() => undefined)
  return UNMEASURED_GAIN
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
/** Music's one volume (0–100): heard at once, saved when it settles. */
export function setMusicLevel(level: number): void {
  const next = clampLevel(level)
  if (next === state.level) return
  set({ level: next })
  mix(0.05)
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => void window.steamtv.setMusicLevel(next), SAVE_LEVEL_MS)
}

// ── Whether it should be sounding ──

let introOver = false
/** Paused from Now playing or the bar (Stop over background music): stays so until played again. */
let userPaused = false
/** Others holding the music (a preview, a video, voice search): counted, so it comes back once all let go. */
let holders = 0
/** The track that last wouldn't play (logged once). */
let failed = ''
/** Songs in a row that wouldn't open: past the queue's length, it gives up rather than going round for ever. */
let failures = 0

/** Why it mustn't sound now, or null when it should. */
function blocked(): string | null {
  if (state.at < 0) return 'nothing to play'
  if (!introOver) return 'intro'
  if (userPaused) return 'paused'
  if (holders > 0) return 'held'
  if (isSoundOff()) return 'sound off'
  if (!isFront()) return 'behind something'
  return null
}

/** The song before is fading out for the next one (switchAway): the audio isn't yet the song that's shown. */
let switching = false

/** Plays (fading in) or fades out and pauses, as `blocked` says. */
function sync(ms = FADE_MS): void {
  // On its way out already; replacing that fade would lose the song to come, which looks at `blocked` itself once it's loaded.
  if (switching) return
  const why = blocked()
  if (why) {
    if (!audio.paused) {
      trail(`music: fading out (${why})`)
      fadeTo(0, ms, () => {
        if (blocked()) audio.pause()
      })
    }
    return
  }
  if (state.loading || !audio.getAttribute('src')) return
  if (audio.paused) {
    fade = 0
    mix()
    play(ms)
  } else if (fade < 1) fadeTo(1, ms)
}

function play(fadeInMs: number): void {
  musicAnalyser()
  audio
    .play()
    .then(() => {
      failed = ''
      fadeTo(1, fadeInMs)
    })
    .catch((err: unknown) => {
      // Paused again before it began (an app opening) isn't a failure.
      if ((err as Error)?.name === 'AbortError' || failed === audio.src) return
      // Once per track: the watch tries again every few seconds.
      failed = audio.src
      console.error(`steamtv: music: couldn't play ${current()?.title ?? '?'}: ${(err as Error)?.name}: ${(err as Error)?.message}`)
    })
}

// ── Loading songs ──

/** Seconds into the next song loaded to start from (then back to 0). */
let startAt = 0

/** Loads the song at this place in the play order and plays it if nothing blocks it, fading in from silence over `fadeInMs`. */
async function load(at: number, fadeInMs = QUICK_FADE_MS): Promise<void> {
  const song = state.queue[state.order[at]]
  if (!song) return
  set({ at, time: 0, duration: song.duration ?? 0, loading: true })
  musicAnalyser()
  songGain = gainFor(song)
  mix()
  try {
    // Included with pistonTV: played from the page's own files.
    const url = song.url ?? (await window.steamtv.openFile(song.path))
    // Another song since (its tags filling in doesn't count).
    if (current()?.path !== song.path) return
    audio.src = url
    if (startAt > 0) {
      audio.currentTime = startAt
      startAt = 0
    }
    if (blocked()) {
      // Waits, loaded, until it may sound (the intro's still on, a game's in front).
      audio.pause()
      set({ loading: false })
      return
    }
    play(fadeInMs)
  } catch (err) {
    console.error('steamtv: music:', err)
    set({ loading: false })
    // One that won't open is skipped (a share that dropped, a file gone), but not round and round.
    if (current()?.path !== song.path) return
    if (++failures > state.queue.length) {
      trail('music: nothing in the queue would open; stopping')
      failures = 0
      return clear()
    }
    void next(true)
  }
}

/** Out quickly if it's sounding, then `then` (a song changed by hand, a new queue). */
function switchAway(then: () => void): void {
  if (!audio.paused && fade > 0) {
    switching = true
    fadeTo(0, QUICK_FADE_MS, () => {
      switching = false
      then()
    })
  } else {
    switching = false
    fade = 0
    mix()
    then()
  }
}

/** Changes song by hand: the new one is what's playing at once (its name shows), the old one fading out first. */
function changeTo(at: number): void {
  const song = state.queue[state.order[at]]
  if (!song) return
  userPaused = false
  set({ at, time: 0, duration: song.duration ?? 0, loading: true })
  switchAway(() => {
    // Another change since.
    if (state.at === at && current()?.path === song.path) void load(at)
  })
}

/** Nothing at all (no background music either). */
function clear(): void {
  clearInterval(fading)
  switching = false
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  lineEnd = -1
  pickOf.clear()
  set({ queue: [], order: [], at: -1, playing: false, loading: false, time: 0, duration: 0, station: null, background: false })
}

function shuffled(count: number, first: number): number[] {
  const rest = Array.from({ length: count }, (_, i) => i).filter((i) => i !== first)
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j], rest[i]]
  }
  return first >= 0 ? [first, ...rest] : rest
}

// ── Background music ──

/** Settings' choice, as songs; null until read. */
let backgroundList: { songs: MusicTags[]; shuffle: boolean } | null = null
/** Where background music was when something else took over: it carries on from there. */
let backgroundAt: { path: string; time: number } | null = null
/** Repeat as you last had it for what you play (background music always goes round). */
let listenRepeat: Repeat = 'off'
/** What's playing was background music until Play next lined songs up after it: its repeat isn't yours to keep. */
let lentFromBackground = false

/** What you play holds the ambience (as it always has); background music has it underneath. */
let ambienceHeld = false
let holdingAmbience = false
function holdAmbience(on: boolean): void {
  if (ambienceHeld === on) return
  ambienceHeld = on
  trail(`music: ${on ? 'holding' : 'letting go of'} the ambience`)
  holdingAmbience = true
  window.dispatchEvent(new CustomEvent(MUSIC_HOLD_EVENT, { detail: on }))
  holdingAmbience = false
}

/** Background music again (after what you played, or a new choice), where it left off if it can. */
function toBackground(): void {
  if (!state.background && state.at >= 0 && !lentFromBackground) listenRepeat = state.repeat
  lentFromBackground = false
  holdAmbience(false)
  const list = backgroundList
  if (!list || !list.songs.length) {
    backgroundAt = null
    return clear()
  }
  const back = backgroundAt ? list.songs.findIndex((s) => s.path === backgroundAt!.path) : -1
  const first = back >= 0 ? back : list.shuffle ? Math.floor(Math.random() * list.songs.length) : 0
  startAt = back >= 0 ? backgroundAt!.time : 0
  backgroundAt = null
  trail(`music: background music (${list.songs.length} songs${list.shuffle ? ', shuffled' : ''}${back >= 0 ? ', carrying on' : ''})`)
  const order = list.shuffle ? shuffled(list.songs.length, first) : list.songs.map((_, i) => i)
  lineEnd = -1
  pickOf.clear()
  state = { ...state, queue: list.songs, order, station: null, background: true, shuffle: list.shuffle, repeat: 'all' }
  fade = 0
  mix()
  void load(list.shuffle ? 0 : first, FADE_MS)
}

const sameSongs = (a: MusicTags[], b: MusicTags[]): boolean => a.length === b.length && a.every((s, i) => s.path === b[i].path)

/** Reads Settings' choice; playing background music, it changes over (keeping the song on if it's still chosen). */
async function readBackground(): Promise<void> {
  const layers = await window.steamtv.getMusic()
  const { files, shuffle } = layers.music
  const songs = files.length ? await window.steamtv.music.songs(files) : []
  const was = backgroundList
  if (was && was.shuffle === shuffle && sameSongs(was.songs, songs)) return
  backgroundList = { songs, shuffle }
  backgroundAt = null
  if (!state.background && state.at >= 0) return
  // A new choice is to be heard.
  userPaused = false
  const now = current()
  const keep = now ? songs.findIndex((s) => s.path === now.path) : -1
  if (keep >= 0) {
    set({ queue: songs, order: shuffle ? shuffled(songs.length, keep) : songs.map((_, i) => i), at: shuffle ? 0 : keep, shuffle })
    return sync()
  }
  switchAway(toBackground)
}

// ── What you play ──

/** Plays `songs` from `start` (shuffled when shuffle's on, `start` first); `station` when they're a radio station. */
export function playQueue(songs: MusicTags[], start = 0, station: PlayerState['station'] = null, fromSeconds = 0): void {
  if (!songs.length) return
  trail(`music: playing ${songs.length} songs${station ? ' (a station)' : ''}`)
  if (state.background && current()) backgroundAt = { path: current()!.path, time: audio.currentTime }
  holdAmbience(true)
  const order = state.shuffle ? shuffled(songs.length, start) : songs.map((_, i) => i)
  const repeat = state.background || lentFromBackground ? listenRepeat : state.repeat
  lentFromBackground = false
  userPaused = false
  failures = 0
  lineEnd = -1
  pickOf.clear()
  const at = state.shuffle ? 0 : start
  const song = songs[order[at]]
  // It's what's on at once, while the song before fades out (as changeTo does): Now playing opens on this as it's called,
  // and would show the background music's cover first.
  set({ queue: songs, order, at, station, background: false, repeat, time: 0, duration: song?.duration ?? 0, loading: true })
  switchAway(() => {
    startAt = fromSeconds
    void load(at)
  })
}

/** Jumps to the song at this place in the play order. */
export function playAt(position: number): void {
  if (position >= 0 && position < state.order.length) changeTo(position)
}

/** Takes a song out of the queue (a thumbs down); the one playing gives way to the next. */
export function dropSong(path: string): void {
  const index = state.queue.findIndex((s) => s.path === path)
  if (index < 0) return
  const queue = state.queue.filter((_, i) => i !== index)
  if (!queue.length) return stopMusic()
  const position = state.order.indexOf(index)
  const playing = position === state.at
  const order = state.order.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i))
  // Before the one playing: it moves up one. The one playing: the next takes its place.
  const at = Math.min(position < state.at ? state.at - 1 : state.at, order.length - 1)
  if (position < lineEnd) lineEnd--
  state = { ...state, queue, order, at }
  if (playing) changeTo(at)
  else set({})
}

/**
 * Which songs belong together, by path: an album or playlist lined up is one pick, and a song lined up joins what it cut
 * into (so the album it's in the middle of is still one). A song that's not here belongs with its album.
 */
const pickOf = new Map<string, string>()
let picks = 0
const LINED = 'lined:'
function belongs(song: MusicTags | undefined): string {
  if (!song) return ''
  return pickOf.get(song.path) ?? (song.album ? `album:${song.album.trim().toLowerCase()}` : `song:${song.path}`)
}
const songAt = (position: number): MusicTags | undefined => state.queue[state.order[position]]

/** The play-order position just past what's on now: the songs lined up one by one, then the rest of its album (or pick). */
function endOfCurrent(): number {
  const on = belongs(songAt(state.at))
  let end = Math.max(state.at + 1, lineEnd)
  while (end < state.order.length && belongs(songAt(end)) === on) end++
  return end
}

/** What Play next has lined up and is still to come: songs picked one by one, and everything (albums and playlists too). */
export function linedUp(): { songs: Set<string>; all: Set<string> } {
  const songs = new Set<string>()
  const all = new Set<string>()
  if (state.at < 0) return { songs, all }
  const on = belongs(songAt(state.at))
  for (let p = state.at + 1; p < state.order.length; p++) {
    const song = songAt(p)!
    const pick = belongs(song)
    if (p < lineEnd) songs.add(song.path)
    // (the rest of the pick that's playing isn't next: it's on)
    if (p < lineEnd || (pick.startsWith(LINED) && pick !== on)) all.add(song.path)
  }
  return { songs, all }
}

/**
 * Play next. A song goes straight after the one playing; an album or playlist (`together`) once the album that's on has
 * finished (Henry 2026-12-26), not into the middle of it. Several play in the order they were picked. Nothing playing:
 * they play now. One already in the queue moves rather than going in twice; the one playing, and an album that's on, are
 * left where they are. Over background music, what's on carries on, these follow, and then background music picks up
 * with its next song. Returns how many were lined up.
 */
export function playNext(songs: MusicTags[], together = false): number {
  const now = current()
  const on = belongs(now ?? undefined)
  const ahead = new Set(together ? state.order.slice(state.at).map((i) => state.queue[i]).filter((s) => belongs(s) === on).map((s) => s.path) : [])
  // All of what's on, or the rest of it: it's playing already.
  if (together && now && songs.some((s) => s.path === now.path) && songs.every((s) => ahead.has(s.path) || belongs(s) === on)) return 0
  const seen = new Set<string>()
  const add = songs.filter((s) => s.path !== now?.path && !ahead.has(s.path) && !seen.has(s.path) && seen.add(s.path))
  if (!add.length) return 0
  if (state.at < 0 || !now) {
    playQueue(add)
    return add.length
  }
  if (state.background) fromBackground(together ? endOfCurrent() : state.at + 1)
  // Copies already in the queue come out (not the one playing); positions before the lined-up end move up.
  const paths = new Set(add.map((s) => s.path))
  const playingIndex = state.order[state.at]
  const keep = state.queue.map((s, i) => !paths.has(s.path) || i === playingIndex)
  const newIndex: number[] = []
  const queue: MusicTags[] = []
  state.queue.forEach((s, i) => {
    if (keep[i]) {
      newIndex[i] = queue.length
      queue.push(s)
    }
  })
  const order: number[] = []
  let at = -1
  let line = lineEnd
  state.order.forEach((i, position) => {
    if (keep[i]) {
      if (position === state.at) at = order.length
      order.push(newIndex[i])
    } else if (position < lineEnd) line--
  })
  lineEnd = line
  // One song on repeat would never get to them.
  state = { ...state, queue, order, at, repeat: state.repeat === 'one' ? 'off' : state.repeat }
  let into = Math.max(at + 1, lineEnd)
  if (together) {
    into = endOfCurrent()
    while (into < order.length && belongs(songAt(into)).startsWith(LINED)) into++
  }
  const pick = together ? `${LINED}${++picks}` : on
  for (const s of add) pickOf.set(s.path, pick)
  if (!together) lineEnd = into + add.length
  set({ order: [...order.slice(0, into), ...add.map((_, k) => queue.length + k), ...order.slice(into)], queue: [...queue, ...add] })
  trail(`music: ${add.length} lined up to play ${together ? 'after what’s on' : 'next'}`)
  return add.length
}

/**
 * Background music becomes something picked (for Play next): the song on, carrying on where it is (and what follows it up
 * to `end`, the rest of its album), with background music to come back after that once what's been lined up has played.
 */
function fromBackground(end: number): void {
  const queue = state.order.slice(state.at, end).map((i) => state.queue[i])
  const following = songAt(end % state.order.length) ?? queue[0]
  backgroundAt = { path: following.path, time: 0 }
  holdAmbience(true)
  lineEnd = -1
  // Played once, then background music: repeat stays off for it, and your own repeat is kept for next time.
  lentFromBackground = true
  state = { ...state, queue, order: queue.map((_, i) => i), at: 0, station: null, background: false, repeat: 'off' }
}

/** Songs' tags read after they were queued (a request through Claude queues names first): the queue keeps its order. */
export function updateTags(got: MusicTags[]): void {
  if (!got.length) return
  const byPath = new Map(got.map((t) => [t.path, t]))
  if (!state.queue.some((t) => byPath.has(t.path))) return
  set({ queue: state.queue.map((t) => byPath.get(t.path) ?? t) })
}

/** Pause, or play again. */
export function toggle(): void {
  if (state.at < 0) return
  userPaused = !audio.paused && !userPaused
  trail(`music: ${userPaused ? 'paused' : 'played'}`)
  sync(QUICK_FADE_MS)
}

/** The next song; at the end, the first again with repeat all (background music always), else background music. `auto`: the last one ended. */
export async function next(auto = false): Promise<void> {
  if (state.at < 0) return
  if (auto && state.repeat === 'one') {
    audio.currentTime = 0
    return void audio.play().catch(() => undefined)
  }
  const go = (at: number): void => (auto ? void load(at) : changeTo(at))
  if (state.at + 1 < state.order.length) return go(state.at + 1)
  if (state.background && state.shuffle && state.order.length > 1) {
    // Round again in a new order, not starting with the song that just played.
    const order = shuffled(state.order.length, -1)
    if (order[0] === state.order[state.at]) [order[0], order[1]] = [order[1], order[0]]
    state = { ...state, order }
    return go(0)
  }
  if (state.background || state.repeat === 'all') return go(0)
  // What you played is over: background music comes back.
  if (auto) toBackground()
}

/** The start of this song, or (near its start) the one before. */
export function previous(): void {
  if (state.at < 0) return
  if (audio.currentTime > RESTART_AFTER_S || (state.at === 0 && !state.background)) {
    audio.currentTime = 0
    return
  }
  changeTo(state.at === 0 ? state.order.length - 1 : state.at - 1)
}

export function seekBy(seconds: number): void {
  if (state.at < 0) return
  const length = audio.duration || state.duration
  const to = audio.currentTime + seconds
  audio.currentTime = Math.max(0, length ? Math.min(length - 0.5, to) : to)
}

export const skipSeconds = SKIP_S

/** Shuffle on (the rest of the queue in a new order, this song first) or off (back in order, from this song). */
export function toggleShuffle(): void {
  const playingIndex = state.at >= 0 ? state.order[state.at] : -1
  const shuffle = !state.shuffle
  // What Play next lined up stays next, in its order; the rest is shuffled or put back in order.
  const coming = state.order.slice(state.at + 1)
  const lined = lineEnd > state.at + 1 ? coming.slice(0, lineEnd - state.at - 1) : []
  const albums = coming.slice(lined.length).filter((i) => belongs(state.queue[i]).startsWith(LINED))
  const others = coming.slice(lined.length).filter((i) => !albums.includes(i))
  const rest = (shuffle ? shuffled(state.queue.length, playingIndex) : state.queue.map((_, i) => i)).filter((i) => !lined.includes(i) && !albums.includes(i))
  const at = playingIndex < 0 ? -1 : rest.indexOf(playingIndex)
  // An album on now is finished first, then the ones lined up; anything else gives way to them.
  const finish = others.length > 0 && others.every((i) => belongs(state.queue[i]) === belongs(state.queue[playingIndex]))
  const after = rest.slice(at + 1)
  const order = at < 0 ? rest : [...rest.slice(0, at + 1), ...lined, ...(finish ? [...after, ...albums] : [...albums, ...after])]
  lineEnd = lined.length ? at + 1 + lined.length : -1
  set({ shuffle, order, at })
}

export function cycleRepeat(): void {
  set({ repeat: state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off' })
}

/** Stop: what you play gives way to background music; background music pauses (until played again). */
export function stopMusic(): void {
  if (state.at < 0) return
  if (state.background) {
    userPaused = true
    trail('music: background music stopped')
    return sync(QUICK_FADE_MS)
  }
  userPaused = false
  switchAway(toBackground)
}

// ── The element, and what it answers to ──

audio.addEventListener('playing', () => {
  failures = 0
  set({ playing: true, loading: false })
})
audio.addEventListener('pause', () => set({ playing: false }))
audio.addEventListener('waiting', () => set({ loading: true }))
audio.addEventListener('ended', () => !switching && void next(true))
audio.addEventListener('timeupdate', () => !switching && set({ time: audio.currentTime }))
audio.addEventListener('durationchange', () => Number.isFinite(audio.duration) && set({ duration: audio.duration }))
audio.addEventListener('error', () => {
  if (!audio.getAttribute('src')) return
  console.error('steamtv: music: playback error', audio.error?.message)
  if (++failures > state.queue.length) {
    failures = 0
    return clear()
  }
  void next(true)
})

// Claude or Translate open: well down (soundHold.ts), and back up as they close.
window.addEventListener(SOUND_HOLD_EVENT, () => mix(0.15))
window.addEventListener(SOUND_TOGGLED_EVENT, () => sync(HOLD_FADE_MS))
window.addEventListener(MUSIC_HOLD_EVENT, (event) => {
  // Its own hold on the ambience isn't one on itself.
  if (holdingAmbience) return
  holders = Math.max(0, holders + ((event as CustomEvent<boolean>).detail ? 1 : -1))
  trail(`music: ${(event as CustomEvent<boolean>).detail ? 'held' : 'let go'} (holders ${holders})`)
  sync(HOLD_FADE_MS)
})
// A game or app in front: it fades out and pauses; back in front, it fades in again.
onFrontChange(() => sync(FADE_MS))

// Report a problem's snapshot: why it is or isn't sounding, without the songs' names.
registerDiagnostics('music.player', () => ({
  queued: state.queue.length,
  at: state.at,
  background: state.background,
  playing: state.playing,
  loading: state.loading,
  blocked: blocked(),
  userPaused,
  holders,
  holdingAmbience: ambienceHeld,
  level: state.level,
  songGain: Number(songGain.toFixed(2)),
  fade: Number(fade.toFixed(2)),
  station: !!state.station,
  shuffle: state.shuffle,
  repeat: state.repeat,
  backgroundSongs: backgroundList?.songs.length ?? null,
  failedToPlay: failed !== '',
  audioPaused: audio.paused,
  readyState: audio.readyState,
  networkState: audio.networkState,
  mediaError: audio.error?.code ?? null,
  seconds: Math.round(audio.currentTime)
}))

/** The volume as saved, changed elsewhere (the assistant). */
export async function reloadMusicLevel(): Promise<void> {
  const { musicLevel } = await window.steamtv.getSettings()
  clearTimeout(saveTimer)
  set({ level: clampLevel(musicLevel) })
  mix(0.3)
}

let started = false
/** Starts music (once, as the app mounts): the volume, background music, and the watch that keeps it going. */
export function startMusic(): void {
  if (started) return
  started = true
  window.steamtv.getSettings().then((s) => {
    state = { ...state, level: clampLevel(s.musicLevel) }
    mix()
  })
  window.addEventListener(MUSIC_CHANGED_EVENT, () => void readBackground().catch((err) => console.error('steamtv: music: background:', err)))
  void readBackground()
    .catch((err) => console.error('steamtv: music: background:', err))
    .finally(() => {
      if (state.at < 0) toBackground()
    })
  introDone.then(() => {
    introOver = true
    sync()
  })
  // Should be sounding but isn't: started again.
  setInterval(() => {
    if (!blocked() && audio.paused && !state.loading) sync()
  }, WATCH_MS)
  // Waking from sleep: the sound output may have gone with it; paused, then the watch starts it afresh.
  window.steamtv.onResume(() => {
    trail(`music: woke from sleep${audio.paused ? '' : ', restarting'}`)
    if (!audio.paused) audio.pause()
  })
}
