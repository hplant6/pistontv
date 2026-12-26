import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
vi.mock('electron', () => ({ app: { isPackaged: false, getAppPath: () => '/nowhere' }, protocol: {}, net: {} }))
vi.mock('./claude', () => ({ claudeBin: () => null, toolEnv: () => ({}) }))
vi.mock('./helpers', () => ({ ownHelper: () => undefined }))
vi.mock('./library/art', () => ({ artUrl: (f: string) => f }))
vi.mock('./media/servers', () => ({ musicFromServers: async () => [] }))
const home = mkdtempSync(join(tmpdir(), 'pistontv-music-'))
vi.mock('node:os', async (real) => ({ ...(await real<typeof import('node:os')>()), homedir: () => home }))

const { freshenMusic, libraryAlbums, scanMusic, setMusicIndexListener } = await import('./musicIndex')
const { indexOf, placeGlance } = await import('./musicLibrary')
const share = join(home, 'Network', 'Share')
const add = (...path: string[]): void => {
  mkdirSync(join(share, ...path.slice(0, -1)), { recursive: true })
  writeFileSync(join(share, ...path), 'not really a song')
}
const titles = async (): Promise<string[]> => (await libraryAlbums()).filter((a) => !a.included && a.folder.startsWith(home)).map((a) => a.title).sort()
let scans = 0
let was = false
setMusicIndexListener((s) => {
  if (s.scanning && !was) scans++
  was = s.scanning
})
afterAll(() => rmSync(home, { recursive: true, force: true }))

// In order: each goes on from the library the one before left.
describe('new music', () => {
  it('shows the next time Music opens, however recent the last scan and the folder list are', async () => {
    add('First', '01.flac')
    await freshenMusic()
    expect(await titles()).toEqual(['First'])
    // The names were walked a while ago, but within the five minutes a search may use them.
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 10_000)
    add('Second', '01.flac')
    await freshenMusic()
    expect(await titles()).toEqual(['First', 'Second'])
    vi.restoreAllMocks()
  })
  it('is not looked for in full when nothing changed', async () => {
    const before = scans
    await freshenMusic()
    await freshenMusic()
    expect(scans).toBe(before)
  })
  it("is noticed in an artist's folder too", async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 20_000)
    add('Artist', 'One', '01.flac')
    await freshenMusic()
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 20_000)
    add('Artist', 'Two', '01.flac')
    await freshenMusic()
    expect(await titles()).toEqual(['First', 'One', 'Second', 'Two'])
    vi.restoreAllMocks()
  })
  it('is found when asked for during a scan', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000)
    const running = scanMusic()
    await indexOf(share)
    add('Late', '01.flac')
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000)
    void scanMusic()
    await running
    await vi.waitFor(async () => expect(await titles()).toContain('Late'))
    vi.restoreAllMocks()
  })
  it("leaves a place that can't be read as it was", async () => {
    expect(await placeGlance(join(home, 'Network', 'Gone'))).toBeNull()
  })
})
