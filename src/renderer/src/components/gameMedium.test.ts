import { describe, expect, it } from 'vitest'
import { hasMedium, mediumFor } from './gameMedium'

const disc = { aspect: 1, round: true }

describe('the disc or floppy a game came on', () => {
  it('is its system’s own, in its colours, with no picture', () => {
    expect(mediumFor('psx', null)).toEqual({ medium: { model: 'cd', disc: 'ps1' }, usePicture: false })
    expect(mediumFor('gamecube', disc)).toEqual({ medium: { model: 'minidvd', disc: 'dvd' }, usePicture: true })
    expect(mediumFor('ps2', disc, 'cd')?.medium).toEqual({ model: 'cd', disc: 'ps2cd' })
  })

  it('is what its picture shows, where that is another', () => {
    expect(mediumFor('dos', disc)?.medium.model).toBe('cd')
    expect(mediumFor('dos', { aspect: 600 / 627, round: false })?.medium.model).toBe('floppy35')
    expect(mediumFor('cdtv', { aspect: 575 / 600, round: false })?.medium.model).toBe('floppy35')
    expect(mediumFor('c64', { aspect: 597 / 600, round: false })).toEqual({ medium: { model: 'floppy525' }, usePicture: true })
  })

  it('never prints a download card on a disc, or a cartridge on a floppy', () => {
    expect(mediumFor('c64', { aspect: 1.2, round: false })?.usePicture).toBe(false)
    expect(mediumFor('wiiu', { aspect: 682 / 979, round: false })).toEqual({ medium: { model: 'wiiudisc', disc: 'wiiu' }, usePicture: false })
  })

  it('is a tape or a disk, as its picture shows or its file says', () => {
    const tape = { aspect: 592 / 367, round: false }
    expect(mediumFor('zxspectrum', null)?.medium.model).toBe('cassette')
    expect(mediumFor('zxspectrum', null, 'disk')?.medium.model).toBe('floppy3')
    expect(mediumFor('c64', null)?.medium.model).toBe('floppy525')
    expect(mediumFor('c64', null, 'tape')).toEqual({ medium: { model: 'cassette' }, usePicture: false })
    // The picture first: a tape's, though the file's a disk.
    expect(mediumFor('c64', tape, 'disk')).toEqual({ medium: { model: 'cassette' }, usePicture: true })
    expect(mediumFor('c64', { aspect: 597 / 600, round: false }, 'tape')).toEqual({ medium: { model: 'floppy525' }, usePicture: true })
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

  it('is the card its system took', () => {
    expect(mediumFor('pcengine', { aspect: 0.633, round: false })).toEqual({ medium: { model: 'cart-hucard' }, usePicture: true })
    expect(mediumFor('pcenginecd', disc)?.medium.model).toBe('cd')
    expect(mediumFor('switch2', null)).toEqual({ medium: { model: 'cart-switch' }, usePicture: false })
    // A 3DS card's as wide as it's tall, but no disc.
    expect(mediumFor('n3ds', { aspect: 0.997, round: false })).toEqual({ medium: { model: 'cart-n3ds' }, usePicture: true })
  })

  it('is a cartridge, a disk or a tape on a computer that took them all', () => {
    const shown = (platform: string, aspect: number, round = false): unknown => mediumFor(platform, { aspect, round })
    expect(shown('msx2', 1.557)).toEqual({ medium: { model: 'cart-msx' }, usePicture: true })
    expect(shown('msx2', 1.613)).toEqual({ medium: { model: 'cassette' }, usePicture: true })
    expect(shown('msx2', 0.957)).toEqual({ medium: { model: 'floppy35' }, usePicture: true })
    expect(shown('atarixe', 0.995)).toEqual({ medium: { model: 'floppy525' }, usePicture: true })
    expect(shown('gx4000', 0.8)).toEqual({ medium: { model: 'floppy3' }, usePicture: true })
    expect(shown('jaguar', 1, true)).toEqual({ medium: { model: 'cd', disc: 'cd' }, usePicture: true })
    expect(mediumFor('msx1', null, 'tape')).toEqual({ medium: { model: 'cassette' }, usePicture: false })
    expect(mediumFor('msx1', null)).toEqual({ medium: { model: 'cart-msx' }, usePicture: false })
  })

  it('is a cartridge though its corners are clear, unless it’s as wide as it’s tall', () => {
    expect(mediumFor('supracan', { aspect: 1.429, round: true })).toEqual({ medium: { model: 'cart-supracan' }, usePicture: true })
    expect(mediumFor('jaguar', { aspect: 1.242, round: true })?.usePicture).toBe(true)
  })

  it('is the shell its publisher made', () => {
    expect(mediumFor('colecovision', { aspect: 0.825, round: false })?.medium.model).toBe('cart-colecovision')
    expect(mediumFor('colecovision', { aspect: 0.853, round: false })).toEqual({ medium: { model: 'cart-slab' }, usePicture: true })
  })

  it('is an Atari 800 cartridge, unless its file is a disk or a tape', () => {
    expect(mediumFor('atari800', null)?.medium.model).toBe('cart-atari800')
    expect(mediumFor('atari800', null, 'disk')?.medium.model).toBe('floppy525')
    expect(mediumFor('atari800', null, 'tape')?.medium.model).toBe('cassette')
  })

  it('is the Supervision’s shell for the Game Master too', () => {
    expect(mediumFor('gmaster', { aspect: 1.161, round: false })).toEqual({ medium: { model: 'cart-supervision' }, usePicture: true })
  })

  it('is none for a system that had none', () => {
    expect(hasMedium('pico8')).toBe(false)
    expect(mediumFor('pico8', disc)).toBeNull()
  })

  it("puts the Apps tab's apps on floppies", () => {
    expect(hasMedium('app')).toBe(true)
    expect(mediumFor('app', null)).toEqual({ medium: { model: 'floppy35' }, usePicture: false })
  })
})
