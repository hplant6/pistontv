import * as THREE from 'three'
import { type DomeFace, clear, halo, LIGHT_OVER, noDots } from './domeFace'

// B.U.D.D.Y. (Henry's name for him): a white home robot of the 1980s with a big blue visor. Behind it, two lamps in reflectors of seven rings,
// and a ribbed light bar for a mouth. He has no lids or lips: his eyes close like an iris, ring by ring, light ripples out
// through the rings while he thinks, and the bar opens from its middle with the words. Parts are named in Blender
// (~/pistontv-models/robothead/blue: blue.py, live.py), in millimetres, Y up, facing +Z. Beacon's is BlueFace.swift: change
// them together.

export const RINGS = 7
export const COLUMNS = 17
const MIDDLE = 8
/** The reflector's radius (mm). */
const RADIUS = 25
/** Seconds a ripple takes to come round again. Slow: a glow, never a flicker. */
const RIPPLE = 1.4

const clamp = (v: number): number => Math.min(1, Math.max(0, v))
const ease = (x: number, to: number, dt: number, speed: number): number => x + (to - x) * (1 - Math.exp(-speed * dt))

export interface BlueMood {
  open: number
  round: number
  wide: number
  widen: number
  thinking: boolean
  speaking: boolean
  /** Seconds since he was last pleased. */
  glad: number
}

const voiceOf = (m: BlueMood): number => Math.max(m.open, m.round * 0.8, m.wide * 0.7)

/** How bright a ring of the eyes wants to be, 0 to about 1.25. `out`: how many rings from the bulb, which is −1. */
export function blueRing(out: number, m: BlueMood, blink: number, t: number): number {
  let k: number
  if (m.thinking) k = 0.07 + 0.88 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (t / RIPPLE - out / 7.5))) ** 3
  else {
    k = m.speaking ? 0.72 + 0.3 * voiceOf(m) : 0.8 + 0.2 * m.widen
    // Wide-eyed, the outer rings come up.
    k *= 1 - (0.05 - 0.04 * m.widen) * Math.max(0, out)
    // Glad: one quick ripple.
    if (m.glad < 0.8) k = Math.max(k * 0.75, 1.25 * Math.exp(-((out - m.glad * 14) ** 2) / 3))
  }
  // An iris: a blink shuts it from the outside in.
  return k * clamp((1 - blink) * 8.5 - out - 0.5 + (blink < 0.02 ? 1 : 0))
}

/** How bright a column of the mouth wants to be, 0 to 1. */
export function blueBar(i: number, m: BlueMood, t: number): number {
  const d = Math.abs(i - MIDDLE)
  if (m.thinking) return 0.05 + 0.55 * Math.exp(-((i - (MIDDLE + 7.2 * Math.sin(t * 2))) ** 2) / 2.4)
  const voice = voiceOf(m)
  // "a" and "e" run out wide, "o" and "u" stay small and bright.
  const reach = 9 * clamp(m.open * 0.8 + m.wide * 0.75 + m.round * 0.32)
  const said = voice > 0.04 ? clamp((reach - d + 1) / 1.6) * (0.6 + 0.4 * voice) : 0
  const glad = m.glad < 0.9 && d < m.glad * 26 ? 1 - clamp((m.glad - 0.5) / 0.4) : 0
  // Quiet, a short bar glows in the middle; while he listens it breathes.
  const rest = m.speaking ? 0.1 : 0.06 + clamp((3.6 + 1.6 * m.widen * (0.5 + 0.5 * Math.sin(t * 2.4)) - d) / 2) * (0.22 + 0.25 * m.widen)
  return Math.max(said, glad, rest)
}

/** How bright the lamp on his head wants to be, 0 to 1. */
export function blueTop(m: BlueMood, t: number): number {
  if (m.thinking) return 0.15 + 0.85 * (0.5 + 0.5 * Math.cos((2 * Math.PI * t) / RIPPLE)) ** 2
  return m.speaking ? 0.25 + 0.4 * voiceOf(m) : 0.2 + 0.4 * m.widen
}

