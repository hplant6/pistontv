// How much a song grooves, 0 to 1 (Henry 2026-12-19: the dancing cover looked shockingly out of place on a harp album).
// Measured once per song from a minute of it, like its loudness, and kept in the music index, so Now playing knows
// before the song starts whether the cover should dance or barely sway.
//
// What separates a groove from a harp, a piano or a string section is the drums: sharp attacks in the top of the sound
// (hi-hats, snares, the click of a kick), coming round regularly. Harp and piano notes have their attack lower down
// and ring on; strings swell. So: the song split into three bands, each band's attacks (rises in its log level), and
// two measures: how strong the top band's attacks are, and how regularly they repeat (the peak of their autocorrelation
// at beat-length lags, over six-second windows so a live band's drifting tempo doesn't blur it). Calibrated
// 2026-12-19 on 32 songs of Henry's: harp, piano, Glass, Sinatra, folk and slow jazz measured 0–0.31 (a fast Vivaldi
// 0.39); funk, reggae, disco, electronic and Khruangbin 0.42–1, but for an old Funkadelic mix at 0.13. The genre tag
// settles those (grooveForGenre): with it every calm song came out at 0.25 or under and every groove at 0.5 or over.

/** The rate the song is decoded at for this (Hz), and the frames a second the attacks are counted in. */
export const GROOVE_RATE = 16000
const FPS = 100

/** Seconds into the song the minute starts at (past most intros), and how long. */
export const GROOVE_FROM_S = 20
export const GROOVE_LISTEN_S = 60

/** A second-order filter (RBJ's cookbook): the bands are split with these. */
function biquad(x: Float32Array, kind: 'low' | 'band' | 'high', freq: number, q = Math.SQRT1_2): Float32Array {
  const w = (2 * Math.PI * freq) / GROOVE_RATE
  const cos = Math.cos(w)
  const alpha = Math.sin(w) / (2 * q)
  let b0: number, b1: number, b2: number
  if (kind === 'low') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2]
  else if (kind === 'high') [b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2]
  else [b0, b1, b2] = [alpha, 0, -alpha]
  const a0 = 1 + alpha
  const a1 = -2 * cos
  const a2 = 1 - alpha
  const y = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1
    x1 = x[i]
    y2 = y1
    y1 = v
    y[i] = v
  }
  return y
}

/** A sound's level frame by frame (mean power), and its loud level (the 95th percentile). */
function frameLevels(x: Float32Array): { frames: Float64Array; loud: number } {
  const hop = GROOVE_RATE / FPS
  const n = Math.floor(x.length / hop)
  const power = new Float64Array(n)
  for (let f = 0; f < n; f++) {
    let s = 0
    for (let i = f * hop; i < (f + 1) * hop; i++) s += x[i] * x[i]
    power[f] = s / hop
  }
  return { frames: power, loud: [...power].sort((a, b) => a - b)[Math.floor(n * 0.95)] || 1e-12 }
}

/**
 * A band's attacks, frame by frame: the rises in its level (log, against its own loud level, so a quiet band counts as
 * much; but never against less than `floor`, the whole sound's loud level 30 dB down, so a nearly empty band's traces
 * aren't blown up into attacks).
 */
function attacks(x: Float32Array, floor: number): Float64Array {
  const { frames: power, loud: own } = frameLevels(x)
  const n = power.length
  const loud = Math.max(own, floor)
  const out = new Float64Array(n)
  let was = Math.log1p((100 * power[0]) / loud)
  for (let f = 1; f < n; f++) {
    const level = Math.log1p((100 * power[f]) / loud)
    out[f] = Math.max(0, level - was)
    was = level
  }
  return out
}

/** How regularly the attacks come round: the middle window's best autocorrelation at 0.25–1.2 s (50–240 bpm). */
function regularity(o: Float64Array): number {
  const window = 6 * FPS
  const step = 1.5 * FPS
  const peaks: number[] = []
  for (let start = 0; start + window <= o.length; start += step) {
    let mean = 0
    for (let f = start; f < start + window; f++) mean += o[f]
    mean /= window
    const d = new Float64Array(window)
    let r0 = 0
    for (let f = 0; f < window; f++) {
      d[f] = o[start + f] - mean
      r0 += d[f] * d[f]
    }
    if (r0 < 1e-12) {
      peaks.push(0)
      continue
    }
    let best = 0
    for (let lag = Math.round(0.25 * FPS); lag <= 1.2 * FPS; lag++) {
      let r = 0
      for (let f = lag; f < window; f++) r += d[f] * d[f - lag]
      best = Math.max(best, r / r0)
    }
    peaks.push(best)
  }
  peaks.sort((a, b) => a - b)
  return peaks[Math.floor(peaks.length / 2)] ?? 0
}

const ramp = (v: number, from: number, to: number): number => Math.min(1, Math.max(0, (v - from) / (to - from)))

/** The two measures, for the calibration notes and the tests: the top band's attack strength and their regularity. */
export function grooveMeasures(samples: Float32Array): { attack: number; regular: number } {
  const top = attacks(biquad(samples, 'high', 4000), frameLevels(samples).loud / 1000)
  const attack = top.reduce((a, b) => a + b, 0) / (top.length || 1)
  return { attack, regular: regularity(top) }
}

/** A song's groove, 0 (a harp) to 1 (a drum machine), from mono samples at GROOVE_RATE. Null for too little to tell. */
export function grooveOf(samples: Float32Array): number | null {
  if (samples.length < GROOVE_RATE * 8) return null
  const { attack, regular } = grooveMeasures(samples)
  // Regularity counts only with attacks to be regular: a slow swell, nothing struck, is "regular" too.
  return Math.round((0.6 * ramp(attack, 0.11, 0.2) + 0.4 * ramp(regular, 0.18, 0.4) * ramp(attack, 0.08, 0.13)) * 100) / 100
}

/** Genres that never dance whatever the measure says, and genres that always do a bit (lower case, matched as words). */
const CALM_GENRES = /\b(classical|baroque|opera|choral|chamber|orchestral|piano|harp|ambient|new age|meditation|easy listening|lullaby|soundtrack|score|folk|singer-songwriter|acoustic|holiday|christmas|spoken)\b/
const DANCE_GENRES = /\b(funk|disco|house|techno|trance|drum and bass|dnb|dubstep|garage|hip hop|hip-hop|rap|reggae|dub|dancehall|ska|afrobeat|cumbia|salsa|samba|soul|r&b|dance|edm|electro|boogie|jungle|breakbeat)/

/** The genre's say: a ceiling for calm genres, a floor for dance genres, nothing otherwise. */
export function grooveForGenre(genre: string | undefined): { most?: number; least?: number } {
  const g = genre?.toLowerCase() ?? ''
  if (!g) return {}
  if (CALM_GENRES.test(g)) return { most: 0.25 }
  if (DANCE_GENRES.test(g)) return { least: 0.5 }
  return {}
}

/** The groove Now playing goes by: the measure held to the genre's say; with no measure yet, the genre's guess. */
export function songGroove(measured: number | null | undefined, genre: string | undefined): number {
  const say = grooveForGenre(genre)
  const guess = say.most !== undefined ? 0.1 : say.least !== undefined ? 0.7 : 0.5
  const v = measured ?? guess
  return Math.min(say.most ?? 1, Math.max(say.least ?? 0, v))
}
