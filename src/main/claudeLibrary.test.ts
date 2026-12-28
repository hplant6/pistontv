import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { isPackaged: false, getAppPath: () => '/nowhere', getVersion: () => '0' } }))

const { findInLibrary, libraryLine, libraryOverview, mostPlayers } = await import('./claudeLibrary')
const { answerRpc, renumber } = await import('./claudeTools')
type Entry = import('./claudeLibrary').LibraryEntry

const NOW = Date.parse('2026-12-16T20:00:00Z')
const LIBRARY: Entry[] = [
  { id: 'snes:a', title: 'Chrono Trigger', kind: 'game', platform: 'SNES', year: 1995, genre: 'RPG', players: 1, rating: 92, played: 840, last: '2026-12-10', favorite: true },
  { id: 'steam:1', title: 'Hades', kind: 'game', platform: 'Steam', played: 30, last: '2026-05-01' },
  { id: 'n64:b', title: 'Mario Kart 64', kind: 'game', platform: 'Nintendo 64', genre: 'Racing', players: 4 },
  { id: 'media:x:1', title: 'Elf', kind: 'film', year: 2003, watched: true }
]
const numbers = (query: object): number[] => findInLibrary(LIBRARY, query, NOW, () => 0.5).lines.map((l) => Number(l.split(' ')[0]))

describe('mostPlayers', () => {
  it('reads a range or a number', () => {
    expect(mostPlayers('1-4')).toBe(4)
    expect(mostPlayers('2')).toBe(2)
    expect(mostPlayers(undefined)).toBeUndefined()
  })
})

describe('libraryLine', () => {
  it('says what it is and what was done with it', () => {
    expect(libraryLine(0, LIBRARY[0])).toBe('0 | Chrono Trigger | SNES, 1995, RPG, 1 player, 92/100 | played 14 h, last 2026-12-10, favourite')
    expect(libraryLine(2, LIBRARY[2])).toBe('2 | Mario Kart 64 | Nintendo 64, Racing, up to 4 players | never played')
  })
})

describe('findInLibrary', () => {
  it('takes a kind of game as text too, titles with the word first', () => {
    const all = [{ ...LIBRARY[2], title: 'F-Zero', genre: 'Racing' }, { ...LIBRARY[2], title: 'Racing Lagoon', genre: 'RPG' }, { ...LIBRARY[2], title: 'Tetris', genre: 'Puzzle' }]
    expect(findInLibrary(all, { text: 'racing' }).lines.map((l) => l.split(' | ')[1])).toEqual(['Racing Lagoon', 'F-Zero'])
  })
  it('filters by what was played, and when', () => {
    expect(numbers({ played: 'never' })).toEqual([2])
    expect(numbers({ played: 'recent' })).toEqual([0])
    expect(numbers({ played: 'before' })).toEqual([1])
  })

  it('lists games with no number of players after those that fit, and drops those that do not', () => {
    const found = findInLibrary(LIBRARY, { kind: 'game', players: 4 }, NOW, () => 0.5)
    expect(found.lines.map((l) => Number(l.split(' ')[0]))).toEqual([2, 1])
    expect(found.unsure).toBe(1)
  })

  it('finds a title or console however it is written', () => {
    expect(numbers({ text: 'chrono-trigger' })).toEqual([0])
    expect(numbers({ platform: 'nintendo64' })).toEqual([2])
  })

  it('says how many there were past the limit', () => {
    const found = findInLibrary(LIBRARY, { sort: 'rating', limit: 1 }, NOW)
    expect(found.lines).toHaveLength(1)
    expect(found.total).toBe(4)
    expect(found.lines[0]).toContain('Chrono Trigger')
  })
})

describe('libraryOverview', () => {
  it('counts each kind, and lists what was played', () => {
    const text = libraryOverview(LIBRARY, new Date(NOW))
    expect(text).toContain('Games: SNES 1, Steam 1, Nintendo 64 1')
    expect(text).toContain('Played lately:\n0 | Chrono Trigger')
    expect(text).not.toContain('Mario Kart 64')
  })
})

describe('renumber', () => {
  it('keeps every number, and adds new things at the end', () => {
    const now = [{ ...LIBRARY[1], played: 99 }, { id: 'snes:new', title: 'New', kind: 'game' as const }]
    const next = renumber(LIBRARY.slice(0, 2), now)
    expect(next.map((e) => e.id)).toEqual(['snes:a', 'steam:1', 'snes:new'])
    expect(next[1].played).toBe(99)
  })
})

describe('answerRpc', () => {
  it('introduces itself and lists its tools', async () => {
    const hello = await answerRpc({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })
    expect(hello).toMatchObject({ id: 1, result: { protocolVersion: '2025-06-18', serverInfo: { name: 'pistontv' } } })
    const list = (await answerRpc({ id: 2, method: 'tools/list' })) as { result: { tools: { name: string }[] } }
    expect(list.result.tools.map((t) => t.name)).toEqual(['library', 'show_picks', 'start', 'music', 'play_music', 'make_music_playlist', 'make_playlist', 'tabs', 'change_tabs', 'settings', 'change_settings', 'setups', 'save_setup', 'use_setup', 'controls', 'change_controls', 'keep_change', 'playlists', 'change_playlist', 'favorite', 'check_game', 'change_emulator', 'check_steam_files', 'check_pistontv', 'on_screen', 'apply_change', 'undo_change', 'replace_in_draft'])
  })

  it('says nothing back to a notification, and turns down what it does not know', async () => {
    expect(await answerRpc({ method: 'notifications/initialized' })).toBeNull()
    expect(await answerRpc({ id: 3, method: 'resources/list' })).toMatchObject({ error: { code: -32601 } })
  })
})
