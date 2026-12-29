import { describe, expect, it } from 'vitest'
import type { Config } from './config'
import type { LookContext } from './lookChanges'
import { proposeSetup, removeSetup, renameSetup, saveSetup, setupHeard, setupRows, useSetup } from './setupChanges'

const ctx: LookContext = { tracks: { music: [], ambience: [] }, playlists: [], backdrops: [], tabs: [], library: true }
/** As it comes back from the file. */
const kept = (...parts: Partial<Config>[]): Config => JSON.parse(JSON.stringify(Object.assign({}, ...parts))) as Config
const usual = { theme: 'pistontv', backdrop: 'studio', tabsHidden: ['nes'], customTabs: [{ id: 'custom:a', name: 'Sega', systems: ['genesis', 'saturn'] }] } as unknown as Config
const nineties = kept(usual, { backdrop: 'tunnel', musicLevel: 30, tabsHidden: ['steam', 'nes'] })
const saved = kept(nineties, saveSetup(nineties, ' “90s Night” ').patch)

describe('setups', () => {
  it('comes back to it, and then to how it was, settings that weren’t set included', () => {
    const now = kept(usual, { setups: saved.setups })
    const on = kept(now, useSetup(now, saved.setups![0].id))
    expect(on).toMatchObject({ backdrop: 'tunnel', musicLevel: 30, tabsHidden: ['steam', 'nes'] })
    expect(setupRows(on)[0]).toMatchObject({ name: '90s Night', about: 'Tabs, looks and sound', on: true })
    expect(setupRows(kept(on, { musicLevel: 80 }))[0].on).toBe(false)
    expect(kept(on, useSetup(on, 'before'))).toEqual(now)
  })

  it('trying another keeps the way back to how it first was', () => {
    const two = kept(usual, { setups: saved.setups })
    const both = kept(two, saveSetup(kept(two, { backdrop: 'sea' }), 'Calm').patch)
    const one = kept(both, useSetup(both, '90s night'))
    const other = kept(one, useSetup(one, 'calm'))
    expect(kept(other, useSetup(other, 'before')).backdrop).toBe('studio')
  })

  it('keeps only the parts asked for, and never tabs you’ve combined', () => {
    const { setup } = saveSetup(usual, 'Quiet', { parts: ['sound'] })
    expect(Object.keys(setup.settings).sort()).toEqual(['ambience', 'ambienceLevel', 'music', 'musicLevel'])
    expect(saved.setups![0].settings).not.toHaveProperty('customTabs')
  })

  it('doesn’t save over one, or take its name, unasked', () => {
    expect(() => saveSetup(saved, '90S night')).toThrow('already')
    const over = saveSetup(saved, '90s night', { replace: true }).patch.setups!
    expect(over).toHaveLength(1)
    expect(over[0].id).toBe(saved.setups![0].id)
    const two = kept(saved, saveSetup(saved, 'Calm').patch)
    expect(() => renameSetup(two, two.setups![1].id, '90s night')).toThrow('already')
    expect(removeSetup(two, two.setups![1].id).setups).toHaveLength(1)
  })

  it('the card says what changes, and an unknown one names those there are', () => {
    const now = kept(usual, { setups: saved.setups })
    const { card } = proposeSetup(now, '90s night', ctx, ['steam', 'nes', 'snes'])
    expect(card).toMatchObject({ title: '90s Night', bar: ['Home', 'SNES'], lines: expect.arrayContaining(['Backdrop: Studio → Star Tunnel']) })
    expect(() => proposeSetup(now, 'disco', ctx, [])).toThrow('90s Night')
    expect(() => proposeSetup(now, 'before', ctx, [])).toThrow('nothing to go back to')
  })

  it('hears its name, and leaves searches alone', () => {
    for (const said of ['90s night', '90s Night.', 'Switch to 90s night', "let's do 90s night", 'turn on 90s night mode please', 'ok put on my 90s night setup', 'switch to my 90s night configuration']) expect(setupHeard(saved, said)?.name, said).toBe('90s Night')
    for (const said of ['90s racing games', 'night', 'play 90s night', 'games for a 90s night in', 'save this as 90s night']) expect(setupHeard(saved, said), said).toBeNull()
  })
})
