import { describe, expect, it } from 'vitest'
import { TAB_LIST } from '../shared/tabs'
import { SYSTEM_FACTS } from '../shared/systemFacts'
import { EXHIBITS } from '../renderer/src/background/museum/exhibits'
import type { HideableTab } from '../shared/types'
import type { Config } from './config'
import { changeTabs, describeTabs, proposeTabs } from './tabChanges'

const HAVE: HideableTab[] = ['steam', 'apps', 'media', 'music', 'switch', 'ps2', 'psx', 'n64', 'nes', 'snes', 'genesis', 'saturn', 'dreamcast', 'gba', 'c64', 'arcade', 'model2']
const config = {} as Config
const lookup = async (): Promise<HideableTab[]> => HAVE
const change = (request: object, on = config) => changeTabs(on, HAVE, request, 'custom:new')

describe('changeTabs', () => {
  it('shows only the ones named, leaving Apps, Video and Music', () => {
    const { tabLayout, tabsHidden } = change({ only: ['psx', 'n64', 'snes', 'saturn', 'dreamcast'] })
    expect([...tabLayout!.bar].sort()).toEqual(['apps', 'dreamcast', 'media', 'music', 'n64', 'psx', 'saturn', 'snes'])
    expect(tabLayout!.more).toEqual([])
    expect(tabsHidden).toContain('steam')
    expect(tabsHidden).toContain('nes')
  })

  it('picks a decade’s consoles itself, with the Genesis among the 90s’', () => {
    const { tabLayout, tabsHidden } = change({ only_from: 1990, only_to: 1999, only_kind: 'console' })
    expect([...tabLayout!.bar].sort()).toEqual(['apps', 'dreamcast', 'genesis', 'media', 'music', 'n64', 'psx', 'saturn', 'snes'])
    expect(tabsHidden).toEqual(expect.arrayContaining(['steam', 'nes', 'gba', 'ps2', 'c64', 'arcade']))
    expect(change({ only_from: 1990, only_to: 1999 }).tabLayout).toEqual(tabLayout)
  })

  it('picks a maker’s, consoles and handhelds, and says when there are none', () => {
    expect([...change({ only_maker: 'Nintendo' }).tabLayout!.bar].sort()).toEqual(['apps', 'gba', 'media', 'music', 'n64', 'nes', 'snes', 'switch'])
    expect(() => change({ only_maker: 'Atari' })).toThrow('no tabs like that')
  })

  it('brings back one that was hidden, by its name too', () => {
    const now = { tabsHidden: ['nes'], tabLayout: { bar: ['steam'], more: [] } } as unknown as Config
    expect(change({ show: ['NES'] }, now).tabsHidden).not.toContain('nes')
  })

  it('puts tabs first in the order asked, the bar never overfull', () => {
    const { bar, more } = change({ first: ['snes', 'gba'] }).tabLayout!
    expect(bar.slice(0, 2)).toEqual(['snes', 'gba'])
    expect(bar).toHaveLength(9)
    expect(new Set([...bar, ...more]).size).toBe(bar.length + more.length)
  })

  it('makes a tab of several, hiding their own', () => {
    const patch = change({ combine: { name: 'Sega', systems: ['genesis', 'saturn', 'dreamcast'], hide_own: true } })
    expect(patch.customTabs).toEqual([{ id: 'custom:new', name: 'Sega', systems: ['genesis', 'saturn', 'dreamcast'], hideOwn: true }])
    expect(patch.tabsHidden).toEqual(expect.arrayContaining(['genesis', 'saturn', 'dreamcast']))
  })

  it('keeps the place of a tab with nothing in it now', () => {
    const now = { tabLayout: { bar: ['wii', 'steam'], more: [] }, tabsHidden: ['xbox'] } as unknown as Config
    const patch = change({ hide: ['c64'] }, now)
    expect(patch.tabLayout!.bar).toContain('wii')
    expect(patch.tabsHidden).toContain('xbox')
  })

  it('says which names it doesn’t know, and refuses to hide every game', () => {
    expect(() => change({ hide: ['commodore 65'] })).toThrow('commodore 65')
    expect(() => change({ only: [] })).toThrow('no games tabs')
  })
})

