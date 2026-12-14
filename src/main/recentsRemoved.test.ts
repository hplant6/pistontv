import { describe, expect, it } from 'vitest'
import { stillRecent } from './history'

describe('Remove from Recents', () => {
  const removed = { 'shortcut:1': 1000 }
  it('keeps a removed game out until it is played again', () => {
    expect(stillRecent(removed, 'shortcut:1', 900)).toBe(false)
    expect(stillRecent(removed, 'shortcut:1', 1000)).toBe(false)
    expect(stillRecent(removed, 'shortcut:1', 1001)).toBe(true)
  })
  it('leaves every other game alone', () => {
    expect(stillRecent(removed, 'steam:220', 5)).toBe(true)
    expect(stillRecent({}, 'shortcut:1', 5)).toBe(true)
  })
})
