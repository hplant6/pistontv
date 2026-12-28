// Robot voices for the Claude app, made from Kokoro's (Apache 2.0) with effects of our own, so they can ship with pistonTV.
// Each takes samples (-1 to 1) and gives back as many, so the words keep their timing and the head's mouth still fits.
// Used by kokoro-worker.cjs.

/** A second-order filter (the usual "cookbook" ones): one band, or everything below `frequency`. */
function filter(type, frequency, q, rate) {
  const w = (2 * Math.PI * Math.min(frequency, rate * 0.45)) / rate
  const alpha = Math.sin(w) / (2 * q)
  const cos = Math.cos(w)
  const a0 = 1 + alpha
  const b = type === 'band' ? [alpha, 0, -alpha] : [(1 - cos) / 2, 1 - cos, (1 - cos) / 2]
  const [b0, b1, b2] = b.map((x) => x / a0)
  const a1 = (-2 * cos) / a0
  const a2 = (1 - alpha) / a0
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  return (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}

const BANDS = 24
/**
 * A vocoder: the voice's own pitch is thrown away and its shape put on a buzzing synth note instead, the same note
 * throughout (or a chord), as the classic film and record robots were. Hisses (s, f, t) are let through as noise.
 * `size`: how big the one speaking is (below 1 a bigger throat, above 1 a smaller). `wobble`: the note wavers by this much. `bright`: how
 * much the upper part is brought out (words are made out by it, and small speakers have little else).
 * `tune`: what the notes are multiplied by, sample by sample. `step`: the voice's shape held this many ms at a time.
 */
function vocode(samples, rate, notes, { size = 1, wobble = 0, bright = 0.9, tune = null, step = 0 } = {}) {
  const out = new Float32Array(samples.length)
  const carrier = new Float32Array(samples.length)
  const phases = notes.map(() => 0)
  // A fixed "random" so a sentence sounds the same each time it's said.
  let seed = 1
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741824) - 1
  for (let i = 0; i < samples.length; i++) {
    let x = 0
    const bend = (1 + wobble * Math.sin((2 * Math.PI * 5.2 * i) / rate)) * (tune ? tune[i] : 1)
    for (let n = 0; n < notes.length; n++) {
      phases[n] = (phases[n] + (notes[n] * bend) / rate) % 1
      x += phases[n] * 2 - 1
    }
    carrier[i] = x / notes.length
  }
  const low = 110
  const high = Math.min(9500, rate * 0.43)
  for (let b = 0; b < BANDS; b++) {
    const f = low * (high / low) ** (b / (BANDS - 1))
    const q = 5.5
    const voice = [filter('band', f, q, rate), filter('band', f, q, rate)]
    const synth = [filter('band', f * size, q, rate), filter('band', f * size, q, rate)]
    // How loud the voice is in this band: quick to follow, so consonants stay crisp.
    const rise = 1 - Math.exp(-1 / (rate * 0.002))
    const fall = 1 - Math.exp(-1 / (rate * 0.014))
    // The synth note has little up here: noise fills it in, as breath does in a voice.
    const hiss = Math.min(1, Math.max(0, (f - 2200) / 2500))
    const lift = 1 + (f / 1500) * bright
    let level = 0
    let held = 0
    const frame = Math.max(1, Math.round((rate * step) / 1000))
    for (let i = 0; i < samples.length; i++) {
      const v = Math.abs(voice[1](voice[0](samples[i])))
      level += (v - level) * (v > level ? rise : fall)
      if (i % frame === 0) held = level
      out[i] += synth[1](synth[0](carrier[i] * (1 - hiss) * lift + noise() * hiss * 0.9)) * held
    }
  }
  return out
}

/** Short echoes a few milliseconds apart: the voice as if from inside a metal tube. */
function tube(samples, rate, ms, feedback, mix) {
  const out = new Float32Array(samples.length)
  const d = Math.round((rate * ms) / 1000)
  const line = new Float32Array(d)
  for (let i = 0; i < samples.length; i++) {
    const echo = line[i % d]
    line[i % d] = samples[i] + echo * feedback
    out[i] = samples[i] * (1 - mix) + echo * mix
  }
  return out
}

/** A tune for `vocode`: the next of `steps` (semitones) at each syllable, found where the voice swells after a dip. */
function melody(samples, rate, steps) {
  const out = new Float32Array(samples.length)
  const quick = 1 - Math.exp(-1 / (rate * 0.012))
  const slow = 1 - Math.exp(-1 / (rate * 0.09))
  const glide = 1 - Math.exp(-1 / (rate * 0.012))
  let now = 0
  let around = 0
  let dipped = true
  let since = rate
  let k = -1
  let note = 2 ** (steps[0] / 12)
  for (let i = 0; i < samples.length; i++) {
    const v = Math.abs(samples[i])
    now += (v - now) * quick
    around += (v - around) * slow
    since++
    if (now < around * 0.8) dipped = true
    // Never quicker than eight notes a second.
    if (dipped && now > around * 1.15 && now > 0.012 && since > rate * 0.125) {
      k++
      dipped = false
      since = 0
    }
    note += (2 ** (steps[Math.max(0, k) % steps.length] / 12) - note) * glide
    out[i] = note
  }
  return out
}

