import { useSyncExternalStore } from 'react'

// The top bar's scrolling row (Settings → Tabs → Top bar style): every tab in a loop, the one you're on
// in the middle. Places along it are counted on past the ends (the tab after the last is Home's next time
// round), so it can always slide the short way. Kept here, not in the bar: each screen draws a bar of its
// own, and the row carries on from where the last one had it.

/** How many tabs each side of the middle are drawn: more than fit, for the row to slide over. */
const EACH_SIDE = 16
/** A jump further than this slides only the last few. */
const FURTHEST = 6
/** How quickly the row catches up (a time constant: most of the way in twice this). */
const CATCH_UP_MS = 75

export interface StripLayout {
  starts: number[]
  widths: number[]
  /** Once round. */
  round: number
  /** How wide the row shows. */
  view: number
}

const wrap = (v: number, n: number): number => ((v % n) + n) % n

export function layStrip(widths: number[], gap: number, view: number): StripLayout {
  const starts: number[] = []
  let x = 0
  for (const width of widths) {
    starts.push(x)
    x += width + gap
  }
  return { starts, widths, round: x, view }
}

/** Where place `v` starts along the row. */
export const placeLeft = (l: StripLayout, v: number): number => Math.floor(v / l.widths.length) * l.round + l.starts[wrap(v, l.widths.length)]
const placeMiddle = (l: StripLayout, v: number): number => placeLeft(l, v) + l.widths[wrap(v, l.widths.length)] / 2

/** The row's middle with `v` there; part way between two for a part. */
export function middleAt(l: StripLayout, v: number): number {
  const from = Math.floor(v)
  const a = placeMiddle(l, from)
  return v === from ? a : a + (placeMiddle(l, from + 1) - a) * (v - from)
}

/** The nearest place to `at` with tab number `index` of `n`. */
export function nearestPlace(at: number, index: number, n: number): number {
  const on = wrap(index - at, n)
  return at + (on > n / 2 ? on - n : on)
}

/** The places drawn with `at` in the middle. */
export const drawnPlaces = (at: number): number[] => Array.from({ length: EACH_SIDE * 2 + 1 }, (_, i) => at - EACH_SIDE + i)

interface Strip {
  /** Every tab, in order, Home first. */
  tabs: string[]
  /** Null while it isn't scrolling: locked, or they all fit. */
  layout: StripLayout | null
  /** The place in the middle, or on its way there. */
  at: number
  /** L1 or R1 held: names going by, none opened yet. */
  passing: boolean
}

let strip: Strip = { tabs: [], layout: null, at: 0, passing: false }
/** Where it's drawn: `at`, once it's caught up. */
let drawn = 0
const listeners = new Set<() => void>()
const drawers = new Set<() => void>()
let frame = 0
let last = 0

function change(next: Partial<Strip>): void {
  if ((Object.keys(next) as (keyof Strip)[]).every((k) => next[k] === strip[k])) return
  strip = { ...strip, ...next }
  for (const listener of listeners) listener()
}

const draw = (): void => drawers.forEach((d) => d())

function slide(now: number): void {
  drawn += (strip.at - drawn) * (1 - Math.exp(-Math.min(50, now - last) / CATCH_UP_MS))
  last = now
  if (Math.abs(strip.at - drawn) < 0.004) drawn = strip.at
  draw()
  frame = drawn === strip.at ? 0 : requestAnimationFrame(slide)
}

/** Brings a place to the middle. */
export function goToPlace(at: number, passing = false): void {
  change({ at, passing })
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) drawn = at
  else if (Math.abs(at - drawn) > FURTHEST) drawn = at - Math.sign(at - drawn) * FURTHEST
  if (frame || drawn === at) return draw()
  last = performance.now()
  frame = requestAnimationFrame(slide)
}

/** The tabs or their sizes changed: the one in the middle stays there. */
export function setStrip(tabs: string[], layout: StripLayout | null): void {
  if (tabs.join() !== strip.tabs.join()) {
    const at = Math.max(0, tabs.indexOf(tabAt(strip.at) ?? 'home'))
    drawn = at
    change({ tabs, layout, at, passing: false })
  } else if (JSON.stringify(layout) !== JSON.stringify(strip.layout)) change({ layout })
  draw()
}

/** The tab at a place. */
export const tabAt = (v: number): string | undefined => strip.tabs[wrap(v, strip.tabs.length || 1)]
export const stripNow = (): Strip => strip
export const drawnAt = (): number => drawn

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useStrip = (): Strip => useSyncExternalStore(subscribe, stripNow)

/** Called each time the row moves; returns how to stop. */
export function onStripDraw(drawer: () => void): () => void {
  drawers.add(drawer)
  return () => void drawers.delete(drawer)
}
