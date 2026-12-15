import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const home = mkdtempSync(join(tmpdir(), 'imgcache-'))
vi.mock('node:os', async (real) => ({ ...(await real<typeof import('node:os')>()), homedir: () => home }))

const { cacheable, cachedImage, IMAGE_CACHE } = await import('./imageCache')

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4])
const reply = (type = 'image/png', status = 200): Response => new Response(new Uint8Array(png), { status, headers: { 'content-type': type } })
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 50))

describe('media image cache', () => {
  it('keeps only tagged server pictures', () => {
    expect(cacheable('/Items/1/Images/Primary', '?maxWidth=400&tag=abc')).toBe(true)
    expect(cacheable('/Items/1/Images/Primary', '?maxWidth=400')).toBe(false)
    expect(cacheable('/Videos/1/stream', '?tag=abc')).toBe(false)
  })

  it('fetches once, shares a fetch in flight, then serves from disk', async () => {
    const get = vi.fn(async () => reply())
    const [a, b] = await Promise.all([cachedImage('k1', get), cachedImage('k1', get)])
    expect(get).toHaveBeenCalledTimes(1)
    expect(a?.type).toBe('image/png')
    expect(b?.body.equals(png)).toBe(true)
    await settle()
    const again = await cachedImage('k1', get)
    expect(get).toHaveBeenCalledTimes(1)
    expect(again?.type).toBe('image/png')
    expect(again?.body.equals(png)).toBe(true)
    expect(readdirSync(IMAGE_CACHE).filter((n) => !n.endsWith('.part'))).toHaveLength(1)
  })

  it("doesn't keep a refusal or something that isn't a picture", async () => {
    expect(await cachedImage('k2', async () => reply('image/png', 404))).toBeNull()
    expect(await cachedImage('k3', async () => reply('text/html'))).toBeNull()
    await settle()
    expect(readdirSync(IMAGE_CACHE)).toHaveLength(1)
  })
})
