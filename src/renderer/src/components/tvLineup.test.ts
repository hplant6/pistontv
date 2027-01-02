import { describe, expect, it } from 'vitest'
import { dealTv, eraOf, LINEUPS, LINEUP_SPECS } from './tvLineup'

describe('dealTv', () => {
  it('shows every set of an era before any again, and never one twice running', () => {
    for (const era of Object.keys(LINEUPS) as (keyof typeof LINEUPS)[]) {
      const n = LINEUPS[era].length
      const dealt = Array.from({ length: n * 40 }, () => dealTv(era))
      for (let i = 1; i < dealt.length; i++) expect(dealt[i]).not.toBe(dealt[i - 1])
      for (let i = 0; i < dealt.length; i += n) expect(new Set(dealt.slice(i, i + n)).size).toBe(n)
    }
  })
})

describe('eraOf', () => {
  it('knows every set', () => {
    for (const kind of Object.keys(LINEUP_SPECS)) expect(Object.keys(LINEUPS)).toContain(eraOf(kind))
    expect(eraOf('gameboy')).toBe('gameboy')
    expect(eraOf('flat')).toBe('flat')
  })

  it("keeps Commodore's monitor for its own computers: an 80s set, never dealt", () => {
    expect(eraOf('c1701')).toBe('crt80')
    expect(Object.values(LINEUPS).flat()).not.toContain('c1701')
  })
})
