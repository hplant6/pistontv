import { useEffect, useState } from 'react'
import { INK_DEFAULT, INK_LAYOUT, type InkOptions, inkOptions, IRON_DEFAULT, IRON_LAYOUT, type IronOptions, ironOptions, SIGNAL_DEFAULT, SIGNAL_LAYOUT, type SignalOptions, signalOptions, SLATE_DEFAULT, slateOptions, STRIPES_DEFAULT, STRIPES_LAYOUT, type StripesOptions, stripesOptions, THEME_BACKDROPS, TOY_DEFAULT, TOY_LAYOUT, type ToyOptions, toyOptions, type ThemeHome, type ThemeId, type ThemeOptions } from '../../shared/theme'

// The app's look (Settings → Theme; the model is shared/theme.ts). The CSS side is tokens.css: :root is
// pistonTV, and Slate is :root[data-theme='slate'] plus one attribute on <html> per option
// (data-surface='glass', data-focus='ring'…), each with its own block there. pistonTV sets none of
// them, so switching back to it is exact. This file is the rest: the choice and Slate's options,
// applied to <html>, and what WebGL draws (LivingPanels), which can't read CSS.

export const THEMES: { id: ThemeId; name: string; detail: string }[] = [
  { id: 'pistontv', name: 'pistonTV', detail: 'Warm charcoal and amber, lamp-lit' },
  { id: 'slate', name: 'Slate', detail: 'Clean and modern: glass, tonal or flat, your colours and type' },
  { id: 'ink', name: 'Ink', detail: 'Super minimal: black, with huge names in each system’s color' },
  { id: 'signal', name: 'Signal', detail: 'A red terminal, with your games’ art drawn in red dots' },
  { id: 'irondude', name: 'Iron Dude', detail: 'A helmet’s display, with your consoles as holograms' },
  { id: 'toybox', name: 'Toybox', detail: 'A bright cartoon, with a color for each tab and your consoles drawn in ink' },
  { id: 'stripes', name: 'Stripes', detail: 'Ink in bright flat colors, one for each game, with chunky names' }
]

type Ramp = [number, [number, number, number]][]

/** What LivingPanels draws, by theme: kept in step with tokens.css (--card-fill, --column-fill, --frost-stroke, --color-panel). */
export type PanelLook = {
  stops: Ramp
  columnStops: Ramp
  shine: [number, number, number]
  panelFill: [number, number, number, number]
  /** No 3D panels: LivingPanels draws nothing, and the panels keep their CSS fills (Slate's glass, tonal and flat alike). */
  flat?: boolean
}

export const PANEL_LOOKS: Record<ThemeId, PanelLook> = {
  pistontv: {
    stops: [
      [0, [0x2b, 0x22, 0x19]],
      [0.12, [0x23, 0x1d, 0x17]],
      [0.27, [0x1a, 0x17, 0x15]],
      [0.43, [0x11, 0x10, 0x0f]],
      [0.6, [0x0c, 0x0b, 0x0b]],
      [0.78, [0x0a, 0x09, 0x09]],
      [1, [0x08, 0x08, 0x08]]
    ],
    columnStops: [
      [0, [0x34, 0x2c, 0x23]],
      [0.25, [0x1c, 0x1a, 0x19]],
      [0.5, [0x10, 0x0f, 0x0f]],
      [1, [0x10, 0x0f, 0x0f]]
    ],
    shine: [209, 196, 185],
    panelFill: [190, 147, 111, 0.08]
  },
  slate: {
    stops: [[0, [0x16, 0x16, 0x16]], [1, [0x16, 0x16, 0x16]]],
    columnStops: [[0, [0x14, 0x14, 0x14]], [1, [0x14, 0x14, 0x14]]],
    shine: [0, 0, 0],
    panelFill: [255, 255, 255, 0.05],
    flat: true
  },
  ink: { stops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], columnStops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], shine: [0, 0, 0], panelFill: [0, 0, 0, 0], flat: true },
  signal: { stops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], columnStops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], shine: [0, 0, 0], panelFill: [0, 0, 0, 0], flat: true },
  irondude: { stops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], columnStops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], shine: [0, 0, 0], panelFill: [0, 0, 0, 0], flat: true },
  toybox: { stops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], columnStops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], shine: [0, 0, 0], panelFill: [0, 0, 0, 0], flat: true },
  stripes: { stops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], columnStops: [[0, [0, 0, 0]], [1, [0, 0, 0]]], shine: [0, 0, 0], panelFill: [0, 0, 0, 0], flat: true }
}

