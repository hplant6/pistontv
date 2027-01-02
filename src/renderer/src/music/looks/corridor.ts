import * as THREE from 'three'
import { SPECTRUM_BANDS } from '../levels'
import { FALLBACK } from '../palette'
import { type Look } from '../look'
import { glowLines } from '../glowLines'

// Corridor (Henry 2026-12-13, round 2, after a neon grid-tunnel loop): a square tunnel of glowing grid lines, turned
// on its corner, the
// cover at its far end, in the album's own colours. Its walls are an equalizer: the sound comes in at the far end
// and travels down the walls towards you, each ring of the grid pushed into the tunnel where the music's loud (the
// bass in the middle of each wall, the treble out towards the corners), so you fly down a corridor of the song.

/** Moments of the sound along the tunnel, the far end's the newest; and the distance between them. */
const ROWS = 44
const STEP = 0.38
const ROWS_PER_SECOND = 9
/** Points along each side of a ring, and lines along the tunnel on each side. */
const PER_SIDE = 32
const ALONG = 6
/** The tunnel's half width, and how far the loudest moment pushes a wall in. */
const HALF = 1.45
const PUSH = 0.36

const GLSL = /*glsl*/ `
uniform sampler2D uHistory;
uniform float uScroll;
uniform float uKick;
uniform float uEnergy;
uniform vec3 uNear;
uniform vec3 uFar;
uniform vec3 uPeak;
const float ROWS = ${ROWS.toFixed(1)};
// How far a moment is from you: the newest at the far end, coming closer as it ages.
float distanceOf(float row) { return (ROWS - row - uScroll) * ${STEP.toFixed(3)} + 0.2; }
float levelOf(vec4 p) {
  float t = fract(p.y * 4.0 - 0.0001);
  // The bass in the middle of each wall, the treble towards the corners.
  float band = abs(t - 0.5) * 2.0;
  // Averaged over a stretch of the spectrum, so the walls bend in smooth swells, not spikes.
  float y = (p.x + 0.5) / ROWS;
  float x = band * 0.8 + 0.06;
  return (texture2D(uHistory, vec2(x - 0.08, y)).r + texture2D(uHistory, vec2(x - 0.04, y)).r + texture2D(uHistory, vec2(x, y)).r + texture2D(uHistory, vec2(x + 0.04, y)).r + texture2D(uHistory, vec2(x + 0.08, y)).r) / 5.0;
}
vec3 place(vec4 p) {
  float u = p.y * 4.0;
  float side = min(floor(u), 3.0);
  float t = u - side;
  vec2 q;
  vec2 inward;
  if (side < 0.5) { q = vec2(mix(-${HALF}, ${HALF}, t), -${HALF}); inward = vec2(0.0, 1.0); }
  else if (side < 1.5) { q = vec2(${HALF}, mix(-${HALF}, ${HALF}, t)); inward = vec2(-1.0, 0.0); }
  else if (side < 2.5) { q = vec2(mix(${HALF}, -${HALF}, t), ${HALF}); inward = vec2(0.0, -1.0); }
  else { q = vec2(-${HALF}, mix(${HALF}, -${HALF}, t)); inward = vec2(1.0, 0.0); }
  // Pushed in where it's loud; the corners stay put, so the walls bend rather than tear.
  q += inward * levelOf(p) * ${PUSH} * sin(3.14159 * t);
  return vec3(q, -distanceOf(p.x));
}
vec4 tint(vec4 p) {
  float d = distanceOf(p.x);
  float level = levelOf(p);
  // The rings right by you fade early: big and close, they'd crowd the screen's edges.
  float near = smoothstep(0.7, 3.2, d);
  float far = smoothstep(ROWS * ${STEP.toFixed(3)}, ROWS * ${STEP.toFixed(3)} * 0.55, d);
  float closeness = clamp(1.0 - d / (ROWS * ${STEP.toFixed(3)}), 0.0, 1.0);
  vec3 c = mix(uFar, uNear, closeness);
  c = mix(c, uPeak, smoothstep(0.35, 0.9, level));
  float alpha = near * far * (0.3 + level * 0.8 + uEnergy * 0.2 + uKick * 0.3);
  // The lines along the tunnel quieter than the rings.
  if (p.z > 0.5) alpha *= 0.55;
  return vec4(c, alpha);
}
float thick(vec4 p) {
  return clamp(2.4 / distanceOf(p.x), 0.25, 1.6) * (p.z > 0.5 ? 0.7 : 1.0);
}
`

