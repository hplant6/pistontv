import * as THREE from 'three'
import { SPECTRUM_BANDS } from '../levels'
import { HUE_SHIFT, SIZED_FOR, type Look } from '../look'

// Horizon (Henry 2026-12-13: more variety): a synthwave landscape. The sound comes in at the horizon and rolls
// towards you as mountains either side of a flat road (the bass the tallest peaks, out at the sides; the treble
// low by the road), drawn as a neon grid; behind it a sun sliced by bands, swelling on the kick. The newest sound
// is far away, so the sun and the horizon's glow answer the beat at once.

/** Moments of the sound across the ground, the horizon's the newest. */
const ROWS = 56
/** Points across each line. */
const COLS = 161
/** A column line every this many points. */
const COLUMN_EVERY = 4
const WIDTH = 9
const DEPTH = 7
const ROWS_PER_SECOND = 14
/** The road's half width, flat. */
const ROAD = 0.55
const DISTANCE = 2.2

const VERTEX = /*glsl*/ `
uniform sampler2D uHistory;
uniform float uScroll;
varying float vHeight;
varying float vRow;
void main() {
  float u = position.x;
  float row = position.y;
  float x = (u - 0.5) * ${WIDTH.toFixed(1)};
  float t = clamp((abs(x) - ${ROAD.toFixed(2)}) / (${(WIDTH / 2 - ROAD).toFixed(2)}), 0.0, 1.0);
  // The bass out at the sides (the tallest peaks), the treble low by the road.
  float level = texture2D(uHistory, vec2((1.0 - t) * 0.9 + 0.04, (row + 0.5) / ${ROWS.toFixed(1)})).r;
  // A standing ridge as well, so there are hills even in a quiet bit.
  float ridge = pow(t, 2.0) * 0.18 * (0.6 + 0.4 * sin(x * 2.3 + row * 0.55));
  float h = level * pow(t, 1.15) * 1.35 + ridge;
  float z = -(row - uScroll) * ${(DEPTH / ROWS).toFixed(4)};
  vHeight = h;
  vRow = (row - uScroll) / ${ROWS.toFixed(1)};
  gl_Position = projectionMatrix * modelViewMatrix * vec4(x, h, z, 1.0);
}
`

const FRAGMENT = /*glsl*/ `
uniform float uFade;
uniform float uHue;
uniform float uEnergy;
uniform float uKick;
varying float vHeight;
varying float vRow;
${HUE_SHIFT}
void main() {
  float far = smoothstep(1.0, 0.7, vRow);
  float near = smoothstep(0.0, 0.1, vRow);
  float k = clamp(vHeight / 1.1, 0.0, 1.0);
  vec3 ground = vec3(0.55, 0.12, 0.95);
  vec3 c = mix(ground, mix(vec3(1.0, 0.16, 0.62), vec3(0.3, 0.95, 1.0), k), smoothstep(0.03, 0.3, vHeight));
  c = hueShift(c, uHue * 0.35);
  c += vec3(1.0, 0.92, 0.8) * pow(k, 3.0) * 0.7;
  // The horizon brightens on the kick.
  c += vec3(1.0, 0.4, 0.7) * uKick * smoothstep(0.55, 0.95, vRow) * 0.6;
  float a = far * near * (0.3 + k * 0.7 + uEnergy * 0.2) * uFade;
  gl_FragColor = vec4(c, a);
}
`

