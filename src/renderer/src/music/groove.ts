// Groove's sense of time (Henry 2026-12-13: a different style of dance): a clock that keeps the song's beat,
// learnt from the kicks levels.ts hears. Between kicks it runs on by itself at the tempo it has learnt, so a
// missed or extra kick doesn't make it stumble; each kick pulls it back toward the beat.

/** The beat's length it believes at first, and the range it will believe (seconds: 50 to 170 bpm). */
const START = 0.5
const SHORTEST = 0.35
const LONGEST = 1.2
/** How many of the last gaps between kicks it takes the tempo from (their median, so stray kicks don't count). */
const KEEP = 9
/** How much of the way to the nearest beat a kick pulls it. */
const PULL = 0.35

export interface BeatClock {
  /** Beats so far, counting up smoothly: a whole number on each beat. */
  beats: number
  /** A beat's length (seconds). */
  period: number
  /** Moves it on `dt` seconds; `kicked`: a kick landed since the last step. */
  step(dt: number, kicked: boolean): void
}

/** A gap between kicks, brought into the believable range by halving or doubling (a kick every other beat is the same tempo). */
function fold(gap: number): number {
  while (gap > LONGEST) gap /= 2
  while (gap < SHORTEST) gap *= 2
  return gap
}

export function beatClock(): BeatClock {
  const gaps: number[] = []
  let sinceKick = Infinity
  return {
    beats: 0,
    period: START,
    step(dt, kicked) {
      sinceKick += dt
      this.beats += dt / this.period
      if (!kicked) return
      // A gap no longer than a couple of seconds counts toward the tempo.
      if (sinceKick < LONGEST * 2.5) {
        gaps.push(fold(sinceKick))
        if (gaps.length > KEEP) gaps.shift()
        const sorted = [...gaps].sort((a, b) => a - b)
        this.period = sorted[Math.floor(sorted.length / 2)]
      }
      sinceKick = 0
      // Pulled toward the nearest whole beat, so the beats land on the kicks.
      this.beats += (Math.round(this.beats) - this.beats) * PULL
    }
  }
}
