import { describe, expect, it } from 'vitest'
import { arrival } from './arrival'

describe('camera arrival', () => {
  it('waits at the start, then moves one way to rest and stays', () => {
    const a = arrival()
    expect(a.step(0, true)).toBe(1)
    expect(a.step(5000, true)).toBe(1)
    let was = a.step(5016)
    expect(was).toBe(1)
    for (let t = 5032; t < 7000; t += 16) {
      const left = a.step(t)
      expect(left).toBeLessThanOrEqual(was)
      was = left
    }
    expect(was).toBe(0)
    expect(a.done()).toBe(true)
  })

  it("doesn't skip over a slow frame, and is there at once with reduced motion", () => {
    const a = arrival()
    a.step(0)
    expect(a.step(900)).toBeGreaterThan(0.9)
    expect(arrival(true).step(0)).toBe(0)
  })
})
