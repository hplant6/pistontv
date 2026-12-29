import { useEffect, useState } from 'react'
import { buttonName } from '../../../shared/controls'
import type { FoundTvInfo, TvPatch, TvStatus } from '../../../shared/types'
import { focus } from '../input/focus'
import { CONTROLS_CHANGED_EVENT } from '../input/gamepad'
import { ButtonIcon, useControllerFamily } from './ButtonIcon'
import { ActionRow, errorText } from './GooglePhotos'
import { OnScreenKeyboard } from './Keyboard'
import { toast } from './Toast'

// Settings → Controls: finding the TV, pairing with it, and what it does with the box.

type Step = { kind: 'idle' } | { kind: 'address' } | { kind: 'pin'; name: string }

const INPUTS = [1, 2, 3, 4]
/** Buttons that can be held for the volume: ones games seldom use with the D-pad (Select, Start, the sticks' clicks), or none. */
const VOLUME_BUTTONS: (number | null)[] = [8, 9, 10, 11, null]
const next = <T,>(list: T[], now: T): T => list[(list.indexOf(now) + 1) % list.length]

function Toggle({ label, detail, on, onChange }: { label: string; detail: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      className={`setting-row${on ? ' on' : ''}`}
      tabIndex={-1}
      role="switch"
      aria-checked={on}
      aria-label={label}
      data-focusable=""
      data-select-sound="move"
      onClick={() => onChange(!on)}
    >
      <span className="toggle" aria-hidden="true">
        <span className="toggle-knob" />
      </span>
      <span className="setting-name display">{label}</span>
      <span className="setting-detail">{detail}</span>
    </button>
  )
}

export function TvSettings() {
  const family = useControllerFamily()
  const [status, setStatus] = useState<TvStatus | null>(null)
  /** Null while searching. */
  const [found, setFound] = useState<FoundTvInfo[] | null>(null)
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const refresh = (): Promise<void> => window.steamtv.tv.status().then(setStatus, () => undefined)
  const search = (): void => {
    setFound(null)
    window.steamtv.tv.find().then(setFound, () => setFound([]))
  }
  useEffect(() => {
    window.steamtv.tv.status().then((now) => {
      setStatus(now)
      if (!now.tv) search()
    }, () => undefined)
  }, [])

  /** Back to the TV's first row, once the keyboard (or the row the cursor was on) has gone. */
  const refocus = (): void => {
    setTimeout(() => {
      const row = document.querySelector<HTMLElement>('[data-focus-memory^="settings-tv"] .setting-row')
      if (row) focus(row)
    })
  }
  const idle = (): void => {
    setStep({ kind: 'idle' })
    refocus()
  }
  /** A TV's set up: the controller has its volume now. */
  const added = (): void => {
    window.dispatchEvent(new Event(CONTROLS_CHANGED_EVENT))
    refocus()
  }
  /** Runs one thing at a time, showing what went wrong if it did. */
  const act = (work: Promise<unknown>, done?: string): Promise<void> => {
    setBusy(true)
    return work
      .then(
        () => {
          if (done) toast(done)
        },
        (err: unknown) => toast(errorText(err))
      )
      .then(refresh)
      .finally(() => setBusy(false))
  }

  const add = (tv: FoundTvInfo): void => {
    if (busy) return
    act(
      window.steamtv.tv.add(tv.id).then((needsPin) => {
        if (needsPin) return setStep({ kind: 'pin', name: tv.name })
        toast(`${tv.name} is set up`)
        added()
      })
    )
  }

  /** Over the page, which stays as it is behind it. */
  const keyboard =
    step.kind === 'address' ? (
      <OnScreenKeyboard
        key="address"
        title="Add a TV"
        prompt="Its address, e.g. 192.168.1.50 (in the TV’s network settings)"
        onDone={(text) => {
          idle()
          if (text.trim()) act(window.steamtv.tv.check(text).then((tv) => setFound([tv])))
        }}
        onCancel={idle}
      />
    ) : step.kind === 'pin' ? (
      <OnScreenKeyboard
        key="pin"
        title={step.name}
        prompt="The PIN the TV is showing"
        onDone={(pin) => {
          idle()
          if (pin.trim()) act(window.steamtv.tv.finish(pin), `${step.name} is set up`).then(added)
        }}
        onCancel={idle}
      />
    ) : null

  if (!status) return null
  const { tv } = status

  if (!tv)
    return (
      <div className="settings-group">
        <h3 className="settings-heading display">TV power and volume</h3>
        <p className="settings-help">
          Power your TV on and control its volume with your controller. The TV also switches to pistonTV’s input, and turns off when the
          box sleeps. Works over your home network with Sony TVs and TVs with Roku built in (TCL, Hisense and others). Turn your TV on
          before you set it up.
        </p>
        <div className="setting-list" data-focus-memory="settings-tv-found">
          {found?.map((f) => <ActionRow key={f.id} label={`Set up ${f.name}`} detail={f.ip} onSelect={() => add(f)} />)}
          <ActionRow
            label={found === null ? 'Looking for TVs…' : 'Search again'}
            detail={found?.length === 0 ? 'None found yet' : undefined}
            onSelect={() => found !== null && search()}
          />
          <ActionRow label="Add a TV by its address" detail="For one that isn’t found" onSelect={() => setStep({ kind: 'address' })} />
        </div>
        {keyboard}
      </div>
    )

  const set = (patch: TvPatch): void => {
    setStatus({ tv: { ...tv, ...patch } })
    act(window.steamtv.tv.set(patch)).then(() => window.dispatchEvent(new Event(CONTROLS_CHANGED_EVENT)))
  }

  return (
    <>
      <div className="settings-group">
        <h3 className="settings-heading display">TV power and volume</h3>
        <p className="settings-help">Set up with {tv.name}. Something else on the TV is left alone, unless you press the controller’s Home button.</p>
        <div className="setting-list" data-focus-memory="settings-tv">
          <Toggle label="On with a controller" detail="Turns on, on this box’s input" on={tv.turnOn} onChange={(turnOn) => set({ turnOn })} />
          <Toggle label="Off with the box" detail="When the box sleeps or shuts down, if it’s on screen" on={tv.turnOff} onChange={(turnOff) => set({ turnOff })} />
          <ActionRow
            label="This box’s input"
            detail={`HDMI ${tv.input} · A for the next`}
            onSelect={() => set({ input: next(INPUTS, tv.input) })}
          />
          <ActionRow
            label="Volume on the controller"
            detail={`${tv.volumeButton === null ? 'Off' : `Hold ${buttonName(tv.volumeButton, family)}, then D-pad up or down`} · A for the next`}
            onSelect={() => set({ volumeButton: next(VOLUME_BUTTONS, tv.volumeButton) })}
          />
          <ActionRow
            label={busy ? 'Trying it…' : 'Try it'}
            detail="The TV goes off, then comes back to pistonTV"
            onSelect={() => !busy && act(window.steamtv.tv.test(), 'It works')}
          />
          <ActionRow
            label={confirming ? 'Press A again to forget' : 'Forget this TV'}
            onSelect={() => {
              if (!confirming) return setConfirming(true)
              setConfirming(false)
              act(window.steamtv.tv.forget()).then(() => {
                window.dispatchEvent(new Event(CONTROLS_CHANGED_EVENT))
                search()
                refocus()
              })
            }}
          />
        </div>
      </div>
    </>
  )
}
