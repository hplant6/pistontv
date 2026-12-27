import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { AppChange } from '../shared/types'
import { loadConfig, saveConfig, type Config } from './config'

// Changes to pistonTV itself that the assistant makes when asked ("only show consoles from the 90s"; Henry
// 2026-12-27). Whatever is changed, it goes the same way: a card says what it would do, applying it keeps how the
// settings were, and Undo puts exactly those back. A kind of change (tabChanges.ts is the first) only has to say
// what it does to the config and how to show it.

/** What a kind of change makes: its card, and what it does to the config as it is when applied. */
export interface Proposal {
  card: Omit<AppChange, 'id' | 'state'>
  patch: (config: Config) => Promise<Partial<Config>> | Partial<Config>
}

interface Done {
  id: string
  title: string
  at: number
  keys: string[]
  /** Those settings before and after; one that wasn't set isn't in it. */
  before: Record<string, unknown>
  after: Record<string, unknown>
}

const FILE = join(homedir(), '.config', 'steamtv', 'changes.json')
/** As many can be undone, back through earlier days. */
const KEPT = 20

const proposals = new Map<string, Proposal & { change: AppChange }>()
let done: Done[] | null = null
let show: (change: AppChange) => void = () => {}

export class ChangeError extends Error {}

/** Tells the screen of a card, new or changed. */
export function setChangeListener(listener: (change: AppChange) => void): void {
  show = listener
}

async function history(): Promise<Done[]> {
  if (done) return done
  try {
    const read = JSON.parse(await readFile(FILE, 'utf8')) as unknown
    done = Array.isArray(read) ? (read as Done[]) : []
  } catch {
    done = []
  }
  return done
}

async function keep(list: Done[]): Promise<void> {
  done = list.slice(-KEPT)
  await mkdir(dirname(FILE), { recursive: true })
  await writeFile(`${FILE}.tmp`, JSON.stringify(done), { mode: 0o600 })
  await rename(`${FILE}.tmp`, FILE)
}

const newId = (): string => `c${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`

function update(change: AppChange, state: AppChange['state']): AppChange {
  change.state = state
  show({ ...change })
  return change
}

/** A card with what it would do, waiting for Apply. */
export function propose(proposal: Proposal): AppChange {
  const change: AppChange = { ...proposal.card, id: newId(), state: 'offered' }
  proposals.set(change.id, { ...proposal, change })
  show({ ...change })
  return change
}

const pick = (config: Config, keys: string[]): Record<string, unknown> => {
  const all = config as unknown as Record<string, unknown>
  return Object.fromEntries(keys.filter((k) => all[k] !== undefined).map((k) => [k, all[k]]))
}

/** Does it, keeping how things were. The other cards offered with it stay, to try instead. */
export async function applyChange(id: string): Promise<AppChange> {
  const proposal = proposals.get(id)
  if (!proposal) throw new ChangeError('That one is gone (pistonTV has restarted since). Ask again.')
  if (proposal.change.state === 'applied') return proposal.change
  const patch = await proposal.patch(await loadConfig())
  const keys = Object.keys(patch)
  let before: Record<string, unknown> = {}
  await saveConfig((config) => {
    before = pick(config, keys)
    return patch
  })
  // As it's kept in the file, so it compares with what's read back.
  const after = JSON.parse(JSON.stringify(pick(patch as Config, keys))) as Record<string, unknown>
  const past = (await history()).filter((d) => d.id !== id)
  await keep([...past, { id, title: proposal.change.title, at: Date.now(), keys, before, after }])
  proposal.change.keys = keys
  return update(proposal.change, 'applied')
}

/** Puts back how things were: the last change, or the one named. `anyway`: over changes made by hand since. */
export async function undoChange(id?: string, anyway = false): Promise<string> {
  const past = await history()
  const last = id ? past.find((d) => d.id === id) : past.at(-1)
  if (!last) throw new ChangeError(id ? 'That one has been undone already.' : 'There’s nothing to undo.')
  const config = await loadConfig()
  if (!anyway && !isDeepStrictEqual(pick(config, last.keys), last.after)) throw new ChangeError('Those settings have been changed again since.')
  await saveConfig(Object.fromEntries(last.keys.map((k) => [k, last.before[k]])) as Partial<Config>)
  await keep(past.filter((d) => d !== last))
  const proposal = proposals.get(last.id)
  // (Not a card on screen, from before a restart: the tabs still have to be looked at again.)
  if (proposal) update(Object.assign(proposal.change, { keys: last.keys }), 'undone')
  else show({ id: last.id, title: last.title, state: 'undone', lines: [], keys: last.keys })
  return last.title
}

/** The changes that can be undone, newest first. */
export const undoable = async (): Promise<{ id: string; title: string; at: number }[]> => (await history()).map(({ id, title, at }) => ({ id, title, at })).reverse()
