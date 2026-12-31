import { beforeEach, expect, it, vi } from 'vitest'
import type { Config } from './config'

vi.mock('electron', () => ({ app: { isPackaged: false, getAppPath: () => '/nowhere', getVersion: () => '2.0.0' } }))
const NOON = new Date(2026, 11, 31, 12)
let config: Partial<Config>
let asked: { url: string; init: RequestInit }[]
let ok: boolean
let countBox: typeof import('./dailyCount').countBox

beforeEach(async () => {
  vi.resetModules()
  countBox = (await import('./dailyCount')).countBox
  config = { welcomeSeen: true }
  asked = []
  ok = true
})
const run = (now: Date): Promise<void> =>
  countBox('2.0.0', async () => config as Config, async (changes) => void Object.assign(config, changes), now, (async (url: string, init: RequestInit) => {
    asked.push({ url, init })
    return new Response('', { status: ok ? 200 : 404 })
  }) as typeof fetch)
const files = (): string[] => asked.map((a) => a.url.split('/').slice(-2).join('/'))
const later = (hours: number): Date => new Date(NOON.getTime() + hours * 3_600_000)

it('asks once a day, and says only the version', async () => {
  await run(NOON)
  await run(later(1))
  await run(later(11))
  expect(files()).toEqual(['v2.0.0/count-day.txt'])
  expect(Object.keys(asked[0].init.headers as object)).toEqual(['User-Agent'])
  expect(asked[0].init.body).toBeUndefined()
  await run(later(24))
  expect(asked).toHaveLength(2)
})

it('counts an update once, when the new version is the one running', async () => {
  config.updatedTo = '2.0.1'
  await run(NOON)
  expect(files()).toEqual(['v2.0.0/count-day.txt'])
  config.updatedTo = '2.0.0'
  await run(later(1))
  await run(later(2))
  expect(files()).toEqual(['v2.0.0/count-day.txt', 'v2.0.0/count-updated.txt'])
})

it('asks nothing when switched off, or before the welcome', async () => {
  config = { welcomeSeen: true, countBox: false, updatedTo: '2.0.0' }
  await run(NOON)
  config = {}
  await run(NOON)
  expect(asked).toEqual([])
})

it('tries again in an hour after one that failed', async () => {
  ok = false
  await run(NOON)
  await run(later(0.5))
  expect(asked).toHaveLength(1)
  ok = true
  await run(later(1.1))
  await run(later(1.2))
  expect(asked).toHaveLength(2)
  expect(config.countedDay).toBe('2026-12-31')
})
