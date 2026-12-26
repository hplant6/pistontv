import { describe, expect, it } from 'vitest'
import { BOARD_TABS } from '../shared/arcade'
import { arrangeTabs, BAR_ROOM, playlistTakes, TAB_NAME_MAX } from '../shared/tabs'
import type { ConsoleTab, CustomTab, HideableTab } from '../shared/types'
import type { Config } from './config'
import { cleanDraft, gathering, newCustomId, withCustomTab, withoutCustomTab, withSplitArcade } from './customTabs'
import { withoutPlace } from './playlists'

const sega: CustomTab = { id: 'custom:a', name: 'Sega', systems: ['saturn', 'dreamcast'] }
const small = { bar: ['steam', 'saturn'] as HideableTab[], more: ['dreamcast', 'snes'] as HideableTab[] }
const apply = (config: Config, patch: Partial<Config>): Config => ({ ...config, ...patch })

describe('combined tabs', () => {
  it('keeps a name that fits, and each system once', () => {
    const all: ConsoleTab[] = ['saturn', 'dreamcast']
    expect(cleanDraft({ name: '  My   Sega ', systems: ['saturn', 'saturn', 'gone' as ConsoleTab], logo: 'dreamcast' }, all)).toEqual({ name: 'My Sega', systems: ['saturn'] })
    expect(cleanDraft({ name: 'x'.repeat(60), systems: ['saturn'] }, all).name).toHaveLength(TAB_NAME_MAX)
    expect(() => cleanDraft({ name: ' ', systems: ['saturn'] }, all)).toThrow()
    expect(() => cleanDraft({ name: 'Sega', systems: [] }, all)).toThrow()
  })

  it('puts a new one in the bar if there’s room, else first in More', () => {
    expect(withCustomTab({}, sega, small).tabLayout).toEqual({ bar: ['steam', 'saturn', 'custom:a'], more: ['dreamcast', 'snes'] })
    const full = ['steam', 'apps', 'media', 'music', 'switch', 'ps2', 'psx', 'nes', 'snes'] as HideableTab[]
    expect(full).toHaveLength(BAR_ROOM)
    expect(withCustomTab({}, sega, { bar: full, more: ['saturn'] }).tabLayout).toEqual({ bar: full, more: ['custom:a', 'saturn'] })
  })

  it('keeps the places of tabs that are empty just now', () => {
    const config: Config = { tabLayout: { bar: ['steam', 'ps3', 'saturn'], more: ['snes', 'dreamcast', 'wii'] } }
    expect(withCustomTab(config, sega, { bar: ['steam', 'saturn'], more: ['snes', 'dreamcast'] }).tabLayout).toEqual({
      bar: ['steam', 'saturn', 'custom:a', 'ps3'],
      more: ['snes', 'dreamcast', 'wii']
    })
  })

  it('changes one in place, leaving where tabs go alone', () => {
    const config = apply({}, withCustomTab({}, sega, small))
    const patch = withCustomTab(config, { ...sega, name: 'SEGA' }, small)
    expect(patch.customTabs).toEqual([{ ...sega, name: 'SEGA' }])
    expect(patch.tabLayout).toBeUndefined()
  })

  it('hides its systems’ own tabs, and brings back only those it hid', () => {
    // Dreamcast was already off: that was their choice, so it stays off afterwards.
    let config: Config = { tabsHidden: ['dreamcast'] }
    config = apply(config, withCustomTab(config, { ...sega, hideOwn: true }, small))
    expect(config.tabsHidden).toEqual(['dreamcast', 'saturn'])
    const off = apply(config, withCustomTab(config, sega, small))
    expect(off.tabsHidden).toEqual(['dreamcast'])
    expect(apply(config, withoutCustomTab(config, 'custom:a')).tabsHidden).toEqual(['dreamcast'])
  })

  it('leaves an own tab off while another combined tab still wants it off', () => {
    let config: Config = {}
    config = apply(config, withCustomTab(config, { ...sega, hideOwn: true }, small))
    config = apply(config, withCustomTab(config, { id: 'custom:b', name: '32-bit', systems: ['saturn', 'psx'], hideOwn: true }, small))
    config = apply(config, withoutCustomTab(config, 'custom:a'))
    expect(new Set(config.tabsHidden)).toEqual(new Set(['saturn', 'psx']))
    config = apply(config, withoutCustomTab(config, 'custom:b'))
    expect(config.tabsHidden).toEqual([])
  })

  it('leaves on an own tab switched back on since', () => {
    let config = apply({}, withCustomTab({}, { ...sega, hideOwn: true }, small))
    config = { ...config, tabsHidden: ['dreamcast'] }
    config = apply(config, withCustomTab(config, { ...sega, name: 'SEGA', hideOwn: true }, small))
    expect(config.tabsHidden).toEqual(['dreamcast'])
  })

  it('deletes one with everything kept for it, and nothing else', () => {
    const config: Config = {
      customTabs: [sega],
      tabLayout: { bar: ['steam', 'custom:a'], more: ['snes'] },
      tabSections: { 'custom:a': [], snes: [] },
      tabBackdrops: { 'custom:a': 'sea', snes: 'drift' },
      favorites: { prime: 'Prime Video' }
    }
    expect(withoutCustomTab(config, 'custom:a')).toEqual({
      customTabs: [],
      tabsHidden: [],
      tabsHidByCustom: [],
      tabLayout: { bar: ['steam'], more: ['snes'] },
      tabSections: { snes: [] },
      tabBackdrops: { snes: 'drift' }
    })
  })

  it('gives each a new id, and finds those gathering a system', () => {
    expect(newCustomId([], 1000)).toBe('custom:rs')
    expect(newCustomId([{ ...sega, id: 'custom:rs' }], 1000)).toBe('custom:rt')
    expect(gathering({ customTabs: [sega] }, ['saturn'])).toEqual(['custom:a'])
    expect(gathering({ customTabs: [sega] }, ['snes'])).toEqual([])
  })

  it('puts a playlist that showed only on a deleted tab on Home', () => {
    const lists = [
      { id: '1', name: 'A', items: [], showOn: ['custom:a' as const] },
      { id: '2', name: 'B', items: [], showOn: ['custom:a' as const, 'snes' as const] },
      { id: '3', name: 'C', items: [], showOn: [] }
    ]
    expect(withoutPlace(lists, 'custom:a').map((p) => p.showOn)).toEqual([['home'], ['snes'], []])
    expect(playlistTakes(['custom:a'], ['saturn', 'custom:a'])).toBe(true)
  })
})

