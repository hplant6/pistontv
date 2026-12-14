import * as THREE from 'three'
import { SIZED_FOR, type Look } from '../look'
import { glowLines } from '../glowLines'

// Storm (Henry 2026-12-13, round 2, after a thunderstorm loop): dark clouds drifting behind the cover, and lightning
// on the kicks. Every bolt is new, grown at random (a jagged channel splitting into branches, more of them the louder
// it is), and flickers as real lightning does, a few quick pulses dying away; the clouds light up from inside round
// where it strikes. Between strikes the bass rumbles a faint glow through them, like thunder rolling on.

/** Bolts that can show at once (one striking, the last still dying away), and the lines in each. */
const SLOTS = 2
const BRANCHES = 5
const POINTS = 65
const DISTANCE = 2.8
/** A strike at most this often (seconds), however fast the kicks. */
const EVERY = 0.4

const GLSL = /*glsl*/ `
uniform vec2 uBolts;
vec3 place(vec4 p) { return vec3(p.x, p.y, 0.0); }
vec4 tint(vec4 p) {
  float bright = p.z < 0.5 ? uBolts.x : uBolts.y;
  // The main channel white-hot, the branches violet-blue and fainter.
  vec3 c = mix(vec3(0.55, 0.6, 1.0), vec3(0.92, 0.95, 1.0), p.w);
  return vec4(c, bright * (0.35 + p.w * 0.65));
}
float thick(vec4 p) { return p.w < 0.01 ? 0.0 : 0.35 + p.w * 0.75; }
`

const CLOUD_VERTEX = /*glsl*/ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

/** The clouds' shader; a slow machine's with fewer layers of noise. */
const CLOUD_FRAGMENT = (layers: number): string => /*glsl*/ `
uniform float uTime;
uniform float uAspect;
uniform float uFlash;
uniform vec2 uFlashAt;
uniform float uRumble;
uniform float uFade;
varying vec2 vUv;
// 2D simplex noise (Ashima Arts / Stefan Gustavson, MIT): smooth, no grid showing through as squares.
vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
float clouds(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < ${layers}; i++) {
    v += a * (snoise(p) * 0.5 + 0.5);
    p = p * 2.03 + vec2(uTime * 0.05, -uTime * 0.02);
    a *= 0.5;
  }
  return v;
}
void main() {
  // The canvas in the same units as the bolts (its height 2 across), so a flash lights round its strike.
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0;
  float c = clouds(p * 0.9 + vec2(uTime * 0.03, 0.0));
  float thick = smoothstep(0.35, 0.85, c);
  float d = length(p - uFlashAt);
  // Lit from inside round the strike, the whole sky a little; the rumble a faint roll of light.
  float light = uFlash * (exp(-d * d * 1.2) * 1.4 + 0.18) + uRumble * 0.12 * (0.5 + 0.5 * sin(p.x * 1.3 + uTime * 0.7));
  // Thinner towards the top and bottom, where the song's name and the controls are.
  float band = smoothstep(1.0, 0.45, abs(p.y));
  vec3 colour = mix(vec3(0.35, 0.45, 0.62), vec3(0.85, 0.9, 1.0), smoothstep(0.6, 1.4, light));
  gl_FragColor = vec4(colour, thick * light * band * uFade);
}
`

interface Bolt {
  /** How long ago it struck (seconds), and how bright it is (0 to 1, flickering as it dies). */
  age: number
  brightness: number
  /** Where it struck, for the clouds' light (in the clouds' units). */
  at: [number, number]
}

/** A jagged line from `a` to `b`: the middle pushed aside, then each half's middle, and so on (`points` - 1 a power of two). */
function jagged(a: [number, number], b: [number, number], points: number, rough: number): [number, number][] {
  const out: [number, number][] = new Array(points)
  out[0] = a
  out[points - 1] = b
  const split = (i: number, j: number, spread: number): void => {
    if (j - i < 2) return
    const m = (i + j) >> 1
    const [ax, ay] = out[i]
    const [bx, by] = out[j]
    const len = Math.hypot(bx - ax, by - ay)
    // Pushed sideways, across the line between them.
    const push = (Math.random() * 2 - 1) * spread * len
    out[m] = [(ax + bx) / 2 + (-(by - ay) / len) * push, (ay + by) / 2 + ((bx - ax) / len) * push]
    split(i, m, spread * 0.95)
    split(m, j, spread * 0.95)
  }
  split(0, points - 1, rough)
  return out
}