const SUN_VERTEX = /*glsl*/ `
varying vec2 vUv;
varying float vWorldY;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldY = world.y;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const SUN_FRAGMENT = /*glsl*/ `
uniform float uTime;
uniform float uBass;
uniform float uKick;
uniform float uFade;
uniform float uHue;
varying vec2 vUv;
varying float vWorldY;
${HUE_SHIFT}
void main() {
  vec2 p = vUv - 0.5;
  float r = length(p);
  float radius = 0.37 * (1.0 + uKick * 0.03);
  float disc = smoothstep(radius, radius - 0.004, r);
  // Half set: bands cut out of it above the horizon, thicker toward the ground, sliding down into it.
  float y = (p.y + radius) / (2.0 * radius);
  float cut = y < 0.78 ? step(fract(y * 14.0 + uTime * 0.3), mix(0.6, 0.0, clamp((y - 0.5) / 0.28, 0.0, 1.0))) : 0.0;
  vec3 top = vec3(1.0, 0.86, 0.35);
  vec3 bottom = vec3(1.0, 0.22, 0.55);
  vec3 c = hueShift(mix(bottom, top, smoothstep(0.5, 1.0, y)), uHue * 0.25);
  // The glow fades to nothing well inside the square it's drawn on (its edges showed as straight lines), and
  // sinks softly into the horizon rather than stopping at it; the disc itself is cut off sharp at the ground.
  float glow = exp(-max(r - radius, 0.0) * 14.0) * (0.25 + uBass * 0.3 + uKick * 0.35);
  glow *= smoothstep(0.5, 0.4, r) * smoothstep(-0.35, 0.15, vWorldY);
  disc *= step(0.0, vWorldY);
  float a = (disc * (1.0 - cut) * (0.75 + uBass * 0.25) + glow * (1.0 - disc)) * uFade;
  gl_FragColor = vec4(c, a);
}
`

export function makeHorizon(): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50)
  const history = new Uint8Array(SPECTRUM_BANDS * ROWS)
  const texture = new THREE.DataTexture(history, SPECTRUM_BANDS, ROWS, THREE.RedFormat, THREE.UnsignedByteType)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  const uniforms = {
    uHistory: { value: texture },
    uScroll: { value: 0 },
    uTime: { value: 0 },
    uBass: { value: 0 },
    uKick: { value: 0 },
    uEnergy: { value: 0 },
    uHue: { value: 0 },
    uFade: { value: 1 }
  }

  // The grid as line segments: each moment a line across, and a line along every few points. A point's place is
  // (across 0–1, row): the shader lifts it.
  const points: number[] = []
  const segment = (u1: number, r1: number, u2: number, r2: number): void => {
    points.push(u1, r1, 0, u2, r2, 0)
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS - 1; c++) segment(c / (COLS - 1), r, (c + 1) / (COLS - 1), r)
  for (let c = 0; c < COLS; c += COLUMN_EVERY) for (let r = 0; r < ROWS - 1; r++) segment(c / (COLS - 1), r, c / (COLS - 1), r + 1)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const grid = new THREE.LineSegments(geometry, material)
  grid.frustumCulled = false

  // Big and half set behind the cover, so it frames it: its top above the cover, its sides either side.
  const sunGeometry = new THREE.PlaneGeometry(8.4, 8.4)
  const sunMaterial = new THREE.ShaderMaterial({ uniforms, vertexShader: SUN_VERTEX, fragmentShader: SUN_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const sun = new THREE.Mesh(sunGeometry, sunMaterial)
  sun.position.set(0, 0, -DEPTH - 0.3)
  scene.add(sun, grid)

  let owed = 0
  return {
    scene,
    camera,
    update({ time, bass, kick, energy, hue, spectrum }, dt) {
      uniforms.uTime.value = time
      uniforms.uBass.value = bass
      uniforms.uKick.value = kick
      uniforms.uEnergy.value = energy
      uniforms.uHue.value = hue
      owed += dt * ROWS_PER_SECOND
      const rows = Math.min(Math.floor(owed), ROWS)
      if (rows > 0) {
        owed -= rows
        // Every moment comes one row nearer; the newest goes in at the horizon.
        history.copyWithin(0, SPECTRUM_BANDS * rows)
        for (let r = ROWS - rows; r < ROWS; r++) history.set(spectrum, r * SPECTRUM_BANDS)
        texture.needsUpdate = true
      }
      uniforms.uScroll.value = owed
    },
    setFade(fade) {
      uniforms.uFade.value = fade
    },
    resize(aspect, height) {
      camera.aspect = aspect
      const s = height / SIZED_FOR
      camera.position.set(0, 0.62 * s, DISTANCE * s)
      camera.lookAt(0, 0.42, -DEPTH)
      camera.updateProjectionMatrix()
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      sunGeometry.dispose()
      sunMaterial.dispose()
      texture.dispose()
    }
  }
}
