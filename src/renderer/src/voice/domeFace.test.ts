import { expect, it } from 'vitest'
import { BULBS, bulbLight, eyeLight, type RowMood } from './domeFace'

const QUIET: RowMood = { open: 0, round: 0, wide: 0, widen: 0, thinking: false, speaking: false, glad: 9 }
const lit = (m: Partial<RowMood>, t = 0): number[] => Array.from({ length: BULBS }, (_, i) => i).filter((i) => bulbLight(i, { ...QUIET, ...m }, t) > 0.2)

it('the row is one bulb when quiet, and runs out from the middle with the voice', () => {
  expect(lit({})).toEqual([6])
  const soft = lit({ speaking: true, open: 0.3 })
  const loud = lit({ speaking: true, open: 1, wide: 0.15 })
  expect(soft.length).toBeLessThan(loud.length)
  expect(loud).toHaveLength(BULBS)
  // Evenly to both sides.
  expect(soft.map((i) => BULBS - 1 - i).reverse()).toEqual(soft)
})
it('"o" is smaller than "e"', () => {
  expect(lit({ speaking: true, open: 0.45, round: 1 }).length).toBeLessThan(lit({ speaking: true, open: 0.55, wide: 0.9 }).length)
})
it('thinking is one light going from end to end', () => {
  const at = (t: number): number => lit({ thinking: true }, t)[0]
  expect(at(Math.PI / 2 / 2.1)).toBeGreaterThan(9)
  expect(at((3 * Math.PI) / 2 / 2.1)).toBeLessThan(3)
})
it('the eyes go dark in a blink, and take turns while it thinks', () => {
  expect(eyeLight(1, QUIET, 1, 0)).toBeLessThan(0.05)
  const m = { ...QUIET, thinking: true }
  const t = Math.PI / 2 / 2.1
  expect(eyeLight(1, m, 0, t)).toBeGreaterThan(eyeLight(-1, m, 0, t) + 0.3)
  expect(eyeLight(1, { ...QUIET, speaking: true, open: 1 }, 0, 0)).toBeGreaterThan(eyeLight(1, { ...QUIET, speaking: true }, 0, 0))
})
