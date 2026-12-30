import { useEffect, useRef, useState } from 'react'
import type { PowerAction } from '../../../shared/types'
import { focus, useTrapClose } from '../input/focus'
import { ActionRow } from './GooglePhotos'
import { requestSleep } from './SleepPrompt'
import { toast } from './Toast'

const ITEMS: { action: PowerAction; label: string }[] = [
  { action: 'desktop', label: 'Exit to Desktop' },
  { action: 'steam', label: 'Exit to Steam' },
  { action: 'sleep', label: 'Sleep' },
  { action: 'restart', label: 'Restart' },
  { action: 'poweroff', label: 'Power Off' }
]

/** Asked to confirm: a second press within CONFIRM_MS, so a stray press can't restart or turn off the box. */
const CONFIRMED: Partial<Record<PowerAction, string>> = {
  restart: 'Press A again to restart',
  poweroff: 'Press A again to power off'
}
const CONFIRM_MS = 4000

/** What each choice does, and which is waiting for its second press. `done`: one's been picked. */
function usePowerChoices(done: () => void): { confirming: PowerAction | null; choose: (action: PowerAction) => void } {
  const [confirming, setConfirming] = useState<PowerAction | null>(null)
  useEffect(() => {
    if (!confirming) return
    const timer = setTimeout(() => setConfirming(null), CONFIRM_MS)
    return () => clearTimeout(timer)
  }, [confirming])

  const choose = (action: PowerAction): void => {
    if (CONFIRMED[action] && confirming !== action) {
      setConfirming(action)
      return
    }
    if (action === 'sleep') {
      done()
      requestSleep()
      return
    }
    window.steamtv.power(action).then((ok) => {
      if (!ok) toast("Couldn't do that from here")
    })
    done()
  }
  return { confirming, choose }
}

/** Settings → General → Power: the same choices as rows, while the top bar has no power button (barAlone.ts). */
export function PowerSettings() {
  const { confirming, choose } = usePowerChoices(() => undefined)
  return (
    <div className="settings-group">
      <h3 className="settings-heading display">Power</h3>
      <p className="settings-help">Leave pistonTV, or put this machine to sleep, restart it or turn it off.</p>
      <div className="setting-list" data-focus-memory="settings-power">
        {ITEMS.map((item) => (
          <ActionRow key={item.action} label={item.label} detail={item.action === confirming ? CONFIRMED[item.action] : undefined} onSelect={() => choose(item.action)} />
        ))}
      </div>
    </div>
  )
}

/** The power icon's drop-down. Up/down and A inside it; B closes it. */
export function PowerMenu({ onClose }: { onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null)

  const close = (): void => {
    onClose()
    const button = document.getElementById('power-button')
    if (button) focus(button)
  }

  // Open with the cursor on the first item; B closes.
  useEffect(() => {
    const first = menu.current?.querySelector<HTMLElement>('[data-focusable]')
    if (first) focus(first)
  }, [])
  useTrapClose(close)

  const { confirming, choose } = usePowerChoices(close)

  return (
    <div className="power-menu" role="menu" ref={menu} data-focus-trap="">
      {ITEMS.map((item) => (
        <button
          key={item.action}
          className={`power-item${item.action === confirming ? ' confirm' : ''}`}
          role="menuitem"
          tabIndex={-1}
          data-focusable=""
          data-select-sound="move"
          onClick={() => choose(item.action)}
        >
          {item.action === confirming ? CONFIRMED[item.action] : item.label}
        </button>
      ))}
    </div>
  )
}