/** Fired on window when the theme or Slate's options change; detail is the ThemeId. */
export const THEME_CHANGED_EVENT = 'steamtv:theme'

// Remembered here too, so the first frame is already in the right look (the config answers a moment later).
const STORE = 'vaportv.theme'

/** The picture behind Home's games, on the Shelf or behind its lists: the game's art (a hero banner or fanart), a screenshot, its title screen, its gameplay video, or its box art. */
export type ShelfPicture = 'art' | 'screenshot' | 'title' | 'video' | 'cover'
const SHELF_PICTURES: ShelfPicture[] = ['art', 'screenshot', 'title', 'video', 'cover']

/** pistonShelf: the Shelf on pistonTV's theme (Slate keeps it as its Top of Home option). shelfPicture: what fills it, and what's behind Home's List and Cover grid, either theme. */
/** How the game tabs are laid out: stacked sections with the left bar, or one list (list view). */
export type TabLayout = 'sections' | 'list' | 'grid'
const LAYOUTS: TabLayout[] = ['sections', 'list', 'grid']
/** The tabs whose art isn't poster-shaped (albums, app tiles, consoles): Cover grid is List there. */
const NO_GRID = new Set(['music', 'apps', 'more'])
/** Whether a tab offers Cover grid (Henry 2026-12-13: poster art only, three columns of it). */
export const hasGrid = (tab: string): boolean => !NO_GRID.has(tab)
/** List or Cover grid: the list view either way. */
export const isList = (layout: TabLayout): boolean => layout !== 'sections'

/** What list view shows on its right (Settings → Theme → Game art): the box and the video board, one of them, the board with a still screenshot, the box with the disc or floppy that came in it, or that alone. */
export type ListArt = 'both' | 'video' | 'poster' | 'physical' | 'media' | 'screenshot'
const LIST_ARTS: ListArt[] = ['both', 'video', 'poster', 'physical', 'media', 'screenshot']

/** tabViews: a tab's own layout, where it's been set apart from the default (tabLayout), by its screen id. */
type State = { id: ThemeId; slate: ThemeOptions; ink: InkOptions; /** Ink's own layouts, whatever the other themes use. */ inkLayout?: TabLayout; inkViews?: Record<string, TabLayout>; signal: SignalOptions; signalLayout?: TabLayout; signalViews?: Record<string, TabLayout>; iron: IronOptions; ironLayout?: TabLayout; ironViews?: Record<string, TabLayout>; toy: ToyOptions; toyLayout?: TabLayout; toyViews?: Record<string, TabLayout>; stripes: StripesOptions; stripesLayout?: TabLayout; stripesViews?: Record<string, TabLayout>; pistonShelf?: boolean; shelfPicture?: ShelfPicture; tabLayout?: TabLayout; tabViews?: Record<string, TabLayout>; listArt?: ListArt; tabArts?: Record<string, ListArt>; coverStickers?: boolean; tabStickers?: Record<string, boolean> }

function remembered(): State {
  try {
    return stateFrom(JSON.parse(localStorage.getItem(STORE) ?? 'null') as Partial<State> | null)
  } catch {
    return { id: 'pistontv', slate: slateOptions(undefined), ink: INK_DEFAULT, inkLayout: INK_LAYOUT, signal: SIGNAL_DEFAULT, signalLayout: SIGNAL_LAYOUT, iron: IRON_DEFAULT, ironLayout: IRON_LAYOUT, toy: TOY_DEFAULT, toyLayout: TOY_LAYOUT, stripes: STRIPES_DEFAULT, stripesLayout: STRIPES_LAYOUT }
  }
}

