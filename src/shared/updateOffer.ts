import type { UpdateState } from './types'

// When to look for an update, and when its window opens by itself.

const HOUR = 60 * 60 * 1000
/** How often to look. */
export const CHECK_EVERY_MS = 6 * HOUR
/** After a check that failed (no network yet, just after waking): how soon to try again. */
export const RETRY_MS = 10 * 60 * 1000
/** Later: how long until the window asks again. */
export const LATER_MS = 3 * 24 * HOUR

/**
 * Whether it's time to look for an update. By the clock rather than a six-hour timer, as timers
 * stand still while the box sleeps. A time ahead of now (the clock was put back) doesn't count.
 */
export function checkDue(now: number, lastChecked: number, lastTried: number): boolean {
  const within = (then: number, ms: number): boolean => then <= now && now - then < ms
  return !within(lastChecked, CHECK_EVERY_MS) && !within(lastTried, RETRY_MS)
}

/** Whether the update window should open by itself: there's an update, not skipped, nor put off with Later for now. */
export function shouldOffer(state: Pick<UpdateState, 'update' | 'dismissed' | 'later'>, now: number): boolean {
  const { update, dismissed, later } = state
  if (!update || dismissed === update.version) return false
  // Put off further than Later ever does: the clock has moved since, so ask.
  return !(later?.version === update.version && now < later.until && later.until - now <= LATER_MS)
}
