import { expect, it } from 'vitest'
import { closeUp, letterFor, REDS_FINE } from './letters'

it('draws brighter spots in heavier letters and lighter reds, and never leaves a hole in the model', () => {
  const looks = [0, 0.25, 0.5, 0.75, 1].map((v) => letterFor(v, 0))
  expect(looks.map((l) => l.shade)).toEqual([...looks.map((l) => l.shade)].sort((a, b) => a - b))
  expect(looks[0].letter).toBe(',')
  expect(letterFor(-1, 0)).toEqual(looks[0])
  expect(letterFor(5, 5)).toEqual({ letter: '@', shade: 30 })
  expect(REDS_FINE).toHaveLength(32)
})

it('draws an edge heavier than a flat spot as bright', () => {
  expect(letterFor(0.3, 0.2).shade).toBeGreaterThan(letterFor(0.3, 0).shade)
})

it('comes in close on what the model covers, in the picture’s own shape and never past its edges', () => {
  const near = closeUp({ x: 0.3, y: 0.4, w: 0.4, h: 0.2 }, 0.1)
  expect(near.w).toBeCloseTo(0.44)
  expect(near.h).toBe(near.w)
  expect(near.x + near.w / 2).toBeCloseTo(0.5)
  expect(closeUp({ x: 0.7, y: 0, w: 0.3, h: 0.3 }, 0.1).x).toBeCloseTo(0.67)
  expect(closeUp({ x: 0, y: 0, w: 1, h: 0.5 }, 0.1)).toEqual({ x: 0, y: 0, w: 1, h: 1 })
})
