import * as THREE from 'three'
import { SPECTRUM_BANDS } from '../levels'
import { HUE_SHIFT, type Look } from '../look'
import { glowLines } from '../glowLines'

// Ribbon (Henry 2026-12-13, round 2, after a red seamless-tunnel loop he liked): a tunnel of wavy crimson ribs, each
// a ring bent into ripples, the ripples turning a little from one rib to the next so the tunnel seems to twist as
// you drift through it. It's alive: it breathes in on the bass (the ribs drawing tight round the cover and letting
// go), the ripples run faster and deeper as the song gets louder, and each rib's ripples swell where its part of the
// spectrum is loud.

const RIBS = 34
const SPACING = 0.55
const ROUND = 120
const RADIUS = 1.7
/** Ripples round each rib, and how much they turn from one rib to the next (radians). */
const RIPPLES = 5
const TWIST = 0.32

const GLSL = /*glsl*/ `
uniform float uTravel;
uniform float uTime;
uniform float uBreath;
uniform float uEnergy;
uniform float uKick;
uniform float uHue;
uniform sampler2D uSpectrum;
${HUE_SHIFT}
const float N = ${RIBS.toFixed(1)};
const float S = ${SPACING.toFixed(2)};
float distanceOf(float rib) { return mod(rib - uTravel, N) * S + 0.3; }
// A rib's own part of the spectrum, round it: the bass at the sides, the treble top and bottom.
float levelAt(float angle) {
  float x = sin(angle) * sin(angle) * 0.8 + 0.05;
  return (texture2D(uSpectrum, vec2(x - 0.05, 0.5)).r + texture2D(uSpectrum, vec2(x, 0.5)).r + texture2D(uSpectrum, vec2(x + 0.05, 0.5)).r) / 3.0;
}
vec3 place(vec4 p) {
  float d = distanceOf(p.x);
  float a = p.y * 6.28318;
  // Which rib this is, for its ripples' turn: the rib's own number, not where it is, so it keeps its shape as it comes.
  float turn = p.x * ${TWIST.toFixed(3)} + uTime * 0.25;
  float depth = 0.1 + uEnergy * 0.1 + levelAt(a) * 0.12;
  float r = ${RADIUS.toFixed(2)} * (1.0 - uBreath * 0.12) * (1.0 + depth * sin(a * ${RIPPLES.toFixed(1)} + turn));
  return vec3(cos(a) * r, sin(a) * r * 0.82, -d);
}
vec4 tint(vec4 p) {
  float d = distanceOf(p.x);
  float a = p.y * 6.28318;
  float turn = p.x * ${TWIST.toFixed(3)} + uTime * 0.25;
  // Crimson, going hot pink on the ripples' crests.
  float crest = sin(a * ${RIPPLES.toFixed(1)} + turn) * 0.5 + 0.5;
  vec3 c = hueShift(mix(vec3(0.85, 0.05, 0.16), vec3(1.0, 0.32, 0.5), crest), uHue * 0.2);
  float near = smoothstep(0.3, 2.0, d);
  float far = smoothstep(N * S, N * S * 0.45, d);
  float alpha = near * far * (0.5 + uEnergy * 0.25 + levelAt(a) * 0.35 + uKick * 0.25);
  return vec4(c, alpha);
}
float thick(vec4 p) { return clamp(2.8 / distanceOf(p.x), 0.3, 2.2); }
`

export function makeRibbon(): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(54, 1, 0.05, 60)
  const spectrum = new Uint8Array(SPECTRUM_BANDS)
  const texture = new THREE.DataTexture(spectrum, SPECTRUM_BANDS, 1, THREE.RedFormat, THREE.UnsignedByteType)
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  const uniforms: Record<string, THREE.IUniform> = {
    uTravel: { value: 0 },
    uTime: { value: 0 },
    uBreath: { value: 0 },
    uEnergy: { value: 0 },
    uKick: { value: 0 },
    uHue: { value: 0 },
    uFade: { value: 1 },
    uSpectrum: { value: texture }
  }
  const lines = glowLines(RIBS, ROUND + 1, GLSL, uniforms, 13)
  for (let rib = 0; rib < RIBS; rib++) {
    for (let k = 0; k <= ROUND; k++) lines.set(rib, k, rib, k / ROUND, 0, 0)
    lines.close(rib)
  }
  lines.changed()
  scene.add(lines.mesh)
  camera.position.set(0, 0, 0)
  camera.lookAt(0, 0, -10)

  let travel = 0
  let breath = 0
  let ripple = 0
  return {
    scene,
    camera,
    update({ bass, kick, energy, hue, spectrum: levels }, dt) {
      // Drifting in, faster when it's loud; the ripples running on at their own pace.
      travel += dt * (0.6 + energy * 1.6)
      ripple += dt * (0.5 + energy * 1.5)
      // The breath: drawn in quickly on the bass, let go slowly.
      const to = bass * 0.7 + kick * 0.5
      breath += (to - breath) * Math.min(1, dt * (to > breath ? 10 : 2.5))
      uniforms.uTravel.value = travel
      uniforms.uTime.value = ripple
      uniforms.uBreath.value = breath
      uniforms.uEnergy.value = energy
      uniforms.uKick.value = kick
      uniforms.uHue.value = hue
      spectrum.set(levels)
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
