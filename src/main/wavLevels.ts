/** A WAV's loudness through time, for the Claude app's head to move its mouth by. */
export interface WavLevels {
  seconds: number
  /** 0 (silence) to 1 (its loudest), LEVELS_PER_SECOND of them a second. */
  levels: number[]
}

export const LEVELS_PER_SECOND = 50
/** Quieter than this under its loudest moment counts as silence. */
const FLOOR_DB = 32

/** Reads a 16-bit PCM WAV (what both voices write); null for anything else. */
export function wavLevels(wav: Buffer): WavLevels | null {
  if (wav.length < 12 || wav.toString('latin1', 0, 4) !== 'RIFF' || wav.toString('latin1', 8, 12) !== 'WAVE') return null
  let rate = 0
  let channels = 0
  for (let at = 12; at + 8 <= wav.length; ) {
    const id = wav.toString('latin1', at, at + 4)
    const size = wav.readUInt32LE(at + 4)
    const body = at + 8
    if (id === 'fmt ' && body + 16 <= wav.length) {
      if (wav.readUInt16LE(body + 14) !== 16) return null
      channels = wav.readUInt16LE(body + 2)
      rate = wav.readUInt32LE(body + 4)
    } else if (id === 'data') {
      if (!rate || !channels) return null
      const samples = Math.floor(Math.min(size, wav.length - body) / 2)
      const step = Math.max(1, Math.round((rate * channels) / LEVELS_PER_SECOND))
      const rms: number[] = []
      for (let from = 0; from < samples; from += step) {
        const to = Math.min(samples, from + step)
        let sum = 0
        for (let i = from; i < to; i++) sum += wav.readInt16LE(body + i * 2) ** 2
        rms.push(Math.sqrt(sum / (to - from)))
      }
      const peak = rms.reduce((a, b) => Math.max(a, b), 0)
      const levels = rms.map((r) => (peak && r ? Math.max(0, 1 + (20 * Math.log10(r / peak)) / FLOOR_DB) : 0))
      return { seconds: samples / channels / rate, levels: levels.map((l) => Math.round(l * 1000) / 1000) }
    }
    // Chunks are padded to an even length.
    at = body + size + (size % 2)
  }
  return null
}
