import { describe, expect, it } from 'vitest'
import { CONTROL_ACTIONS } from '../shared/controls'
import type { Config } from './config'
import { buttonFor, changeControls, describeControls, proposeControls } from './controlChanges'

const config = {} as Config
describe('controls by asking', () => {
  it('swaps, so every action keeps a button of its own', () => {
    const { controls } = changeControls(config, { buttons: { favorite: 'X', musicBar: 'A' } })
    expect(controls).toMatchObject({ favorite: 2, playlist: 3, musicBar: 0, select: 11 })
    expect(new Set(Object.values(controls)).size).toBe(CONTROL_ACTIONS.length)
  })
  it('knows buttons as their controller marks them', () => {
    expect([buttonFor('X'), buttonFor('X', 'ps5'), buttonFor('X', 'switch'), buttonFor('Triangle'), buttonFor('left bumper'), buttonFor('the A button'.replace('the ', ''))]).toEqual([2, 2, 3, 3, 4, 0])
    expect(() => buttonFor('home')).toThrow('isn’t a button')
  })
  it('two-button presses swap too', () => {
    expect(changeControls(config, { pairs: { soundOff: ['Select', 'Start'] } }).combos).toMatchObject({ soundOff: [8, 9], closeApp: [10, 11] })
    expect(() => changeControls(config, { pairs: { soundOff: ['A', 'A'] } })).toThrow('two different')
    expect(() => changeControls(config, { buttons: { fly: 'A' } })).toThrow('no action')
  })
  it('is on trial, says the swap, and resets', () => {
    const p = proposeControls(config, { buttons: { favorite: 'Square' } }, 'ps5')
    expect(p.trial).toBe(true)
    expect(p.card.lines).toEqual(['Favorite: Triangle → Square', 'Playlist: Square → Triangle'])
    expect(() => proposeControls(config, { reset: true })).toThrow('already')
    expect(describeControls(config, 'ps5')).toContain('select | Select: Open what’s highlighted | Cross')
  })
})
