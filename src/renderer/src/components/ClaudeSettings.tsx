import { useState } from 'react'
import { CLAUDE_ROBOTS, CLAUDE_VISUALS, CLAUDE_VOICES, type ClaudeLook, type ClaudeVoice, type OwnVoice } from '../../../shared/claudeVoices'
import type { AssistantKind, LocalModel, LocalServerFound } from '../../../shared/types'
import type { Direction } from '../input/focus'

// The Claude app's settings (its gear), where the conversation is: which assistant it is, Claude, Codex or a model at home (for all of
// pistonTV's AI features, Henry 2026-12-21); what shows it on the left (the robot head or
// one of the music visualizers), whether it can suggest things from your library, and whose voice it has. Settings' rows under headings, straight on the
// backdrop, with a bar that shows there's more. Picking a voice says hello in
// it, with the left side live.

interface Props {
  look: ClaudeLook
  /** Voices of your own on this machine (most have none). */
  ownVoices: OwnVoice[]
  /** This build has the robot head (else it isn't offered). */
  hasHead: boolean
  onChange: (changes: Partial<ClaudeLook>) => void
  /** It may look through the library and what's been played. */
  library: boolean
  onLibrary: (on: boolean) => void
  /** Claude or Codex, its name, which are installed, and picking one. */
  assistant: AssistantKind
  name: string
  available: Record<AssistantKind, boolean>
  onAssistant: (assistant: AssistantKind) => void
  /** The model at home that's chosen, choosing one, and asking for an address on the keyboard (null: closed). */
  local: { url: string; model: string } | null
  onLocal: (url: string, model: string) => void
  onTypeAddress: () => Promise<string | null>
}

/** The assistants: what each is, and what it needs. */
const ASSISTANTS: { id: AssistantKind; name: string; needs: string }[] = [
  { id: 'claude', name: 'Claude', needs: 'Claude Code, with a Claude account' },
  { id: 'codex', name: 'Codex', needs: 'OpenAI’s Codex, with a ChatGPT account' },
  { id: 'local', name: 'Local AI', needs: 'A model on a computer of yours: private, no account' }
]

