import { expect, it } from 'vitest'
import { ownBackdropsNote } from './backdropChoices'

it('names the screens with another backdrop of their own', () => {
  expect(ownBackdropsNote('studio', null, [])).toBeNull()
  expect(ownBackdropsNote('studio', 'studio', [{ name: 'Steam', style: 'studio' }])).toBeNull()
  expect(ownBackdropsNote('studio', 'waves', [])).toBe('Won’t change with this: Home (Chromatic Waves), with a backdrop of its own. Change it in Settings → Home.')
  expect(ownBackdropsNote('studio', 'waves', [{ name: 'Steam', style: 'dotwave' }])).toBe(
    'Won’t change with this: Home (Chromatic Waves) and Steam (Dot Wave), with backdrops of their own. Change them in Settings → Home, and in a tab’s Customize.'
  )
  expect(ownBackdropsNote('studio', 'studio', [{ name: 'Steam', style: 'dotwave' }])).toContain('Change it in a tab’s Customize.')
})

it('counts the rest when there are many', () => {
  const tabs = ['SNES', 'NES', 'PS2', 'Wii', 'Arcade', 'Saturn'].map((name) => ({ name, style: 'sea' as const }))
  expect(ownBackdropsNote('studio', null, tabs)).toContain('SNES (Sea), NES (Sea), PS2 (Sea), Wii (Sea) and 2 more, with backdrops')
})
