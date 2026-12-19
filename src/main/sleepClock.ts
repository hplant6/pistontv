import { readFile } from 'node:fs/promises'

/**
 * How long the box slept between two readings: time since boot counting sleep (Linux's CLOCK_BOOTTIME, from
 * /proc/uptime), less the time this process ran (the monotonic clock, which stops while the box sleeps).
 *
 * Not the wall clock: when the box wakes, the network comes back and NTP steps the wall clock to the right time
 * (often a second or more), and a step read as sleep looked like a bounce, so pistonTV put the box back to sleep
 * ~25 s after it was woken (2026-12-17 and 12-19). The boot clock never steps. The wall clock is used only where
 * /proc/uptime can't be read.
 */
export interface ClockReading {
  /** ms since boot, sleep included; null when /proc/uptime couldn't be read. */
  boot: number | null
  /** ms, the wall clock (Date.now()): only a fallback. */
  wall: number
  /** ms, the monotonic clock (performance.now()): stops while the box sleeps. */
  mono: number
}

export async function readClocks(): Promise<ClockReading> {
  const text = await readFile('/proc/uptime', 'utf8').catch(() => '')
  // (read the others straight after, with nothing awaited between: they're measured against it)
  const seconds = Number.parseFloat(text)
  return { boot: Number.isFinite(seconds) ? seconds * 1000 : null, wall: Date.now(), mono: performance.now() }
}

/** ms asleep from one reading to the next (never below 0; /proc/uptime counts in hundredths of a second). */
export function sleptBetween(before: ClockReading, after: ClockReading): number {
  const ran = after.mono - before.mono
  const passed = before.boot !== null && after.boot !== null ? after.boot - before.boot : after.wall - before.wall
  return Math.max(0, passed - ran)
}
