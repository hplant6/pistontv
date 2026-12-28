import { expect, it } from 'vitest'
import { blueBar, blueRing, blueTop, COLUMNS, RINGS, type BlueMood } from './blueFace'

const QUIET: BlueMood = { open: 0, round: 0, wide: 0, widen: 0, thinking: false, speaking: false, glad: 9 }
const rings = (m: Partial<BlueMood>, blink = 0, t = 0): number[] => Array.from({ length: RINGS }, (_, out) => blueRing(out, { ...QUIET, ...m }, blink, t))
const bar = (m: Partial<BlueMood>, t = 0): number[] => Array.from({ length: COLUMNS }, (_, i) => blueBar(i, { ...QUIET, ...m }, t))
const lit = (m: Partial<BlueMood>): number => bar(m).filter((v) => v > 0.45).length
const brightest = (v: number[]): number => v.indexOf(Math.max(...v))

it('thinking, light ripples outward through the rings', () => {
  const at = [0, 0.4, 0.8, 1.1].map((t) => brightest(rings({ thinking: true }, 0, t)))
  expect(at).toEqual([...at].sort((a, b) => a - b))
  expect(at.at(-1)).toBeGreaterThan(at[0] + 3)
})
it('a blink shuts the eyes from the outside in', () => {
  const half = rings({}, 0.5)
  expect(half[0]).toBeGreaterThan(0.5)
  expect(half[RINGS - 1]).toBe(0)
  expect(Math.max(...rings({}, 1))).toBe(0)
})
it('the mouth opens evenly from its middle with the voice', () => {
  const soft = bar({ speaking: true, open: 0.3 })
  expect(soft).toEqual([...soft].reverse())
  expect(lit({ speaking: true, open: 0.3 })).toBeLessThan(lit({ speaking: true, open: 1, wide: 0.3 }))
  expect(lit({ speaking: true, open: 1, wide: 0.3 })).toBe(COLUMNS)
})
it('every light stays in range', () => {
  for (let t = 0; t < 6; t += 0.05) {
    for (const m of [{}, { thinking: true }, { glad: t }, { speaking: true, open: 1 }, { widen: 1 }]) {
      const all = [...rings(m, 0, t).map((v) => v / 1.25), ...bar(m, t), blueTop({ ...QUIET, ...m }, t)]
      expect(Math.min(...all)).toBeGreaterThanOrEqual(0)
      expect(Math.max(...all)).toBeLessThanOrEqual(1)
    }
  }
})
