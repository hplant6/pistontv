import * as THREE from 'three'
import { type DomeFace, clear, halo, LIGHT_OVER, noDots } from './domeFace'

// Robo Pal: a glossy black battery robot of the 1980s. Two stoplight lenses behind a clear red visor, seven LEDs in his
// chin, an amber lamp on his head and a gold wheel for each ear. He has no lids or lips: his lamps blink by going out, take
// turns like a railway crossing's while he thinks, and his ears turn. Parts are named in Blender
// (~/pistontv-models/robothead/john: john.py, live.py), in millimetres, Y up, facing +Z.

export const LEDS = 7
const MIDDLE = 3
/** Swaps a second between the eyes, thinking. Slow: a crossing signal, never a flicker. */
const SWAPS = 1.5

const clamp = (v: number): number => Math.min(1, Math.max(0, v))
const ease = (x: number, to: number, dt: number, speed: number): number => x + (to - x) * (1 - Math.exp(-speed * dt))

export interface PalMood {
  open: number
  round: number
  wide: number
  widen: number
  thinking: boolean
  speaking: boolean
  /** Seconds since he was last pleased. */
  glad: number
}

const voiceOf = (m: PalMood): number => Math.max(m.open, m.round * 0.8, m.wide * 0.7)

/** How bright an eye wants to be, 0 to about 1.2; `side`: −1 the viewer's left. */
export function palEye(side: number, m: PalMood, blink: number, t: number): number {
  if (m.thinking) return Math.floor(t * SWAPS) % 2 === (side < 0 ? 0 : 1) ? 0.95 : 0.04
  // Glad: both flare, and settle.
  const flare = m.glad < 0.9 ? 0.4 * (1 - m.glad / 0.9) : 0
  return ((m.speaking ? 0.72 + 0.28 * voiceOf(m) : 0.8 + 0.2 * m.widen) + flare) * (1 - 0.97 * blink)
}

/** How bright an LED of the mouth wants to be, 0 to 1. */
export function palLed(i: number, m: PalMood, t: number): number {
  const d = Math.abs(i - MIDDLE)
  if (m.thinking) return 0.6 * Math.exp(-((i - (MIDDLE + 3 * Math.sin(t * 2))) ** 2) / 0.6)
  const voice = voiceOf(m)
  // "a" and "e" run out wide, "o" and "u" stay small and bright.
  const reach = 3.8 * clamp(m.open * 0.8 + m.wide * 0.75 + m.round * 0.3)
  const said = voice > 0.04 ? clamp(reach - d + 0.9) * (0.6 + 0.4 * voice) : 0
  const glad = m.glad < 0.9 ? (d < m.glad * 14 ? 1 - clamp((m.glad - 0.5) / 0.4) : 0) : 0
  // Quiet, the whole row glows faintly: his smile.
  return Math.max(said, glad, m.speaking ? 0.1 : 0.2 + 0.2 * m.widen)
}

/** How bright the lamp on his head wants to be, 0 to 1. */
export function palCap(m: PalMood, t: number): number {
  if (m.thinking) return 0.25 + 0.75 * (0.5 - 0.5 * Math.cos(t * Math.PI * SWAPS)) ** 1.5
  if (m.glad < 1.2) return 1 - 0.7 * clamp(m.glad / 1.2)
  return m.speaking ? 0.22 + 0.3 * voiceOf(m) : 0.18 + (m.widen > 0.7 ? 0.35 * (0.5 + 0.5 * Math.sin(t * 3)) : 0.12 * m.widen)
}

/** Coloured clear plastic, first half: tints what's behind it (what it reflects is `clear`, laid over). */
const tint = (colour: THREE.Color): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })

