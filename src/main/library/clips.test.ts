import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => tmpdir(), isPackaged: false }, ipcMain: { handle: () => {} } }))
let dir: string
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'pistontv-clips-'))
  vi.stubEnv('STEAMTV_SCREENSCRAPER', join(dir, 'ss'))
  vi.stubEnv('STEAMTV_ESDE_MEDIA', join(dir, 'esde'))
})
afterEach(async () => {
  vi.unstubAllEnvs()
  await rm(dir, { recursive: true, force: true })
})

it('knows of clips wherever they came from, and that pictures and unfinished downloads aren’t any', async () => {
  const { hasClips } = await import('./clips')
  const has = (): Promise<boolean> => hasClips(join(dir, 'trailers'))
  const put = async (...path: string[]): Promise<string> => {
    await mkdir(join(dir, ...path.slice(0, -1)), { recursive: true })
    await writeFile(join(dir, ...path), '')
    return join(dir, ...path)
  }
  expect(await has()).toBe(false)
  await put('ss', 'media', 'snes', 'fanart', 'a.png')
  await put('ss', 'media', 'snes', 'videos', 'a.mp4.tmp')
  await put('trailers', 'index.json')
  expect(await has()).toBe(false)
  for (const path of [['ss', 'media', 'snes', 'videos', 'a.mp4'], ['esde', 'snes', 'videos', 'a.mp4'], ['trailers', '10.mp4']]) {
    const file = await put(...path)
    expect(await has()).toBe(true)
    await rm(file)
  }
})