export function ClaudeSettings({ look, ownVoices, hasHead, onChange, library, onLibrary, assistant, name, available, onAssistant, local, onLocal, onTypeAddress }: Props) {
  const groups: { name: string; voices: ClaudeVoice[] }[] = [...(ownVoices.length ? [{ name: 'Your own voices', voices: ownVoices.map(({ id, name }) => ({ id, name })) }] : []), ...CLAUDE_VOICES]
  return (
    <div className="settings-pane claude-settings browse-list" onFocus={(event) => centre(event.currentTarget, event.target)}>
      <div className="settings-group">
        <h3 className="settings-heading display">Assistant</h3>
        <div className="setting-list">
          {ASSISTANTS.map((a) => (
            <Choice key={a.id} name={a.name} detail={available[a.id] || a.id === 'local' ? a.needs : `${a.needs} · not installed yet`} on={assistant === a.id} onPick={() => onAssistant(a.id)} />
          ))}
        </div>
      </div>
      {assistant === 'local' && <LocalModels local={local} onLocal={onLocal} onTypeAddress={onTypeAddress} />}
      <div className="settings-group">
        <h3 className="settings-heading display">When {name} speaks</h3>
        <div className="setting-list">
          {hasHead &&
            CLAUDE_ROBOTS.map((r) => (
              <Choice key={r.id} name={r.name} detail={r.detail} on={look.head && look.robot === r.id} onPick={() => onChange({ head: true, robot: r.id })} />
            ))}
          {CLAUDE_VISUALS.map((v) => (
            <Choice key={v.id} name={v.name} detail={v.detail} on={look.visual === v.id && !(hasHead && look.head)} onPick={() => onChange({ head: false, visual: v.id })} />
          ))}
        </div>
      </div>
      <div className="settings-group">
        <h3 className="settings-heading display">Your library</h3>
        <div className="setting-list">
          <Choice name={`${name} can see it`} detail="For voice search and suggestions" on={library} onPick={() => onLibrary(true)} />
          <Choice name="Off" detail="Voice search goes by names only" on={!library} onPick={() => onLibrary(false)} />
        </div>
      </div>
      {groups.map((group) => (
        <div className="settings-group" key={group.name}>
          <h3 className="settings-heading display">{group.name}</h3>
          <div className="setting-list">
            {group.voices.map((v) => (
              <Choice key={v.id} name={v.name} detail={v.detail} on={look.voice === v.id} onPick={() => onChange({ voice: v.id })} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** What a model is, for choosing: its size, and whether it can do more than talk. */
const modelDetail = (m: LocalModel, server: LocalServerFound): string =>
  [m.size && `${(m.size / 1e9).toFixed(1)} GB`, m.tools === false && 'talks only, can’t see your library', server.here ? 'on this box' : `on ${server.name}`].filter(Boolean).join(' · ')

/** Local AI's model: looked for on this box and the home network, or at an address typed in. */
function LocalModels({ local, onLocal, onTypeAddress }: Pick<Props, 'local' | 'onLocal' | 'onTypeAddress'>) {
  const [servers, setServers] = useState<LocalServerFound[]>([])
  const [note, setNote] = useState<string | null>(null)
  const [looking, setLooking] = useState(false)
  const add = (found: LocalServerFound[]): void => setServers((s) => [...found, ...s.filter((old) => !found.some((f) => f.url === old.url))])
  const look = async (): Promise<void> => {
    if (looking) return
    setLooking(true)
    setNote(null)
    const found = await window.steamtv.claude.localFind().catch(() => [])
    setLooking(false)
    add(found)
    if (!found.length) setNote('None found. Is Ollama or LM Studio running, and open to your network?')
  }
  const type = async (): Promise<void> => {
    const typed = await onTypeAddress()
    if (!typed?.trim()) return
    setNote('Asking it…')
    const found = await window.steamtv.claude.localAt(typed).catch(() => null)
    setNote(!found ? `Nothing answers at ${typed.trim()}` : found.models.length ? null : 'It answers, but has no models yet')
    if (found?.models.length) add([found])
  }
  const listed = local && servers.some((s) => s.url === local.url && s.models.some((m) => m.name === local.model))
  return (
    <div className="settings-group">
      <h3 className="settings-heading display">Model</h3>
      <div className="setting-list">
        {local && !listed && <Choice name={local.model} detail={`on ${new URL(local.url).hostname}`} on onPick={() => onLocal(local.url, local.model)} />}
        {servers.flatMap((s) => s.models.map((m) => <Choice key={`${s.url} ${m.name}`} name={m.name} detail={modelDetail(m, s)} on={local?.url === s.url && local.model === m.name} onPick={() => onLocal(s.url, m.name)} />))}
        <button className="setting-row" tabIndex={-1} data-focusable="" data-select-sound="move" onClick={() => void look()}>
          <span className="setting-name display">{looking ? 'Looking…' : 'Find models at home'}</span>
          <span className="setting-detail">{note ?? 'On this box and your network'}</span>
        </button>
        <button className="setting-row" tabIndex={-1} data-focusable="" data-select-sound="move" onClick={() => void type()}>
          <span className="setting-name display">Type an address</span>
          <span className="setting-detail">If it isn’t found</span>
        </button>
      </div>
    </div>
  )
}

/** Keep the cursor's row in the middle, so there's always some of the list to see either way. */
function centre(list: HTMLElement, row: HTMLElement): void {
  list.scrollTo({ top: row.offsetTop - (list.clientHeight - row.offsetHeight) / 2, behavior: 'smooth' })
}

function Choice({ name, detail, on, onPick }: { name: string; detail?: string; on: boolean; onPick: () => void }) {
  return (
    <button className={`setting-row${on ? ' on' : ''}`} role="radio" aria-checked={on} tabIndex={-1} data-focusable="" data-select-sound="none" onClick={onPick}>
      <span className="radio" aria-hidden="true" />
      <span className="setting-name display">{name}</span>
      {detail && <span className="setting-detail">{detail}</span>}
    </button>
  )
}

/** Where `direction` goes from `from`: up and down a row at a time, left and right to the heading before or after (the list is long). */
export function nextSetting(panel: HTMLElement, from: HTMLElement, direction: Direction): HTMLElement | null {
  const step = direction === 'left' || direction === 'up' ? -1 : 1
  if (direction === 'up' || direction === 'down') {
    const rows = [...panel.querySelectorAll<HTMLElement>('[data-focusable]')]
    return rows[rows.indexOf(from) + step] ?? null
  }
  const groups = [...panel.querySelectorAll<HTMLElement>('.settings-group')]
  return groups[groups.findIndex((g) => g.contains(from)) + step]?.querySelector<HTMLElement>('[data-focusable]') ?? null
}