/** A stoplight's lens, moulded all over in little diamond pillows, each brightest in its middle. Drawn here, not modelled: `middle` and `half` are the plain lens's, in its own units. */
function signalLens(middle: THREE.Vector3, half: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xb01008, roughness: 0.16, emissive: 0xffffff, emissiveIntensity: 0, toneMapped: false })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uMiddle = { value: new THREE.Vector2(middle.x, middle.y) }
    shader.uniforms.uHalf = { value: half }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uMiddle; uniform float uHalf; varying vec2 vAt; varying vec3 vAcross; varying vec3 vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (position.xy - uMiddle) / uHalf; vAcross = normalize(normalMatrix * vec3(1.0, 0.0, 0.0)); vUp = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAt; varying vec3 vAcross; varying vec3 vUp; float pillow;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 cell = vec2(vAt.x + vAt.y, vAt.x - vAt.y) * 5.04;
        vec2 off = fract(cell) - 0.5;
        vec2 f = abs(off) * 2.0;
        vec2 side = 1.0 - pow(f, vec2(2.4));
        // Too far off to make out: its average, so it doesn't shimmer.
        float near = 1.0 - smoothstep(0.3, 0.8, max(fwidth(cell.x), fwidth(cell.y)));
        pillow = mix(0.5, side.x * side.y, near);
        vec2 slope = -1.28 * pow(f, vec2(1.4)) * sign(off) * side.yx * near;
        normal = normalize(normal - vAcross * (slope.x + slope.y) - vUp * (slope.x - slope.y));`
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= (0.12 + pow(pillow, 1.2)) * (1.25 - 0.9 * dot(vAt, vAt));')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.0;')
  }
  m.customProgramCacheKey = () => 'signal lens'
  return m
}

/** `scene`: the one he's in, lit by its environment. */
export function palFace(root: THREE.Object3D, scene: THREE.Scene): DomeFace {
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
  const dress = <T extends THREE.Material>(name: string, material: T, order: number): T => {
    const m = mesh(name)
    ;[m.material].flat().forEach((old) => old.dispose())
    m.material = material
    m.renderOrder = order
    return material
  }
  const glow = halo()
  const made: { dispose(): void }[] = [glow]
  const own = <T extends { dispose(): void }>(x: T): T => (made.push(x), x)
  const flare = (parent: THREE.Object3D, size: number, at: [number, number, number]): THREE.Color => {
    const material = own(new THREE.SpriteMaterial({ map: glow, color: 0x000000, toneMapped: false, ...LIGHT_OVER }))
    const s = new THREE.Sprite(material)
    s.scale.setScalar(size)
    s.position.set(...at)
    s.renderOrder = 5
    parent.add(s)
    return material.color
  }
  /** Reaching `far` metres: nothing here casts a shadow. */
  const lamp = (parent: THREE.Object3D, colour: number, at: [number, number, number], far: number): THREE.PointLight => {
    const l = new THREE.PointLight(colour, 0, far, 2)
    l.position.set(...at)
    parent.add(l)
    return l
  }
  /** Coloured clear plastic: tinted, then what it reflects. */
  const plastic = (name: string, colour: THREE.Color, smoke: number, edge: number, shine: number): THREE.MeshStandardMaterial => {
    const m = mesh(name)
    const over = m.clone()
    m.parent!.add(over)
    dress(name, own(tint(colour)), 2)
    over.material = own(clear(smoke, edge, 0.03, shine))
    over.renderOrder = 3
    return over.material as THREE.MeshStandardMaterial
  }

  const head = part('Head')
  const rest = head.position.clone()
  const ears = [part('Ear_L'), part('Ear_R')]
  // His lamps light the plastic round them, but leave no dot of a reflection on the gloss.
  root.traverse((o) => {
    for (const m of [(o as THREE.Mesh).material ?? []].flat() as THREE.MeshStandardMaterial[]) {
      if (!/^JR/.test(m.name)) continue
      noDots(m)
      // Black shows its gloss only by what it reflects; the gold needs no baked shadows, which show at their seams.
      // (A material's own strength counts only with a map of its own.)
      if (/^JR black(?! satin)/.test(m.name)) {
        m.envMap = scene.environment
        m.envMapRotation = scene.environmentRotation
        m.envMapIntensity = 3.2
      }
      if (/gold chrome/.test(m.name)) m.aoMap = null
      // Dim, so the eyes stand out from it.
      if (/lamp board/.test(m.name)) m.color.setScalar(0.1)
    }
  })
  plastic('Visor', new THREE.Color(1, 0.028, 0.014), 0.02, 0.35, 0.55)
  const cap = plastic('Cap_lens', new THREE.Color(1, 0.36, 0.03), 0.12, 0.45, 0.8)
  cap.emissive.set(0xff6a00)
  cap.toneMapped = false
  const bulb = dress('Cap_bulb', own(new THREE.MeshStandardMaterial({ color: 0x40200a, roughness: 0.2, emissive: 0xffc060, emissiveIntensity: 0, toneMapped: false })), 0)
  const capFlare = flare(head, 190, [0, 184, 10])
  const capLamp = lamp(head, 0xff9a30, [0, 186, 0], 0.09)

  const eyes = (['L', 'R'] as const).map((k, i) => {
    const m = mesh(`Lens_${k}`)
    m.geometry.computeBoundingBox()
    const box = m.geometry.boundingBox!
    const lens = dress(`Lens_${k}`, own(signalLens(box.getCenter(new THREE.Vector3()), (box.max.x - box.min.x) / 2)), 0)
    const eye = part(`Eye_${k}`)
    return { side: i ? 1 : -1, lens, flare: flare(eye, 120, [0, 0, 16]), lamp: lamp(eye, 0xff5030, [0, 0, 14], 0.06), lit: 0.6 }
  })
  const row = Array.from({ length: LEDS }, (_, i) => {
    const glass = dress(`Led_glass_${i}`, own(new THREE.MeshStandardMaterial({ color: 0x6a0c06, roughness: 0.08, envMapIntensity: 0.8, emissive: 0xff2408, emissiveIntensity: 0, toneMapped: false })), 0)
    return { glass, flare: flare(part(`Led_${i}`), 34, [0, 0, 5]), lit: 0 }
  })

  let glad = 9
  let wasHappy = false
  let spin = 0
  let rise = 0
  let nudge = 0
  let capLit = 0.2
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
      const m: PalMood = { open: f.open, round: f.round, wide: f.wide, widen: f.widen, thinking: f.thinking, speaking: f.speaking, glad }

      for (const e of eyes) {
        // Filaments: they catch faster than they cool.
        const to = palEye(e.side, m, f.blink, t)
        e.lit = ease(e.lit, to, dt, to > e.lit ? 22 : f.thinking ? 12 : 32)
        const k = e.lit
        // Behind a red visor: the greener it is here, the hotter it looks through it.
        e.lens.emissive.setRGB(k, 1.5 * k * k, 1.1 * k * k)
        e.lens.emissiveIntensity = 1
        e.flare.setRGB(0.2 * k, 0.02 * k, 0.006 * k)
        e.lamp.intensity = 0.0016 * k
      }
      row.forEach((b, i) => {
        const to = clamp(palLed(i, m, t))
        b.lit = ease(b.lit, to, dt, to > b.lit ? 45 : 20)
        b.glass.emissive.setRGB(1, 0.02 + 0.07 * b.lit, 0.01 + 0.03 * b.lit)
        b.glass.emissiveIntensity = b.lit
        b.flare.setRGB(0.26 * b.lit, 0.02 * b.lit, 0.006 * b.lit)
      })
      capLit = ease(capLit, palCap(m, t), dt, 14)
      cap.emissiveIntensity = 0.42 * capLit
      bulb.emissiveIntensity = 1.2 * capLit
      capFlare.setRGB(0.26 * capLit, 0.1 * capLit, 0.01 * capLit)
      capLamp.intensity = 0.006 * capLit

      // The ears wind up to think and run down after; a little spin when he's pleased.
      spin = ease(spin, f.still ? 0 : f.thinking ? 2.4 : 5 * f.happy, dt, f.thinking || f.happy > 0.2 ? 3 : 1.6)
      for (const e of ears) e.rotation.x += spin * dt

      const wiggle = f.still ? 0 : glad < 0.7 ? Math.sin(glad * 27) * 0.045 * (1 - glad / 0.7) : 0
      const voice = voiceOf(m)
      rise = ease(rise, f.still ? 0 : 2.5 * f.widen + 3 * f.happy + 1.6 * voice, dt, 9)
      // His eyes can't move, so his head does the glancing.
      nudge = ease(nudge, f.still ? 0 : f.look[0] * 26, dt, 10)
      head.position.set(rest.x, rest.y + rise, rest.z)
      head.rotation.set(THREE.MathUtils.clamp(pose.pitch - f.look[1] * 7, -0.16, 0.16), pose.yaw * 1.5 + nudge, THREE.MathUtils.clamp(-pose.roll * 0.6 + wiggle, -0.09, 0.09), 'YXZ')
    },
    dispose() {
      for (const x of made) x.dispose()
    }
  }
}
