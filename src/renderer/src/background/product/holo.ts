import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { reportContextLost } from '../gpuRecovery'
import { pacer } from '../pace'
import type { Product } from '../products'
import { edgesOf } from './holoEdges'
import { borrowConsole } from './scene'

// Consoles as holograms, for the Iron Dude theme: the same models as everywhere else (scene.ts), drawn as their own
// lines over a faint see-through body, on a ringed stand. As with the turning consoles (spin.ts), every view draws with
// one renderer kept for the session and copies its picture onto its own canvas, whose black adds nothing to what's
// behind it (iron.css blends it).

/**
 * The picture with its glow, as see-through as it's dark. Not a black one blended in CSS: anything fading round it stops
 * the blend, and its black showed. (The glow goes on after the colours are encoded, so it's taken off for that.)
 */
const seeThrough = (glow: THREE.Texture): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, glow: { value: glow } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform sampler2D tDiffuse, glow;
      varying vec2 at;
      void main() {
        vec3 lit = texture2D(glow, at).rgb;
        vec3 plain = max(texture2D(tDiffuse, at).rgb - lit, 0.);
        vec3 color = clamp(sRGBTransferOETF(vec4(plain, 1.)).rgb + lit, 0., 1.);
        gl_FragColor = vec4(color, max(color.r, max(color.g, color.b)));
      }`,
    depthTest: false,
    depthWrite: false
  })

type Shared = { renderer: THREE.WebGLRenderer; composer: EffectComposer; pass: RenderPass; width: number; height: number }
let shared: Shared | null = null

function sharedRenderer(): Shared {
  if (shared && !shared.renderer.getContext().isContextLost()) return shared
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(1)
  renderer.setClearColor(0x000000, 1)
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
  const pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera())
  composer.addPass(pass)
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.5, 0.16)
  composer.addPass(bloom)
  composer.addPass(new ShaderPass(seeThrough(bloom.renderTargetsHorizontal[0].texture)))
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    shared = null
    shapes.clear()
    reportContextLost('holograms')
  })
  return (shared = { renderer, composer, pass, width: 0, height: 0 })
}

/** A model as a hologram's drawn from: its faces and its lines, standing on the floor in the middle. */
interface Shape {
  body: THREE.BufferGeometry
  lines: THREE.BufferGeometry
  size: THREE.Vector3
}
/** Kept for next time: the last few, the most recent last. */
const KEEP = 8
const shapes = new Map<string, Promise<Shape>>()

/** The most of a frame spent finding a model's lines, in ms. */
const SLICE_MS = 5
/** Faces that turn this much from each other have a line between them (degrees). */
const ANGLE = 24

async function spread<T>(work: Generator<void, T>): Promise<T> {
  for (;;) {
    const until = performance.now() + SLICE_MS
    while (performance.now() < until) {
      const step = work.next()
      if (step.done) return step.value
    }
    await new Promise((done) => setTimeout(done, 0))
  }
}

async function shapeFor(product: Product): Promise<Shape> {
  const stand = new THREE.Group()
  const { release } = await borrowConsole(stand, product)
  // A handheld stands up, so its screen's seen.
  if (product.spinTilt) stand.rotation.x = THREE.MathUtils.degToRad(product.spinTilt)
  stand.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(stand)
  const size = box.getSize(new THREE.Vector3())
  const middle = box.getCenter(new THREE.Vector3())
  const meshes: THREE.Mesh[] = []
  stand.traverse((o) => void ((o as THREE.Mesh).isMesh && o.visible && meshes.push(o as THREE.Mesh)))
  const total = meshes.reduce((n, m) => n + m.geometry.getAttribute('position').count, 0)
  const corners = meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.getAttribute('position').count), 0)
  const [points, normals, index] = [new Float32Array(total * 3), new Float32Array(total * 3), new Uint32Array(corners)]
  const at = new THREE.Vector3()
  const turn = new THREE.Matrix3()
  let [vertex, corner] = [0, 0]
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute('position')
    const normal = mesh.geometry.getAttribute('normal')
    turn.getNormalMatrix(mesh.matrixWorld)
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)
      points.set([at.x - middle.x, at.y - box.min.y, at.z - middle.z], (vertex + i) * 3)
      if (!normal) continue
      at.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize()
      normals.set([at.x, at.y, at.z], (vertex + i) * 3)
    }
    const own = mesh.geometry.index
    const count = own?.count ?? position.count
    for (let i = 0; i < count; i++) index[corner + i] = vertex + (own ? own.getX(i) : i)
    vertex += position.count
    corner += count
  }
  release()
  const found = await spread(edgesOf(points, index, Math.max(size.x, size.y, size.z), ANGLE))
  const body = new THREE.BufferGeometry()
  body.setAttribute('position', new THREE.BufferAttribute(points, 3))
  body.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  body.setIndex(new THREE.BufferAttribute(index, 1))
  const lines = new THREE.BufferGeometry()
  lines.setAttribute('position', new THREE.BufferAttribute(found, 3))
  return { body, lines, size }
}

function shapeOf(product: Product): Promise<Shape> {
  const shape = shapes.get(product.model) ?? shapeFor(product)
  shapes.delete(product.model)
  shapes.set(product.model, shape)
  shape.catch(() => shapes.delete(product.model))
  if (shapes.size > KEEP) {
    const [oldest, gone] = shapes.entries().next().value!
    shapes.delete(oldest)
    // Drawn again if a view still has it: three sends it to the GPU anew.
    void gone.then(({ body, lines }) => (body.dispose(), lines.dispose()), () => undefined)
  }
  return shape
}

const BLUE = '#3cc4ff'
const LIGHT = '#8feaff'

/** It builds from the floor up: `rise` is how far, 0 to 1 of `tall`, with a bright line where it's got to. */
const RISE = 'uniform float rise;uniform float tall;varying float up;'
const STAGE = 'up=position.y/tall;'
function materials(): { depth: THREE.ShaderMaterial; body: THREE.ShaderMaterial; lines: THREE.ShaderMaterial; rise: THREE.IUniform<number>; tall: THREE.IUniform<number> } {
  const rise = { value: 0 }
  const tall = { value: 1 }
  const depth = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    colorWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 2,
    uniforms: { rise, tall },
    vertexShader: `${RISE}void main(){${STAGE}gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${RISE}void main(){if(up>rise)discard;gl_FragColor=vec4(0.);}`
  })
  const body = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { rise, tall, color: { value: new THREE.Color(BLUE) } },
    vertexShader: `${RISE}varying vec3 n,v;void main(){${STAGE}vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `${RISE}uniform vec3 color;varying vec3 n,v;void main(){if(up>rise)discard;float f=1.-abs(dot(normalize(n),normalize(v)));float edge=rise<1.?smoothstep(.05,0.,rise-up):0.;gl_FragColor=vec4(color*(.035+.2*pow(f,1.6)+edge*.5),1.);}`
  })
  const lines = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // The brighter of the two, not both: close lines (a maker's name, a grille) would add up to a white blot.
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { rise, tall, color: { value: new THREE.Color(LIGHT) } },
    vertexShader: `${RISE}void main(){${STAGE}gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${RISE}uniform vec3 color;void main(){if(up>rise)discard;gl_FragColor=vec4(color*.85,1.);}`
  })
  return { depth, body, lines, rise, tall }
}

