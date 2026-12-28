import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { ClaudeRobot } from '../../../shared/claudeVoices'
import { loadModel } from '../background/product/scene'
import type { Mouth } from './lipSync'
import { Turning } from './turning'
import { blueFace } from './blueFace'
import { domeFace } from './domeFace'
import { machineFace } from './machineFace'
import { palFace } from './palFace'

// The Claude app's face: four robots, our own designs, built like 1970s and 80s hardware (~/pistontv-models/robothead). They
// blink, glance about, think and talk: this is how they feel and hold themselves, and machineFace.ts (Piston),
// domeFace.ts, palFace.ts (Robo Pal) and blueFace.ts move the parts. A build without the models shows its ring throughout.
// Head +Z is towards the viewer, Y up; sizes in metres (they're about 0.28 tall).

type Place = [number, number, number]

/** How each robot is shown: its model, where it's seen from, and its lights. (The field of view is set by the stage.) */
interface Staging {
  model: string
  camera: Place
  lookAt: Place
  /** Brighter than life for dark metal, seen from across a room. */
  room: number
  key: number
  /** A soft light either side, for one that shows its sides: how bright. */
  flanks: number
}
const STAGING: Record<ClaudeRobot, Staging> = {
  // Piston from a little above its base, straight on: it does the turning.
  chrome: { model: 'private/claude-chrome.vtm', camera: [0, 0.2, 0.76], lookAt: [0, 0.141, 0], room: 1.7, key: 1.6, flanks: 2.2 },
  // The dome robot from just above its rim, to see the bulbs in their deck.
  dome: { model: 'private/claude-dome.vtm', camera: [0.11, 0.235, 0.64], lookAt: [0, 0.128, 0], room: 0.92, key: 0.9, flanks: 0 },
  // Robo Pal from his right, to see an ear wheel turn.
  pal: { model: 'private/claude-pal.vtm', camera: [0.15, 0.19, 0.64], lookAt: [0, 0.128, 0], room: 1.1, key: 1.2, flanks: 1.1 },
  // The Blue robot from a little above, to see his shoulders.
  blue: { model: 'private/claude-blue.vtm', camera: [0.13, 0.205, 0.64], lookAt: [0, 0.126, 0], room: 0.95, key: 1, flanks: 0 }
}

/** What the head's doing, which sets how it holds itself. */
export type HeadMood = 'listening' | 'working' | 'speaking' | 'asking' | 'resting'

interface Mood {
  /** Yaw, pitch (+ looks down) and roll, in radians. */
  pose: [number, number, number]
  drift: number
  squint: number
  widen: number
  /** A small round "hmm" of a mouth while it isn't speaking. */
  pucker: number
  /** Where the eyes rest, and how far they wander from there. */
  look: [number, number]
  wander: [number, number]
  glanceEvery: [number, number]
}

const CALM: Mood = { pose: [0, 0.04, 0], drift: 0.035, squint: 0, widen: 0, pucker: 0, look: [0, 0], wander: [0.004, 0.003], glanceEvery: [0.9, 2.8] }
const MOODS: Record<HeadMood, Mood> = {
  resting: CALM,
  listening: { ...CALM, pose: [0.04, 0.03, 0.1], drift: 0.05, widen: 0.6, wander: [0.0025, 0.0015], glanceEvery: [1.4, 3.5] },
  // Thinking: tipped up and aside, eyes narrowed and up in one corner, swapping sides now and then.
  working: { ...CALM, pose: [-0.16, -0.12, -0.05], drift: 0.08, squint: 0.65, pucker: 0.45, look: [0.0065, 0.006], wander: [0.0015, 0.001], glanceEvery: [1.2, 2.8] },
  speaking: { ...CALM, pose: [0.02, 0, 0], drift: 0.09, wander: [0.003, 0.002], glanceEvery: [1, 2.6] },
  // A question for you: tilted, eyes wide and on you.
  asking: { ...CALM, pose: [0.05, 0.02, 0.16], drift: 0.05, widen: 0.8, wander: [0.0015, 0.001], glanceEvery: [2, 4] }
}

/** Piston thinking: its eyes are screens to be read, so it holds nearly still, facing you, head a little on one side. */
const SCREENS: Mood = { ...CALM, pose: [0, -0.02, 0.05], drift: 0.03, look: [0.004, 0], wander: [0, 0], glanceEvery: [3, 5] }

/** How far its base is turned, so the stripes up its side show. */
const BASE_TURN = 0.3

