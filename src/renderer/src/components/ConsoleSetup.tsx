import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { ConsoleStatus } from '../../../shared/types'
import { refreshTabs } from '../availableTabs'
import { FilePicker } from './FilePicker'
import { OverStage } from './GooglePhotos'
import { KeyHelp } from './KeyHelp'
import { toast } from './Toast'

// Your consoles (Henry 2026-12-13): the games folder pistonTV reads (EmuDeck's, one found, or one chosen), each
// console found in it and whether its emulator's there, and, without EmuDeck, how to get it. In first-run setup
// (Onboarding's Consoles slide) and Settings → Library.

/** Fired when the games folder changes, so whatever shows it asks again. */
export const CONSOLES_CHANGED_EVENT = 'steamtv:consoles-changed'

const EMUDECK_URL = 'https://www.emudeck.com'
const EMUDECK_STEPS = [
  'In Desktop Mode (Steam menu → Power), open the pistonTV AppImage again and tick Get EmuDeck, or get it from emudeck.com',
  'Follow its steps: it installs the emulators and makes the Emulation/roms folders',
  'Copy your games into them (roms/psx, roms/snes…), then come back'
]

const plural = (n: number, one: string): string => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`

/** The consoles ready to play, for a badge ("12 consoles ready"); none, null. */
export function consolesReady(status: ConsoleStatus | null): string | null {
  const ready = status?.systems.filter((s) => s.ready).length ?? 0
  return ready ? `${plural(ready, 'console')} ready` : null
}

/** The status, asked again whenever the folder changes. */
export function useConsoleStatus(): ConsoleStatus | null {
  const [status, setStatus] = useState<ConsoleStatus | null>(null)
  useEffect(() => {
    const load = (): void => void window.steamtv.consoles.status().then(setStatus, () => undefined)
    load()
    window.addEventListener(CONSOLES_CHANGED_EVENT, load)
    return () => window.removeEventListener(CONSOLES_CHANGED_EVENT, load)
  }, [])
  return status
}

async function setRoot(dir: string | null): Promise<void> {
  await window.steamtv.consoles.setRoot(dir)
  refreshTabs()
  window.dispatchEvent(new Event(CONSOLES_CHANGED_EVENT))
}

const SOURCE_NOTE: Record<ConsoleStatus['source'], string> = {
  chosen: 'Chosen by you',
  emudeck: 'EmuDeck’s',
  found: 'Found on this TV',
  none: 'Not found yet'
}

/** One of Settings' panels, with its heading; in first-run setup, whose slide is the panel, just what's in it. */
function Panel({ on, title, children }: { on: boolean; title: string; children: ReactNode }) {
  if (!on) return <>{children}</>
  return (
    <div className="settings-group">
      <h3 className="settings-heading display">{title}</h3>
      {children}
    </div>
  )
}

/** First-run setup's: the games folder, then where to get EmuDeck. */
export function ConsoleSetup({ onChoose }: { onChoose: () => void }) {
  const status = useConsoleStatus()
  return (
    <>
      <GamesFolder status={status} onChoose={onChoose} />
      <Emulators status={status} />
    </>
  )
}

type PartProps = { status: ConsoleStatus | null; /** As Settings → Library shows it, in panels. */ panels?: boolean }

/** The games folder and what's in it. `onChoose` opens the folder picker (FolderPicker). */
export function GamesFolder({ status, onChoose, panels: list = false }: PartProps & { onChoose: () => void }) {
  if (!status)
    return (
      <Panel on={list} title="Games folder">
        <p className="settings-help">Looking for your games…</p>
      </Panel>
    )
  const ready = status.systems.filter((s) => s.ready)
  const missing = status.systems.filter((s) => !s.ready)
  const summary = !status.exists
    ? 'There’s no games folder yet. Choose one, or install EmuDeck and pistonTV finds its folder.'
    : !status.systems.length
      ? 'No games in this folder yet. pistonTV looks inside it for a folder per console (psx, snes, gc…), as EmuDeck makes them.'
      : `${plural(status.systems.length, 'console')} with games: ${ready.length} ready${missing.length ? `, ${missing.length} need${missing.length === 1 ? 's' : ''} an emulator` : ''}. Each ready console has its own tab.`
  return (
    <Panel on={list} title="Games folder">
      {list && <p className="settings-help">Where pistonTV looks for your games: a folder with one inside it for each console.</p>}
      <div className="setting-list">
        <Row id="consoles-folder" label="Games folder" detail={`${status.root} · ${SOURCE_NOTE[status.source]}`} onSelect={onChoose} />
        {status.source === 'chosen' && (
          <Row
            label="Find it automatically"
            detail={status.emudeckRoot ? `Use EmuDeck’s: ${status.emudeckRoot}` : 'Look for an Emulation/roms folder'}
            onSelect={() => void setRoot(null).then(() => toast('pistonTV finds your games folder itself again'))}
          />
        )}
      </div>
      <p className="settings-help">{summary}</p>
    </Panel>
  )
}

/** Without EmuDeck, where to get it; in Settings, each console found too, and whether its emulator's there. */
export function Emulators({ status, panels: list = false }: PartProps) {
  if (!status) return null
  const ready = status.systems.filter((s) => s.ready)
  const missing = status.systems.filter((s) => !s.ready)
  return (
    <>
      {!status.emudeckRoot && (
        <Panel on={list} title="Get EmuDeck">
          {!list && <h3 className="settings-heading display">Get EmuDeck</h3>}
          {list && <p className="settings-help">EmuDeck sets up the emulators and the folders for your games in one go. pistonTV finds them once it’s done.</p>}
          <KeyHelp url={EMUDECK_URL} steps={EMUDECK_STEPS} />
        </Panel>
      )}
      {list && status.systems.length > 0 && (
        <Panel on title="Consoles found">
          <p className="settings-help">The consoles with games in that folder, and whether each one’s emulator is installed.</p>
          <div className="setting-list console-list" data-focus-memory="consoles-found">
            {[...missing, ...ready].map((s) => (
              <Row key={s.tab} label={s.label} detail={`${plural(s.games, 'game')} · ${s.ready ? 'Ready' : `Needs ${s.emulator}`}`} />
            ))}
          </div>
        </Panel>
      )}
    </>
  )
}

/** Choosing the games folder: one with a folder per console inside it. */
export function FolderPicker({ onClose }: { onClose: () => void }) {
  return (
    <FilePicker
      title="Choose your games folder"
      kind="all"
      folders
      folderRow={{ label: (name) => `Use “${name}”`, detail: 'The folder with a folder per console inside it (psx, snes, gc…)' }}
      add={async (entry) => {
        if (entry.kind === 'file') throw new Error('Pick a folder: open it, then choose Use at the top')
        await setRoot(entry.path)
        toast(`pistonTV reads your games from ${entry.name}`)
        onClose()
      }}
      onClose={onClose}
    />
  )
}

function Row({ id, label, detail, onSelect }: { id?: string; label: string; detail?: string; onSelect?: () => void }) {
  return (
    <button id={id} className="setting-row" tabIndex={-1} data-focusable="" data-select-sound="move" onClick={onSelect}>
      <span className="setting-name display">{label}</span>
      {detail && <span className="setting-detail">{detail}</span>}
    </button>
  )
}
