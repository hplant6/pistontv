import { useEffect, useMemo, useState } from 'react'
import type { HomeData, MediaItem, RecentItem } from '../../../shared/types'
import { TAB_LIST } from '../../../shared/tabs'
import { HOME_CHANGED_EVENT } from './Settings'
import { useContinueWatching } from '../components/ContinueWatching'
import { NavBar, type Screen } from '../components/NavBar'
import { ShelfVideos, SpotlightPicture, useDetailsState } from '../components/Spotlight'
import { backdropOf } from '../components/spotlightParts'
import { toast } from '../components/Toast'
import { FAVORITE_EVENT } from '../input/focus'
import { play } from '../input/sounds'
import { useShelfPicture, useInk } from '../theme'
import { playNow, useMusicFavorites } from '../music/favorites'
import { useMusicPlaylists } from '../music/playlists'
import { entryOf as appEntryOf } from './Apps'
import { ListView, type ListSelected, useGameSelected, useMediaSelected } from './ListView'

/** One of Home's entries: a game, something to watch, or one that already says it all (music, an app). */
interface HomeEntry {
  id: string
  title: string
  favorite?: boolean
  game?: RecentItem
  media?: MediaItem
  selected?: ListSelected
}

interface HomeListing {
  id: string
  name: string
  items: HomeEntry[]
}

/** The list Home was left on, kept while pistonTV runs. */
let left: string | null = null

const mediaEntry = (media: MediaItem): HomeEntry => ({ id: `${media.source}:${media.id}`, title: media.title, favorite: media.favorite, media })
const gameEntry = (game: RecentItem): HomeEntry => (game.media ? mediaEntry(game.media) : { id: game.id, title: game.title, favorite: game.favorite, game })

const songsIn = (n: number): string => `${n} ${n === 1 ? 'song' : 'songs'}`

/** Something from Home's Music row: its cover on a record, as in the Music tab; A plays it. */
function musicEntry(id: string, title: string, facts: (string | undefined)[], cover: string | undefined, open: ListSelected['open'], attrs: Record<string, string> = {}): HomeEntry {
  return { id, title, selected: { facts: facts.filter((f): f is string => !!f), cover, blankCase: true, caseKind: 'music', wide: null, media: null, soloBoard: false, attrs, open } }
}

/** What Home's row of music has: liked songs, the playlists shown on Home, the favorite albums (MusicRow's, in its order). */
function useMusicEntries(): HomeEntry[] {
  const { songs, albums } = useMusicFavorites()
  const playlists = useMusicPlaylists()
  return useMemo(
    () => [
      ...(songs.length ? [musicEntry('liked', 'Liked songs', [songsIn(songs.length)], songs.find((s) => s.cover)?.cover, (from) => playNow(songs, from, 0, true))] : []),
      ...playlists.filter((p) => p.home && p.songs.length).map((p) => musicEntry(p.id, p.name, [songsIn(p.songs.length)], p.songs.find((s) => s.cover)?.cover, (from) => playNow(p.songs, from))),
      ...albums.map((a) =>
        musicEntry(a.id, a.title, [a.artist, a.year ? String(a.year) : undefined, a.genre, songsIn(a.songs)], a.cover, (from) => void window.steamtv.music.albumSongs(a.id).then((found) => playNow(found, from)), {
          'data-album-id': a.id,
          'data-title': a.title
        })
      )
    ],
    [songs, albums, playlists]
  )
}

/** Any of Home's entries, as its own tab shows it; a game says its console too, as Home has them all. */
function useHomeSelected(entry: HomeEntry | null, tab?: string): ListSelected {
  const game = useGameSelected(entry?.game ?? null, tab)
  const media = useMediaSelected(entry?.media ?? null, tab)
  if (entry?.selected) return entry.selected
  if (entry?.media) return media
  const console = TAB_LIST.find((t) => t.id === entry?.game?.platform)?.label
  return console ? { ...game, facts: [console, ...game.facts] } : game
}

/** How long the cursor rests on one before the picture behind moves to it. */
const REST_MS = 250

/**
 * The selected entry's art behind everything: a game's fanart or banner (else its screenshot, else its box's colours
 * softened), or the kind picked in Settings → Home → Picture behind games; a film's still, a record's cover softened. An app has none: the theme's own backdrop shows.
 */
