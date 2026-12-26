import { describe, expect, it } from 'vitest'
import { EXHIBITS, MUSEUM_COLORS } from './exhibits'
import { along, MOVES, nextMove, tour } from './moves'

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe('Console Museum', () => {
  it('never makes the same move twice running', () => {
    let last: string | null = null
    for (let i = 0; i < 200; i++) {
      const move = nextMove(last)
      expect(move.name).not.toBe(last)
      last = move.name
    }
  })

  it('goes from one end of a move to the other, slowly all the way', () => {
    for (const move of MOVES) {
      expect(along(move, 0)).toEqual(move.from)
      for (const key of ['round', 'up', 'far'] as const) expect(along(move, 1)[key]).toBeCloseTo(move.to[key])
      // No more than about four degrees in a second (of a 30-second turn).
      for (let s = 0; s < 30; s++) expect(Math.abs(along(move, (s + 1) / 30).round - along(move, s / 30).round)).toBeLessThan(4)
    }
  })

  it('shows everything once a tour, no colour twice running', () => {
    const order = tour(EXHIBITS, EXHIBITS[0])
    expect(new Set(order).size).toBe(EXHIBITS.length)
    expect(order[0].color).not.toBe(EXHIBITS[0].color)
    // The last few may have only one colour left between them.
    const same = order.slice(0, -10).filter((e, i) => i && e.color === order[i - 1].color)
    expect(same).toEqual([])
  })

  it('has a story of a readable length for each, in black that reads on every colour', () => {
    expect(new Set(EXHIBITS.map((e) => e.model)).size).toBe(EXHIBITS.length)
    for (const e of EXHIBITS) {
      const words = e.story.split(/\s+/).length
      expect(words, e.name).toBeGreaterThanOrEqual(35)
      expect(words, e.name).toBeLessThanOrEqual(65)
    }
    const ink = luminance('#140e17')
    for (const [name, hex] of Object.entries(MUSEUM_COLORS)) expect((luminance(hex) + 0.05) / (ink + 0.05), name).toBeGreaterThan(4.5)
  })
})
