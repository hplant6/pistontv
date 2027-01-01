import { expect, it, vi } from 'vitest'
import { imageType } from './imageType'

vi.mock('electron', () => ({ nativeImage: {} }))
const { encodeCover } = await import('./library/webImages')

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47])
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0])
const image = (...alphas: number[]) => ({ toBitmap: () => Buffer.from(alphas.flatMap((a) => [1, 2, 3, a])), toJPEG: () => JPEG, toPNG: () => PNG })

it('keeps covers as JPEGs, but see-through ones as PNGs', () => {
  expect(imageType(encodeCover(image(255, 255), false))).toBe('image/jpeg')
  expect(imageType(encodeCover(image(255, 90), false))).toBe('image/png')
  // From a JPEG: nothing to look for.
  expect(imageType(encodeCover(image(0), true))).toBe('image/jpeg')
})
