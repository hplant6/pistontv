import { describe, expect, it } from 'vitest'
import { Turning } from './turning'

/** Follows the goal as the head does (critically damped, speed 3.4); the share of the time within `deg` of facing you. */
function facing(mood: 'speaking' | 'working', deg: number, seconds = 120): { share: number; most: number } {
  const turning = new Turning()
  let x = 0.42, v = 0, near = 0, most = 0, frames = 0
  for (let t = 0; t < seconds; t += 1 / 60) {
    const goal = turning.goal(mood, t, Math.floor(t / 3.5) !== Math.floor((t - 1 / 60) / 3.5))
    v += (3.4 * 3.4 * (goal - x) - 2 * 3.4 * v) / 60
    x += v / 60
    // After it has turned to you at the start.
    if (t < 1.5) continue
    frames++
    if (Math.abs(x) < (deg * Math.PI) / 180) near++
    most = Math.max(most, Math.abs(x))
  }
  return { share: near / frames, most }
}

describe('Turning', () => {
  it('faces you nearly all the time it’s talking, with a turn aside now and then', () => {
    const { share, most } = facing('speaking', 10)
    expect(share).toBeGreaterThan(0.85)
    expect(most).toBeGreaterThan(0.15)
    expect(most).toBeLessThan(0.36)
  })
  it('faces you to think, its screens to be read', () => {
    const { share, most } = facing('working', 10)
    expect(share).toBe(1)
    expect(most).toBeLessThan(0.2)
  })
})
