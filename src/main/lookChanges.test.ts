import { describe, expect, it } from 'vitest'
import type { Config } from './config'
import { changeLooks, describeLooks, lookSettings, proposeLooks, type LookContext } from './lookChanges'

const ctx: LookContext = {
  tracks: { music: [{ file: 'builtin:dusk', name: 'Dusk', builtIn: true }, { file: 'Private Song.mp3', name: 'Private Song' }], ambience: [{ file: 'builtin:rain', name: 'Rain', builtIn: true }] },
  playlists: [{ id: 'p1', name: 'Our wedding' }],
  backdrops: [],
  tabs: [{ id: 'snes', name: 'SNES' }, { id: 'music', name: 'Music' }],
  library: true
}
const config = {} as Config
const propose = (settings: object, on = config, more = {}) => proposeLooks(on, ctx, { title: 'T', settings, ...more })

describe('looks and sound', () => {
  it('every setting takes every value it offers, and reads back as it', () => {
    const all = lookSettings(ctx)
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length)
    for (const s of all)
      for (const v of s.choices ? s.choices.map((c) => c.id) : [0, 37, 100]) {
        const next = JSON.parse(JSON.stringify({ ...config, ...changeLooks(config, all, { settings: { [s.id]: v } }) })) as Config
        expect([s.id, s.read(next)]).toEqual([s.id, v])
      }
  })

  it('every setting starts at one of its own values', () => {
    for (const s of lookSettings(ctx)) if (s.choices) expect(s.choices.map((c) => c.id), s.id).toContain(s.read(config))
  })

  it('refuses what isn’t there, saying what is', () => {
    expect(() => propose({ backdrop: 'volcano' })).toThrow(/sea, cityrain/)
    expect(() => propose({ steamGridDbKey: 'x' })).toThrow('no setting called')
    expect(() => propose({ music_volume: 'loud' })).toThrow('whole number')
    expect(() => propose({})).toThrow('Nothing to change')
    expect(() => propose({ backdrop: 'sea' })).toThrow('already')
  })

  it('takes names, true and false, and keeps volumes in range', () => {
    expect(changeLooks(config, lookSettings(ctx), { settings: { backdrop: 'Northern Lights', studio_motion: false, music_volume: 140 } })).toEqual({ backdrop: 'aurora', studioMotion: false, musicLevel: 100 })
  })

  it('a theme brings its backdrop, unless another was picked', () => {
    const all = lookSettings(ctx)
    expect(changeLooks({ backdrop: 'studio' } as Config, all, { settings: { theme: 'slate' } })).toEqual({ theme: 'slate', backdrop: 'drift' })
    expect(changeLooks({ backdrop: 'aurora' } as Config, all, { settings: { theme: 'slate' } })).toEqual({ theme: 'slate' })
    expect(changeLooks({ backdrop: 'studio' } as Config, all, { settings: { backdrop: 'waves', theme: 'slate' } }).backdrop).toBe('waves')
  })

  it('Ink’s layouts are its own: changing them leaves the other themes’', () => {
    const ink = { theme: 'ink', views: { tabLayout: 'grid', tabViews: { snes: 'sections' } } } as Config
    const next = { ...ink, ...changeLooks(ink, lookSettings(ctx), { settings: { layout: 'sections', 'layout.snes': 'grid' } }) }
    expect(next.views).toEqual({ tabLayout: 'grid', tabViews: { snes: 'sections' }, inkLayout: 'sections', inkViews: { snes: 'grid' } })
  })

  it('a Slate style and an option altering it go together, whichever is named first', () => {
    const { themeOptions } = changeLooks(config, lookSettings(ctx), { settings: { slate_accent: 'rose', slate_style: 'tonal' } })
    expect(themeOptions!.slate).toMatchObject({ surface: 'tonal', accent: 'rose' })
  })

  it('exact requests are done at once; suggestions and big ones offered', () => {
    expect(propose({ backdrop: 'aurora' }).small).toBe(true)
    expect(propose({ backdrop: 'aurora' }, config, { suggestion: true }).small).toBe(false)
    expect(propose({ backdrop: 'aurora', music_volume: 10, visualizer: 'orb', ambience: 'builtin:rain' }).small).toBe(false)
    expect(propose({ backdrop: 'aurora', music_volume: 30 }).card.lines).toEqual(['Backdrop: Sea → Northern Lights', 'Music volume: 50% → 30%'])
  })

  it('a tab set apart, and following the rest again', () => {
    const all = lookSettings(ctx)
    const views = changeLooks({ views: { listArt: 'video' } } as Config, all, { settings: { 'layout.snes': 'list' } })
    expect(views).toEqual({ views: { listArt: 'video', tabViews: { snes: 'list' } } })
    expect(changeLooks(views as Config, all, { settings: { 'layout.snes': 'default' } })).toEqual({ views: { listArt: 'video', tabViews: {} } })
  })

  it('names of their own music are only told once the library is allowed', () => {
    expect(describeLooks(config, ctx)).toContain('Our wedding')
    const text = describeLooks({ music: 'Private Song.mp3' } as Config, { ...ctx, library: false })
    expect(text).not.toMatch(/Our wedding|Private Song/)
    expect(text).toContain('one of their own')
  })
})
