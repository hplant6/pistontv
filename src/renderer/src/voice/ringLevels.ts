import { SPECTRUM_BANDS, WAVE_SAMPLES, type Levels } from '../music/levels'

/**
 * The music visualizer's Levels made from a voice's loudness alone (the mic's, 0 to 1), for the ring round the
 * Claude app's talk button: a few slow bands rolling round it, as tall as the voice is loud.
 */
export function ringListener(): (loud: number, dt: number) => Levels {
  const spectrum = new Uint8Array(SPECTRUM_BANDS)
  const levels: Levels = { time: 0, bass: 0, mid: 0, high: 0, kick: 0, beat: false, beats: 0, energy: 0, hue: 0, spectrum, wave: new Uint8Array(WAVE_SAMPLES).fill(128) }
  let level = 0
  let slow = 0
  return (loud, dt) => {
    levels.time += dt
    const t = levels.time
    // Quick to rise, slower to fall, whatever the frame rate.
    level += (loud - level) * (1 - Math.exp(-dt * (loud > level ? 26 : 5)))
    slow += (level - slow) * Math.min(1, dt * 1.5)
    levels.beat = false
    if (level - slow > 0.2 && levels.kick < 0.2) {
      levels.kick = 0.6
      levels.beat = true
      levels.beats++
    }
    levels.kick *= Math.exp(-dt * 5)
    levels.bass = level * 0.8
    levels.mid = level * 0.6
    levels.high = level * 0.4
    levels.energy = slow
    levels.hue = Math.sin(t * 0.05) * 0.2
    for (let b = 0; b < SPECTRUM_BANDS; b++) {
      const m = b / SPECTRUM_BANDS
      const shape = 0.25 + 0.75 * (0.5 * (0.5 + 0.5 * Math.sin(m * 9 + t * 3.1)) + 0.3 * (0.5 + 0.5 * Math.sin(m * 17 - t * 2.3 + 1)) + 0.2 * (0.5 + 0.5 * Math.sin(m * 41 + t * 5.7)))
      spectrum[b] = Math.round(Math.min(1, level * 1.35 * shape * (1 - 0.3 * m)) * 255)
    }
    // A made-up sound wave, as tall as the voice is loud, for the looks that draw one (Scope).
    const { wave } = levels
    for (let i = 0; i < WAVE_SAMPLES; i++) {
      const x = (i / WAVE_SAMPLES) * 2 * Math.PI
      wave[i] = 128 + 120 * Math.min(1, level * 1.1) * (0.5 * Math.sin(x * 9 + t * 11) * Math.sin(x * 2 + t * 1.7) + 0.3 * Math.sin(x * 23 - t * 17) * Math.sin(x * 3 - t * 2.1) + 0.2 * Math.sin(x * 47 + t * 23))
    }
    return levels
  }
}
