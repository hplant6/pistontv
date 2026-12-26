import { describe, expect, it } from 'vitest'
import { hasMedium, mediumFor } from './gameMedium'

const disc = { aspect: 1, round: true }

describe('the disc or floppy a game came on', () => {
  it('is its system’s own, in its colours, with no picture', () => {
    expect(mediumFor('psx', null)).toEqual({ medium: { model: 'cd', disc: 'ps1' }, usePicture: false })
    expect(mediumFor('gamecube', disc)).toEqual({ medium: { model: 'minidvd', disc: 'dvd' }, usePicture: true })
    expect(mediumFor('ps2', disc, true)?.medium).toEqual({ model: 'cd', disc: 'ps2cd' })
  })

  it('is what its picture shows, where that is another', () => {
    expect(mediumFor('dos', disc)?.medium.model).toBe('cd')
    expect(mediumFor('dos', { aspect: 600 / 627, round: false })?.medium.model).toBe('floppy35')
    expect(mediumFor('cdtv', { aspect: 575 / 600, round: false })?.medium.model).toBe('floppy35')
    expect(mediumFor('c64', { aspect: 597 / 600, round: false })).toEqual({ medium: { model: 'floppy525' }, usePicture: true })
  })

  it('never prints a cassette or a download card on a disc or floppy', () => {
    expect(mediumFor('c64', { aspect: 600 / 392, round: false })?.usePicture).toBe(false)
    expect(mediumFor('wiiu', { aspect: 682 / 979, round: false })).toEqual({ medium: { model: 'wiiudisc', disc: 'wiiu' }, usePicture: false })
  })

  it('is the cartridge its picture shows', () => {
    const cart = (platform: string, aspect: number, footed = false): unknown => mediumFor(platform, { aspect, round: false, footed })
    expect(mediumFor('snes', null)).toEqual({ medium: { model: 'cart-snesus' }, usePicture: false })
    expect(cart('snes', 1.45)).toEqual({ medium: { model: 'cart-sfc' }, usePicture: true })
    expect(cart('gbc', 0.877)).toEqual({ medium: { model: 'cart-gb' }, usePicture: true })
    expect(cart('gbc', 0.857)).toEqual({ medium: { model: 'cart-gbc' }, usePicture: true })
    expect(cart('genesis', 1.075)).toEqual({ medium: { model: 'cart-genesisea' }, usePicture: true })
    expect(cart('genesis', 1.096)).toEqual({ medium: { model: 'cart-genesisacc' }, usePicture: true })
    expect(cart('megadrivejp', 1.49, true)).toEqual({ medium: { model: 'cart-megadrivejp' }, usePicture: true })
    expect(cart('megadrivejp', 1.49)).toEqual({ medium: { model: 'cart-genesis' }, usePicture: true })
    expect(cart('genesis', 1.27)).toEqual({ medium: { model: 'cart-genesis' }, usePicture: false })
    expect(cart('sg-1000', 0.624)).toEqual({ medium: { model: 'cart-mycard' }, usePicture: true })
  })

  it('is none for a system whose cartridges aren’t made yet', () => {
    expect(hasMedium('colecovision')).toBe(false)
    expect(mediumFor('colecovision', disc)).toBeNull()
  })
})
