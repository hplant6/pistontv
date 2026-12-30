import { describe, expect, it } from 'vitest'
import { CONSOLE_TABS } from '../../../../main/library/systems'
import { EXHIBITS } from './exhibits'
import { tour } from './moves'
import { exhibitsFor } from './yours'

const models = (tabs: string[] | null): string[] => exhibitsFor(EXHIBITS, tabs).map((e) => e.model).sort()

describe('the museum’s own-consoles choice', () => {
  it('shows everything unless asked for yours, or with none of yours to show', () => {
    expect(exhibitsFor(EXHIBITS, null)).toBe(EXHIBITS)
    expect(exhibitsFor(EXHIBITS, [])).toBe(EXHIBITS)
    expect(exhibitsFor(EXHIBITS, ['media', 'music'])).toBe(EXHIBITS)
  })

  it('shows only the machines your tabs are for', () => {
    expect(models(['snes', 'music', 'gb'])).toEqual(['gameboy', 'snes'])
    expect(models(['wonderswancolor'])).toEqual(['wonderswan', 'wonderswancolor'])
    expect(models(['naomi'])).toEqual(['astrocity', 'egret29', 'naomicab'])
  })

  it('has every machine for someone with everything, but those pistonTV plays nothing for', () => {
    const have = new Set(models(['steam', ...CONSOLE_TABS]))
    expect(EXHIBITS.map((e) => e.model).filter((m) => !have.has(m)).sort()).toEqual(['aynthor', 'n64dd', 'odyssey', 'retroidnova', 'steamdeck', 'sufami', 'supergameboy'])
  })

  it('takes turns even with two on one colour', () => {
    const [a, b] = [{ color: 'sky' }, { color: 'sky' }]
    expect(tour([a, b], a)).toEqual([b, a])
    expect(tour([a, b], a)[0]).toBe(b)
    expect(tour([a], a)).toEqual([a])
  })
})
