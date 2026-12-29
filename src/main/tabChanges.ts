import { arrangeTabs, BAR_ROOM, barNames, isCustomTab, TAB_LIST } from '../shared/tabs'
import { isBoardTab } from '../shared/arcade'
import { systemFacts } from '../shared/systemFacts'
import type { ConsoleTab, CustomTabId, HideableTab, TabArrangement } from '../shared/types'
import { ChangeError, type Proposal } from './appChanges'
import { cleanDraft, newCustomId, withCustomTab } from './customTabs'
import type { Config } from './config'

// The tabs, changed by asking: which show, which are in the top bar, and new ones gathering several systems. It only
// ever does what Settings → Tabs can, and never deletes a tab you made. (appChanges.ts applies and undoes it.)

export interface TabRequest {
  title?: unknown
  /** Of the tabs with games, only these. */
  only?: unknown
  /** Or only those made in these years, of this kind, by this maker: picked here, as small models pick them badly. */
  only_from?: unknown
  only_to?: unknown
  only_kind?: unknown
  only_maker?: unknown
  show?: unknown
  hide?: unknown
  /** First in the top bar, in this order. */
  first?: unknown
  /** Out of the bar, into More. */
  more?: unknown
  /** 'scroll': the bar runs through every tab. 'locked': nine and More. */
  style?: unknown
  /** A new tab gathering these. */
  combine?: unknown
}

/** Tabs that aren't games: "only these" leaves them be. */
const APART: readonly string[] = ['apps', 'media', 'music']
/** This few tabs shown, hidden or moved is done at once: it's plain to see, and Undo is there. */
const SMALL = 2

const nameOf = (config: Config, id: string): string => TAB_LIST.find((t) => t.id === id)?.label ?? config.customTabs?.find((t) => t.id === id)?.name ?? id

/** The tabs asked for, by id or by name. */
function tabsIn(config: Config, available: HideableTab[], asked: unknown): HideableTab[] {
  if (asked === undefined || asked === null) return []
  const plain = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const out: HideableTab[] = []
  const unknown: string[] = []
  for (const each of Array.isArray(asked) ? asked : [asked]) {
    const wanted = String(each)
    const tab = available.find((id) => id === wanted) ?? available.find((id) => plain(nameOf(config, id)) === plain(wanted))
    if (!tab) unknown.push(wanted)
    else if (!out.includes(tab)) out.push(tab)
  }
  if (unknown.length) throw new ChangeError(`Not tabs with anything in them: ${unknown.join(', ')}. Use the ids the tabs tool gives. (Home always shows, first.)`)
  return out
}

/** The tabs with games that match, by their systems' facts; null when nothing of the sort was asked. */
function matching(config: Config, available: HideableTab[], { only_from, only_to, only_kind, only_maker }: TabRequest): HideableTab[] | null {
  const year = (v: unknown): number | null => (v === undefined || v === null || v === '' || !Number.isInteger(Number(v)) || Number(v) < 1900 ? null : Number(v))
  const from = year(only_from)
  const to = year(only_to)
  const maker = String(only_maker ?? '').trim().toLowerCase()
  const asked = String(only_kind ?? '').trim().toLowerCase().replace(/s$/, '')
  if (from === null && to === null && !maker && !asked) return null
  // "From the 90s" with no more said is the consoles; a maker's are all it made.
  const kind = asked || (maker ? '' : 'console')
  // A decade has the consoles people know it by: the Genesis (1989) is one of the 90s'.
  const early = from !== null && to === from + 9 && from % 10 === 0 && kind === 'console' ? 2 : 0
  const fits = (id: string): boolean => {
    const facts = systemFacts(id as ConsoleTab)
    if (!facts || (kind && facts.kind !== kind) || (maker && !facts.maker?.toLowerCase().includes(maker))) return false
    return (from === null || (facts.year ?? 0) >= from - early) && (to === null || (facts.year ?? Infinity) <= to)
  }
  return available.filter((id) => {
    const own = config.customTabs?.find((t) => t.id === id)
    if (own) return own.systems.every(fits)
    return (!isBoardTab(id) || !!config.arcadeSplit) && fits(id)
  })
}

