import * as THREE from 'three'
import { SPECTRUM_BANDS } from '../levels'
import { HUE_SHIFT, type Look } from '../look'
import { glowLines } from '../glowLines'
import { beatClock } from '../groove'

// Arches (Henry 2026-12-13, round 2, after a neon-tunnel loop he liked): a tunnel of neon arches, blue on the left
// shading to magenta on the right, over a glossy floor that mirrors them, the cover far down at its end. It moves in
// time: one arch goes by on every beat (Groove's beat clock), so the tunnel's speed is the song's tempo; the arch
// nearest you flares on each kick, and the arches swell a little where the music is loud (bass at the sides, treble
// over the top).

/** Arches in the tunnel at once, and the distance between them (world units). */
const ARCHES = 30
const SPACING = 0.95
/** Segments round each arch. */
const ROUND = 72
const RADIUS = 1.55
/** The arch's centre, above the floor, and where the floor is. */
const CENTRE = 0.12
const FLOOR = -1.1
/** The arch runs from just above the floor on one side, over the top, to the floor on the other. */
const FROM = Math.asin((FLOOR - CENTRE) / RADIUS)
const TO = Math.PI - FROM

const GLSL = /*glsl*/ `
uniform float uTravel;
uniform float uKick;
uniform float uEnergy;
uniform float uHue;
uniform sampler2D uSpectrum;
uniform vec3 uLeft;
uniform vec3 uRight;
${HUE_SHIFT}
const float N = ${ARCHES.toFixed(1)};
const float S = ${SPACING.toFixed(2)};
float distanceOf(float arch) { return mod(arch - uTravel, N) * S + 0.3; }
float angleOf(float u) { return mix(${FROM.toFixed(5)}, ${TO.toFixed(5)}, u); }
// Bass at the sides, treble over the top.
// Averaged over a stretch of the spectrum, so an arch swells smoothly rather than going lumpy.
float levelAt(float angle) {
  float x = (1.0 - cos(angle) * cos(angle)) * 0.8 + 0.05;
  return (texture2D(uSpectrum, vec2(x - 0.04, 0.5)).r + texture2D(uSpectrum, vec2(x, 0.5)).r + texture2D(uSpectrum, vec2(x + 0.04, 0.5)).r) / 3.0;
}
vec3 place(vec4 p) {
  // A rail along the floor, each side.
  if (p.z > 1.5) return vec3(p.x * ${RADIUS.toFixed(2)} * 0.92, ${FLOOR.toFixed(2)}, -mix(0.3, N * S, p.y));
  float d = distanceOf(p.x);
  float a = angleOf(p.y);
  float r = ${RADIUS.toFixed(2)} * (1.0 + levelAt(a) * 0.05);
  vec3 q = vec3(cos(a) * r, sin(a) * r + ${CENTRE.toFixed(2)}, -d);
  // Its reflection in the floor.
  if (p.z > 0.5) q.y = 2.0 * ${FLOOR.toFixed(2)} - q.y;
  return q;
}
vec4 tint(vec4 p) {
  if (p.z > 1.5) {
    vec3 c = hueShift(mix(uLeft, uRight, p.x * 0.5 + 0.5), uHue * 0.3);
    return vec4(c, 0.3 * smoothstep(1.0, 0.4, p.y));
  }
  float d = distanceOf(p.x);
  float a = angleOf(p.y);
  vec3 c = hueShift(mix(uLeft, uRight, cos(a) * 0.5 + 0.5), uHue * 0.3);
  float near = smoothstep(0.3, 2.2, d);
  float far = smoothstep(N * S, N * S * 0.5, d);
  // The kick lights the arch about to pass you.
  float flare = uKick * exp(-pow(d - 2.6, 2.0) * 0.8);
  float alpha = near * far * (0.45 + uEnergy * 0.3 + levelAt(a) * 0.35 + flare * 1.2);
  if (p.z > 0.5) alpha *= 0.2;
  return vec4(c + vec3(flare * 0.4), alpha);
}
// Thinner further away, as a real tube would be.
float thick(vec4 p) {
  if (p.z > 1.5) return 0.5;
  return clamp(2.6 / distanceOf(p.x), 0.25, 1.8);
}
`

export function makeArches(): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 60)
  const spectrum = new Uint8Array(SPECTRUM_BANDS)
  const texture = new THREE.DataTexture(spectrum, SPECTRUM_BANDS, 1, THREE.RedFormat, THREE.UnsignedByteType)
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  const uniforms: Record<string, THREE.IUniform> = {
    uTravel: { value: 0 },
    uKick: { value: 0 },
    uEnergy: { value: 0 },
    uHue: { value: 0 },
    uFade: { value: 1 },
    uSpectrum: { value: texture },
    uLeft: { value: new THREE.Color(0.18, 0.36, 1.0) },
    uRight: { value: new THREE.Color(1.0, 0.16, 0.72) }
  }
  // Each arch round (and again, mirrored, as its reflection), then the two rails, as lines of ROUND + 1 points.
  const lines = glowLines(ARCHES * 2 + 2, ROUND + 1, GLSL, uniforms, 14)
  let line = 0
  for (const mirror of [0, 1]) {
    for (let arch = 0; arch < ARCHES; arch++, line++) for (let k = 0; k <= ROUND; k++) lines.set(line, k, arch, k / ROUND, mirror, 0)
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k <= ROUND; k++) lines.set(line, k, side, k / ROUND, 2, 0)
    line++
  }
  lines.changed()
  scene.add(lines.mesh)
  camera.position.set(0, 0, 0)
  camera.lookAt(0, CENTRE * 0.6, -10)

  const clock = beatClock()
  let seen = 0
  let travel = 0
  return {
    scene,
    camera,
    update(levels, dt) {
      const kicked = levels.beats !== seen
      seen = levels.beats
      // Stood still in silence (paused, the music's time stands still too).
      const moving = levels.energy > 0.02 || levels.bass > 0.02
      clock.step(moving ? dt : 0, kicked)
      // Towards you: one arch a beat, eased so a tempo change doesn't jolt.
      travel += (clock.beats - travel) * Math.min(1, dt * 12)
      uniforms.uTravel.value = travel
      uniforms.uKick.value = levels.kick
      uniforms.uEnergy.value = levels.energy
      uniforms.uHue.value = levels.hue
      spectrum.set(levels.spectrum)
      texture.needsUpdate = true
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
      texture.dispose()
    }
  }
}
