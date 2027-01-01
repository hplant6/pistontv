import { describe, expect, it } from 'vitest'
import { BAND_ROLL, bandPlace, INK_ROLL, PLATE, rolledTo, rollPlace, ROLL_MS, rollRepeat, rollTo } from './inkRoll'

describe('a roll', () => {
  it("settles in ES-DE's 0.4 seconds, most of the way in the first half", () => {
    const roll = rollTo(3, 4, 1000)
    expect(rolledTo(roll, 1000, ROLL_MS.calm)).toBe(3)
    expect(rolledTo(roll, 1200, ROLL_MS.calm)).toBeCloseTo(3.75)
    expect(rolledTo(roll, 1400, ROLL_MS.calm)).toBe(4)
    expect(rolledTo(roll, 9000, ROLL_MS.calm)).toBe(4)
  })
  it('carries on from where it is when you change your mind', () => {
    const at = rolledTo(rollTo(3, 4, 0), 100, 400)
    expect(rolledTo(rollTo(at, 3, 100), 100, 400)).toBe(at)
  })
  it('keeps up with a button held at its fastest, never standing still', () => {
    let roll = rollTo(0, 0, 0)
    for (let step = 1; step < 60; step++) {
      const now = step * rollRepeat(9999)
      const at = rolledTo(roll, now, ROLL_MS.calm)
      if (step > 10) expect(at - roll.from).toBeGreaterThan(0.5)
      roll = rollTo(at, step, now)
      expect(step - at).toBeLessThan(4)
    }
  })
  it('rolls only the last few to somewhere far off', () => {
    expect(rollTo(0, 200, 0).from).toBe(196)
    expect(rollTo(200, 0, 0).from).toBe(4)
  })
})

it("speeds up as a button's held, as ES-DE does", () => {
  const steps = [0]
  while (steps[steps.length - 1] < 2500) steps.push(steps[steps.length - 1] + rollRepeat(steps[steps.length - 1]))
  expect(steps.slice(0, 4)).toEqual([0, 500, 680, 860])
  expect(steps[steps.length - 1] - steps[steps.length - 2]).toBe(80)
})

describe('the rows', () => {
  it('are where they were, and run one way', () => {
    expect([-2, -1, 0, 1, 2].map((d) => rollPlace(d, INK_ROLL))).toEqual([265, 327, 511, 753, 815])
    for (let d = -5; d < 5; d += 0.01) expect(rollPlace(d + 0.01, INK_ROLL)).toBeGreaterThan(rollPlace(d, INK_ROLL))
  })
  it('have bands that always touch, with no gap by the large one', () => {
    const half = BAND_ROLL.row / 2
    for (let at = 0; at < 1; at += 0.05) {
      const bands = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => i - at)
      const above = bands.filter((d) => d <= 0).map((d) => bandPlace(d, BAND_ROLL))
      const below = bands.filter((d) => d > 0).map((d) => bandPlace(d, BAND_ROLL))
      for (const side of [above, below]) side.slice(1).forEach((y, i) => expect(y - side[i]).toBeCloseTo(BAND_ROLL.row))
      expect(above[above.length - 1] + half).toBeGreaterThanOrEqual(PLATE.top)
      expect(above[above.length - 1] + half).toBeLessThanOrEqual(PLATE.bottom)
      expect(below[0] - half).toBeLessThanOrEqual(PLATE.bottom)
      expect(below[0] - half).toBeGreaterThanOrEqual(PLATE.top)
    }
  })
})
