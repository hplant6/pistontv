import { describe, expect, it } from 'vitest'
import { sleptBetween } from './sleepClock'

describe('sleptBetween', () => {
  it('is the boot clock running ahead of the monotonic one: a real sleep', () => {
    expect(sleptBetween({ boot: 10_000, wall: 0, mono: 5_000 }, { boot: 17_000, wall: 7_000, mono: 6_000 })).toBe(6_000)
  })

  it('ignores the wall clock stepping after a wake (NTP): no sleep, no bounce', () => {
    // A second's tick, and the wall clock stepped 1.3 s forward meanwhile (the 12-19 phantom bounce).
    expect(sleptBetween({ boot: 10_000, wall: 50_000, mono: 5_000 }, { boot: 11_000, wall: 52_300, mono: 6_000 })).toBe(0)
  })

  it('ignores the wall clock stepping back too', () => {
    expect(sleptBetween({ boot: 10_000, wall: 50_000, mono: 5_000 }, { boot: 11_000, wall: 40_000, mono: 6_000 })).toBe(0)
  })

  it('falls back to the wall clock without /proc/uptime', () => {
    expect(sleptBetween({ boot: null, wall: 50_000, mono: 5_000 }, { boot: null, wall: 57_000, mono: 6_000 })).toBe(6_000)
  })

  it('a stalled process is not asleep (both clocks ran)', () => {
    expect(sleptBetween({ boot: 10_000, wall: 0, mono: 5_000 }, { boot: 14_000, wall: 4_000, mono: 9_000 })).toBe(0)
  })

  it('never negative (/proc/uptime is in hundredths)', () => {
    expect(sleptBetween({ boot: 10_000, wall: 0, mono: 5_000 }, { boot: 10_990, wall: 1_000, mono: 6_000 })).toBe(0)
  })
})