export function makeStorm(slow = false): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  const uniforms: Record<string, THREE.IUniform> = { uBolts: { value: new THREE.Vector2(0, 0) }, uFade: { value: 1 } }
  const lines = glowLines(SLOTS * (1 + BRANCHES), POINTS, GLSL, uniforms, 7)
  const cloudUniforms = {
    uTime: { value: 0 },
    uAspect: { value: 16 / 9 },
    uFlash: { value: 0 },
    uFlashAt: { value: new THREE.Vector2(0, 0) },
    uRumble: { value: 0 },
    uFade: { value: 1 }
  }
  const cloudGeometry = new THREE.PlaneGeometry(2, 2)
  const cloudMaterial = new THREE.ShaderMaterial({
    uniforms: cloudUniforms,
    vertexShader: CLOUD_VERTEX,
    fragmentShader: CLOUD_FRAGMENT(slow ? 3 : 5),
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending
  })
  const sky = new THREE.Mesh(cloudGeometry, cloudMaterial)
  sky.frustumCulled = false
  sky.renderOrder = -1
  scene.add(sky, lines.mesh)
  // Every line starts empty (no width).
  for (let l = 0; l < SLOTS * (1 + BRANCHES); l++) for (let k = 0; k < POINTS; k++) lines.set(l, k, 0, 0, 0, 0)
  lines.changed()

  /** The visible area's half height and half width (world units, at the bolts' depth). */
  let halfHeight = 0.75
  let halfWidth = 1.3
  const bolts: (Bolt | null)[] = new Array(SLOTS).fill(null)
  let next = 0
  let since = EVERY
  let seen = 0
  let time = 0

  const strike = (energy: number): void => {
    const slot = next
    next = (next + 1) % SLOTS
    // Out to the sides, mostly, where the cover doesn't hide it; from above the top to somewhere low.
    const side = Math.random() < 0.5 ? -1 : 1
    // (halfWidth is the canvas's, which runs 200 px past the screen each side.)
    const x = side * halfWidth * (0.28 + Math.random() * 0.3)
    const top: [number, number] = [x + (Math.random() - 0.5) * 0.3, halfHeight * 1.1]
    const end: [number, number] = [x + (Math.random() - 0.5) * halfWidth * 0.5, -halfHeight * (0.2 + Math.random() * 0.6)]
    const main = jagged(top, end, POINTS, 0.22)
    const base = slot * (1 + BRANCHES)
    main.forEach(([px, py], k) => lines.set(base, k, px, py, slot, 1))
    // Branches off the main channel, more when it's loud: each from a point partway down, heading off and down.
    const branches = Math.min(BRANCHES, 1 + Math.round(energy * 4 * Math.random() + energy * 1.5))
    for (let b = 0; b < BRANCHES; b++) {
      const line = base + 1 + b
      if (b >= branches) {
        for (let k = 0; k < POINTS; k++) lines.set(line, k, 0, 0, slot, 0)
        continue
      }
      const from = main[8 + Math.floor(Math.random() * (POINTS * 0.6))]
      const away = (Math.random() < 0.5 ? -1 : 1) * (0.15 + Math.random() * 0.4)
      const length = halfHeight * (0.2 + Math.random() * 0.4)
      const to: [number, number] = [from[0] + away, from[1] - length]
      // Half the points make the branch; the rest sit at its tip (no length, nothing drawn).
      const half = (POINTS - 1) / 2 + 1
      const branch = jagged(from, to, half, 0.3)
      for (let k = 0; k < POINTS; k++) {
        const [px, py] = branch[Math.min(k, half - 1)]
        // Thinner towards the tip.
        lines.set(line, k, px, py, slot, 0.45 * (1 - Math.min(k, half - 1) / half) + 0.05)
      }
    }
    lines.changed()
    bolts[slot] = { age: 0, brightness: 1, at: [x / halfHeight, (top[1] * 0.4 + end[1] * 0.6) / halfHeight] }
  }

  return {
    scene,
    camera,
    update({ beats, energy, bass }, dt) {
      time += dt
      since += dt
      const kicked = beats !== seen
      seen = beats
      // Not every kick: more of them as it gets louder.
      if (kicked && since >= EVERY && Math.random() < 0.45 + energy * 0.5) {
        since = 0
        strike(energy)
      }
      let flash = 0
      let flashAt: [number, number] = [0, 0]
      bolts.forEach((bolt, slot) => {
        if (!bolt) return
        bolt.age += dt
        // A few quick pulses, dying away: bright, dim, bright again, then fading over half a second.
        const t = bolt.age
        const pulses = t < 0.05 ? 1 : t < 0.09 ? 0.35 : t < 0.15 ? 0.9 : t < 0.2 ? 0.4 : 0.75
        bolt.brightness = pulses * Math.exp(-t * 4.5)
        if (bolt.brightness < 0.01) {
          bolts[slot] = null
          bolt.brightness = 0
        }
        if (bolt.brightness > flash) {
          flash = bolt.brightness
          flashAt = bolt.at
        }
      })
      ;(uniforms.uBolts.value as THREE.Vector2).set(bolts[0]?.brightness ?? 0, bolts[1]?.brightness ?? 0)
      cloudUniforms.uTime.value = time
      cloudUniforms.uFlash.value = flash
      cloudUniforms.uFlashAt.value.set(flashAt[0], flashAt[1])
      cloudUniforms.uRumble.value += (bass - cloudUniforms.uRumble.value) * Math.min(1, dt * 3)
    },
    setFade(fade) {
      uniforms.uFade.value = fade
      cloudUniforms.uFade.value = fade
    },
    resize(aspect, height) {
      camera.aspect = aspect
      const distance = (DISTANCE * height) / SIZED_FOR
      camera.position.set(0, 0, distance)
      camera.updateProjectionMatrix()
      halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      halfWidth = halfHeight * aspect
      cloudUniforms.uAspect.value = aspect
      lines.resize(height * aspect, height)
    },
    dispose() {
      lines.dispose()
      cloudGeometry.dispose()
      cloudMaterial.dispose()
    }
  }
}
