import { useEffect, useState } from 'react'
import type { HdrScreen } from '../../../shared/types'
import { toast } from './Toast'

// Settings → Library → HDR: HDR films shown in HDR by the movie player (main's media/hdr.ts).
// Turning it on fetches a small add-on first, so the switch waits for that.

/** What's in the way, if the screen isn't showing HDR now. */
const SCREEN_NOTES: Record<HdrScreen, string> = {
  on: '',
  off: 'HDR is switched off in SteamOS now: turn on Enable HDR in Steam’s Settings → Display.',
  none: 'Your TV isn’t offering HDR to this box now. On many TVs it’s a setting for each HDMI port.',
  unknown: ''
}

export function HdrSettings() {
  const [on, setOn] = useState<boolean | null>(null)
  const [screen, setScreen] = useState<HdrScreen>('unknown')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void window.steamtv.getSettings().then((settings) => setOn(settings.videoHdr))
    void window.steamtv.hdrScreen().then(setScreen)
  }, [])

  const toggle = (): void => {
    if (busy || on === null) return
    const next = !on
    setBusy(true)
    if (next) toast('Getting HDR ready. This can take a minute…')
    window.steamtv
      .setVideoHdr(next)
      .then(() => {
        setOn(next)
        if (next) toast('HDR is on for your own films and shows')
      })
      .catch(() => toast('Couldn’t get HDR ready. Check the internet connection and try again.'))
      .finally(() => setBusy(false))
  }

  return (
    <div className="settings-group">
      <h3 className="settings-heading display">HDR (experimental)</h3>
      <p className="settings-help">
        Shows your own HDR films in HDR, from your folders, Emby or Jellyfin. Dolby Vision films play too, but not in Dolby Vision. It doesn’t change Netflix and the other
        streaming websites. {SCREEN_NOTES[screen]}
      </p>
      <div className="setting-list">
        {on !== null && (
          <button className={`setting-row${on ? ' on' : ''}`} tabIndex={-1} role="switch" aria-checked={on} aria-label="Play HDR films in HDR" data-focusable="" data-select-sound="move" onClick={toggle}>
            <span className="toggle" aria-hidden="true">
              <span className="toggle-knob" />
            </span>
            <span className="setting-name display">{busy && !on ? 'Getting HDR ready…' : 'Play HDR films in HDR'}</span>
          </button>
        )}
      </div>
    </div>
  )
}
