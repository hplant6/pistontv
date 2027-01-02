import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { readKeys } from './evdev'
import { STEAMTV_APPID } from './hotkey'
import { readPads, type PadDirection, type PadEvents } from './media/padInput'
import { makePointer, type Pointer } from './pointer'
import { remoteKeyboards } from './remoteKeys'

// An emulator's own pop-ups (an update to install, a missing file) are desktop windows that want a
// mouse, so a controller could do nothing with one. While such a window is in front, a controller or a
// remote works it with a pointer (pointer.ts): the left stick, the D-pad or the remote's arrows move it,
// A (OK) clicks, B (Back) is Escape. Not by keys: Ryujinx's ignore Tab, and Shift+Tab is Steam's own.
//
// Only windows of what pistonTV opened itself, never a Steam game's. And only real pop-ups: a game in
// front gets none of it, so the window is looked at again before every press (Escape stops some emulators).

/** A pop-up's first moments take no presses: it can appear under a button already being tapped. */
const SETTLE_MS = 400
const LOOK_MS = 700

export interface FocusedWindow {
  id: number
  /** The X display it's on (gamescope runs more than one). */
  display: string
  pid: number
  /** Its size, once it's known to be a pop-up. */
  width?: number
  height?: number
}

const number = (out: string, name: string): number | null => {
  const match = new RegExp(`^${name}\\(CARDINAL\\) = (\\d+)`, 'm').exec(out)
  return match ? Number(match[1]) : null
}

/** From gamescope's properties: the window in front, if `appid` has both the screen and the input (Steam's menu isn't open over it). */
export function focusedWindow(out: string, appid: number): FocusedWindow | null {
  const id = number(out, 'GAMESCOPE_FOCUSED_WINDOW')
  if (!id || number(out, 'GAMESCOPE_FOCUSED_APP') !== appid) return null
  const windows = (/^GAMESCOPE_FOCUSABLE_WINDOWS\(CARDINAL\) = ([\d, ]+)/m.exec(out)?.[1] ?? '').split(',').map(Number)
  // The display's name (":1") is text written as numbers: its first two letters are in the first one.
  const text = number(out, 'GAMESCOPE_FOCUS_DISPLAY') ?? 0
  const name = String.fromCharCode(text & 255, (text >> 8) & 255)
  for (let i = 0; i + 2 < windows.length; i += 3) {
    if (windows[i] === id && windows[i + 1] === appid) return { id, display: /^:\d$/.test(name) ? name : ':0', pid: windows[i + 2] }
  }
  return null
}

/** From a window's own properties: whether it's a pop-up rather than a game's or a program's main window. */
export function isPopup(out: string): boolean {
  const line = (name: string): string => new RegExp(`^${name}.*$`, 'm').exec(out)?.[0] ?? ''
  const state = line('_NET_WM_STATE\\(')
  if (state.includes('_FULLSCREEN')) return false
  return line('_NET_WM_WINDOW_TYPE\\(').includes('_TYPE_DIALOG') || state.includes('_MODAL') || /window id # 0x0*[1-9a-f]/i.test(line('WM_TRANSIENT_FOR\\('))
}

const TICK_MS = 16
/** How fast the pointer goes, in window widths a second: the stick right over, and the D-pad at first and once held. */
const STICK_SPEED = 0.35
const PAD_SPEED = 0.1
const PAD_SPEED_HELD = 0.3
const PAD_HELD_MS = 600
/** A stick nearer the middle than this is let go. */
const DEAD_ZONE = 0.2

const WAYS: Record<PadDirection, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }

/** The pointer's speed for a stick at x, y: none near the middle, then gently up to full. */
export function stickSpeed(x: number, y: number): [number, number] {
  const far = Math.min(1, Math.hypot(x, y))
  if (far < DEAD_ZONE) return [0, 0]
  const speed = ((far - DEAD_ZONE) / (1 - DEAD_ZONE)) ** 2 * STICK_SPEED
  return [(x / far) * speed, (y / far) * speed]
}

/** A remote's keys, as a controller's: arrows, OK (or Enter) and Back. */
const REMOTE_WAYS: Record<number, PadDirection> = { 103: 'up', 108: 'down', 105: 'left', 106: 'right' }
const REMOTE_BUTTONS: Record<number, number> = { 28: 0, 96: 0, 353: 0, 1: 1, 14: 1, 158: 1 }

/** Reads controllers and remotes together until stopped. */
function readAll(events: PadEvents, log: (line: string) => void): () => void {
  const stops = [readPads(events, log)]
  let stopped = false
  void readFile('/proc/bus/input/devices', 'utf8')
    .catch(() => '')
    .then((devices) => {
      if (stopped) return
      for (const { path, remote } of remoteKeyboards(devices)) {
        if (!remote) continue
        const key = (code: number, value: number): void => {
          const way = REMOTE_WAYS[code]
          if (way && value !== 2) events.held?.(value ? way : null)
          const button = REMOTE_BUTTONS[code]
          if (button !== undefined && value === 1) events.button(button)
        }
        stops.push(readKeys(path, key, () => undefined))
      }
    })
  return () => {
    stopped = true
    for (const stop of stops) stop()
  }
}

function xprop(display: string, args: string[]): Promise<string> {
  return new Promise((resolve) => {
    execFile('xprop', args, { env: { ...process.env, DISPLAY: display }, timeout: 2000 }, (err, out) => resolve(err ? '' : out))
  })
}

