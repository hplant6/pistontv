import * as THREE from 'three'
import { terminalEyes } from './terminalEyes'

// Piston, the PTV-1226: two studio cameras for a head, on a turntable (~/pistontv-models/robothead/tron2: robot.py, live.py).
// Every moving part is an object of its own, named in Blender: camera lenses whose irises open and close, steel shutters
// for lids, brows on posts, rabbit ears, focus knobs, and a fluorescent voice meter for a mouth, whose bars are drawn here.
// head.ts works out the feelings; this turns them into where each part goes. Parts are in millimetres, Y up, facing +Z.

export interface Feeling {
  blink: number
  squint: number
  happy: number
  widen: number
  open: number
  round: number
  wide: number
  /** Where it looks, in metres across and up. */
  look: [number, number]
  thinking: boolean
  speaking: boolean
  still: boolean
}

export interface MachineFace {
  apply(f: Feeling, t: number, dt: number): void
  dispose(): void
}

export const COLUMNS = 15
export const ROWS = 11
const MIDDLE_COLUMN = 7
const MIDDLE_ROW = 5
/** One bar of the meter: its size, and from one to the next (mm). */
const CELL = { w: 5, h: 1.62, across: 6.25, up: 2.72 }
const rad = THREE.MathUtils.degToRad
const clamp = THREE.MathUtils.clamp

const ease = (x: number, to: number, dt: number, speed: number): number => x + (to - x) * (1 - Math.exp(-speed * dt))

/** Where the bright dot is as it runs from end to end of the meter, thinking. */
export const sweep = (t: number): number => MIDDLE_COLUMN + 7 * Math.sin(t * 2.4)

/** How bright one bar of the meter wants to be, 0 to 1; `height`: how far its column reaches from the middle row, 0 to 1. */
export function barLight(column: number, row: number, height: number, mood: 'grin' | 'thinking' | 'talking', t = 0): number {
  const away = Math.abs(row - MIDDLE_ROW)
  if (mood === 'grin') return Math.abs(row - Math.round(2 + 6 * ((column - MIDDLE_COLUMN) / MIDDLE_COLUMN) ** 2)) <= 1 ? 1 : 0
  if (mood === 'thinking') return Math.abs(column - sweep(t)) < 0.8 && away <= 1 ? 1 : 0
  return away <= height * 5.6 ? 1 : 0
}

/** How far open the irises are, 1 as they rest: wide when it's glad or keen, nearly shut while it thinks. */
export function aperture(f: Pick<Feeling, 'happy' | 'widen' | 'thinking' | 'speaking'>, voice: number): number {
  if (f.thinking) return 0.42
  return Math.min(1.75, 1 + 0.75 * f.happy + 0.38 * f.widen + (f.speaking ? 0.3 * voice : 0))
}

/** How far shut its shutters may be with the screens on: any further and they come through the glass (they reach 65 mm out, it's at 60). */
const CLEAR = 0.4

/** How far shut the shutters go next, 0 to 1: with the blink, but open and staying open while the eyes are screens. */
export const shutters = (shut: number, blink: number, screens: boolean, dt: number): number => shut + clamp((screens ? 0 : blink) - shut, -30 * dt, 30 * dt)

