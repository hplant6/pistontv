// The camera's arrival on a 3D model as its tab opens (Henry 2026-12-15): a crane shot. It starts further off and
// higher, looking down, then pushes in as it sinks to where it stays. Once, as the model first shows; never while
// moving through a list. The list stage's (BoxStage; its TV
// scenes only push in) and the turning consoles' (spin.ts), so they arrive as one.

/** How long it takes. Most of the way there in the first half, then settling. */
const ARRIVAL_SECONDS = 1.7
/** How much further off it starts (a share of its distance), and how much higher (degrees of looking down). */
export const ARRIVE_BACK = 0.42
export const ARRIVE_ABOVE = 20
/** A slow frame (a model's first, its shaders building) counts as no more than this, so it never skips the move. */
const MAX_STEP = 0.04

export interface Arrival {
  /** On by a frame: how much of the way is left, 1 (the start) to 0 (there). Held at the start while `wait`. */
  step: (now: number, wait?: boolean) => number
  done: () => boolean
}

export function arrival(still = false): Arrival {
  let gone = still ? ARRIVAL_SECONDS : 0
  let last: number | null = null
  return {
    step: (now, wait = false) => {
      if (!wait && last !== null) gone = Math.min(ARRIVAL_SECONDS, gone + Math.min(MAX_STEP, (now - last) / 1000))
      last = wait ? null : now
      const t = gone / ARRIVAL_SECONDS
      return Math.pow(1 - t, 3.2)
    },
    done: () => gone >= ARRIVAL_SECONDS
  }
}
