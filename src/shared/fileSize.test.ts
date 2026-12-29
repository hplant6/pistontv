import { expect, it } from 'vitest'
import { fileSize } from './fileSize'

it('says a size in words', () => {
  expect([0, 200, 12_400, 999_600, 264_300_000, 999_700_000, 2_073_600_000, 512_000_000_000, 1_500_000_000_000].map(fileSize)).toEqual(['0 KB', '1 KB', '12 KB', '1 MB', '264 MB', '1.0 GB', '2.1 GB', '512 GB', '1.5 TB'])
})
