import { describe, expect, it } from 'vitest'
import { growthAt, piecesOf, placeAt, PULL, spread, turn, type Wheel } from './inkWheel'

const measure = (text: string): number => text.length

describe('turn', () => {
  it('gets there without going past, and stops', () => {
    let wheel: Wheel = { at: 3, speed: 0 }
    for (let i = 0; i < 40; i++) {
      wheel = turn(wheel, 4, 1 / 60, PULL.quick)
      expect(wheel.at).toBeLessThanOrEqual(4)
    }
    expect(wheel).toEqual({ at: 4, speed: 0 })
  })
  it('is the same however the frames fall', () => {
    let wheel: Wheel = { at: 0, speed: 0 }
    for (let i = 0; i < 6; i++) wheel = turn(wheel, 1, 1 / 60, PULL.quick)
    expect(wheel.at).toBeCloseTo(turn({ at: 0, speed: 0 }, 1, 0.1, PULL.quick).at, 6)
  })
  it('stays close behind a held button, never standing still', () => {
    let wheel: Wheel = { at: 0, speed: 0 }
    let slowest = Infinity
    for (let frame = 0; frame < 240; frame++) {
      const to = 1 + Math.floor(frame / 7.8)
      wheel = turn(wheel, to, 1 / 60, PULL.quick)
      if (frame > 60) slowest = Math.min(slowest, wheel.speed)
      expect(to - wheel.at).toBeLessThan(1.5)
    }
    expect(slowest).toBeGreaterThan(3)
  })
  it('rolls only the last few to somewhere far off', () => {
    expect(turn({ at: 0, speed: 0 }, 200, 1 / 60, PULL.quick).at).toBeGreaterThan(197)
  })
})

describe('the wheel', () => {
  it('runs on with no jolt where the rows change', () => {
    for (let d = -5; d < 5; d += 0.01) expect(placeAt(d + 0.01)).toBeGreaterThan(placeAt(d))
    expect([-2, -1, 0, 1, 2].map((d) => Math.round(placeAt(d)))).toEqual([265, 327, 511, 753, 815])
  })
  it('never runs one name into the next, nor jumps as the nearest changes', () => {
    const names = (at: number) => [0, 1, 2, 3, 4, 5].map((i) => ({ d: i - at, tall: 41 + 209 * growthAt(i - at) }))
    let was = spread(names(2), 16)
    expect(was.map(Math.round)).toEqual([-2, -1, 0, 1, 2, 3].map((d) => Math.round(placeAt(d))))
    for (let at = 2; at <= 3; at += 0.01) {
      const now = spread(names(at), 16)
      now.forEach((y, i) => {
        expect(Math.abs(y - was[i])).toBeLessThan(8)
        if (i) expect(y - now[i - 1]).toBeGreaterThanOrEqual((names(at)[i].tall + names(at)[i - 1].tall) / 2 + 15.9)
      })
      was = now
    }
  })
  it('always has a large name', () => {
    for (let d = 0; d <= 0.5; d += 0.05) expect(growthAt(d)).toBeGreaterThan(0.7)
    expect(growthAt(1)).toBe(0)
  })
})

describe('piecesOf', () => {
  it('keeps a one-line name whole', () => {
    expect(piecesOf('Battle Cars', ['Battle Cars'], measure)).toEqual([{ text: 'Battle Cars', x: 0, bigX: 0, line: 0, dash: false }])
  })
  it('breaks where the large name does', () => {
    expect(piecesOf('Big Sky Trooper', ['Big Sky', 'Trooper'], measure)).toEqual([
      { text: 'Big Sky', x: 0, bigX: 0, line: 0, dash: false },
      { text: 'Trooper', x: 8, bigX: 0, line: 1, dash: false }
    ])
  })
  it('has a dash to fade, at a break or inside a line', () => {
    expect(piecesOf('Doom - II x', ['Doom II', 'x'], measure)).toEqual([
      { text: 'Doom', x: 0, bigX: 0, line: 0, dash: false },
      { text: '-', x: 5, bigX: 5, line: 0, dash: true },
      { text: 'II', x: 7, bigX: 5, line: 0, dash: false },
      { text: 'x', x: 10, bigX: 0, line: 1, dash: false }
    ])
  })
  it('breaks a name that says a line twice', () => {
    expect(piecesOf('Bang Bang', ['Bang', 'Bang'], measure).map((p) => p.line)).toEqual([0, 1])
  })
})
