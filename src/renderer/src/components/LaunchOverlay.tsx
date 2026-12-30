import { useEffect, useRef, useState } from 'react'
import { onOverlay, type OverlayState } from '../launch'
import { useInk } from '../theme'
import { PistonLoader } from './PistonLoader'
import { SignalPrompt } from './SignalPrompt'
import { HoloConsole } from './HoloConsole'
import { ToyRays } from './ToyParts'

function label(state: OverlayState): string {
  if (state.mode === 'launching') return `Launching ${state.name ?? ''}`.trim()
  return state.name ? `Closing ${state.name}` : 'Closing…'
}

export function LaunchOverlay() {
  const [state, setState] = useState<OverlayState | null>(null)
  // Keep the last text through the fade-out.
  const [text, setText] = useState('')
  const ink = useInk()
  const signal = !!ink?.signal
  const last = useRef<OverlayState | null>(null)
  if (state) last.current = state

  useEffect(
    () =>
      onOverlay((next) => {
        setState(next)
        if (next) setText(label(next))
      }),
    []
  )

  if (signal)
    return (
      <div className={`launch-overlay${state ? ' visible' : ''}`}>
        {last.current && <SignalPrompt key={`${last.current.mode}:${last.current.name}`} place={last.current.place} command={last.current.mode === 'launching' ? 'play' : 'close'} name={last.current.name} />}
      </div>
    )
  if (ink?.iron || ink?.toy)
    return (
      <div className={`launch-overlay${state ? ' visible' : ''}`}>
        {ink.toy && <ToyRays x={960} y={470} />}
        {state && <HoloConsole tab={state.place} most={ink.toy ? 0.95 : undefined} className={ink.toy ? 'toy-launch' : 'iron-launch'} />}
        <div className="launch-label display">{text}</div>
      </div>
    )
  return (
    <div className={`launch-overlay${state ? ' visible' : ''}`}>
      {state && <PistonLoader height={170} />}
      <div className="launch-label display">{text}</div>
    </div>
  )
}
