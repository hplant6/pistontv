// The Ink list's motion (InkWheel.tsx), as sums: where the wheel is, and how a name looks so far from its middle.

export interface Wheel {
  /** Where along the list the middle is: a whole number at rest. */
  at: number
  /** Rows a second. */
  speed: number
}

/** How hard the wheel's pulled to where you are: higher is quicker. Settled in about 6 / this seconds. */
export const PULL = { quick: 21, calm: 13 }
/** Never further behind than this: a page or a letter away rolls only the last few. */
const FURTHEST = 2.5

/** A spring that never overshoots, its speed carried from one press into the next. Exact for any frame time. */
export function turn(wheel: Wheel, to: number, seconds: number, pull: number): Wheel {
  const off = Math.max(-FURTHEST, Math.min(FURTHEST, wheel.at - to))
  const push = wheel.speed + pull * off
  const left = Math.exp(-pull * seconds)
  const at = to + (off + push * seconds) * left
  const speed = (wheel.speed - pull * push * seconds) * left
  return Math.abs(at - to) < 0.002 && Math.abs(speed) < 0.05 ? { at: to, speed: 0 } : { at, speed }
}

/** The middle of the large name, of the names just above and below it, and between those further off. */
export const MIDDLE = 511
const ABOVE = 327
const BELOW = 753
export const ROW = 62
/** How fast a name goes through the middle, in px a row. */
const THROUGH = 215
/** Where a list has its names: the middles of the large one and those just above and below it, and from each to the next beyond. */
export interface Rows {
  middle: number
  above: number
  below: number
  row: number
  through: number
}
const ROWS: Rows = { middle: MIDDLE, above: ABOVE, below: BELOW, row: ROW, through: THROUGH }
/** Toybox's, a block round each name. */
export const TOY_ROWS: Rows = { middle: 540, above: 402, below: 678, row: 94, through: 170 }

/** Stripes': bands the whole width, touching, between a strip at the head and one at the foot. The one you're on has room for its facts. */
export const BAND = { small: 99, big: 290 }
export const BAND_ROWS: Rows = { middle: 542, above: 347.5, below: 736.5, row: 99, through: 210 }
/** How far over the middle of its band a large name is, for the facts under it. */
export const BAND_LIFT = 28

/** Where each band starts and ends: half way over any gap or overlap with the next, so they always touch. */
export function bandEdges(places: number[], talls: number[]): { top: number; bottom: number }[] {
  const between = (i: number): number => (places[i] + talls[i] / 2 + places[i + 1] - talls[i + 1] / 2) / 2
  return places.map((place, i) => ({ top: i ? between(i - 1) : place - talls[i] / 2, bottom: i < places.length - 1 ? between(i) : place + talls[i] / 2 }))
}

/** A name's middle, `d` rows from the wheel's: even rows, running quicker through the wider gap round the large name with no jolt between. */
export function placeAt(d: number, { middle, above, below, row, through }: Rows = ROWS): number {
  const away = Math.abs(d)
  const gap = d < 0 ? middle - above : below - middle
  const far = away >= 1 ? gap + (away - 1) * row : ((-2 * gap + through + row) * away + 3 * gap - 2 * through - row) * away * away + through * away
  return middle + Math.sign(d) * far
}

/** The names' middles once none runs into the next: the one nearest the wheel's middle keeps its place, and pushes the rest along. */
export function spread(from: { d: number; tall: number }[], apart: number, rows: Rows = ROWS): number[] {
  const at = from.map(({ d }) => placeAt(d, rows))
  const nearest = from.reduce((best, { d }, i) => (Math.abs(d) < Math.abs(from[best].d) ? i : best), 0)
  const room = (i: number, j: number): number => (from[i].tall + from[j].tall) / 2 + apart
  for (let i = nearest - 1; i >= 0; i--) at[i] = Math.min(at[i], at[i + 1] - room(i, i + 1))
  for (let i = nearest + 1; i < at.length; i++) at[i] = Math.max(at[i], at[i - 1] + room(i, i - 1))
  return at
}

/** How large, 1 in the middle to 0 a row away. Half way between two names both are over two thirds, so one's always large. */
export const growthAt = (d: number): number => (Math.abs(d) >= 1 ? 0 : (1 - d * d) ** 1.2)

export const between = (from: number, to: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** A piece of a name that moves as one: `x` along the name on one line; `bigX` and `line` once it's large and broken into lines. In sizes of the type. */
export interface Piece {
  text: string
  x: number
  bigX: number
  line: number
  /** A dash a line break stands for: gone once large. */
  dash: boolean
}

const DASH = /^[-–—:]$/

/** A name's pieces: `lines`, as inkFit breaks it, which leaves the lone dashes out. */
export function piecesOf(name: string, lines: string[], measure: (text: string) => number): Piece[] {
  const words = name.split(/\s+/).filter(Boolean)
  const pieces: Piece[] = []
  let line = 0
  /** Words of this line had so far, and what they were. */
  let had: string[] = []
  let open = false
  words.forEach((word, i) => {
    const x = i ? measure(`${words.slice(0, i).join(' ')} `) : 0
    if (DASH.test(word) && lines.join(' ') !== name) {
      pieces.push({ text: word, x, bigX: had.length ? measure(`${had.join(' ')} `) : 0, line, dash: true })
      open = false
      return
    }
    if (had.length && had.join(' ') === lines[line] && line < lines.length - 1) {
      line++
      had = []
      open = false
    }
    if (open) pieces[pieces.length - 1].text += ` ${word}`
    else pieces.push({ text: word, x, bigX: had.length ? measure(`${had.join(' ')} `) : 0, line, dash: false })
    had.push(word)
    open = true
  })
  return pieces
}
