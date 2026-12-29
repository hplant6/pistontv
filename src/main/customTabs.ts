import { isBoardTab } from '../shared/arcade'
import { BAR_ROOM, isCustomTab, TAB_NAME_MAX } from '../shared/tabs'
import type { ConsoleTab, CustomTab, CustomTabId, HideableTab, TabArrangement } from '../shared/types'
import type { Config } from './config'

// The tabs you make (Settings → Tabs → New tab), each gathering several systems, and Arcade split
// into its boards. What a change does to the config, kept apart from the file for tests. A combined
// tab only points at its systems: making, changing or deleting one never touches games, favourites,
// play time or art, which are all kept by game.

export type CustomTabDraft = Omit<CustomTab, 'id'> & { id?: CustomTabId }

/** A draft from the page, made safe to keep: a name that fits the bar, systems there are, each once. */
export function cleanDraft(draft: CustomTabDraft, systems: readonly ConsoleTab[]): Omit<CustomTab, 'id'> {
  const name = String(draft.name ?? '').replace(/\s+/g, ' ').trim().slice(0, TAB_NAME_MAX).trim()
  const chosen = [...new Set(Array.isArray(draft.systems) ? draft.systems : [])].filter((tab) => systems.includes(tab))
  if (!name) throw new Error('A tab needs a name.')
  if (!chosen.length) throw new Error('Choose at least one system.')
  return {
    name,
    systems: chosen,
    ...(draft.logo && chosen.includes(draft.logo) ? { logo: draft.logo } : {}),
    ...(draft.hideOwn ? { hideOwn: true } : {})
  }
}

/** The systems whose own tabs a set of combined tabs wants off. */
const wantsOff = (tabs: CustomTab[]): Set<ConsoleTab> => new Set(tabs.filter((tab) => tab.hideOwn).flatMap((tab) => tab.systems))

/**
 * The own tabs switched off and back on as combined tabs change. Only those switched off this way come back
 * (one you'd switched off yourself stays off), and only once no combined tab wants them off. One you've since
 * switched back on in Settings → Tabs is left on.
 */
function ownTabs(config: Config, next: CustomTab[]): Partial<Config> {
  const before = wantsOff(config.customTabs ?? [])
  const after = wantsOff(next)
  const off = new Set<HideableTab>(config.tabsHidden ?? [])
  const hid = new Set(config.tabsHidByCustom ?? [])
  for (const tab of [...hid])
    if (!after.has(tab)) {
      hid.delete(tab)
      off.delete(tab)
    }
  for (const tab of after)
    if (!before.has(tab) && !off.has(tab)) {
      hid.add(tab)
      off.add(tab)
    }
  return { tabsHidden: [...off], tabsHidByCustom: [...hid] }
}

/** One changed, or a new one: at the end of the bar if there's room, else first in More (a scrolling bar: at its end). `shown` is where the tabs are now. */
export function withCustomTab(config: Config, tab: CustomTab, shown: TabArrangement): Partial<Config> {
  const tabs = config.customTabs ?? []
  const next = tabs.some((t) => t.id === tab.id) ? tabs.map((t) => (t.id === tab.id ? tab : t)) : [...tabs, tab]
  const own = ownTabs(config, next)
  if (next.length === tabs.length) return { customTabs: next, ...own }
  // From where they are now, with those that are empty just now (and so not in `shown`) kept where they were.
  const listed = new Set([...shown.bar, ...shown.more])
  const kept = (saved: HideableTab[] | undefined): HideableTab[] => (saved ?? []).filter((t) => !listed.has(t))
  const off = new Set(own.tabsHidden)
  const scroll = config.tabBar === 'scroll'
  const room = shown.bar.filter((t) => !off.has(t)).length < BAR_ROOM && !(scroll && shown.more.length)
  return {
    customTabs: next,
    ...own,
    tabLayout: {
      bar: [...shown.bar, ...(room ? [tab.id] : []), ...kept(config.tabLayout?.bar)],
      more: [...(room || scroll ? [] : [tab.id]), ...shown.more, ...(!room && scroll ? [tab.id] : []), ...kept(config.tabLayout?.more)]
    }
  }
}

/** One deleted, with what was kept for it: its place, sections and backdrop. */
export function withoutCustomTab(config: Config, id: CustomTabId): Partial<Config> {
  const next = (config.customTabs ?? []).filter((tab) => tab.id !== id)
  const { tabsHidden, ...own } = ownTabs(config, next)
  const without = <T>(record: Record<string, T> | undefined): Record<string, T> | undefined =>
    record && Object.fromEntries(Object.entries(record).filter(([tab]) => tab !== id))
  return {
    customTabs: next,
    ...own,
    tabsHidden: tabsHidden?.filter((tab) => tab !== id),
    ...(config.tabLayout ? { tabLayout: { bar: config.tabLayout.bar.filter((t) => t !== id), more: config.tabLayout.more.filter((t) => t !== id) } } : {}),
    tabSections: without(config.tabSections),
    tabBackdrops: without(config.tabBackdrops)
  }
}

/** Arcade's boards as tabs of their own (each one with games), or all off again. */
export function withSplitArcade(config: Config, on: boolean): Partial<Config> {
  const others = (tabs: HideableTab[]): HideableTab[] => tabs.filter((tab) => !isBoardTab(tab))
  return {
    arcadeSplit: on,
    tabsHidden: others(config.tabsHidden ?? []),
    ...(config.tabLayout && !on ? { tabLayout: { bar: others(config.tabLayout.bar), more: others(config.tabLayout.more) } } : {})
  }
}

export const newCustomId = (taken: readonly CustomTab[], now = Date.now()): CustomTabId => {
  let id: CustomTabId = `custom:${now.toString(36)}`
  while (taken.some((tab) => tab.id === id)) id = `custom:${(++now).toString(36)}`
  return id
}

/** The combined tabs that gather any of these systems. */
export const gathering = (config: Config, systems: readonly string[]): CustomTabId[] =>
  (config.customTabs ?? []).filter((tab) => isCustomTab(tab.id) && tab.systems.some((s) => systems.includes(s))).map((tab) => tab.id)
