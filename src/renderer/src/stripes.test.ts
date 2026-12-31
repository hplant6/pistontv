import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { SYSTEM_COLORS } from '../../shared/systemColors'
import { inkOptions, stripesOptions } from '../../shared/theme'
import { BAND, BAND_ROWS, bandEdges } from './components/inkWheel'
import { contrast, headerColor, STRIPE_CREAM, STRIPE_INK, STRIPES, stripeAt, tintAt, vivid, wordsOn } from './stripes'

it('has stripes ink is easy to read on', () => {
  for (const color of [...STRIPES, STRIPE_CREAM]) expect(contrast(color, STRIPE_INK), color).toBeGreaterThan(4.5)
  expect(stripeAt(8)).toBe(STRIPES[0])
  expect(stripeAt(-1)).toBe(STRIPES[7])
})

it('never tints a cover as its neighbor is', () => {
  for (let col = 0; col < 12; col++)
    for (let row = 0; row < 9; row++)
      for (const [x, y] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) expect(tintAt(col, row)).not.toBe(tintAt(col + x, row + y))
})

it('has a readable header for every system', () => {
  for (const id of [...Object.keys(SYSTEM_COLORS), 'home', 'music', 'media', 'steam', 'more']) {
    const color = headerColor(id)
    expect(color, id).toMatch(/^#[0-9a-f]{6}$/)
    expect(contrast(color, wordsOn(color)), id).toBeGreaterThan(3.4)
  }
})

it('makes a pale color vivid, and leaves a grey', () => {
  expect(vivid('#ff0000')).toBe('#ff0000')
  expect(vivid('#0000ff')).toBe('#0000ff')
  expect(vivid('#dfe3e8')).toBe('#dfe3e8')
  expect(vivid('#7d86ff')).toBe('#4754ff')
})

it('has bands that always touch, whatever their places', () => {
  const edges = bandEdges([100, 260, 700, 790], [99, 99, 290, 99])
  for (let i = 1; i < edges.length; i++) expect(edges[i].top).toBe(edges[i - 1].bottom)
  // At rest the middle one fills its room exactly.
  const rest = bandEdges([BAND_ROWS.above, BAND_ROWS.middle, BAND_ROWS.below], [BAND.small, BAND.big, BAND.small])
  expect(rest[1]).toEqual({ top: 397, bottom: 687 })
})

it("gives a card's own color (stripes.css) the same order as the covers drawn on it", () => {
  const css = readFileSync(new URL('./stripes.css', import.meta.url), 'utf8')
  const cards = [...css.matchAll(/\.side-bar-item\)(?::nth-child\(8n \+ (\d)\))? \{ --tint: (#[0-9a-f]{6}); \}/g)]
  expect(cards.map(([, n, color]) => [Number(n ?? 1), color])).toEqual(STRIPES.map((color, i) => [i + 1, color]))
})

it('hides the tab bar unless told not to, as Ink does', () => {
  for (const options of [inkOptions, stripesOptions]) {
    expect(options(undefined).hideTabs).toBe(true)
    expect(options({ hideTabs: false }).hideTabs).toBe(false)
  }
})