/** A picture from linear colours, one call a pixel (row 0 at the top). */
function picture(w: number, h: number, colour: (x: number, y: number) => [number, number, number]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  const image = c.createImageData(w, h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      colour(x, y).forEach((v, k) => (image.data[(y * w + x) * 4 + k] = 255 * THREE.MathUtils.clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055, 0, 1)))
      image.data[(y * w + x) * 4 + 3] = 255
    }
  c.putImageData(image, 0, 0)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.flipY = false
  t.anisotropy = 4
  return t
}

/** A lit reflector, seen straight on: brightest by the bulb and at each step's inner edge, with a glint across it. */
const reflector = (): THREE.CanvasTexture =>
  picture(384, 384, (px, py) => {
    const x = ((px + 0.5) / 384) * 2 - 1
    const y = 1 - ((py + 0.5) / 384) * 2
    const r = Math.min(1, Math.hypot(x, y))
    const step = Math.max(0, (23.2 - r * RADIUS) / 2.9)
    const glint = Math.abs(Math.cos(Math.atan2(y, x) - 0.7)) ** 10
    const k = (0.22 + 0.9 * Math.exp(-r * r * 3.2)) * (0.45 + 0.55 * (step % 1)) * (0.62 + 0.6 * glint)
    return [0.02 * k + 0.55 * k ** 3, 0.62 * k + 0.3 * k ** 3, 0.95 * k]
  })

/** The bar's little pillows, each brightest in its middle. */
const ribs = (): THREE.CanvasTexture =>
  picture(816, 192, (px, py) => {
    const pillow = (v: number): number => 1 - Math.abs((v % 1) - 0.5) ** 2.6 * 2 ** 2.6
    const v = 0.1 + 0.9 * Math.max(0, pillow(((px + 0.5) / 816) * 34) * pillow((((py + 0.5) / 192) * 25) / (108 / 34) + 0.07)) ** 1.4
    return [0.03 * v + 0.12 * v ** 3, 0.62 * v, 0.92 * v]
  })

