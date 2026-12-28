import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fits, OWN_SHARE, TESTED_MODELS } from '../shared/localModels'

vi.mock('electron', () => ({ app: { getPath: () => '/tmp', getVersion: () => '0' } }))
const { graphicsMemory } = await import('./ollamaHere')

let drm = ''
beforeEach(async () => void (drm = await mkdtemp(join(tmpdir(), 'drm-'))))
afterEach(() => rm(drm, { recursive: true, force: true }))

describe('graphicsMemory', () => {
  it('is the biggest card’s: a processor’s own graphics have next to none', async () => {
    for (const [card, bytes] of [['card0', 536870912], ['card1', 64 * 2 ** 30]] as const) {
      await mkdir(join(drm, card, 'device'), { recursive: true })
      await writeFile(join(drm, card, 'device', 'mem_info_vram_total'), `${bytes}\n`)
    }
    await mkdir(join(drm, 'card1-HDMI-A-1'))
    expect(await graphicsMemory(drm)).toBe(64 * 2 ** 30)
  })
})

describe('the tested models', () => {
  it('are best first, and each fits the card it says it takes', () => {
    expect(TESTED_MODELS.length).toBeGreaterThan(0)
    expect(TESTED_MODELS.map((m) => m.right)).toEqual(TESTED_MODELS.map((m) => m.right).sort((a, b) => b - a))
    // A card's memory reads a little under its name (a 16 GB one: 15.9).
    for (const m of TESTED_MODELS) expect(fits(m, (m.card - 0.1) * 2 ** 30), m.name).toBe(true)
  })
  it('don’t fit a card without room for pistonTV too', () => {
    const m = { name: 'm', right: 90, voice: 90, size: 1, uses: 7, card: 10, offer: true }
    expect(fits(m, (7 + OWN_SHARE / 2) * 2 ** 30)).toBe(false)
    expect(fits(m, null)).toBeNull()
  })
})
