import { describe, expect, it } from 'vitest'
import { mouthFor, syllables } from './lipSync'

describe('syllables', () => {
  it('gives a shape per vowel group, without a silent e', () => {
    expect(syllables('banana')).toHaveLength(3)
    expect(syllables('make,')).toHaveLength(1)
    expect(syllables('the')).toHaveLength(1)
    expect(syllables('go')[0].round).toBe(1)
    expect(syllables('see')[0].wide).toBeGreaterThan(0.5)
  })
  it('still moves for numbers, initials and other scripts', () => {
    expect(syllables('2026')).toHaveLength(2)
    expect(syllables('PS')).toHaveLength(1)
    expect(syllables('こんにちは')).toHaveLength(5)
  })
})

describe('mouthFor', () => {
  // "go" said for half a second, half a second's pause, "far" for half a second.
  const levels = [...Array(25).fill(1), ...Array(25).fill(0), ...Array(25).fill(1)]
  const mouth = mouthFor({ text: 'Go far.', at: 1000, seconds: 1.5, levels })
  it('says the words in step with the sound, shut in the pause', () => {
    expect(mouth(1100 + 250).shape.round).toBeGreaterThan(0.8)
    expect(mouth(1100 + 250).word).toBe(0)
    expect(mouth(1100 + 750).shape).toEqual({ open: 0, round: 0, wide: 0 })
    expect(mouth(1100 + 1250).shape.open).toBeGreaterThan(0.8)
    expect(mouth(1100 + 1250).word).toBe(1)
  })
  it('is shut before it begins and after it ends', () => {
    expect(mouth(1000).shape.open).toBe(0)
    expect(mouth(5000)).toEqual({ shape: { open: 0, round: 0, wide: 0 }, level: 0, word: 1 })
  })
})
