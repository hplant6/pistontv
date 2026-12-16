import { describe, expect, it } from 'vitest'
import { LEVELS_PER_SECOND, wavLevels } from './wavLevels'

function wav(samples: number[], rate = 24000, bits = 16): Buffer {
  const b = Buffer.alloc(44 + samples.length * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + samples.length * 2, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(bits, 34)
  b.write('data', 36)
  b.writeUInt32LE(samples.length * 2, 40)
  samples.forEach((s, i) => b.writeInt16LE(Math.round(s), 44 + i * 2))
  return b
}
const tone = (seconds: number, loud: number): number[] => Array.from({ length: 24000 * seconds }, (_, i) => Math.sin(i / 10) * loud)

describe('wavLevels', () => {
  it('follows loud, quiet and silence, measured against the loudest', () => {
    const out = wavLevels(wav([...tone(1, 20000), ...tone(1, 2000), ...tone(1, 0)]))!
    expect(out.seconds).toBe(3)
    expect(out.levels).toHaveLength(3 * LEVELS_PER_SECOND)
    expect(out.levels[25]).toBeGreaterThan(0.95)
    // 20 dB quieter.
    expect(out.levels[75]).toBeGreaterThan(0.3)
    expect(out.levels[75]).toBeLessThan(0.45)
    expect(out.levels[125]).toBe(0)
  })
  it('is null for what it cannot read', () => {
    expect(wavLevels(Buffer.from('not a wav at all'))).toBeNull()
    expect(wavLevels(wav([1, 2], 24000, 32))).toBeNull()
    expect(wavLevels(wav([]))).toEqual({ seconds: 0, levels: [] })
  })
})
