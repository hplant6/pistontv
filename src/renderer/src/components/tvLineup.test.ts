import { describe, expect, it } from 'vitest'
import { dealTv, eraOf, LINEUPS, LINEUP_SPECS } from './tvLineup'

describe('dealTv', () => {
  it('shows every set of an era before any again, and never one twice running', () => {
    for (const era of Object.keys(LINEUPS) as (keyof typeof LINEUPS)[]) {
      const n = LINEUPS[era].length
      const dealt = Array.from({ length: n * 40 }, () => dealTv(era)).map((k) => (k === 'emert' ? 'emer' : k))
      for (let i = 1; i < dealt.length; i++) expect(dealt[i]).not.toBe(dealt[i - 1])
      for (let i = 0; i < dealt.length; i += n) expect(new Set(dealt.slice(i, i + n)).size).toBe(n)
    }
  })
  it('shows the Emerson both ways', () => {
    const dealt = new Set(Array.from({ length: 300 }, () => dealTv('crt80')))
    expect(dealt.has('emer') && dealt.has('emert')).toBe(true)
  })
})

describe('eraOf', () => {
  it('knows every set', () => {
    for (const kind of Object.keys(LINEUP_SPECS)) expect(Object.keys(LINEUPS)).toContain(eraOf(kind))
    expect(eraOf('gameboy')).toBe('gameboy')
    expect(eraOf('flat')).toBe('flat')
  })
})
