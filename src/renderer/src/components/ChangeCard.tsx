import { useEffect, useRef, useState } from 'react'
import type { AppChange } from '../../../shared/types'
import { focus } from '../input/focus'
import { play } from '../input/sounds'
import { toast } from './Toast'

// A change to pistonTV itself, in the conversation: what the top bar would be and what else it does, with Apply; once
// it's made, Undo (Henry 2026-12-27). Saying yes, or "put it back", does the same.

const STATE = { offered: 'Not applied yet', applied: 'Done', undone: 'Undone' }
/** Apply turns into Undo under the cursor: a second press of the same button this soon isn't meant for it. */
const SETTLE_MS = 900

export function ChangeCard({ change }: { change: AppChange }) {
  const [busy, setBusy] = useState(false)
  // Buttons on trial: Keep takes the cursor, so choosing it shows they still can, and the seconds left count down.
  const keepButton = useRef<HTMLButtonElement>(null)
  const [left, setLeft] = useState(0)
  const mainButton = useRef<HTMLButtonElement>(null)
  const { keepBy } = change
  useEffect(() => {
    if (!keepBy) return
    const count = (): void => setLeft(Math.max(0, Math.ceil((keepBy - Date.now()) / 1000)))
    count()
    if (keepButton.current) focus(keepButton.current)
    const timer = setInterval(count, 250)
    return () => {
      clearInterval(timer)
      // Keep goes, with the cursor on it: on to the button beside it.
      requestAnimationFrame(() => {
        if (mainButton.current && (!document.activeElement || document.activeElement === document.body)) focus(mainButton.current)
      })
    }
  }, [keepBy])
  const keep = (): void => void window.steamtv.claude.keepChange(change.id).then((why) => (why ? toast(why) : play('favorite')))
  const pressedAt = useRef(0)
  const press = async (): Promise<void> => {
    if (busy || Date.now() - pressedAt.current < SETTLE_MS) return
    pressedAt.current = Date.now()
    setBusy(true)
    const why = await (change.state === 'applied' ? window.steamtv.claude.undoChange(change.id) : window.steamtv.claude.applyChange(change.id)).catch(() => 'That didn’t work. Try again.')
    setBusy(false)
    pressedAt.current = Date.now()
    if (why) toast(why)
    else play('move')
  }
  return (
    <div className={`claude-draft claude-change${change.state === 'applied' ? ' saved' : change.state === 'undone' ? ' undone' : ''}`}>
      <span className="claude-draft-text">
        <span className="claude-draft-name display">{change.title}</span>
        <span className="claude-draft-about">{keepBy ? `Trying it: back as it was in ${left} seconds` : STATE[change.state]}</span>
      </span>
      {change.bar && (
        <div className="claude-change-bar" aria-label="The top bar">
          {change.bar.map((name) => (
            <span key={name} className="claude-change-tab">
              {name}
            </span>
          ))}
        </div>
      )}
      <div className="claude-change-lines">
        {change.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <div className="claude-draft-buttons">
        {keepBy && (
          <button ref={keepButton} className="claude-draft-btn claude-draft-main" tabIndex={-1} data-focusable="" onClick={keep}>
            Keep
          </button>
        )}
        <button ref={mainButton} className={`claude-draft-btn${keepBy ? '' : ' claude-draft-main'}`} tabIndex={-1} data-focusable="" onClick={() => void press()}>
          {keepBy ? 'Put back' : change.state === 'applied' ? 'Undo' : change.state === 'undone' ? 'Apply again' : 'Apply'}
        </button>
      </div>
    </div>
  )
}
