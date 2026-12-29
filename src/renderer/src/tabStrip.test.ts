import { describe, expect, it } from 'vitest'
import { drawnPlaces, layStrip, middleAt, nearestPlace, placeLeft } from './tabStrip'

describe('the scrolling top bar', () => {
  const layout = layStrip([100, 50, 80], 30, 200)

  it('lays the tabs end to end', () => {
    expect(layout.starts).toEqual([0, 130, 210])
    expect(layout.round).toBe(320)
  })

  it('carries on past either end', () => {
    expect(placeLeft(layout, 3)).toBe(layout.round)
    expect(placeLeft(layout, -1)).toBe(210 - layout.round)
    // Always further along, by the tab and its gap.
    for (let v = -7; v < 7; v++) expect(placeLeft(layout, v + 1)).toBeGreaterThan(placeLeft(layout, v))
  })

  it('slides evenly from one middle to the next', () => {
    expect(middleAt(layout, 0)).toBe(50)
    expect(middleAt(layout, 0.5)).toBe((middleAt(layout, 0) + middleAt(layout, 1)) / 2)
    expect(middleAt(layout, -0.5)).toBe((middleAt(layout, -1) + middleAt(layout, 0)) / 2)
  })

  it('goes the short way round', () => {
    expect(nearestPlace(39, 0, 40)).toBe(40)
    expect(nearestPlace(40, 39, 40)).toBe(39)
    expect(nearestPlace(0, 39, 40)).toBe(-1)
    expect(nearestPlace(-1, 5, 40)).toBe(5)
    expect(nearestPlace(83, 3, 40)).toBe(83)
  })

  it('draws as many each side of the middle', () => {
    const places = drawnPlaces(5)
    expect(places[(places.length - 1) / 2]).toBe(5)
  })
})
