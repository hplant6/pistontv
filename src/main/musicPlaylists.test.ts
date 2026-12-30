import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'

let home = ''
vi.mock('node:os', async (real) => ({ ...(await real<typeof import('node:os')>()), homedir: () => home }))
vi.mock('./library/art', () => ({ artUrl: (f: string) => f }))
vi.mock('./musicIndex', () => ({
  indexedSong: (path: string) => ({ path, title: path.split('/').pop(), artist: 'A' }),
  librarySongs: async () => []
}))

beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'vaportv-playlists-'))
})

describe('music playlists', () => {
  it('is read by several at once as pistonTV first starts', async () => {
    const m = await import('./musicPlaylists')
    const lists = await Promise.all([m.musicPlaylists(), m.musicPlaylists(), m.musicPlaylists()])
    expect(lists).toEqual([lists[0], lists[0], lists[0]])
    for (const p of lists[0]) await m.deletePlaylist(p.id)
  })

  it('makes, adds, moves, removes, renames and deletes', async () => {
    const m = await import('./musicPlaylists')
    const id = await m.createPlaylist('Road trip', ['/m/1', '/m/2'], { seed: '/m/1' })
    expect(await m.addToPlaylist(id, ['/m/2', '/m/3'])).toBe(1)
    await m.moveInPlaylist(id, 2, 0)
    await m.removeFromPlaylist(id, '/m/2')
    await m.changePlaylist(id, { name: 'Drive', home: true })
    let [p] = await m.musicPlaylists()
    expect(p).toMatchObject({ name: 'Drive', home: true, canFresh: true, fresh: false })
    expect(p.songs.map((s) => s.path)).toEqual(['/m/3', '/m/1'])
    await m.changePlaylist(id, { fresh: true })
    expect(await m.freshenPlaylist(id, async () => ['/m/9'])).toBe(false) // just updated: not due
    expect(await m.freshenPlaylist(id, async () => ['/m/9'], true)).toBe(true)
    ;[p] = await m.musicPlaylists()
    expect(p.songs.map((s) => s.path)).toEqual(['/m/9'])
    await m.deletePlaylist(id)
    expect(await m.musicPlaylists()).toEqual([])
  })
})

describe('a saved Ambient playlist', () => {
  const FIRST = ['any-kind-of-black-magic-darkness-will-be-removed', 'cut-to-rip-torn', 'hitchcock-would-have-fucked-up-charade', 'i-fuck-you-not', 'i-hope-to-be-able-to-live', 'what-if-she-doesnt-need-a-scarf', 'your-journey-is-resuming-now']
  const count = async (songs: string[], extra = {}): Promise<number> => {
    const saved = { id: 'zabriskie', name: 'Ambient', created: 1, updated: 1, home: false, fresh: false, songs: songs.map((f) => ({ path: `builtin:zabriskie-${f}`, title: f })) }
    const dir = join(home, '.config', 'steamtv')
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'music-playlists.json'), JSON.stringify({ migrated: true, playlists: [saved], ...extra }))
    vi.resetModules()
    return (await (await import('./musicPlaylists')).musicPlaylists())[0].songs.length
  }

  it('gets the songs added since, once, unless it was changed by hand', async () => {
    expect(await count(FIRST)).toBe(11)
    expect(await count(FIRST.slice(1))).toBe(6)
    expect(await count(FIRST, { ambient: 2 })).toBe(7)
    await writeFile(join(home, '.config', 'steamtv', 'music-playlists.json'), JSON.stringify({ migrated: true, ambient: 2, playlists: [] }))
    vi.resetModules()
  })
})

describe('saving a playlist as a file', () => {
  it('writes an m3u8 other players read, relative under ~/Music, and lists it once', async () => {
    const m = await import('./musicPlaylists')
    const { readFile } = await import('node:fs/promises')
    const id = await m.createPlaylist('Road/trip', [join(home, 'Music', 'Album', '01.flac'), '/srv/share/02.mp3', 'builtin:zabriskie-x'])
    const r = await m.exportPlaylist(id)
    expect(r.file).toBe(join(home, 'Music', 'Playlists', 'Road trip.m3u8'))
    expect(r.songs).toBe(2)
    const text = await readFile(r.file, 'utf8')
    expect(text).toContain('../Album/01.flac')
    expect(text).toContain('/srv/share/02.mp3')
    expect(text).not.toContain('builtin:')
    expect((await m.musicPlaylists()).filter((p) => p.name.startsWith('Road'))).toHaveLength(1)
  })
})