/** What's saved, with anything no longer offered left out. */
function stateFrom(saved: Partial<State> | null): State {
  const picture = SHELF_PICTURES.find((p) => p === saved?.shelfPicture) ?? 'art'
  return { id: THEMES.find((t) => t.id === saved?.id)?.id ?? 'pistontv', slate: slateOptions(saved?.slate), ink: inkOptions(saved?.ink), inkLayout: LAYOUTS.find((l) => l === saved?.inkLayout) ?? INK_LAYOUT, inkViews: tabViewsFrom(saved?.inkViews), signal: signalOptions(saved?.signal), signalLayout: LAYOUTS.find((l) => l === saved?.signalLayout) ?? SIGNAL_LAYOUT, signalViews: tabViewsFrom(saved?.signalViews), iron: ironOptions(saved?.iron), ironLayout: LAYOUTS.find((l) => l === saved?.ironLayout) ?? IRON_LAYOUT, ironViews: tabViewsFrom(saved?.ironViews), toy: toyOptions(saved?.toy), toyLayout: LAYOUTS.find((l) => l === saved?.toyLayout) ?? TOY_LAYOUT, toyViews: tabViewsFrom(saved?.toyViews), stripes: stripesOptions(saved?.stripes), stripesLayout: LAYOUTS.find((l) => l === saved?.stripesLayout) ?? STRIPES_LAYOUT, stripesViews: tabViewsFrom(saved?.stripesViews), pistonShelf: saved?.pistonShelf === true, shelfPicture: picture, tabLayout: LAYOUTS.find((l) => l === saved?.tabLayout) ?? 'sections', tabViews: tabViewsFrom(saved?.tabViews), listArt: LIST_ARTS.find((a) => a === saved?.listArt) ?? 'both', tabArts: tabArtsFrom(saved?.tabArts), coverStickers: saved?.coverStickers !== false, tabStickers: tabStickersFrom(saved?.tabStickers) }
}

function tabViewsFrom(saved: unknown): Record<string, TabLayout> {
  if (!saved || typeof saved !== 'object') return {}
  return Object.fromEntries(Object.entries(saved).filter(([, v]) => LAYOUTS.includes(v as TabLayout))) as Record<string, TabLayout>
}

function tabArtsFrom(saved: unknown): Record<string, ListArt> {
  if (!saved || typeof saved !== 'object') return {}
  return Object.fromEntries(Object.entries(saved).filter(([, v]) => LIST_ARTS.includes(v as ListArt))) as Record<string, ListArt>
}

function tabStickersFrom(saved: unknown): Record<string, boolean> {
  if (!saved || typeof saved !== 'object') return {}
  return Object.fromEntries(Object.entries(saved).filter(([, v]) => typeof v === 'boolean')) as Record<string, boolean>
}

let state: State = remembered()
/** Whether the config's copy is in, so changes here go to it. */
let synced = false

export const currentTheme = (): ThemeId => state.id
export const currentSlate = (): ThemeOptions => state.slate

