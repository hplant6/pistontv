import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { loadModel } from '../background/product/scene'
import { paintBack, unpacked, type KeepCase } from './keepCase'

// An album in the list view (Henry 2026-12-11, docs/physical-media-plan.md; our own model since 2026-12-24,
// private/case-record.vtm): an LP in its jacket: two boards bowed round it, open at the right, the cover on the front and a
// back from it; the record slid partway out (the edge that's seen, as the VHS tape is), its shine following its
// grooves; and the loose clear poly sleeve round the jacket, open on the right, standing well clear of the cover
// (the DVD's sleeve film, lying on its cover, flickered through it).

/** The jacket's side, mm (the model's units); the record is 302 across, its label 100. */
const JACKET_MM = 314
/** How far the record is slid out of the jacket, as a share of the jacket's width. */
export const DISC_OUT = 0.2
/** The clear sleeve's outside, mm from the jacket's middle: stickers go on it. */
const SLEEVE_FRONT_MM = 4

/** The box's turn at rest (BoxStage's YAW): where the record's light was painted for. */
const REST_YAW = -0.2

type PartName = 'Front' | 'Back' | 'Edge' | 'Inside' | 'Vinyl' | 'Label' | 'Poly'
export type RecordModel = { name: PartName; geometry: THREE.BufferGeometry }[]

let recordModel: Promise<RecordModel | null> | null = null
/** The LP's model, in mm, the front facing +z, loaded once (null if it isn't in this build). */
export function loadRecordModel(): Promise<RecordModel | null> {
  recordModel ??= (async () => {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await loadModel('private/case-record.vtm'), '')
    gltf.scene.updateMatrixWorld(true)
    const turn = new THREE.Matrix4().makeScale(1000, 1000, 1000).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2))
    const parts: RecordModel = []
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh) parts.push({ name: (mesh.material as THREE.Material).name as PartName, geometry: unpacked(mesh.geometry).applyMatrix4(mesh.matrixWorld).applyMatrix4(turn) })
    })
    return parts.some((p) => p.name === 'Front') ? parts : null
  })().catch((err) => {
    console.warn('record model:', err)
    return null
  })
  return recordModel
}

/** The cover's average colour (for the label and the jacket's edges). */
function averageColour(image: HTMLImageElement): [number, number, number] {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

function canvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  // glTF's UVs start at the top, as the canvas does: not flipped.
  t.flipY = false
  return t
}

/** The back: the cover again, dark and soft, the title over it (keepCase's). */
function paintJacketBack(image: HTMLImageElement, title: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  paintBack(canvas.getContext('2d')!, image, title, 0, 1024, 1024)
  return canvas
}

/** The grooves, from the record's middle (left) to its rim: near-black, faintly uneven, smooth and darker between tracks. */
const TRACK_GAPS_MM = [72.5, 88, 101.5, 117, 131]
function paintGrooves(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 4
  canvas.height = 2048
  const ctx = canvas.getContext('2d')!
  for (let y = 0; y < 2048; y++) {
    const mm = (1 - y / 2048) * 151
    const smooth = mm < 60 || mm > 146 || TRACK_GAPS_MM.some((g) => Math.abs(g - mm) < 0.8)
    const v = smooth ? 9 : 15 + Math.round(((y * 7.31) % 1) * 9 + 3 * Math.sin(mm * 1.7) * Math.sin(mm * 0.43))
    ctx.fillStyle = `rgb(${v},${v},${v + 1})`
    ctx.fillRect(0, y, 4, 1)
  }
  return canvas
}

/**
 * The light on a record: bright wedges out from its middle, broken up by the grooves (its UVs run round it, then out).
 * Painted, as the studio's lights stand too far round to be caught by a flat face; it turns as the record sways.
 */
