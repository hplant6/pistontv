// One console's scene giving way to another's in BoxStage (Henry 2026-12-29: moving along Home's rows they popped out
// and in): the last scene, a picture of it now, stays until the next is all there, then one dissolves into the other.
// Timed by the frames drawn, a long one counted as a short one: a new scene's first frames can be slow.

/** The new scene coming in, and the old going, a little behind so what's in both (the same TV) hardly dims. */
export const SCENE_IN_MS = 300
export const SCENE_OUT_MS = 300
export const SCENE_LAG_MS = 100
/** The old one waits this long for the next to be ready, then goes anyway: its name's already changed. */
export const SCENE_WAIT_MS = 300
const LONGEST_FRAME = 40

const smooth = (t: number): number => {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

export interface SceneFade {
  /** The scene's changing. True if the old one's to be pictured now; false, a picture still up is the clearer of the two. */
  begin: () => boolean
  /** A frame later; `ready`: the new scene's all there. How strongly to show each. */
  step: (now: number, ready: boolean) => { scene: number; picture: number }
  /** Waiting for the new scene. */
  waiting: () => boolean
  active: () => boolean
  /** Just the scene, whole. */
  reset: () => void
}

export function sceneFade(): SceneFade {
  let last: number | null = null
  let on = false
  let came = false
  /** How far each has got, in ms: the wait, then the coming in; the going. */
  let waited = 0
  let incoming = 0
  let outgoing = 0
  /** How strongly the old scene showed as its picture was taken. */
  let from = 0
  const scene = (): number => (on ? smooth(incoming / SCENE_IN_MS) : 1)
  const picture = (): number => (on ? from * (1 - smooth(outgoing / SCENE_OUT_MS)) : 0)
  return {
    begin: () => {
      const [now, before] = [scene(), picture()]
      const take = now >= before
      if (take) {
        from = now
        outgoing = 0
        waited = 0
      }
      on = true
      came = false
      incoming = 0
      last = null
      return take
    },
    step: (now, ready) => {
      if (!on) return { scene: 1, picture: 0 }
      const passed = last === null ? 0 : now - last
      const ms = Math.min(LONGEST_FRAME, passed)
      last = now
      came ||= ready
      // (The wait's by the clock.)
      waited += passed
      if (came) incoming += ms
      if (came ? incoming > SCENE_LAG_MS || outgoing > 0 : waited > SCENE_WAIT_MS) outgoing += ms
      if (came && incoming >= SCENE_IN_MS && outgoing >= SCENE_OUT_MS) on = false
      return { scene: scene(), picture: picture() }
    },
    waiting: () => on && !came,
    active: () => on,
    reset: () => {
      on = false
      last = null
    }
  }
}