/** Slate's options as attributes on <html> (tokens.css styles each). */
function attributes(o: ThemeOptions): Record<string, string> {
  return {
    base: o.base,
    accent: o.accent,
    surface: o.surface,
    blur: o.blur,
    corners: o.corners,
    font: o.font,
    capitals: o.capitals ? 'on' : 'off',
    focus: o.focus,
    grow: o.grow,
    tilt: o.tilt ? 'on' : 'off',
    titles: o.titles,
    ghosts: o.ghostTitles ? 'on' : 'off',
    nav: o.nav,
    density: o.density,
    home: o.home
  }
}
/** Ink's (ink.css), with Slate's own for what they share: no tilt, no faint copies, a small grow. */
const inkAttributes = (o: InkOptions): Record<string, string> => ({
  capitals: o.capitals ? 'on' : 'off',
  surface: 'flat',
  corners: 'sharp',
  focus: 'ring',
  titles: 'focused',
  nav: 'capsule',
  tilt: 'off',
  ghosts: 'off',
  grow: 'small',
  inkGrey: o.greyCovers ? 'on' : 'off',
  inkPace: o.pace,
  inkTabs: o.hideTabs ? 'hide' : 'show'
})
/** Signal is Ink with a look of its own over it (signal.css), so it's 'ink' to the styles, and this besides. */
const signalAttributes = (o: SignalOptions): Record<string, string> => ({ ...inkAttributes(signalInk(o)), skin: 'signal', signalArt: o.art })
/** Signal's options as Ink's, for all they share. */
const signalInk = (o: SignalOptions): InkOptions => ({ color: 'white', scene: true, capitals: false, pace: o.pace, greyCovers: false, hideTabs: true })
/** Iron Dude the same (iron.css). */
const ironInk = (o: IronOptions): InkOptions => ({ color: 'white', scene: true, capitals: false, pace: o.pace, greyCovers: false, hideTabs: true })
const ironAttributes = (o: IronOptions): Record<string, string> => ({ ...inkAttributes(ironInk(o)), skin: 'iron' })
/** And Toybox (toy.css). */
const toyInk = (o: ToyOptions): InkOptions => ({ color: 'white', scene: true, capitals: false, pace: o.pace, greyCovers: false, hideTabs: true })
const toyAttributes = (o: ToyOptions): Record<string, string> => ({ ...inkAttributes(toyInk(o)), corners: 'round', skin: 'toy' })
/** And Stripes (stripes.css). */
const stripesInk = (o: StripesOptions): InkOptions => ({ color: 'system', scene: true, capitals: false, pace: o.pace, greyCovers: false, hideTabs: o.hideTabs })
const stripesAttributes = (o: StripesOptions): Record<string, string> => ({ ...inkAttributes(stripesInk(o)), titles: 'always', skin: 'stripes' })
/** The themes built on Ink: to the styles they're 'ink', with a skin over it. */
const onInk = (id: ThemeId): boolean => id === 'signal' || id === 'irondude' || id === 'toybox' || id === 'stripes'
const attributesOf = (s: State): Record<string, string> => (s.id === 'signal' ? signalAttributes(s.signal) : s.id === 'irondude' ? ironAttributes(s.iron) : s.id === 'toybox' ? toyAttributes(s.toy) : s.id === 'stripes' ? stripesAttributes(s.stripes) : s.id === 'ink' ? inkAttributes(s.ink) : attributes(s.slate))
const ATTRIBUTES = [...Object.keys(attributes(slateOptions(undefined))), 'inkGrey', 'inkPace', 'inkTabs', 'skin', 'signalArt']

/** All but the theme and Slate's options: how the tabs are laid out, their art and stickers. */
function viewsOf({ id: _id, slate: _slate, ink: _ink, signal: _signal, iron: _iron, toy: _toy, stripes: _stripes, ...views }: State): Record<string, unknown> {
  return JSON.parse(JSON.stringify(views)) as Record<string, unknown>
}

function apply(next: State): void {
  if (synced && JSON.stringify(viewsOf(next)) !== JSON.stringify(viewsOf(state))) void window.steamtv.theme.setViews(viewsOf(next))
  const changed = next.id !== state.id || JSON.stringify(next.ink) !== JSON.stringify(state.ink) || next.inkLayout !== state.inkLayout || JSON.stringify([next.signal, next.signalLayout, next.signalViews ?? {}, next.iron, next.ironLayout, next.ironViews ?? {}, next.toy, next.toyLayout, next.toyViews ?? {}, next.stripes, next.stripesLayout, next.stripesViews ?? {}]) !== JSON.stringify([state.signal, state.signalLayout, state.signalViews ?? {}, state.iron, state.ironLayout, state.ironViews ?? {}, state.toy, state.toyLayout, state.toyViews ?? {}, state.stripes, state.stripesLayout, state.stripesViews ?? {}]) || JSON.stringify(next.inkViews ?? {}) !== JSON.stringify(state.inkViews ?? {}) || JSON.stringify(next.slate) !== JSON.stringify(state.slate) || !!next.pistonShelf !== !!state.pistonShelf || next.shelfPicture !== state.shelfPicture || next.tabLayout !== state.tabLayout || JSON.stringify(next.tabViews ?? {}) !== JSON.stringify(state.tabViews ?? {}) || next.coverStickers !== state.coverStickers || JSON.stringify(next.tabStickers ?? {}) !== JSON.stringify(state.tabStickers ?? {}) || next.listArt !== state.listArt || JSON.stringify(next.tabArts ?? {}) !== JSON.stringify(state.tabArts ?? {})
  state = next
  localStorage.setItem(STORE, JSON.stringify(next))
  const html = document.documentElement
  if (next.id === 'pistontv') {
    delete html.dataset.theme
    for (const key of ATTRIBUTES) delete html.dataset[key]
  } else {
    html.dataset.theme = onInk(next.id) ? 'ink' : next.id
    for (const key of ATTRIBUTES) delete html.dataset[key]
    for (const [key, value] of Object.entries(attributesOf(next))) html.dataset[key] = value
  }
  if (changed) window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: next.id }))
}

