import { type ComponentProps, type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { systemColor } from '../../../shared/systemColors'
import { InkName, lettersOf } from '../components/InkName'
import { InkRoll } from '../components/InkRoll'
import { REST_MS } from '../components/inkRoll'
import { InkWheel } from '../components/InkWheel'
import { InkGrid, InkRows } from '../components/InkGrid'
import { coverShape, inkCells, listShape } from '../components/inkShape'
import { blankBoxAspect } from '../components/cardboardBox'
import { DEFAULT_CONTROLS } from '../../../shared/controls'
import { useInkColor } from '../inkColor'
import { vivid } from '../stripes'
import type { MediaItem, RecentItem } from '../../../shared/types'
import { openMedia } from '../components/MediaPoster'
import { ButtonIcon, DpadIcon, useControllerFamily } from '../components/ButtonIcon'
import type { ToolbarMenu } from '../components/LibraryToolbar'
import { initialOf, letterJump } from './listJump'
import { type Direction, focus, isHeld, isRepeat, JUMP_EVENT, OWN_DIRECTION_EVENT, SIDE_BAR_EVENT, TRAP_SIDE_BAR_EVENT, useTrapClose } from '../input/focus'
import { play } from '../input/sounds'
import { openGame } from '../launch'
import { type BoardMedia, BoxStage, type Inside, preloadCovers } from '../components/BoxStage'
import { hasBlankSleeves } from '../components/keepCase'
import { PRODUCTS } from '../background/products'
import { LetterConsole } from '../components/LetterConsole'
import { SignalArt } from '../components/SignalArt'
import { IronScale } from '../components/IronFrame'
import { IronWall } from '../components/IronWall'
import { tableFor, wallFor } from '../components/ironShape'
import { ToyRibbon, ToyShow } from '../components/ToyParts'
import { Projector, type Readout } from '../components/Projector'
import { flipTabView, hasGrid, type TabLayout, useCoverStickers, useListArt, useInk } from '../theme'
import { useDetailsState } from '../components/Spotlight'
import { formatDate, formatPlaytime } from '../components/cardText'
import { backdropOf, shelfFactsOf, shelfPlayOf } from '../components/spotlightParts'
import { ConsoleSpin } from '../background/ConsoleSpin'
import { tvFor } from '../components/tvSet'

// List view (Settings → Theme → Layout → List; docs/list-view-plan.md), after ES-DE's Alpha
// theme: the selected entry is always the big title, with nothing above it and no highlight
// (being the title is being selected); its facts under it; the next few as plain names below; the
// count at the foot; its case (and a game's video board) floating on the right. Up and down change
// the entry; the title is the one focused element, standing for whichever is selected, so A, Y, X
// and Start act on it as on a card. Shared by the tabs (Henry: cohesive): each passes a hook that
// describes its selected entry (useGameSelected, useMediaSelected).

/** The names after the title (Henry: at least five). */
const UPCOMING = 5
/** The names' rows: where the first is, and how far apart. */
/** Where the names start, fixed (Henry): set for the tallest case, a two-line title over two lines
    of facts, 56px below them as the title is 56px below the header (262 + 2 × 101.5 title + 22 +
    2 × 38.4 facts + 56). Anything shorter leaves more room. */
const ROW_TOP = 620
/** Five names reaching down to just above the count (Henry). */
const ROW_GAP = 78

/** Cover grid (Henry 2026-12-13, after Alpha's): four columns of covers (three at first; four fit the column) in place of the names, the selected one lit,
    the rest dimmed, two rows in view between the line and the count. */
const GRID_COLS = 4
const GRID_TOP = 446
const GRID_ROW = 252 + 28

/** Home's Cover grid (Henry 2026-12-28): each list a row of covers of its own, one above the other, two in view. Each
    kind of cover has its cell: how far apart they are, and how many show whole (a sliver of the next says there's more). */
const ROWS_TOP = 400
const ROWS_GAP = 284
const ROW_SHAPES = {
  poster: { cell: 172, whole: 5 },
  square: { cell: 224, whole: 4 },
  wide: { cell: 290, whole: 3 }
}
export interface CoverRow<T> {
  id: string
  name: string
  /** As ListView's, for this list: where its row was left. */
  placeKey: string
  items: T[]
  shape: keyof typeof ROW_SHAPES
}

/** The right stick's page: the names in view (List), or two rows of covers (Cover grid). */
const LIST_PAGE = UPCOMING + 1

// Where each list was left, by tab and list: coming back finds the same game.
const places = new Map<string, number>()

/** A list the Filters panel offers (All games, Recents, Favorites, playlists, Steam's collections, Arcade's boards). */
export interface FilterList {
  id: string
  name: string
  count: number
  /** A heading above it, where a group starts (From Steam, Systems, Playlists). */
  section?: string
}

/** What a tab says about its selected entry. */
export interface ListSelected {
  /** Its line of facts under the title. */
  facts: string[]
  /** Its wide art (Signal draws it behind the list); null for none, undefined while that's not known. */
  wide?: string | null
  /** For Iron Dude and Toybox: the first projects a picture of it and puts what's known of it beside that (undefined until known): the picture, its gameplay video, the facts for under its name and those by name. */
  projected?: { picture: string | null | undefined; video?: string; facts: string[]; readout: Readout }
  /** The picture on the 3D case, if one shows. */
  cover?: string
  /** No cover: a blank case, not none (a game's, in the layouts with a case). */
  blankCase?: boolean
  /** The kind of case (its depth: a console's id, 'media' a DVD case). */
  caseKind: string
  /** The video board's picture, or none. */
  media: BoardMedia | null
  /** The board alone, larger (Game art: Video or Screenshot). */
  soloBoard: boolean
  /** The console's scene even with no clip (Game art: Box art and video): the screenshot on its TV instead. */
  tvScene?: boolean
  /** The game's release year (which arcade cabinet its clip plays on). */
  year?: number
  /** Its logo (ES-DE's marquee): an arcade game's, lit in its cabinet's sign. */
  marquee?: string
  /** The TV scene without its console (Game art: Screenshot). */
  noConsole?: boolean
  /** Its disc or floppy, beside its box or alone (Game art: Physical media, Media only). */
  inside?: Inside
  /** The attributes Y, X and Start act on (as on its card). */
  attrs: Record<string, string>
  /** A: what its card does (the title stands in for its card: windows open from it). */
  open: (from: HTMLElement) => void
}

/** An entry in the list: a game, a film, an episode. */
interface Entry {
  id: string
  title: string
  favorite?: boolean
}

interface Props<T extends Entry> {
  /** Tab and list, for remembering the place. */
  placeKey: string
  items: T[]
  /** Describes the selected entry (a hook: it may ask for details). */
  /** The entry's details and art; `tab` is whose Game art it shows. */
  useSelected: (item: T | null, tab?: string) => ListSelected
  /** A stable key per entry (ids can repeat across a tab's sources). */
  keyOf?: (item: T) => string
  /** Pictures to load ahead for an entry (the cases either side). */
  coverOf?: (item: T) => string | undefined
  /** The count's first icon (the games' pad; a film strip for videos). */
  countIcon?: ReactNode
  /** Near the end of what's loaded (a library's next page). */
  onNearEnd?: () => void
  /** The Filters panel (L2): which list, and the Sort and Genre menus. */
  lists: FilterList[]
  list: string
  onList: (id: string) => void
  menus: ToolbarMenu[]
  /** The tab, for its console's turning model. */
  tab: string
  /** The console's logo (white), or its name. */
  logo?: string
  consoleName: string
  empty: string
  /** What stands on the right instead of the case (More: the console itself, turning). */
  art?: (item: T | null, hidden: boolean) => ReactNode
  /** No favourites' count (More: its tabs can't be favourites). */
  noFavorites?: boolean
  /** The tab whose own look (View, Game art, Stickers) this shows; with no Customize, Filters has its View. */
  viewTab?: string
  /** Cover grid: covers (coverOf) in four columns in place of the names. */
  grid?: boolean
  /** Home (Henry 2026-12-28): the lists' names in a row across the top, left and right going from one to the next, in place of the console's logo and the panels. */
  headings?: boolean
  /** Home's Cover grid: every list as its own row of covers (with grid). Left and right along the row, up and down between lists. */
  rows?: CoverRow<T>[]
  /** What's behind everything (Home: the selected entry's art, filling the screen). */
  backdrop?: (item: T | null) => ReactNode
  /** The tab's Customize, at the foot of the Lists panel (as at the foot of Sections' left bar). */
  onCustomize?: () => void
}

const VIEW_OPTIONS = [
  { id: 'sections', name: 'Sections' },
  { id: 'list', name: 'List' }
]

const GRID_OPTION = { id: 'grid', name: 'Cover grid' }

const PAD_ICON = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 8h10a5 5 0 0 1 4.9 6l-.6 3a2.6 2.6 0 0 1-4.6 1.1L15 16H9l-1.7 2.1a2.6 2.6 0 0 1-4.6-1.1l-.6-3A5 5 0 0 1 7 8Zm0 3v1.5H5.5V14H7v1.5h1.5V14H10v-1.5H8.5V11H7Zm9.5.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm2.5 1.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" />
  </svg>
)

