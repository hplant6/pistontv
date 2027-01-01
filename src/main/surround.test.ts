import { expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {} }))
const { surroundOutput } = await import('./surround')

// Henry's TV box, 2027-01-01 (an RX 9070, a Sony TV).
const card = (active: string, more: Record<string, { available: number }> = {}) => ({
  name: 'alsa_card.pci-0000_0a_00.1',
  active_profile: active,
  profiles: { off: { available: 0 }, 'output:hdmi-stereo-extra3': { available: 1 }, 'output:hdmi-surround-extra3': { available: 1 }, 'output:hdmi-surround': { available: 0 }, ...more }
})
const SINK = 'alsa_output.pci-0000_0a_00.1.hdmi-stereo-extra3'

it("finds the surround profile of the TV's own port", () => {
  expect(surroundOutput([card('output:hdmi-stereo-extra3')], SINK)).toEqual({
    card: 'alsa_card.pci-0000_0a_00.1',
    stereo: 'output:hdmi-stereo-extra3',
    surround: 'output:hdmi-surround-extra3',
    on: false
  })
  expect(surroundOutput([card('output:hdmi-surround-extra3')], 'alsa_output.pci-0000_0a_00.1.hdmi-surround-extra3')?.on).toBe(true)
  expect(surroundOutput([card('output:hdmi-stereo-extra3', { 'output:hdmi-surround71-extra3': { available: 1 } })], SINK)?.surround).toBe('output:hdmi-surround71-extra3')
})

it('leaves everything else alone: stereo-only TVs, headphones, other cards', () => {
  expect(surroundOutput([card('output:hdmi-stereo-extra3', { 'output:hdmi-surround-extra3': { available: 0 } })], SINK)).toBe(null)
  expect(surroundOutput([card('output:analog-stereo')], SINK)).toBe(null)
  expect(surroundOutput([card('output:hdmi-stereo-extra3')], 'bluez_output.00_11.1')).toBe(null)
  expect(surroundOutput([], SINK)).toBe(null)
})
