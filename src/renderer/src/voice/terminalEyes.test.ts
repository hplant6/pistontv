import { expect, it } from 'vitest'
import { allLines, canDraw, COLS, LINES, raster, Typing } from './terminalEyes'

const seeded = (): (() => number) => {
  let seed = 7
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

it('everything it thinks fits its screen, in letters it has', () => {
  for (const line of allLines()) {
    expect(line.length, line).toBeLessThan(COLS)
    expect([...line].filter((l) => !canDraw(l)), line).toEqual([])
  }
})

it.each(['thoughts', 'memory'] as const)('%s: types on and on, never more than a screenful', (kind) => {
  const typing = new Typing(kind, seeded())
  const seen = new Set<string>()
  for (let i = 0; i < 60 * 60; i++) {
    typing.step(1 / 60)
    expect(typing.lines.length).toBeLessThanOrEqual(LINES)
    for (const line of typing.lines) {
      expect(line.length).toBeLessThanOrEqual(COLS)
      expect([...line].every(canDraw)).toBe(true)
      seen.add(line)
    }
  }
  expect(seen.size).toBeGreaterThan(80)
})

it('a letter at a time, and from the top again the next time', () => {
  const typing = new Typing('thoughts', seeded())
  typing.step(0.01)
  expect(typing.lines).toEqual(['P'])
  for (let i = 0; i < 300; i++) typing.step(1 / 60)
  expect(typing.lines.slice(0, 2)).toEqual(['PTV-1226 READY', '> RUN THINK'])
  typing.restart()
  expect(typing.lines).toEqual([''])
})

it('comes on as a line across, then opens', () => {
  expect(raster(0)).toEqual({ w: 0, h: 0 })
  expect(raster(0.35).w).toBeGreaterThan(0.8)
  expect(raster(0.35).h).toBeLessThan(0.05)
  expect(raster(1)).toEqual({ w: 1, h: 1 })
})
