import { useRef, useState } from 'react'
import type { AppChange } from '../../../shared/types'
import { play } from '../input/sounds'
import { toast } from './Toast'

// A change to pistonTV itself, in the conversation: what the top bar would be and what else it does, with Apply; once
// it's made, Undo (Henry 2026-12-27). Saying yes, or "put it back", does the same.

const STATE = { offered: 'Not applied yet', applied: 'Done', undone: 'Undone' }
/** Apply turns into Undo under the cursor: a second press of the same button this soon isn't meant for it. */
const SETTLE_MS = 900

export function ChangeCard({ change }: { change: AppChange }) {
  const [busy, setBusy] = useState(false)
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
        <span className="claude-draft-about">{STATE[change.state]}</span>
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
        <button className="claude-draft-btn claude-draft-main" tabIndex={-1} data-focusable="" onClick={() => void press()}>
          {change.state === 'applied' ? 'Undo' : change.state === 'undone' ? 'Apply again' : 'Apply'}
        </button>
      </div>
    </div>
  )
}