/** Where the tabs are now. */
const placed = (config: Config, available: HideableTab[]): TabArrangement => arrangeTabs(available, config.tabsHidden ?? [], config.tabLayout, config.arcadeSplit, config.tabBar === 'scroll')

/** What `request` makes of the config. */
export function changeTabs(config: Config, available: HideableTab[], request: TabRequest, newId: CustomTabId): Partial<Config> {
  if (request.style !== undefined && request.style !== null) {
    if (request.style !== 'scroll' && request.style !== 'locked') throw new ChangeError('The top bar’s style is scroll or locked.')
    const style: Partial<Config> = { tabBar: request.style === 'scroll' ? 'scroll' : undefined }
    const { style: _style, title: _title, ...rest } = request
    // On its own, it leaves the tabs' places be.
    return Object.values(rest).some((v) => v !== undefined && v !== null) ? { ...changeTabs({ ...config, ...style }, available, rest, newId), ...style } : style
  }
  const scroll = config.tabBar === 'scroll'
  const now = placed(config, available)
  const inOrder: HideableTab[] = [...TAB_LIST.flatMap(({ id }) => (id === 'home' ? [] : [id as HideableTab])), ...(config.customTabs ?? []).map((t) => t.id)]
  let bar = [...now.bar]
  let more = [...now.more]
  const drop = (tabs: HideableTab[]): void => {
    bar = bar.filter((t) => !tabs.includes(t))
    more = more.filter((t) => !tabs.includes(t))
  }
  const add = (tabs: HideableTab[]): void => {
    for (const tab of inOrder) if (tabs.includes(tab) && !bar.includes(tab) && !more.includes(tab)) (bar.length < BAR_ROOM && !(scroll && more.length) ? bar : more).push(tab)
  }
  const match = matching(config, available, request)
  if (match || (request.only !== undefined && request.only !== null)) {
    const only = match ?? tabsIn(config, available, request.only)
    if (!only.length) throw new ChangeError(match ? 'They have no tabs like that, so it would leave no games tabs at all.' : 'That would leave no games tabs at all.')
    drop([...bar, ...more].filter((t) => !APART.includes(t) && !only.includes(t)))
    // The room that makes in the bar goes to those waiting in More.
    while (bar.length < BAR_ROOM && more.length) bar.push(more.shift()!)
    add(only)
  }
  const show = tabsIn(config, available, request.show)
  const hide = tabsIn(config, available, request.hide)
  const first = tabsIn(config, available, request.first)
  const toMore = tabsIn(config, available, request.more).filter((t) => !first.includes(t))
  drop(hide)
  add(show)
  if (first.length) {
    drop(first)
    bar = [...first, ...bar]
  }
  if (toMore.length) {
    drop(toMore)
    // (To the end of a scrolling bar.)
    more = scroll ? [...more, ...toMore] : [...toMore, ...more]
  }
  more = [...bar.splice(BAR_ROOM), ...more]

  // Saved as Settings → Tabs saves it: tabs with nothing in them keep where they were.
  const listed = new Set<HideableTab>(available)
  const kept = (tabs: HideableTab[] | undefined): HideableTab[] => (tabs ?? []).filter((t) => !listed.has(t))
  const off = available.filter((t) => !bar.includes(t) && !more.includes(t))
  let patch: Partial<Config> = {
    tabLayout: { bar: [...bar, ...kept(config.tabLayout?.bar)], more: [...more, ...kept(config.tabLayout?.more)] },
    tabsHidden: [...off, ...kept(config.tabsHidden)]
  }
  if (request.combine) {
    const { name, systems, hide_own } = request.combine as { name?: unknown; systems?: unknown; hide_own?: unknown }
    const chosen = tabsIn(config, available, systems).filter((t): t is ConsoleTab => !!systemFacts(t))
    let draft
    try {
      draft = cleanDraft({ name: String(name ?? ''), systems: chosen, hideOwn: hide_own === true }, chosen)
    } catch (err) {
      throw new ChangeError((err as Error).message)
    }
    patch = { ...patch, ...withCustomTab({ ...config, ...patch }, { id: newId, ...draft }, { bar, more }) }
  }
  return patch
}

