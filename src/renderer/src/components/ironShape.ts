// The Iron Dude theme's sums: arcs for its frame and dials, and its Cover grid, a wall of covers curved round you.

const point = (x: number, y: number, r: number, degrees: number): string => {
  const a = (degrees * Math.PI) / 180
  return `${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`
}

/** An SVG path along a circle, from one angle to another (degrees, clockwise from the right). */
export function arc(x: number, y: number, r: number, from: number, to: number): string {
  const end = Math.min(to, from + 359.99)
  return `M${point(x, y, r, from)}A${r} ${r} 0 ${end - from > 180 ? 1 : 0} 1 ${point(x, y, r, end)}`
}

/** Marks round a circle, `long` outwards from `r`. */
export function marks(x: number, y: number, r: number, from: number, to: number, step: number, long: number): string {
  let path = ''
  for (let a = from; a <= to + 0.001; a += step) path += `M${point(x, y, r, a)}L${point(x, y, r + long, a)}`
  return path
}

/** How far off the wall is, in stage px. */
export const RADIUS = 1500
const GAP = 20
/** Rows, and the most covers either side of the middle one. */
const ROW_HEIGHT = 220
const WIDEST = 310
/** The middle cover, large. */
const BIG = { width: 580, height: 420 }
/** The turn that brings a cover to the screen's edge, in degrees. */
const EDGE = 44

export interface Wall {
  /** From a cover to the one under it: as many as go across. */
  cols: number
  width: number
  height: number
  /** Degrees between covers, the middle one's extra room, and px between rows. */
  step: number
  part: number
  pitch: number
  /** How much larger the middle one is. */
  grown: number
}

/** The wall for covers of a shape (width / height). */
export function wallFor(shape: number): Wall {
  const width = Math.round(Math.min(WIDEST, ROW_HEIGHT * shape))
  const height = Math.round(width / shape)
  const step = (((width + GAP) / RADIUS) * 180) / Math.PI
  const grown = Math.min(BIG.width / width, BIG.height / height)
  // The large one is nearer half its own width plus a corner's room from the middle.
  const part = Math.max(0, ((((width * grown) / 2 + 90 + width / 2) / RADIUS) * 180) / Math.PI - step)
  const side = Math.max(1, Math.floor((EDGE - part) / step))
  return { cols: side * 2 + 1, width, height, step, part, pitch: height + 36, grown }
}

/** Toybox's: a flat table of covers like stickers, row over row, the middle one large among them. `step` and `part` are px. */
const TOY_ROW = 365
const TOY_BIG = { width: 600, height: 430 }
export function tableFor(shape: number): Wall {
  const height = Math.round(Math.min(285, 350 / shape))
  const width = Math.round(height * shape)
  const step = width + 65
  const grown = Math.min(TOY_BIG.width / width, TOY_BIG.height / height)
  // Enough to run off both edges.
  const side = Math.ceil((960 - width / 2) / step)
  return { cols: side * 2 + 1, width, height, step, part: Math.max(0, (width * grown + width) / 2 + 50 - step), pitch: TOY_ROW, grown }
}
/** How far a cover on the table is turned, in degrees: each its own way, the same each time. */
export const tiltOf = (along: number, down: number): number => ((((along * 7 + down * 11) % 5) + 5) % 5) - 2

/** Where on the wall a move goes: along it, up or down it, or somewhere else altogether (null). */
export function wallMove(from: number, to: number, cols: number, count: number): { along: number; down: number } | null {
  const loops = count >= cols * 3
  for (const by of loops ? [to - from, to - from + count, to - from - count] : [to - from]) {
    if (Math.abs(by) === 1) return { along: by, down: 0 }
    if (Math.abs(by) === cols) return { along: 0, down: Math.sign(by) }
  }
  return null
}

/** The item at a place on the wall, `offset` from the middle's; undefined past either end of a list too short to go round. */
export function wallItem(at: number, offset: number, cols: number, count: number): number | undefined {
  const i = at + offset
  if (count >= cols * 3) return ((i % count) + count) % count
  return i >= 0 && i < count ? i : undefined
}
