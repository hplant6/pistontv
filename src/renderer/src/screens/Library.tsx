import { useEffect, useRef, useState } from 'react'
import { LIBRARY_SORTS, sortItems, type LibrarySort } from '../../../shared/librarySort'
import { listOrder, resolveSections, type TabSection } from '../../../shared/tabSections'
import { customTab, hasSideBar, isCustomTab, tabLabel } from '../../../shared/tabs'
import type { CollectionRow, LibraryTab, PlaylistRow, RecentItem } from '../../../shared/types'
import { TabScraping, useCanScrape } from '../components/TabScraping'
import { CardRow } from '../components/CardRow'
import { CollectionGrid, PosterGrid } from '../components/CollectionGrid'
import { NavBar, type Screen } from '../components/NavBar'
import { SideBar, sideListId, type SideList } from '../components/SideBar'
import { ListView, useGameSelected } from './ListView'
import { isList, useInk, useTabLayout } from '../theme'
import { InkEmpty } from '../components/InkEmpty'
import { LibraryToolbar, type ToolbarMenu } from '../components/LibraryToolbar'
import { TabCustomize } from '../components/TabCustomize'
import { ArcadeExtrasPage, CombinedTabDialog, CustomTabPage } from '../components/CombinedTabs'
import { useTabArrangement } from '../availableTabs'
import { rowLogo, tabLogo, tabModel } from '../tabLook'
import { toast } from '../components/Toast'
import { FAVORITE_EVENT, focusContentDefault } from '../input/focus'
import { play } from '../input/sounds'
import { HOME_CHANGED_EVENT } from './Settings'
import { remember, remembered, SideGrid, useSideBarOpen } from './sideLayout'
import { usePageScroll } from './usePageScroll'
import { INSTALL_STARTED_EVENT } from '../launch'

interface Props {
  /** Which tab this is, for the nav bar. */
  screen: Screen
  load: () => Promise<LibraryTab>
  /** Shown when there's nothing to list. */
  empty: string
  /** Toggles a game's favourite status (tabs that support favourites). */
  onFavorite?: (id: string) => Promise<boolean>
  logos: Record<string, string>
  onNavigate: (screen: Screen) => void
}

/** e.g. "Favorites (57)": the games shown in the row. */
function titleWithCount(row: CollectionRow): string {
  return `${row.name} (${row.items.length})`
}

/** The toolbar's Genre when it shows every game. */
const ALL_GENRES = 'all'

/** A section's element id, for the bar to jump to. */
function sectionId(listId: string): string {
  return `section-${listId.replace(/[^A-Za-z0-9_-]/g, '_')}`
}

function notInstalledNote(count: number): string | null {
  return count ? `${count} more not installed` : null
}

/** Each tab as it last was, shown at once on coming back to it while it's read again (Steam's takes half a second). */
const lastLoaded = new Map<string, { tab: LibraryTab | null; playlists: PlaylistRow[]; sections: TabSection[] | undefined }>()

/**
 * A library tab (Steam, Switch): a section per collection, laid out as rows or a
 * grid per the Settings choice. A console's tab has a left bar instead (SideBar): its lists,
 * and the one the cursor is on as a single grid. Reloads as background art downloads arrive.
 */
