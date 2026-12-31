import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { arrangeTabs, barNames, TAB_LIST } from '../shared/tabs'
import type { HideableTab, Setup, SetupRow } from '../shared/types'
import { ChangeError, type Proposal } from './appChanges'
import type { Config } from './config'
import { lookLines, type LookContext } from './lookChanges'

// Named setups (Henry 2026-12-27): "save this as 90s night" keeps how the tabs, looks and sound are; "90s night"
// brings them back, by asking, by voice search or from Settings → Theme. Going into the first one remembers how
// things were, so "back to normal" always works, whatever's been tried in between.

export type SetupPart = 'tabs' | 'looks' | 'sound'

/** What each part keeps. (Tabs you've combined aren't in it: a setup never takes one away.) */
export const SETUP_KEYS: Record<SetupPart, (keyof Config)[]> = {
  tabs: ['tabLayout', 'tabsHidden', 'arcadeSplit', 'tabBar'],
  looks: [
    'theme', 'themeOptions', 'views', 'backdrop', 'backdropFile', 'homeBackdrop', 'tabBackdrops', 'backdropTime', 'driftSpeed', 'driftColor', 'tunnelColors', 'dotWaveColor', 'dotWaveSpeed', 'hexFieldColor', 'diamondColor', 'studioColor',
    'screensaverStyle', 'museumShows', 'screensaverDelay', 'screensaverClock', 'screensaverSources', 'screensaverDetails', 'musicVisualizer', 'musicCoverMotion'
  ],
  sound: ['music', 'musicLevel', 'ambience', 'ambienceLevel']
}
const PARTS = Object.keys(SETUP_KEYS) as SetupPart[]
const PART_NAMES: Record<SetupPart, string> = { tabs: 'tabs', looks: 'looks', sound: 'sound' }
/** As many as fit a list you'd read from a sofa. */
const MOST = 24
const NAME_MAX = 40

function snapshot(config: Config, parts: SetupPart[]): Record<string, unknown> {
  const all = config as unknown as Record<string, unknown>
  return JSON.parse(JSON.stringify(Object.fromEntries(parts.flatMap((p) => SETUP_KEYS[p]).map((k) => [k, all[k] ?? null])))) as Record<string, unknown>
}
/** Back as the config has it: null is not set. */
const asPatch = (settings: Record<string, unknown>): Partial<Config> => Object.fromEntries(Object.entries(settings).map(([k, v]) => [k, v ?? undefined])) as Partial<Config>

