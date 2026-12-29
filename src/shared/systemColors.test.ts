import { expect, it } from 'vitest'
import { channels, SYSTEM_COLORS, systemColor } from './systemColors'
import { TAB_LIST } from './tabs'

const light = (hex: string): number => {
  const [r, g, b] = channels(hex).split(' ').map((n) => { const x = Number(n) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

it('has a color for every system, each easy to read on black', () => {
  const notSystems = ['home', 'steam', 'apps', 'media', 'music']
  expect(TAB_LIST.map((t) => t.id).filter((id) => !notSystems.includes(id) && !systemColor(id))).toEqual([])
  for (const [id, color] of Object.entries(SYSTEM_COLORS)) {
    expect(color, id).toMatch(/^#[0-9a-f]{6}$/)
    expect((light(color) + 0.05) / 0.05, id).toBeGreaterThan(5.5)
  }
  expect(notSystems.map((id) => systemColor(id))).toEqual(notSystems.map(() => undefined))
  expect(systemColor('toString')).toBeUndefined()
})