const between = (a: number, b: number): number => a + Math.random() * (b - a)
const clamp = (v: number): number => Math.min(1, Math.max(0, v))

/** Follows a target smoothly without overshooting; stepped exactly, so it's steady at any frame rate. */
class Spring {
  x = 0
  v = 0
  step(to: number, dt: number, speed: number): number {
    const d = this.x - to
    const e = Math.exp(-speed * dt)
    const j = (this.v + speed * d) * dt
    this.x = to + (d + j) * e
    this.v = (this.v - speed * j) * e
    return this.x
  }
}

/** Shut fast, opened a little slower: 0 to 1 to 0 over 0.17 s. */
function blinkAt(s: number): number {
  if (s < 0 || s > 0.17) return 0
  return s < 0.06 ? s / 0.06 : 1 - (s - 0.06) / 0.11
}

function canvasOf(w: number, h: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')!
}

/** What the metal reflects: a photo studio. A bright sky, a hard dark horizon, a grey floor and white softboxes; `flanks`: and a tall soft light either side, for a head that shows its sides. */
function studio(renderer: THREE.WebGLRenderer, flanks: boolean): THREE.WebGLRenderTarget {
  const w = 1024
  const h = 512
  const c = canvasOf(w, h)
  const grey = (v: number): string => `rgb(${[v, v, v].map((x) => Math.round(x * 255)).join(' ')})`
  const sky = c.createLinearGradient(0, 0, 0, h / 2)
  sky.addColorStop(0, grey(0.92))
  sky.addColorStop(0.65, grey(0.55))
  sky.addColorStop(1, grey(0.02))
  c.fillStyle = sky
  c.fillRect(0, 0, w, h / 2)
  const floor = c.createLinearGradient(0, h / 2, 0, h)
  floor.addColorStop(0, grey(0.05))
  floor.addColorStop(1, grey(0.28))
  c.fillStyle = floor
  c.fillRect(0, h / 2, w, h / 2)
  c.globalCompositeOperation = 'lighter'
  // Across, up (both 0 to 1), width, height, brightness; insets laid over one another for a soft edge.
  for (const [u, v, bw, bh, a] of [[0.72, 0.8, 170, 70, 1], [0.22, 0.68, 60, 120, 0.8], [0.47, 0.62, 220, 18, 0.7], [0.95, 0.7, 50, 90, 0.6]]) {
    c.fillStyle = `rgb(255 255 255 / ${a / 6})`
    for (let k = 0; k < 6; k++) {
      const inset = k * Math.min(bw, bh) * 0.06
      c.fillRect(u * w - bw / 2 + inset, (1 - v) * h - bh / 2 + inset, bw - inset * 2, bh - inset * 2)
    }
  }
  // Low strips in colour, so the lower half isn't lost in the dark: warm on one side, blue on the other.
  for (const [u, rgb] of (flanks ? [] : [[0.08, '255 150 50'], [0.6, '80 120 255']]) as [number, string][]) {
    c.save()
    c.translate(u * w, h * 0.66)
    c.scale(0.8, 1)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 100)
    g.addColorStop(0, `rgb(${rgb} / 0.5)`)
    g.addColorStop(0.5, `rgb(${rgb} / 0.2)`)
    g.addColorStop(1, `rgb(${rgb} / 0)`)
    c.fillStyle = g
    c.fillRect(-100, -100, 200, 200)
    c.restore()
  }
  if (flanks) {
    for (const [u, rgb, a] of [[0.93, '255 243 228', 0.95], [-0.07, '255 243 228', 0.95], [0.57, '232 238 255', 0.95]] as [number, string, number][]) {
      c.save()
      c.translate(u * w, h * 0.5)
      c.scale(0.62, 1)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 150)
      g.addColorStop(0, `rgb(${rgb} / ${a})`)
      g.addColorStop(0.45, `rgb(${rgb} / ${a * 0.5})`)
      g.addColorStop(1, `rgb(${rgb} / 0)`)
      c.fillStyle = g
      c.fillRect(-150, -150, 300, 300)
      c.restore()
    }
  }
  const texture = new THREE.CanvasTexture(c.canvas)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.SRGBColorSpace
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromEquirectangular(texture)
  pmrem.dispose()
  texture.dispose()
  return target
}

