import { describe, expect, it } from 'vitest'
import { beatClock } from './groove'

/** Runs a clock at 60 fps for `seconds`, kicking every `every` seconds (offset by `at`). */
function run(seconds: number, every: number, at = 0, clock = beatClock()) {
  const dt = 1 / 60
  let next = at
  for (let t = 0; t < seconds; t += dt) {
    const kicked = t >= next
    if (kicked) next += every
    clock.step(dt, kicked)
  }
  return clock
}

describe('beatClock', () => {
  it('learns the tempo from the kicks', () => {
    expect(run(10, 0.6).period).toBeCloseTo(0.6, 1)
  })

  it('folds a long gap between kicks (a kick every few beats) into a believable tempo', () => {
    // 3.0 s between kicks: halved to 1.5, still too slow, halved again to 0.75 s beats.
    expect(run(30, 3).period).toBeCloseTo(0.75, 2)
  })

  it('lands its beats on the kicks', () => {
    // Just after the kick at 9.8 s (0.2 + 16 × 0.6).
    const clock = run(9.82, 0.6, 0.2)
    const offBy = Math.abs(clock.beats - Math.round(clock.beats))
    expect(offBy).toBeLessThan(0.2)
  })

  it('keeps time with no kicks', () => {
    const clock = run(3, 0.6)
    const before = clock.beats
    for (let i = 0; i < 60; i++) clock.step(1 / 60, false)
    expect(clock.beats - before).toBeCloseTo(1 / clock.period, 1)
  })
})