export const setupParts = (setup: Setup): SetupPart[] => PARTS.filter((p) => SETUP_KEYS[p].some((k) => k in setup.settings))
const plain = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const cleanName = (name: unknown): string => String(name ?? '').replace(/["“”]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX)

/** One by its id or its name. */
export function setupNamed(config: Config, asked: unknown): Setup | undefined {
  const all = config.setups ?? []
  return all.find((s) => s.id === asked) ?? all.find((s) => plain(s.name) === plain(String(asked)))
}

/** How things are now, saved under a name. One by that name is only saved over with `replace`. */
export function saveSetup(config: Config, asked: unknown, options: { parts?: unknown; replace?: boolean } = {}, now = Date.now()): { patch: Partial<Config>; setup: Setup } {
  const name = cleanName(asked)
  if (!plain(name)) throw new ChangeError('A configuration needs a name.')
  const parts = Array.isArray(options.parts) && options.parts.length ? PARTS.filter((p) => (options.parts as unknown[]).includes(p)) : PARTS
  if (!parts.length) throw new ChangeError('A configuration keeps tabs, looks or sound.')
  const all = config.setups ?? []
  const had = setupNamed(config, name)
  if (had && !options.replace) throw new ChangeError(`There’s a configuration called ${had.name} already.`)
  if (!had && all.length >= MOST) throw new ChangeError(`That’s as many configurations as fit (${MOST}). Delete one in Settings → Theme first.`)
  const setup: Setup = { id: had?.id ?? randomUUID(), name: had?.name ?? name, made: now, settings: snapshot(config, parts) }
  return { setup, patch: { setups: had ? all.map((s) => (s === had ? setup : s)) : [...all, setup] } }
}

export function renameSetup(config: Config, id: string, asked: unknown): Partial<Config> {
  const name = cleanName(asked)
  const other = setupNamed(config, name)
  if (!plain(name)) throw new ChangeError('A configuration needs a name.')
  if (other && other.id !== id) throw new ChangeError(`There’s a configuration called ${other.name} already.`)
  return { setups: (config.setups ?? []).map((s) => (s.id === id ? { ...s, name } : s)) }
}

export const removeSetup = (config: Config, id: string): Partial<Config> => ({
  setups: (config.setups ?? []).filter((s) => s.id !== id),
  // (How it was before stays, to go back to.)
})

/** What using one makes of the config; 'before' is how it was before the first. */
export function useSetup(config: Config, id: string): Partial<Config> {
  if (id === 'before') {
    if (!config.setupBefore) throw new ChangeError('No configuration is in use, so there’s nothing to go back to.')
    return { ...asPatch(config.setupBefore), setupOn: undefined, setupBefore: undefined }
  }
  const setup = setupNamed(config, id)
  if (!setup) throw new ChangeError('That configuration is gone.')
  return { ...asPatch(setup.settings), setupOn: setup.id, setupBefore: config.setupBefore ?? snapshot(config, PARTS) }
}

/** Whether things are still as the setup in use left them. */
const isOn = (config: Config, setup: Setup): boolean => {
  if (config.setupOn !== setup.id) return false
  const parts = setupParts(setup)
  const now = snapshot(config, parts)
  return Object.entries(setup.settings).every(([k, v]) => isDeepStrictEqual(now[k] ?? null, v))
}

export function proposeSetup(config: Config, asked: unknown, ctx: LookContext, available: HideableTab[]): Proposal & { small: true } {
  const back = asked === 'before'
  const setup = back ? undefined : setupNamed(config, asked)
  if (!back && !setup) throw new ChangeError(`There’s no configuration called ${String(asked)}.${config.setups?.length ? ` There are: ${config.setups.map((s) => s.name).join(', ')}.` : ' None have been saved.'}`)
  const id = back ? 'before' : setup!.id
  const next = { ...config, ...useSetup(config, id) }
  const place = (c: Config): { bar: HideableTab[]; more: HideableTab[] } => arrangeTabs(available, c.tabsHidden ?? [], c.tabLayout, c.arcadeSplit, c.tabBar === 'scroll')
  const [was, is] = [place(config), place(next)]
  const name = (t: string): string => TAB_LIST.find((l) => l.id === t)?.label ?? config.customTabs?.find((l) => l.id === t)?.name ?? t
  const moved = was.bar.join() !== is.bar.join() || was.more.join() !== is.more.join() || config.tabBar !== next.tabBar
  const lines = lookLines(config, next, ctx)
  if (!moved && !lines.length) throw new ChangeError(back ? 'It’s how it was already.' : `It’s set up as ${setup!.name} already.`)
  return {
    card: { title: back ? 'Back to how it was' : setup!.name, ...(moved && { bar: barNames(is.bar.map(name), is.more.map(name), next.tabBar === 'scroll') }), lines },
    patch: (at) => useSetup(at, id),
    small: true
  }
}

const about = (setup: Setup): string => {
  const parts = setupParts(setup).map((p) => PART_NAMES[p])
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
  return list.charAt(0).toUpperCase() + list.slice(1)
}
export const setupRows = (config: Config): SetupRow[] => (config.setups ?? []).map((s) => ({ id: s.id, name: s.name, about: about(s), on: isOn(config, s) }))

export function describeSetups(config: Config): string {
  const rows = setupRows(config)
  return [
    rows.length ? `id | name | what it keeps | now\n${rows.map((s) => [s.id, s.name, s.about, s.on ? 'in use' : ''].join(' | ')).join('\n')}` : 'No configurations have been saved.',
    config.setupBefore ? 'before | how it was before setups were used (back to normal)' : 'None is in use.'
  ].join('\n')
}

/** Words round a name that still only mean "use it". */
const ASKING = /^(?:ok(?:ay)?\s+)?(?:please\s+)?(?:(?:let['’]?s\s+)?(?:switch|change|go|set)\s+(?:it\s+)?(?:back\s+)?(?:to|into)|(?:let['’]?s\s+)?(?:turn|put|switch)\s+on|(?:let['’]?s\s+)?(?:use|start|do|have|activate)|it['’]?s)\s+(?:the\s+|my\s+)?/i
const AFTER = /(?:\s+(?:setup|mode|set up|config|configuration))?(?:\s+please)?[.!?]*$/i

/** The setup asked for by name in so many words, for voice search: anything else is a search. */
export function setupHeard(config: Config, text: string): { id: string; name: string } | null {
  const said = text.trim()
  const wanted = [said, said.replace(ASKING, ''), said.replace(AFTER, ''), said.replace(ASKING, '').replace(AFTER, '')].map(plain)
  const found = (config.setups ?? []).find((s) => wanted.includes(plain(s.name)))
  return found ? { id: found.id, name: found.name } : null
}
