import { outOfSight } from '../sight'
import { useEffect, useRef } from 'react'
import type { DriftColor, DriftSpeed } from '../../../shared/types'
import { pacer } from './pace'

// Gradient Drift (Henry 2026-12-07; redrawn as our own 2026-12-31): two curved bands of light, each dark inside and rising
// to a bright edge, sliding over each other on near-black, with a soft glow between them. Where they cross, their light
// adds up. They move with a pretend pointer that goes round the edges of the screen, a lap at a time, at the Speed in
// Settings → Theme, some with it and some against it.
// Plain CSS: the browser draws the gradients; all this does is move the pointer (two CSS
// variables) each frame.

/** Seconds for the pretend pointer to go once round the screen, for each Speed. */
const LAP_SECONDS: Record<DriftSpeed, number> = { slow: 120, gentle: 60, lively: 30 }

/** The corners of its lap are rounded off by this share of the shorter half-side, so it doesn't jolt round them. */
const CORNER = 0.35

/**
 * The pointer's offset from the middle of a w×h screen, `along` (0..1) of the way round its edges:
 * a rounded rectangle, clockwise from the middle of the top, at an even speed.
 */
export function lapPoint(w: number, h: number, along: number): { x: number; y: number } {
  const a = w / 2
  const b = h / 2
  const r = Math.min(a, b) * CORNER
  const top = a - r // half of each straight along the top and bottom
  const side = b - r // half of each straight down the sides
  const arc = (Math.PI / 2) * r
  // The lap, piece by piece: a straight (from, direction) or a corner (its centre, starting angle).
  type Piece = { length: number; at: (d: number) => { x: number; y: number } }
  const straight = (x0: number, y0: number, dx: number, dy: number, length: number): Piece => ({ length, at: (d) => ({ x: x0 + dx * d, y: y0 + dy * d }) })
  const corner = (cx: number, cy: number, start: number): Piece => ({
    length: arc,
    // Clockwise on screen (y down): the angle goes up.
    at: (d) => ({ x: cx + r * Math.cos(start + d / r), y: cy + r * Math.sin(start + d / r) })
  })
  const pieces: Piece[] = [
    straight(0, -b, 1, 0, top),
    corner(top, -side, -Math.PI / 2),
    straight(a, -side, 0, 1, 2 * side),
    corner(top, side, 0),
    straight(top, b, -1, 0, 2 * top),
    corner(-top, side, Math.PI / 2),
    straight(-a, side, 0, -1, 2 * side),
    corner(-top, -side, Math.PI),
    straight(-top, -b, 1, 0, top)
  ]
  const total = pieces.reduce((sum, p) => sum + p.length, 0)
  let d = (((along % 1) + 1) % 1) * total
  for (const piece of pieces) {
    if (d <= piece.length) return piece.at(d)
    d -= piece.length
  }
  return { x: 0, y: -b }
}

/** A band: the dark it rises from, its body, and its bright edge, each as red, green and blue. */
type Band = [deep: string, body: string, edge: string]
const COLORS: Record<DriftColor, { low: Band; high: Band; glow: string; base: [string, string] }> = {
  dusk: { low: ['58 10 90', '224 58 138', '255 176 122'], high: ['12 18 96', '74 76 240', '180 140 255'], glow: '60 20 112', base: ['12 6 32', '6 4 18'] },
  ember: { low: ['90 10 42', '232 54 28', '255 194 90'], high: ['42 10 74', '160 28 120', '255 122 74'], glow: '92 16 34', base: ['20 6 14', '8 4 12'] },
  tide: { low: ['4 48 74', '12 156 192', '142 255 224'], high: ['22 10 90', '58 72 240', '122 184 255'], glow: '10 44 102', base: ['4 10 26', '3 6 15'] },
  aurora: { low: ['4 60 58', '18 196 140', '216 255 138'], high: ['28 10 92', '116 54 240', '82 216 255'], glow: '12 52 80', base: ['5 10 24', '4 5 15'] },
  piston: { low: ['90 20 4', '240 138 16', '255 224 138'], high: ['4 38 60', '20 132 168', '138 224 232'], glow: '74 26 12', base: ['16 10 10', '6 6 8'] }
}

/** One band: an ellipse round `at`, its bright edge `edge`% of the way out. */
const band = (size: string, at: string, [deep, body, bright]: Band, edge: number): string =>
  `radial-gradient(${size} at ${at}, transparent ${edge - 42}%, rgb(${deep} / 0.55) ${edge - 24}%, rgb(${body} / 0.9) ${edge - 7}%, rgb(${bright} / 0.95) ${edge}%, rgb(${body} / 0.35) ${edge + 7}%, transparent ${edge + 20}%)`

export function driftLayers(color: DriftColor): { backgroundImage: string; backgroundBlendMode: string } {
  const { low, high, glow, base } = COLORS[color]
  return {
    backgroundImage: [
      band('95% 135%', 'calc(96% + var(--x) * 0.45) calc(88% - var(--y) * 0.5)', low, 60),
      band('120% 105%', 'calc(8% - var(--x) * 0.4) calc(4% + var(--y) * 0.55)', high, 56),
      `radial-gradient(75% 85% at calc(62% - var(--x) * 0.6) calc(46% - var(--y) * 0.6), rgb(${glow} / 0.75), transparent 72%)`,
      `linear-gradient(160deg, rgb(${base[0]}), rgb(${base[1]}))`
    ].join(', '),
    backgroundBlendMode: 'screen, screen, screen, normal'
  }
}

/** The gradient backdrop, its pretend pointer going round at `speed`. */
export function DriftBackground({ speed, color }: { speed: DriftSpeed; color: DriftColor }) {
  const layer = useRef<HTMLDivElement>(null)
  // The current speed, read each frame, so a change carries on from where the pointer is.
  const lap = useRef(LAP_SECONDS[speed])
  lap.current = LAP_SECONDS[speed]

  useEffect(() => {
    const el = layer.current!
    // Starts somewhere round the lap, so the first frame isn't the same every time.
    let along = Math.random()
    let last: number | null = null
    let raf = 0
    const pace = pacer()
    const place = (): void => {
      // In the stage's own pixels (it's scaled up to the screen as a whole).
      const { x, y } = lapPoint(el.clientWidth, el.clientHeight, along)
      el.style.setProperty('--x', `${x.toFixed(1)}px`)
      el.style.setProperty('--y', `${y.toFixed(1)}px`)
    }
    place()
    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame)
      // Nothing to draw for while a game or app is in front; pick up where it left off.
      if (outOfSight()) {
        last = null
        return
      }
      if (!pace(now)) return
      along += last === null ? 0 : Math.min((now - last) / 1000, 0.1) / lap.current
      last = now
      place()
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  return <div className="stage-bg" ref={layer} style={driftLayers(color)} />
}
