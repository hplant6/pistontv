import { expect, it, vi } from 'vitest'
import type { Config } from './config'

let config = {} as Config
vi.mock('./config', () => ({ loadConfig: async () => config }))
const asked = vi.fn()
vi.mock('./localModel', async (actual) => ({ ...(await actual<typeof import('./localModel')>()), chat: asked }))

const { askOnce, assistantReady, assistantState } = await import('./assistant')
const { appCatalog } = await import('./customApps')

// A local model's chosen, so there is an assistant to ask whatever's installed here.
const chosen = { assistant: 'local', localModel: { url: 'http://127.0.0.1:1', model: 'm' } } as Config

it('is there to ask while it is on', async () => {
  config = chosen
  expect(await assistantReady()).toBe(true)
  expect(await assistantState()).toEqual({ assistant: 'local', installed: true, signedIn: true })
  expect(appCatalog(config).map((a) => a.id)).toContain('claude')
})

it('switched off, asks nothing, and its app goes but no other', async () => {
  config = { ...chosen, assistantOff: true }
  expect(await assistantReady()).toBe(false)
  expect(await assistantState()).toEqual({ assistant: 'local', installed: false, signedIn: false })
  expect(await askOnce('/nowhere', 'hello', 1000)).toBe(null)
  expect(asked).not.toHaveBeenCalled()
  expect(appCatalog(config).map((a) => a.id)).toEqual(appCatalog(chosen).map((a) => a.id).filter((id) => id !== 'claude'))
})
