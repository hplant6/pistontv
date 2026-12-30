import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { inMore, useTabArrangement } from '../availableTabs'
import { GearIcon, PowerIcon } from './icons'
import { ToyBar } from './ToyBar'
import { ClockCorner } from './ClockCorner'
import { PowerMenu } from './PowerMenu'
import { barCursorComing, focus, keepCursorInBar, rememberFocus, takeBarCursor } from '../input/focus'
import { MUSIC_BAR_EVENT } from '../input/songs'
import type { CustomTabId } from '../../../shared/types'
import { MORE_LABEL, tabLabel, type ListedTab } from '../../../shared/tabs'
import { NowPlayingRow, useNowPlayingOpen } from './NowPlayingRow'
import { THEME_CHANGED_EVENT, useInk } from '../theme'
import { useBarAlone } from '../barAlone'
import { useFlippingTabs } from '../tabFlip'
import { drawnAt, drawnPlaces, goToPlace, layStrip, middleAt, nearestPlace, onStripDraw, placeLeft, setStrip, stripNow, useStrip } from '../tabStrip'

/** What can be on screen: every tab, More, Settings, and two pages only a dev build has. */
export type Screen = ListedTab | CustomTabId | 'more' | 'settings' | 'blanks' | 'vizlab'

/** Opens a screen by name (detail: the Screen): the Apps tab's Music tile opens the Music tab. App listens. */
export const OPEN_SCREEN_EVENT = 'steamtv:open-screen'



/** Whether the last bar had its second row open, for the next screen's bar to start from. */
let rowWasOpen = false

/** Marks where the cursor was when the music button took it to the row: B (or the button again) goes back there. */
const MUSIC_RETURN = 'data-music-return'

