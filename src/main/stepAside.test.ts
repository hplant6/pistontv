import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { onDesktop, stepAside, stepAsideWith, stepBack } from './stepAside'

let visible = true
const window = { hide: () => void (visible = false), show: () => void (visible = true), focus: () => undefined, isVisible: () => visible, isDestroyed: () => false }
beforeEach(() => {
  vi.useFakeTimers()
  visible = true
  stepAsideWith(() => window)
})
afterEach(() => void vi.useRealTimers())

const opened = (): { closed: Promise<void>; close: () => void } => {
  let close = (): void => undefined
  const closed = new Promise<void>((resolve) => (close = resolve))
  return { closed, close }
}

test('only an ordinary desktop counts as one', () => {
  expect(onDesktop({ XDG_CURRENT_DESKTOP: 'KDE' })).toBe(process.platform === 'linux')
  expect(onDesktop({ XDG_CURRENT_DESKTOP: 'gamescope' })).toBe(false)
  expect(onDesktop({ XDG_CURRENT_DESKTOP: 'KDE', GAMESCOPE_WAYLAND_DISPLAY: 'gamescope-0' })).toBe(false)
  expect(onDesktop({})).toBe(false)
})

test('on a desktop the window hides for a game and is back when it closes', async () => {
  const game = opened()
  stepAside(game.closed, true)
  expect(visible).toBe(true)
  await vi.advanceTimersByTimeAsync(1500)
  expect(visible).toBe(false)
  game.close()
  await vi.advanceTimersByTimeAsync(0)
  expect(visible).toBe(true)
})

test('a game that fails at once never hides it, and nor does Gaming Mode', async () => {
  stepAside(Promise.reject(new Error('not there')), true)
  await vi.advanceTimersByTimeAsync(3000)
  expect(visible).toBe(true)
  stepAside(new Promise(() => undefined), false)
  await vi.advanceTimersByTimeAsync(3000)
  expect(visible).toBe(true)
})

test("an older game closing doesn't come back over a newer one, and it can be brought back by hand", async () => {
  const first = opened()
  const second = opened()
  stepAside(first.closed, true)
  await vi.advanceTimersByTimeAsync(1500)
  stepAside(second.closed, true)
  await vi.advanceTimersByTimeAsync(1500)
  first.close()
  await vi.advanceTimersByTimeAsync(0)
  expect(visible).toBe(false)
  stepBack()
  expect(visible).toBe(true)
})
