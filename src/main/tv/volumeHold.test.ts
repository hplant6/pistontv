import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { volumeHold } from './volumeHold'

describe('the TV’s volume on a controller', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  const start = (button: number | null = 8) => {
    const steps: number[] = []
    return { steps, hold: volumeHold(() => button, (d) => steps.push(d)) }
  }
  const select = new Set([8])

  it('steps once for a press, and again while held', () => {
    const { steps, hold } = start()
    hold.update('pad', select, null)
    expect(hold.holding()).toBe(true)
    hold.update('pad', select, 'up')
    expect(steps).toEqual([1])
    vi.advanceTimersByTime(700)
    // At once, then at 400, 550 and 700 ms.
    expect(steps).toEqual([1, 1, 1, 1])
    hold.update('pad', select, null)
    vi.advanceTimersByTime(2000)
    expect(steps.length).toBe(4)
    hold.update('pad', select, 'down')
    expect(steps.at(-1)).toBe(-1)
  })
  it('counts a controller and Steam’s copy of it once', () => {
    const { steps, hold } = start()
    for (const pad of ['real', 'copy']) hold.update(pad, select, 'up')
    for (const pad of ['real', 'copy']) hold.update(pad, select, null)
    expect(steps).toEqual([1])
  })
  it('leaves the D-pad alone without the button, sideways, and when off', () => {
    const { steps, hold } = start()
    hold.update('pad', new Set(), 'up')
    hold.update('pad', select, 'left')
    expect(steps).toEqual([])
    const off = start(null)
    off.hold.update('pad', select, 'up')
    expect(off.steps).toEqual([])
    expect(off.hold.holding()).toBe(false)
  })
  it('stops when the controller goes away', () => {
    const { steps, hold } = start()
    hold.update('pad', select, 'down')
    hold.gone('pad')
    vi.advanceTimersByTime(2000)
    expect(steps).toEqual([-1])
  })
})
