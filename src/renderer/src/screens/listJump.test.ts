import { describe, expect, it } from 'vitest'
import { initialOf, letterJump } from './listJump'

const titles = ['007 Nightfire', 'Ace Combat 04', 'Ace Combat 5', 'Aeon Flux', 'Bard’s Tale', 'Black', 'Burnout 3', 'The Getaway']

describe('letter jumps', () => {
  it('file titles by their first letter, numbers under #, The under T (as the lists sort)', () => {
    expect(titles.map(initialOf)).toEqual(['#', 'A', 'A', 'A', 'B', 'B', 'B', 'T'])
    expect(initialOf('.hack//Infection')).toBe('H')
  })

  it('go to the next letter’s first title', () => {
    expect(letterJump(titles, 0, 1)).toBe(1)
    expect(letterJump(titles, 2, 1)).toBe(4)
    expect(letterJump(titles, 7, 1)).toBe(7)
  })

  it('go back to this letter’s first title, then the previous letter’s', () => {
    expect(letterJump(titles, 6, -1)).toBe(4)
    expect(letterJump(titles, 4, -1)).toBe(1)
    expect(letterJump(titles, 1, -1)).toBe(0)
    expect(letterJump(titles, 0, -1)).toBe(0)
  })
})