const list = (names: string[], most = 6): string => (names.length > most + 1 ? `${names.slice(0, most).join(', ')} and ${names.length - most} more` : names.join(', '))
const tabs = (n: number): string => `${n} ${n === 1 ? 'tab' : 'tabs'}`

/** The change with its card, and whether it's small enough to just do. */
export function proposeTabs(config: Config, available: HideableTab[], request: TabRequest, lookup: (config: Config) => Promise<HideableTab[]>, newId = newCustomId(config.customTabs ?? [])): Proposal & { small: boolean } {
  const patch = changeTabs(config, available, request, newId)
  const next = { ...config, ...patch }
  const before = placed(config, available)
  const after = placed(next, request.combine ? [...available, newId] : available)
  const was = [...before.bar, ...before.more]
  const is = [...after.bar, ...after.more]
  if (before.bar.join() === after.bar.join() && before.more.join() === after.more.join() && config.tabBar === next.tabBar) throw new ChangeError('Nothing would change: the tabs are like that already.')
  const scroll = next.tabBar === 'scroll'
  const names = (ids: HideableTab[]): string[] => ids.map((id) => nameOf(next, id))
  const shown = is.filter((t) => !was.includes(t) && t !== newId)
  const hidden = was.filter((t) => !is.includes(t))
  const made = next.customTabs?.find((t) => t.id === newId)
  const lines = [
    made && `Makes a tab, ${made.name}, of ${list(names(made.systems))}`,
    shown.length && `Shows ${list(names(shown))}`,
    hidden.length && `Hides ${tabs(hidden.length)}: ${list(names(hidden))}`,
    config.tabBar !== next.tabBar && (scroll ? 'The top bar scrolls through every tab' : 'The top bar stays put, with the rest in More'),
    !scroll && (after.more.length ? `${tabs(after.more.length)} in More` : before.more.length && 'Nothing left in More')
  ].filter((l): l is string => !!l)
  const moved = tabsIn(config, available, request.first).length + tabsIn(config, available, request.more).length
  return {
    card: { title: String(request.title ?? '').replace(/["“”]/g, '').trim().slice(0, 60) || 'Your tabs', bar: barNames(names(after.bar), names(after.more), scroll), lines },
    patch: async (at) => changeTabs(at, await lookup(at), request, newId),
    small: (request.only === undefined || request.only === null) && !matching(config, available, request) && !request.combine && shown.length + hidden.length + moved <= SMALL
  }
}

/** Every tab, for the assistant: "id | name | what it is | where it is". `games`: how many, when it may know. */
export function describeTabs(config: Config, available: HideableTab[], games?: Map<string, number>): string {
  const { bar, more } = placed(config, available)
  const line = (id: HideableTab, where: string): string => {
    const facts = systemFacts(id)
    const custom = config.customTabs?.find((t) => t.id === id)
    const about = custom ? `your own tab of ${custom.systems.map((s) => nameOf(config, s)).join(', ')}` : facts ? [facts.kind, facts.maker, facts.year].filter(Boolean).join(', ') : id === 'steam' ? 'PC games' : 'not games'
    const n = games?.get(id)
    return [id, nameOf(config, id), about, ...(n ? [`${n} games`] : []), where].join(' | ')
  }
  const off = available.filter((t) => !bar.includes(t) && !more.includes(t) && (!isBoardTab(t) || config.arcadeSplit || isCustomTab(t)))
  const boards = available.filter((t) => isBoardTab(t) && !config.arcadeSplit && !bar.includes(t) && !more.includes(t))
  const scroll = config.tabBar === 'scroll'
  return [
    scroll
      ? 'The top bar scrolls through Home and every tab that shows (its style is scroll): there is no More. In order:'
      : `The top bar has Home, then room for ${BAR_ROOM}; the rest that show are on its last tab, More (its style is locked). In order:`,
    ...bar.map((t, i) => line(t, `bar ${i + 1}`)),
    ...more.map((t, i) => line(t, scroll ? `bar ${bar.length + i + 1}` : `more ${i + 1}`)),
    ...off.map((t) => line(t, 'hidden')),
    ...boards.map((t) => line(t, 'inside Arcade'))
  ].join('\n')
}
