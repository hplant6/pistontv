import * as THREE from 'three'
import { HUE_SHIFT, SIZED_FOR, type Look } from '../look'

// Scope (Henry 2026-12-13: more variety): an amber-phosphor oscilloscope bent into a circle round the cover. The
// sound wave itself is the trace, held steady as a real scope holds it (each trace starts where the wave rises
// through the middle); each trace then expands outward and fades, as rings on water, so the music leaves ripples.

/** Points round each trace. */
const POINTS = 512
/** Traces kept: the newest and the ones expanding out behind it. */
const TRAILS = 22
const TRAILS_PER_SECOND = 30
const DISTANCE = 2.8
/** The newest trace is drawn this many times, a hair apart, so it reads as a thicker, hotter line. */
const CORE = [-0.006, -0.003, 0.003, 0.006]

const VERTEX = /*glsl*/ `
uniform sampler2D uTraces;
uniform float uRadius;
uniform float uSpread;
uniform float uSpin;
varying float vAge;
varying float vSwing;
varying float vCore;
void main() {
  float i = position.x;
  float k = position.y;
  float off = position.z;
  float level = texture2D(uTraces, vec2(i + ${(0.5 / POINTS).toFixed(6)}, (k + 0.5) / ${TRAILS.toFixed(1)})).r;
  float swing = (level - 0.5) * 2.0;
  float age = k / ${TRAILS.toFixed(1)};
  float r = uRadius * (1.0 + age * uSpread) + swing * 0.3 * (1.0 - age * 0.6) + off;
  float a = i * 6.2831853 + uSpin + age * 0.5;
  vAge = age;
  vSwing = abs(swing);
  vCore = off == 0.0 ? 0.0 : 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(a) * r, sin(a) * r, -age * 0.5, 1.0);
}
`

const FRAGMENT = /*glsl*/ `
uniform float uFade;
uniform float uEnergy;
uniform float uHue;
varying float vAge;
varying float vSwing;
varying float vCore;
${HUE_SHIFT}
void main() {
  vec3 amber = vec3(1.0, 0.58, 0.1);
  vec3 hot = vec3(1.0, 0.93, 0.75);
  vec3 c = mix(amber, hot, (1.0 - vAge) * (1.0 - vAge) * (0.35 + smoothstep(0.1, 0.6, vSwing) * 0.65));
  // As it ages it cools through orange to a deep red, as phosphor does.
  c = mix(c, vec3(0.85, 0.16, 0.08), smoothstep(0.2, 0.9, vAge));
  c = hueShift(c, uHue * 0.2);
  float a = pow(1.0 - vAge, 1.6) * (vCore > 0.5 ? 0.45 : 1.0) * (0.55 + uEnergy * 0.45) * uFade;
  gl_FragColor = vec4(c, a);
}
`

/**
 * A trace from the wave, as a scope draws it: from where the wave next rises through the middle (so it holds
 * still rather than crawling), POINTS long, its two ends eased together so the circle closes without a step.
 */
export function traceFrom(wave: Uint8Array, out: Float32Array): void {
  let start = 0
  for (let j = 1; j < wave.length - POINTS; j++) {
    if (wave[j - 1] < 128 && wave[j] >= 128) {
      start = j
      break
    }
  }
  const seam = 48
  for (let i = 0; i < POINTS; i++) out[i] = wave[start + i] ?? 128
  for (let i = 0; i < seam; i++) {
    const w = (i + 1) / (seam + 1)
    const j = POINTS - seam + i
    out[j] = out[j] * (1 - w) + out[0] * w
  }
}

export function makeScope(): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  const traces = new Uint8Array(POINTS * TRAILS).fill(128)
  const texture = new THREE.DataTexture(traces, POINTS, TRAILS, THREE.RedFormat, THREE.UnsignedByteType)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.wrapS = THREE.RepeatWrapping
  texture.needsUpdate = true
  const uniforms = {
    uTraces: { value: texture },
    uRadius: { value: 1 },
    uSpread: { value: 0.8 },
    uSpin: { value: 0 },
    uFade: { value: 1 },
    uEnergy: { value: 0 },
    uHue: { value: 0 }
  }
  // Each trace a closed loop of segments; the newest also drawn a hair either side.
  const points: number[] = []
  const loop = (k: number, off: number): void => {
    for (let i = 0; i < POINTS; i++) points.push(i / POINTS, k, off, ((i + 1) % POINTS) / POINTS, k, off)
  }
  for (let k = 0; k < TRAILS; k++) loop(k, 0)
  for (const off of CORE) loop(0, off)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const lines = new THREE.LineSegments(geometry, material)
  lines.frustumCulled = false
  scene.add(lines)

  const trace = new Float32Array(POINTS)
  let owed = 0
  let spin = 0
  return {
    scene,
    camera,
    update({ wave, bass, kick, energy, hue }, dt) {
      uniforms.uRadius.value = 0.86 + bass * 0.04 + kick * 0.03
      uniforms.uSpread.value = 0.38 + energy * 0.3
      uniforms.uEnergy.value = energy
      uniforms.uHue.value = hue
      spin += dt * (0.05 + energy * 0.12)
      uniforms.uSpin.value = spin
      owed += dt * TRAILS_PER_SECOND
      const rows = Math.min(Math.floor(owed), TRAILS)
      if (rows < 1) return
      owed -= rows
      // The traces move out a ring; the newest goes in the middle (one trace for every ring owed).
      traces.copyWithin(POINTS * rows, 0, POINTS * (TRAILS - rows))
      traceFrom(wave.length >= POINTS ? wave : new Uint8Array(POINTS).fill(128), trace)
      for (let r = 0; r < rows; r++) for (let i = 0; i < POINTS; i++) traces[r * POINTS + i] = trace[i]
      texture.needsUpdate = true
    },
    setFade(fade) {
      uniforms.uFade.value = fade
    },
    resize(aspect, height) {
      camera.aspect = aspect
      camera.position.set(0, 0, (DISTANCE * height) / SIZED_FOR)
      camera.updateProjectionMatrix()
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      texture.dispose()
    }
  }
}

/** For tests. */
export const SCOPE_POINTS = POINTS