export function ListView<T extends Entry>({ placeKey, tab, items, logo, consoleName, empty, lists, list, onList, menus: ownMenus, viewTab, useSelected, keyOf = (i) => i.id, coverOf, countIcon = PAD_ICON, onNearEnd, art, noFavorites, grid = false, headings = false, rows, backdrop, onCustomize }: Props<T>) {
  const stickers = useCoverStickers(viewTab ?? tab)
  // How the tab looks (View, Game art, Stickers) is its Customize's View page (Henry 2026-12-15); a tab with no
  // Customize (More) keeps View here, its way back to Sections.
  const menus: ToolbarMenu[] =
    viewTab && !onCustomize
      ? [...ownMenus, { id: 'view', label: 'View', value: grid ? 'grid' : 'list', options: hasGrid(viewTab) ? [...VIEW_OPTIONS, GRID_OPTION] : VIEW_OPTIONS, onPick: (id) => flipTabView(viewTab, id as TabLayout) }]
      : ownMenus
  const [index, setIndex] = useState(() => Math.min(places.get(placeKey) ?? 0, Math.max(0, items.length - 1)))
  /** The list `index` is for: a list just switched to goes by its own saved place until the effect below has set it. */
  const placed = useRef(placeKey)
  const at = Math.min(placed.current === placeKey ? index : (places.get(placeKey) ?? 0), Math.max(0, items.length - 1))
  const item = items[at] ?? null
  const selected = useSelected(item, viewTab ?? tab)
  const title = useRef<HTMLButtonElement>(null)
  /** Signal: the console last shown in letters, for a game with no art. */
  const lastMachine = useRef<string | null>(null)
  const projecting = useRef<string | null>(null)
  // Ink: the machine's away while the cursor's moving, and comes in once it stops. The name's always large.
  const ink = useInk()
  // Ink's own list and Stripes' move as Apex does (InkRoll.tsx): the console and its TV stay, only the game's box and picture go.
  const rolls = !!ink && !grid && !ink.signal && !ink.iron && !ink.toy
  // Its Cover grid: as many covers across as their shape leaves room for.
  const inkGrid = useMemo(() => (ink && grid && !rows ? inkCells(listShape(items.map((i) => shapeOf(i, tab)))) : null), [!!ink, grid, !rows, items, tab])
  // Iron Dude's is a wall, as many across as fit round you.
  const wall = useMemo(() => ((ink?.iron || ink?.toy) && grid && !rows ? (ink.toy ? tableFor : wallFor)(listShape(items.map((i) => shapeOf(i, tab)))) : null), [!!ink?.iron, !!ink?.toy, grid, !rows, items, tab])
  const cols = wall?.cols ?? inkGrid?.cols ?? GRID_COLS
  const here = item ? keyOf(item) : ''
  const [restedOn, setRestedOn] = useState<string | null>(null)
  useEffect(() => {
    if (!ink) return
    let timer: ReturnType<typeof setTimeout>
    // Not with the button still down: the next game would come round before this one's box was in.
    const rest = (): void => {
      if (rolls && isHeld()) timer = setTimeout(rest, 50)
      else setRestedOn(here)
    }
    timer = setTimeout(rest, rolls ? REST_MS[ink.pace] : ink.pace === 'calm' ? 650 : 280)
    return () => clearTimeout(timer)
  }, [here, ink?.pace, rolls])
  const moving = !!ink && !!item && restedOn !== here
  const system = ink?.color === 'system' ? (systemColor(tab) ?? systemColor(platformOf(item) ?? selected.attrs['data-more-tab'])) : undefined
  useInkColor('item', system && ink?.stripes ? vivid(system) : system)
  const [owning, setOwning] = useState(false)
  /** The letter just jumped to, shown big for a moment. */
  const [jumped, setJumped] = useState<{ letter: string; n: number } | null>(null)
  // The TV scene in (BoxStage): the console's in it, so its turning model here goes.
  const [inScene, setInScene] = useState(false)
  // Made only once it's to be seen (it loaded, hidden, as every tab with a TV scene opened): at once where there's no
  // scene coming, else if the scene's still out after a while.
  const [spinning, setSpinning] = useState(false)
  const sceneComing = !selected.soloBoard && !!tvFor(selected.caseKind, selected.year) && !!(selected.tvScene || selected.media)
  useEffect(() => {
    if (spinning || inScene) return
    const timer = setTimeout(() => setSpinning(true), sceneComing ? 1200 : 0)
    return () => clearTimeout(timer)
  }, [spinning, inScene, sceneComing])
  /** The panel out: the lists (left) or the filters (right). */
  const [panel, setPanel] = useState<'lists' | 'filters' | null>(null)
  const openPanel = (which: 'lists' | 'filters'): void => {
    play('move')
    setPanel(which)
  }
  // L2 (the left bar's button) brings out the lists' column, as it shows the bar in Sections.
  useEffect(() => {
    // Home's lists are all in sight already.
    if (headings) return
    const open = (): void => openPanel('lists')
    window.addEventListener(SIDE_BAR_EVENT, open)
    return () => window.removeEventListener(SIDE_BAR_EVENT, open)
  }, [headings])
  const closePanel = (): void => {
    play('move')
    setPanel(null)
    requestAnimationFrame(() => title.current && focus(title.current))
  }

  useEffect(() => {
    if (placed.current === placeKey && items.length) places.set(placeKey, at)
    // The covers around it, so the next box is ready when the cursor gets there, even held down (Henry 2026-12-14:
    // the repeat (130ms) outran two ahead): the nearest first.
    if (coverOf) {
      const near = grid ? items.slice(Math.max(0, at - cols * 2), at + cols * 4) : [1, -1, 2, 3, -2, 4, 5, -3, 6, 7, 8].map((d) => items[at + d])
      preloadCovers(near.map((i) => i && coverOf(i)))
    }
    if (onNearEnd && at >= items.length - 10) onNearEnd()
  }, [placeKey, at, items])
  const warmed = useRef('')
  // A server's posters and covers for the whole list fetched ahead into the disk cache as it opens (the media servers
  // took ~200ms a poster), from the cursor on, so the first time down it never waits.
  useEffect(() => {
    if (!coverOf || !items.length) return
    const from = Math.min(at, items.length - 1)
    const order = [...items.slice(from), ...items.slice(0, from)]
    const addresses = order.map((i) => coverOf(i)).filter((u): u is string => !!u && u.startsWith('steamtv-media://'))
    // Once a list: the same entries again (a re-render) ask nothing.
    const sig = `${items.length}|${addresses[0] ?? ''}|${addresses[addresses.length - 1] ?? ''}`
    if (!addresses.length || warmed.current === sig) return
    warmed.current = sig
    window.steamtv.media.warmImages(addresses.slice(0, 400))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a list, not per move
  }, [items])
  // Another list (or tab): its own place; from the end of the last list, its first entry.
  // (Gone on to: kept until the cursor moves there, as the list may arrive over more than one render.)
  const wentOnTo = useRef<{ id: string; end: boolean } | null>(null)
  useEffect(() => {
    const went = wentOnTo.current?.id === list ? wentOnTo.current : null
    const start = went ? (went.end ? items.length - 1 : 0) : (places.get(placeKey) ?? 0)
    setIndex(Math.min(start, Math.max(0, items.length - 1)))
    placed.current = placeKey
  }, [placeKey, items.length])
  /** The next (or previous) list with anything in it (Henry 2026-12-14: down from the last entry goes on to the
   *  next, at its first; up from the first back to the one before, at its last). */
  const listBeside = (step: 1 | -1): FilterList | undefined => {
    const here = lists.findIndex((l) => l.id === list)
    if (here < 0) return undefined
    return (step > 0 ? lists.slice(here + 1) : lists.slice(0, here).reverse()).find((l) => l.count > 0)
  }
  const goOn = (step: 1 | -1 = 1): boolean => {
    const next = listBeside(step)
    if (!next) return false
    play('move')
    wentOnTo.current = { id: next.id, end: step < 0 }
    onList(next.id)
    return true
  }

  // While the title has the cursor, the directions are the list's: up and down change the game (up
  // from the first goes to the top bar); left brings out the lists, right the filters (Henry).
  useEffect(() => {
    if (!owning) return
    const onDirection = (event: Event): void => {
      const direction = (event as CustomEvent<Direction>).detail
      // Home: left and right go to the list beside, each where it was left; up from any list's first, the top bar.
      // As rows of covers, the other way round: left and right along the row, up and down the list above or below.
      if (headings) {
        const between = rows ? direction === 'up' || direction === 'down' : direction === 'left' || direction === 'right'
        const step = direction === 'right' || direction === 'down' ? 1 : -1
        const next = between ? listBeside(step) : undefined
        if (next) {
          play('move')
          return onList(next.id)
        }
        if (rolls && isRepeat() && direction === 'up' && at === 0) return
        if (!between && (rows || step > 0 || at > 0)) return move(Math.max(0, Math.min(items.length - 1, at + step)))
        if (direction !== 'up') return
        const bar = document.querySelector<HTMLElement>('.nav .nav-tab.active')
        if (bar) focus(bar)
        return
      }
      // Cover grid: left and right move along the row, bringing out the panels only from its ends; up and down a row.
      if (wall) {
        // A wall: left and right go along the list and, on a long one, round it. The panels are on L2, together.
        const round = items.length >= cols * 3
        const along = direction === 'right' ? 1 : direction === 'left' ? -1 : 0
        if (along) return round ? move((at + along + items.length) % items.length) : at + along < 0 ? openPanel('lists') : void (at + along < items.length && move(at + along))
      }
      if (grid) {
        const col = at % cols
        if (direction === 'left' && col > 0) return move(at - 1)
        if (direction === 'right' && col < cols - 1 && at + 1 < items.length) return move(at + 1)
        if (direction === 'down') return at + cols < items.length ? move(at + cols) : Math.floor(at / cols) < Math.floor((items.length - 1) / cols) ? move(items.length - 1) : void goOn()
        if (direction === 'up' && at >= cols) return move(at - cols)
      }
      if (direction === 'left') return openPanel('lists')
      // No filters (More): right does nothing, rather than bring out an empty panel.
      if (direction === 'right') return menus.length ? openPanel('filters') : undefined
      const step = direction === 'down' ? 1 : -1
      // Held, it stops at the list's ends; a press of its own goes on from there.
      if (rolls && isRepeat() && (step > 0 ? at >= items.length - 1 : at === 0)) return
      if (direction === 'up' && (at === 0 || grid)) {
        // The list before this one, at its last entry; from the first list, the top bar.
        if (goOn(-1)) return
        const tab = document.querySelector<HTMLElement>('.nav .nav-tab.active')
        if (tab) focus(tab)
        return
      }
      if (direction === 'down' && at >= items.length - 1) return void goOn()
      move(Math.max(0, Math.min(items.length - 1, at + step)))
    }
    const move = (next: number): void => {
      wentOnTo.current = null
      if (next === at || next < 0) return
      play('move')
      setIndex(next)
    }
    window.addEventListener(OWN_DIRECTION_EVENT, onDirection)
    return () => window.removeEventListener(OWN_DIRECTION_EVENT, onDirection)
  }, [owning, at, items.length, menus.length, grid, cols, wall, rows, rolls, list, lists, placeKey])

  // The right stick, while the list has the cursor (Henry 2026-12-13: long lists): up/down a page, left/right a letter.
  useEffect(() => {
    if (!owning) return
    const onJump = (event: Event): void => {
      const direction = (event as CustomEvent<Direction>).detail
      // Home's rows: left and right a rowful.
      if (rows) {
        const row = rows.find((r) => r.id === list)
        if (!row || direction === 'up' || direction === 'down') return
        const to = Math.max(0, Math.min(items.length - 1, at + (direction === 'right' ? 1 : -1) * (ink ? 6 : ROW_SHAPES[row.shape].whole)))
        if (to === at) return
        play('move')
        return setIndex(to)
      }
      const page = grid ? cols * 2 : LIST_PAGE
      let next = at
      if (direction === 'down') next = Math.min(items.length - 1, at + page)
      else if (direction === 'up') next = Math.max(0, at - page)
      else {
        next = letterJump(items.map((i) => i.title), at, direction === 'right' ? 1 : -1)
        if (items[next]) setJumped((j) => ({ letter: initialOf(items[next].title), n: (j?.n ?? 0) + 1 }))
      }
      if (next === at) return
      play('move')
      setIndex(next)
    }
    window.addEventListener(JUMP_EVENT, onJump)
    return () => window.removeEventListener(JUMP_EVENT, onJump)
  }, [owning, at, items, grid, cols, rows, list])
  useEffect(() => {
    if (!jumped) return
    const t = setTimeout(() => setJumped(null), 700)
    return () => clearTimeout(t)
  }, [jumped])

  const filters = (option: Option): ReactNode =>
    menus.map((menu) => (
      <section key={menu.id} className="filter-group">
        <h3 className="filter-label">{menu.label}</h3>
        {menu.options.map((o) => option(`${menu.id}:${o.id}`, o.name, o.id === menu.value, () => menu.onPick(o.id)))}
      </section>
    ))
  const side = headings ? null : (
    <>
      <SidePanel
        side="left"
        heading={wall && menus.length ? 'Lists and filters' : 'Lists'}
        open={panel === 'lists'}
        onClose={closePanel}
        footer={
          onCustomize && (
            <button
              className="side-bar-customize filter-customize display"
              tabIndex={-1}
              {...(panel === 'lists' ? { 'data-focusable': '' } : {})}
              data-select-sound="move"
              onClick={() => {
                setPanel(null)
                // On the game first: this button's gone with the panel when Customize closes, and the
                // cursor goes back to where it was opened from.
                if (title.current) focus(title.current)
                onCustomize()
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
                <circle cx="16" cy="7" r="2" />
                <circle cx="10" cy="17" r="2" />
              </svg>
              Customize
            </button>
          )
        }
      >
        {(option) => (
          <>
            {lists.map((l) => (
              <div key={l.id}>
                {l.section && <h4 className="filter-section">{l.section}</h4>}
                {option(l.id, l.name, l.id === list, () => onList(l.id), String(l.count))}
              </div>
            ))}
            {wall && filters(option)}
          </>
        )}
      </SidePanel>
      <SidePanel side="right" heading="Filters" open={panel === 'filters'} onClose={closePanel}>
        {filters}
      </SidePanel>
    </>
  )
  if (!item)
    return (
      // An empty list still looks like List (Henry 2026-12-28: a bare line of text read as no List view at all): the
      // tab's name, the list's, why it's empty, and the way to the others. The cursor's on its title, as on an entry's.
      <div className={`list-view${ink ? ' ink-list ink-empty' : ''}${panel ? ` with-${panel}` : ''}`} {...(owning ? { 'data-own-directions': '' } : {})}>
        {backdrop?.(null)}
        <div className="list-main">
          {ink ? null : headings ? <ListHeadings lists={lists} list={list} /> : (
            <div className="list-console list-console-left">
              {logo ? <img src={logo} alt={consoleName} /> : <span className="display">{consoleName}</span>}
              {spinning && <ConsoleSpin tab={tab} className="side-bar-model list-model" />}
            </div>
          )}
          <div className="list-head">
            {/* Keyed as an entry's: the same button when something comes into the list, so the cursor stays. */}
            <button key="title" ref={title} className="list-title" tabIndex={-1} data-focusable="" data-focus-default="" onFocus={() => setOwning(true)} onBlur={() => setOwning(false)}>
              {ink ? <InkName name={lists.find((l) => l.id === list)?.name ?? consoleName} ink={ink} width={1740} height={400} most={ink.signal ? 132 : ink.iron || ink.toy ? 104 : 300} /> : (lists.find((l) => l.id === list)?.name ?? consoleName)}
            </button>
            <div className="list-about">
              <p className="list-facts">{empty}</p>
            </div>
          </div>
          {ink ? <InkFoot lists={lists} list={list} at={-1} count={0} every={headings} hint={menus.length ? 'Lists and filters' : 'Lists'} /> : (<>
          <div className="list-rule" aria-hidden="true" />
          <p className="list-count">
            {!headings && <>{countIcon}0</>}
            <span className="list-hint">
              <DpadIcon leftRight /> {headings ? 'Switch lists' : menus.length ? 'Lists and filters' : 'Lists'}
            </span>
          </p>
          </>)}
        </div>
        {side}
      </div>
    )

  // The names in motion: every name near the cursor is one element, kept as the cursor moves,
  // sliding a row at a time; the title above crossfades to the new game.
  const from = Math.max(0, at - 1)
  const near = items.slice(from, at + UPCOMING + 2)
  // Cover grid's covers take the whole width in Ink: no console or box.
  const signal = ink?.signal
  const iron = ink?.iron
  const toy = ink?.toy
  // Signal: its art's behind everything instead, but for More's machines.
  const inkArt = !ink || (ink.scene && !grid && (!(signal || iron || toy) || !!art))
  // A film or a record: its cover, as you'd find it on a shelf (Henry 2026-12-30); a game: its fanart.
  const sleeve = selected.caseKind === 'media' || selected.caseKind === 'music' ? selected.cover : undefined
  const dotArt = sleeve ? sleeve : selected.wide === null ? (selected.media?.still ?? selected.cover ?? null) : selected.wide
  // A game with no art at all: its console, in letters (a film's or a record's: its tab's machine). Kept once it's there, so the next one doesn't start it again.
  if (signal && !grid && !art && dotArt === null) lastMachine.current = platformOf(item) ?? (selected.caseKind === 'music' || selected.caseKind === 'media' ? selected.caseKind : null)
  const machine = signal && !grid && !art && lastMachine.current && PRODUCTS[lastMachine.current] ? lastMachine.current : null
  // Iron Dude and Toybox: each game's console, or the tab's machine, projecting it.
  if ((iron || toy) && !grid && !art && !moving) {
    const system = platformOf(item) ?? selected.caseKind
    projecting.current = PRODUCTS[system] ? system : PRODUCTS[tab] ? tab : null
  }
  const projected = selected.projected ?? { picture: selected.cover ?? selected.media?.still ?? null, facts: selected.facts, readout: undefined, video: undefined }
  const factsShown = iron || toy ? projected.facts : selected.facts
  const inkWidth = toy ? (grid ? 1740 : 632) : iron ? (grid ? 1300 : 720) : signal ? (grid ? 1740 : 1000) : !inkArt ? 1740 : 940
  const favorites = items.filter((i) => i.favorite).length
  const place = lists.find((l) => l.id === list)?.name
  return (
    <div className={`list-view${ink && !grid ? ' ink-list' : ''}${moving ? ' moving' : ''}${rolls ? ' rolls' : ''}${rolls && !art ? ' stays' : ''}${grid ? ' list-grid' : ''}${rows ? ' list-rows' : ''}${panel ? ` with-${panel}` : ''}`} {...(owning ? { 'data-own-directions': '' } : {})} {...(rolls ? { 'data-rolls': '' } : {})}>
      {backdrop?.(item)}
      {ink?.stripes && grid && <div className="stripes-page" aria-hidden="true" />}
      {signal && !grid && !art && <SignalArt url={dotArt} own={signal.art === 'color'} />}
      {machine && <div className={`signal-machine${moving || dotArt !== null || panel ? ' away' : ''}`}><LetterConsole tab={machine} cols={104} rows={58} size={14} /></div>}
      {iron && !grid && !art && <Projector machine={projecting.current} picture={projected.picture} video={projected.video} readout={projected.readout} iron={iron} away={moving} hidden={!!panel} />}
      {toy && !grid && !art && <ToyShow machine={projecting.current} picture={projected.picture} video={projected.video} readout={projected.readout} facts={projected.facts} favorite={!!item.favorite} toy={toy} away={moving} hidden={!!panel} />}
      {/* Everything on the left, as one: the lists' column pushes it over as it comes out. */}
      <div className="list-main">
        {/* List (Henry 2026-12-14): the console's logo and its model turning beside it stay top left, over the title, as
            they were; Cover grid's two-line titles need that space, so there they go top right. */}
        {headings && !rows && !ink && <ListHeadings lists={lists} list={list} />}
        {!grid && !headings && !ink && (
          <div className="list-console list-console-left">
            {logo ? <img src={logo} alt={consoleName} /> : <span className="display">{consoleName}</span>}
            {spinning && <ConsoleSpin tab={tab} className={`side-bar-model list-model${inScene ? ' in-scene' : ''}`} />}
          </div>
        )}
        <div className="list-head">
          {/* Which list or playlist this is (Henry 2026-12-14), over the title where the console's logo was. */}
          {place && !headings && !ink && (
            <p className="list-place" key={`place-${list}`}>
              {place}
            </p>
          )}
          <button
            key="title"
            ref={title}
            className="list-title"
            tabIndex={-1}
            data-focusable=""
            data-focus-default=""
            {...selected.attrs}
            aria-label={item.title}
            onFocus={() => setOwning(true)}
            onBlur={() => setOwning(false)}
            onClick={(event) => selected.open(event.currentTarget)}
          >
            {/* Keyed, so a new entry's name fades in; the button itself stays (it has the cursor). */}
            {ink ? (
              <InkName name={item.title} ink={ink} width={inkWidth} {...(iron ? (grid ? { height: 100, most: 92 } : (lettersOf(ink).room ?? { height: 240, most: 104 })) : signal ? (grid ? { height: 190, most: 110 } : { height: 300, most: 132 }) : ink.stripes ? (grid ? { height: 196, most: 156 } : lettersOf(ink).room!) : grid ? { height: 190, most: 200 } : { height: INK_MOST, most: INK_MOST })} />
            ) : (
              <span key={keyOf(item)}>{item.title}</span>
            )}
          </button>
          <div className="list-about" key={`about-${keyOf(item)}`}>
            {/* Each fact whole: a long line breaks after a dot (the wbr), never inside one. No console: its logo is right above (Henry). */}
            <p className="list-facts">
              {/* A favourite says so first, in gold (Henry 2026-12-13: list view had no way to tell). */}
              {item.favorite && (
                <span>
                  <span className="list-fact list-favorite">★ Favorite</span>
                  {factsShown.length > 0 && <><span className="list-fact-dot">{"  ·  "}</span><wbr /></>}
                </span>
              )}
              {factsShown.map((fact, i) => (
                <span key={i}>
                  {i > 0 && <><span className="list-fact-dot">{"  ·  "}</span><wbr /></>}
                  <span className="list-fact">{fact}</span>
                </span>
              ))}
            </p>
          </div>
        </div>
        {/* A 1px line between the title's facts and the names (Henry). */}
        {!ink && <div className="list-rule" aria-hidden="true" />}
        {ink && rows ? (
          <InkRows
            rows={rows.map((r) => ({ ...r, at: r.id === list ? at : Math.max(0, Math.min(places.get(r.placeKey) ?? 0, r.items.length - 1)), height: r.shape === 'wide' ? 190 : 264 }))}
            list={list}
            shapeOf={(entry, id) => ({ wide: 16 / 9, square: 1, poster: undefined })[rows.find((r) => r.id === id)?.shape ?? 'poster'] ?? shapeOf(entry, tab)}
            keyOf={keyOf}
            coverOf={coverOf}
          />
        ) : wall && (iron || toy) ? <><IronWall items={items} at={at} wall={wall} keyOf={keyOf} coverOf={coverOf} pace={(iron ?? toy)!.pace} table={!!toy} />{toy && ink && <ToyRibbon name={item.title} ink={ink} facts={projected.facts} rating={projected.readout?.dial?.value} favorite={!!item.favorite} />}</> : inkGrid ? <InkGrid items={items} at={at} cells={inkGrid} keyOf={keyOf} coverOf={coverOf} /> : rows ? <CoverRows rows={rows} list={list} at={at} keyOf={keyOf} coverOf={coverOf} /> : grid ? <CoverGrid items={items} at={at} keyOf={keyOf} coverOf={coverOf} /> : rolls ? <InkRoll items={items} at={at} keyOf={keyOf} width={inkWidth} ink={ink} /> : ink ? <InkWheel items={items} at={at} keyOf={keyOf} width={inkWidth} most={INK_MOST} ink={ink} /> : (
        <ol className="list-names" aria-label="Next">
          {near.map((next, n) => {
            const d = from + n - at
            // The rows slide a row at a time; the one leaving the top fades where it goes (Henry: the
            // title rising into place was distracting), and the title itself crossfades.
            const y = ROW_TOP + (Math.max(0, Math.min(d, UPCOMING + 1)) - 1) * ROW_GAP
            const style = { transform: `translateY(${y}px)` } as CSSProperties
            return (
              <li key={keyOf(next)} className="list-name" data-d={d < 0 ? 'past' : d === 0 ? 'title' : d > UPCOMING ? 'next' : 'row'} style={style}>
                {next.title}
                {next.favorite && (
                  <span className="list-name-star" aria-label="Favorite">
                    ★
                  </span>
                )}
              </li>
            )
          })}
        </ol>
        )}
        {jumped && (
          <div key={jumped.n} className="list-jump display" aria-hidden="true">
            {jumped.letter}
          </div>
        )}
        {ink?.stripes && !grid && <div className="stripes-ends" aria-hidden="true" />}
        {iron && !grid && <IronScale at={at} count={items.length} />}
        {/* Home's rows of covers say it all themselves. */}
        {ink ? (
          !rows && <InkFoot lists={lists} list={list} at={at} count={items.length} every={headings} hint={menus.length ? 'Lists and filters' : 'Lists'} onButton={!!wall} />
        ) : !rows && (
        <p className="list-count">
          {/* Home shows no counts (Henry 2026-12-28). */}
          {!headings && countIcon}
          {!headings && items.length}
          {!noFavorites && !headings && (
            <>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
              </svg>
              {favorites}
            </>
          )}
          <span className="list-hint">
            <DpadIcon leftRight /> {headings ? 'Switch lists' : menus.length ? 'Lists and filters' : 'Lists'}
          </span>
        </p>
        )}
      </div>
      {/* The console's logo top right, its model turning slowly beside it (Henry 2026-12-14: moved from the top
          left, to make room for the list's name over the title); put away while a panel's out, as the box is. */}
      {grid && !headings && !ink && (
        <div className="list-console">
          {spinning && <ConsoleSpin tab={tab} className={`side-bar-model list-model${inScene ? ' in-scene' : ''}`} />}
          {logo ? <img src={logo} alt={consoleName} /> : <span className="display">{consoleName}</span>}
        </div>
      )}
      {/* The box and the video board, floating in 3D (BoxStage): put away while a panel's out. */}
      {inkArt && <div className="list-art">
        {art ? <Still when={moving}>{art(item, !!panel)}</Still> : (
          <StillStage moving={moving} stays={rolls} cover={selected.cover} blankCase={selected.blankCase} title={item?.title} platform={selected.caseKind} year={selected.year} marquee={selected.marquee} noConsole={selected.noConsole} stickers={stickers} media={selected.media} soloBoard={selected.soloBoard} tvScene={selected.tvScene} inside={selected.inside}
            hidden={!!panel}
            compact={grid}
            onScene={setInScene}
          />
        )}
      </div>}
      {side}
    </div>
  )
}

/** What's in it as it was, for as long as `when`: Ink's console and box are out of sight while you move, so each game's isn't
    set up on the way past, which took frames from the names. */
function Still({ when, children }: { when: boolean; children: ReactNode }) {
  const was = useRef(children)
  if (!when) was.current = children
  return <>{was.current}</>
}

/** The same for the scene; where it `stays`, it's told you're moving, to put the game's own things away. */
function StillStage({ moving, stays, ...props }: { moving: boolean; stays: boolean } & ComponentProps<typeof BoxStage>) {
  const was = useRef(props)
  if (!moving) was.current = props
  return <BoxStage {...was.current} away={moving && stays} />
}

/** The tallest a name gets in Ink's list, leaving room for four more above and below. */
const INK_MOST = 250

/** The button that brings the lists out, on the controller you have. */
function ListsButton() {
  const family = useControllerFamily()
  const [button, setButton] = useState(DEFAULT_CONTROLS.sideBar)
  useEffect(() => void window.steamtv.getSettings().then((s) => setButton(s.controls.sideBar)), [])
  return <ButtonIcon button={button} family={family} />
}

/** Ink's foot: the list you're in and where you are in it; Home, whose lists are left and right of each other, names them all. */
function InkFoot({ lists, list, at, count, every, hint, onButton }: { lists: FilterList[]; list: string; at: number; count: number; every: boolean; hint: string; /** The panels are only on the lists' button (L2), left and right being the wall's. */ onButton?: boolean }) {
  return (
    <p className="ink-foot">
      {lists
        .filter((l) => every || l.id === list)
        .map((l) => (
          <span key={l.id} data-on={l.id === list ? '' : undefined}>
            {l.name}
            {l.id === list && count > 0 && <span className="ink-count">{`${at + 1} of ${count}`}</span>}
          </span>
        ))}
      {!every && (
        <span className="list-hint">
          {onButton ? <ListsButton /> : <DpadIcon leftRight />} {hint}
        </span>
      )}
    </p>
  )
}

/** Home's lists by name across the top, the one you're in in the accent; more than fit (playlists on Home), the row slides to keep it in sight. */
function ListHeadings({ lists, list }: { lists: FilterList[]; list: string }) {
  const row = useRef<HTMLOListElement>(null)
  const [slide, setSlide] = useState(0)
  const names = lists.map((l) => l.name).join('|')
  useLayoutEffect(() => {
    const on = row.current?.querySelector<HTMLElement>('[data-on]')
    const room = row.current?.parentElement?.clientWidth ?? 0
    if (!on || !room) return
    setSlide(Math.max(0, on.offsetLeft + on.offsetWidth - room))
  }, [list, names])
  return (
    <nav className="list-headings" aria-label="Lists">
      <ol ref={row} style={{ transform: `translateX(${-slide}px)` }}>
        {lists.map((l) => (
          <li key={l.id} className="list-heading display" data-on={l.id === list ? '' : undefined}>
            {l.name}
          </li>
        ))}
      </ol>
    </nav>
  )
}

/**
 * Cover grid's covers: the rows near the cursor, each cover one element kept as the cursor moves, so the grid slides a
 * row at a time. The cursor's row stays in the top two (the rows above fade out under the line); the selected cover
 * is lit and a little larger, the rest dimmed (as Alpha's). Each cover keeps its own shape, standing on the row's
 * floor. A cover that's missing is its title on a plain card.
 */
function CoverGrid<T extends Entry>({ items, at, keyOf, coverOf }: { items: T[]; at: number; keyOf: (item: T) => string; coverOf?: (item: T) => string | undefined }) {
  const row = Math.floor(at / GRID_COLS)
  // The top row in view: moved only when the cursor leaves the two rows in view (kept between renders).
  const top = useRef(row)
  if (row < top.current) top.current = row
  if (row > top.current + 1) top.current = row - 1
  const first = Math.max(0, (top.current - 1) * GRID_COLS)
  const near = items.slice(first, (top.current + 3) * GRID_COLS)
  return (
    <ol className="list-cover-grid" aria-hidden="true">
      {near.map((entry, n) => {
        const i = first + n
        const r = Math.floor(i / GRID_COLS) - top.current
        const cover = coverOf?.(entry)
        const style = { transform: `translate(${(i % GRID_COLS) * 100}%, ${GRID_TOP + r * GRID_ROW}px)` } as CSSProperties
        return (
          <li key={keyOf(entry)} className="list-cover" data-on={i === at ? '' : undefined} data-r={r < 0 ? 'past' : r > 1 ? 'next' : 'row'} style={style}>
            {/* Each cover whole, in its own shape (a square jewel case, a wide SNES box), standing on the row's floor
                (Henry 2026-12-13), the star on its own corner. */}
            <span className="list-cover-slot">
              <span className="list-cover-art">
                {cover ? <img src={cover} alt="" decoding="async" /> : <span className="list-cover-name">{entry.title}</span>}
                {entry.favorite && <span className="list-cover-star">★</span>}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Home's Cover grid: each list by name over its own row of covers. The list you're in is the upper of the two in view (the
 * lower, for the last), its name in the accent; the selected cover lit and a little larger, the rest darkened. A row slides
 * only when the cursor leaves the covers in view, and stays where it was left.
 */
function CoverRows<T extends Entry>({ rows, list, at, keyOf, coverOf }: { rows: CoverRow<T>[]; list: string; at: number; keyOf: (item: T) => string; coverOf?: (item: T) => string | undefined }) {
  const current = rows.findIndex((r) => r.id === list)
  const top = Math.max(0, Math.min(current, rows.length - 2))
  /** Each row's first cover in view. */
  const starts = useRef(new Map<string, number>())
  return (
    <div className="cover-rows" aria-hidden="true">
      {rows.map((row, n) => {
        const r = n - top
        if (r < -1 || r > 2) return null
        const { cell, whole } = ROW_SHAPES[row.shape]
        const here = n === current ? at : Math.min(places.get(row.placeKey) ?? 0, row.items.length - 1)
        const was = starts.current.get(row.id) ?? 0
        const start = Math.max(0, Math.min(here < was ? here : here >= was + whole ? here - whole + 1 : was, row.items.length - whole))
        starts.current.set(row.id, start)
        const first = Math.max(0, start - 1)
        return (
          <section key={row.id} className={`cover-row ${row.shape}`} data-on={n === current ? '' : undefined} data-r={r < 0 ? 'past' : r > 1 ? 'next' : 'row'} style={{ transform: `translateY(${ROWS_TOP + r * ROWS_GAP}px)` }}>
            <h3 className="list-heading display" data-on={n === current ? '' : undefined}>
              {row.name}
            </h3>
            <ol>
              {row.items.slice(first, start + whole + 1).map((entry, k) => {
                const i = first + k
                const cover = coverOf?.(entry)
                return (
                  <li key={keyOf(entry)} data-on={n === current && i === at ? '' : undefined} data-past={i < start ? '' : undefined} style={{ transform: `translateX(${(i - start) * cell}px)` }}>
                    <span className="list-cover-art">
                      {cover ? <img src={cover} alt="" decoding="async" /> : <span className="list-cover-name">{entry.title}</span>}
                      {entry.favorite && <span className="list-cover-star">★</span>}
                    </span>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </div>
  )
}

/** A game's system, from the game itself or Home's entry round it. */
const platformOf = (item: object | null): string | undefined => {
  const entry = item as { platform?: string; game?: { platform?: string } } | null
  return entry?.platform ?? entry?.game?.platform
}

/** How wide its cover is for its height: a film's a poster, a game's its system's box. */
const shapeOf = (item: object, tab: string): number => {
  const entry = item as { source?: string; media?: object }
  return coverShape(entry.media || entry.source ? 'media' : (platformOf(item) ?? tab), blankBoxAspect)
}

type Option = (key: string, name: string, on: boolean, pick: () => void, detail?: string) => ReactNode

/**
 * A panel sliding out on the list view's own plane (Henry: no overlay, a 1px line between): the
 * lists on the left (left or L2), pushing the list over; the filters on the right (right). While
 * out, it takes the directions: up and down move through its choices, the way back in (right from
 * the left one, left from the right one) closes it, as B and L2 do. A pick applies at once. Always
 * there, so it slides away as well as out; only focusable (a trap marked data-side-bar, so L2
 * reaches it) while out.
 */
function SidePanel({ side, heading, open, onClose, children, footer }: { side: 'left' | 'right'; heading: string; open: boolean; onClose: () => void; children: (option: Option) => ReactNode; footer?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  useTrapClose(onClose, open)
  useEffect(() => {
    if (!open) return
    window.addEventListener(TRAP_SIDE_BAR_EVENT, onClose)
    return () => window.removeEventListener(TRAP_SIDE_BAR_EVENT, onClose)
  }, [open, onClose])
  // Into view within the panel only: scrollIntoView would scroll the page too, and while the
  // panel's still sliding in from past the edge, that shifted the whole screen sideways.
  const show = (el: HTMLElement): void => {
    focus(el)
    const box = root.current
    if (!box) return
    const top = el.offsetTop
    const bottom = top + el.offsetHeight
    if (top < box.scrollTop) box.scrollTop = top - 12
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight + 12
  }
  // Into the panel as it comes out: the Lists on the first list (Henry 2026-12-14: always the top one), the Filters on
  // the choice that's on.
  useEffect(() => {
    if (!open) return
    const on = (side === 'right' ? root.current?.querySelector<HTMLElement>('.filter-option.on') : null) ?? root.current?.querySelector<HTMLElement>('.filter-option')
    if (on) show(on)
  }, [open])
  useEffect(() => {
    if (!open) return
    const onDirection = (event: Event): void => {
      const direction = (event as CustomEvent<Direction>).detail
      if ((side === 'left' && direction === 'right') || (side === 'right' && direction === 'left')) return onClose()
      if (direction !== 'up' && direction !== 'down') return
      const options = [...(root.current?.querySelectorAll<HTMLElement>('.filter-option, .filter-customize') ?? [])]
      const at = options.indexOf(document.activeElement as HTMLElement)
      const next = options[Math.max(0, Math.min(options.length - 1, at + (direction === 'down' ? 1 : -1)))]
      if (next && next !== document.activeElement) {
        play('move')
        show(next)
      }
    }
    window.addEventListener(OWN_DIRECTION_EVENT, onDirection)
    return () => window.removeEventListener(OWN_DIRECTION_EVENT, onDirection)
  }, [open, side, onClose])
  const option: Option = (key, name, on, pick, detail) => (
    <button key={key} className={`filter-option${on ? ' on' : ''}`} tabIndex={-1} role="radio" aria-checked={on} {...(open ? { 'data-focusable': '' } : {})} data-select-sound="move" onClick={pick}>
      <span className="radio" aria-hidden="true" />
      <span className="filter-name">{name}</span>
      {detail && <span className="filter-detail">{detail}</span>}
    </button>
  )
  return (
    <div
      className={`filter-panel ${side}${open ? ' open' : ''}`}
      ref={root}
      {...(open ? { 'data-focus-trap': '', 'data-side-bar': '', 'data-own-directions': '' } : { 'aria-hidden': true })}
      role="dialog"
      aria-label={heading}
    >
      <h2 className="filter-heading">{heading}</h2>
      {children(option)}
      {footer}
    </div>
  )
}

/**
 * The video board's picture (drawn by BoxStage, a rounded case in front of the box's lower left):
 * the game's screenshot (a Steam game, without one: its hero or wide art), then ES-DE's clip. It
 * keeps the last game's picture until the new one's details are in and its still has loaded, so it
 * never blanks or flickers while the cursor moves.
 */
function useBoardMedia(ready: boolean, still: string | undefined, video: string | undefined, snap: boolean, stills?: string[]): BoardMedia | null {
  const [shown, setShown] = useState<BoardMedia | null>(null)
  const many = stills && stills.length > 1 ? stills.join('\n') : ''
  useEffect(() => {
    if (!ready) return
    let live = true
    const swap = (): void => {
      if (live)
        setShown((was) =>
          was?.still === still && was?.video === video && (was?.stills?.join('\n') ?? '') === many ? was : { still, video, snap, ...(many ? { stills: many.split('\n') } : {}) }
        )
    }
    if (!still) return swap()
    const img = new Image()
    img.src = still
    img.decode().then(swap, swap)
    return () => {
      live = false
    }
  }, [ready, still, video, snap, many])
  return shown
}

/**
 * A game's entry: its facts (ES-DE's, as the Shelf's, no console: its logo is above), its case (the
 * real box scan where ES-DE has one, its true shape, else the card's cover), and its video board
 * (Settings → Theme → Game art; none for a game without a clip). A launches it.
 */
export function useGameSelected(item: RecentItem | null, tab?: string): ListSelected {
  const [d, ready] = useDetailsState(item)
  const art = useListArt(tab)
  const media = useBoardMedia(ready, d.screenshot ?? item?.hero ?? item?.wide, d.video, !!d.screenshot)
  // Game art: Screenshot (Henry 2026-12-12): the TV or handheld alone, no case, its screen stepping through all the
  // game's pictures in play; none, the console's commercial plays there instead.
  const shots = d.screenshots?.length ? d.screenshots : d.screenshot ? [d.screenshot] : []
  const shotMedia = useBoardMedia(ready && art === 'screenshot', shots[0], shots.length ? undefined : d.video, shots.length > 0, shots)
  const inside: Inside | undefined = item && (art === 'physical' || art === 'media') ? { layout: art === 'physical' ? 'beside' : 'alone', picture: d.medium, cameOn: d.cameOn, ready } : undefined
  const play = item ? shelfPlayOf(item) : []
  const projected: ListSelected['projected'] = {
    picture: !item ? null : ready ? (d.screenshot ?? d.titlescreen ?? backdropOf(item, d)?.url ?? item.box ?? item.cover ?? null) : undefined,
    video: ready && !d.videoIsDefault ? d.video : undefined,
    facts: item ? shelfFactsOf(item, undefined, { ...d, players: undefined }).filter((f) => !play.includes(f)) : [],
    readout: {
      dial: ready && d.rating ? { value: `${Math.round(d.rating * 100)}%`, label: 'rating', share: d.rating } : undefined,
      facts: !item ? [] : [...(d.players ? [['Players', d.players.replace(/\s*-\s*/, '–')] as [string, string]] : []), ...(item.lastPlayed ? [['Last played', formatDate(item.lastPlayed)] as [string, string]] : []), ...(item.playtime ? [['Played for', formatPlaytime(item.playtime)] as [string, string]] : [])]
    }
  }
  const boxed = art === 'both' || art === 'poster' || !!inside
  return {
    projected,
    wide: !item ? null : ready ? (backdropOf(item, d)?.url ?? null) : undefined,
    facts: item ? shelfFactsOf(item, undefined, d) : [],
    inside,
    cover: boxed ? (item?.box ?? item?.cover) : undefined,
    blankCase: !!item && boxed,
    caseKind: item?.cabinet ?? item?.platform ?? '',
    // A game without a clip: its screenshot on the TV (Game art: Box art and video), rather than a dark screen.
    // Video (Henry 2026-12-17): the clip on the TV or handheld alone, as Screenshot, not floating on its own board;
    // a game without one shows its picture there rather than a dark screen.
    media: art === 'poster' || inside ? null : art === 'screenshot' ? shotMedia : media?.video || art === 'both' || art === 'video' ? media : null,
    soloBoard: false,
    tvScene: art === 'both' || art === 'video',
    year: item?.year ?? d.year,
    marquee: d.logo,
    noConsole: art === 'screenshot' || art === 'video',
    attrs: item ? { 'data-item-id': item.id } : {},
    open: () => item && openGame(item)
  }
}

/** 52m, 1h 52m. */
function runtime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours}h${minutes % 60 ? ` ${minutes % 60}m` : ''}` : `${minutes}m`
}

// A film's full details (length, genres, age rating), asked for once the cursor rests on it, kept.
const mediaDetails = new Map<string, Promise<MediaItem | null>>()
function useMediaDetails(item: MediaItem | null): MediaItem | null {
  const [found, setFound] = useState<{ key: string; item: MediaItem } | null>(null)
  const key = item ? `${item.source}:${item.id}` : ''
  useEffect(() => {
    if (!item) return
    let live = true
    const timer = setTimeout(() => {
      let asked = mediaDetails.get(key)
      if (!asked) {
        asked = window.steamtv.media.details(item.source, item.id).catch(() => null)
        mediaDetails.set(key, asked)
      }
      void asked.then((d) => live && d && setFound({ key, item: d }))
    }, 150)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [key])
  return found && found.key === key ? found.item : null
}

/**
 * A film's, show's or episode's entry (the Video tab): its facts (an episode's season and number
 * first; the year, length, genres and age rating, from its full details once the cursor rests; how
 * far you've watched), its poster on a DVD case. No clips, so no video board, but a film with no
 * poster shows its still on the board instead (as its card does); Game art → Screenshot: the
 * still alone. A plays it, or opens a show's seasons, as its card does.
 */
export function useMediaSelected(seen: MediaItem | null, tab?: string): ListSelected {
  const art = useListArt(tab)
  const details = useMediaDetails(seen)
  if (!seen) return { facts: [], caseKind: 'media', media: null, soloBoard: false, attrs: {}, open: () => undefined }
  const item: MediaItem = { ...seen, runtimeMinutes: seen.runtimeMinutes ?? details?.runtimeMinutes, genres: seen.genres?.length ? seen.genres : details?.genres, officialRating: seen.officialRating ?? details?.officialRating }
  const year = item.released?.slice(0, 4)
  const facts = [
    item.kind === 'episode' ? item.subtitle : undefined,
    item.kind !== 'episode' ? (year ?? item.subtitle) : undefined,
    item.runtimeMinutes ? runtime(item.runtimeMinutes) : undefined,
    ...(item.genres ?? []).slice(0, 2),
    item.officialRating,
    item.kind === 'series'
      ? item.unwatched
        ? `${item.unwatched} unwatched`
        : 'Watched'
      : item.watched
        ? 'Watched'
        : item.progress > 0
          ? item.remainingMinutes
            ? `${runtime(item.remainingMinutes)} left`
            : `${Math.round(item.progress * 100)}% watched`
          : 'Unwatched'
  ].filter((f): f is string => !!f)
  // The still on the board when asked for (Screenshot). No poster: a blank tape in a stock sleeve (Henry 2026-12-12; was
  // the still standing in), where this build has the sleeves; else the still as before.
  const stillOnBoard = item.wide && (art === 'screenshot' || (!item.cover && !hasBlankSleeves()))
  return {
    wide: item.backdrop ?? details?.backdrop ?? item.wide ?? item.cover ?? null,
    facts,
    cover: stillOnBoard ? undefined : item.cover,
    blankCase: !stillOnBoard,
    caseKind: 'media',
    media: stillOnBoard ? { still: item.wide, snap: false } : null,
    soloBoard: !!stillOnBoard,
    attrs: { 'data-item-id': item.id, 'data-media-source': item.source },
    open: () => openMedia(item)
  }
}