describe('proposeTabs', () => {
  it('a tab or two is done at once; more is offered', () => {
    expect(proposeTabs(config, HAVE, { title: 'x', hide: ['c64'] }, lookup).small).toBe(true)
    expect(proposeTabs(config, HAVE, { title: 'x', hide: ['c64', 'nes', 'gba'] }, lookup).small).toBe(false)
    expect(proposeTabs(config, HAVE, { title: 'x', only: ['snes'] }, lookup).small).toBe(false)
  })
  it('the card says what it does', () => {
    const { card } = proposeTabs(config, HAVE, { title: '90s consoles', only: ['psx', 'n64'] }, lookup)
    expect(card.bar).toEqual(['Home', 'Apps', 'Video', 'Music', 'PSX', 'N64'])
    expect(card.lines[0]).toMatch(/^Hides 11 tabs: Steam, Switch/)
  })
  it('says when it’s like that already', () => {
    const only = { tabsHidden: HAVE.filter((t) => t !== 'snes'), tabLayout: { bar: ['snes'], more: [] } } as unknown as Config
    expect(() => proposeTabs(only, HAVE, { only: ['snes'] }, lookup)).toThrow('already')
  })
})

describe('describeTabs', () => {
  it('gives what each is, and where', () => {
    const text = describeTabs(config, HAVE, new Map([['snes', 12]]))
    expect(text).toMatch(/snes \| SNES \| console, Nintendo, 1991 \| 12 games \| (bar|more) \d/)
    expect(text).toContain('model2 | Model 2 | arcade, Sega, 1993 | inside Arcade')
  })
})

describe('SYSTEM_FACTS', () => {
  it('has every system’s tab', () => {
    const systems = TAB_LIST.map((t) => t.id).filter((id) => !['home', 'steam', 'apps', 'media', 'music'].includes(id))
    expect(Object.keys(SYSTEM_FACTS).sort()).toEqual([...systems].sort())
  })
  it('agrees with the Console Museum on consoles’ years', () => {
    // The Museum's Game & Watch, DS and MSX2 are later machines than the first.
    const later = ['gameandwatch', 'nds', 'msx2', 'msx1', 'pc88', 'pc98', 'atarist', 'archimedes', 'arduboy']
    for (const e of EXHIBITS) {
      const facts = (SYSTEM_FACTS as Record<string, { year?: number }>)[e.model]
      if (facts?.year && !later.includes(e.model)) expect([e.model, facts.year]).toEqual([e.model, e.year])
    }
  })
})

describe('a top bar that scrolls', () => {
  const many = { tabBar: 'scroll', tabLayout: { bar: ['steam', 'apps', 'media', 'music', 'switch', 'ps2', 'psx', 'n64', 'nes'], more: ['snes', 'genesis'] } } as Config

  it('is switched on and off without moving a tab', async () => {
    expect(change({ style: 'scroll' }, { ...many, tabBar: undefined })).toEqual({ tabBar: 'scroll' })
    expect(change({ style: 'locked' }, many)).toEqual({ tabBar: undefined })
    const { card } = proposeTabs({ ...many, tabBar: undefined }, HAVE, { title: 'All my tabs', style: 'scroll' }, lookup)
    expect(card.lines).toEqual(['The top bar scrolls through every tab'])
    expect(card.bar).not.toContain('More')
    expect(card.bar!.at(-1)).toMatch(/^and \d+ more$/)
    expect(() => proposeTabs(many, HAVE, { title: 'x', style: 'scroll' }, lookup)).toThrow('already')
  })

  it('takes new tabs at its end', () => {
    const { tabLayout } = change({ hide: ['steam'], show: ['gba'] }, { ...many, tabsHidden: ['gba'] })
    expect([...tabLayout!.bar, ...tabLayout!.more].at(-1)).toBe('gba')
    const made = change({ combine: { name: 'Sega', systems: ['genesis', 'saturn'] } }, many)
    expect(made.tabLayout!.more.at(-1)).toBe('custom:new')
  })

  it('says so to the assistant, with no More', () => {
    const said = describeTabs(many, HAVE)
    expect(said).toContain('there is no More')
    expect(said).toContain('| bar 10')
    expect(said).not.toContain('| more 1')
  })
})
