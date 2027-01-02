import type { BrowserWindow } from 'electron'

// In Desktop Mode, pistonTV fills the screen and the desktop doesn't let a program take over by itself, so a
// game it opened could run unseen behind it. There, pistonTV's window hides once something's been opened, and
// is back when that closes. Gaming Mode puts the newest window in front itself; where that fails, gameFront.ts
// has pistonTV step aside there too.

/** Long enough for the "Launching" animation to show; most windows take longer than this to open. */
const HIDE_AFTER_MS = 1200

/** Whether this is an ordinary desktop (KDE, GNOME) rather than Gaming Mode, from the session's environment. */
export function onDesktop(env: NodeJS.ProcessEnv = process.env): boolean {
  const desktop = env.XDG_CURRENT_DESKTOP ?? ''
  return process.platform === 'linux' && !!desktop && !/gamescope/i.test(desktop) && !env.GAMESCOPE_WAYLAND_DISPLAY
}

type Window = Pick<BrowserWindow, 'hide' | 'show' | 'focus' | 'isVisible' | 'isDestroyed'>

let windowOf: () => Window | null = () => null
/** The newest thing opened: an older one closing behind it doesn't bring pistonTV back over it. */
let latest = 0

/** Where the window to hide comes from (index.ts); without one, nothing ever hides. */
export function stepAsideWith(window: () => Window | null): void {
  windowOf = window
}

/** Brings pistonTV's window back if it had stepped aside. */
export function stepBack(): void {
  latest++
  const window = windowOf()
  if (!window || window.isDestroyed() || window.isVisible()) return
  // Hidden and shown, not minimised and restored: on Wayland a window can't restore itself.
  window.show()
  window.focus()
}

/** Gives the screen to something just opened, until `closed`. Does nothing where it isn't `needed`. */
export function stepAside(closed: Promise<unknown>, needed = onDesktop(), afterMs = HIDE_AFTER_MS): void {
  if (!needed) return
  const mine = ++latest
  const timer = setTimeout(() => {
    const window = windowOf()
    if (mine === latest && window && !window.isDestroyed()) window.hide()
  }, afterMs)
  const back = (): void => {
    clearTimeout(timer)
    if (mine === latest) stepBack()
  }
  closed.then(back, back)
}