/** The stand: rings on the floor, with a scale round them. */
function pad(): THREE.Group {
  const group = new THREE.Group()
  const glow = (opacity: number): THREE.LineBasicMaterial => new THREE.LineBasicMaterial({ color: LIGHT, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
  const round = (r: number, degrees: number): THREE.Vector3 => new THREE.Vector3(Math.cos((degrees * Math.PI) / 180) * r, 0, Math.sin((degrees * Math.PI) / 180) * r)
  for (const [r, opacity] of [[1, 0.8], [1.015, 0.4], [0.86, 0.25], [1.22, 0.3]])
    group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 240 }, (_, i) => round(r, i * 1.5))), glow(opacity)))
  const marks = Array.from({ length: 120 }, (_, i) => [round(1.05, i * 3), round(i % 10 ? 1.08 : 1.13, i * 3)]).flat()
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(marks), glow(0.45)))
  return group
}

const FOV = 26
const FPS = 30
/** The stand's rings, and the room a console has on it: out from the middle, and up. */
const PAD = 0.92
const REACH = 1
/** How far below its middle the stand's near edge is seen. */
const FRONT = 0.3
/** Its front turned this far to one side, then a little either way, once every this many seconds. */
const SWAY_BASE = 0.42
const SWAY_REACH = 0.2
const SWAY_SECONDS = 16
const RISE_SECONDS = 0.9
const FALL_SECONDS = 0.2

export interface Holo {
  /** Changes the console: the last goes down into the stand, and this one comes up. Null: none. */
  show(product: Product | null): void
  stop(): void
  /** How tall it may be from now on, up to `most`: it grows or shrinks to that. */
  room: (most: number) => void
  /** Stops turning, and drawing, once what's wanted is up: for while a list rolls beside it. */
  hold: (held: boolean) => void
}

/**
 * A stand with a console on it, drawn on `canvas` (sized by CSS). `most`: how tall a console may be, against the stand's
 * width (1.84). `onTop`: once one's up, where its top is, in px down the canvas.
 */
