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

  it('is none for a cartridge system', () => {
    expect(hasMedium('snes')).toBe(false)
    expect(mediumFor('snes', disc)).toBeNull()
  })
})
