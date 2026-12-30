// A picture in letters (the Signal theme's consoles): which letter, and which red, for how bright a spot is.

/** Lightest to heaviest. */
const RAMP = ' .,:;-=+*oxO#%@'

const mix = (from: number[], to: number[], t: number): number[] => from.map((v, i) => Math.round(v + (to[i] - v) * t))
const STOPS = [
  [8, 1, 1],
  [92, 18, 16],
  [255, 58, 48],
  [255, 125, 102]
]
/** The theme's reds, black to a light one, in 32 steps. */
export const REDS_FINE = Array.from({ length: 32 }, (_, i) => {
  const at = (i / 31) * 3
  const stop = Math.min(2, Math.floor(at))
  return `rgb(${mix(STOPS[stop], STOPS[stop + 1], at - stop).join()})`
})

/** `value`: 0 the model's darkest to 1 its lightest. `edge`: how much it differs from the spots beside it, so its lines are drawn. */
export function letterFor(value: number, edge: number): { letter: string; shade: number } {
  const weight = Math.max(0, Math.min(1, Math.max(0, value) ** 1.5 * 0.62 + edge * 1.6))
  return { letter: RAMP[Math.max(2, Math.round(weight * (RAMP.length - 1)))], shade: Math.round((0.38 + weight * 0.6) * 31) }
}

/** Part of a picture, in shares of its width and height. */
export interface Frame {
  x: number
  y: number
  w: number
  h: number
}

/** The part of a picture to show so that what's `covered` fills it, with room to spare, in the picture's own shape. */
export function closeUp(covered: Frame, spare: number): Frame {
  const size = Math.min(1, Math.max(covered.w, covered.h) * (1 + spare))
  const start = (middle: number): number => Math.max(0, Math.min(1 - size, middle - size / 2))
  return { x: start(covered.x + covered.w / 2), y: start(covered.y + covered.h / 2), w: size, h: size }
}