export function Library({ screen, load, empty, onFavorite, logos, onNavigate }: Props) {
  const scroll = usePageScroll()
  const last = lastLoaded.get(screen)
  const [tab, setTab] = useState<LibraryTab | null>(last?.tab ?? null)
  const bar = hasSideBar(screen)
  const layout = useTabLayout(screen)
  const ink = useInk()
  const [playlists, setPlaylists] = useState<PlaylistRow[]>(last?.playlists ?? [])
  // In List the left bar's button opens the Filters instead (ListView), so the bar's state is left alone.
  const open = useSideBarOpen(screen, bar && !isList(layout))
  const [selected, setSelected] = useState(() => remembered().lists[screen] ?? 'all')
  const [sort, setSort] = useState<LibrarySort>(() => (remembered().sorts[screen] as LibrarySort | undefined) ?? 'title')
  /** The card the cursor's on (or was last on) in a Spotlight section, and which section. */
  const [genre, setGenre] = useState(() => remembered().genres[screen] ?? ALL_GENRES)
  /** The tab's sections as saved (undefined: never changed, so from its old layout). */
  const [savedSections, setSavedSections] = useState<TabSection[] | undefined>(last?.sections)
  const canScrape = useCanScrape()
  const [customizing, setCustomizing] = useState(false)
  /** A tab you made: its window (name, logo, systems), from Customize. Its name and systems follow as they change. */
  const [editing, setEditing] = useState(false)
  useTabArrangement()
  /** The bar's cursor on a list: the page scrolls to its section. */
  const [jump, setJump] = useState<{ id: string; n: number } | undefined>(undefined)

  useEffect(() => {
    if (bar) window.steamtv.tabSections.get(screen).then(setSavedSections)
  }, [bar, screen])

  useEffect(() => {
    if (tab) lastLoaded.set(screen, { tab, playlists, sections: savedSections })
  }, [screen, tab, playlists, savedSections])

  // Loaded on opening, again when art arrives, and on coming back from a game (so what
  // was just played shows under Recently played straight away, as on Home). The bar's
  // playlists also when one changes (X on a game, Settings).
  useEffect(() => {
    const reload = (): void => {
      load().then(setTab)
      if (bar) window.steamtv.gamePlaylists.forTab(screen).then(setPlaylists)
    }
    reload()
    window.addEventListener('focus', reload)
    window.addEventListener(HOME_CHANGED_EVENT, reload)
    const offArt = window.steamtv.onArtUpdated(reload)
    return () => {
      window.removeEventListener('focus', reload)
      window.removeEventListener(HOME_CHANGED_EVENT, reload)
      offArt()
    }
  }, [load, bar, screen])

  // A Steam download under way, or Steam's install window just asked for: reload every few
  // seconds so the card's bar moves (and the game turns up once Steam starts it), and say when it's ready.
  const downloading = (tab?.rows ?? []).flatMap((row) => row.items).filter((item) => item.installing !== undefined)
  const [installAsked, setInstallAsked] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const asked = (): void => {
      setInstallAsked(true)
      clearTimeout(timer)
      timer = setTimeout(() => setInstallAsked(false), 5 * 60_000)
    }
    window.addEventListener(INSTALL_STARTED_EVENT, asked)
    return () => {
      window.removeEventListener(INSTALL_STARTED_EVENT, asked)
      clearTimeout(timer)
    }
  }, [])
  const watching = downloading.length > 0 || installAsked
  useEffect(() => {
    if (!watching) return
    const timer = setInterval(() => load().then(setTab), 4000)
    return () => clearInterval(timer)
  }, [watching, load])
  const wasDownloading = useRef(new Map<string, string>())
  useEffect(() => {
    const now = new Map(downloading.map((item) => [item.id, item.title]))
    const installed = new Set((tab?.rows ?? []).flatMap((row) => row.items).filter((item) => !item.notInstalled && item.installing === undefined).map((item) => item.id))
    for (const [id, title] of wasDownloading.current) if (!now.has(id) && installed.has(id)) toast(`${title} is ready to play`)
    wasDownloading.current = now
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  useEffect(() => {
    if (!onFavorite) return
    const handler = (event: Event): void => {
      const el = (event as CustomEvent<HTMLElement>).detail
      const id = el.dataset.itemId
      const title = el.getAttribute('aria-label') ?? el.querySelector('.recent-title')?.textContent ?? 'Game'
      if (!id) return
      onFavorite(id).then((on) => {
        play(on ? 'favorite' : 'move')
        toast(on ? `Added ${title} to Favorites` : `Removed ${title} from Favorites`)
        load().then(setTab)
      })
    }
    window.addEventListener(FAVORITE_EVENT, handler)
    return () => window.removeEventListener(FAVORITE_EVENT, handler)
  }, [onFavorite, load])

  // On first load only; art reloads keep focus where it is.
  const loaded = tab !== null
  useEffect(() => {
    if (loaded) focusContentDefault()
  }, [loaded])

  const rows = tab?.rows

  if (bar && rows?.length) {
    const rowItems = (id: string) => rows.find((row) => row.id === id)?.items ?? []
    // The toolbar's Genre: only that genre's games, in every list.
    const inGenre = (items: RecentItem[]): RecentItem[] => (genre === ALL_GENRES ? items : items.filter((item) => item.genre === genre))
    // Every list in the sort chosen, but Recents: that's in the order played, by definition.
    const sorted = (items: RecentItem[]) => sortItems(inGenre(items), sort)
    const lists: SideList[] = [
      { id: 'all', name: 'All games', items: sorted(rowItems('all')), empty: 'No games here.' },
      { id: 'recent', name: 'Recents', items: inGenre(rowItems('recent')), empty: 'Games you play show up here.' },
      { id: 'favorites', name: 'Favorites', items: sorted(rowItems('favorites')), empty: 'Press Y on a game to make it a favorite.' },
      ...playlists.map((p) => ({
        id: `playlist:${p.id}`,
        name: p.name,
        items: sorted(p.items),
        empty: 'Press X on a game to put it in this playlist.'
      })),
      // Any other rows the tab has: Steam's collections and its non-Steam games; Arcade's systems.
      // Customize shows or hides each.
      // New in your library and Not installed keep their own order (newest first), whatever the sort.
      ...rows
        .filter((row) => !['all', 'recent', 'favorites'].includes(row.id))
        .map((row) => ({ id: `row:${row.id}`, name: row.name, items: row.pinned || row.aside ? inGenre(row.items) : sorted(row.items), empty: 'No games here.' }))
    ]
    // Pinned (New in your library): first on the page and in the bar. Aside (Not installed): never on
    // the page with the rest, only at the bar's foot; chosen there, it fills the page on its own.
    const pinned = new Set(rows.filter((row) => row.pinned).map((row) => `row:${row.id}`))
    const aside = new Set(rows.filter((row) => row.aside).map((row) => `row:${row.id}`))
    const pinFirst = <T extends { id: string }>(xs: T[]): T[] => [...xs.filter((x) => pinned.has(x.id)), ...xs.filter((x) => !pinned.has(x.id))]
    const sections = resolveSections(
      lists.map((list) => list.id).filter((id) => !aside.has(id)),
      savedSections,
      tab?.layout ?? 'rows',
      new Set(rows.filter((row) => row.startsHidden).map((row) => `row:${row.id}`)),
      // A game tab starts with All games as a wide grid (Henry 2026-12-09), Recents and Favorites as carousels above it.
      'wide'
    )
    // Only lists with something in them (Henry 2026-12-05: no "Recents (0)" with a hint under it),
    // in the grid and the bar alike; all of them if every one's empty, so the tab isn't blank.
    const turnedOn = sections.filter((section) => !section.hidden)
    const withItems = turnedOn.filter((section) => lists.find((list) => list.id === section.id)!.items.length)
    const shownSections = pinFirst(withItems.length ? withItems : turnedOn)
    // The bar lists the sections shown, each group together: the library (what the tab brings in
    // under a heading of its own: From Steam, Systems), then the playlists made here, under Playlists.
    const barLists: SideList[] = pinFirst(listOrder(shownSections).map((section) => lists.find((list) => list.id === section.id)!))
    const brought = screen === 'steam' ? 'From Steam' : screen === 'arcade' || isCustomTab(screen) ? 'Systems' : null
    const firstBrought = barLists.findIndex((list) => list.id.startsWith('row:') && !pinned.has(list.id))
    if (brought && firstBrought >= 0) barLists[firstBrought] = { ...barLists[firstBrought], section: brought }
    const firstPlaylist = barLists.findIndex((list) => list.id.startsWith('playlist:'))
    if (firstPlaylist >= 0) barLists[firstPlaylist] = { ...barLists[firstPlaylist], section: 'Playlists' }
    for (const id of aside) {
      const list = lists.find((l) => l.id === id)
      if (list?.items.length) barLists.push({ ...list, section: 'Steam library' })
    }
    const current = barLists.find((list) => list.id === selected) ?? barLists[0]
    const label = tabLabel(screen)
    const select = (id: string): void => {
      if (id === selected) return
      setSelected(id)
      remember((saved) => {
        saved.lists[screen] = id
      })
    }
    const genres = [...new Set(rowItems('all').map((item) => item.genre).filter((g): g is string => !!g))].sort((a, b) => a.localeCompare(b))
    const menus: ToolbarMenu[] = [
      {
        id: 'sort',
        label: 'Sort by',
        value: sort,
        options: LIBRARY_SORTS,
        onPick: (next) => {
          setSort(next as LibrarySort)
          remember((saved) => {
            saved.sorts[screen] = next
          })
        }
      },
      ...(genres.length
        ? [
            {
              id: 'genre',
              label: 'Genre',
              value: genres.includes(genre) ? genre : ALL_GENRES,
              options: [{ id: ALL_GENRES, name: 'All' }, ...genres.map((g) => ({ id: g, name: g }))],
              onPick: (next: string) => {
                setGenre(next)
                remember((saved) => {
                  saved.genres[screen] = next
                })
              }
            }
          ]
        : [])
    ]
    // The tab's Customize: from the left bar's foot (Sections) or the Lists panel's (List, Cover grid).
    const customize = customizing && (
      <TabCustomize
        tab={screen}
        label={label}
        lists={lists}
        sections={sections}
        onSections={(next) => {
          setSavedSections(next)
          void window.steamtv.tabSections.set(screen, next)
        }}
        onPlaylistsChanged={() => window.steamtv.gamePlaylists.forTab(screen).then(setPlaylists)}
        options={tab?.switches?.map((option) => ({
          ...option,
          onToggle: () => void window.steamtv.game.setSteamSwitch(option.id, !option.on).then(() => load().then(setTab))
        }))}
        pages={[
          ...(screen === 'arcade' ? [{ id: 'systems', name: 'Systems', content: <ArcadeExtrasPage /> }] : []),
          ...(isCustomTab(screen) ? [{ id: 'systems', name: 'Systems', content: <CustomTabPage id={screen} onEdit={() => { setCustomizing(false); setEditing(true) }} /> }] : []),
          // (Steam's games have their pictures from Steam.)
          ...(canScrape && screen !== 'steam' ? [{ id: 'scraping', name: 'Scraping', content: <TabScraping tab={screen} label={label} /> }] : [])
        ]}
        onClose={() => setCustomizing(false)}
      />
    )
    const own = customTab(screen)
    const editor = editing && own && (
      <CombinedTabDialog
        tab={own}
        onClose={(deleted) => {
          setEditing(false)
          if (deleted) onNavigate('home')
          else requestAnimationFrame(focusContentDefault)
        }}
      />
    )
    // List view (Settings → Theme → Game tabs): the selected list as one list, no bar or sections.
    if (isList(layout))
      return (
        <div className="page list-layout">
          <NavBar active={screen} onNavigate={onNavigate} />
          <ListView
            placeKey={`${screen}:${current?.id ?? 'all'}`}
            // A combined tab's scene follows the system whose list is chosen: the arcade cabinet on CPS2's.
            tab={isCustomTab(screen) && current?.id.startsWith('row:') ? tabModel(current.id.slice('row:'.length)) : tabModel(screen)}
            viewTab={screen}
            grid={layout === 'grid'}
            useSelected={useGameSelected}
            coverOf={(game) => game.box ?? game.cover}
            items={current?.items ?? []}
            logo={rowLogo(screen, current?.id) ?? tabLogo(screen)}
            consoleName={label}
            empty={current?.empty ?? 'No games here.'}
            lists={barLists.map((l) => ({ id: l.id, name: l.name, count: l.items.length, section: l.section }))}
            list={current?.id ?? 'all'}
            onList={select}
            menus={menus}
            onCustomize={() => setCustomizing(true)}
          />
          {customize}
          {editor}
        </div>
      )
    return (
      <div className={`page side-layout stacked${open ? '' : ' closed'}`}>
        <NavBar active={screen} onNavigate={onNavigate} />
        <SideBar
          tab={screen}
          // Arcade's logo follows its systems: CPS2's on CPS2's list.
          logo={rowLogo(screen, current?.id) ?? tabLogo(screen)}
          model={tabModel(screen)}
          title={label}
          lists={barLists}
          selected={current?.id ?? ''}
          open={open}
          onSelect={(id) => {
            select(id)
            setJump((was) => ({ id: sectionId(id), n: (was?.n ?? 0) + 1 }))
          }}
          targetOf={(id) => `#${sectionId(id)} [data-focusable]`}
          onCustomize={() => setCustomizing(true)}
        />
        <div className="page-viewport">
          {/* B goes back to the section's list in the bar, or (bar hidden) Home as on any tab. */}
          <SideGrid backTo={open && current ? `#${sideListId(current.id)}` : undefined} jump={jump}>
            <LibraryToolbar menus={menus} />
            {current && aside.has(current.id) ? (
              // Not installed, chosen in the bar: the page is that list alone.
              <div className="stack-section posters">
                <div id={sectionId(current.id)}>
                  <PosterGrid
                    title={`${current.name} (${current.items.length})`}
                    items={current.items}
                    logos={logos}
                    memoryKey={`side-grid:${screen}:${current.id}`}
                    hasDefault
                  />
                </div>
              </div>
            ) : shownSections.map((section, index) => {
              const list = lists.find((l) => l.id === section.id)!
              const title = `${list.name} (${list.items.length})`
              const memoryKey = `side-grid:${screen}:${list.id}`
              const isDefault = index === 0
              // The cursor in this section: the bar follows it.
              const follow = (): void => select(list.id)
              if (!list.items.length)
                return (
                  <section key={list.id} id={sectionId(list.id)} className="stack-section empty">
                    <h2 className="section-label display">{title}</h2>
                    <p className="empty-note">{genre !== ALL_GENRES ? 'None in this genre.' : list.empty}</p>
                  </section>
                )
              return (
                <div key={list.id} className={`stack-section ${section.style}`} onFocusCapture={follow}>
                  <div id={sectionId(list.id)}>
                    {section.style === 'carousel' ? (
                      <CardRow title={title} items={list.items} logos={logos} memoryKey={memoryKey} hasDefault={isDefault} />
                    ) : section.style === 'wide' ? (
                      <CollectionGrid title={title} items={list.items} logos={logos} memoryKey={memoryKey} hasDefault={isDefault} />
                    ) : (
                      <PosterGrid title={title} items={list.items} logos={logos} memoryKey={memoryKey} hasDefault={isDefault} />
                    )}
                  </div>

                </div>
              )
            })}
          </SideGrid>
        </div>
        {customize}
        {editor}
      </div>
    )
  }

  const firstFilled = rows?.find((row) => row.items.length)?.id
  if (ink && rows?.length === 0)
    return (
      <div className="page list-layout">
        <NavBar active={screen} onNavigate={onNavigate} />
        <InkEmpty name="No games yet" note={empty} />
      </div>
    )

  return (
    <div className="page">
      <NavBar active={screen} onNavigate={onNavigate} />
      <div className="page-viewport">
        <div className="page-scroll" {...scroll}>
          <div className={`collection-rows ${tab?.layout ?? 'rows'}`}>
            {rows?.length === 0 && <p className="empty-note">{empty}</p>}
            {rows?.map((row) => (
              <div key={row.id}>
                {row.items.length && (row.id === 'recent' ? tab?.recentsLayout : tab?.layout) === 'grid' ? (
                  <CollectionGrid
                    title={titleWithCount(row)}
                    items={row.items}
                    logos={logos}
                    memoryKey={`collection:${row.id}`}
                    hasDefault={row.id === firstFilled}
                    note={notInstalledNote(row.notInstalled) ?? row.hint}
                  />
                ) : row.items.length ? (
                  <CardRow
                    title={titleWithCount(row)}
                    items={row.items}
                    logos={logos}
                    memoryKey={`collection:${row.id}`}
                    hasDefault={row.id === firstFilled}
                    note={notInstalledNote(row.notInstalled) ?? row.hint}
                  />
                ) : (
                  <>
                    <h2 className="section-label display">{titleWithCount(row)}</h2>
                    <p className="empty-note">No games here.</p>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