export { THEME_BACKDROPS }

/** Settings → Theme: the theme. */
export async function chooseTheme(id: ThemeId): Promise<void> {
  const was = state.id
  apply({ ...state, id })
  await window.steamtv.theme.set(id)
  if (was === id) return
  const { style } = await window.steamtv.getBackdrop()
  if (style !== THEME_BACKDROPS[was]) return
  await window.steamtv.setBackdrop(THEME_BACKDROPS[id])
  // SeaBackground's BACKDROP_CHANGED_EVENT (not imported, to keep three.js out of this early module).
  window.dispatchEvent(new Event('steamtv:backdrop-changed'))
}

/** Settings → Theme: Slate's options, shown at once and saved. */
export function setSlate(options: ThemeOptions): void {
  apply({ ...state, slate: options })
  void window.steamtv.theme.setSlate(options)
}

export const currentInk = (): InkOptions => state.ink

/** Settings → Theme: Ink's options, shown at once and saved. */
export function setInk(options: InkOptions): void {
  apply({ ...state, ink: options })
  void window.steamtv.theme.setInk(options)
}

/** Settings → Theme: Signal's options, shown at once and saved. */
export function setSignal(options: SignalOptions): void {
  apply({ ...state, signal: options })
  void window.steamtv.theme.setSignal(options)
}

/** Settings → Theme: Iron Dude's options, shown at once and saved. */
export function setIron(options: IronOptions): void {
  apply({ ...state, iron: options })
  void window.steamtv.theme.setIron(options)
}

/** Settings → Theme: Toybox's options, shown at once and saved. */
export function setToy(options: ToyOptions): void {
  apply({ ...state, toy: options })
  void window.steamtv.theme.setToy(options)
}

/** Settings → Theme: Stripes' options, shown at once and saved. */
export function setStripes(options: StripesOptions): void {
  apply({ ...state, stripes: options })
  void window.steamtv.theme.setStripes(options)
}

/** Ink's options, with Signal's, Iron Dude's, Toybox's or Stripes' own where that's the theme. */
export type InkLook = InkOptions & { signal?: SignalOptions; iron?: IronOptions; toy?: ToyOptions; stripes?: StripesOptions }

/** Ink's options while it, or a theme on top of it, is the theme in use, else null; re-rendering when either changes. */
export function useInk(): InkLook | null {
  const read = (): InkLook | null => (state.id === 'ink' ? state.ink : state.id === 'signal' ? { ...signalInk(state.signal), signal: state.signal } : state.id === 'irondude' ? { ...ironInk(state.iron), iron: state.iron } : state.id === 'toybox' ? { ...toyInk(state.toy), toy: state.toy } : state.id === 'stripes' ? { ...stripesInk(state.stripes), stripes: state.stripes } : null)
  const [ink, setInk] = useState(read)
  useEffect(() => {
    const on = (): void => setInk(read())
    on()
    window.addEventListener(THEME_CHANGED_EVENT, on)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on)
  }, [])
  return ink
}

apply(state)
/** Takes the config's copy, which is the one that counts: the assistant changes it there (main/lookChanges.ts). */
export async function reloadTheme(): Promise<void> {
  const saved = await window.steamtv.theme.get()
  synced = false
  apply(saved.views ? stateFrom({ ...(saved.views as Partial<State>), id: saved.id, slate: saved.slate, ink: saved.ink, signal: saved.signal, iron: saved.irondude, toy: saved.toybox, stripes: saved.stripes }) : { ...state, id: saved.id, slate: slateOptions(saved.slate), ink: inkOptions(saved.ink), signal: signalOptions(saved.signal), iron: ironOptions(saved.irondude), toy: toyOptions(saved.toybox), stripes: stripesOptions(saved.stripes) })
  synced = true
  // From when these were kept on the page alone.
  if (!saved.views) await window.steamtv.theme.setViews(viewsOf(state))
}
if (window.steamtv?.theme) void reloadTheme()

/** The theme in use, re-rendering when it changes. */
export function useTheme(): ThemeId {
  const [theme, setTheme] = useState(state.id)
  useEffect(() => {
    const on = (): void => setTheme(state.id)
    window.addEventListener(THEME_CHANGED_EVENT, on)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on)
  }, [])
  return theme
}