/** A colour, lifted so a dark cover's colours still glow. */
export function lively(hex: string): THREE.Color {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  return c.setHSL(hsl.h, Math.min(1, hsl.s * 1.15 + 0.1), Math.min(0.66, Math.max(0.5, hsl.l)))
}

export function makeCorridor(): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(54, 1, 0.05, 60)
  const history = new Uint8Array(SPECTRUM_BANDS * ROWS)
  const texture = new THREE.DataTexture(history, SPECTRUM_BANDS, ROWS, THREE.RedFormat, THREE.UnsignedByteType)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  const uniforms: Record<string, THREE.IUniform> = {
    uHistory: { value: texture },
    uScroll: { value: 0 },
    uKick: { value: 0 },
    uEnergy: { value: 0 },
    uFade: { value: 1 },
    uNear: { value: lively(FALLBACK[1]) },
    uFar: { value: lively(FALLBACK[2]) },
    uPeak: { value: lively(FALLBACK[0]) }
  }
  // A ring for every moment (round the four sides), then lines along the tunnel.
  const ring = PER_SIDE * 4 + 1
  const lines = glowLines(ROWS + ALONG * 4, Math.max(ring, ROWS), GLSL, uniforms, 11)
  for (let r = 0; r < ROWS; r++) {
    for (let k = 0; k < Math.max(ring, ROWS); k++) lines.set(r, k, r, Math.min(k, ring - 1) / (ring - 1), 0, 0)
    if (ring >= ROWS) lines.close(r)
  }
  for (let a = 0; a < ALONG * 4; a++) {
    const u = (a + 0.5) / (ALONG * 4)
    for (let k = 0; k < Math.max(ring, ROWS); k++) lines.set(ROWS + a, k, Math.min(k, ROWS - 1), u, 1, 0)
  }
  lines.changed()
  // Turned 45° about its own length (Henry 2026-12-13): a diamond tunnel, corners up, down and to the sides.
  lines.mesh.rotation.z = Math.PI / 4
  scene.add(lines.mesh)
  camera.position.set(0, 0, 0)
  camera.lookAt(0, 0, -10)

  let owed = 0
  return {
    scene,
    camera,
    update({ kick, energy, spectrum }, dt) {
      uniforms.uKick.value = kick
      uniforms.uEnergy.value = energy
      owed += dt * ROWS_PER_SECOND
      const rows = Math.min(Math.floor(owed), ROWS)
      if (rows > 0) {
        owed -= rows
        // Each moment one row nearer; the newest goes in at the far end (row 0).
        history.copyWithin(SPECTRUM_BANDS * rows, 0, SPECTRUM_BANDS * (ROWS - rows))
        for (let r = 0; r < rows; r++) history.set(spectrum, r * SPECTRUM_BANDS)
        texture.needsUpdate = true
      }
      uniforms.uScroll.value = owed
    },
    setFade(fade) {
      uniforms.uFade.value = fade
    },
    setPalette([main, second, third]) {
      uniforms.uNear.value = lively(second)
      uniforms.uFar.value = lively(third)
      uniforms.uPeak.value = lively(main)
    },
    resize(aspect, height) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      lines.resize(height * aspect, height)
    },
    dispose() {
      lines.dispose()
      texture.dispose()
    }
  }
}
