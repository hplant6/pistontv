import { describe, expect, it } from 'vitest'
import { buttonsOf, handle, initialState, menuColumns, menuRows, type PlayerState } from './playerUi'
import { renderOsd, subtitleMargin } from './playerOsd'
import { DEFAULT_SUBTITLE_STYLE, SUBTITLE_FONTS, subtitleProperties, subtitleStyleOf } from '../../shared/subtitleStyle'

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
  const open = (over: Partial<PlayerState> = {}): PlayerState => handle({ ...withSubtitles(over), row: 'buttons', button: 'style', barUntil: 1000 }, 'select', 100)[0]

  it('has a T button of its own only when there are subtitles to style', () => {
    expect(buttonsOf(withSubtitles())).toEqual(['stop', 'back', 'playPause', 'on', 'tracks', 'style', 'keys'])
    expect(buttonsOf(withSubtitles({ subtitles: [], audio: [{ id: 1, name: 'a' }, { id: 2, name: 'b' }] }))).not.toContain('style')
    expect(menuColumns(withSubtitles())).toEqual(['audio', 'subtitles'])
    expect(menuColumns(open())).toEqual(['style'])
  })

  it('lists the fonts, then the black bar', () => {
    const rows = menuRows(withSubtitles(), 'style')
    expect(rows.map((r) => r.name)).toEqual([...SUBTITLE_FONTS.map((f) => f.name), 'Black bar'])
    expect(rows.filter((r) => r.checked).map((r) => r.id)).toEqual(['font:theme', 'bar'])
  })

  it('moves over the first font, the pairs under it and the switch', () => {
    let state = open()
    const go = (...inputs: ('up' | 'down' | 'left' | 'right')[]): number => {
      for (const input of inputs) [state] = handle(state, input, 110)
      return state.menu!.row
    }
    expect(go('left')).toBe(0)
    expect(go('down')).toBe(1)
    expect(go('right')).toBe(2)
    expect(go('right')).toBe(2)
    expect(go('down', 'down')).toBe(6)
    expect(go('down')).toBe(7)
    expect(go('down')).toBe(7)
    expect(go('up')).toBe(5)
    expect(go('up', 'up', 'up')).toBe(0)
  })

  it('applies a pick at once and leaves the menu open; B goes back to the T button', () => {
    let [state] = handle(open(), 'down', 130)
    const [picked, commands] = handle(state, 'select', 140)
    expect(picked.menu).not.toBeNull()
    expect(commands).toEqual([{ subtitleStyle: { ...DEFAULT_SUBTITLE_STYLE, font: SUBTITLE_FONTS[1].id } }])
    // The one already picked: nothing to do.
    expect(handle(picked, 'select', 150)[1]).toEqual([])
    // The bar, off (a shadow instead) and on again.
    state = { ...picked, menu: { column: 'style', row: SUBTITLE_FONTS.length } }
    ;[state] = handle(state, 'select', 160)
    expect(state.subStyle.background).toBe('shadow')
    expect(handle(state, 'select', 170)[0].subStyle.background).toBe('bar')
    expect(handle(state, 'back', 180)[0]).toMatchObject({ menu: null, button: 'style' })
  })

  it('draws each font in itself', () => {
    const ass = renderOsd(open(), 100, fonts)
    expect(ass).toContain('Subtitle style')
    for (const f of SUBTITLE_FONTS) if (f.family) expect(ass).toContain(`\\fn${f.family}`)
  })

  it('lifts the subtitles clear of the bar, and further for a menu', () => {
    const playing = withSubtitles({ barUntil: 1000 })
    expect(subtitleMargin(playing, 2000)).toBe(40)
    expect(subtitleMargin(playing, 500)).toBeGreaterThan(40)
    expect(subtitleMargin(open(), 500)).toBeGreaterThan(subtitleMargin(playing, 500))
  })

  it('pads the bar, and makes the shadow and the bar one choice', () => {
    const bar = Object.fromEntries(subtitleProperties({ font: 'theme', background: 'bar' }, 'Theme'))
    expect(bar['sub-border-style']).toBe('background-box')
    expect(Number(bar['sub-outline-size'])).toBeGreaterThan(1.65)
    expect(bar['sub-font']).toBe('Theme')
    const shadow = Object.fromEntries(subtitleProperties({ font: 'inter', background: 'shadow' }, 'Theme'))
    expect(shadow['sub-border-style']).toBe('outline-and-shadow')
    expect(Number(shadow['sub-shadow-offset'])).toBeGreaterThan(0)
    expect(shadow['sub-font']).toBe('Inter SemiBold')
  })

  it('falls back to the default for a style it no longer knows', () => {
    expect(subtitleStyleOf({ font: 'comic-sans', background: 'neon' as never })).toEqual(DEFAULT_SUBTITLE_STYLE)
    expect(subtitleStyleOf({ font: 'inter', background: 'outline' as never })).toEqual({ font: 'inter', background: 'shadow' })
    expect(subtitleStyleOf(undefined)).toEqual(DEFAULT_SUBTITLE_STYLE)
  })
})
