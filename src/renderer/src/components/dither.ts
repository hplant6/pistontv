// Pictures in dots (the Signal theme): each dot one of a few shades, in the regular grain of an 8 × 8 Bayer pattern.

const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21
]
/** The grain at a dot, 0 to 1: how bright it has to be for its next shade up. */
export const grainAt = (x: number, y: number): number => (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64

/** Black to a light red, by way of the theme's own (signal.css's --signal-back, --signal and --signal-lit). */
export const REDS = [
  [8, 1, 1],
  [104, 20, 17],
  [255, 58, 48],
  [255, 122, 98]
] as const

/** Steps in each of red, green and blue where a picture keeps its own colors. */
const STEPS = 5

/**
 * Turns a picture's pixels (RGBA) into dots, in place. `light`: how much of the picture shows at a dot, 0 to 1. Clear
 * parts stay clear. Dim pictures (a night sky, a cave) are lifted by `gain`.
 */
export function toDots(data: Uint8ClampedArray, width: number, { own, light, gain = 1 }: { own: boolean; light?: (x: number, y: number) => number; gain?: number }): void {
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) {
      data[i + 3] = 0
      continue
    }
    const n = i / 4
    const x = n % width
    const y = (n - x) / width
    const grain = grainAt(x, y)
    const shown = (light?.(x, y) ?? 1) * gain
    data[i + 3] = 255
    if (own) {
      for (let c = 0; c < 3; c++) data[i + c] = Math.max(REDS[0][c], (Math.min(STEPS, Math.floor((data[i + c] / 255) * shown * STEPS + grain)) / STEPS) * 255)
      continue
    }
    const value = ((data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255) ** 0.85 * shown
    const shade = REDS[Math.min(3, Math.floor(value * 3 + grain))]
    data[i] = shade[0]
    data[i + 1] = shade[1]
    data[i + 2] = shade[2]
  }
}

/** How much to lift a dim picture so its brightest parts reach the top shades: 1 for most. */
export function gainOf(data: Uint8ClampedArray): number {
  const counts = new Array<number>(256).fill(0)
  let all = 0
  for (let i = 0; i < data.length; i += 16) {
    if (data[i + 3] < 128) continue
    counts[Math.round(data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11)]++
    all++
  }
  let bright = 255
  for (let past = 0; bright > 0 && past < all * 0.04; bright--) past += counts[bright]
  return Math.max(1, Math.min(2.2, 215 / Math.max(1, bright)))
}
