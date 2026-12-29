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
  patch?: (config: Config) => Promise<Partial<Config>> | Partial<Config>
  /** What it does to things kept elsewhere (a playlist, a favorite): their keys, with what each becomes. */
  data?: () => Promise<Record<string, unknown>>
  /** Put back by itself unless it's kept. */
  trial?: boolean
}

interface Done {
  id: string
  title: string
  at: number
  keys: string[]
  /** Those settings before and after; one that wasn't set isn't in it. */
  before: Record<string, unknown>
  after: Record<string, unknown>
  data?: { before: Record<string, unknown>; after: Record<string, unknown> }
  trial?: boolean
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

/** One at a time: a trial putting itself back while another is applied would save over it, and lose track of what can be undone. */
let queue: Promise<unknown> = Promise.resolve()
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const mine = queue.then(job)
  queue = mine.catch(() => {})
  return mine
}

/** (Counted too: several can be offered in the same millisecond.) */
let made = 0
const newId = (): string => `c${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}-${(made++).toString(36)}`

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

/** What's kept outside the config, by the start of its key ("favorite:<id>"): how to read one and put one back. */
export interface Store {
  read: (id: string) => Promise<unknown>
  write: (id: string, value: unknown) => Promise<void>
}
const stores = new Map<string, Store>()
export const registerStore = (name: string, store: Store): void => void stores.set(name, store)

function storeOf(key: string): [Store, string] {
  const at = key.indexOf(':')
  const store = stores.get(key.slice(0, at))
  if (!store) throw new Error(`No store for ${key.slice(0, at)}`)
  return [store, key.slice(at + 1)]
}
/** As it's kept in a file, so it compares with what's read back. */
const plain = (value: unknown): unknown => (value === undefined ? null : JSON.parse(JSON.stringify(value)))

async function readData(keys: string[]): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {}
  for (const key of keys) {
    const [store, id] = storeOf(key)
    out[key] = plain(await store.read(id))
  }
  return out
}
async function writeData(values: Record<string, unknown>): Promise<void> {
  for (const [key, value] of Object.entries(values)) {
    const [store, id] = storeOf(key)
    await store.write(id, value)
  }
}

/** Does it, keeping how things were. The other cards offered with it stay, to try instead. */
export const applyChange = (id: string): Promise<AppChange> => inTurn(() => apply(id))

async function apply(id: string): Promise<AppChange> {
  const proposal = proposals.get(id)
  if (!proposal) throw new ChangeError('That one is gone (pistonTV has restarted since). Ask again.')
  const { change } = proposal
  if (change.state === 'applied') return change
  if (proposal.trial && trial) throw new ChangeError('The last change to the buttons is still waiting to be kept or put back.')
  const data = (await proposal.data?.()) ?? {}
  const patch = (await proposal.patch?.(await loadConfig())) ?? {}
  const keys = Object.keys(patch)
  const dataBefore = await readData(Object.keys(data))
  let before: Record<string, unknown> = {}
  try {
    await writeData(data)
    if (keys.length)
      await saveConfig((config) => {
        before = pick(config, keys)
        return patch
      })
  } catch (err) {
    await writeData(dataBefore).catch(() => {})
    throw err
  }
  const after = plain(pick(patch as Config, keys)) as Record<string, unknown>
  const past = (await history()).filter((d) => d.id !== id)
  const kept: Done = { id, title: change.title, at: Date.now(), keys, before, after }
  if (Object.keys(data).length) kept.data = { before: dataBefore, after: await readData(Object.keys(data)) }
  if (proposal.trial) kept.trial = true
  await keep([...past, kept])
  change.keys = [...keys, ...Object.keys(data)]
  delete change.timedOut
  if (proposal.trial) {
    change.keepBy = Date.now() + TRIAL_MS
    trial = { id, timer: setTimeout(() => void undoChange(id, true, true).catch(() => {}), TRIAL_MS) }
  }
  return update(change, 'applied')
}

/** One that could leave them stuck (which button does what): put back by itself unless it's kept in time. */
const TRIAL_MS = 20_000
let trial: { id: string; timer: ReturnType<typeof setTimeout> } | null = null
export const onTrial = (): string | null => trial?.id ?? null

function endTrial(id: string): void {
  if (trial?.id !== id) return
  clearTimeout(trial.timer)
  trial = null
}

/** Kept: the one on trial. */
export const keepChange = (id = trial?.id): Promise<string> => inTurn(() => keepTrial(id))

async function keepTrial(id: string | undefined): Promise<string> {
  const past = await history()
  const last = id && trial?.id === id ? past.find((d) => d.id === id) : undefined
  if (!last) throw new ChangeError('There’s nothing waiting to be kept: it may have been put back already.')
  endTrial(last.id)
  delete last.trial
  await keep(past)
  const change = proposals.get(last.id)?.change
  if (change) {
    delete change.keepBy
    update(change, 'applied')
  }
  return last.title
}

/** pistonTV closed with one still on trial: put back as it starts. */
export async function endOldTrials(): Promise<void> {
  for (const d of (await history()).filter((d) => d.trial).reverse()) await undoChange(d.id, true)
}

/** Puts back how things were: the last change, or the one named. `anyway`: over changes made by hand since. */
export const undoChange = (id?: string, anyway = false, timedOut = false): Promise<string> => inTurn(() => undo(id, anyway, timedOut))

async function undo(id: string | undefined, anyway: boolean, timedOut: boolean): Promise<string> {
  const past = await history()
  const last = id ? past.find((d) => d.id === id) : past.at(-1)
  if (!last) throw new ChangeError(id ? 'That one has been undone already.' : 'There’s nothing to undo.')
  // Kept just as its time ran out.
  if (timedOut && !last.trial) throw new ChangeError('That one has been kept.')
  const dataKeys = Object.keys(last.data?.before ?? {})
  if (!anyway) {
    const same = isDeepStrictEqual(pick(await loadConfig(), last.keys), last.after) && (!last.data || isDeepStrictEqual(await readData(dataKeys), last.data.after))
    if (!same) throw new ChangeError('Those have been changed again since.')
  }
  endTrial(last.id)
  if (last.data) await writeData(last.data.before)
  if (last.keys.length) await saveConfig(Object.fromEntries(last.keys.map((k) => [k, last.before[k]])) as Partial<Config>)
  await keep(past.filter((d) => d !== last))
  // (Not a card on screen, from before a restart: what shows those settings still has to look again.)
  const change = proposals.get(last.id)?.change ?? { id: last.id, title: last.title, state: 'undone' as const, lines: [] }
  change.keys = [...last.keys, ...dataKeys]
  delete change.keepBy
  if (timedOut) change.timedOut = true
  update(change, 'undone')
  return last.title
}

/** The changes that can be undone, newest first. */
export const undoable = async (): Promise<{ id: string; title: string; at: number }[]> => (await history()).map(({ id, title, at }) => ({ id, title, at })).reverse()
