import * as THREE from 'three'
import { SPECTRUM_BANDS } from '../levels'
import { HUE_SHIFT, SIZED_FOR, type Look } from '../look'
import { glowLines } from '../glowLines'
import { SCOPE_POINTS, traceFrom } from './scope'

// Starburst (Henry 2026-12-13, round 2, after an audio-wave loop he liked): the sound punches a hole, and light
// bursts out round it. The hole's edge, just round the cover, is the sound wave itself (held steady, as Scope's
// trace); streaks of light fly outward from it, longer where that part of the spectrum is loud, and each kick sends
// them all flying. Every line is drawn three times, red, green and blue, a hair apart and spreading as they go: white
// where they overlap, fringed with rainbow at their edges, like light through a prism.

const STREAKS = 240
/** The hole's radius at the reference height (world units; the cover's corners are at about 0.78). */
const HOLE = 0.7
const DISTANCE = 2.8
const EDGE_POINTS = 256

const GLSL = /*glsl*/ `
uniform float uTime;
uniform float uKick;
uniform float uEnergy;
uniform float uHue;
uniform sampler2D uSpectrum;
uniform sampler2D uTrace;
${HUE_SHIFT}
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
// Left and right alike: the bass to the sides, the treble up and down.
float levelAt(float angle) { return texture2D(uSpectrum, vec2((0.5 + 0.5 * cos(2.0 * angle)) * 0.8 + 0.05, 0.5)).r; }
// A streak's own colour (blue, violet, pink or cyan), its three copies turned round the colour wheel either way, so
// together they make that colour, with the rainbow either side of it at the edges.
vec3 streakColour(float i) {
  float h = hash(i + 11.0);
  return h < 0.35 ? vec3(0.25, 0.45, 1.0) : (h < 0.6 ? vec3(0.6, 0.3, 1.0) : (h < 0.85 ? vec3(1.0, 0.3, 0.7) : vec3(0.3, 0.9, 1.0)));
}
float streakPhase(float i) { return fract(hash(i + 7.0) + uTime * (0.5 + hash(i + 3.0) * 0.8)); }
vec3 place(vec4 p) {
  float k = p.z - 1.0;
  if (p.w > 0.5) {
    // The hole's edge: the sound wave round the cover.
    float a = p.y * 6.28318;
    float wave = texture2D(uTrace, vec2(p.y, 0.5)).r - 0.5;
    float r = ${HOLE.toFixed(2)} * (1.0 + uKick * 0.04) + wave * 0.32 + k * 0.006;
    return vec3(cos(a + k * 0.004) * r, sin(a + k * 0.004) * r, 0.0);
  }
  float phase = streakPhase(p.x);
  float a = hash(p.x) * 6.28318 + k * 0.0025 * (1.0 + phase * 2.0);
  float level = levelAt(a);
  float inner = ${HOLE.toFixed(2)} + 0.1 + phase * 2.2;
  float len = (0.3 + level * 1.5 + uKick * 0.6) * (0.4 + phase);
  float r = (inner + p.y * len) * (1.0 + k * 0.006 * phase);
  return vec3(cos(a) * r, sin(a) * r, 0.0);
}
vec4 tint(vec4 p) {
  float k = p.z - 1.0;
  if (p.w > 0.5) {
    vec3 e = hueShift(vec3(1.0, 0.35, 0.75), (k - 1.0) * 1.1 + uHue * 0.4);
    return vec4(e, 0.5 + uEnergy * 0.25 + uKick * 0.3);
  }
  vec3 c = hueShift(streakColour(p.x), (k - 1.0) * 0.9 + uHue * 0.4);
  float phase = streakPhase(p.x);
  float level = levelAt(hash(p.x) * 6.28318);
  // In from nothing at the hole, out to nothing at the edges; the inner end dimmer than the tip.
  float life = smoothstep(0.0, 0.12, phase) * smoothstep(1.0, 0.6, phase);
  return vec4(c, life * (0.25 + level * 0.6 + uKick * 0.3) * mix(0.4, 1.0, p.y));
}
// Streaks widen as they go, from a sliver at the hole.
float thick(vec4 p) {
  if (p.w > 0.5) return 0.8;
  return mix(0.1, 0.9, p.y) * (0.5 + streakPhase(p.x));
}
`

export function makeStarburst(): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  const spectrum = new Uint8Array(SPECTRUM_BANDS)
  const spectrumTexture = new THREE.DataTexture(spectrum, SPECTRUM_BANDS, 1, THREE.RedFormat, THREE.UnsignedByteType)
  spectrumTexture.magFilter = THREE.LinearFilter
  spectrumTexture.needsUpdate = true
  const trace = new Uint8Array(SCOPE_POINTS).fill(128)
  const traceTexture = new THREE.DataTexture(trace, SCOPE_POINTS, 1, THREE.RedFormat, THREE.UnsignedByteType)
  traceTexture.magFilter = THREE.LinearFilter
  traceTexture.wrapS = THREE.RepeatWrapping
  traceTexture.needsUpdate = true
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uKick: { value: 0 },
    uEnergy: { value: 0 },
    uHue: { value: 0 },
    uFade: { value: 1 },
    uSpectrum: { value: spectrumTexture },
    uTrace: { value: traceTexture }
  }
  // Each streak three times (one a colour), as two-point lines; the hole's edge three times, as loops. Two sets of
  // lines sharing the shader (and the uniforms, so they move as one).
  const streaks = glowLines(STREAKS * 3, 2, GLSL, uniforms, 9)
  let line = 0
  for (let s = 0; s < STREAKS; s++) {
    for (let k = 0; k < 3; k++, line++) for (let i = 0; i < 2; i++) streaks.set(line, i, s, i, k + 1, 0)
  }
  streaks.changed()
  const edge = glowLines(3, EDGE_POINTS + 1, GLSL, uniforms, 9)
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i <= EDGE_POINTS; i++) edge.set(k, i, 0, i / EDGE_POINTS, k + 1, 1)
    edge.close(k)
  }
  edge.changed()
  scene.add(streaks.mesh, edge.mesh)

  const shape = new Float32Array(SCOPE_POINTS)
  let time = 0
  return {
    scene,
    camera,
    update({ kick, energy, hue, spectrum: levels, wave }, dt) {
      // On a kick the streaks all fly outward at once.
      time += dt * (0.12 + energy * 0.25 + kick * 0.9)
      uniforms.uTime.value = time
      uniforms.uKick.value = kick
      uniforms.uEnergy.value = energy
      uniforms.uHue.value = hue
      spectrum.set(levels)
      spectrumTexture.needsUpdate = true
      if (wave.length >= SCOPE_POINTS) {
        traceFrom(wave, shape)
        for (let i = 0; i < SCOPE_POINTS; i++) trace[i] = shape[i]
        traceTexture.needsUpdate = true
      }
    },
    setFade(fade) {
      uniforms.uFade.value = fade
    },
    resize(aspect, height) {
      camera.aspect = aspect
      camera.position.set(0, 0, (DISTANCE * height) / SIZED_FOR)
      camera.updateProjectionMatrix()
      streaks.resize(height * aspect, height)
      edge.resize(height * aspect, height)
    },
    dispose() {
      streaks.dispose()
      edge.dispose()
      spectrumTexture.dispose()
      traceTexture.dispose()
    }
  }
}
