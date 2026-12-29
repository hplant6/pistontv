import { expect, it } from 'vitest'
import { artTitle } from './artTitle'

it('says what’s being got', () => {
  expect(['SNES', 'Steam games', 'Non-Steam games', 'Steam trailers', 'Artist photos', 'App tiles'].map(artTitle)).toEqual([
    'Getting SNES artwork',
    'Getting Steam artwork',
    'Getting Non-Steam artwork',
    'Getting Steam trailers',
    'Getting artist photos',
    'Getting app tiles'
  ])
})
