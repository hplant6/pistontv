import { afterEach, expect, it, vi } from 'vitest'
import { throttled } from './throttle'

afterEach(() => vi.useRealTimers())

it('runs at once, then no more than every so often, and never loses the last ask', () => {
  vi.useFakeTimers()
  const run = vi.fn()
  const ask = throttled(run, 4000)
  ask()
  expect(run).toHaveBeenCalledTimes(1)
  for (let i = 0; i < 10; i++) ask()
  expect(run).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(4000)
  expect(run).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(20_000)
  expect(run).toHaveBeenCalledTimes(2)
  ask()
  expect(run).toHaveBeenCalledTimes(3)
})
