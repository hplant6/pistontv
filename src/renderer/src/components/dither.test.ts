import { describe, expect, it } from 'vitest'
import { gainOf, grainAt, REDS, toDots } from './dither'

const plain = (rgba: number[], width: number, height: number): Uint8ClampedArray => new Uint8ClampedArray(Array.from({ length: width * height }, () => rgba).flat())
const colors = (data: Uint8ClampedArray): Set<string> => new Set(Array.from({ length: data.length / 4 }, (_, i) => [...data.slice(i * 4, i * 4 + 4)].join()))

describe('a picture in dots', () => {
  it('has every step of the grain once in each 8 by 8', () => {
    const grains = new Set(Array.from({ length: 64 }, (_, i) => grainAt(i % 8, Math.floor(i / 8))))
    expect(grains.size).toBe(64)
    expect(Math.min(...grains)).toBeGreaterThan(0)
    expect(Math.max(...grains)).toBeLessThan(1)
  })

  it('is only the four reds, black for black and the lightest for white', () => {
    const reds = REDS.map((c) => [...c, 255].join())
    const grey = plain([120, 120, 120, 255], 16, 16)
    toDots(grey, 16, { own: false })
    for (const c of colors(grey)) expect(reds).toContain(c)
    expect(colors(grey).size).toBe(2)
    const [black, white] = [plain([0, 0, 0, 255], 8, 8), plain([255, 255, 255, 255], 8, 8)]
    toDots(black, 8, { own: false })
    toDots(white, 8, { own: false })
    expect(colors(black)).toEqual(new Set([reds[0]]))
    expect(colors(white)).toEqual(new Set([reds[3]]))
  })

  it('keeps clear parts clear, and fades to the background', () => {
    const clear = plain([255, 255, 255, 0], 8, 8)
    toDots(clear, 8, { own: false })
    expect(clear[3]).toBe(0)
    const gone = plain([255, 255, 255, 255], 8, 8)
    toDots(gone, 8, { own: true, light: () => 0 })
    expect(colors(gone)).toEqual(new Set([[...REDS[0], 255].join()]))
  })

  it('keeps a picture’s own colors when asked', () => {
    const blue = plain([0, 0, 255, 255], 8, 8)
    toDots(blue, 8, { own: true })
    expect([...blue.slice(0, 3)]).toEqual([8, 1, 255])
  })

  it('lifts a dim picture and leaves a bright one', () => {
    expect(gainOf(plain([255, 255, 255, 255], 32, 32))).toBe(1)
    expect(gainOf(plain([110, 110, 110, 255], 32, 32))).toBeGreaterThan(1.8)
    expect(gainOf(plain([4, 4, 4, 255], 32, 32))).toBe(2.2)
  })
})
