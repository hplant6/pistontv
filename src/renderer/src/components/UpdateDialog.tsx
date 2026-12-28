import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { UpdateState } from '../../../shared/types'
import { shouldOffer } from '../../../shared/updateOffer'
import { isFront } from '../front'
import { focus, useTrapClose } from '../input/focus'
import { idleMs, keptAwake, screensaverUp } from '../input/idle'
import { toast } from './Toast'

// A newer pistonTV: what changed in each release since this one, then Update now (download,
// swap in, restart), Later (asks again in three days) or Skip this version. Opens by itself
// when pistonTV is in front with nothing else open; Settings → General → Updates opens it any time.

/** Settings asks for the window (with the state it has). */
export const OPEN_UPDATE_EVENT = 'steamtv:open-update'

const FREE_CHECK_MS = 1000
/** Nothing pressed for this long first, so a press meant for the screen doesn't land on Update now. */
const QUIET_MS = 2000

/** pistonTV is on screen with nothing over it, nobody watching something or mid-press. */
function free(): boolean {
  return isFront() && !screensaverUp() && !keptAwake() && !document.querySelector('[data-focus-trap]') && idleMs() > QUIET_MS
}

type Phase = { kind: 'ready' } | { kind: 'downloading'; percent: number } | { kind: 'restarting' } | { kind: 'failed'; message: string }

export function UpdateDialog() {
  const [state, setState] = useState<UpdateState | null>(null)
  const [open, setOpen] = useState(false)
  /** One was found, and its window hasn't opened yet: waiting for pistonTV to be free. */
  const [waiting, setWaiting] = useState(false)

  useEffect(() => {
    const offer = (next: UpdateState): void => {
      if (shouldOffer(next, Date.now())) setWaiting(true)
    }
    // One found before this window loaded counts too.
    window.steamtv.updates.get().then(offer)
    const off = window.steamtv.updates.onAvailable(offer)
    const fromSettings = (event: Event): void => {
      setState((event as CustomEvent<UpdateState>).detail)
      setOpen(true)
    }
    window.addEventListener(OPEN_UPDATE_EVENT, fromSettings)
    return () => {
      off()
      window.removeEventListener(OPEN_UPDATE_EVENT, fromSettings)
    }
  }, [])

  // Looked for rather than waited for: a film, a window or the screensaver closing has no event of its own.
  useEffect(() => {
    if (!waiting || open) return
    let stopped = false
    const timer = setInterval(async () => {
      if (!free()) return
      // As it is now: it may have been put off since, or a newer one found.
      const next = await window.steamtv.updates.get()
      if (stopped || !free()) return
      setWaiting(false)
      if (!shouldOffer(next, Date.now())) return
      setState(next)
      setOpen(true)
    }, FREE_CHECK_MS)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [waiting, open])

  const close = useCallback(() => {
    // Answered: a check that ended while it was open doesn't open it again.
    setWaiting(false)
    setOpen(false)
  }, [])

  if (!open || !state?.update) return null
  return <Update state={state} onClose={close} />
}

function Update({ state, onClose }: { state: UpdateState; onClose: () => void }) {
  const update = state.update!
  const panel = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<Phase>({ kind: 'ready' })
  const busy = phase.kind === 'downloading' || phase.kind === 'restarting'

  const later = useCallback(() => {
    if (busy) return
    window.steamtv.updates.later(update.version)
    onClose()
  }, [busy, update.version, onClose])

  const skip = (): void => {
    window.steamtv.updates.dismiss(update.version)
    onClose()
    toast(`Skipped ${update.version}. It's still in Settings → General → Updates`)
  }

  useTrapClose(later)

  useEffect(() => window.steamtv.updates.onProgress((percent) => setPhase({ kind: 'downloading', percent })), [])

  // The cursor starts on Update now.
  useEffect(() => {
    const button = panel.current?.querySelector<HTMLElement>('.update-buttons [data-focusable]')
    if (button) focus(button)
  }, [])

  const install = (): void => {
    setPhase({ kind: 'downloading', percent: 0 })
    window.steamtv.updates.install().then((err) => {
      if (err) {
        setPhase({ kind: 'failed', message: err })
        toast(`Couldn't update: ${err}`)
      } else setPhase({ kind: 'restarting' })
    })
  }

  const status =
    phase.kind === 'downloading'
      ? `Downloading… ${phase.percent}%`
      : phase.kind === 'restarting'
        ? 'Restarting pistonTV…'
        : phase.kind === 'failed'
          ? `Couldn't update: ${phase.message}`
          : `You have ${update.current}. The download is ${Math.round(update.size / 1e6)} MB. Later asks again in three days.`

  return (
    <div className="dialog-backdrop">
      <div className="dialog-panel update-panel" ref={panel} data-focus-trap="">
        <h2 className="section-label display">pistonTV {update.version} is out</h2>
        <div className="update-notes">
          {update.notes.map((release) => (
            <section
              key={release.version}
              className="update-release"
              tabIndex={-1}
              data-focusable=""
              // Moving through the releases scrolls the notes along.
              onFocus={(event) => event.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
            >
              <h3 className="update-version display">
                {release.version}
                {release.date && <span className="update-date">{new Date(release.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>}
              </h3>
              <Notes text={release.body} />
            </section>
          ))}
        </div>
        <p className="dialog-message update-status">{status}</p>
        <div className="update-buttons">
          <button className="dialog-button display" tabIndex={-1} data-focusable="" disabled={busy} onClick={install}>
            {phase.kind === 'failed' ? 'Try again' : 'Update now'}
          </button>
          <button className="dialog-button display" tabIndex={-1} data-focusable="" data-select-sound="move" disabled={busy} onClick={later}>
            Later
          </button>
          <button className="dialog-button display" tabIndex={-1} data-focusable="" data-select-sound="move" disabled={busy} onClick={skip}>
            Skip this version
          </button>
        </div>
      </div>
    </div>
  )
}

/** Release notes as written in CHANGELOG.md: "### " headings, "- " points, paragraphs, **bold** and `code`. */
function Notes({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let points: string[] = []
  const flush = (): void => {
    if (points.length) blocks.push(<ul key={blocks.length}>{points.map((p, i) => <li key={i}>{inline(p)}</li>)}</ul>)
    points = []
  }
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trim()
    if (/^[-*] /.test(line)) points.push(line.slice(2))
    else if (/^\s{2,}\S/.test(raw) && points.length) points[points.length - 1] += ' ' + line
    else {
      flush()
      if (line.startsWith('#')) blocks.push(<h4 key={blocks.length}>{inline(line.replace(/^#+\s*/, ''))}</h4>)
      else if (line) blocks.push(<p key={blocks.length}>{inline(line)}</p>)
    }
  }
  flush()
  return <div className="update-body">{blocks.length ? blocks : <p>No notes for this release.</p>}</div>
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) =>
    part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part
  )
}
