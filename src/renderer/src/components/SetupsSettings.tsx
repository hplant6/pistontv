import { useCallback, useEffect, useState } from 'react'
import type { SetupRow } from '../../../shared/types'
import { useAssistant } from '../assistant'
import { SETTINGS_CHANGED_EVENT } from '../settingsChanged'
import { ActionRow, OverStage } from './GooglePhotos'
import { OnScreenKeyboard } from './Keyboard'
import { toast } from './Toast'

// Settings → Theme, Saved configurations (Henry 2026-12-27): how the tabs, looks and sound are, saved under a name to come back to. The
// same ones the assistant saves and voice search switches to (main/setupChanges.ts).

const ICONS = {
  save: 'M12 4v10M8 10.5l4 4 4-4M5 19.5h14',
  rename: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  remove: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5'
}
const CONFIRM_MS = 4000

export function SetupsSettings() {
  const { name: assistant, off } = useAssistant()
  const [setups, setSetups] = useState<SetupRow[] | null>(null)
  /** Whether there's a way back to how it was before setups were used. */
  const [before, setBefore] = useState(false)
  const [naming, setNaming] = useState<SetupRow | 'new' | null>(null)
  /** Save over or Delete pressed once: the next press does it. */
  const [confirming, setConfirming] = useState<string | null>(null)
  const api = window.steamtv.setups
  const reload = useCallback(
    () =>
      window.steamtv.setups.list().then((got) => {
        setSetups(got.setups)
        setBefore(got.before)
      }),
    []
  )
  useEffect(() => {
    void reload()
    const load = (): void => void reload()
    window.addEventListener(SETTINGS_CHANGED_EVENT, load)
    return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, load)
  }, [reload])
  useEffect(() => {
    if (!confirming) return
    const timer = setTimeout(() => setConfirming(null), CONFIRM_MS)
    return () => clearTimeout(timer)
  }, [confirming])

  /** Does it, then says so, or why not. */
  const act = (doing: Promise<string | null | void>, done: string): void =>
    void doing
      .catch(() => 'That didn’t work. Try again.')
      .then((why) => {
        toast(why || done)
        void reload()
      })
  const twice = (key: string, go: () => void): void => {
    if (confirming !== key) return setConfirming(key)
    setConfirming(null)
    go()
  }
  const icon = (label: string, path: string, onClick: () => void, armed = false) => (
    <button className={`customize-icon${armed ? ' danger' : ''}`} tabIndex={-1} data-focusable="" data-select-sound="move" aria-label={label} title={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  )

  return (
    <div className="settings-group setups">
      <h3 className="settings-heading display">Saved configurations</h3>
      <p className="settings-help">
        Get pistonTV how you like it, then save it under a name: your tabs, theme, backdrops, screensaver and background music. A on one switches to it, tabs and music too. You can also press the microphone and say its name{off ? '.' : `, or ask ${assistant} to “save this as 90s night”.`}
      </p>
      <div className="setting-list" data-focus-memory="settings-setups">
        {setups?.map((s) => (
          <div key={s.id} className="customize-row">
            <button className="customize-name display" tabIndex={-1} data-focusable="" data-select-sound="move" onClick={() => act(api.use(s.id), `Switched to ${s.name}`)}>
              {s.name}
              <span className="customize-count">{s.on ? 'In use' : s.about}</span>
            </button>
            {icon(confirming === `save:${s.id}` ? `Press again to save how it is now over ${s.name}` : `Save how it is now over ${s.name}`, ICONS.save, () => twice(`save:${s.id}`, () => act(api.update(s.id), `Saved over ${s.name}`)), confirming === `save:${s.id}`)}
            {icon(`Rename ${s.name}`, ICONS.rename, () => setNaming(s))}
            {icon(confirming === `remove:${s.id}` ? `Press again to delete ${s.name}` : `Delete ${s.name}`, ICONS.remove, () => twice(`remove:${s.id}`, () => act(api.remove(s.id), `Deleted ${s.name}`)), confirming === `remove:${s.id}`)}
          </div>
        ))}
        {confirming && <p className="settings-help">{confirming.startsWith('save') ? 'Press again to save how it is now over it' : 'Press again to delete it'}</p>}
        {before && <ActionRow label="Back to how it was" detail="As it was before you switched to a configuration" onSelect={() => act(api.use('before'), 'Back to how it was')} />}
        <ActionRow label="Save how it is now" detail="Name it on the keyboard" onSelect={() => setNaming('new')} />
      </div>
      {naming && (
        <OverStage>
          <OnScreenKeyboard
            title={naming === 'new' ? 'New configuration' : `Rename ${naming.name}`}
            {...(naming === 'new' ? { prompt: 'What should it be called?' } : {})}
            initial={naming === 'new' ? '' : naming.name}
            onDone={(text) => {
              const name = text.trim()
              const was = naming
              setNaming(null)
              if (!name) return
              if (was === 'new') act(api.save(name), `Saved ${name}`)
              else if (name !== was.name) act(api.rename(was.id, name), `Renamed to ${name}`)
            }}
            onCancel={() => setNaming(null)}
          />
        </OverStage>
      )}
    </div>
  )
}
