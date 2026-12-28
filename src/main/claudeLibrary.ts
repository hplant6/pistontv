import type { ClaudePick, RecentItem } from '../shared/types'
import { mediaKey } from '../shared/mediaKey'
import { CONSOLE_NAMES } from '../shared/consoleNames'
import type { Config } from './config'
import { readFavorites, readHistory, readPlaytime } from './history'
import { gameTexts } from './library/esde'
import { playlistRows } from './library/playlistItems'
import { hasSteam, steamRoot } from './library/recents'
import { allGames } from './library/systems'
import { activeUserDir, steamGames } from './library/steam'
import { shortcutId, shortcutTabGames, steamId } from './library/steamTab'
import { catalog } from './media/servers'

// What the Claude app knows of your library, to recommend from: every game, film and show with
// what's known of each (console, year, genre, players, rating) and what you've done with it (how
// long, how recently, a favourite). Claude looks through it with a tool (claudeTools.ts), a filtered
// list at a time, and names things by their number here, so it can only ever pick what you have.

export interface LibraryEntry {
  id: string
  title: string
  kind: 'game' | 'film' | 'show'
  /** A game's console, or Steam. */
  platform?: string
  year?: number
  genre?: string
  /** The most who can play. */
  players?: number
  /** 0–100. */
  rating?: number
  /** Minutes played. */
  played?: number
  /** YYYY-MM-DD; missing if never played or watched. */
  last?: string
  favorite?: boolean
  watched?: boolean
  /** Part-watched: percent in. */
  progress?: number
  /** Minutes long. */
  runtime?: number
}

const day = (seconds: number | undefined): string | undefined => (seconds ? new Date(seconds * 1000).toISOString().slice(0, 10) : undefined)

/** "1-4", "2", "1 - 2": the most who can play. */
export function mostPlayers(text: string | undefined): number | undefined {
  const all = text?.match(/\d+/g)?.map(Number) ?? []
  const most = Math.max(0, ...all)
  return most > 0 ? most : undefined
}

export async function readLibrary(config: Config): Promise<LibraryEntry[]> {
  const out: LibraryEntry[] = []
  const favorites = new Set(await readFavorites())
  const root = steamRoot(config)
  const userDir = hasSteam(config) ? await activeUserDir(root).catch(() => null) : null
  if (userDir) {
    for (const g of await steamGames(root, userDir).catch(() => []))
      out.push({ id: steamId(g.appid), title: g.title, kind: 'game', platform: 'Steam', played: g.playtime || undefined, last: day(g.lastPlayed), favorite: favorites.has(steamId(g.appid)) })
    for (const g of await shortcutTabGames(config, userDir).catch(() => []))
      out.push({ id: shortcutId(g.appid), title: g.title, kind: 'game', platform: 'Steam', last: day(g.lastPlayed), favorite: favorites.has(shortcutId(g.appid)) })
  }
  const emulated = await allGames(config).catch(() => [])
  const [history, playtime, texts] = await Promise.all([readHistory(), readPlaytime(), gameTexts(emulated)])
  for (const g of emulated) {
    const text = texts.get(g.id)
    out.push({
      id: g.id,
      title: g.title,
      kind: 'game',
      platform: CONSOLE_NAMES[g.platform] ?? g.platform,
      year: text?.year,
      genre: text?.genre,
      players: mostPlayers(text?.players),
      rating: text?.rating === undefined ? undefined : Math.round(text.rating * 100),
      played: Math.floor((playtime[g.id] ?? 0) / 60) || undefined,
      last: day(history[g.id]),
      favorite: favorites.has(g.id)
    })
  }
  for (const m of await catalog().catch(() => [])) {
    const year = Number(m.released?.slice(0, 4) ?? /\b(19|20)\d\d\b/.exec(m.subtitle)?.[0])
    out.push({
      id: mediaKey(m.source, m.id),
      title: m.title,
      kind: m.kind === 'series' ? 'show' : 'film',
      year: year || undefined,
      genre: m.genres?.join('/'),
      rating: m.criticRating ?? (m.rating ? Math.round(m.rating * 10) : undefined),
      last: m.lastPlayed?.slice(0, 10),
      favorite: m.favorite,
      watched: m.watched,
      progress: m.progress > 0 && !m.watched ? Math.round(m.progress * 100) : undefined,
      runtime: m.runtimeMinutes
    })
  }
  return out
}

/** What Claude can ask for. */
export interface LibraryQuery {
  text?: string
  kind?: 'game' | 'film' | 'show'
  platform?: string
  genre?: string
  /** At least this many can play. */
  players?: number
  /** never: not played or watched; recent: in the last month; before: not for three months. */
  played?: 'never' | 'recent' | 'before'
  favorites?: boolean
  sort?: 'random' | 'rating' | 'recent' | 'most_played'
  limit?: number
}

/** How many lines at once, unless it asks for more; and the most. */
const LINES = 100
const MOST_LINES = 400
const DAY_MS = 24 * 60 * 60_000

/** Letters and digits only, for finding things by name. */
const plain = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

const hours = (m: number): string => (m < 60 ? `${m} min` : `${Math.round(m / 60)} h`)

