import { describe, expect, it } from 'vitest'
import { edgesOf, withoutCrowds, withoutSmall } from './holoEdges'

const all = (points: number[], index: number[], angle = 24): Float32Array => {
  const steps = edgesOf(new Float32Array(points), new Uint32Array(index), 1, angle)
  for (;;) {
    const { done, value } = steps.next()
    if (done) return value
  }
}
const CUBE = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1]
const SIDES = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5]

describe('a hologram’s lines', () => {
  it('draws a cube’s twelve edges, not the diagonals of its sides', () => {
    expect(all(CUBE, SIDES).length / 6).toBe(12)
  })

  it('takes corners kept once a face as the same corner', () => {
    const apart = SIDES.flatMap((i) => CUBE.slice(i * 3, i * 3 + 3))
    expect(all(apart, SIDES.map((_, i) => i)).length / 6).toBe(12)
  })

  it('draws where a surface ends, and leaves out a triangle with no area', () => {
    expect(all([0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 1, 2]).length / 6).toBe(3)
    expect(all([0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 1, 1]).length).toBe(0)
  })

  it('leaves out a turn gentler than the angle', () => {
    const roof = [0, 0, 0, 1, 0, 0, 1, 1, 0.1, 0, 1, 0.1, 1, 2, 0, 0, 2, 0]
    const faces = [0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]
    expect(all(roof, faces).length / 6).toBe(6)
    expect(all(roof, faces, 5).length / 6).toBe(7)
  })
})

describe('a cartoon’s lines', () => {
  const line = (y: number, long = 1): number[] => [0, y, 0, long, y, 0]

  it('leaves out what’s small, but not a small part of something larger', () => {
    const bent = [...line(0), 1, 0, 0, 1, 0.01, 0]
    expect(withoutSmall(new Float32Array([...bent, ...line(5, 0.01)]), 1, 0.03).length / 6).toBe(2)
  })

  it('leaves out lines packed side by side, and keeps a few together or well apart', () => {
    const rows = (count: number, apart: number): Float32Array => new Float32Array(Array.from({ length: count }, (_, i) => line(i * apart)).flat())
    expect(withoutCrowds(rows(40, 0.001), 0.01).length).toBe(0)
    expect(withoutCrowds(rows(4, 0.001), 0.01).length / 6).toBe(4)
    expect(withoutCrowds(rows(40, 0.02), 0.01).length / 6).toBe(40)
  })
})
