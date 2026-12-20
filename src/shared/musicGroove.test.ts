import { describe, expect, it } from 'vitest'
import { GROOVE_RATE, grooveForGenre, grooveOf, songGroove } from './musicGroove'

/** Seconds of sound made by `at(t)`, at the rate the groove is measured at. */
function sound(seconds: number, at: (t: number) => number): Float32Array {
  const out = new Float32Array(seconds * GROOVE_RATE)
  for (let i = 0; i < out.length; i++) out[i] = at(i / GROOVE_RATE)
  return out
}

// A steady random source, so the noise in the "hi-hats" is the same every run.
let seed = 1
const noise = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1

describe('grooveOf', () => {
  it('scores a drum machine (a hi-hat on every half beat at 120 bpm, over a bass note) as a groove', () => {
    const drums = sound(30, (t) => {
      const sinceHat = t % 0.25
      return Math.exp(-sinceHat * 60) * noise() * 0.6 + Math.sin(2 * Math.PI * 55 * t) * 0.3
    })
    expect(grooveOf(drums)!).toBeGreaterThan(0.6)
  })

  it('scores a soft swelling chord, with nothing struck, as calm', () => {
    const swell = sound(30, (t) => (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.2 * t)) * (Math.sin(2 * Math.PI * 220 * t) + 0.5 * Math.sin(2 * Math.PI * 330 * t)) * 0.3)
    expect(grooveOf(swell)!).toBeLessThan(0.2)
  })

  it("can't tell from a few seconds", () => {
    expect(grooveOf(sound(3, () => 0))).toBeNull()
  })
})

describe('the genre’s say', () => {
  it('holds calm genres down and dance genres up, and leaves the rest to the measure', () => {
    expect(grooveForGenre('Classical')).toEqual({ most: 0.25 })
    expect(grooveForGenre('Easy Listening')).toEqual({ most: 0.25 })
    expect(grooveForGenre('Roots Reggae')).toEqual({ least: 0.5 })
    expect(grooveForGenre('Jazz-Funk')).toEqual({ least: 0.5 })
    expect(grooveForGenre('Indie Rock')).toEqual({})
    expect(grooveForGenre(undefined)).toEqual({})
  })

  it('goes by the measure within those limits, and by the genre before there is one', () => {
    expect(songGroove(0.41, 'Classical')).toBe(0.25)
    expect(songGroove(0.14, 'Funk')).toBe(0.5)
    expect(songGroove(0.8, 'Indie Rock')).toBe(0.8)
    expect(songGroove(undefined, 'Classical')).toBe(0.1)
    expect(songGroove(undefined, 'Disco')).toBe(0.7)
    expect(songGroove(null, undefined)).toBe(0.5)
  })
})
