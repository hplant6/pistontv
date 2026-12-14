import * as THREE from 'three'
import { SPECTRUM_BANDS } from '../levels'
import { HUE_SHIFT, type Look } from '../look'
import { glowLines } from '../glowLines'
import { SCOPE_POINTS, traceFrom } from './scope'

// Lightspeed (Henry 2026-12-13, round 2; it replaced Starburst, which read the reference as a burst when it's a
// jump to lightspeed): you're flying down a tunnel of light, hundreds of streaks rushing past, cyan up to one side,
// magenta down the other, blue between, the cover at the far end where they all come from. The faster it goes the
// longer they stretch: the loudness sets the speed, every kick surges forward, and when the song drops into a loud
// section it makes the jump, the streaks drawn right out, then settles. The tunnel's opening is ragged with the
// spectrum, and every streak wiggles with the sound wave itself. Each is drawn three times, red, green and blue a
// hair apart: white where they meet, fringed with colour at the edges.

const STREAKS = 900
/** Points along each streak (its wiggle). */
const POINTS = 8
/** How far down the tunnel the streaks start (world units). */
const FAR = 26
/** The opening's radius (world units) and how far out the streaks spread beyond it. */
const OPENING = 0.95
const SPREAD = 2.4

const GLSL = /*glsl*/ `
uniform float uTravel;
uniform float uStretch;
uniform float uKick;
uniform float uEnergy;
uniform float uHue;
uniform sampler2D uSpectrum;
uniform sampler2D uTrace;
${HUE_SHIFT}
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
// The opening ragged with the spectrum: each way round it its own part (mirrored left to right).
float levelAt(float angle) {
  float x = (0.5 + 0.5 * cos(angle)) * 0.8 + 0.05;
  return texture2D(uSpectrum, vec2(x, 0.5)).r;
}
// How far a streak's head is down the tunnel (it comes towards you, and round again from the far end).
float headOf(float i) { return mix(${FAR.toFixed(1)}, 0.3, fract(hash(i + 3.0) + uTravel * (0.7 + hash(i + 5.0) * 0.6))); }
vec3 place(vec4 p) {
  float k = p.z - 1.0;
  float a = hash(p.x) * 6.28318 + k * 0.0035;
  float head = headOf(p.x);
  // Longer the faster it goes: tail p.y = 0, head p.y = 1.
  float len = (3.0 + uEnergy * 4.0 + uKick * 3.0) * (1.0 + uStretch * 3.0);
  float d = head + (1.0 - p.y) * len;
  // The wiggle: the sound wave, along the streak, sideways round the tunnel.
  float wave = texture2D(uTrace, vec2(fract(hash(p.x + 9.0) + p.y * 0.25), 0.5)).r - 0.5;
  a += wave * 0.025 * (0.3 + uEnergy);
  float r = ${OPENING.toFixed(2)} * (1.0 + levelAt(a) * 0.35) + pow(hash(p.x + 1.0), 3.0) * ${SPREAD.toFixed(1)};
  r *= 1.0 + k * 0.01;
  return vec3(cos(a) * r, sin(a) * r * 0.85, -d);
}
vec4 tint(vec4 p) {
  float k = p.z - 1.0;
  float a = hash(p.x) * 6.28318;
  // Blue, turned towards cyan up and to the right, magenta down and to the left; a few white-hot.
  vec3 c = hueShift(vec3(0.3, 0.45, 1.0), sin(a + 0.8) * 1.1 + uHue * 0.4);
  if (hash(p.x + 21.0) > 0.88) c = vec3(0.9, 0.95, 1.0);
  c = hueShift(c, (k - 1.0) * 0.9);
  float head = headOf(p.x);
  float far = smoothstep(${FAR.toFixed(1)}, ${(FAR * 0.6).toFixed(1)}, head);
  float near = smoothstep(0.3, 2.5, head);
  // The tail fades into the dark; the head is bright.
  float alpha = far * near * p.y * p.y * (0.45 + uEnergy * 0.35 + uKick * 0.3 + uStretch * 0.5);
  return vec4(c, alpha);
}
float thick(vec4 p) { return clamp(2.4 / headOf(p.x), 0.12, 1.2) * mix(0.4, 1.0, p.y); }
`

export function makeLightspeed(): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 60)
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
    uTravel: { value: 0 },
    uStretch: { value: 0 },
    uKick: { value: 0 },
    uEnergy: { value: 0 },
    uHue: { value: 0 },
    uFade: { value: 1 },
    uSpectrum: { value: spectrumTexture },
    uTrace: { value: traceTexture }
  }
  const lines = glowLines(STREAKS * 3, POINTS, GLSL, uniforms, 8)
  let line = 0
  for (let s = 0; s < STREAKS; s++) {
    for (let k = 0; k < 3; k++, line++) for (let i = 0; i < POINTS; i++) lines.set(line, i, s, i / (POINTS - 1), k + 1, 0)
  }
  lines.changed()
  scene.add(lines.mesh)
  camera.position.set(0, 0, 0)
  camera.lookAt(0, 0, -10)

  const shape = new Float32Array(SCOPE_POINTS)
  let travel = 0
  let stretch = 0
  /** The loudness over the last few seconds, for hearing the song drop into a loud section. */
  let recent = 0
  let sinceJump = 10
  return {
    scene,
    camera,
    update({ kick, energy, hue, spectrum: levels, wave }, dt) {
      // The jump: the loudness leaping well above where it's been (not more than every few seconds).
      sinceJump += dt
      if (energy - recent > 0.3 && sinceJump > 4) {
        stretch = 1
        sinceJump = 0
      }
      recent += (energy - recent) * Math.min(1, dt * 0.4)
      stretch *= Math.exp(-dt * 1.6)
      // Faster when it's loud, a surge on every kick, and much faster in the jump.
      travel += dt * (0.05 + energy * 0.12 + kick * 0.18 + stretch * 0.5)
      uniforms.uTravel.value = travel
      uniforms.uStretch.value = stretch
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
      camera.updateProjectionMatrix()
      lines.resize(height * aspect, height)
    },
    dispose() {
      lines.dispose()
      spectrumTexture.dispose()
      traceTexture.dispose()
    }
  }
}