// Whether games' details have been scraped on this box, by ES-DE or pistonTV: the Shelf is offered, and shown, only then.
let esde = false
function askScraped(): void {
  if (esde || typeof window === 'undefined' || !window.steamtv?.esdeAvailable) return
  window.steamtv.esdeAvailable().then((found) => {
    if (!found || esde) return
    esde = true
    window.dispatchEvent(new Event(THEME_CHANGED_EVENT))
  }, () => undefined)
}
askScraped()
// ScreenScraper's first finds may bring it while pistonTV is open.
if (typeof window !== 'undefined') window.steamtv?.scraper?.onStatus((status) => status.found > 0 && askScraped())

/** Whether games' details have been scraped here (the Shelf's pictures), re-rendering once that's known. */
export function useEsde(): boolean {
  const [found, setFound] = useState(esde)
  useEffect(() => {
    const on = (): void => setFound(esde)
    window.addEventListener(THEME_CHANGED_EVENT, on)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on)
  }, [])
  return found
}

/** Slate's Top of Home as it shows: a saved Shelf without scraped pictures is the starting point's. */
export function shownHome(home: ThemeHome): ThemeHome {
  return home === 'shelf' && !esde ? (SLATE_DEFAULT.home === 'shelf' ? 'rows' : SLATE_DEFAULT.home) : home
}

/** Whether the Shelf is switched on for the theme in use (Settings → Theme → Shelf). */
export const shelfOn = (): boolean => (state.id === 'slate' ? state.slate.home === 'shelf' : !!state.pistonShelf)

/** List view's art (Settings → Theme → Game art); a tab set apart from its Filters panel (Henry 2026-12-14) keeps its own. */
export const listArt = (tab?: string): ListArt => (tab ? state.tabArts?.[tab] : undefined) ?? usualArt(tab)

/** A tab's art until it's given its own: the default, but on Home always the console's scene (Henry 2026-12-28: its games are from every system, so the TV and console change as you go). */
const usualArt = (tab?: string): ListArt => (tab === 'home' ? 'both' : (state.listArt ?? 'both'))

/** Flipping a tab's art from the tab: the default's own clears it, so it follows the default again. */
export function flipTabArt(tab: string, art: ListArt): void {
  const own = { ...state.tabArts }
  if (art === usualArt(tab)) delete own[tab]
  else own[tab] = art
  apply({ ...state, tabArts: own })
}

export function setListArt(art: ListArt): void {
  apply({ ...state, listArt: art })
}

/** List view's art (a tab's, or the default), re-rendering when it changes. */
export function useListArt(tab?: string): ListArt {
  const [art, setArt] = useState(() => listArt(tab))
  useEffect(() => {
    const on = (): void => setArt(listArt(tab))
    on()
    window.addEventListener(THEME_CHANGED_EVENT, on)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on)
  }, [tab])
  return art
}

/**
 * The tabs' layout (Henry 2026-12-13: each tab can be Sections or List on its own). Settings → Theme → Layout is
 * the default; a tab set apart (Settings → Tabs, or the View row in the tab's Customize window or List's panel)
 * keeps its own. Without a tab: the default.
 */
/** Where the themes with layouts of their own keep them: the default, and each tab's. */
const OWN: Partial<Record<ThemeId, { layout: 'inkLayout' | 'signalLayout' | 'ironLayout' | 'toyLayout' | 'stripesLayout'; views: 'inkViews' | 'signalViews' | 'ironViews' | 'toyViews' | 'stripesViews' }>> = {
  ink: { layout: 'inkLayout', views: 'inkViews' },
  signal: { layout: 'signalLayout', views: 'signalViews' },
  irondude: { layout: 'ironLayout', views: 'ironViews' },
  toybox: { layout: 'toyLayout', views: 'toyViews' },
  stripes: { layout: 'stripesLayout', views: 'stripesViews' }
}
const viewsNow = (): Record<string, TabLayout> | undefined => state[OWN[state.id]?.views ?? 'tabViews']
export const tabLayout = (tab?: string): TabLayout => {
  const layout = (tab ? viewsNow()?.[tab] : undefined) ?? state[OWN[state.id]?.layout ?? 'tabLayout'] ?? 'sections'
  // Cover grid on a tab without posters is its List.
  return layout === 'grid' && tab && !hasGrid(tab) ? 'list' : layout
}

