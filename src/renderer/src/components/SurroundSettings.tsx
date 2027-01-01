import { useEffect, useState } from 'react'
import type { SurroundState } from '../../../shared/types'
import { toast } from './Toast'

// Settings → Audio → Surround sound: the TV's sound sent as 5.1 rather than stereo (main's surround.ts).

export function SurroundSettings() {
  const [state, setState] = useState<SurroundState | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => void window.steamtv.surround.get().then(setState), [])

  const toggle = (): void => {
    if (busy) return
    const on = state !== 'on'
    setBusy(true)
    window.steamtv.surround
      .set(on)
      .then((now) => {
        setState(now)
        if (now !== (on ? 'on' : 'off')) toast('Couldn’t change the sound on this TV')
      })
      .catch(() => toast('Couldn’t change the sound on this TV'))
      .finally(() => setBusy(false))
  }

  return (
    <div className="settings-group">
      <h3 className="settings-heading display">Surround sound (experimental)</h3>
      <p className="settings-help">
        Sends 5.1 sound to your TV or sound system instead of stereo, for games and for your own films with DTS or Dolby sound. pistonTV turns the DTS or Dolby into 5.1 itself, so
        a receiver shows PCM or Multichannel, not DTS. Voices too quiet or missing? Your TV may not pass 5.1 on: switch it off again.
      </p>
      <div className="setting-list">
        {state === 'none' && <p className="settings-help">Your TV isn’t offering 5.1 to this box now.</p>}
        {(state === 'on' || state === 'off') && (
          <button className={`setting-row${state === 'on' ? ' on' : ''}`} tabIndex={-1} role="switch" aria-checked={state === 'on'} aria-label="5.1 surround sound" data-focusable="" data-select-sound="move" onClick={toggle}>
            <span className="toggle" aria-hidden="true">
              <span className="toggle-knob" />
            </span>
            <span className="setting-name display">5.1 surround sound</span>
          </button>
        )}
      </div>
    </div>
  )
}
