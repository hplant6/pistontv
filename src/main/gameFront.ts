import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { STEAMTV_APPID } from './hotkey'
import { stepAside } from './stepAside'

// In Gaming Mode, a game pistonTV opened should come in front by itself: gamescope shows the newest window
// of the app in front. But gamescope can be told to hold one window there (GAMESCOPECTRL_BASELAYER_WINDOW,
// which Steam's menu uses to switch between an app's windows). With pistonTV's own window held, every game
// then runs unseen behind it until it's picked in Steam's menu (reproduced on the TV box, 2027-01-01).
// So a launch is watched, and if its window stays behind, pistonTV's hides until the game closes: gamescope
// can't hold a window that isn't there, whatever was holding it.

const LOOK_MS = 1000
/** After this long, looks are rarer: most games are up, but some open another window later. */
const EARLY_MS = 60_000
const LATE_LOOK_MS = 4000
/** Looks a window gets to come in front by itself. */
const PATIENCE = 2

export interface Listed {
  id: number
  appid: number
  pid: number
}
export interface Screen {
  focused: number
  windows: Listed[]
}

/** From gamescope's properties; null outside Gaming Mode. */
export function readScreen(out: string): Screen | null {
  const focused = /^GAMESCOPE_FOCUSED_WINDOW\(CARDINAL\) = (\d+)/m.exec(out)
  const list = /^GAMESCOPE_FOCUSABLE_WINDOWS\(CARDINAL\) = ([\d, ]+)/m.exec(out)
  if (!focused || !list) return null
  const numbers = list[1].split(',').map(Number)
  const windows: Listed[] = []
  for (let i = 0; i + 2 < numbers.length; i += 3) windows.push({ id: numbers[i], appid: numbers[i + 1], pid: numbers[i + 2] })
  return { focused: Number(focused[1]), windows }
}

export type Step = { do: 'nothing' } | { do: 'hide'; window: Listed }

/** Decides, look by look, what a launch needs. Each window is dealt with once, so bringing pistonTV back by hand is never undone. */
export function frontWatch(own: { pid: number; appid: number }): (screen: Screen) => Step {
  /** Windows there before the game, or done with. */
  let settled: Set<number> | null = null
  const waited = new Map<number, number>()
  return (screen) => {
    if (!settled) {
      settled = new Set(screen.windows.map((window) => window.id))
      return { do: 'nothing' }
    }
    const front = screen.windows.find((window) => window.id === screen.focused)
    if (front?.pid !== own.pid) {
      // The game's in front (or Steam's menu is, which says nothing about the game).
      if (front?.appid === own.appid) for (const window of screen.windows) settled.add(window.id)
      return { do: 'nothing' }
    }
    for (const window of [...screen.windows].reverse()) {
      if (settled.has(window.id) || window.pid === own.pid || window.appid !== own.appid) continue
      const looks = (waited.get(window.id) ?? 0) + 1
      waited.set(window.id, looks)
      if (looks < PATIENCE) return { do: 'nothing' }
      settled.add(window.id)
      return { do: 'hide', window }
    }
    return { do: 'nothing' }
  }
}

function xprop(display: string, args: string[]): Promise<string> {
  return new Promise((resolve) => {
    execFile('xprop', args, { env: { ...process.env, DISPLAY: display }, timeout: 2000 }, (err, out) => resolve(err ? '' : out))
  })
}

const lookNow = async (): Promise<Screen | null> => readScreen(await xprop(':0', ['-root', 'GAMESCOPE_FOCUSED_WINDOW', 'GAMESCOPE_FOCUSABLE_WINDOWS']))

/** The windows there are, the front one starred: program (no titles), app id and pid. For the log and a problem report. */
export async function describeWindows(screen?: Screen | null): Promise<string> {
  const now = screen === undefined ? await lookNow() : screen
  if (!now) return 'not in Gaming Mode'
  const each = now.windows.map(async ({ id, appid, pid }) => {
    const program = (await readFile(`/proc/${pid}/comm`, 'utf8').catch(() => '?')).trim()
    return `${id === now.focused ? '*' : ''}${id} ${program} (app ${appid}, pid ${pid})`
  })
  return (await Promise.all(each)).join('; ')
}

let log = (line: string): void => console.log(`steamtv: ${line}`)
/** Where what's seen is written down (index.ts: the log a problem report carries). */
export function logGameFrontTo(to: (line: string) => void): void {
  log = to
}

/** Sees that what's just been opened comes in front, until it's `closed`. Does nothing outside Gaming Mode. */
export function bringGameForward(closed: Promise<unknown>): void {
  const appid = STEAMTV_APPID
  if (process.platform !== 'linux' || appid === null) return
  const next = frontWatch({ pid: process.pid, appid })
  const began = Date.now()
  let over = false
  let seen = ''
  const end = (): void => void (over = true)
  closed.then(end, end)
  const look = async (): Promise<void> => {
    const screen = await lookNow()
    if (over || !screen) return
    const windows = JSON.stringify(screen)
    if (windows !== seen) log(`front: ${await describeWindows(screen)}`)
    seen = windows
    const step = next(screen)
    if (step.do === 'hide') {
      log(`front: window ${step.window.id} (app ${step.window.appid}) is still behind pistonTV; hiding pistonTV until it closes`)
      stepAside(closed, true, 0)
    }
  }
  const again = async (): Promise<void> => {
    if (over) return
    await look().catch((err) => log(`front: ${err}`))
    setTimeout(() => void again(), Date.now() - began < EARLY_MS ? LOOK_MS : LATE_LOOK_MS)
  }
  void again()
}
