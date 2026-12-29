// The Console Museum's camera: one long, slow move over each model (Henry 2026-12-26: a cinematic pan and zoom, not fast
// or intense, and a different one each time).

/** Where the camera is: degrees round from the front and up; how far, against where the whole model just fits (1); and what it looks at, off the model's middle (shares of its longest side). */
export interface View {
  round: number
  up: number
  far: number
  across: number
  high: number
}

export interface Move {
  name: string
  from: View
  to: View
}

const view = (round: number, up: number, far: number, across = 0, high = 0): View => ({ round, up, far, across, high })

export const MOVES: Move[] = [
  { name: 'push in', from: view(18, 15, 1.32), to: view(33, 11, 0.86) },
  { name: 'pull back', from: view(30, 9, 0.62, -0.1, 0.02), to: view(16, 17, 1.12) },
  { name: 'round', from: view(-36, 14, 1.04), to: view(34, 16, 1) },
  { name: 'come down', from: view(30, 50, 1.12), to: view(20, 9, 0.94) },
  { name: 'glide', from: view(24, 13, 0.7, -0.2), to: view(12, 15, 0.76, 0.17) },
  { name: 'rise', from: view(-26, 4, 0.84, 0, -0.03), to: view(-14, 30, 1.12) }
]

const mirrored = (v: View): View => ({ ...v, round: -v.round, across: -v.across })

/** A move other than the last one, from either side. */
export function nextMove(last: string | null, random: () => number = Math.random): Move {
  const choices = MOVES.filter((m) => m.name !== last)
  const move = choices[Math.floor(random() * choices.length)]
  return random() < 0.5 ? move : { name: move.name, from: mirrored(move.from), to: mirrored(move.to) }
}

/** Where the camera is `t` (0 … 1) of the way through: gathering speed and settling gently, but never quite still, so it's moving as it fades in and out. */
export function along(move: Move, t: number): View {
  const x = Math.min(1, Math.max(0, t))
  const k = 0.45 * x + 0.55 * x * x * (3 - 2 * x)
  const mix = (a: number, b: number): number => a + (b - a) * k
  const { from, to } = move
  return { round: mix(from.round, to.round), up: mix(from.up, to.up), far: mix(from.far, to.far), across: mix(from.across, to.across), high: mix(from.high, to.high) }
}

/** The collection in a new order, no two running on the same colour (while there's another to put between) and not starting on `after`'s. */
export function tour<T extends { color: string }>(all: T[], after: T | null, random: () => number = Math.random): T[] {
  const left = [...all]
  for (let i = left.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[left[i], left[j]] = [left[j], left[i]]
  }
  const out: T[] = []
  let last = after
  while (left.length) {
    const at = left.findIndex((e) => e.color !== last?.color && e !== last)
    // Only its colour left: another machine, at least.
    const other = at < 0 ? left.findIndex((e) => e !== last) : at
    last = left.splice(Math.max(0, other), 1)[0]
    out.push(last)
  }
  return out
}
