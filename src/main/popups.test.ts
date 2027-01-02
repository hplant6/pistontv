import { expect, test, vi } from 'vitest'
import { focusedWindow, isPopup, popupControl, stickSpeed, type FocusedWindow } from './popups'
import type { PadEvents } from './media/padInput'

const APP = 3000000001
// ":1" as gamescope writes it: text stored as numbers.
const props = (window: number, app: number): string =>
  `GAMESCOPE_FOCUSED_WINDOW(CARDINAL) = ${window}\nGAMESCOPE_FOCUSED_APP(CARDINAL) = ${app}\nGAMESCOPE_FOCUS_DISPLAY(CARDINAL) = 12602, 0, 0\nGAMESCOPE_FOCUSABLE_WINDOWS(CARDINAL) = 41, ${APP}, 900, 42, ${APP}, 950, 43, 570, 960\n`

test("the window in front is found only when it's from what pistonTV opened, and has the input", () => {
  expect(focusedWindow(props(42, APP), APP)).toEqual({ id: 42, display: ':1', pid: 950 })
  // Steam's menu is over it; a Steam game's own window; nothing known.
  expect(focusedWindow(props(42, 769), APP)).toBeNull()
  expect(focusedWindow(props(43, APP), APP)).toBeNull()
  expect(focusedWindow('GAMESCOPE_FOCUSED_WINDOW:  not found.\n', APP)).toBeNull()
})

test('a pop-up is told from a game', () => {
  const window = (type: string, state: string, parent: string): string => `_NET_WM_WINDOW_TYPE${type}\n_NET_WM_STATE${state}\nWM_TRANSIENT_FOR${parent}\n`
  const none = ':  not found.'
  expect(isPopup(window('(ATOM) = _NET_WM_WINDOW_TYPE_DIALOG, _NET_WM_WINDOW_TYPE_NORMAL', none, none))).toBe(true)
  expect(isPopup(window('(ATOM) = _NET_WM_WINDOW_TYPE_NORMAL', none, '(WINDOW): window id # 0x1c00007'))).toBe(true)
  expect(isPopup(window('(ATOM) = _NET_WM_WINDOW_TYPE_NORMAL', '(ATOM) = _NET_WM_STATE_MODAL', none))).toBe(true)
  expect(isPopup(window('(ATOM) = _NET_WM_WINDOW_TYPE_NORMAL', none, none))).toBe(false)
  expect(isPopup(window('(ATOM) = _NET_WM_WINDOW_TYPE_NORMAL', none, '(WINDOW): window id # 0x0'))).toBe(false)
  expect(isPopup(window('(ATOM) = _NET_WM_WINDOW_TYPE_DIALOG', '(ATOM) = _NET_WM_STATE_FULLSCREEN', none))).toBe(false)
  expect(isPopup('')).toBe(false)
})

test('the stick moves the pointer gently near the middle, and not at rest', () => {
  expect(stickSpeed(0.1, -0.1)).toEqual([0, 0])
  const [slow] = stickSpeed(0.5, 0)
  const [fast] = stickSpeed(1, 0)
  expect(slow).toBeGreaterThan(0)
  expect(fast).toBeGreaterThan(slow * 3)
  expect(stickSpeed(0, -1)[1]).toBe(-fast)
})

test('the controller works a pop-up with a pointer, and never what comes after it', async () => {
  vi.useFakeTimers()
  const popup: FocusedWindow = { id: 42, display: ':1', pid: 950, width: 3840, height: 2160 }
  let front: FocusedWindow | null = null
  let pad: PadEvents | null = null
  const did: string[] = []
  let [x, y] = [0, 0]
  const control = popupControl({
    look: async () => front,
    pointer: () => ({
      at: (...to) => void ([x, y] = to),
      move: (dx, dy) => void ([x, y] = [x + dx, y + dy]),
      click: () => void did.push('click'),
      escape: () => void did.push('escape'),
      stop: () => void did.push('stop')
    }),
    pads: (events) => {
      pad = events
      return () => (pad = null)
    },
    log: () => undefined
  })
  const tap = async (button: number): Promise<void> => {
    ;(pad as PadEvents | null)?.button(button)
    await vi.advanceTimersByTimeAsync(1)
  }
  // A game in front: the controller isn't even read.
  await control.look()
  expect(pad).toBeNull()

  front = popup
  await control.look()
  expect([x, y]).toEqual([1920, 1080])
  await tap(0) // still held from starting the game
  expect(did).toEqual([])
  await vi.advanceTimersByTimeAsync(500)
  const events = pad as unknown as PadEvents
  events.held!('right')
  await vi.advanceTimersByTimeAsync(200)
  events.held!(null)
  expect(x).toBeGreaterThan(1960)
  expect(y).toBe(1080)
  // The pad and Steam's copy of it: no faster for there being two.
  const before = y
  events.stick!(0, 1, 'a')
  await vi.advanceTimersByTimeAsync(160)
  const one = y - before
  events.stick!(0, 1, 'b')
  await vi.advanceTimersByTimeAsync(160)
  expect(y - before).toBeCloseTo(one * 2, 0)
  events.stick!(0, 0, 'a')
  events.stick!(0, 0, 'b')
  const rest = y
  await vi.advanceTimersByTimeAsync(200)
  expect(y).toBe(rest)
  await tap(0)
  await tap(3) // Y does nothing
  await tap(1)
  expect(did).toEqual(['click', 'escape'])

  // It closed, and the next look hasn't come round yet: the press must not reach the game.
  front = null
  await tap(0)
  expect(did).toEqual(['click', 'escape'])
  await control.look()
  expect(pad).toBeNull()
  expect(did.at(-1)).toBe('stop')
  vi.useRealTimers()
})
