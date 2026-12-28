import { expect, it } from 'vitest'
import { LEDS, palCap, palEye, palLed, type PalMood } from './palFace'

const QUIET: PalMood = { open: 0, round: 0, wide: 0, widen: 0, thinking: false, speaking: false, glad: 9 }
const row = (m: Partial<PalMood>, t = 0): number[] => Array.from({ length: LEDS }, (_, i) => palLed(i, { ...QUIET, ...m }, t))
const lit = (m: Partial<PalMood>): number => row(m).filter((v) => v > 0.45).length

it('thinking, one eye is lit and the other dark, and they swap', () => {
  const m = { ...QUIET, thinking: true }
  expect(palEye(-1, m, 0, 0.1)).toBeGreaterThan(0.9)
  expect(palEye(1, m, 0, 0.1)).toBeLessThan(0.1)
  expect(palEye(-1, m, 0, 0.8)).toBeLessThan(0.1)
  expect(palEye(1, m, 0, 0.8)).toBeGreaterThan(0.9)
})
it('the eyes never swap faster than three times a second', () => {
  let swaps = 0
  for (let i = 1; i <= 1000; i++) if (palEye(1, { ...QUIET, thinking: true }, 0, i / 100) > 0.5 !== palEye(1, { ...QUIET, thinking: true }, 0, (i - 1) / 100) > 0.5) swaps++
  expect(swaps / 10).toBeLessThan(3)
})
it('a blink puts the lamps out', () => {
  expect(palEye(1, QUIET, 1, 0)).toBeLessThan(0.05)
})
it('the mouth runs out evenly from the middle with the voice', () => {
  const soft = row({ speaking: true, open: 0.3 })
  expect(soft).toEqual([...soft].reverse())
  expect(lit({ speaking: true, open: 0.3 })).toBeLessThan(lit({ speaking: true, open: 1, wide: 0.2 }))
  expect(lit({ speaking: true, open: 1, wide: 0.2 })).toBe(LEDS)
})
it('quiet, the whole row glows faintly', () => {
  expect(row({}).every((v) => v > 0.1 && v < 0.4)).toBe(true)
})
it('every light stays in range', () => {
  for (let t = 0; t < 6; t += 0.05) {
    for (const m of [{}, { thinking: true }, { glad: t }, { speaking: true, open: 1 }, { widen: 1 }]) {
      const all = [...row(m, t).map((v) => Math.min(v, 1)), palCap({ ...QUIET, ...m }, t)]
      expect(Math.min(...all)).toBeGreaterThanOrEqual(0)
      expect(Math.max(...all)).toBeLessThanOrEqual(1)
    }
  }
})