function HomeBackdrop({ entry }: { entry: HomeEntry | null }) {
  const [held, setHeld] = useState(entry)
  useEffect(() => {
    if (entry === held) return
    const timer = setTimeout(() => setHeld(entry), held && entry?.id !== held.id ? REST_MS : 0)
    return () => clearTimeout(timer)
  }, [entry, held])
  const game = held?.game ?? null
  const [details, ready] = useDetailsState(game)
  const mode = useShelfPicture()
  const [picture, setPicture] = useState<ReturnType<typeof backdropOf>>(null)
  const [clip, setClip] = useState<{ url: string; id: string } | null>(null)
  useEffect(() => {
    // The last one stays until this game's details are in, so no stand-in flashes up first.
    // (A console game's hero is on its card already: no wait.)
    if (game) {
      if (!ready && !(mode === 'art' && game.hero && game.platform !== 'steam')) return
      setPicture(backdropOf(game, details, mode))
      // Its own clip: not its console's commercial, which would be the same behind every game.
      setClip(mode === 'video' && details.video && !details.videoIsDefault ? { url: details.video, id: game.id } : null)
      return
    }
    setClip(null)
    const wide = held?.media?.backdrop ?? held?.media?.wide
    const cover = held?.media?.cover ?? (held?.selected?.caseKind === 'music' ? held.selected.cover : undefined)
    setPicture(wide ? { url: wide, soft: false } : cover ? { url: cover, soft: true } : null)
  }, [held, game, ready, details, mode])
  return (
    <div className={`home-backdrop${picture || clip ? '' : ' none'}`} aria-hidden="true">
      <SpotlightPicture url={picture?.url} soft={picture?.soft ?? false} snap={picture?.snap}>
        <ShelfVideos url={clip?.url} id={clip?.id} />
      </SpotlightPicture>
    </div>
  )
}

/**
 * Home in List (Settings → Theme → Layout; reworked with Henry 2026-12-28, from the Shelf over two columns): what
 * Home has as lists, their names in a row across the top, left and right going between them; the selected game's art
 * fills the screen, with its console, TV and case in front. A plays, Y stars, as anywhere. Lists with nothing in them
 * aren't there. In Cover grid (Henry 2026-12-28), no names across the top: each list is a row of covers, up and
 * down going between them.
 */
export function HomeList({ data, onNavigate, grid }: { data: HomeData; onNavigate: (screen: Screen) => void; grid: boolean }) {
  const ink = useInk()
  const watching = useContinueWatching()
  const music = useMusicEntries()
  const lists = useMemo((): HomeListing[] => {
    const played = data.recents.length > 0
    const apps = data.apps.map((app) => {
      const entry = appEntryOf(data.allApps.find((a) => a.id === app.id) ?? app)
      // Every one here is on Home, so that isn't said (nor starred).
      return { ...entry, favorite: false, selected: { ...entry.selected, facts: entry.selected.facts.filter((f) => f !== 'On Home') } }
    })
    const all: HomeListing[] = [
      // Every one of these is a favorite: no star on each.
      { id: 'favorites', name: 'Favorites', items: (data.favoriteGames ?? []).map((g) => ({ ...gameEntry(g), favorite: false })) },
      { id: 'recent', name: played ? 'Recent' : 'Your games', items: (played ? data.recents : data.yourGames).map(gameEntry) },
      { id: 'watching', name: 'Watching', items: watching.map(mediaEntry) },
      { id: 'music', name: 'Music', items: music },
      { id: 'apps', name: 'Apps', items: apps },
      ...data.playlists.map((p) => ({ id: `playlist-${p.id}`, name: p.name, items: p.items.map(gameEntry) }))
    ]
    const some = all.filter((l) => l.items.length)
    return some.length ? some : [all[1]]
  }, [data, watching, music])
  const [picked, setPicked] = useState(left)
  const list = lists.find((l) => l.id === picked) ?? lists[0]

  // Y stars the highlighted game (or unstars it), as in its own tab; Home reloads, so Favorites shows it at once.
  useEffect(() => {
    const onFavorite = (event: Event): void => {
      const el = (event as CustomEvent<HTMLElement>).detail
      const id = el?.dataset.itemId
      if (!id || el.dataset.appId || el.dataset.mediaSource || !el.closest('.home-list')) return
      const name = el.getAttribute('aria-label') ?? 'Game'
      window.steamtv.toggleFavorite(id).then((on) => {
        play(on ? 'favorite' : 'move')
        toast(on ? `Added ${name} to Favorites` : `Removed ${name} from Favorites`)
        window.dispatchEvent(new Event(HOME_CHANGED_EVENT))
      })
    }
    window.addEventListener(FAVORITE_EVENT, onFavorite)
    return () => window.removeEventListener(FAVORITE_EVENT, onFavorite)
  }, [])

  return (
    <div className="page list-layout home-list">
      <NavBar active="home" onNavigate={onNavigate} />
      <ListView
        placeKey={`home:${list.id}`}
        tab="home"
        viewTab="home"
        headings
        grid={grid}
        rows={grid ? lists.map((l) => ({ id: l.id, name: l.name, placeKey: `home:${l.id}`, items: l.items, shape: l.id === 'apps' ? ('wide' as const) : l.id === 'music' ? ('square' as const) : ('poster' as const) })) : undefined}
        backdrop={ink ? undefined : (entry) => <HomeBackdrop entry={entry} />}
        items={list.items}
        useSelected={useHomeSelected}
        coverOf={(entry) => entry.selected?.cover ?? entry.media?.cover ?? entry.game?.box ?? entry.game?.cover}
        lists={lists.map((l) => ({ id: l.id, name: l.name, count: l.items.length }))}
        list={list.id}
        onList={(id) => {
          left = id
          setPicked(id)
        }}
        menus={[]}
        consoleName="Home"
        empty="No games yet."
      />
    </div>
  )
}
