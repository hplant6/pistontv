// The loader's engine (Henry 2026-12-29): the logo's piston, turned over, driven by a crank. Its ring goes round the
// circle at the bottom, its body pumps between two walls above, and its three ridges light up as it reaches the top.
// One set of sums for the app (PistonLoader.tsx) and the film player's own drawing (playerOsd.ts).
// The logo's units, the circle's middle at 0,0 and up negative.

/** One turn, in ms. */
const TURN_MS = 1100
/** From the circle's middle to the ring's. */
const CRANK = 8
/** From the ring's middle to where the rod holds the body. */
const ROD = 31

export const ENGINE = {
  /** What it all fits in, at every point of the turn: as much room over the walls as under the circle and the ring's lowest. */
  box: { x: -23, y: -72.75, width: 46, height: 93.25 },
  circle: { radius: 14, line: 4 },
  /** How strong each part is, in white over whatever's behind (Henry 2026-12-29). */
  strength: { piston: 0.7, frame: 0.3, unlit: 0.5 },
  /** The ring's line runs through the middle of its band. */
  ring: { radius: 9.03, line: 6.5 },
  rod: 8.6,
  walls: { x: 20, top: -68, bottom: -31, line: 3.5 },
  body: { width: 28.65, height: 14.5 },
  /** Each ridge's top, from the body's foot: the lowest first. */
  ridges: { tops: [-22, -29.5, -37], height: 5.3 }
} as const

export interface EnginePose {
  /** The ring's middle. */
  ring: { x: number; y: number }
  /** Where the rod shows from (under the ring's band) and where it ends (in the body). */
  rod: { x1: number; y1: number; x2: number; y2: number }
  /** The body's foot. */
  foot: number
  /** How lit each ridge is, 0–1: the lowest first. */
  lit: [number, number, number]
}

/** Quick to light, slow to fade, brightest at `peak` of the turn. */
function glow(turn: number, peak: number): number {
  const since = (((turn - peak) % 1) + 1) % 1
  return since < 0.5 ? 1 - since * 2 : since > 0.88 ? (since - 0.88) / 0.12 : 0
}

/** The engine at a moment. */
export function enginePose(ms: number): EnginePose {
  const turn = (ms / TURN_MS) % 1
  const a = turn * Math.PI * 2
  const x = CRANK * Math.sin(a)
  const y = -CRANK * Math.cos(a)
  const hold = y - Math.sqrt(ROD * ROD - x * x)
  return {
    ring: { x, y },
    rod: { x1: x * 0.66, y1: y + (hold - y) * 0.34, x2: 0, y2: hold },
    foot: hold + 8,
    lit: [glow(turn, 0), glow(turn, 0.08), glow(turn, 0.16)]
  }
}
