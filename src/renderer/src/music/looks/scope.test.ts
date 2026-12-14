import { describe, expect, it } from 'vitest'
import { SCOPE_POINTS, traceFrom } from './scope'

describe('traceFrom', () => {
  it('starts where the wave rises through the middle, so the trace holds still', () => {
    const wave = new Uint8Array(1024)
    // A sine wave starting part way through its cycle.
    for (let i = 0; i < wave.length; i++) wave[i] = Math.round(128 + 100 * Math.sin((i + 37) / 20))
    const out = new Float32Array(SCOPE_POINTS)
    traceFrom(wave, out)
    expect(out[0]).toBeGreaterThanOrEqual(128)
    expect(out[0]).toBeLessThan(140)
    expect(out[3]).toBeGreaterThan(out[0])
  })

  it('closes the circle: its last point leads back to its first', () => {
    const wave = new Uint8Array(1024).map((_, i) => (i % 64 < 32 ? 200 : 60))
    const out = new Float32Array(SCOPE_POINTS)
    traceFrom(wave, out)
    expect(Math.abs(out[SCOPE_POINTS - 1] - out[0])).toBeLessThan(8)
  })

  it('stays flat in silence', () => {
    const out = new Float32Array(SCOPE_POINTS)
    traceFrom(new Uint8Array(1024).fill(128), out)
    expect(out.every((v) => v === 128)).toBe(true)
  })
})