/** Without what's under a voice (Kokoro's samples sit a little off centre, which the effects would make a hum of). */
function above(samples, rate, frequency) {
  const under = [filter('low', frequency, 0.5, rate), filter('low', frequency, 0.5, rate)]
  return samples.map((s) => under.reduce((x, low) => x - low(x), s))
}

/** Turned up and down `hz` times a second, `depth` of the way, as the old film robots' voices were. */
const ring = (samples, rate, hz, depth) => samples.map((s, i) => s * (1 - depth + depth * Math.sin((2 * Math.PI * hz * i) / rate)))

/** An old speech chip's sound: held at `to` samples a second, in `steps` steps of loudness, the edge taken off. */
function chip(samples, rate, to, steps) {
  const soft = filter('low', to * 0.46, 0.7, rate)
  const before = filter('low', to * 0.46, 0.7, rate)
  let peak = 0
  for (const s of samples) peak = Math.max(peak, Math.abs(s))
  let held = 0
  let at = 1
  return samples.map((s) => {
    const x = before(s)
    at += to / rate
    if (at >= 1) {
      at -= 1
      held = peak ? (Math.round((x / peak) * steps) / steps) * peak : 0
    }
    return soft(held)
  })
}

/** The robots: Kokoro's speaker each starts from, and what's done to it. `size`: played this much faster, so smaller and higher (below 1 bigger and lower), and said that much slower to make up for it. */
const ROBOTS = {
  'robot-cyborg': { speaker: 3, speed: 1, effect: (s, rate) => tube(tube(s, rate, 7.3, 0.55, 0.5), rate, 3.1, 0.4, 0.35) },
  'robot-trio': { speaker: 21, speed: 0.95, effect: (s, rate) => vocode(s, rate, [110, 164.8, 220]) },
  // Pip keeps the ups and downs of a real voice: lively, where the others hold one note.
  'robot-pip': { speaker: 2, speed: 1.04, size: 1.45, effect: (s, rate) => tube(above(s, rate, 90), rate, 2.2, 0.5, 0.4) },
  'robot-melody': { speaker: 21, speed: 0.88, effect: (s, rate) => vocode(s, rate, [196, 392], { size: 1.06, bright: 1.8, tune: melody(s, rate, [0, 4, 7, 9, 7, 4, 2, 5, 9, 12, 9, 5]) }) },
  'robot-chip': { speaker: 26, speed: 0.94, effect: (s, rate) => chip(vocode(s, rate, [104], { bright: 9, step: 16 }), rate, 10000, 28) },
  'robot-rotor': { speaker: 27, speed: 0.98, size: 0.84, effect: (s, rate) => tube(ring(presence(above(s, rate, 70), rate, 3400, 1.6), rate, 38, 0.55), rate, 5.1, 0.35, 0.3) }
}

/**
 * eSpeak NG's own robots (its Klatt synthesizer, the same kind of engine as the old talking computers and the
 * iPhone's Eddy): its words, not Kokoro's, so a robot from the start rather than a voice with a filter on.
 * `gap`: a pause between words (10 ms each), so they don't run together. `crisp`: the consonants brought out.
 */
const ESPEAK_ROBOTS = {
  // Words spaced, consonants brought out, a brisk pace (Henry 2026-12-20).
  'robot-bolt': { variant: 'klatt6', rate: 136, pitch: 41, range: 80, gap: 3, crisp: 2.2, fallback: 'robot-cyborg' }
}

/** More around `frequency` (where s, t, k and p are heard), by `amount`. */
function presence(samples, rate, frequency, amount) {
  const band = [filter('band', frequency, 0.9, rate), filter('band', frequency, 0.9, rate)]
  return samples.map((s) => s + band[1](band[0](s)) * amount)
}

const LOUDNESS = 0.088
const PEAK = 0.95
/** As loud as Kokoro's own voices, on average; never past PEAK. */
function level(samples) {
  let sum = 0
  let peak = 0
  for (const s of samples) {
    sum += s * s
    peak = Math.max(peak, Math.abs(s))
  }
  const gain = peak ? Math.min(LOUDNESS / Math.sqrt(sum / samples.length), PEAK / peak) : 1
  return samples.map((s) => s * gain)
}

module.exports = { ROBOTS, ESPEAK_ROBOTS, presence, level }