describe('Arcade split into its boards', () => {
  const available: HideableTab[] = ['steam', 'arcade', 'cps2', 'mame', 'custom:a']

  it('leaves the boards off until it’s split', () => {
    expect(arrangeTabs(available, [])).toEqual({ bar: ['steam', 'arcade', 'custom:a'], more: [] })
    expect(arrangeTabs(available, [], undefined, true).bar).toEqual(['steam', 'arcade', 'cps2', 'mame', 'custom:a'])
  })

  it('shows one board put somewhere without splitting', () => {
    expect(arrangeTabs(available, [], { bar: ['cps2'], more: [] }).bar).toEqual(['cps2', 'steam', 'arcade', 'custom:a'])
  })

  it('splits though Settings had listed the boards as off, and puts them away again', () => {
    const saved: Config = { tabsHidden: ['wii', ...BOARD_TABS], tabLayout: { bar: ['steam', 'arcade'], more: [] } }
    const split = apply(saved, withSplitArcade(saved, true))
    expect(split.tabsHidden).toEqual(['wii'])
    expect(arrangeTabs(available, split.tabsHidden!, split.tabLayout, split.arcadeSplit).bar).toContain('cps2')
    const back = apply(split, withSplitArcade({ ...split, tabLayout: { bar: ['steam', 'cps2'], more: ['mame', 'arcade'] } }, false))
    expect(back.tabLayout).toEqual({ bar: ['steam'], more: ['arcade'] })
  })
})