function paintSheen(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(1024, 512)
  // Where each wedge is (turns, from the right, up over the top), how wide, how bright: each has its twin opposite.
  const wedges = [[0.075, 0.03, 0.5], [0.09, 0.009, 0.45], [0.93, 0.024, 0.24], [0.25, 0.04, 0.2]]
  for (let x = 0; x < 1024; x++) {
    let light = 0
    for (const [at, wide, power] of wedges) {
      const off = Math.abs((((x / 1024 - at) % 0.5) + 0.75) % 0.5 - 0.25)
      light += power * Math.exp(-((off / wide) ** 2))
    }
    for (let y = 0; y < 512; y++) {
      const mm = (1 - y / 512) * 151
      const gap = TRACK_GAPS_MM.some((g) => Math.abs(g - mm) < 0.7)
      const groove = gap ? 0.25 : 0.72 + 0.28 * Math.sin(y * 2.4) * Math.sin(y * 0.37 + 1)
      const v = Math.min(255, 255 * light * groove)
      pixels.data.set([v, v, v, 255], (y * 1024 + x) * 4)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}

/** The clear sleeve's glare: soft slanting bands, wavering as loose plastic does, and its bright folded edges. */
function paintGlare(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(512, 512)
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const u = x / 512
      const v = y / 512
      const across = u + v * 0.55 + 0.012 * Math.sin(v * 9 + u * 4)
      const band = (at: number, wide: number): number => Math.exp(-(((across - at) / wide) ** 2))
      const edge = Math.max(Math.exp(-u * 150), Math.exp(-v * 150), Math.exp(-(1 - v) * 150))
      const g = Math.min(255, 255 * (0.13 * band(0.4 + 0.02 * Math.sin(v * 6), 0.06) + 0.08 * band(0.55 + 0.012 * Math.sin(v * 11 + 2), 0.012) + 0.09 * band(1.2, 0.08) + 0.16 * edge))
      pixels.data.set([g, g, g, 255], (y * 512 + x) * 4)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}

/** A blank jacket's record: a white label, as a test pressing's. */
export const WHITE_LABEL: [number, number, number] = [226, 220, 204]

let jackets: Promise<string[]> | null = null
/**
 * An album with no cover (Henry 2026-12-12): a plain black jacket, worn at its edges and creased (his vinyl-1.png, a
 * private asset: private/record-blanks), picked by the title where there are several. Its torn, see-through edges laid
 * on black card. Null where this build hasn't them.
 */
export async function blankJacket(title: string): Promise<HTMLImageElement | null> {
  jackets ??= fetch(new URL('private/record-blanks.json', document.baseURI).href)
    .then((r) => (r.ok ? (r.json() as Promise<string[]>) : []))
    .catch(() => [] as string[])
  const list = await jackets
  if (!list.length) return null
  let hash = 0
  for (const c of title) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  const print = new Image()
  print.src = new URL(`private/${list[hash % list.length]}`, document.baseURI).href
  if (!(await print.decode().then(() => true, () => false))) return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, 1024, 1024)
  ctx.drawImage(print, 0, 0, 1024, 1024)
  const out = new Image()
  out.src = canvas.toDataURL('image/jpeg', 0.92)
  return out.decode().then(
    () => out,
    () => null
  )
}

/** An album's record in its jacket, `size` square (the jacket's side), centred on the origin, the front facing +z. */
export function makeRecord(model: RecordModel, image: HTMLImageElement, title: string, size: number, studio: THREE.Texture | null, label?: [number, number, number]): KeepCase {
  const colour = averageColour(image)
  const perMm = size / JACKET_MM
  const out = size * DISC_OUT
  const front = new THREE.Texture(image)
  front.colorSpace = THREE.SRGBColorSpace
  front.anisotropy = 8
  front.flipY = false
  front.needsUpdate = true
  const back = canvasTexture(paintJacketBack(image, title))
  const grooves = canvasTexture(paintGrooves())
  const sheen = canvasTexture(paintSheen())
  sheen.wrapS = THREE.RepeatWrapping
  const glare = canvasTexture(paintGlare())
  const rgb = (c: number[], by = 1): THREE.Color => new THREE.Color(`rgb(${c.map((v) => Math.round(v * by)).join(',')})`)
  const materials: Record<PartName, THREE.Material> = {
    // The print unlit, so the cover keeps its own colours.
    Front: new THREE.MeshBasicMaterial({ map: front, side: THREE.DoubleSide }),
    Back: new THREE.MeshBasicMaterial({ map: back, side: THREE.DoubleSide }),
    Edge: new THREE.MeshStandardMaterial({ color: rgb(colour, 0.6), roughness: 0.85, metalness: 0, side: THREE.DoubleSide }),
    Inside: new THREE.MeshStandardMaterial({ color: 0x4a4338, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }),
    // Its grooves run round it, so its shine spreads across them, out from the middle.
    Vinyl: new THREE.MeshPhysicalMaterial({ color: 0x7a7a80, map: grooves, emissive: 0xffffff, emissiveMap: sheen, emissiveIntensity: 0.5, roughness: 0.3, metalness: 0, specularIntensity: 0.4, anisotropy: 0.85, anisotropyRotation: Math.PI / 2, envMap: studio, envMapIntensity: 1 }),
    Label: new THREE.MeshStandardMaterial({ color: rgb(label ?? colour), roughness: 0.7, metalness: 0, side: THREE.DoubleSide }),
    // Black and added on, so all it does is shine (never greying the cover under it).
    Poly: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: glare, emissiveIntensity: 0.5, roughness: 0.14, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, envMap: studio, envMapIntensity: 1.2 })
  }
  const object = new THREE.Group()
  for (const part of model) {
    const mesh = new THREE.Mesh(part.geometry.clone(), materials[part.name])
    mesh.scale.setScalar(perMm)
    // Centred on what's there: the jacket, and the record out to its right.
    mesh.position.x = part.name === 'Vinyl' || part.name === 'Label' ? out / 2 : -out / 2
    if (part.name === 'Poly') mesh.renderOrder = 3
    // The light stays where it is as the record sways, so it slides round the grooves.
    if (part.name === 'Vinyl') mesh.onBeforeRender = () => (sheen.offset.x = (Math.atan2(mesh.matrixWorld.elements[8], mesh.matrixWorld.elements[10]) - REST_YAW) * 0.35)
    object.add(mesh)
  }
  // Its front for stickers: the jacket's, on the clear sleeve over it.
  return { object, materials: Object.values(materials), textures: [front, back, grooves, sheen, glare], width: size + out, height: size, front: { x: -out / 2, y: 0, width: size, height: size, z: SLEEVE_FRONT_MM * perMm, perMm } }
}