/** The default layout, for every tab not set apart. */
export function setTabLayout(layout: TabLayout): void {
  apply({ ...state, [OWN[state.id]?.layout ?? 'tabLayout']: layout })
}

/** A tab's own layout, or null to follow the default again. */
export const tabView = (tab: string): TabLayout | null => viewsNow()?.[tab] ?? null

export function setTabView(tab: string, layout: TabLayout | null): void {
  const views = { ...viewsNow() }
  if (layout) views[tab] = layout
  else delete views[tab]
  apply({ ...state, [OWN[state.id]?.views ?? 'tabViews']: views })
}

/** Flipping a tab from the tab itself (its Customize window, List's Filters): the default's own layout clears its
 *  setting, so it follows the default again; the other sets it apart. */
export function flipTabView(tab: string, layout: TabLayout): void {
  setTabView(tab, layout === tabLayout() ? null : layout)
}

/** A tab's layout (or the default, without one), re-rendering when it changes. */
export function useTabLayout(tab?: string): TabLayout {
  const [layout, setLayout] = useState(() => tabLayout(tab))
  useEffect(() => {
    const on = (): void => setLayout(tabLayout(tab))
    on()
    window.addEventListener(THEME_CHANGED_EVENT, on)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on)
  }, [tab])
  return layout
}

/**
 * Henry's stickers on games' own covers in List (Henry 2026-12-13): on by default (Settings → Theme → Stickers on game boxes), each
 * tab on or off on its own from its Filters panel. Blank cases keep theirs either way.
 */
export const coverStickers = (tab?: string): boolean => (tab ? state.tabStickers?.[tab] : undefined) ?? state.coverStickers !== false

export function setCoverStickers(on: boolean): void {
  apply({ ...state, coverStickers: on })
}

/** Flipping a tab's stickers from the tab: the default's own setting clears it, so it follows the default again. */
export function flipTabStickers(tab: string, on: boolean): void {
  const own = { ...state.tabStickers }
  if (on === coverStickers()) delete own[tab]
  else own[tab] = on
  apply({ ...state, tabStickers: own })
}

/** Whether a tab's covers get stickers (or the default's, without one), re-rendering when it changes. */
export function useCoverStickers(tab?: string): boolean {
  const [on, setOn] = useState(() => coverStickers(tab))
  useEffect(() => {
    const changed = (): void => setOn(coverStickers(tab))
    changed()
    window.addEventListener(THEME_CHANGED_EVENT, changed)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, changed)
  }, [tab])
  return on
}

/** A tab's own layout (null: following the default), re-rendering when it changes. */
export function useTabView(tab: string): TabLayout | null {
  const [view, setView] = useState(() => tabView(tab))
  useEffect(() => {
    const on = (): void => setView(tabView(tab))
    on()
    window.addEventListener(THEME_CHANGED_EVENT, on)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on)
  }, [tab])
  return view
}

/** The picture behind Home's games. */
export const shelfPicture = (): ShelfPicture => state.shelfPicture ?? 'art'

export function setShelfPicture(picture: ShelfPicture): void {
  apply({ ...state, shelfPicture: picture })
}

/** The same, re-rendering when it changes. */
export function useShelfPicture(): ShelfPicture {
  const [picture, setPicture] = useState(shelfPicture)
  useEffect(() => {
    const on = (): void => setPicture(shelfPicture())
    window.addEventListener(THEME_CHANGED_EVENT, on)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on)
  }, [])
  return picture
}

/** Switches the Shelf on or off for the theme in use. */
export function setShelf(on: boolean): void {
  if (state.id === 'slate') apply({ ...state, slate: { ...state.slate, home: on ? 'shelf' : 'rows' } })
  else apply({ ...state, pistonShelf: on })
}

/** The top of Home (Rows, or the Shelf where it's on and ES-DE has scraped), re-rendering when it changes. */
export function useHomeTop(): ThemeHome {
  const read = (): ThemeHome => (state.id === 'slate' ? shownHome(state.slate.home) : state.pistonShelf && esde ? 'shelf' : 'rows')
  const [top, setTop] = useState(read)
  useEffect(() => {
    const on = (): void => setTop(read())
    window.addEventListener(THEME_CHANGED_EVENT, on)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on)
  }, [])
  return top
}