/** A soft round spot fading to nothing: the shadow on the floor. */
function spot(colour: string): THREE.CanvasTexture {
  const c = canvasOf(128, 128)
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, `rgb(${colour} / 0.9)`)
  g.addColorStop(0.35, `rgb(${colour} / 0.25)`)
  g.addColorStop(1, `rgb(${colour} / 0)`)
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  const texture = new THREE.CanvasTexture(c.canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export interface Head {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  update(mood: HeadMood, mouth: Mouth | null, dt: number): void
  dispose(): void
}

/** Loads a robot (rejects in a build without it). `still`: no swaying or glancing about, just blinks and the mouth. */
export async function makeHead(renderer: THREE.WebGLRenderer, robot: ClaudeRobot, still: boolean): Promise<Head> {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await loadModel(STAGING[robot].model), '')
  const scene = new THREE.Scene()
  const staging = STAGING[robot]
  const env = studio(renderer, staging.flanks > 0)
  scene.environment = env.texture
  scene.environmentIntensity = staging.room
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5)
  camera.position.set(...staging.camera)
  camera.lookAt(...staging.lookAt)
  const key = new THREE.DirectionalLight(0xffffff, staging.key)
  key.position.set(0.3, 0.9, 0.6)
  scene.add(key)
  if (staging.flanks) {
    for (const [x, colour] of [[-0.9, 0xfff0e0], [0.9, 0xe4ecff]]) {
      const side = new THREE.DirectionalLight(colour, staging.flanks)
      side.position.set(x, 0.45, 0.35)
      scene.add(side)
    }
  }

  const head = gltf.scene.getObjectByName('Head') ?? gltf.scene
  scene.add(gltf.scene)
  const extra: { dispose(): void }[] = []
  // Its lights keep their own colour, however bright: LEDs, not washed out to white.
  gltf.scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    for (const material of [m.material].flat() as THREE.MeshStandardMaterial[]) {
      if (!/mouth (lit|glint)|(power|green) light/.test(material.name)) continue
      material.emissiveIntensity = 1
      material.toneMapped = false
    }
  })
  // The dome robot, Robo Pal and the Blue robot turn at their necks (`turner`); Piston on its turntable, nodding on top of its neck.
  const turner = robot === 'dome' ? domeFace(gltf.scene) : robot === 'pal' ? palFace(gltf.scene, scene) : robot === 'blue' ? blueFace(gltf.scene) : null
  const turntable = turner ? null : gltf.scene.getObjectByName('Turn')
  if (!turner) gltf.scene.rotation.y = BASE_TURN
  const face = turner ?? machineFace(gltf.scene)
  extra.push(face)
  // Its shadow on the floor, under its foot.
  const dark = spot('0 0 0')
  const shadowPlane = new THREE.PlaneGeometry(0.46, 0.34)
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false, toneMapped: false })
  extra.push(dark, shadowPlane, shadowMaterial)
  const shadow = new THREE.Mesh(shadowPlane, shadowMaterial)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -0.012
  shadow.renderOrder = -1
  scene.add(shadow)

  const s = { turn: new Spring(), yaw: new Spring(), pitch: new Spring(), roll: new Spring(), lookX: new Spring(), lookY: new Spring(), open: new Spring(), round: new Spring(), wide: new Spring(), squint: new Spring(), happy: new Spring(), widen: new Spring() }
  let t = 0
  let nextBlink = 1.5
  let blinkStart = -10
  let doubleBlink = false
  let nextGlance = 0.8
  let glance: [number, number] = [0, 0]
  let word = -1
  let was: HeadMood = 'resting'
  let happyUntil = 0
  const turning = new Turning()

  const look = (mood: HeadMood): [number, number] => {
    const { look: at, wander } = MOODS[mood]
    if (mood === 'working') {
      // Up into one corner or the other; now and then back at you.
      if (Math.random() < 0.12) return [0, 0.001]
      return [(Math.random() < 0.5 ? -1 : 1) * at[0] + between(-wander[0], wander[0]), at[1] + between(-wander[1], wander[1])]
    }
    if (Math.random() < 0.4) return at
    return [at[0] + between(-wander[0], wander[0]), at[1] + between(-wander[1], wander[1])]
  }

  return {
    scene,
    camera,
    update(mood, mouth, dt) {
      t += dt
      const now = mood === 'working' && !turner ? SCREENS : MOODS[mood]
      const talking = mood === 'speaking' || (mouth?.level ?? 0) > 0
      // About a turn a minute, wobbling: the reflections slide over the chrome.
      // (Piston's studio only sways: its lights stay by its sides, and it does the turning.)
      if (!still) scene.environmentRotation.set((turner ? 0.25 : 0.08) * Math.sin(t * 0.31), robot === 'dome' ? t * 0.1 : 0.16 * Math.sin(t * 0.23), 0)
      if (mood !== was) {
        // A reply: a quick smile.
        if (mood === 'speaking') happyUntil = t + 0.9
        nextGlance = Math.min(nextGlance, t + 0.15)
        was = mood
      }
      const happy = t < happyUntil

      const open = clamp(s.open.step(mouth?.shape.open ?? 0, dt, 45))
      const round = clamp(s.round.step(talking ? (mouth?.shape.round ?? 0) : now.pucker, dt, talking ? 40 : 6))
      const wide = clamp(s.wide.step(mouth?.shape.wide ?? 0, dt, 40))

      if (t >= nextBlink) {
        blinkStart = t
        doubleBlink = Math.random() < 0.18
        nextBlink = t + between(2.2, 5.5)
      }
      const blink = Math.max(blinkAt(t - blinkStart), doubleBlink ? blinkAt(t - blinkStart - 0.24) : 0)
      const squint = s.squint.step(now.squint, dt, 7)
      const glad = s.happy.step(happy ? 0.85 : 0, dt, 10)
      const widen = s.widen.step(now.widen, dt, 6)
      if (t >= nextGlance) {
        glance = look(mood)
        nextGlance = t + between(...now.glanceEvery)
        // A glance often brings a blink.
        if (!still && Math.random() < 0.25) {
          blinkStart = t
          doubleBlink = false
        }
      }
      const lookX = s.lookX.step(still ? 0 : glance[0], dt, 26)
      const lookY = s.lookY.step(still ? 0 : glance[1], dt, 26)

      // A slow drift round the mood's pose, with a nod on some of the words.
      const [yaw, pitch, roll] = now.pose
      const drift = now.drift
      const turn = turning.goal(mood, t, !!mouth && mouth.word < word)
      const side = turning.side
      if (mouth && mouth.word !== word) {
        word = mouth.word
        if (!still && word >= 0) {
          if (Math.random() < 0.35) s.pitch.v += between(0.25, 0.55)
          if (Math.random() < 0.2) s.yaw.v += between(-0.35, 0.35)
        }
      }
      s.yaw.step(still ? 0 : yaw + drift * (0.6 * Math.sin(t * 0.37) + 0.4 * Math.sin(t * 0.83 + 1.3)), dt, 5)
      s.pitch.step(still ? 0 : pitch + drift * 0.7 * (0.5 * Math.sin(t * 0.29 + 0.7) + 0.5 * Math.sin(t * 0.61 + 2.1)), dt, 6)
      s.roll.step(still ? 0 : roll + drift * 0.5 * Math.sin(t * 0.23 + 0.4), dt, 4)
      let eyes: [number, number] = [lookX, lookY]
      if (turner) turner.hold(s.yaw.x, s.pitch.x, s.roll.x)
      else {
        // The head turns away from the base's angle, so what's given is how far it's turned from you.
        const goal = still ? 0 : turn
        s.turn.step(goal, dt, mood === 'working' ? 2.6 : 3.4)
        if (turntable) turntable.rotation.y = s.turn.x + s.yaw.x * 0.4 * side - BASE_TURN
        // Swinging, it dips and leans into the turn.
        const swing = clamp(Math.abs(s.turn.v) / 1.6)
        head.rotation.set(s.pitch.x + 0.09 * swing, s.yaw.x * 0.3 * side, -s.roll.x * (mood === 'working' ? side : 1) + 0.05 * clamp(Math.abs(s.turn.v)) * Math.sign(s.turn.v), 'YXZ')
        // Eyes first: they lead a turn, then stay on you (or, thinking, go up, and stay near enough your side of the box to be seen).
        const lead = (goal - s.turn.x) * 0.006
        eyes = mood === 'working' ? [-side * Math.abs(lookX) * 0.8 + lead, lookY] : [lookX - 0.009 * Math.sin(s.turn.x) + lead, lookY]
        eyes = [Math.max(-0.0085, Math.min(0.0085, eyes[0])), eyes[1]]
      }

      face.apply({ blink: Math.min(1, blink), squint, happy: glad, widen, open, round: talking ? round : 0, wide, look: eyes, thinking: mood === 'working', speaking: mood === 'speaking', still }, t, dt)
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        m.geometry.dispose()
        for (const material of [m.material].flat()) {
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose()
          material.dispose()
        }
      })
      for (const x of extra) x.dispose()
      env.dispose()
    }
  }
}
