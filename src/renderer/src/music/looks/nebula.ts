import * as THREE from 'three'
import { SPECTRUM_BANDS } from '../levels'
import { FALLBACK } from '../palette'
import { SIZED_FOR, type Look } from '../look'

// Nebula (Henry 2026-12-13: more variety): a spiral galaxy of soft points round the cover, in the album's own
// colours (its three liveliest, core to rim). It turns slowly, the inside faster than the rim as a galaxy does;
// the bass pushes it out, and each ring of stars sparkles with its own part of the spectrum (bass in the core,
// treble at the rim).

const STARS = 30000
const SLOW_STARS = 9000
const ARMS = 3
const RIM = 1.8
const DISTANCE = 3.4
/** A star's size, in world units at the reference height. */
const STAR_SIZE = 0.0042

const VERTEX = /*glsl*/ `
attribute float aRadius;
attribute float aAngle;
attribute float aHeight;
attribute float aSeed;
uniform sampler2D uSpectrum;
uniform float uTime;
uniform float uBass;
uniform float uKick;
uniform float uPixel;
uniform vec3 uCore;
uniform vec3 uMiddle;
uniform vec3 uRim;
varying vec3 vColour;
varying float vAlpha;
void main() {
  float band = clamp(aRadius / ${RIM.toFixed(2)}, 0.0, 1.0) * 0.9 + 0.03;
  float level = texture2D(uSpectrum, vec2(band, 0.5)).r;
  float angle = aAngle + uTime * (0.16 / (0.25 + aRadius));
  float r = aRadius * (1.0 + uBass * 0.1 + level * 0.16 * aSeed) + uKick * 0.06 * aSeed;
  vec3 p = vec3(cos(angle) * r, aHeight * (1.0 + level * 0.9), sin(angle) * r);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (0.7 + aSeed * 1.5 + level * 2.6 + uKick * 1.0) * uPixel / -mv.z;
  vec3 c = mix(mix(uCore, uMiddle, smoothstep(0.0, 0.8, aRadius)), uRim, smoothstep(0.8, 1.7, aRadius));
  // The loudest stars flash toward white.
  vColour = c + vec3(1.0) * level * level * 0.55 * aSeed;
  vAlpha = (0.17 + level * 0.7) * smoothstep(${(RIM + 0.25).toFixed(2)}, ${(RIM - 0.5).toFixed(2)}, aRadius);
  gl_Position = projectionMatrix * mv;
}
`

const FRAGMENT = /*glsl*/ `
uniform float uFade;
varying vec3 vColour;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColour, a * a * vAlpha * uFade);
}
`

/** A normally distributed random number (Box–Muller), mean 0, spread 1. */
function gaussian(): number {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())
}

/** A colour, lifted so a dark cover's colours still glow. */
function lively(hex: string): THREE.Color {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  return c.setHSL(hsl.h, Math.min(1, hsl.s * 1.15 + 0.1), Math.min(0.68, Math.max(0.45, hsl.l)))
}

export function makeNebula(slow = false): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  const spectrum = new Uint8Array(SPECTRUM_BANDS)
  const texture = new THREE.DataTexture(spectrum, SPECTRUM_BANDS, 1, THREE.RedFormat, THREE.UnsignedByteType)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  const uniforms = {
    uSpectrum: { value: texture },
    uTime: { value: 0 },
    uBass: { value: 0 },
    uKick: { value: 0 },
    uPixel: { value: 600 },
    uFade: { value: 1 },
    uCore: { value: lively(FALLBACK[0]) },
    uMiddle: { value: lively(FALLBACK[1]) },
    uRim: { value: lively(FALLBACK[2]) }
  }

  const count = slow ? SLOW_STARS : STARS
  const radius = new Float32Array(count)
  const angle = new Float32Array(count)
  const height = new Float32Array(count)
  const seed = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    // Most stars toward the middle; each on one of the arms, wound round, scattered more toward the rim.
    const r = Math.pow(Math.random(), 1.5) * RIM + 0.12
    const arm = (Math.floor(Math.random() * ARMS) / ARMS) * Math.PI * 2
    radius[i] = r
    angle[i] = arm + r * 2.4 + gaussian() * 0.3 * (0.35 + r * 0.6)
    height[i] = gaussian() * 0.06 * (1.2 - r / RIM)
    seed[i] = Math.random()
  }
  const geometry = new THREE.BufferGeometry()
  // Positions are worked out in the shader; this only gives the count (and a bounding sphere that's never used).
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('aRadius', new THREE.Float32BufferAttribute(radius, 1))
  geometry.setAttribute('aAngle', new THREE.Float32BufferAttribute(angle, 1))
  geometry.setAttribute('aHeight', new THREE.Float32BufferAttribute(height, 1))
  geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1))
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const stars = new THREE.Points(geometry, material)
  stars.frustumCulled = false
  // Seen from above at a slant, as a galaxy in a photograph.
  stars.rotation.x = 1.05
  stars.rotation.z = 0.25
  scene.add(stars)

  return {
    scene,
    camera,
    update(levels) {
      uniforms.uTime.value = levels.time
      uniforms.uBass.value = levels.bass
      uniforms.uKick.value = levels.kick
      spectrum.set(levels.spectrum)
      texture.needsUpdate = true
    },
    setFade(fade) {
      uniforms.uFade.value = fade
    },
    setPalette([core, middle, rim]) {
      uniforms.uCore.value = lively(core)
      uniforms.uMiddle.value = lively(middle)
      uniforms.uRim.value = lively(rim)
    },
    resize(aspect, height) {
      camera.aspect = aspect
      camera.position.set(0, 0, (DISTANCE * height) / SIZED_FOR)
      camera.updateProjectionMatrix()
      // World size to pixels at a distance of 1: the canvas's height in device pixels over the view's height there.
      const fovHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      uniforms.uPixel.value = ((height * window.devicePixelRatio) / fovHeight) * STAR_SIZE * (height / SIZED_FOR)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      texture.dispose()
    }
  }
}
