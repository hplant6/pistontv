import type { MusicTags } from '../shared/types'
import { grooveForGenre, songGroove } from '../shared/musicGroove'

// The Claude app's view of the music (claudeTools.ts's music tool): an overview, and songs found
// by title, artist, album, genre and feel, one line each, numbered for play_music and make_music_playlist.

export interface MusicQuery {
  text?: string
  artist?: string
  album?: string
  genre?: string
  feel?: 'calm' | 'steady' | 'lively'
  sort?: 'random' | 'album'
  limit?: number
}

/** How a song feels from its groove: measured when it's been played, else guessed from its genre ("?"). */
export function feelOf(song: MusicTags): { feel: 'calm' | 'steady' | 'lively'; guessed: boolean } {
  const g = songGroove(song.groove, song.genre)
  const feel = g <= 0.35 ? 'calm' : g >= 0.6 ? 'lively' : 'steady'
  // With nothing measured and nothing the genre says, it's no more than a middle guess.
  const guessed = song.groove === undefined
  if (guessed && grooveForGenre(song.genre).most === undefined && grooveForGenre(song.genre).least === undefined) return { feel: 'steady', guessed }
  return { feel, guessed }
}

/** Albums listed in the overview at most. */
const MOST_ALBUMS = 600

const has = (value: string | undefined, part: string | undefined): boolean => !part || (value ?? '').toLowerCase().includes(part.toLowerCase())

function count<T>(items: T[], key: (item: T) => string | undefined): [string, number][] {
  const counts = new Map<string, number>()
  for (const item of items) {
    const k = key(item)
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

export function musicOverview(all: MusicTags[]): string {
  const albums = new Set(all.map((s) => `${s.albumArtist ?? s.artist ?? ''}|${s.album ?? ''}`)).size
  const genres = count(all, (s) => s.genre)
  const artists = count(all, (s) => s.albumArtist ?? s.artist)
  const feels = count(all, (s) => feelOf(s).feel)
  return [
    `${all.length} songs on ${albums} albums.`,
    `Genres (songs): ${genres.slice(0, 40).map(([g, n]) => `${g} (${n})`).join(', ') || 'none recorded'}${all.filter((s) => !s.genre).length ? `; ${all.filter((s) => !s.genre).length} with no genre` : ''}.`,
    `Main artists: ${artists.slice(0, 25).map(([a, n]) => `${a} (${n})`).join(', ')}.`,
    `Feel: ${feels.map(([f, n]) => `${f} ${n}`).join(', ')}.`,
    // The albums too (tags rarely say "ambient" or "chill"): what Claude knows of them finds a kind of music the genres miss.
    `Albums (artist — album, genre, songs):`,
    ...count(all, (s) => `${s.albumArtist ?? s.artist ?? 'Unknown'} — ${s.album ?? 'No album'}${s.genre ? `, ${s.genre}` : ''}`)
      .slice(0, MOST_ALBUMS)
      .map(([album, n]) => `${album}, ${n}`)
  ].join('\n')
}

function shuffled<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Songs are numbered from here, past any library's games and films: with the same numbers for both, a small model suggested songs as games. */
export const SONGS_FROM = 500_000

/** Matching songs as lines ("number | title | artist | album | genre | year | feel"), numbered by their place in `all`, from SONGS_FROM. */
export function findMusic(all: MusicTags[], q: MusicQuery): { lines: string[]; total: number } {
  const matched = all
    .map((song, number) => ({ song, number }))
    .filter(({ song }) => (!q.text || has(song.title, q.text) || has(song.artist, q.text) || has(song.album, q.text)) && has(song.artist ?? song.albumArtist, q.artist) && has(song.album, q.album) && has(song.genre, q.genre))
    .filter(({ song }) => !q.feel || feelOf(song).feel === q.feel)
  const ordered =
    q.sort === 'album'
      ? [...matched].sort((a, b) => (a.song.album ?? '').localeCompare(b.song.album ?? '') || (a.song.disc ?? 0) - (b.song.disc ?? 0) || (a.song.track ?? 0) - (b.song.track ?? 0))
      : shuffled(matched)
  const limit = Math.min(400, Math.max(1, Math.floor(q.limit ?? 150)))
  const lines = ordered.slice(0, limit).map(({ song, number }) => {
    const { feel, guessed } = feelOf(song)
    return [SONGS_FROM + number, song.title, song.artist ?? '', song.album ?? '', song.genre ?? '', song.year ?? '', `${feel}${guessed ? '?' : ''}`].join(' | ')
  })
  return { lines, total: matched.length }
}
