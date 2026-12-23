import type { TvLink } from './link'

// Bringing the TV to this box, and turning it off after: checked at each step, as a TV coming
// on can miss a command. Pure apart from the link, so it's tested with a pretend TV.

export interface FollowOptions {
  /** This box's HDMI input. */
  input: number
  /** Also switch a TV that was already on, showing something else (someone pressed Home on the controller). */
  takeOver: boolean
  /** Says to give up (the box is going to sleep). */
  cancelled?: () => boolean
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

export type FollowResult = 'already' | 'switched' | 'on' | 'left' | 'no answer' | 'not switched' | 'cancelled'

/** How long an unanswering TV is waited for before it's taken to be off: just woken, the box's own network takes a moment. */
const NETWORK_MS = 4000
/** A TV just turned off ignores "on" for a while: it's asked again this often, for this long. */
const ASK_AGAIN_MS = 3000
const GIVE_UP_MS = 40_000
const POLL_MS = 500
/** Just on, a TV takes an input change badly at once. */
const SETTLE_MS = 1000
const SWITCH_TRIES = 5
const SWITCH_CHECK_MS = 1500

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

export async function showBox(link: TvLink, options: FollowOptions): Promise<FollowResult> {
  const { input, takeOver, cancelled = () => false, sleep = wait, now = Date.now } = options
  const start = now()
  /** pistonTV turned it on: then its input is pistonTV's to choose. */
  let asked = false
  let askedAt = -Infinity
  let problem: unknown
  for (;;) {
    if (cancelled()) return 'cancelled'
    const on = await link.isOn()
    if (on) break
    if (now() - start > GIVE_UP_MS) {
      if (problem) throw problem
      return 'no answer'
    }
    if ((on === false || now() - start >= NETWORK_MS) && now() - askedAt >= ASK_AGAIN_MS) {
      if (cancelled()) return 'cancelled'
      asked = true
      askedAt = now()
      // It may not be listening yet: asked again next time round.
      problem = await link.turnOn().then(
        () => undefined,
        (err) => err
      )
    }
    await sleep(POLL_MS)
  }

  const showing = await link.input().catch(() => null)
  if (showing === input) return asked ? 'on' : 'already'
  if (!asked && !takeOver) return 'left'
  if (asked) await sleep(SETTLE_MS)
  for (let i = 0; i < SWITCH_TRIES; i++) {
    if (cancelled()) return 'cancelled'
    problem = await link.setInput(input).then(
      () => undefined,
      (err) => err
    )
    await sleep(SWITCH_CHECK_MS)
    if ((await link.input().catch(() => null)) === input) return 'switched'
  }
  if (problem) throw problem
  return 'not switched'
}

/** Turns the TV off if it's showing this box; true if it did. Something else on it is left alone. */
export async function hideBox(link: TvLink, input: number): Promise<boolean> {
  if (!(await link.isOn())) return false
  if ((await link.input()) !== input) return false
  await link.turnOff()
  return true
}
