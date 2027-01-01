import { outOfSight } from '../../sight'
import * as THREE from 'three'
import { pacer } from '../pace'
import type { Product } from '../products'

const FOV = 26
const FPS = 30
/** How far the stand reaches from its middle. */
const PAD = 0.92
/** Its front turned this far to one side, then a little either way, once every this many seconds. */
const SWAY_BASE = 0.42
const SWAY_REACH = 0.2
const SWAY_SECONDS = 16
const FALL_SECONDS = 0.2

/** How a console on its stand is drawn: as a hologram (holo.ts) or a cartoon (toon.ts). One for each view. */
export interface Look<S extends { size: THREE.Vector3 }> {
  /** How far it's seen from above: up, for each 1 back. */
  slope: number
  /** How far below its middle the stand's near edge is seen, and how far out from it to show. */
  front: number
  across: number
  /** The room a console has, out from the middle. */
  reach: number
  riseSeconds: number
  /** The stand turns too. */
  turns: boolean
  /** The stand, 1 from its middle to its edge. */
  stand: () => THREE.Object3D
  load: (product: Product) => Promise<S>
  put: (turntable: THREE.Object3D, shape: S) => void
  /** How far up what's on the stand has come, from 0; a little past 1 once it's there. Returns how large to draw it, if not whole. */
  rise: (risen: number) => number | void
  /** Null: it can't be drawn just now. */
  draw: (scene: THREE.Scene, camera: THREE.PerspectiveCamera, width: number, height: number) => HTMLCanvasElement | null
}

export interface StandOptions {
  /** How tall a console may be, against the stand's width (1.84). */
  most: number
  /** Drawn this many times larger, then shown smaller: for a little one, whose lines are ragged else. */
  fine?: number
  /** Once one's up, where its top is, in px down the canvas. */
  onTop?: (y: number) => void
  onError: (err: unknown) => void
}

export interface Stand {
  /** Changes the console: the last goes down into the stand, and this one comes up. Null: none. */
  show(product: Product | null): void
  stop(): void
  /** How tall it may be from now on, up to `most`: it grows or shrinks to that. */
  room: (most: number) => void
  /** Stops turning, and drawing, once what's wanted is up: for while a list rolls beside it. */
  hold: (held: boolean) => void
}

/**
 * A stand with a console on it, drawn on `canvas` (sized by CSS): each view copies its picture from the look's one
 * renderer, kept for the session.
 */
export function startStand<S extends { size: THREE.Vector3 }>(canvas: HTMLCanvasElement, look: Look<S>, { most, fine = 1, onTop, onError }: StandOptions): Stand {
  const [width, height] = [canvas.clientWidth, canvas.clientHeight]
  const scale = canvas.getBoundingClientRect().width / width || 1
  const pixels = Math.min(1, scale * window.devicePixelRatio) * fine
  canvas.width = Math.round(width * pixels)
  canvas.height = Math.round(height * pixels)
  const target = canvas.getContext('2d')
  if (!target) throw new Error('no 2D canvas')

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 50)
  const stand = look.stand()
  stand.scale.setScalar(PAD)
  const turntable = new THREE.Group()
  scene.add(stand, turntable)
  let risen = 0
  let grown = 1
  const rise = (to: number): void => {
    risen = to
    grown = look.rise(to) ?? 1
  }
  // Near enough that the stand fills the width, or what stands on it the height.
  const aim = new THREE.Vector3(0, (most - look.front) / 2, 0)
  const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
  const far = Math.max(look.across / camera.aspect, (most + look.front + 0.25) / 2) / half
  camera.position.copy(aim).add(new THREE.Vector3(0, far * look.slope, far))
  camera.lookAt(aim)
  camera.updateMatrixWorld()

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let wanted: Product | null = null
  let on: Product | null = null
  let ready: { product: Product; shape: S } | null = null
  let stopped = false
  const show = (product: Product | null): void => {
    if (wanted === product) return
    wanted = product
    if (!product) return
    look.load(product).then((shape) => {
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
  /** Its size once it's all the way up. */
  let sized = 1
  const place = ({ product, shape }: { product: Product; shape: S }): void => {
    const { size } = shape
    turntable.clear()
    look.put(turntable, shape)
    // As far as it reaches to either side, turned as far as it goes.
    const across = Math.max(...[-1, 0, 1].map((way) => SWAY_BASE + way * SWAY_REACH).map((a) => (size.x * Math.cos(a) + size.z * Math.sin(a)) / 2))
    sizeTo = (room) => Math.min(look.reach / across, room / size.y)
    tall = size.y
    sized = sizeTo(room)
    turntable.userData.face = product.spin?.face ?? 0
    rise(still ? 1.06 : 0)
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
    if (outOfSight() || ((away || held) && drawn && on === wanted && risen >= 1)) {
      last = null
      return
    }
    if (!pace(now)) return
    const step = last === null ? 0 : Math.min((now - last) / 1000, 0.1)
    last = now
    if (on !== wanted) {
      if (on && risen > 0 && !still) rise(Math.max(0, Math.min(1, risen) - step / FALL_SECONDS))
      else if (ready && ready.product === wanted) place(ready)
      else if (on) {
        turntable.clear()
        on = null
      }
    } else if (risen < 1.06) rise(risen + step / look.riseSeconds)
    if (!still) swayed += step
    if (on) {
      const size = sizeTo(room)
      sized = still || Math.abs(size - sized) < 0.002 ? size : sized + (size - sized) * (1 - Math.exp(-step * 9))
      turntable.scale.setScalar(Math.max(0.0001, sized * grown))
    }
    turntable.rotation.y = ((turntable.userData.face as number | undefined) ?? 0) + SWAY_BASE + Math.sin((swayed / SWAY_SECONDS) * Math.PI * 2) * SWAY_REACH
    if (look.turns) stand.rotation.y = -swayed * 0.05
    const picture = look.draw(scene, camera, canvas.width, canvas.height)
    if (!picture) return
    target.clearRect(0, 0, canvas.width, canvas.height)
    target.drawImage(picture, 0, 0)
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
