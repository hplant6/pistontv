import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const home = mkdtempSync(join(tmpdir(), 'pistontv-changes-'))
vi.mock('node:os', async (real) => ({ ...(await real<typeof import('node:os')>()), homedir: () => home }))
let config: Record<string, unknown> = {}
vi.mock('./config', () => ({
  loadConfig: async () => structuredClone(config),
  saveConfig: async (patch: unknown) => {
    const changes = typeof patch === 'function' ? patch(config) : patch
    config = JSON.parse(JSON.stringify({ ...config, ...changes }))
  }
}))
const { applyChange, propose, setChangeListener, undoChange } = await import('./appChanges')
const offer = (patch: object) => propose({ card: { title: 'T', lines: [] }, patch: () => patch as never })

describe('changes', () => {
  it('offers without doing, applies, then puts back exactly, settings that weren’t set included', async () => {
    const seen: string[] = []
    setChangeListener((c) => seen.push(c.state))
    config = { theme: 'slate', tabsHidden: ['nes'] }
    const { id } = offer({ tabsHidden: ['snes'], tabLayout: { bar: ['steam'], more: [] } })
    expect(config).toEqual({ theme: 'slate', tabsHidden: ['nes'] })
    await applyChange(id)
    expect(config).toEqual({ theme: 'slate', tabsHidden: ['snes'], tabLayout: { bar: ['steam'], more: [] } })
    await undoChange()
    expect(config).toEqual({ theme: 'slate', tabsHidden: ['nes'] })
    expect(seen).toEqual(['offered', 'applied', 'undone'])
  })

  it('undoes one after another, and not over changes made by hand unless told to', async () => {
    config = { tabsHidden: ['a'] }
    await applyChange(offer({ tabsHidden: ['b'] }).id)
    await applyChange(offer({ tabsHidden: ['c'] }).id)
    await undoChange()
    expect(config.tabsHidden).toEqual(['b'])
    config = { tabsHidden: ['by hand'] }
    await expect(undoChange()).rejects.toThrow('changed again')
    expect(config.tabsHidden).toEqual(['by hand'])
    await undoChange(undefined, true)
    expect(config.tabsHidden).toEqual(['a'])
    await expect(undoChange()).rejects.toThrow('nothing to undo')
  })
})