export function machineFace(root: THREE.Object3D): MachineFace {
  const part = (name: string): THREE.Object3D => {
    const o = root.getObjectByName(name)
    if (!o) throw new Error(`the robot has no ${name}`)
    return o
  }
  const made: { dispose(): void }[] = []
  const own = <T extends { dispose(): void }>(x: T): T => (made.push(x), x)
  const dress = (name: string, change: (m: THREE.Mesh) => void): void => part(name).traverse((o) => void ((o as THREE.Mesh).isMesh && change(o as THREE.Mesh)))

  const lensGlass = own(glass(0.02, 0.5, new THREE.Color(0.012, 0.075, 0.032)))
  const sides = (['L', 'R'] as const).map((k, i) => {
    dress(`Glass_${k}`, (m) => {
      ;(m.material as THREE.Material).dispose()
      m.material = lensGlass
      m.renderOrder = 2
    })
    const blades = { uOpen: { value: 1 }, uTwist: { value: 0 } }
    dress(`Blades_${k}`, (m) => {
      inMillimetres(m)
      m.material = own((m.material as THREE.Material).clone())
      iris(m.material as THREE.Material, blades)
    })
    const brow = part(`Brow_${k}`)
    const eye = part(`Iris_${k}`)
    const pupil = part(`Pupil_${k}`)
    // −1 the viewer's left, 1 the right.
    return { s: i ? 1 : -1, blades, eye, eyeRest: eye.position.clone(), pupil, pupilRest: pupil.scale.clone(), lidUp: part(`LidUp_${k}`), lidLow: part(`LidLow_${k}`), brow, browRest: brow.position.clone(), ear: part(`Antenna_${k}`), knob: part(`Knob_${k}`), raise: 1, tilt: 2, lid: 68, lean: 24 }
  })
  // Where the meter's bars go, in the head.
  const face = new THREE.Object3D()
  face.position.set(0, 20, 56.38)
  part('Head').add(face)
  const meter = display(face, own)
  // Thinking, its eyes are screens: the one on the viewer's left has its thoughts.
  const screens = terminalEyes([part('Pod_L'), part('Pod_R')], own)
  const heights = new Array<number>(COLUMNS).fill(0)
  const lit = new Float32Array(COLUMNS * ROWS)
  let open = 1
  let low = 70
  let shut = 0
  /** How far on the screens are, 0 to 1. */
  let on = 0

  return {
    apply(f, t, dt) {
      shut = shutters(shut, f.blink, f.thinking || on > 0, dt)
      // The screens wait for a blink that had begun.
      on = screens.update(f.thinking && (on > 0 || shut < CLEAR), f.still, t, dt)
      const voice = Math.max(f.open, f.round * 0.8, f.wide * 0.7)
      const b = shut
      // Thinking, it hunts for focus: the iris breathes and the knobs turn with it, a little at a time.
      const hunt = f.thinking && !f.still ? Math.sin(t * 1.7) + 0.5 * Math.sin(t * 4.1) : 0
      open = ease(open, aperture(f, voice) + 0.07 * hunt, dt, f.happy > 0.3 ? 11 : 6)
      low = ease(low, 70 - 22 * f.happy - 6 * f.squint, dt, 14)
      const twist = (open - 1) * 0.9
      for (const [i, p] of sides.entries()) {
        const { s } = p
        // Thinking: the brow on the side it's looking to goes up, the other comes down.
        const toward = f.thinking && !f.still && f.look[0] * s > 0.001 ? 1 : 0
        const away = f.thinking && !f.still && f.look[0] * s < -0.001 ? 1 : 0
        p.raise = ease(p.raise, 1 + 8 * f.widen + 7 * f.happy + 9 * toward - 3 * away + (f.still ? 0 : 3 * voice), dt, 13)
        p.tilt = ease(p.tilt, 2 + 6 * f.widen + 6 * f.happy + 5 * toward - 9 * away, dt, 13)
        p.lid = ease(p.lid, Math.min(82, 68 + 14 * f.widen + 8 * f.happy - 10 * f.squint - 12 * away), dt, 15)
        p.lean = ease(p.lean, 24 + 10 * f.happy - 12 * f.widen + 14 * toward - 8 * away, dt, 9)
        const wag = f.speaking && !f.still ? 3 * voice * Math.sin(t * 9 + i) : 0
        p.eye.position.set(p.eyeRest.x + f.look[0] * 1000, p.eyeRest.y + f.look[1] * 1000, p.eyeRest.z)
        p.blades.uOpen.value = open
        p.blades.uTwist.value = twist
        p.pupil.scale.set(p.pupilRest.x * open, p.pupilRest.y * open, p.pupilRest.z)
        p.pupil.rotation.z = twist
        p.lidUp.rotation.x = -rad(p.lid + (-1 - p.lid) * b)
        p.lidLow.rotation.x = rad(low + (1 - low) * b)
        p.brow.position.set(p.browRest.x, p.browRest.y + p.raise - 2 * b, p.browRest.z)
        p.brow.rotation.z = -rad(s * p.tilt)
        p.ear.rotation.z = -rad(s * (p.lean + wag))
        p.knob.rotation.x = (1 - open) * 2.6
      }
      const grin = f.happy > 0.4 && voice < 0.12
      const mood = grin ? 'grin' : f.thinking ? 'thinking' : 'talking'
      for (let c = 0; c < COLUMNS; c++) {
        const d = Math.abs(c - MIDDLE_COLUMN) / MIDDLE_COLUMN
        // "a" opens the middle most, "o" and "u" only the middle, "e" and "i" its whole width; no two bars quite alike, as on a real meter.
        const height = f.open * (1.05 - 0.45 * d) + f.round * (0.6 - 0.95 * d) + f.wide * (0.16 + 0.36 * d) + voice * 0.17 * Math.sin(t * 23 + c * 2.1)
        heights[c] = ease(heights[c], Math.max(0, height), dt, 34)
        for (let r = 0; r < ROWS; r++) {
          const i = c * ROWS + r
          const to = barLight(c, r, heights[c], mood, t)
          // A phosphor lights at once and fades: the thinking dot leaves a tail.
          lit[i] = ease(lit[i], to, dt, to > lit[i] ? 60 : f.thinking ? 6 : 20)
        }
      }
      meter(lit)
    },
    dispose() {
      for (const x of made) x.dispose()
    }
  }
}

/** The packed model keeps each part's points in units of its own, put right by the part's scale: here into the points themselves. */
function inMillimetres(m: THREE.Mesh): void {
  const { position } = m.geometry.attributes
  const points = new Float32Array(position.count * 3)
  const v = new THREE.Vector3()
  m.updateMatrix()
  for (let i = 0; i < position.count; i++) v.fromBufferAttribute(position, i).applyMatrix4(m.matrix).toArray(points, i * 3)
  m.geometry = m.geometry.clone().setAttribute('position', new THREE.BufferAttribute(points, 3))
  m.position.set(0, 0, 0)
  m.quaternion.identity()
  m.scale.set(1, 1, 1)
  m.geometry.computeBoundingSphere()
}

