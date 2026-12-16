import { describe, expect, it } from 'vitest'
import { slideTo } from './rowReveal'

// 250 px cards, 20 apart, in a 1000 px row, growing 10 each side.
const card = (i: number) => ({ left: i * 270, width: 250, growLeft: 10, growRight: 10 })

describe('slideTo', () => {
  it('stays put while the card shows', () => {
    expect(slideTo(card(0), 0, 1000)).toBe(0)
    expect(slideTo(card(2), 0, 1000)).toBe(0)
  })
  it('keeps the grown card inside both edges all the way along and back', () => {
    let at = 0
    for (const i of [...Array(300).keys(), ...[...Array(300).keys()].reverse()]) {
      at = slideTo(card(i), at, 1000)
      expect(at).toBeGreaterThanOrEqual(0)
      if (i) expect(card(i).left - 10).toBeGreaterThanOrEqual(at)
      expect(card(i).left + 260).toBeLessThanOrEqual(at + 1000)
    }
    expect(at).toBe(0)
  })
})
