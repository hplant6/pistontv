import { describe, expect, it } from 'vitest'
import { CHECK_EVERY_MS, LATER_MS, RETRY_MS, checkDue, shouldOffer } from './updateOffer'

const NOW = 1_800_000_000_000
const update = { current: '2.0.0', version: '2.1.0', size: 1, notes: [] }

describe('checkDue', () => {
  it('looks at once when it never has', () => expect(checkDue(NOW, 0, 0)).toBe(true))
  it('waits six hours after a good check', () => {
    expect(checkDue(NOW, NOW - CHECK_EVERY_MS + 1, NOW - CHECK_EVERY_MS + 1)).toBe(false)
    expect(checkDue(NOW, NOW - CHECK_EVERY_MS, NOW - CHECK_EVERY_MS)).toBe(true)
  })
  it('tries a failed check again after ten minutes', () => {
    expect(checkDue(NOW, 0, NOW - RETRY_MS + 1)).toBe(false)
    expect(checkDue(NOW, 0, NOW - RETRY_MS)).toBe(true)
  })
  it('is not stuck when the clock is put back', () => expect(checkDue(NOW, NOW + CHECK_EVERY_MS * 9, NOW + CHECK_EVERY_MS * 9)).toBe(true))
})

describe('shouldOffer', () => {
  it('offers a new update, and nothing without one', () => {
    expect(shouldOffer({ update, dismissed: null, later: null }, NOW)).toBe(true)
    expect(shouldOffer({ update: null, dismissed: null, later: null }, NOW)).toBe(false)
  })
  it('asks again three days after Later', () => {
    const later = { version: '2.1.0', until: NOW + LATER_MS }
    expect(shouldOffer({ update, dismissed: null, later }, NOW)).toBe(false)
    expect(shouldOffer({ update, dismissed: null, later }, NOW + LATER_MS - 1)).toBe(false)
    expect(shouldOffer({ update, dismissed: null, later }, NOW + LATER_MS)).toBe(true)
  })
  it('never offers a skipped version, but does the next one', () => {
    expect(shouldOffer({ update, dismissed: '2.1.0', later: null }, NOW)).toBe(false)
    expect(shouldOffer({ update, dismissed: '2.0.5', later: { version: '2.0.5', until: NOW + 1 } }, NOW)).toBe(true)
  })
  it('asks if the clock was put back since Later', () =>
    expect(shouldOffer({ update, dismissed: null, later: { version: '2.1.0', until: NOW + LATER_MS * 3 } }, NOW)).toBe(true))
})