/** The blades of an iris, drawn in or out and round: `uOpen` times the hole at rest, turned `uTwist` at their tips. (mm: tips at 7, rims at 22.8.) */
function iris(m: THREE.Material, uniforms: { uOpen: { value: number }; uTwist: { value: number } }): void {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = `uniform float uOpen;\nuniform float uTwist;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float far = length(transformed.xy);
      float inward = clamp((22.8 - far) / 15.8, 0.0, 1.0);
      float turn = uTwist * inward;
      float to = mix(22.8, 7.0 * uOpen, inward) / max(far, 0.001);
      transformed.xy = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * transformed.xy * to;`
    )
  }
  m.customProgramCacheKey = () => 'iris'
}

/** Coated glass: what it reflects over what's behind it, `tint` deepening towards its edge. */
function glass(middle: number, edge: number, tint: THREE.Color): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.03, metalness: 0, envMapIntensity: 1.5, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      float edgeOn = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.2);
      gl_FragColor.rgb += vec3(${tint.toArray().map((x) => x.toFixed(4)).join(', ')}) * (0.05 + edgeOn);
      gl_FragColor.a = mix(${middle.toFixed(3)}, ${edge.toFixed(3)}, edgeOn);`
    )
  }
  m.customProgramCacheKey = () => `glass ${middle} ${edge} ${tint.getHex()}`
  return m
}

/** The voice meter's lit bars, their soft light and the glass over them, in front of `at`. Returns what shows a new set of brightnesses. */
function display(at: THREE.Object3D, own: <T extends { dispose(): void }>(x: T) => T): (lit: Float32Array) => void {
  const over = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false, toneMapped: false } as const
  const { w, h, across, up } = CELL
  const c = 0.25
  const shape = new THREE.Shape([[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]].map(([x, y]) => new THREE.Vector2(x, y)))
  const bars = new THREE.InstancedMesh(own(new THREE.ShapeGeometry(shape)), own(new THREE.MeshBasicMaterial({ ...over })), COLUMNS * ROWS)
  own(bars)
  const place = new THREE.Matrix4()
  // Fluorescent blue-green, and red at both ends of each column: the loudest.
  const colours = Array.from({ length: ROWS }, (_, r) => (Math.abs(r - MIDDLE_ROW) === 5 ? new THREE.Color(1, 0.1, 0.02) : new THREE.Color(0.1, 0.92, 0.62)))
  const shown = new THREE.Color()
  for (let i = 0; i < COLUMNS; i++) for (let r = 0; r < ROWS; r++) bars.setMatrixAt(i * ROWS + r, place.makeTranslation((i - MIDDLE_COLUMN) * across, (r - MIDDLE_ROW) * up, 0.25))
  bars.renderOrder = 1
  bars.frustumCulled = false
  at.add(bars)
  // Its glow: the same bars a pixel each, two rows of nothing round them, spread smooth and laid over.
  const W = COLUMNS + 4
  const H = ROWS + 4
  const pixels = new Uint8Array(W * H * 4)
  const picture = own(new THREE.DataTexture(pixels, W, H))
  picture.minFilter = picture.magFilter = THREE.LinearFilter
  const glow = new THREE.Mesh(own(new THREE.PlaneGeometry(W * across, H * up)), own(new THREE.MeshBasicMaterial({ map: picture, color: new THREE.Color(0.3, 0.3, 0.3), ...over })))
  glow.position.z = 0.8
  glow.renderOrder = 1
  at.add(glow)
  // The tube's glass, bowed a little.
  const pane = own(new THREE.PlaneGeometry(99, 33, 24, 12))
  const p = pane.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, 1.1 + 1.5 * Math.max(0, Math.cos((Math.PI * p.getY(i)) / 33)) ** 0.8)
  pane.computeVertexNormals()
  const front = new THREE.Mesh(pane, own(glass(0.02, 0.3, new THREE.Color(0, 0, 0))))
  front.renderOrder = 2
  at.add(front)

  const soft = (lit: Float32Array, x: number, y: number): number => (x < 0 || y < 0 || x >= COLUMNS || y >= ROWS ? 0 : lit[x * ROWS + y])
  return (lit) => {
    for (let i = 0; i < lit.length; i++) bars.setColorAt(i, shown.copy(colours[i % ROWS]).multiplyScalar(lit[i]))
    if (bars.instanceColor) bars.instanceColor.needsUpdate = true
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let sum = 0
        for (let j = -2; j <= 2; j++) for (let i = -1; i <= 1; i++) sum += soft(lit, x - 2 + i, y - 2 + j) / ((1 + i * i) * (1 + j * j * 0.6))
        const k = clamp(sum / 5, 0, 1) * 255
        pixels.set([k * 0.1, k * 0.85, k * 0.68, 255], (y * W + x) * 4)
      }
    }
    picture.needsUpdate = true
  }
}
