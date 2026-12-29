import { expect, it } from 'vitest'
import { shortCount } from './LookupsLeft'

it('says a count shortly, never as more than it is', () => {
  expect([0, 7, 999, 1000, 1999, 83_412, 99_999, 100_000].map(shortCount)).toEqual(['0', '7', '999', '1k', '1k', '83k', '99k', '100k'])
})
