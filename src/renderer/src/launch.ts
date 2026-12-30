import type { LaunchKind, RecentItem } from '../../shared/types'
import { toast } from './components/Toast'

// The launch overlay: "Launching X" while Steam brings an app up, and "Closing X"
// while Select + Start shuts one down.

// Steam takes a few seconds to bring an app up. Until it does (our window loses
// focus) or this long passes, further launches are ignored, so a second press
// while waiting doesn't send a second launch.
const LAUNCH_TIMEOUT = 15000

export interface OverlayState {
  mode: 'launching' | 'closing'
  /** What's launching or closing, when known. */
  name?: string
  /** Its system, or 'apps'. */
  place?: string
}

type Listener = (state: OverlayState | null) => void

let state: OverlayState | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<Listener>()

function set(next: OverlayState | null): void {
  state = next
  clearTimeout(timer)
  if (next?.mode === 'launching') timer = setTimeout(() => set(null), LAUNCH_TIMEOUT)
  for (const listener of listeners) listener(next)
}

// The app has come up in front of us.
window.addEventListener('blur', () => {
  if (state?.mode === 'launching') set(null)
})

window.steamtv.onClosing(({ active, name }) => set(active ? { mode: 'closing', name } : null))

// It gave up without ever coming up in front of us.
window.steamtv.onTrouble(() => {
  if (state?.mode === 'launching') set(null)
})

/** Calls back with what the overlay should show, or null; returns an unsubscribe. */
export function onOverlay(listener: Listener): () => void {
  listeners.add(listener)
  listener(state)
  return () => listeners.delete(listener)
}

export function startLaunch(kind: LaunchKind, id: string, name: string, unavailable: string, place?: string): void {
  if (state) return
  set({ mode: 'launching', name, place: place ?? (kind === 'app' ? 'apps' : undefined) })
  window.steamtv.launch(kind, id, name).then((ok) => {
    if (ok) return
    set(null)
    toast(unavailable)
  })
}

/** Sent when Steam's install window is asked for: the Steam tab watches for the download to start. */
export const INSTALL_STARTED_EVENT = 'steamtv:install-started'

/** Steam's install window for a game owned but not on the box. */
export function installGame(id: string, title: string): void {
  window.steamtv.game
    .install(id)
    .then(() => {
      toast(`Steam is opening ${title}’s install`)
      window.dispatchEvent(new Event(INSTALL_STARTED_EVENT))
    })
    .catch(() => toast(`Couldn’t open Steam to install ${title}`))
}

/** A on a game card: play it, or install it (not on the box), or say it's still downloading. */
export function openGame(item: RecentItem): void {
  if (item.installing !== undefined) toast(`${item.title} is still downloading (${Math.round(item.installing * 100)}%)`)
  else if (item.notInstalled) installGame(item.id, item.title)
  else startLaunch('recent', item.id, item.title, `Can't launch ${item.title}`, item.platform)
}
