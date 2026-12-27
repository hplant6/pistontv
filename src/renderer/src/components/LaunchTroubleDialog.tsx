import { useCallback, useEffect, useRef, useState } from 'react'
import type { LaunchTrouble } from '../../../shared/types'
import { useAssistant } from '../assistant'
import { focus, useTrapClose } from '../input/focus'
import { startLaunch } from '../launch'
import { askClaudeApp } from './ClaudeApp'

// A game that closed as it started (Henry 2026-12-27): said, rather than pistonTV just being back, with what's wrong
// when that's plain. Piston AI can look further, and only when it's asked to.

/** It waits this long for pistonTV to be in front with nothing open over it; later, it's old news. */
const WAIT_MS = 60_000

export function LaunchTroubleDialog() {
  const [trouble, setTrouble] = useState<(LaunchTrouble & { canAsk: boolean }) | null>(null)
  const pending = useRef<LaunchTrouble | null>(null)

  // Once pistonTV's in front again, with nothing else open over it.
  const tryOpen = useCallback(() => {
    if (!pending.current || !document.hasFocus() || document.querySelector('[data-focus-trap]')) return
    const next = pending.current
    pending.current = null
    // Whether there's anyone to ask is known first, so the cursor starts on that.
    void window.steamtv.claude
      .status()
      .then((s) => s.signedIn, () => false)
      .then((canAsk) => setTrouble({ ...next, canAsk }))
  }, [])
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined
    const stop = window.steamtv.onTrouble((next) => {
      pending.current = next
      const until = Date.now() + WAIT_MS
      clearInterval(timer)
      timer = setInterval(() => {
        if (Date.now() > until) pending.current = null
        tryOpen()
        if (!pending.current) clearInterval(timer)
      }, 500)
      tryOpen()
    })
    return () => {
      stop()
      clearInterval(timer)
    }
  }, [tryOpen])

  return trouble && <Trouble trouble={trouble} onClose={() => setTrouble(null)} />
}

function Trouble({ trouble, onClose }: { trouble: LaunchTrouble & { canAsk: boolean }; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const { name } = useAssistant()
  useTrapClose(onClose)
  useEffect(() => {
    const button = panel.current?.querySelector<HTMLElement>('[data-focusable]')
    if (button) focus(button)
  }, [])

  const title = trouble.title || 'The game'
  const after = trouble.seconds === undefined ? 'It didn’t start.' : `It closed by itself after ${trouble.seconds < 1.5 ? 'a second' : `${Math.round(trouble.seconds)} seconds`}.`
  const then = (go: () => void) => (): void => {
    onClose()
    // Once this has gone and the cursor's back on the game.
    setTimeout(go, 60)
  }
  const button = (label: string, onClick: () => void) => (
    <button className="dialog-button display" tabIndex={-1} data-focusable="" data-select-sound="move" onClick={onClick}>
      {label}
    </button>
  )
  return (
    <div className="dialog-backdrop">
      <div className="dialog-panel" ref={panel} data-focus-trap="">
        <h2 className="section-label display">{title} didn’t start</h2>
        <p className="dialog-message">
          {after} {trouble.why ? `${trouble.why}.` : 'pistonTV can’t see anything wrong with its files.'}
        </p>
        <div className="repair-buttons launch-trouble">
          {trouble.canAsk && button(`Ask ${name}`, then(() => askClaudeApp(`${title} didn’t start. What’s wrong, and can you fix it?`, document.activeElement as HTMLElement | null)))}
          {button('Try again', then(() => startLaunch(trouble.id.startsWith('app:') ? 'app' : 'recent', trouble.id.replace(/^app:/, ''), title, `Can't launch ${title}`)))}
          {button('Close', onClose)}
        </div>
      </div>
    </div>
  )
}
