// The motion of Ink's and Stripes' lists (InkRoll.tsx), as Apex's, Henry's theme for ES-DE (Henry 2027-01-01): the names
// roll past at one size behind the large one, which changes at once. The numbers are ES-DE's own (its CarouselComponent
// and IList, with fastScrolling on).

/** How long a roll takes to settle, in ms: calm is ES-DE's. */
export const ROLL_MS = { quick: 270, calm: 400 }
/** How long after you stop its box and picture come back. */
export const REST_MS = { quick: 280, calm: 450 }
/** Never further behind than this: a page or a letter away rolls only the last few. */
const FURTHEST = 4

export interface Roll {
  from: number
  to: number
  /** When it began, in ms. */
  since: number
}

/** Off to another place, from wherever it's got to. */
export const rollTo = (at: number, to: number, now: number): Roll => ({ from: Math.max(to - FURTHEST, Math.min(to + FURTHEST, at)), to, since: now })

/** Where it's got to: fast at first, slowing to a stop. */
export function rolledTo({ from, to, since }: Roll, now: number, ms: number): number {
  const left = 1 - Math.max(0, Math.min(1, (now - since) / ms))
  return to + (from - to) * left * left
}

/** A button held this long: how long until the next step. A pause, then steadily, then fast. */
export const rollRepeat = (held: number): number => (held < 500 ? 500 : held < 1600 ? 180 : 80)

/** Where a list has its names: the middles of those just above and below the large one, and from each to the next beyond. */
export interface RollRows {
  middle: number
  above: number
  below: number
  row: number
}
export const INK_ROLL: RollRows = { middle: 511, above: 327, below: 753, row: 62 }
/** Stripes': a band each, touching, behind the large one's (PLATE). */
export const BAND_ROLL: RollRows = { middle: 542, above: 347.5, below: 736.5, row: 99 }
export const PLATE = { top: 397, bottom: 687 }

/** A name's middle, `d` rows from where you are: even rows, and through the room behind the large name in one. */
export function rollPlace(d: number, { middle, above, below, row }: RollRows): number {
  const away = Math.abs(d)
  const gap = d < 0 ? middle - above : below - middle
  return middle + Math.sign(d) * (gap * Math.min(1, away) + row * Math.max(0, away - 1))
}

/** A band's: always a whole row from the next, so they touch; the two halves meet out of sight, behind the large one's. */
export const bandPlace = (d: number, { above, below, row }: RollRows): number => (d > 0 ? below + (d - 1) * row : above + (d + 1) * row)
