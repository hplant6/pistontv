import { outOfSight } from '../../sight'
import * as THREE from 'three'
import type { ConsoleBackdropQuality } from '../../../../shared/types'
import { addWindows, isGlossy } from '../../components/studioRoom'
import { stageHeight } from '../../stage'
import { compileScene, uploadTextures } from '../compileScene'
import { markReleased } from '../gpuRecovery'
import { pacer } from '../pace'
import { disposeModel, loadConsole } from '../product/scene'
import { PRODUCTS, STEAM_DECK, STEAM_MACHINE, type Product } from '../products'
import { MUSEUM_COLORS, type Exhibit } from './exhibits'
import { along, type Move } from './moves'

// The Console Museum screensaver's models: lit as the website's models page lights them (pistontv-catalog's stage.js and
// viewer.js), see-through round the model and its shadow, so the page's flat colour shows. One renderer for the whole
// tour: each model's loaded once the last has faded out, so nothing hitches while the camera's moving.

const WIDTH = 1920
const HEIGHT = stageHeight()
const FOV = 22
/** The words have the left of the screen; the model's in the middle of the rest: this far right of the screen's middle. */
const SHIFT = 0.2
/** A model that just fits (far 1) takes up to this much of the screen's width and height. */
const FIT = { across: 0.56, down: 0.78 }

const QUALITY: Record<ConsoleBackdropQuality, { pixels: number | 'native'; shadow: number; fps: number }> = {
  high: { pixels: 'native', shadow: 2048, fps: 60 },
  medium: { pixels: 1, shadow: 2048, fps: 60 },
  low: { pixels: 0.75, shadow: 1024, fps: 30 }
}

/** The app's own fixes and screens for a model, where a tab shows it. */
const byModel = new Map([...Object.values(PRODUCTS), STEAM_MACHINE, STEAM_DECK].map((p) => [p!.model, p!]))
/** Shown by no tab: switched off here, as the others are. */
const OFF: Record<string, string> = { wonderswan: 'LCD' }
function productOf(exhibit: Exhibit): Product {
  const model = `private/${exhibit.model}.vtm`
  return byModel.get(model) ?? { model, screenOff: OFF[exhibit.model] }
}

/** The website's studio: big soft lights, and strips of the page's colour behind that catch the edges. */
function studio(renderer: THREE.WebGLRenderer, tint: string, glossy: boolean): THREE.WebGLRenderTarget {
  const room = new THREE.Scene()
  const plane = new THREE.PlaneGeometry(1, 1)
  const panel = (color: THREE.ColorRepresentation, power: number, at: [number, number, number], w: number, h: number): void => {
    const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    mesh.position.set(...at)
    mesh.scale.set(w, h, 1)
    mesh.lookAt(0, 0, 0)
    room.add(mesh)
  }
  room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x2a2b2e, side: THREE.BackSide })))
  panel(0xffffff, 9, [-6, 5, 5], 6, 5)
  panel(0xffffff, 7, [0.5, 8, -1], 7, 4)
  panel(0xffffff, 2.2, [6, 2, 6], 4, 5)
  panel(tint, 10, [7, 3.5, -5], 2.4, 7)
  panel(tint, 9, [-7, 4, -5], 2, 6)
  panel(tint, 1.6, [0, -7, 2], 14, 12)
  if (glossy) addWindows(room)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(room, 0.03)
  pmrem.dispose()
  room.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    ;(m.material as THREE.Material | undefined)?.dispose()
  })
  return target
}

export interface Museum {
  /** Loads `exhibit` and draws its first frame, where `move` starts: true once it's there to fade in (false: overtaken by another). Throws if it can't load. */
  show(exhibit: Exhibit, move: Move): Promise<boolean>
  /** Sets the camera moving, over `ms`. */
  start(ms: number): void
  stop(): void
}