export function startHolo(canvas: HTMLCanvasElement, { most, onTop, onError }: { most: number; onTop?: (y: number) => void; onError: (err: unknown) => void }): Holo {
  const [width, height] = [canvas.clientWidth, canvas.clientHeight]
  const scale = canvas.getBoundingClientRect().width / width || 1
  const pixels = Math.min(1, scale * window.devicePixelRatio)
  canvas.width = Math.round(width * pixels)
  canvas.height = Math.round(height * pixels)
  const target = canvas.getContext('2d')
  if (!target) throw new Error('no 2D canvas')
  sharedRenderer()

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 50)
  const stand = pad()
  stand.scale.setScalar(PAD)
  const turntable = new THREE.Group()
  scene.add(stand, turntable)
  const paint = materials()
  // Near enough that the stand fills the width, or what stands on it the height.
  const aim = new THREE.Vector3(0, (most - FRONT) / 2, 0)
  const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
  const far = Math.max(1.41 / camera.aspect, (most + FRONT + 0.25) / 2) / half
  camera.position.copy(aim).add(new THREE.Vector3(0, far * 0.17, far))
  camera.lookAt(aim)
  camera.updateMatrixWorld()

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let wanted: Product | null = null
  let on: Product | null = null
  let ready: { product: Product; shape: Shape } | null = null
  let stopped = false
  const show = (product: Product | null): void => {
    if (wanted === product) return
    wanted = product
    if (!product) return
    shapeOf(product).then((shape) => {
      if (!stopped && wanted === product) ready = { product, shape }
    }, onError)
  }
  /** How tall it may be just now, and the size that makes what's on the stand. */
  let room = most
  let tall = 0
  let sizeTo: (room: number) => number = () => 1
  const tellTop = (): void => {
    const top = new THREE.Vector3(0, tall * sizeTo(room), 0).project(camera)
    onTop?.(((1 - top.y) / 2) * height)
  }
  const place = ({ product, shape: { body, lines, size } }: { product: Product; shape: Shape }): void => {
    turntable.clear()
    const depth = new THREE.Mesh(body, paint.depth)
    depth.renderOrder = -1
    turntable.add(depth, new THREE.Mesh(body, paint.body), new THREE.LineSegments(lines, paint.lines))
    // As far as it reaches to either side, turned as far as it goes.
    const across = Math.max(...[-1, 0, 1].map((way) => SWAY_BASE + way * SWAY_REACH).map((a) => (size.x * Math.cos(a) + size.z * Math.sin(a)) / 2))
    sizeTo = (room) => Math.min(REACH / across, room / size.y)
    tall = size.y
    turntable.scale.setScalar(sizeTo(room))
    turntable.userData.face = product.spin?.face ?? 0
    paint.tall.value = size.y
    paint.rise.value = still ? 1 : 0
    on = product
    tellTop()
  }

  let away = false
  const onBlur = (): void => void (away = true)
  const onFocus = (): void => void (away = false)
  window.addEventListener('blur', onBlur)
  window.addEventListener('focus', onFocus)
  let held = false
  let drawn = false
  let swayed = 0
  let last: number | null = null
  let raf = 0
  const pace = pacer(FPS)
  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame)
    // Behind a game, or beside a list on the move: still, once what's wanted is there.
    if (document.hidden || ((away || held) && drawn && on === wanted && paint.rise.value >= 1)) {
      last = null
      return
    }
    if (!pace(now)) return
    const step = last === null ? 0 : Math.min((now - last) / 1000, 0.1)
    last = now
    if (on !== wanted) {
      if (on && paint.rise.value > 0 && !still) paint.rise.value = Math.max(0, Math.min(1, paint.rise.value) - step / FALL_SECONDS)
      else if (ready && ready.product === wanted) place(ready)
      else if (on) {
        turntable.clear()
        on = null
      }
    } else if (paint.rise.value < 1.06) paint.rise.value += step / RISE_SECONDS
    if (!still) swayed += step
    if (on) {
      const size = sizeTo(room)
      const now = turntable.scale.x
      turntable.scale.setScalar(still || Math.abs(size - now) < 0.002 ? size : now + (size - now) * (1 - Math.exp(-step * 9)))
    }
    turntable.rotation.y = ((turntable.userData.face as number | undefined) ?? 0) + SWAY_BASE + Math.sin((swayed / SWAY_SECONDS) * Math.PI * 2) * SWAY_REACH
    stand.rotation.y = -swayed * 0.05
    const s = sharedRenderer()
    const { renderer, composer, pass } = s
    if (renderer.getContext().isContextLost()) return
    if (s.width !== canvas.width || s.height !== canvas.height) {
      s.width = canvas.width
      s.height = canvas.height
      composer.setSize(s.width, s.height)
      renderer.setSize(s.width, s.height, false)
    }
    pass.scene = scene
    pass.camera = camera
    composer.render()
    target.clearRect(0, 0, canvas.width, canvas.height)
    target.drawImage(renderer.domElement, 0, 0)
    drawn = true
  }
  raf = requestAnimationFrame(frame)
  return {
    show,
    hold: (next) => void (held = next),
    room: (next) => {
      if (next === room) return
      room = next
      if (on) tellTop()
    },
    stop: () => {
      stopped = true
      cancelAnimationFrame(raf)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      stand.traverse((o) => (o as THREE.Line).geometry?.dispose())
    }
  }
}
