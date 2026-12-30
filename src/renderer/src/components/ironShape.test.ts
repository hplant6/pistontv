import { describe, expect, it } from 'vitest'
import { arc, wallFor, wallItem, wallMove } from './ironShape'

describe('Iron Dude’s wall', () => {
  it('has more covers across when they’re tall ones, always as many each side', () => {
    const [wide, tall] = [wallFor(1.37), wallFor(0.7)]
    expect(tall.cols).toBeGreaterThan(wide.cols)
    expect(wide.cols % 2).toBe(1)
    expect(tall.cols % 2).toBe(1)
  })

  it('makes the middle one as large as its room', () => {
    for (const shape of [0.6, 0.71, 1, 1.37, 1.78]) {
      const { width, height, grown } = wallFor(shape)
      expect(width * grown).toBeLessThanOrEqual(580.01)
      expect(height * grown).toBeLessThanOrEqual(420.01)
      expect(grown).toBeGreaterThan(1.5)
    }
  })

  it('goes round a long list, and stops at the ends of a short one', () => {
    expect(wallItem(0, -1, 5, 40)).toBe(39)
    expect(wallItem(0, -1, 5, 12)).toBeUndefined()
    expect(wallItem(11, 1, 5, 12)).toBeUndefined()
  })

  it('knows a step along from a row down, and from a jump', () => {
    expect(wallMove(3, 4, 5, 40)).toEqual({ along: 1, down: 0 })
    expect(wallMove(3, 8, 5, 40)).toEqual({ along: 0, down: 1 })
    expect(wallMove(39, 0, 5, 40)).toEqual({ along: 1, down: 0 })
    expect(wallMove(3, 20, 5, 40)).toBeNull()
  })
})

describe('arcs', () => {
  it('never closes on itself, which would draw nothing', () => {
    const [start, end] = arc(0, 0, 10, -90, 270).slice(1).split('A10 10 0 1 1 ')
    expect(start).not.toBe(end)
  })
})
