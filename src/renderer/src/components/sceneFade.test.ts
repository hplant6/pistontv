import { expect, it } from 'vitest'
import { SCENE_WAIT_MS, sceneFade } from './sceneFade'

/** Frames 16ms apart; what's shown at each. */
const run = (fade: ReturnType<typeof sceneFade>, from: number, ms: number, ready: boolean) =>
  Array.from({ length: Math.ceil(ms / 16) }, (_, i) => fade.step(from + i * 16, ready))

it('holds the old scene until the new one is there, then dissolves with hardly a dip', () => {
  const fade = sceneFade()
  expect(fade.begin()).toBe(true)
  expect(run(fade, 0, 200, false).every((s) => s.scene === 0 && s.picture === 1)).toBe(true)
  const shown = run(fade, 200, 600, true)
  // What's in both, seen through the two together.
  expect(Math.min(...shown.map(({ scene, picture }) => scene + picture - scene * picture))).toBeGreaterThan(0.85)
  // Never a jump.
  for (let i = 1; i < shown.length; i++) for (const k of ['scene', 'picture'] as const) expect(Math.abs(shown[i][k] - shown[i - 1][k])).toBeLessThan(0.1)
  expect(shown.at(-1)).toEqual({ scene: 1, picture: 0 })
  expect(fade.active()).toBe(false)
})

it('lets the old one go when the new one is slow, and still fades the new one in', () => {
  const fade = sceneFade()
  fade.begin()
  const waiting = run(fade, 0, SCENE_WAIT_MS + 500, false)
  expect(waiting.at(-1)).toEqual({ scene: 0, picture: 0 })
  expect(fade.waiting()).toBe(true)
  const shown = run(fade, 1000, 500, true)
  expect(shown[2].scene).toBeLessThan(0.2)
  expect(shown.at(-1)).toEqual({ scene: 1, picture: 0 })
})

it('moving fast, keeps the clearer picture rather than starting over', () => {
  const fade = sceneFade()
  fade.begin()
  run(fade, 0, 128, false)
  expect(fade.begin()).toBe(false)
  run(fade, 128, 128, false)
  expect(fade.begin()).toBe(false)
  // However many are passed, the first one's gone soon after its wait.
  expect(run(fade, 256, 500, false).at(-1)?.picture).toBe(0)
  // Nearly in: a picture of it as strong as it was, so it goes on from there.
  run(fade, 800, 250, true)
  const before = fade.step(1060, true)
  expect(fade.begin()).toBe(true)
  expect(fade.step(1076, false).picture).toBeCloseTo(before.scene, 1)
})

it('counts a long frame as a short one', () => {
  const fade = sceneFade()
  fade.begin()
  fade.step(0, true)
  expect(fade.step(900, true).scene).toBeLessThan(0.1)
})
