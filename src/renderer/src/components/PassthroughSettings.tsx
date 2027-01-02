import { useEffect, useState } from 'react'
import type { PassthroughState } from '../../../shared/types'
import { toast } from './Toast'

// Settings → Audio → Passthrough: your own films' DTS and Dolby sent to the TV or receiver as they are (main's media/passthrough.ts).

export function PassthroughSettings() {
  const [takes, setTakes] = useState<PassthroughState | null>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    void window.steamtv.passthrough.get().then(setTakes)
    void window.steamtv.getSettings().then((settings) => setOn(settings.passthrough))
  }, [])

  const toggle = (): void => {
    const next = !on
    setOn(next)
    window.steamtv.passthrough.set(next).catch(() => {
      setOn(!next)
      toast('Couldn’t save that')
    })
  }

  return (
    <div className="settings-group">
      <h3 className="settings-heading display">Passthrough (experimental)</h3>
      <p className="settings-help">
        Sends the DTS or Dolby sound in your own films to your receiver, soundbar or TV untouched, so it does the decoding. While a film plays this way, use your TV or receiver’s remote
        for the volume. No sound, or a loud hiss? Switch it off again.
      </p>
      {Array.isArray(takes) && <p className="settings-help">Yours takes {takes.join(', ').replace(/, ([^,]*)$/, ' and $1')}. Other formats play as before.</p>}
      {takes === 'none' && <p className="settings-help">Your TV or receiver isn’t offering DTS or Dolby to this box now.</p>}
      {/* Still there while it's on and the receiver is off, so it can be switched off. */}
      {(Array.isArray(takes) || on) && (
        <div className="setting-list">
          <button className={`setting-row${on ? ' on' : ''}`} tabIndex={-1} role="switch" aria-checked={on} aria-label="Passthrough" data-focusable="" data-select-sound="move" onClick={toggle}>
            <span className="toggle" aria-hidden="true">
              <span className="toggle-knob" />
            </span>
            <span className="setting-name display">Passthrough</span>
          </button>
        </div>
      )}
    </div>
  )
}
