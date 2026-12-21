import { describe, expect, it } from 'vitest'
import { buttonsOf, handle, initialState, menuColumns, menuRows, STYLE_REVEAL_MS, styleMoving, styleReveal, type PlayerState } from './playerUi'
import { renderOsd, subtitleMargin } from './playerOsd'
import { DEFAULT_SUBTITLE_STYLE, SUBTITLE_FONTS, SUBTITLE_SIZES, subtitleProperties, subtitleStyleOf } from '../../shared/subtitleStyle'

const fonts = { display: 'Tilt Warp', body: 'Bricolage Grotesque 96pt ExtraBold', bodyBold: 'Bricolage Grotesque 96pt ExtraBold ExtraBold' }

function withSubtitles(over: Partial<PlayerState> = {}): PlayerState {
  return {
    ...initialState('Bugonia', '2025', 0),
    loading: false,
    duration: 7200,
    audio: [{ id: 1, name: 'English' }],
    subtitles: [{ id: 1, name: 'English' }],
    sid: 1,
    ...over
  }
}

describe('subtitle style', () => {
  // Audio & subtitles, opened from its button.
  const open = (over: Partial<PlayerState> = {}): PlayerState => handle({ ...withSubtitles(over), row: 'buttons', button: 'tracks', barUntil: 1000 }, 'select', 100)[0]
  const at = (state: PlayerState, column: 'font' | 'size', row: number): PlayerState => ({ ...state, menu: { column, row } })

  it('puts Font and Size in Audio & subtitles when there are subtitles, with no button of their own', () => {
    expect(buttonsOf(withSubtitles())).toEqual(['stop', 'back', 'playPause', 'on', 'tracks', 'keys'])
    expect(menuColumns(withSubtitles())).toEqual(['audio', 'subtitles', 'font', 'size'])
    expect(menuColumns(withSubtitles({ subtitles: [], audio: [{ id: 1, name: 'a' }, { id: 2, name: 'b' }] }))).toEqual(['audio', 'subtitles'])
  })

  it('shows Font and Size only with subtitles on, opening out as they go on and closing as they go off', () => {
    expect(menuColumns(withSubtitles({ sid: null }))).toEqual(['audio', 'subtitles'])
    // Off, from the menu: it stays open, Font and Size closing.
    let state: PlayerState = { ...open(), menu: { column: 'subtitles', row: 0 } }
    ;[state] = handle(state, 'select', 1000)
    expect(state.menu).toEqual({ column: 'subtitles', row: 0 })
    expect(state.sid).toBeNull()
    expect(menuColumns(state)).toEqual(['audio', 'subtitles'])
    expect(styleMoving(state, 1100)).toBe(true)
    expect(styleReveal(state, 1100)).toBeGreaterThan(0)
    expect(styleReveal(state, 1000 + STYLE_REVEAL_MS)).toBe(0)
    // On again: open, easing out (more than half way at the halfway mark).
    state = { ...state, menu: { column: 'subtitles', row: 1 } }
    const [on, commands] = handle(state, 'select', 2000)
    expect(commands).toEqual([{ subtitle: 1 }])
    expect(on.menu).not.toBeNull()
    expect(menuColumns(on)).toEqual(['audio', 'subtitles', 'font', 'size'])
    expect(styleReveal(on, 2000)).toBe(0)
    expect(styleReveal(on, 2000 + STYLE_REVEAL_MS / 2)).toBeGreaterThan(0.5)
    expect(styleReveal(on, 2000 + STYLE_REVEAL_MS)).toBe(1)
    expect(styleMoving(on, 2000 + STYLE_REVEAL_MS)).toBe(false)
    // Mid-way it's drawn too, cut to the panel.
    expect(renderOsd(on, 2100, fonts)).toContain('\\clip(')
    // Already open as the menu opens: no movement.
    expect(styleReveal(open(), 100)).toBe(1)
  })

  it('lists the fonts, and the sizes then the black bar', () => {
    const state = withSubtitles()
    expect(menuRows(state, 'font').map((r) => r.name)).toEqual(SUBTITLE_FONTS.map((f) => f.name))
    expect(menuRows(state, 'size').map((r) => r.name)).toEqual([...SUBTITLE_SIZES.map((z) => z.name), 'Black bar'])
    expect([...menuRows(state, 'font'), ...menuRows(state, 'size')].filter((r) => r.checked).map((r) => r.id)).toEqual(['font:theme', 'size:medium', 'bar'])
  })

  it('moves across from the tracks to Font and Size', () => {
    let state = open()
    for (const input of ['right', 'right'] as const) [state] = handle(state, input, 110)
    expect(state.menu).toEqual({ column: 'font', row: 0 })
    ;[state] = handle(state, 'right', 120)
    expect(state.menu?.column).toBe('size')
  })

  it('applies a font or size at once and leaves the menu open; B closes it on its button', () => {
    const [picked, commands] = handle(at(open(), 'font', 1), 'select', 140)
    expect(picked.menu).not.toBeNull()
    expect(commands).toEqual([{ subtitleStyle: { ...DEFAULT_SUBTITLE_STYLE, font: SUBTITLE_FONTS[1].id } }])
    // The one already picked: nothing to do.
    expect(handle(picked, 'select', 150)[1]).toEqual([])
    const large = SUBTITLE_SIZES.findIndex((z) => z.id === 'large')
    const [sized, sizeCommands] = handle(at(picked, 'size', large), 'select', 160)
    expect(sized.menu).not.toBeNull()
    expect(sizeCommands).toEqual([{ subtitleStyle: { ...DEFAULT_SUBTITLE_STYLE, font: SUBTITLE_FONTS[1].id, size: 'large' } }])
    // The bar, off (a shadow instead) and on again.
    let [state] = handle(at(sized, 'size', SUBTITLE_SIZES.length), 'select', 170)
    expect(state.subStyle.background).toBe('shadow')
    ;[state] = handle(state, 'select', 180)
    expect(state.subStyle.background).toBe('bar')
    expect(handle(state, 'back', 190)[0]).toMatchObject({ menu: null, button: 'tracks' })
  })

  it("sets mpv's size for each", () => {
    const size = (s: string): number => Number(Object.fromEntries(subtitleProperties({ ...DEFAULT_SUBTITLE_STYLE, size: s }, 'Theme'))['sub-font-size'])
    expect(size('medium')).toBe(48)
    expect(size('small')).toBeLessThan(48)
    expect(size('large')).toBeGreaterThan(48)
    expect(size('xl')).toBeGreaterThan(size('large'))
  })

  it('draws each font in itself', () => {
    const ass = renderOsd(at(open(), 'font', 0), 100, fonts)
    expect(ass).toContain('Font')
    expect(ass).toContain('Size')
    for (const f of SUBTITLE_FONTS) if (f.family) expect(ass).toContain(`\\fn${f.family}`)
  })

  it('lifts the subtitles clear of the bar, and further for a menu', () => {
    const playing = withSubtitles({ barUntil: 1000 })
    expect(subtitleMargin(playing, 2000)).toBe(40)
    expect(subtitleMargin(playing, 500)).toBeGreaterThan(40)
    expect(subtitleMargin(open(), 500)).toBeGreaterThan(subtitleMargin(playing, 500))
  })

  it('pads the bar, and makes the shadow and the bar one choice', () => {
    const bar = Object.fromEntries(subtitleProperties({ font: 'theme', size: 'medium', background: 'bar' }, 'Theme'))
    expect(bar['sub-border-style']).toBe('background-box')
    expect(Number(bar['sub-outline-size'])).toBeGreaterThan(1.65)
    expect(bar['sub-font']).toBe('Theme')
    const shadow = Object.fromEntries(subtitleProperties({ font: 'inter', size: 'medium', background: 'shadow' }, 'Theme'))
    expect(shadow['sub-border-style']).toBe('outline-and-shadow')
    expect(Number(shadow['sub-shadow-offset'])).toBeGreaterThan(0)
    expect(shadow['sub-font']).toBe('Inter SemiBold')
  })

  it('falls back to the default for a style it no longer knows', () => {
    expect(subtitleStyleOf({ font: 'comic-sans', size: 'huge', background: 'neon' as never })).toEqual(DEFAULT_SUBTITLE_STYLE)
    // Saved before there were sizes: Medium.
    expect(subtitleStyleOf({ font: 'inter', background: 'outline' as never })).toEqual({ font: 'inter', size: 'medium', background: 'shadow' })
    expect(subtitleStyleOf({ font: 'inter', size: 'xl', background: 'bar' })).toEqual({ font: 'inter', size: 'xl', background: 'bar' })
    expect(subtitleStyleOf(undefined)).toEqual(DEFAULT_SUBTITLE_STYLE)
  })
})
