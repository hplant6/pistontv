import { useEffect, useState } from 'react'
import { onOverlay, type OverlayState } from '../launch'
import { PistonLoader } from './PistonLoader'

function label(state: OverlayState): string {
  if (state.mode === 'launching') return `Launching ${state.name ?? ''}`.trim()
  return state.name ? `Closing ${state.name}` : 'Closing…'
}

export function LaunchOverlay() {
  const [state, setState] = useState<OverlayState | null>(null)
  // Keep the last text through the fade-out.
  const [text, setText] = useState('')

  useEffect(
    () =>
      onOverlay((next) => {
        setState(next)
        if (next) setText(label(next))
      }),
    []
  )

  return (
    <div className={`launch-overlay${state ? ' visible' : ''}`}>
      {state && <PistonLoader height={170} />}
      <div className="launch-label display">{text}</div>
    </div>
  )
}