/** One thing as Claude reads it: "12 | Chrono Trigger | SNES, 1995, RPG, 92/100 | played 14 h, last 2026-10-02, favourite". */
export function libraryLine(n: number, e: LibraryEntry): string {
  const facts = [e.kind === 'game' ? e.platform : e.kind, e.year, e.genre, e.players && (e.players === 1 ? '1 player' : `up to ${e.players} players`), e.rating && `${e.rating}/100`, e.runtime && `${e.runtime} min long`]
  const yours = [
    e.played && `played ${hours(e.played)}`,
    e.progress && `${e.progress}% in`,
    e.watched && 'watched',
    e.last && `last ${e.last}`,
    e.favorite && 'favourite'
  ].filter(Boolean)
  return [n, e.title.replace(/[\s|]+/g, ' '), facts.filter(Boolean).join(', '), yours.join(', ') || (e.kind === 'game' ? 'never played' : 'not watched')].join(' | ')
}

const started = (e: LibraryEntry): boolean => !!(e.last || e.played || e.watched || e.progress)

/**
 * The lines that fit, and how many there were. A genre or number of players that isn't recorded
 * doesn't count as a no (Steam's games have neither): those come after the ones that surely fit.
 */
export function findInLibrary(entries: LibraryEntry[], query: LibraryQuery, now = Date.now(), random = Math.random): { lines: string[]; total: number; unsure: number } {
  const text = plain(query.text ?? '')
  const platform = plain(query.platform ?? '')
  const genre = plain(query.genre ?? '')
  const titled = (e: LibraryEntry): boolean => plain(e.title).includes(text)
  const since = (days: number): string => new Date(now - days * DAY_MS).toISOString().slice(0, 10)
  const sure: { n: number; e: LibraryEntry }[] = []
  const unsure: { n: number; e: LibraryEntry }[] = []
  entries.forEach((e, n) => {
    if (query.kind && e.kind !== query.kind) return
    // A word that's a kind of game, not a title: small models put "racing" here.
    if (text && !titled(e) && !plain(e.genre ?? '').includes(text)) return
    if (platform && !plain(e.platform ?? '').includes(platform)) return
    if (genre && e.genre && !plain(e.genre).includes(genre)) return
    if (query.players && query.players > 1 && e.players && e.players < query.players) return
    if (query.favorites && !e.favorite) return
    if (query.played === 'never' && started(e)) return
    if (query.played === 'recent' && !(e.last && e.last >= since(31))) return
    if (query.played === 'before' && !(e.last && e.last < since(92))) return
    const known = (!genre || !!e.genre) && (!query.players || query.players < 2 || !!e.players)
    ;(known ? sure : unsure).push({ n, e })
  })
  const order = new Map<LibraryEntry, number>()
  const rank = (e: LibraryEntry): number => {
    if (query.sort === 'rating') return e.rating ?? -1
    if (query.sort === 'recent') return e.last ? Date.parse(e.last) : 0
    if (query.sort === 'most_played') return e.played ?? 0
    // A fair mix: the same question twice needn't get the same answer.
    if (!order.has(e)) order.set(e, random())
    return order.get(e)!
  }
  const sorted = [sure, unsure].flatMap((list) => list.sort((a, b) => (text ? Number(titled(b.e)) - Number(titled(a.e)) : 0) || rank(b.e) - rank(a.e)))
  const limit = Math.min(MOST_LINES, Math.max(1, Math.floor(Number(query.limit) || LINES)))
  return { lines: sorted.slice(0, limit).map(({ n, e }) => libraryLine(n, e)), total: sorted.length, unsure: unsure.length }
}

/** What there is, before anything's asked for: how much of each, and what's been played lately and most. */
export function libraryOverview(entries: LibraryEntry[], now = new Date()): string {
  const count = (of: (e: LibraryEntry) => string | undefined): string => {
    const counts = new Map<string, number>()
    for (const e of entries) {
      const key = of(e)
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return [...counts].sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name} ${n}`).join(', ')
  }
  const top = (by: (e: LibraryEntry) => string | number | undefined, kind?: 'watch'): string =>
    entries
      .map((e, n) => ({ e, n, by: by(e) }))
      .filter((x) => x.by && (kind ? x.e.kind !== 'game' : x.e.kind === 'game'))
      .sort((a, b) => (a.by! < b.by! ? 1 : -1))
      .slice(0, 15)
      .map(({ e, n }) => libraryLine(n, e))
      .join('\n')
  const sections = [
    ['Games', count((e) => (e.kind === 'game' ? e.platform : undefined))],
    ['Game genres, where known', count((e) => (e.kind === 'game' ? e.genre : undefined))],
    ['Films and shows', count((e) => (e.kind === 'game' ? undefined : e.kind))],
    ['Played lately', top((e) => e.last)],
    ['Played most', top((e) => e.played)],
    ['Watched lately', top((e) => e.last, 'watch')]
  ]
  const when = now.toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  return [`Now: ${when}`, ...sections.filter(([, body]) => body).map(([name, body]) => (body.includes('\n') || body.includes('|') ? `${name}:\n${body}` : `${name}: ${body}`))].join('\n\n')
}

/** Claude's picks as cards, with their art, in its order; anything that can't be found now is left out. */
export async function pickCards(config: Config, picks: { entry: LibraryEntry; reason: string }[]): Promise<ClaudePick[]> {
  const rows = await playlistRows(config, [{ id: 'picks', name: '', items: picks.map((p) => p.entry.id) }])
  const cards = new Map<string, RecentItem>((rows[0]?.items ?? []).map((item) => [item.id, item]))
  return picks.flatMap(({ entry, reason }) => {
    const item = cards.get(entry.id)
    if (!item) return []
    const about = [entry.kind === 'game' ? entry.platform : entry.kind === 'show' ? 'Show' : 'Film', entry.year, entry.kind === 'game' && !started(entry) ? 'Never played' : entry.played ? `${hours(entry.played)} played` : undefined]
    return [{ item, reason, about: about.filter(Boolean).join(' · ') }]
  })
}
