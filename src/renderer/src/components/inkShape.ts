// How the Ink theme's Cover grid is laid out: each system's covers in their own shape, as many across as keep two rows whole.

/** The room the covers have (ink.css): between the page's margins, under the title's facts. */
export const INK_WIDTH = 1740
export const INK_GAP = 20
export const INK_ROW_GAP = 24
export const INK_TOP = 392
/** The tallest a cover can be with two rows whole on the screen. */
const TALLEST = 326

/** Covers' shapes (width / height) as ScreenScraper has them, where a blank box's (cardboardBox.ts) isn't the cover's. */
const SHAPES: Record<string, number> = {
  steam: 2 / 3,
  media: 2 / 3,
  snes: 1.37,
  n64: 1.37,
  dreamcast: 1,
  fds: 1,
  gb: 1,
  gbc: 1,
  gba: 1,
  psx: 1.08,
  ps3: 0.86,
  ps4: 0.8,
  psp: 0.59,
  switch: 0.62,
  gamegear: 0.73
}

/** A cover's shape by its system; `box` is its blank box's, for a system not measured. */
export const coverShape = (platform: string | undefined, box: (platform: string) => number): number => (platform ? (SHAPES[platform] ?? box(platform)) : 0.71)

/** One shape for a whole list: the middle one, where its systems differ. */
export function listShape(shapes: number[]): number {
  return shapes.length ? [...shapes].sort((a, b) => a - b)[Math.floor(shapes.length / 2)] : 0.71
}

export interface InkCells {
  cols: number
  width: number
  height: number
}

/** The fewest covers across that still leave two whole rows. */
export function inkCells(shape: number): InkCells {
  for (let cols = 3; ; cols++) {
    const width = (INK_WIDTH - INK_GAP * (cols - 1)) / cols
    const height = Math.round(width / shape)
    if (height <= TALLEST || cols === 12) return { cols, width: Math.floor(width), height }
  }
}

/** How far a row of covers has slid: only as far as brings the cursor's whole into view. */
export function rowSlide(was: number, x: number, width: number): number {
  if (x < was) return x
  if (x + width > was + INK_WIDTH) return x + width - INK_WIDTH
  return was
}
