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
const { applyChange, endOldTrials, keepChange, onTrial, propose, registerStore, setChangeListener, undoable, undoChange } = await import('./appChanges')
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

  it('things kept elsewhere go back too, with the settings changed alongside', async () => {
    const shelf = new Map<string, unknown>([['a', { items: [1] }]])
    registerStore('shelf', { read: async (id) => shelf.get(id), write: async (id, v) => void (v === null ? shelf.delete(id) : shelf.set(id, v)) })
    config = { theme: 'slate' }
    const { id } = propose({ card: { title: 'T', lines: [] }, patch: () => ({ theme: 'pistontv' }) as never, data: async () => ({ 'shelf:a': { items: [1, 2] }, 'shelf:b': true }) })
    expect((await applyChange(id)).keys).toEqual(['theme', 'shelf:a', 'shelf:b'])
    expect([...shelf]).toEqual([['a', { items: [1, 2] }], ['b', true]])
    shelf.set('a', { items: [9] })
    await expect(undoChange()).rejects.toThrow('changed again')
    await undoChange(undefined, true)
    expect([...shelf]).toEqual([['a', { items: [1] }]])
    expect(config).toEqual({ theme: 'slate' })
  })

  it('one on trial goes back by itself, unless it’s kept; and as pistonTV starts, if it was closed', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const buttons = (n: number) => propose({ card: { title: 'T', lines: [] }, patch: () => ({ controls: { select: n } }) as never, trial: true }).id
    // They take turns: once this one's been turned down, any before it is done.
    const settle = (): Promise<unknown> => undoChange('none').catch(() => {})
    config = { controls: { select: 0 } }
    await applyChange(buttons(5))
    await expect(applyChange(buttons(6))).rejects.toThrow('waiting to be kept')
    vi.advanceTimersByTime(21_000)
    await settle()
    expect(config).toEqual({ controls: { select: 0 } })
    expect(onTrial()).toBeNull()
    await expect(keepChange()).rejects.toThrow('nothing waiting')

    await applyChange(buttons(7))
    await keepChange()
    vi.advanceTimersByTime(60_000)
    await settle()
    expect(config).toEqual({ controls: { select: 7 } })
    await endOldTrials()
    expect(config).toEqual({ controls: { select: 7 } })

    await applyChange(buttons(8))
    await endOldTrials()
    expect(config).toEqual({ controls: { select: 7 } })
    vi.useRealTimers()
  })

  it('takes turns: several at once are all kept, and one put back meanwhile stays put back', async () => {
    config = { a: 0, b: 0, c: 0, d: 0 }
    const set = (key: string): string => propose({ card: { title: key, lines: [] }, patch: () => ({ [key]: 1 }) as never }).id
    const first = set('a')
    await applyChange(first)
    await Promise.all([undoChange(first), ...['b', 'c', 'd'].map((k) => applyChange(set(k)))])
    expect(config).toEqual({ a: 0, b: 1, c: 1, d: 1 })
    expect((await undoable()).slice(0, 3).map((d) => d.title)).toEqual(['d', 'c', 'b'])
    expect((await undoable()).some((d) => d.id === first)).toBe(false)
    // One that can't be done doesn't hold up the next.
    await expect(applyChange('nothing')).rejects.toThrow('gone')
    await expect(undoChange()).resolves.toBe('d')
  })
})
