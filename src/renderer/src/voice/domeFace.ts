import * as THREE from 'three'
import type { Feeling, MachineFace } from './machineFace'

// The dome robot: a 1980s home robot's head, under smoked acrylic, on a ringed neck. It has no brows, lids or lips, so it
// feels only as the real thing could: its bulbs warm and fade, thirteen green LEDs run along under its eyes, the head box
// turns inside the dome and the neck stretches and bends. Parts are named in Blender (~/pistontv-models/robothead/omni:
// omni.py, live.py), in millimetres, Y up, facing +Z.

export const BULBS = 13
const MIDDLE = 6
const RINGS = 8
/** How bright the row runs out when it's glad: bulbs a second, from the middle. */
const RUN = 20

const clamp = (v: number): number => Math.min(1, Math.max(0, v))
const ease = (x: number, to: number, dt: number, speed: number): number => x + (to - x) * (1 - Math.exp(-speed * dt))

export interface RowMood {
  open: number
  round: number
  wide: number
  widen: number
  thinking: boolean
  speaking: boolean
  /** Seconds since it was last pleased. */
  glad: number
}

/** How bright a bulb of the mouth wants to be, 0 to 1. */
export function bulbLight(i: number, m: RowMood, t: number): number {
  const d = Math.abs(i - MIDDLE)
  if (m.thinking) {
    // One light, sweeping from end to end; the bulbs' own fading leaves its tail.
    const at = MIDDLE + 5.6 * Math.sin(t * 2.1)
    return Math.exp(-((i - at) ** 2) / 0.9)
  }
  const voice = Math.max(m.open, m.round * 0.8, m.wide * 0.7)
  // "a" and "e" run out wide, "o" and "u" stay small and bright.
  const reach = 6.6 * clamp(m.open * 0.8 + m.wide * 0.75 + m.round * 0.3)
  const said = voice > 0.04 ? clamp(reach - d + 0.9) * (0.55 + 0.45 * voice) * (1 - 0.18 * (0.5 + 0.5 * Math.sin(t * 31 + i * 2.3))) : 0
  const glad = m.glad < 1 ? (d < m.glad * RUN ? 1 - clamp((m.glad - 0.6) / 0.4) : 0) : 0
  // Quiet: the middle bulb glows; while it listens it breathes, and a question holds three.
  const rest = m.speaking ? (d === 0 ? 0.3 : 0) : m.widen > 0.7 ? (d <= 1 ? 0.75 + 0.25 * Math.sin(t * 5) : 0) : d === 0 ? 0.3 + 0.35 * clamp(m.widen * 1.6) * (0.6 + 0.4 * Math.sin(t * 2.4)) : 0
  return Math.max(said, glad * 0.95, rest)
}

/** How bright an eye wants to be, 0 to about 1.3; `side`: −1 the viewer's left. */
export function eyeLight(side: number, m: RowMood, blink: number, t: number): number {
  const voice = Math.max(m.open, m.round * 0.8, m.wide * 0.7)
  // Thinking: dim, a slow glow passing from one to the other.
  let k = m.thinking ? 0.3 + 0.55 * (0.5 + 0.5 * side * Math.sin(t * 2.1)) ** 2 : m.speaking ? 0.68 + 0.45 * voice : 0.85 + 0.2 * m.widen
  // Glad: two quick flashes.
  if (m.glad < 0.45) k = m.glad % 0.2 < 0.11 ? 1.35 : 0.35
  return k * (1 - 0.96 * blink)
}

/** Light alone, laid over what's behind it: canvas alpha untouched, so the screen behind stays put. */
export const LIGHT_OVER = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false } as const

/** Its lamps light the plastic but leave no dot of a reflection: they stand in for bulbs that are themselves in view. */
const NO_DOTS = '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.0;'
export function noDots(m: THREE.Material): void {
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', NO_DOTS)
  }
  m.customProgramCacheKey = () => 'no dots'
}