export function blueFace(root: THREE.Object3D): DomeFace {
  const part = (name: string): THREE.Object3D => {
    const o = root.getObjectByName(name)
    if (!o) throw new Error(`the robot has no ${name}`)
    return o
  }
  const mesh = (name: string): THREE.Mesh => {
    let found: THREE.Mesh | null = null
    part(name).traverse((o) => ((o as THREE.Mesh).isMesh ? (found ??= o as THREE.Mesh) : null))
    if (!found) throw new Error(`the robot's ${name} has no shape`)
    return found
  }
  const made: { dispose(): void }[] = []
  const own = <T extends { dispose(): void }>(x: T): T => (made.push(x), x)
  const dress = <T extends THREE.Material>(name: string, material: T, order = 0): T => {
    const m = mesh(name)
    ;[m.material].flat().forEach((old) => old.dispose())
    m.material = own(material)
    m.renderOrder = order
    return material
  }
  const glow = own(halo())
  const flare = (parent: THREE.Object3D, w: number, h: number, at: [number, number, number]): THREE.Color => {
    const material = own(new THREE.SpriteMaterial({ map: glow, color: 0x000000, toneMapped: false, ...LIGHT_OVER }))
    const s = new THREE.Sprite(material)
    s.scale.set(w, h, 1)
    s.position.set(...at)
    s.renderOrder = 5
    parent.add(s)
    return material.color
  }

  const head = part('Head')
  const rest = head.position.clone()
  // His lamps light the plastic round them, but leave no dot of a reflection on it.
  root.traverse((o) => {
    for (const m of [(o as THREE.Mesh).material ?? []].flat() as THREE.Material[]) if (/^BR/.test(m.name)) noDots(m)
  })
  // The visor: a blue tint over what's behind it, then what it reflects.
  const visor = mesh('Visor')
  const over = visor.clone()
  visor.parent!.add(over)
  dress('Visor', new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.66, 1), toneMapped: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 2)
  over.material = own(clear(0.03, 0.3, 0.03, 0.5))
  over.renderOrder = 3

  const lit = own(reflector())
  const eyes = (['L', 'R'] as const).map((k) => {
    // Over a lit bulb its glass only shows a grey crescent. (GLTFLoader makes the space an underscore.)
    part(`Bulb_glass_${k}`).visible = false
    // The widest ring first.
    const rings = Array.from({ length: RINGS }, (_, i) => ({ look: dress(`Ring_${k}_${i}`, new THREE.MeshStandardMaterial({ color: 0x5a7fb8, metalness: 1, roughness: 0.14, emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: 0, toneMapped: false, side: THREE.DoubleSide })), lit: 0 }))
    const eye = part(`Eye_${k}`)
    const lamp = new THREE.PointLight(0x35c8ff, 0, 0.06, 2)
    lamp.position.set(0, 0, 16)
    eye.add(lamp)
    return { rings, bulb: dress(`Filament_${k}`, new THREE.MeshBasicMaterial({ toneMapped: false })), bulbLit: 0, flare: flare(eye, 116, 116, [0, 0, 14]), lamp }
  })
  const pillows = own(ribs())
  const bar = Array.from({ length: COLUMNS }, (_, i) => ({ look: dress(`Mouth_bar_${i}`, new THREE.MeshStandardMaterial({ color: 0x1f4a86, roughness: 0.16, emissive: 0xffffff, emissiveMap: pillows, emissiveIntensity: 0, toneMapped: false })), lit: 0 }))
  const barFlare = flare(part('Mouth'), 190, 80, [0, 0, 14])
  const top = dress('Top_lamp', new THREE.MeshStandardMaterial({ color: 0x74b8e6, roughness: 0.12, emissive: 0x20cfff, emissiveIntensity: 0, toneMapped: false }))

  let glad = 9
  let wasHappy = false
  let topLit = 0.2
  let rise = 0
  let nudge = 0
  const pose = { yaw: 0, pitch: 0, roll: 0 }

  return {
    hold(yaw, pitch, roll) {
      Object.assign(pose, { yaw, pitch, roll })
    },
    apply(f, t, dt) {
      glad += dt
      const happy = f.happy > 0.25
      if (happy && !wasHappy) glad = 0
      wasHappy = happy
      const m: BlueMood = { open: f.open, round: f.round, wide: f.wide, widen: f.widen, thinking: f.thinking, speaking: f.speaking, glad }

      for (const e of eyes) {
        let sum = 0
        e.rings.forEach((r, i) => {
          r.lit = ease(r.lit, blueRing(RINGS - 1 - i, m, f.blink, t), dt, f.thinking ? 16 : 34)
          r.look.emissiveIntensity = 1.35 * r.lit
          sum += r.lit / RINGS
        })
        e.bulbLit = ease(e.bulbLit, blueRing(-1, m, f.blink, t), dt, 30)
        e.bulb.color.setRGB(0.05 + 0.95 * e.bulbLit, 0.12 + 1.1 * e.bulbLit, 0.2 + 0.8 * e.bulbLit)
        e.flare.setRGB(0.006 * sum, 0.1 * sum, 0.18 * sum)
        e.lamp.intensity = 0.0016 * sum
      }
      let sum = 0
      bar.forEach((b, i) => {
        const to = clamp(blueBar(i, m, t))
        b.lit = ease(b.lit, to, dt, to > b.lit ? 45 : 20)
        b.look.emissiveIntensity = 1.5 * b.lit
        sum += b.lit / COLUMNS
      })
      barFlare.setRGB(0.004 * sum, 0.12 * sum, 0.2 * sum)
      topLit = ease(topLit, blueTop(m, t), dt, 14)
      top.emissiveIntensity = 0.9 * topLit

      // A ball in its collar: he turns and tips about his middle, and lifts a little when he's all ears.
      const wiggle = f.still ? 0 : glad < 0.7 ? Math.sin(glad * 27) * 0.05 * (1 - glad / 0.7) : 0
      rise = ease(rise, f.still ? 0 : 1.2 * f.widen + 1.2 * f.happy + 0.8 * voiceOf(m), dt, 9)
      // His eyes can't move, so his head does the glancing.
      nudge = ease(nudge, f.still ? 0 : f.look[0] * 26, dt, 10)
      head.position.set(rest.x, rest.y + rise, rest.z)
      head.rotation.set(THREE.MathUtils.clamp(pose.pitch * 1.1 - f.look[1] * 7, -0.2, 0.2), pose.yaw * 1.5 + nudge, THREE.MathUtils.clamp(-pose.roll + wiggle, -0.16, 0.16), 'YXZ')
    },
    dispose() {
      for (const x of made) x.dispose()
    }
  }
}
