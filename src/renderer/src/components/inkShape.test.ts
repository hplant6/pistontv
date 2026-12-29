import { expect, it } from 'vitest'
import { coverShape, INK_GAP, INK_ROW_GAP, INK_TOP, INK_WIDTH, inkCells, listShape, rowSlide } from './inkShape'

const box = (): number => 0.72

it('fits two whole rows of any shape on the screen, inside the margins', () => {
  for (const shape of [0.55, 0.59, 2 / 3, 0.71, 0.8, 1, 1.08, 1.37, 1.84]) {
    const { cols, width, height } = inkCells(shape)
    expect(cols * width + (cols - 1) * INK_GAP).toBeLessThanOrEqual(INK_WIDTH)
    expect(INK_TOP + 2 * height + INK_ROW_GAP).toBeLessThanOrEqual(1080)
  }
  expect(inkCells(0.71).cols).toBe(7)
  expect(inkCells(1.37).cols).toBeLessThan(inkCells(1).cols)
})

it('takes a cover’s shape from its system', () => {
  expect(coverShape('snes', box)).toBeGreaterThan(1.3)
  expect(coverShape('pet', box)).toBe(0.72)
  expect(coverShape(undefined, box)).toBe(0.71)
  expect(listShape([1.37, 0.71, 0.71])).toBe(0.71)
  expect(listShape([])).toBe(0.71)
})

it('slides a row only when the cursor leaves what’s in view', () => {
  expect(rowSlide(0, 500, 200)).toBe(0)
  expect(rowSlide(0, 1700, 200)).toBe(160)
  expect(rowSlide(900, 700, 200)).toBe(700)
})
