// SPDX-License-Identifier: GPL-3.0-or-later OR LicenseRef-PolyForm-Noncommercial-1.0.0 (used by kokoro-worker.cjs)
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

/** More around `frequency` (where s, t, k and p are heard), by `amount`. */
function presence(samples, rate, frequency, amount) {
  const band = [filter('band', frequency, 0.9, rate), filter('band', frequency, 0.9, rate)]
  return samples.map((s) => s + band[1](band[0](s)) * amount)
}

/** What `tone` can sing: the note alone, or with others (times its pitch). */
const CHORDS = { one: [1], octave: [1, 2], fifth: [1, 1.5], power: [1, 164.8 / 110, 2], major: [1, 1.26, 1.5], minor: [1, 1.19, 1.5] }

/**
 * Everything a robot's made of, with what it is when it's left out, and how far each goes. A robot is some of these and
 * a `speaker`, so one can be kept as plain settings: a voice of your own (src/main/ownVoices.ts) can be a robot like this.
 */
const DIALS = {
  speed: [1, 0.5, 2], // how fast it talks
  size: [1, 0.5, 2], // played this much faster, so smaller and higher (below 1 bigger and lower), and said that much slower to make up for it
  cut: [0, 0, 400], // what's below this many Hz is taken out
  clear: [0, 0, 4], // consonants brought out, around `clearAt` Hz
  clearAt: [3400, 1000, 6000],
  tone: [0, 0, 1], // how much of the voice is the synth note's (vocode); 0 is the voice's own
  pitch: [110, 40, 500], // that note, in Hz
  wobble: [0, 0, 0.2],
  bright: [0.9, 0, 12],
  throat: [1, 0.6, 1.6],
  step: [0, 0, 80], // the voice's shape held this many ms at a time
  buzz: [0, 0, 1], // turned up and down, this deep...
  buzzAt: [38, 5, 200], // ...this many times a second
  crunch: [0, 0, 40], // an old speech chip: this many steps of loudness (0 is off)...
  crunchAt: [10000, 2500, 16000], // ...at this many samples a second
  metal: [0, 0, 0.9], // inside a metal tube: this much of it,
  ringing: [0.4, 0, 0.9], // ringing on this much,
  pipe: [5, 0.5, 40], // this many ms long
  // eSpeak's voices only
  voicePitch: [41, 0, 99],
  range: [80, 0, 99],
  gap: [3, 0, 20]
}

/** A robot's settings made safe: numbers within reach, anything unknown left out. */
function dials(robot) {
  const out = {}
  for (const [name, [usual, least, most]] of Object.entries(DIALS)) {
    const x = robot[name]
    out[name] = typeof x === 'number' && Number.isFinite(x) ? Math.min(most, Math.max(least, x)) : usual
  }
  out.chord = Object.hasOwn(CHORDS, robot.chord) ? robot.chord : 'one'
  out.tune = Array.isArray(robot.tune) ? robot.tune.filter((n) => Number.isFinite(n) && Math.abs(n) <= 36).slice(0, 64) : []
  out.pipes = robot.pipes === 2 ? 2 : 1
  out.speaker = Number.isInteger(robot.speaker) && robot.speaker >= 0 && robot.speaker < 28 ? robot.speaker : /^klatt[1-6]?$/.test(robot.speaker) ? robot.speaker : 3
  return out
}

/** What's done to the voice, from its settings. */
function effect(samples, rate, robot) {
  const d = dials(robot)
  let s = samples
  if (d.cut) s = above(s, rate, d.cut)
  if (d.clear) s = presence(s, rate, d.clearAt, d.clear)
  if (d.tone) {
    const tune = d.tune.length ? melody(s, rate, d.tune) : null
    const synth = vocode(s, rate, CHORDS[d.chord].map((n) => n * d.pitch), { size: d.throat, wobble: d.wobble, bright: d.bright, step: d.step, tune })
    if (d.tone === 1) s = synth
    else {
      // Both as loud first, so half way is half of each.
      const voice = level(s)
      const note = level(synth)
      s = voice.map((x, i) => x * (1 - d.tone) + note[i] * d.tone)
    }
  }
  if (d.buzz) s = ring(s, rate, d.buzzAt, d.buzz)
  if (d.crunch) s = chip(s, rate, d.crunchAt, d.crunch)
  if (d.metal) s = tube(s, rate, d.pipe, d.ringing, d.metal)
  if (d.metal && d.pipes === 2) s = tube(s, rate, 3.1, 0.4, 0.35)
  return s
}

/** The robots: the voice each starts from (one of Kokoro's speakers), and its settings. */
const ROBOTS = {
  'robot-cyborg': { speaker: 3, metal: 0.5, ringing: 0.55, pipe: 7.3, pipes: 2 },
  'robot-trio': { speaker: 21, speed: 0.95, tone: 1, pitch: 110, chord: 'power' },
  // Made by Henry in the Voice Lab (2026-12-28).
  'robot-aria': { speaker: 5, size: 1.56, cut: 70, clear: 4, tone: 0.95, pitch: 88, bright: 11.5, throat: 0.78, buzzAt: 9, crunchAt: 16000, metal: 0.9, ringing: 0.25, pipe: 39.5, chord: 'major', tune: [0, 4, 7, 9, 7, 4, 2, 5, 9, 12, 9, 5] },
  'robot-baron': { speaker: 24, size: 0.78, cut: 70, clear: 4, tone: 0.4, pitch: 72, bright: 7, throat: 0.82, step: 2, buzz: 0.2, buzzAt: 9, crunchAt: 16000, metal: 0.9, ringing: 0.35, pipe: 39.5, chord: 'major', tune: [0, 1, 0, 6, 5, 1, -1, 0] },
  'robot-dot': { speaker: 2, speed: 1.14, cut: 70, tone: 0.1, pitch: 123, bright: 2.7, throat: 1.17, step: 57, buzz: 0.95, buzzAt: 60, metal: 0.25, ringing: 0.6, pipe: 21.7, chord: 'major', tune: [0, 12, 7, 12, 3, 12, 7, 10] },
  'robot-diesel': { speaker: 11, size: 0.93, cut: 70, tone: 0.3, throat: 0.76, step: 11, buzz: 0.95, buzzAt: 95, metal: 0.25, ringing: 0.6, pipe: 21.7, chord: 'major', tune: [0, 12, 7, 12, 3, 12, 7, 10] },
  'robot-sprocket': { speaker: 11, size: 1.7, cut: 70, clear: 4, tone: 0.75, pitch: 120, bright: 1.3, throat: 0.88, buzzAt: 9, crunchAt: 16000, metal: 0.9, ringing: 0.45, pipe: 0.5, chord: 'major', tune: [0, 4, 7, 9, 7, 4, 2, 5, 9, 12, 9, 5] },
  /**
   * eSpeak NG's own robot (its Klatt synthesizer, the same kind of engine as the old talking computers and the
   * iPhone's Eddy): its words, not Kokoro's, so a robot from the start rather than a voice with a filter on.
   * `gap`: a pause between words (10 ms each), so they don't run together; consonants brought out, a brisk pace (Henry 2026-12-20).
   */
  'robot-bolt': { speaker: 'klatt6', voicePitch: 41, range: 80, gap: 3, clear: 2.2, clearAt: 3000 }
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

module.exports = { ROBOTS, DIALS, CHORDS, dials, effect, level }
