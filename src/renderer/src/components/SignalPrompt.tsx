import { useEffect, useState } from 'react'

/** Letters a second. */
const TYPED = 45

/** The Signal theme's way of opening and closing a game: the command for it typed at a prompt, in the folder it's in. */
export function SignalPrompt({ place, command, name }: { place?: string; command: string; name?: string }) {
  const line = name ? `${command} "${name}"` : command
  const [typed, setTyped] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? line.length : 0))
  useEffect(() => {
    if (typed >= line.length) return
    const timer = setTimeout(() => setTyped(typed + 1), 1000 / TYPED)
    return () => clearTimeout(timer)
  }, [typed, line])
  return (
    <p className="signal-prompt" aria-label={line}>
      <span className="signal-prompt-place">{`~${place ? `/${place}` : ''} $ `}</span>
      {line.slice(0, typed)}
      <span className={`signal-cursor${typed >= line.length ? ' waiting' : ''}`} />
    </p>
  )
}
