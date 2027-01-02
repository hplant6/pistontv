import { expect, test, vi } from 'vitest'
vi.mock('electron', () => ({ app: { getPath: () => '/tmp' }, powerMonitor: { on: () => undefined } }))
const { frontWatch, readScreen } = await import('./gameFront')

const OWN = { pid: 100, appid: 4159378748 }
const tv = { id: 1, appid: OWN.appid, pid: 100 }
const steam = { id: 2, appid: 769, pid: 50 }
const looks = (watch: ReturnType<typeof frontWatch>, screen: Parameters<typeof watch>[0], n: number): string[] => Array.from({ length: n }, () => watch(screen).do)

test('reads what gamescope says is on screen', () => {
  expect(readScreen('GAMESCOPE_FOCUSED_WINDOW(CARDINAL) = 1\nGAMESCOPE_FOCUSABLE_WINDOWS(CARDINAL) = 1, 4159378748, 100, 2, 769, 50\n')).toEqual({ focused: 1, windows: [tv, steam] })
  expect(readScreen('GAMESCOPE_FOCUSED_WINDOW:  not found.\n')).toBeNull()
})

test("a game that comes in front by itself is left alone, and so is pistonTV when it's brought back over it", () => {
  const watch = frontWatch(OWN)
  const game = { id: 3, appid: OWN.appid, pid: 200 }
  watch({ focused: 1, windows: [tv, steam] })
  expect(looks(watch, { focused: 3, windows: [tv, steam, game] }, 3)).toEqual(['nothing', 'nothing', 'nothing'])
  expect(new Set(looks(watch, { focused: 1, windows: [tv, steam, game] }, 20))).toEqual(new Set(['nothing']))
})

test('a game behind a held pistonTV comes forward at the second look', () => {
  const watch = frontWatch(OWN)
  watch({ focused: 1, windows: [tv, steam] })
  expect(looks(watch, { focused: 1, windows: [steam, { id: 3, appid: OWN.appid, pid: 200 }, tv] }, 4)).toEqual(['nothing', 'hide', 'nothing', 'nothing'])
})

test('a second window later (the game, after the emulator) is seen to as well', () => {
  const watch = frontWatch(OWN)
  const main = { id: 3, appid: OWN.appid, pid: 200 }
  watch({ focused: 1, windows: [tv] })
  watch({ focused: 3, windows: [tv, main] })
  expect(looks(watch, { focused: 1, windows: [tv, main, { id: 4, appid: OWN.appid, pid: 201 }] }, 2)).toEqual(['nothing', 'hide'])
})

test("other apps' windows, and ones there before, are never touched", () => {
  const watch = frontWatch(OWN)
  const old = { id: 9, appid: OWN.appid, pid: 90 }
  watch({ focused: 1, windows: [tv, old] })
  expect(new Set(looks(watch, { focused: 1, windows: [tv, old, steam, { id: 5, appid: 440, pid: 300 }] }, 12))).toEqual(new Set(['nothing']))
  // Steam's menu in front of everything counts as neither.
  const game = { id: 3, appid: OWN.appid, pid: 200 }
  expect(looks(watch, { focused: 2, windows: [tv, old, steam, game] }, 2)).toEqual(['nothing', 'nothing'])
  expect(looks(watch, { focused: 1, windows: [tv, old, steam, game] }, 2)).toEqual(['nothing', 'hide'])
})