export function openMuseum(canvas: HTMLCanvasElement, quality: ConsoleBackdropQuality): Museum {
  const level = QUALITY[quality] ?? QUALITY.medium
  const native = (window.innerWidth * window.devicePixelRatio) / WIDTH
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(level.pixels === 'native' ? native : Math.min(level.pixels, native))
  renderer.setSize(WIDTH, HEIGHT, false)
  renderer.setClearColor(0, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.VSMShadowMap
  // Only the camera moves: a model's shadow is drawn once.
  renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene()
  scene.environmentIntensity = 0.75
  const camera = new THREE.PerspectiveCamera(FOV, WIDTH / HEIGHT, 0.01, 100)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.34 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const keyLamp = new THREE.DirectionalLight(0xffffff, 2.1)
  keyLamp.castShadow = true
  keyLamp.shadow.mapSize.set(level.shadow, level.shadow)
  keyLamp.shadow.radius = 9
  keyLamp.shadow.blurSamples = 24
  keyLamp.shadow.bias = -0.0004
  const fill = new THREE.DirectionalLight(0xfff1e0, 0.5)
  scene.add(floor, keyLamp, keyLamp.target, fill)

  let on: { stand: THREE.Group; model: THREE.Object3D; rooms: THREE.WebGLRenderTarget[]; size: THREE.Vector3; middle: THREE.Vector3; fits: number; move: Move } | null = null
  let turn = 0
  let stopped = false
  let began: number | null = null
  let lasts = 1

  const clear = (): void => {
    if (!on) return
    scene.remove(on.stand)
    disposeModel(on.model)
    for (const room of on.rooms) room.dispose()
    scene.environment = null
    on = null
  }

  /** How far off the camera must be for the model to fit, however it's turned. */
  const fitting = (size: THREE.Vector3): number => {
    const r = Math.hypot(size.x, size.z) / 2
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    // A wide one's nearest edge is `r` nearer than its middle; halved, as it's only ever a corner of it.
    const fits = Math.max(r / (tan * (WIDTH / HEIGHT) * FIT.across), (size.y / 2 + r * 0.22) / (tan * FIT.down)) + r * 0.5
    // A tall one runs off the top and bottom sooner in the closer moves: a little further off.
    return size.y > Math.max(size.x, size.z) * 0.9 ? fits * 1.15 : fits
  }

  const direction = new THREE.Vector3()
  const target = new THREE.Vector3()
  const side = new THREE.Vector3()
  const aim = (t: number): void => {
    if (!on) return
    const v = along(on.move, t)
    const round = THREE.MathUtils.degToRad(v.round)
    const up = THREE.MathUtils.degToRad(v.up)
    const longest = Math.max(on.size.x, on.size.y, on.size.z)
    direction.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up))
    side.set(Math.cos(round), 0, -Math.sin(round))
    target.copy(on.middle).addScaledVector(side, v.across * longest)
    target.y += v.high * longest
    camera.position.copy(target).addScaledVector(direction, on.fits * v.far)
    // Never into the floor, or below it.
    camera.position.y = Math.max(camera.position.y, on.size.y * 0.04)
    camera.near = on.fits / 60
    camera.far = on.fits * 12
    camera.lookAt(target)
    camera.setViewOffset(WIDTH, HEIGHT, -SHIFT * WIDTH, 0, WIDTH, HEIGHT)
    camera.updateMatrixWorld()
  }

  let raf = 0
  const pace = pacer(level.fps)
  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame)
    if (outOfSight() || !on || began === null || !pace(now)) return
    aim((now - began) / lasts)
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(frame)

  return {
    async show(exhibit, move) {
      const mine = ++turn
      const over = (): boolean => stopped || mine !== turn
      began = null
      const model = await loadConsole(productOf(exhibit))
      if (over()) {
        disposeModel(model)
        return false
      }
      clear()
      const tint = MUSEUM_COLORS[exhibit.color]
      const rooms = [studio(renderer, tint, false)]
      scene.environment = rooms[0].texture
      let mirror: THREE.WebGLRenderTarget | null = null
      model.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        const materials = [m.material].flat() as THREE.MeshStandardMaterial[]
        for (const material of materials) {
          if (material.map) material.map.anisotropy = 8
          if (isGlossy(material)) {
            if (!mirror) rooms.push((mirror = studio(renderer, tint, true)))
            material.envMap = mirror.texture
            material.envMapIntensity = 0.75
          }
        }
        m.castShadow = m.receiveShadow = !materials.some((material) => material.transparent)
      })
      model.rotation.y = THREE.MathUtils.degToRad(exhibit.turn ?? 0)
      if (exhibit.scale) model.scale.setScalar(exhibit.scale)
      const stand = new THREE.Group()
      stand.add(model)
      stand.rotation.x = THREE.MathUtils.degToRad(exhibit.tilt ?? 0)
      const box = new THREE.Box3().setFromObject(stand, true)
      const size = box.getSize(new THREE.Vector3())
      const centre = box.getCenter(new THREE.Vector3())
      stand.position.set(-centre.x, -box.min.y, -centre.z)
      scene.add(stand)

      const r = size.length()
      floor.scale.setScalar(r * 30)
      keyLamp.position.set(-0.9 * r, 1.7 * r, 1.1 * r)
      keyLamp.target.position.set(0, size.y / 3, 0)
      keyLamp.shadow.normalBias = r * 0.002
      Object.assign(keyLamp.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: r * 0.2, far: r * 5 })
      keyLamp.shadow.camera.updateProjectionMatrix()
      fill.position.set(1.4 * r, 0.6 * r, 1.2 * r)

      on = { stand, model, rooms, size, middle: new THREE.Vector3(0, size.y / 2, 0), fits: fitting(size), move }
      aim(0)
      await uploadTextures(renderer, stand, over)
      if (over()) return false
      await compileScene(renderer, scene, camera, over)
      if (over()) return false
      renderer.shadowMap.needsUpdate = true
      renderer.render(scene, camera)
      return true
    },
    start(ms) {
      lasts = ms
      began = performance.now()
    },
    stop() {
      stopped = true
      turn++
      cancelAnimationFrame(raf)
      clear()
      keyLamp.dispose()
      floor.geometry.dispose()
      renderer.dispose()
      // Let go of on purpose: not the GPU resetting (gpuRecovery).
      markReleased(renderer.domElement)
      renderer.forceContextLoss()
    }
  }
}
