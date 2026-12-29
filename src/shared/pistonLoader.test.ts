import { describe, expect, it } from 'vitest'
import { ENGINE, enginePose } from './pistonLoader'

const turn = Array.from({ length: 110 }, (_, i) => enginePose(i * 10))

describe('the loader’s engine', () => {
  it('stays inside its box all the way round', () => {
    const { box, ring, ridges } = ENGINE
    const reach = ring.radius + ring.line / 2
    for (const pose of turn) {
      expect(pose.foot + ridges.tops[2]).toBeGreaterThanOrEqual(box.y)
      expect(pose.ring.y + reach).toBeLessThanOrEqual(box.y + box.height)
      expect(Math.abs(pose.ring.x) + reach).toBeLessThanOrEqual(box.width / 2)
    }
  })

  it('never lets the ring touch the body', () => {
    for (const pose of turn) expect(pose.ring.y - ENGINE.ring.radius - ENGINE.ring.line / 2).toBeGreaterThan(pose.foot)
  })

  it('sits in the middle of its box', () => {
    const { box, walls, circle } = ENGINE
    const over = walls.top - walls.line / 2 - box.y
    const under = box.y + box.height - (circle.radius + circle.line / 2)
    const dip = box.y + box.height - Math.max(...turn.map((pose) => pose.ring.y + ENGINE.ring.radius + ENGINE.ring.line / 2))
    expect(over).toBeGreaterThan(dip)
    expect(over).toBeLessThan(under)
  })

  it('lights the ridges at the top of the stroke, and carries on without a jump', () => {
    expect(enginePose(0).lit[0]).toBe(1)
    const a = enginePose(1099.9)
    const b = enginePose(1100.1)
    expect(a.foot).toBeCloseTo(b.foot, 1)
    expect(a.ring.x).toBeCloseTo(b.ring.x, 1)
  })
})