/** Clear plastic: what it reflects, over what's behind it, held back by `smoke` (more where it's seen edge on). */
export function clear(smoke: number, edge: number, rim: number, shine: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.03, metalness: 0, envMapIntensity: shine, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', NO_DOTS).replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      float edgeOn = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 3.0);
      gl_FragColor.rgb += vec3(0.95, 0.98, 1.0) * ${rim.toFixed(3)} * edgeOn;
      gl_FragColor.a = mix(${smoke.toFixed(3)}, ${edge.toFixed(3)}, edgeOn);`
    )
  }
  m.customProgramCacheKey = () => `clear ${smoke} ${edge} ${rim}`
  return m
}

export function halo(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')!
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, v] of [[0, 1], [0.15, 0.55], [0.35, 0.2], [0.65, 0.05], [1, 0]]) g.addColorStop(at, `rgb(${[v, v, v].map((x) => Math.round(x * 255)).join(' ')})`)
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

/** A face that turns itself, at its own neck (the Dome robot's, Robo Pal's and the Blue robot's). */
export interface DomeFace extends MachineFace {
  /** How it holds itself: yaw, pitch (+ looks down) and roll, in radians. */
  hold(yaw: number, pitch: number, roll: number): void
}

export function domeFace(root: THREE.Object3D): DomeFace {
  const part = (name: string): THREE.Object3D => {
    const o = root.getObjectByName(name)
    if (!o) throw new Error(`the robot has no ${name}`)
    return o
  }
  const dress = (name: string, material: THREE.Material, order: number): THREE.Material => {
    part(name).traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      ;[m.material].flat().forEach((old) => old.dispose())
      m.material = material
      m.renderOrder = order
    })
    return material
  }
  const glow = halo()
  const made: { dispose(): void }[] = [glow]
  const own = <T extends { dispose(): void }>(x: T): T => (made.push(x), x)
  const flare = (parent: THREE.Object3D, colour: number, size: number, z: number, y = 0): THREE.SpriteMaterial => {
    const material = own(new THREE.SpriteMaterial({ map: glow, color: colour, toneMapped: false, ...LIGHT_OVER }))
    const s = new THREE.Sprite(material)
    s.scale.setScalar(size)
    s.position.set(0, y, z)
    s.renderOrder = 3
    parent.add(s)
    return material
  }
  /** Reaching `far` metres: nothing here casts a shadow, so its light would run down the neck. */
  const lamp = (parent: THREE.Object3D, colour: number, at: [number, number, number], far: number): THREE.PointLight => {
    const l = new THREE.PointLight(colour, 0, far, 2)
    l.position.set(...at)
    parent.add(l)
    return l
  }

  const crown = part('Crown')
  const box = part('Head')
  const boxRest = box.position.clone()
  const crownRest = crown.position.clone()
  const rings = Array.from({ length: RINGS }, (_, i) => {
    const o = part(`Ring_${i}`)
    return { o, y: o.position.y, share: 1 - (i + 0.5) / RINGS }
  })

  dress('Dome', own(clear(0.16, 0.6, 0.085, 1)), 4)
  part('Head').traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined
    if (m && /panel|tape|seat/.test(m.name)) noDots(m)
  })
  const eyes = (['L', 'R'] as const).map((k, i) => {
    const lens = own((() => {
      let m: THREE.MeshStandardMaterial | null = null
      part(`Lens_${k}`).traverse((o) => (m ??= ((o as THREE.Mesh).material as THREE.MeshStandardMaterial) ?? null))
      return (m as unknown as THREE.MeshStandardMaterial).clone()
    })())
    lens.toneMapped = false
    noDots(lens)
    part(`Lens_${k}`).traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = lens
    })
    const bulb = own(new THREE.MeshStandardMaterial({ color: 0x200500, roughness: 0.12, emissive: 0xff4408, toneMapped: false }))
    noDots(bulb)
    dress(`Bulb_${k}`, bulb, 0)
    dress(`Lens_glass_${k}`, own(clear(0.06, 0.55, 0, 0.42)), 2)
    const eye = part(`Eye_${k}`)
    return { side: i ? 1 : -1, lens, bulb, halo: flare(eye, 0xff3a0c, 74, 12), lamp: lamp(eye, 0xff3a10, [0, -8, 30], 0.085), lit: 0.7 }
  })
  const row = Array.from({ length: BULBS }, (_, i) => {
    const glass = own(new THREE.MeshStandardMaterial({ color: 0x08280b, roughness: 0.06, envMapIntensity: 0.7, emissive: 0x18ff08, emissiveIntensity: 0, transparent: true, opacity: 0.6, toneMapped: false }))
    dress(`Led_glass_${i}`, glass, 1)
    const core = own(new THREE.MeshStandardMaterial({ color: 0x061004, roughness: 0.3, emissive: 0xd8ffb0, emissiveIntensity: 0, toneMapped: false }))
    dress(`Led_lit_${i}`, core, 0)
    return { glass, core, halo: flare(part(`Led_${i}`), 0x2cff14, 20, 3, 5), lit: 0 }
  })
  const mouthLamps = [-22, 0, 22].map((x) => lamp(crown, 0x4dff2a, [x, 54, 74], 0.05))

  let glad = 9
  let wasHappy = false
  let stretch = 0
  let nudge = 0
  const pose = { yaw: 0, pitch: 0, roll: 0 }

  return {
    hold(yaw, pitch, roll) {
      Object.assign(pose, { yaw, pitch, roll })
    },
    apply(f, t, dt) {
      const voice = Math.max(f.open, f.round * 0.8, f.wide * 0.7)
      glad += dt
      const happy = f.happy > 0.25
      if (happy && !wasHappy) glad = 0
      wasHappy = happy
      const m: RowMood = { open: f.open, round: f.round, wide: f.wide, widen: f.widen, thinking: f.thinking, speaking: f.speaking, glad }

      for (const e of eyes) {
        // Filaments: they catch faster than they cool.
        const to = eyeLight(e.side, m, f.blink, t)
        e.lit = ease(e.lit, to, dt, to > e.lit ? 20 : 34)
        const k = e.lit
        // Cooler is redder.
        e.lens.emissive.setRGB(k, 0.7 * k * Math.min(1, 0.45 + 0.55 * k), 0.35 * k)
        e.bulb.emissiveIntensity = 0.95 * k
        e.halo.opacity = 1
        e.halo.color.setRGB(0.13 * k, 0.018 * k, 0.002 * k)
        e.lamp.intensity = 0.0032 * k
      }
      const thirds = [0, 0, 0]
      row.forEach((b, i) => {
        const to = clamp(bulbLight(i, m, t))
        b.lit = ease(b.lit, to, dt, to > b.lit ? 45 : f.thinking ? 5 : 22)
        b.glass.emissiveIntensity = 0.7 * b.lit
        b.core.emissiveIntensity = 2.2 * b.lit
        b.halo.color.setRGB(0.012 * b.lit, 0.17 * b.lit, 0.006 * b.lit)
        thirds[Math.min(2, Math.floor((i * 3) / BULBS))] += b.lit / 4.3
      })
      mouthLamps.forEach((l, i) => (l.intensity = 0.006 * thirds[i]))

      // The neck: up when it's listening, down a little to think, a bob on the loud words. The crown takes part of every
      // turn and the head box, inside the dome, the rest.
      const wiggle = f.still ? 0 : glad < 0.7 ? Math.sin(glad * 27) * 0.05 * (1 - glad / 0.7) : 0
      stretch = ease(stretch, f.still ? 0 : 4.5 * f.widen + 4 * f.happy - (f.thinking ? 2.5 : 0) + 2.2 * voice, dt, 9)
      nudge = ease(nudge, f.still ? 0 : f.look[0] * 20, dt, 12)
      const yaw = pose.yaw * 0.9
      const lean = { x: pose.pitch * 0.55, z: -pose.roll * 0.8 + wiggle }
      crown.rotation.set(lean.x, yaw, lean.z, 'YXZ')
      crown.position.set(crownRest.x - lean.z * 16, crownRest.y + stretch, crownRest.z + lean.x * 16)
      const roll = -pose.roll * 0.35 + wiggle * 0.6
      box.rotation.set(pose.pitch * 0.5 - f.look[1] * 7, THREE.MathUtils.clamp(pose.yaw * 0.8 + nudge, -0.3, 0.3), roll, 'YXZ')
      // Tipped, it lifts just enough to clear the deck.
      box.position.set(boxRest.x, boxRest.y + 57 * Math.abs(Math.sin(roll)) + 40 * Math.abs(Math.sin(box.rotation.x)), boxRest.z)
      for (const r of rings) {
        const s = r.share * r.share
        r.o.position.set(-lean.z * 16 * s, r.y + stretch * r.share, lean.x * 16 * s)
        r.o.rotation.set(lean.x * r.share, 0, lean.z * r.share)
      }
    },
    dispose() {
      for (const x of made) x.dispose()
    }
  }
}