export function NavBar({ active, onNavigate }: { active: Screen; onNavigate: (screen: Screen) => void }) {
  const [powerOpen, setPowerOpen] = useState(false)
  const ink = useInk()
  const flipping = useFlippingTabs()
  const alone = useBarAlone()
  // Tabs with nothing to show (no Steam, or no games for a console) are left out; the rest
  // sit in the bar or More, as arranged in Settings → Tabs. More's tab comes last, once
  // anything's in it, and is the one lit while you're on one of its tabs.
  const arrangement = useTabArrangement()
  const label = (id: Screen): { id: Screen; label: string } => ({ id, label: tabLabel(id) })
  const bar = ['home' as const, ...arrangement.bar].map(label)
  if (arrangement.more.length) bar.push({ id: 'more', label: MORE_LABEL })
  const lit: Screen = inMore(active) ? 'more' : active
  // A bar that scrolls (Settings → Tabs), once there are more than fit: the row's in tabStrip.ts.
  const strip = useStrip()
  const scrolling = arrangement.scroll && strip.layout !== null && strip.tabs.length === bar.length
  // The second row: the song playing, for a few seconds as each song starts, and while the
  // cursor's on it. Each screen has its own bar, so a new one
  // starts as the last was, then opens or closes (animating the line).
  const [rowFocused, setRowFocused] = useState(false)
  const { open: shown, reachable } = useNowPlayingOpen(rowFocused)
  // A row taken away while the cursor was on it never says it lost it.
  useEffect(() => {
    if (!reachable) setRowFocused(false)
  }, [reachable])
  // The music button (R3): the cursor onto Next (the button it used to be), the row down and lit;
  // pressed again, back where it was. Moving off the row (Up to the tabs, Down to the page) leaves
  // it too, and the row's buttons stop being somewhere the cursor can go.
  const navRef = useRef<HTMLElement>(null)
  const [selecting, setSelecting] = useState(false)
  const [returnMarked, setReturnMarked] = useState(false)
  useEffect(() => {
    if (rowFocused) return
    setSelecting(false)
    setReturnMarked(false)
    document.querySelectorAll(`[${MUSIC_RETURN}]`).forEach((el) => el.removeAttribute(MUSIC_RETURN))
  }, [rowFocused])
  useEffect(() => {
    const onMusicBar = (): void => {
      const nav = navRef.current
      // Each screen has its own bar: the one showing answers.
      if (!nav?.getClientRects().length) return
      if (nav.querySelector('.nav-now')?.contains(document.activeElement)) {
        const back = document.querySelector<HTMLElement>(`[${MUSIC_RETURN}]`)
        focus(back ?? nav.querySelector<HTMLElement>('.nav-tab-list .nav-tab.active') ?? nav.querySelector<HTMLElement>('.nav-tab')!)
        return
      }
      document.querySelectorAll(`[${MUSIC_RETURN}]`).forEach((el) => el.removeAttribute(MUSIC_RETURN))
      const was = document.activeElement
      const mark = was instanceof HTMLElement && was !== document.body && !nav.contains(was)
      if (mark) was.setAttribute(MUSIC_RETURN, '')
      setReturnMarked(mark)
      setSelecting(true)
    }
    window.addEventListener(MUSIC_BAR_EVENT, onMusicBar)
    return () => window.removeEventListener(MUSIC_BAR_EVENT, onMusicBar)
  }, [])
  // Once the row's buttons can take it: onto Next.
  useEffect(() => {
    if (!selecting) return
    const next = navRef.current?.querySelector<HTMLElement>('.nav-now-icon[aria-label="Next"]')
    if (next && !navRef.current?.querySelector('.nav-now')?.contains(document.activeElement)) focus(next)
  }, [selecting])
  const [open, setOpen] = useState(rowWasOpen)
  useEffect(() => {
    // Two frames, so the starting state is drawn before the change.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setOpen(shown))
    })
    return () => cancelAnimationFrame(frame)
  }, [shown])
  useEffect(() => {
    rowWasOpen = open
  }, [open])
  // The second row runs from Home's left edge to the last tab's right edge (More's), which move
  // as tabs come and go (the tabs are centred): measured in the bar's own units, so the stage's
  // scaling doesn't matter, and again whenever the tabs' widths change (fonts loading).
  const tabList = useRef<HTMLDivElement>(null)
  // Every tab's width, from a copy that's never seen: whether they all fit, and where each goes if not.
  const sizer = useRef<HTMLDivElement>(null)
  const ids = bar.map((t) => t.id).join()
  useLayoutEffect(() => {
    const row = sizer.current
    if (!arrangement.scroll || !row) {
      setStrip(ids.split(','), null)
      return
    }
    const size = (): void => {
      // (Not one that isn't on screen: it has no sizes.)
      const widths = [...row.children].map((el) => (el as HTMLElement).offsetWidth)
      if (!widths[0]) return
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0
      const view = parseFloat(getComputedStyle(row).getPropertyValue('--nav-strip'))
      const all = widths.reduce((sum, width) => sum + width + gap, -gap)
      setStrip(ids.split(','), all > view ? layStrip(widths, gap, view) : null)
    }
    size()
    const observer = new ResizeObserver(size)
    observer.observe(row)
    const onTheme = (): void => void requestAnimationFrame(size)
    window.addEventListener(THEME_CHANGED_EVENT, onTheme)
    return () => {
      observer.disconnect()
      window.removeEventListener(THEME_CHANGED_EVENT, onTheme)
    }
  }, [arrangement.scroll, ids])
  // The tab you're on in the middle; Home on Settings, which is beside it.
  const middle = active === 'settings' ? 'home' : lit
  const centre = useCallback(() => {
    const { tabs, at, passing } = stripNow()
    const index = tabs.indexOf(middle)
    if (!passing && index >= 0) goToPlace(nearestPlace(at, index, tabs.length))
  }, [middle])
  useLayoutEffect(() => {
    if (scrolling) centre()
  }, [scrolling, centre])
  // The row's drawn from its own clock, not React's.
  const track = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!scrolling) return
    const draw = (): void => {
      const { layout, at } = stripNow()
      const place = drawnAt()
      if (!layout || !track.current) return
      const x = layout.view / 2 - middleAt(layout, place)
      track.current.style.transform = `translateX(${place === at ? Math.round(x) : x.toFixed(2)}px)`
    }
    draw()
    return onStripDraw(draw)
  }, [scrolling])
  // Into the bar, the cursor goes to the tab in the middle.
  useLayoutEffect(() => {
    const el = scrolling ? tabList.current?.querySelector<HTMLElement>(`[data-place="${strip.at}"]`) : null
    if (el && el.getClientRects().length && !el.closest('.nav-tabs')?.contains(document.activeElement)) rememberFocus(el)
  })
  // Out of it, the row goes back to the tab you're on.
  const onLeave = (): void => {
    if (!scrolling) return
    const tabs = tabList.current?.parentElement
    requestAnimationFrame(() => {
      if (tabs?.isConnected && tabs.getClientRects().length && !tabs.contains(document.activeElement)) centre()
    })
  }
  const [rowSpan, setRowSpan] = useState<{ left: number; width: number } | null>(null)
  useLayoutEffect(() => {
    const list = tabList.current
    if (!list) return
    const measure = (): void => {
      const tabs = list.parentElement
      if (!tabs) return
      // Under the tabs; a theme's top bar with Settings and power in line (Slate's Capsule, Chips) has it
      // as wide as the whole bar, edge to edge.
      if (getComputedStyle(tabs).getPropertyValue('--music-span').trim() === 'bar') {
        const left = tabs.offsetLeft
        const width = tabs.offsetWidth
        setRowSpan((was) => (was && was.left === left && was.width === width ? was : { left, width }))
        return
      }
      // A scrolling row: under the part of it that isn't faded.
      if (scrolling) {
        const left = tabs.offsetLeft + list.offsetLeft + 120
        const width = list.offsetWidth - 240
        setRowSpan((was) => (was && was.left === left && was.width === width ? was : { left, width }))
        return
      }
      const first = list.firstElementChild as HTMLElement | null
      const last = list.lastElementChild as HTMLElement | null
      if (!first || !last) return
      // From the tabs' boxes on screen, back into the bar's units: a theme's top bar can make the tab
      // list their offset parent (Slate's Capsule blurs behind it), so offsetLeft can't be trusted.
      const box = tabs.getBoundingClientRect()
      const scale = box.width / tabs.offsetWidth || 1
      const left = Math.round(tabs.offsetLeft + (first.getBoundingClientRect().left - box.left) / scale)
      const right = Math.round(tabs.offsetLeft + (last.getBoundingClientRect().right - box.left) / scale)
      setRowSpan((was) => (was && was.left === left && was.width === right - left ? was : { left, width: right - left }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    // A theme's top bar moves and pads the tabs: measure again once it's drawn.
    const onTheme = (): void => void requestAnimationFrame(measure)
    window.addEventListener(THEME_CHANGED_EVENT, onTheme)
    return () => {
      observer.disconnect()
      window.removeEventListener(THEME_CHANGED_EVENT, onTheme)
    }
  }, [scrolling])
  // Picked from the bar, a screen keeps the cursor on its tab (before the screen's own default focus runs).
  // The bar's drawn grown (app.css) from its first frame then, until the cursor's there to keep it so.
  const [arriving, setArriving] = useState(barCursorComing)
  useEffect(takeBarCursor, [])
  useEffect(() => {
    if (!arriving) return
    const timer = setTimeout(() => setArriving(false), 100)
    return () => clearTimeout(timer)
  }, [arriving])
  const pick = (id: Screen): void => {
    keepCursorInBar()
    onNavigate(id)
  }

  // Beside the scrolling row's ends, as L1 and R1 go: the last tab, power, Settings, Home. With neither button there, straight round.
  const GEAR = '.nav [aria-label="Settings"]'
  const POWER = '#power-button'
  const place = (v: number): string => `.nav [data-place="${v}"]`
  const count = strip.tabs.length

  const tab = (id: Screen, content: React.ReactNode, label: string, icon = false) => (
    <button
      key={id}
      className={`nav-tab display${icon ? ' nav-icon-tab' : ''}${id === lit ? ' active' : ''}`}
      tabIndex={-1}
      aria-label={label}
      data-focusable=""
      data-select-sound="move"
      {...(scrolling && icon ? { 'data-nav-left': POWER, 'data-nav-right': place(nearestPlace(strip.at, 0, count)) } : {})}
      onClick={() => pick(id)}
    >
      {content}
    </button>
  )

  // The scrolling row's tabs near enough to show. Only the middle one can be come to from elsewhere (it's the one
  // the cursor's on, or would be), and the one you're on, which a new screen's cursor waits on before the row's slid to it; left and right go from each to the next.
  const litPlace = nearestPlace(strip.at, strip.tabs.indexOf(lit), count)
  const stripTab = (v: number) => {
    const index = ((v % count) + count) % count
    const { id, label } = bar[index]
    const mid = v === strip.at
    const on = v === litPlace && id === lit
    return (
      <button
        key={v}
        className={`nav-tab display${on ? ' active' : ''}${mid && strip.passing ? ' passing' : ''}`}
        style={{ left: placeLeft(strip.layout!, v) }}
        tabIndex={-1}
        aria-label={label}
        data-place={v}
        data-nav-left={index === 0 && !alone ? GEAR : place(v - 1)}
        data-nav-right={index === count - 1 && !alone ? POWER : place(v + 1)}
        {...(mid || on ? { 'data-focusable': '' } : {})}
        data-select-sound="move"
        onFocus={() => goToPlace(v)}
        onClick={() => pick(id)}
      >
        {label}
      </button>
    )
  }

  // Settings and power are pinned to either end of the bar; the tabs are centred between them.
  return (
    <>
      <ClockCorner side="left" />
      {/* Ink: the page's name alone, the bar in its place while the cursor's in it or you're flipping through tabs. */}
      {ink && <p className="ink-here">{active === 'settings' ? 'Settings' : active === 'more' ? MORE_LABEL : tabLabel(active)}</p>}
      {/* Up from the second row goes to the tab above it. */}
      <nav ref={navRef} className={`nav${open ? ' more-open' : ''}${rowFocused ? ' music-selecting' : ''}${arriving ? ' cursor-arriving' : ''}${ink && flipping ? ' flipping' : ''}`} data-focus-direct="">
        {ink?.toy && <ToyBar shape={ink.toy.bar} />}
        {/* The bar's shade (Henry's design): lighter than the cards, filled from the top of the screen down
            to the upper curve, a soft shadow under it and a 1px edge. Under it a second, fainter layer that
            peeks out below and slides down to hold the second row (the music). */}
        <svg className="nav-shade" width="1848" height="96" viewBox="0 0 1848 96" fill="none" aria-hidden="true">
          <path className="nav-shade-lower" fill="url(#nav-shade-paint)" />
          {/* The music row selected: the lamp's glow inside the lower layer, rising from its line (clipped to it). */}
          <path className="nav-line-lower nav-line-glow" fill="none" />
          {/* Its line 2px, half what it was (Henry 2026-12-07). */}
          <path className="nav-line-lower" stroke="url(#nav-edge-paint)" strokeWidth="2" />
          <path className="nav-shade-fill" fill="url(#nav-shade-paint)" />
          {/* Its bottom edge: a 4px line in the same gradient (Henry 2026-12-06). */}
          <path className="nav-shade-edge" stroke="url(#nav-edge-paint)" strokeWidth="4" />
          <defs>
            {/* The empty cards' frosted colours (tokens.css --frost-*): warm taupe fill, its paler edge.
                Gone by the ends (Henry's drawing), so it doesn't run past the corners' clock and weather. */}
            <linearGradient id="nav-shade-paint" x1="1846.43" y1="35.29" x2="-0.2" y2="35.29" gradientUnits="userSpaceOnUse">
              <stop style={{ stopColor: 'var(--nav-rule)' }} stopOpacity="0" />
              <stop offset="0.5" style={{ stopColor: 'var(--nav-rule)' }} />
              <stop offset="1" style={{ stopColor: 'var(--nav-rule)' }} stopOpacity="0" />
            </linearGradient>
            {/* The lower layer's glow while the cursor's in the music row: the accent, gone by the ends. */}
            <linearGradient id="nav-glow-paint" x1="1846.43" y1="35.29" x2="-0.2" y2="35.29" gradientUnits="userSpaceOnUse">
              {/* Only along the middle, none on the curved ends (Henry 2026-12-06). */}
              <stop offset="0.2" style={{ stopColor: 'var(--color-accent)' }} stopOpacity="0" />
              <stop offset="0.32" style={{ stopColor: 'var(--color-accent)' }} />
              <stop offset="0.68" style={{ stopColor: 'var(--color-accent)' }} />
              <stop offset="0.8" style={{ stopColor: 'var(--color-accent)' }} stopOpacity="0" />
            </linearGradient>
            {/* The inner glow's colour: the lamp's core along the middle only, none on the curved ends. */}
            <linearGradient id="nav-lamp-mid-paint" x1="1846.43" y1="35.29" x2="-0.2" y2="35.29" gradientUnits="userSpaceOnUse">
              <stop offset="0.2" style={{ stopColor: 'var(--nav-shine)' }} stopOpacity="0" />
              {/* The cream at 40% (Henry 2026-12-06: halved, then 20% less again). */}
              <stop offset="0.32" style={{ stopColor: 'var(--nav-shine)' }} stopOpacity="0.4" />
              <stop offset="0.68" style={{ stopColor: 'var(--nav-shine)' }} stopOpacity="0.4" />
              <stop offset="0.8" style={{ stopColor: 'var(--nav-shine)' }} stopOpacity="0" />
            </linearGradient>
            <clipPath id="nav-lower-clip">
              <path className="nav-shade-lower" />
            </clipPath>
            {/* The lower line lit (the music row selected): the lamp's hot core, gone by the ends. */}
            <linearGradient id="nav-lamp-paint" x1="1846.43" y1="35.29" x2="-0.2" y2="35.29" gradientUnits="userSpaceOnUse">
              <stop style={{ stopColor: 'var(--nav-shine)' }} stopOpacity="0" />
              <stop offset="0.5" style={{ stopColor: 'var(--nav-shine)' }} />
              <stop offset="1" style={{ stopColor: 'var(--nav-shine)' }} stopOpacity="0" />
            </linearGradient>
            <linearGradient id="nav-edge-paint" x1="1846.43" y1="35.29" x2="-0.2" y2="35.29" gradientUnits="userSpaceOnUse">
              <stop style={{ stopColor: 'var(--nav-rule-lit)' }} stopOpacity="0" />
              <stop offset="0.5" style={{ stopColor: 'var(--nav-rule-lit)' }} />
              <stop offset="1" style={{ stopColor: 'var(--nav-rule-lit)' }} stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
        <div className="nav-tabs" data-focus-memory="nav" onBlur={onLeave}>
          {!alone && tab('settings', <GearIcon />, 'Settings', true)}
          <div className={`nav-tab-list${scrolling ? ' nav-strip' : ''}`} ref={tabList}>
            {scrolling ? (
              <>
                {/* Holds the row's height: its tabs are placed. */}
                <span className="nav-tab display nav-strip-height" aria-hidden="true">
                  0
                </span>
                <div className="nav-strip-track" ref={track}>
                  {drawnPlaces(strip.at).map(stripTab)}
                </div>
              </>
            ) : (
              bar.map((t) => tab(t.id, t.label, t.label))
            )}
          </div>
          {arrangement.scroll && (
            <div className="nav-tab-list nav-tab-sizer" ref={sizer} aria-hidden="true">
              {bar.map((t) => (
                <span key={t.id} className="nav-tab display">
                  {t.label}
                </span>
              ))}
            </div>
          )}
          {!alone && <span className="nav-power">
            <button
              id="power-button"
              className={`nav-tab display nav-icon-tab${powerOpen ? ' open' : ''}`}
              tabIndex={-1}
              aria-label="Power"
              {...(scrolling ? { 'data-nav-left': place(nearestPlace(strip.at, count - 1, count)), 'data-nav-right': GEAR } : {})}
              aria-haspopup="menu"
              aria-expanded={powerOpen}
              data-focusable=""
              data-select-sound="move"
              onClick={() => setPowerOpen(true)}
            >
              <PowerIcon />
            </button>
            {powerOpen && <PowerMenu onClose={() => setPowerOpen(false)} />}
          </span>}
        </div>
        {/* After the bar's tabs, so a screen with nothing in it starts on Settings, not here.
            B from it goes up to the bar's tab you're on. */}
        <div
          className="nav-more-list"
          style={rowSpan ? { left: rowSpan.left, width: rowSpan.width } : undefined}
          data-focus-memory="nav-more"
          // B from the row: back where the music button was pressed, else the tab you're on.
          data-back-focus={returnMarked ? `[${MUSIC_RETURN}]` : '.nav-tab-list .nav-tab.active'}
          aria-hidden={!open}
        >
          {reachable && <NowPlayingRow selectable={selecting} onFocusChange={setRowFocused} />}
        </div>
      </nav>
      <ClockCorner side="right" />
    </>
  )
}
