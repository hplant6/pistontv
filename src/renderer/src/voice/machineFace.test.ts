import { expect, it } from 'vitest'
import { eyeBulbs, mouthLit } from './machineFace'

const EYE = { x: 0, y: 0, height: 6, top: 0, happy: false, wide: false }
const count = (rows: boolean[][]): number => rows.flat().filter(Boolean).length

it('an LED eye has a dark pupil, squashes as it blinks, and shuts to a line', () => {
  const open = eyeBulbs(EYE)
  expect(open).toHaveLength(16)
  expect(open[7][6]).toBe(false)
  expect(open[2][8]).toBe(true)
  expect(count(eyeBulbs({ ...EYE, height: 2 }))).toBeLessThan(count(open))
  const shut = eyeBulbs({ ...EYE, height: 0 })
  expect(shut.filter((row) => row.some(Boolean))).toHaveLength(1)
})

it('a lowered lid takes the top off the eye', () => {
  expect(eyeBulbs(EYE)[13].some(Boolean)).toBe(true)
  expect(eyeBulbs({ ...EYE, top: 3 })[13].some(Boolean)).toBe(false)
})

it('the mouth is a line when quiet, opens from the middle row, and smiles', () => {
  const rows = (bar: number, grin = false): number[] => [0, 1, 2, 3, 4].filter((r) => mouthLit(3, r, bar, grin, false))
  expect(rows(0)).toEqual([2])
  expect(rows(0.4)).toEqual([1, 2, 3])
  expect(rows(0.9)).toEqual([0, 1, 2, 3, 4])
  expect(rows(0, true)).toEqual([0, 1])
  expect(mouthLit(0, 2, 0, false, true)).toBe(false)
})