const sizes = new Map<string, { width: number; height: number }>()
/** A window's size, asked once for each. */
async function sizeOf({ id, display }: FocusedWindow): Promise<{ width: number; height: number }> {
  const known = sizes.get(`${display} ${id}`)
  if (known) return known
  const out = await new Promise<string>((resolve) => {
    execFile('xwininfo', ['-id', String(id)], { env: { ...process.env, DISPLAY: display }, timeout: 2000 }, (err, text) => resolve(err ? '' : text))
  })
  const size = { width: Number(/Width: (\d+)/.exec(out)?.[1] ?? 1280), height: Number(/Height: (\d+)/.exec(out)?.[1] ?? 720) }
  sizes.clear()
  sizes.set(`${display} ${id}`, size)
  return size
}

/** The pop-up in front, or null. */
async function popupInFront(appid: number): Promise<FocusedWindow | null> {
  const window = focusedWindow(
    await xprop(':0', ['-root', 'GAMESCOPE_FOCUSED_WINDOW', 'GAMESCOPE_FOCUSED_APP', 'GAMESCOPE_FOCUS_DISPLAY', 'GAMESCOPE_FOCUSABLE_WINDOWS']),
    appid
  )
  if (!window || window.pid === process.pid) return null
  const about = await xprop(window.display, ['-id', String(window.id), '_NET_WM_WINDOW_TYPE', '_NET_WM_STATE', 'WM_TRANSIENT_FOR'])
  if (!isPopup(about)) return null
  return { ...window, ...(await sizeOf(window)) }
}

export interface PopupParts {
  look: () => Promise<FocusedWindow | null>
  pointer: () => Pointer
  pads: (events: PadEvents, log: (line: string) => void) => () => void
  log: (line: string) => void
}

/** Looks once for a pop-up each time it's called, and has the controller work the one that's there. */
export function popupControl(parts: PopupParts): { look: () => Promise<void>; stop: () => void } {
  let open: FocusedWindow | null = null
  let since = 0
  let stopPads: (() => void) | null = null
  let pointer: Pointer | null = null
  let pressing = false
  let held: PadDirection | null = null
  let heldSince = 0
  /** Each device's stick: Steam's copy of a pad says the same as the pad, so the furthest one counts. */
  const sticks = new Map<string, [number, number]>()
  let ticking: ReturnType<typeof setInterval> | undefined

  const stop = (): void => {
    stopPads?.()
    stopPads = null
    clearInterval(ticking)
    ticking = undefined
    pointer?.stop()
    pointer = null
    sticks.clear()
    held = null
    open = null
  }
  const tick = (): void => {
    if (!open || !pointer) return
    let [x, y] = [0, 0]
    for (const stick of sticks.values()) if (Math.hypot(...stick) > Math.hypot(x, y)) [x, y] = stick
    let [vx, vy] = stickSpeed(x, y)
    if (held) {
      const speed = Date.now() - heldSince > PAD_HELD_MS ? PAD_SPEED_HELD : PAD_SPEED
      vx = WAYS[held][0] * speed
      vy = WAYS[held][1] * speed
    }
    const step = ((open.width ?? 1280) * TICK_MS) / 1000
    if (vx || vy) pointer.move(vx * step, vy * step)
  }
  const press = async (button: number): Promise<void> => {
    // One at a time: a press waits for the last one's look, rather than landing on what comes after the pop-up.
    if ((button !== 0 && button !== 1) || !open || pressing || Date.now() - since < SETTLE_MS) return
    pressing = true
    try {
      const now = await parts.look()
      if (!open || now?.id !== open.id || now.display !== open.display) return
      parts.log(`pop-up: ${button === 0 ? 'click' : 'Escape'}`)
      if (button === 0) pointer?.click()
      else pointer?.escape()
    } finally {
      pressing = false
    }
  }
  return {
    stop,
    look: async () => {
      const found = await parts.look()
      if (found?.id === open?.id && found?.display === open?.display) return
      if (!found) {
        parts.log('pop-up: gone')
        return stop()
      }
      parts.log(`pop-up: window ${found.id} on ${found.display} (pid ${found.pid}, ${found.width}x${found.height}); a pointer works it`)
      open = found
      since = Date.now()
      pointer ??= parts.pointer()
      // The middle: pop-ups are drawn there, their buttons just below.
      pointer.at(Math.round((found.width ?? 1280) / 2), Math.round((found.height ?? 720) / 2))
      ticking ??= setInterval(tick, TICK_MS)
      stopPads ??= parts.pads(
        {
          button: (index) => void press(index),
          direction: () => undefined,
          held: (direction) => {
            held = direction
            heldSince = Date.now()
          },
          stick: (x, y, device) => void sticks.set(device, [x, y])
        },
        parts.log
      )
    }
  }
}

/** Watches for pop-ups while something other than pistonTV is in front (`away`). */
export function watchPopups(away: () => boolean, log: (line: string) => void): void {
  const appid = STEAMTV_APPID
  if (process.platform !== 'linux' || appid === null) return
  const control = popupControl({ look: () => popupInFront(appid), pointer: () => makePointer(log), pads: readAll, log })
  let looking = false
  setInterval(async () => {
    if (looking) return
    if (!away()) return control.stop()
    looking = true
    await control.look().catch((err) => log(`pop-up: ${err}`))
    looking = false
  }, LOOK_MS)
}
