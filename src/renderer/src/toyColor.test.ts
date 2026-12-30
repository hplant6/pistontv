import { describe, expect, it } from 'vitest'
import { TAB_LIST } from '../../shared/tabs'
import { TOY_DEFAULT } from '../../shared/theme'
import { toyColor, toyWindowColor } from './toyColor'

describe('Toybox page colors', () => {
  it('gives tabs side by side different colors, and a window another than its page', () => {
    TAB_LIST.forEach((t, i) => {
      if (i) expect(toyColor(t.id, TOY_DEFAULT)).not.toBe(toyColor(TAB_LIST[i - 1].id, TOY_DEFAULT))
      expect(toyWindowColor(t.id, TOY_DEFAULT)).not.toBe(toyColor(t.id, TOY_DEFAULT))
    })
    expect(toyColor('snes', TOY_DEFAULT)).toBe('teal')
  })
  it('uses the one you chose for everything', () => {
    expect(toyColor('ps2', { ...TOY_DEFAULT, color: 'plum' })).toBe('plum')
    expect(toyWindowColor('ps2', { ...TOY_DEFAULT, color: 'plum' })).toBe('plum')
    expect(toyColor('custom:abc', TOY_DEFAULT)).toBeTruthy()
  })
})
