import { expect, it } from 'vitest'
import { aperture, barLight, COLUMNS, ROWS, sweep } from './machineFace'

const rows = Array.from({ length: ROWS }, (_, r) => r)
const columns = Array.from({ length: COLUMNS }, (_, c) => c)

it('the meter is a line when quiet and opens from the middle row, to its red ends when loudest', () => {
  const lit = (height: number): number[] => rows.filter((r) => barLight(7, r, height, 'talking'))
  expect(lit(0)).toEqual([5])
  expect(lit(0.4)).toEqual([3, 4, 5, 6, 7])
  expect(lit(1)).toEqual(rows)
})

it('it smiles: the middle low, the ends high', () => {
  const lit = (c: number): number[] => rows.filter((r) => barLight(c, r, 0, 'grin'))
  expect(lit(7)).toEqual([1, 2, 3])
  expect(lit(0)).toEqual([7, 8, 9])
  expect(lit(14)).toEqual(lit(0))
})

it('thinking, one dot runs from end to end', () => {
  for (const t of [0, 0.4, 1.1, 2.3]) {
    const on = columns.filter((c) => barLight(c, 5, 0, 'thinking', t))
    expect(on.length).toBeGreaterThan(0)
    expect(on.length).toBeLessThan(3)
    expect(Math.abs(on[0] - sweep(t))).toBeLessThan(1)
  }
})

it('the irises open wide when it is glad or listening and close down to think', () => {
  const f = { happy: 0, widen: 0, thinking: false, speaking: false }
  expect(aperture(f, 0)).toBe(1)
  expect(aperture({ ...f, happy: 0.85 }, 0)).toBeGreaterThan(1.5)
  expect(aperture({ ...f, widen: 0.6 }, 0)).toBeGreaterThan(1.15)
  expect(aperture({ ...f, thinking: true }, 0)).toBeLessThan(0.5)
  expect(aperture({ ...f, happy: 1, widen: 1 }, 0)).toBe(1.75)
})
