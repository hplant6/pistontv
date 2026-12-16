import { describe, expect, it } from 'vitest'
import { asksClaude, clearWinner, matchScore, parseQuery, search, searchWords } from './search'

describe('search', () => {
  it('evens out numbers, numerals and symbols', () => {
    expect(searchWords('Final Fantasy VII')).toEqual(['final', 'fantasy', '7'])
    expect(searchWords('halo two')).toEqual(['halo', '2'])
    expect(searchWords('Ratchet & Clank')).toEqual(['ratchet', 'and', 'clank'])
    expect(searchWords('Pokémon')).toEqual(['pokemon'])
    expect(searchWords("Assassin's Creed")).toEqual(['assassins', 'creed'])
  })

  it('reads "play" and "open" as asking to start', () => {
    expect(parseQuery('Play Halo 2')).toEqual({ query: 'Halo 2', start: true })
    expect(parseQuery('open netflix')).toEqual({ query: 'netflix', start: true })
    expect(parseQuery('Mario Kart')).toEqual({ query: 'Mario Kart', start: false })
  })

  it('scores spoken names against titles', () => {
    expect(matchScore('final fantasy seven', 'Final Fantasy VII')).toBe(100)
    expect(matchScore('grand theft auto five', 'Grand Theft Auto V')).toBe(100)
    expect(matchScore('final fantasy 15', 'Final Fantasy XV')).toBe(100)
    expect(matchScore('final fantasy fourteen', 'Final Fantasy XIV')).toBe(100)
    expect(matchScore('v rising', 'V Rising')).toBe(100)
    expect(matchScore('streetfighter', 'Street Fighter')).toBe(100)
    expect(matchScore('zel', 'The Legend of Zelda')).toBeGreaterThan(30)
    expect(matchScore('metroid prim', 'Metroid Prime')).toBeGreaterThan(75)
    expect(matchScore('mario', 'Halo 2')).toBe(0)
  })

  it('ranks the closest name first and knows a clear winner', () => {
    const titles = ['Halo 3', 'Halo 2', 'Halo: Combat Evolved', 'Hades']
    const results = search('halo two', titles, (t) => t)
    expect(results[0].thing).toBe('Halo 2')
    expect(clearWinner(results)).toBe(true)
    expect(clearWinner(search('halo', titles, (t) => t))).toBe(false)
  })
})

describe('asksClaude', () => {
  it('knows a question or asking for a suggestion', () => {
    for (const said of ['What should I play?', 'I’ve got half an hour', "what's good tonight", 'something for four of us', 'play something relaxing', 'Hey Claude, recommend a film', 'surprise me', 'why is the sound so quiet'])
      expect(asksClaude(said), said).toBe(true)
  })

  it('leaves titles, kinds of thing and playlists to search', () => {
    for (const said of ['play Hades', 'Halo 2', 'racing games', 'the blue hedgehog one', 'something co-op', 'Isle of Dogs', 'Doom', 'Immortals', 'make a playlist of co-op games', 'add this to Racing', 'Warcraft'])
      expect(asksClaude(said), said).toBe(false)
  })
})
