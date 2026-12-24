import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { loadModel } from '../background/product/scene'
import { studioLit } from './studioRoom'

// The keep case (docs/physical-media-plan.md): the list view's game box for the disc systems and Steam
// (Henry, 2026-12-11), in place of a cover on a black block. Our own models (~/pistontv-models/cases, 2026-12-23), one
// for each real size of case (private/case-<shape>.vtm): the plastic shell (Case), the printed insert (Insert) and the
// clear sleeve over it (Film: its shine only). Each system recolours the shell; the insert is painted here, as a
// real one is printed: back | spine | front, left to right, on one sheet. Without the model (anyone else's
// build) BoxStage keeps its plain block.
// The CD systems' jewel case (Henry 2026-12-11; ours since 2026-12-23, private/case-jewel.vtm and the Saturn's long box, no disc): the clear
// lid and base (Case), the tray (Tray), the booklet (Cover) and the back insert (Inlay), printed spine | back |
// spine as a real one is, its ends folded up either side.
// Films and shows: a VHS tape in its cardboard sleeve (Henry 2026-12-11, private/case-vhs.vtm, ours since 2026-12-23; first one tape split from
// his apps.blend): the sleeve (Sleeve), printed back | spine | front | inside, open down its right edge, where the
// cassette (Tape) shows, slid partway out (TAPE_OUT; Henry: so it reads as a tape). Only the front and that right
// edge are seen.

/** A system's case: its plastic, and its real size in mm (height, width, depth). */
interface CaseLook {
  /** Which model: the keep case (DVD-style) or the CD jewel case. */
  model: CaseModel
  /** A jewel case's tray: its colour, or clear plastic (Henry 2026-12-13: PlayStation's, Dreamcast's). */
  tray?: number | 'clear'
  /** A jewel case's spine bar (the tray's ribbed strip down the left of the front): its plastic, black unless said. */
  hinge?: number
  /**
   * A jewel case whose spine bar is clear, a print behind it (Henry 2026-12-13: PlayStation's, Dreamcast's): the prints'
   * names (private/jewel-spines/<name>.webp). Two: the first (a white band) for a cover light down its left edge, else the second.
   */
  prints?: string[]
  colour: number
  /** Below 1: translucent plastic. */
  opacity: number
  roughness: number
  size: [number, number, number]
  /** The band at the top of the spine, and the system's name on it. */
  band: string
  bandText: string
  label: string
  /** The rest of the spine. */
  spine: string
  spineText: string
}

export type CaseModel = 'keep' | 'jewel' | 'vhs' | 'disk'

const DVD: [number, number, number] = [190, 135, 14]
/** A CD jewel case: 125 high, 142 wide (with the hinge), 10 deep. */
const JEWEL: [number, number, number] = [125, 142, 10]
/**
 * Saturn's long box (Henry 2026-12-13; the Sega CD's games, their covers square, in the standard case): the same case, about twice as tall and twice as thick, as wide.
 * 220 high from his straight-on photo of an empty one (1.55 times its width); a game's own as tall as its cover needs
 * (jewelSize). Its games from Japan and Europe came in the standard case: a cover about square gets that.
 */
const LONG_JEWEL: [number, number, number] = [220, 142, 20]

/** A case's size for this cover: a long box's as tall as the cover's shape asks (its booklet 122 wide), or the standard case's for a square one. */
function jewelSize(look: CaseLook, image: HTMLImageElement | null): [number, number, number] {
  if (look.model !== 'jewel' || look.size === JEWEL || !image) return look.size
  const aspect = image.naturalWidth / image.naturalHeight
  if (aspect >= 0.8) return JEWEL
  const booklet = 122 / aspect
  return [Math.min(240, Math.max(160, JEWEL[0] + booklet - 119)), look.size[1], look.size[2]]
}
/** A VHS sleeve, as the model's proportions (a real one is about 194 × 107 × 26). */
const VHS: [number, number, number] = [194, 107, 26.5]
const BLU_RAY: [number, number, number] = [171, 135, 13]

/**
 * Sega's plastic clamshell (Henry 2026-12-24: closer to the real one): measured from his photos of empty ones, thin covers
 * folded round like a book's, two flat-sided trays between, their seam nearer the front, a cut-out for the thumb.
 */
const CLAMSHELL: [number, number, number] = [185, 133, 27]
/** SNK's hard snap case for a Neo Geo's cartridge (Henry 2026-12-24): big and black, grips and a latch down its opening side; from photos of a King of Fighters '97. */
const SNAP_CASE: [number, number, number] = [220, 171, 43]
/** SNK's small hard case for a Neo Geo Pocket's (Henry 2026-12-24), the big one's little sister, SNK moulded on its grip. (America's and the last ones were cardboard.) */
const POCKET_CASE: [number, number, number] = [125, 125, 24]
/** Amstrad's black case for a GX4000 cartridge (Henry 2026-12-24), a finger grip dished into its top, its printed sheet below that. (Its size is an estimate.) */
const GX_CASE: [number, number, number] = [150, 119, 26]
/** A Famicom Disk System game (Henry 2026-12-24): a small clear case, the yellow disk card in it, the cover lying on that. */
const DISK_CASE: [number, number, number] = [98, 88, 10]
/** Turned a little further than the other cases, so its open edge shows. */
export const CLAMSHELL_YAW = -0.42

const BLACK = { model: 'keep' as const, colour: 0x151517, opacity: 1, roughness: 0.32 }
const BLUE = { model: 'keep' as const, colour: 0x1f56d6, opacity: 0.86, roughness: 0.2 }
const GREEN = { model: 'keep' as const, colour: 0x2a9a3c, opacity: 0.86, roughness: 0.2 }
const RED = { model: 'keep' as const, colour: 0xd0222a, opacity: 0.88, roughness: 0.2 }
const WHITE = { model: 'keep' as const, colour: 0xececee, opacity: 1, roughness: 0.3 }
const CLEAR = { model: 'keep' as const, colour: 0xdde4ee, opacity: 0.5, roughness: 0.12 }
const CERULEAN = { model: 'keep' as const, colour: 0x2f9be6, opacity: 0.88, roughness: 0.2 }

/** The jewel case: clear lid and base, the tray's colour per system. */
const JEWEL_CLEAR = { model: 'jewel' as const, colour: 0xe4eaf2, opacity: 0.22, roughness: 0.05, size: JEWEL }

const dark = { spine: '#0d0d0f', spineText: '#f2f2f2' }
const light = { spine: '#f4f4f4', spineText: '#202024' }

const SEGA = { ...BLACK, roughness: 0.36, size: CLAMSHELL, band: '#0d0d0f', bandText: '#ffffff', ...dark }

/** Each system's case (the plan's table: Wikipedia's keep case colours and the case-size references). */
const CASES: Record<string, CaseLook> = {
  ps2: { ...BLACK, size: DVD, band: '#0d0d0f', bandText: '#ffffff', label: 'PlayStation 2', ...dark },
  ps3: { ...CLEAR, size: BLU_RAY, band: '#111114', bandText: '#e8e8e8', label: 'PS3', ...dark },
  ps4: { ...BLUE, size: BLU_RAY, band: '#1f56d6', bandText: '#ffffff', label: 'PS4', ...dark },
  ps5: { ...BLUE, size: BLU_RAY, band: '#f4f4f4', bandText: '#111111', label: 'PS5', ...light },
  xbox: { ...BLACK, size: DVD, band: '#0d0d0f', bandText: '#7bd23a', label: 'XBOX', ...dark },
  xbox360: { ...GREEN, size: DVD, band: '#2a9a3c', bandText: '#ffffff', label: 'XBOX 360', ...light },
  xboxone: { ...GREEN, size: DVD, band: '#2a9a3c', bandText: '#ffffff', label: 'XBOX ONE', ...light },
  gamecube: { ...BLACK, size: DVD, band: '#4b3f8f', bandText: '#ffffff', label: 'GAMECUBE', ...dark },
  wii: { ...WHITE, size: DVD, band: '#f4f4f4', bandText: '#8a8a8e', label: 'Wii', ...light },
  wiiu: { ...CERULEAN, size: DVD, band: '#2f9be6', bandText: '#ffffff', label: 'Wii U', ...light },
  switch: { ...RED, size: [170, 105, 10], band: '#d0222a', bandText: '#ffffff', label: 'SWITCH', ...light },
  switch2: { ...RED, size: [170, 105, 10], band: '#d0222a', bandText: '#ffffff', label: 'SWITCH 2', ...light },
  nds: { ...WHITE, size: [135, 122, 12], band: '#f4f4f4', bandText: '#202024', label: 'DS', ...light },
  n3ds: { ...WHITE, size: [135, 122, 12], band: '#d0222a', bandText: '#ffffff', label: '3DS', ...light },
  psp: { ...CLEAR, size: [168, 99, 14], band: '#111114', bandText: '#ffffff', label: 'PSP', ...dark },
  psvita: { ...BLUE, size: [135, 105, 12], band: '#1f56d6', bandText: '#ffffff', label: 'PS Vita', ...dark },
  // CD systems: jewel cases, black trays (the plan's table).
  psx: { ...JEWEL_CLEAR, tray: 'clear', prints: ['ps1-spine', 'ps1-spine'], band: '#0d0d0f', bandText: '#ffffff', label: 'PlayStation', ...dark },
  saturn: { ...JEWEL_CLEAR, size: LONG_JEWEL, tray: 0x141416, band: '#0d0d0f', bandText: '#e8e8e8', label: 'SEGA SATURN', ...dark },
  // Japan's games came in standard jewel cases, HuCards too.
  saturnjp: { ...JEWEL_CLEAR, tray: 0x141416, band: '#0d0d0f', bandText: '#e8e8e8', label: 'SEGA SATURN', ...dark },
  // America's tall ones came in the long box, as the Saturn's.
  segacd: { ...JEWEL_CLEAR, size: LONG_JEWEL, tray: 0x141416, band: '#0d0d0f', bandText: '#e8e8e8', label: 'SEGA CD', ...dark },
  dreamcast: { ...JEWEL_CLEAR, tray: 'clear', prints: ['dreamcast-white', 'dreamcast-black'], band: '#f4f4f4', bandText: '#f26b1d', label: 'Dreamcast', ...light },
  tgcd: { ...JEWEL_CLEAR, tray: 0x141416, band: '#0d0d0f', bandText: '#ff8a1c', label: 'TurboGrafx-CD', ...dark },
  pcengine: { ...JEWEL_CLEAR, tray: 0x141416, band: '#f4f4f4', bandText: '#c8102e', label: 'PC Engine', ...light },
  supergrafx: { ...JEWEL_CLEAR, tray: 0x141416, band: '#1c1d20', bandText: '#5fb4dd', label: 'SuperGrafx', ...light },
  pcenginecd: { ...JEWEL_CLEAR, tray: 0x141416, band: '#f4f4f4', bandText: '#c8102e', label: 'PC Engine CD', ...light },
  // Henry's coming systems, on the standard case: the Neo Geo CD's, and the PC-FX's with its white spine bar.
  neogeocd: { ...JEWEL_CLEAR, tray: 0x141416, band: '#0d0d0f', bandText: '#e8e8e8', label: 'NEO GEO CD', ...dark },
  pcfx: { ...JEWEL_CLEAR, tray: 0x141416, hinge: 0xc9c9cc, band: '#f4f4f4', bandText: '#202024', label: 'PC-FX', ...light },
  '3do': { ...JEWEL_CLEAR, tray: 0x141416, band: '#0d0d0f', bandText: '#e8e8e8', label: '3DO', ...dark },
  cdimono1: { ...JEWEL_CLEAR, tray: 0x141416, band: '#0d0d0f', bandText: '#e8e8e8', label: 'CD-i', ...dark },
  amigacd32: { ...JEWEL_CLEAR, tray: 0x141416, band: '#0d0d0f', bandText: '#e8e8e8', label: 'AMIGA CD32', ...dark },
  cdtv: { ...JEWEL_CLEAR, tray: 0x141416, band: '#0d0d0f', bandText: '#e3d3a0', label: 'CDTV', ...dark },
  // The clamshell: Sega's own; Neo Geo has SNK's. The 32X, Jaguar and Ataris are cardboard (Henry 2026-12-24).
  genesis: { ...SEGA, label: 'GENESIS' },
  megadrive: { ...SEGA, label: 'MEGA DRIVE' },
  megadrivejp: { ...SEGA, label: 'MEGA DRIVE' },
  mastersystem: { ...SEGA, band: '#f4f4f4', bandText: '#c8102e', label: 'MASTER SYSTEM', ...light },
  neogeo: { ...SEGA, size: SNAP_CASE, label: 'NEO GEO' },
  ngp: { ...SEGA, size: POCKET_CASE, label: 'NEO GEO POCKET' },
  ngpc: { ...SEGA, size: POCKET_CASE, label: 'NEO GEO POCKET' },
  gx4000: { ...SEGA, size: GX_CASE, band: '#e2231a', label: 'GX4000', ...light },
  // Its disk card's yellow.
  fds: { model: 'disk', colour: 0xf2a900, opacity: 1, roughness: 0.42, size: DISK_CASE, band: '#c8102e', bandText: '#ffffff', label: 'DISK SYSTEM', ...light },
  // Films and shows (Video): a VHS tape in its sleeve; the cassette black.
  media: { model: 'vhs', colour: 0x161618, opacity: 1, roughness: 0.42, size: VHS, band: '#0d0d0f', bandText: '#e8e8e8', label: 'VHS', ...dark },
  // Henry: Steam's games in a plain black DVD case.
  steam: { ...BLACK, size: DVD, band: '#1b2838', bandText: '#c7d5e0', label: 'STEAM', ...dark }
}

/** Whether `platform`'s games come in a keep case. */
export function keepCaseFor(platform: string): CaseLook | undefined {
  return CASES[platform]
}

/** Whether `platform`'s games come in a plastic clamshell, Sega's, SNK's or Amstrad's. */
export function isClamshell(platform: string): boolean {
  const size = CASES[platform]?.size
  return size === CLAMSHELL || size === SNAP_CASE || size === POCKET_CASE || size === GX_CASE
}

/** The insert's sheet, as the model's UVs lay it out: back, spine, front, of these shares of its width. */
const BACK_END = 0.4762
const SPINE_END = 0.5238
/** The sheet's width over its height. */
const SHEET_ASPECT = 1.6718
const SHEET_H = 1024
/** The clamshell's sheet: its spine is wider. */
const CLAMSHELL_SHEET = { back: 0.4498, spine: 0.5502, aspect: 1.5696 }
/** The Neo Geo's: wider still. */
const SNAP_SHEET = { back: 0.4371, spine: 0.5629, aspect: 1.6096 }
/** The Neo Geo Pocket's. */
const POCKET_SHEET = { back: 0.4493, spine: 0.5507, aspect: 1.9247 }
/** The GX4000's, short of its grip. */
const GX_SHEET = { back: 0.4509, spine: 0.5491, aspect: 2.3337 }

type PartName = 'Case' | 'Insert' | 'Film' | 'Tray' | 'Hinge' | 'Cover' | 'Inlay' | 'Sleeve' | 'Tape' | 'Label' | 'Disk' | 'Hub'

interface Template {
  model: CaseModel
  /** The solid parts' baked soft shadows, on their second UVs. */
  shade: Partial<Record<PartName, THREE.Texture | null>>
  /** The long box's: the standard case too, for a game whose cover is square. */
  standard?: Template | null
  /** Each part, as a unit cube (−0.5…0.5 on every axis), the front facing +z and the spine at −x. */
  parts: { name: PartName; geometry: THREE.BufferGeometry }[]
}

/** The plastic case of each real size (height × width, mm), the keep cases' models. */
const SHAPES: Record<string, string> = { '190x135': 'dvd', '171x135': 'bluray', '170x105': 'switch', '135x122': 'ds', '168x99': 'psp', '135x105': 'vita', '185x133': 'clamshell', '220x171': 'neogeo', '125x125': 'ngp', '150x119': 'gx4000', '98x88': 'fds' }
const shapeOf = (look?: CaseLook): string => look?.model === 'jewel' ? (look.size === LONG_JEWEL ? 'jewel-long' : 'jewel') : (look && SHAPES[`${look.size[0]}x${look.size[1]}`]) || 'dvd'

const MODELS: Record<CaseModel, { url: string; parts: PartName[]; needs: PartName }> = {
  // (Its shape in place of the star.)
  keep: { url: 'private/case-*.vtm', parts: ['Case', 'Insert', 'Film'], needs: 'Insert' },
  jewel: { url: 'private/case-*.vtm', parts: ['Case', 'Tray', 'Hinge', 'Cover', 'Inlay'], needs: 'Cover' },
  vhs: { url: 'private/case-vhs.vtm', parts: ['Sleeve', 'Tape', 'Label'], needs: 'Sleeve' },
  disk: { url: 'private/case-*.vtm', parts: ['Case', 'Disk', 'Hub', 'Cover', 'Label'], needs: 'Disk' }
}

/**
 * A copy with every attribute in plain floats. The optimiser packs them into normalised 16-bit integers
 * (−1…1, the scale kept on the node): transformed in place, a model bigger than a unit across (the VHS tape)
 * overflowed and came out torn.
 */
export function unpacked(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = source.clone()
  for (const [name, attr] of Object.entries(geometry.attributes)) {
    const a = attr as THREE.BufferAttribute
    if (a.array instanceof Float32Array && !a.normalized) continue
    const out = new Float32Array(a.count * a.itemSize)
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c)
    geometry.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize))
  }
  return geometry
}

/** The jewel case's spine bar, in the unit cube: its right edge, and its front face's (Henry's prints fill that face). */
const HINGE_LEFT = -0.499
const HINGE_RIGHT = -0.41
const HINGE_TOP = 0.49
/** A cover as wide as the case ends here, short of the lid's side wall. */
const WIDE_RIGHT = 0.488
/** Just behind the clear strip over the bar: the print, seen through it. */
const HINGE_PRINT_Z = 0.45

const prints = new Map<string, Promise<HTMLImageElement | null>>()
function loadPrint(name: string): Promise<HTMLImageElement | null> {
  let print = prints.get(name)
  if (!print) {
    const image = new Image()
    image.src = new URL(`private/jewel-spines/${name}.webp`, document.baseURI).href
    print = image.decode().then(
      () => image,
      () => null
    )
    prints.set(name, print)
  }
  return print
}

/**
 * The print behind a clear spine bar for `look`'s case with this cover (null: none, or this build hasn't Henry's prints).
 * Two to choose from (Dreamcast's): the white one where the cover's left edge is light, as its own band is.
 */
export async function spinePrintFor(look: CaseLook | undefined, cover: HTMLImageElement | null): Promise<HTMLImageElement | null> {
  if (!look?.prints || !cover) return null
  const [light, dark] = look.prints
  if (light === dark) return loadPrint(light)
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 32
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  // Its left 6%, top to bottom, squeezed to a few pixels: a band is light and even down its length (art to the edge, as
  // Europe's covers are, isn't, however bright).
  ctx.drawImage(cover, 0, 0, cover.naturalWidth * 0.06, cover.naturalHeight, 0, 0, 4, 32)
  const data = ctx.getImageData(0, 0, 4, 32).data
  const lum: number[] = []
  for (let i = 0; i < data.length; i += 4) lum.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2])
  const mean = lum.reduce((a, b) => a + b, 0) / lum.length
  const spread = Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / lum.length)
  return loadPrint(mean > 170 && spread < 35 ? light : dark)
}

const templates = new Map<string, Promise<Template | null>>()

/** The model of `look`'s case, loaded once (null if it isn't in this build). */
export function loadKeepCase(look?: CaseLook): Promise<Template | null> {
  const model = look?.model ?? 'keep'
  const spec = MODELS[model]
  const url = spec.url.replace('*', shapeOf(look))
  if (!templates.has(url)) templates.set(url, (async () => {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await loadModel(url), '')
    const shade: Template['shade'] = {}
    gltf.scene.updateMatrixWorld(true)
    // Blender's front (+X) is glTF's +X: turned a quarter so it faces +z, the spine to the left.
    const turn = new THREE.Matrix4().makeRotationY(-Math.PI / 2)
    const parts: Template['parts'] = []
    const bounds = new THREE.Box3()
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      // Blender's numbered duplicates (Case.001) are the part all the same.
      const name = (mesh.material as THREE.Material).name.replace(/\.\d+$/, '') as PartName
      if (!spec.parts.includes(name)) return
      shade[name] = (mesh.material as THREE.MeshStandardMaterial).aoMap ?? null
      const geometry = unpacked(mesh.geometry).applyMatrix4(mesh.matrixWorld).applyMatrix4(turn)
      geometry.computeBoundingBox()
      // The case's size is its shell and insert's, as before the film came back: it lies over them.
      if (name !== 'Film') bounds.union(geometry.boundingBox!)
      parts.push({ name, geometry })
    })
    if (!parts.some((p) => p.name === spec.needs)) return null
    // To a unit cube round the origin, so each system scales it to its own size.
    const centre = bounds.getCenter(new THREE.Vector3())
    const size = bounds.getSize(new THREE.Vector3())
    for (const p of parts) p.geometry.translate(-centre.x, -centre.y, -centre.z).scale(1 / size.x, 1 / size.y, 1 / size.z)
    if (look?.size === LONG_JEWEL) return { model, parts, shade, standard: await loadKeepCase({ ...look, size: JEWEL }) }
    return { model, parts, shade }
  })().catch((err) => {
    console.warn(`case model ${url}:`, err)
    return null
  }))
  return templates.get(url)!
}

/** Fits `text` on one line no wider than `width`, shrinking from `size`. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number, size: number, font: string): number {
  let s = size
  ctx.font = `${s}px ${font}`
  while (s > 10 && ctx.measureText(text).width > width) ctx.font = `${(s -= 2)}px ${font}`
  return s
}

const fonts = (): { display: string; body: string } => {
  const css = getComputedStyle(document.documentElement)
  return { display: css.getPropertyValue('--font-display').trim() || 'sans-serif', body: css.getPropertyValue('--font-body').trim() || 'sans-serif' }
}

/** A back: the cover again, dark and soft, with the title over it (no back covers are scraped yet). */
export function paintBack(ctx: CanvasRenderingContext2D, image: HTMLImageElement, title: string, x: number, w: number, h: number): void {
  const { display } = fonts()
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, 0, w, h)
  ctx.clip()
  ctx.filter = 'blur(28px) brightness(0.42) saturate(1.2)'
  ctx.drawImage(image, x - 60, -60, w + 120, h + 120)
  ctx.filter = 'none'
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  const size = fit(ctx, title, w - 120, 52, display)
  ctx.font = `${size}px ${display}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(title, x + 60, 70)
  ctx.restore()
}

/** A spine: the system's band at the top, the title down the rest, read from the top (as a shelf of them reads). */
function paintSpine(ctx: CanvasRenderingContext2D, look: CaseLook, title: string, x: number, w: number, h: number): void {
  const { display, body } = fonts()
  ctx.fillStyle = look.spine
  ctx.fillRect(x, 0, w, h)
  const bandH = Math.round(h * 0.15)
  ctx.fillStyle = look.band
  ctx.fillRect(x, 0, w, bandH)
  ctx.save()
  ctx.translate(x + w / 2, 0)
  ctx.rotate(Math.PI / 2)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillStyle = look.bandText
  const labelSize = fit(ctx, look.label, bandH - 24, Math.round(w * 0.5), display)
  ctx.font = `${labelSize}px ${display}`
  ctx.fillText(look.label, bandH / 2, 0)
  ctx.fillStyle = look.spineText
  const titleSize = fit(ctx, title, h - bandH - 60, Math.round(w * 0.46), body)
  ctx.font = `600 ${titleSize}px ${body}`
  ctx.textAlign = 'left'
  ctx.fillText(title, bandH + 30, 0)
  ctx.restore()
}

function sheet(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  return [canvas, canvas.getContext('2d')!]
}

/** The keep case's sheet for a game: back | spine | front, the front its cover to the edges (covers are made for their case's shape). */
function paintInsert(image: HTMLImageElement, look: CaseLook, title: string): HTMLCanvasElement {
  const clam = look.size === CLAMSHELL
  const { back, spine, aspect } = clam ? CLAMSHELL_SHEET : look.size === SNAP_CASE ? SNAP_SHEET : look.size === POCKET_CASE ? POCKET_SHEET : look.size === GX_CASE ? GX_SHEET : { back: BACK_END, spine: SPINE_END, aspect: SHEET_ASPECT }
  const [canvas, ctx] = sheet(SHEET_H * aspect, SHEET_H)
  const { width: w, height: h } = canvas
  const backW = Math.round(w * back)
  const spineW = Math.round(w * spine) - backW
  const frontW = w - backW - spineW
  // (A clamshell's cover is cropped to it, not stretched: its systems' covers come in several shapes. The back and spine go over what's cut.)
  const scale = clam ? Math.max(frontW / image.naturalWidth, h / image.naturalHeight) : 0
  const iw = clam ? image.naturalWidth * scale : frontW
  const ih = clam ? image.naturalHeight * scale : h
  ctx.drawImage(image, backW + spineW + (frontW - iw) / 2, (h - ih) / 2, iw, ih)
  paintBack(ctx, image, title, 0, backW, h)
  paintSpine(ctx, look, title, backW, spineW, h)
  return canvas
}

/** The jewel case's booklet: 122 × 119 mm; the cover filling it, cropped (not stretched) where it's another shape. */
const COVER_ASPECT = 122 / 119
function paintCover(image: HTMLImageElement, aspect = COVER_ASPECT): HTMLCanvasElement {
  const [canvas, ctx] = sheet(SHEET_H * aspect, SHEET_H)
  const { width: w, height: h } = canvas
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight)
  const iw = image.naturalWidth * scale
  const ih = image.naturalHeight * scale
  ctx.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih)
  return canvas
}

/**
 * A CD cover scanned as wide as the whole front of its case (3DO, Mega-CD, some PlayStation; Henry 2026-12-24: their sides were
 * trimmed to the booklet, titles with them): it covers the spine bar too.
 */
const WIDE_ASPECT = 1.1
function isWideCover(image: HTMLImageElement): boolean {
  return image.naturalWidth / image.naturalHeight > WIDE_ASPECT
}

/** The jewel case's back insert, as its UVs lay it out: spine | back | spine (each spine this share of the width). */
const INLAY_SPINE = 0.0512
const INLAY_ASPECT = 154 / 120
function paintInlay(image: HTMLImageElement, look: CaseLook, title: string, aspect = INLAY_ASPECT): HTMLCanvasElement {
  const [canvas, ctx] = sheet(SHEET_H * aspect, SHEET_H)
  const { width: w, height: h } = canvas
  const spineW = Math.round(w * INLAY_SPINE)
  paintBack(ctx, image, title, spineW, w - spineW * 2, h)
  paintSpine(ctx, look, title, 0, spineW, h)
  paintSpine(ctx, look, title, w - spineW, spineW, h)
  return canvas
}

/** The VHS sleeve, as its UVs lay it out: back | spine | front | inside (these shares of the width); its height runs down the tape. */
const SLEEVE_SPINE = 0.4337
const SLEEVE_FRONT = 0.5415
const SLEEVE_INSIDE = 0.9752
const SLEEVE_ASPECT = 24.17 / 19.08
/** How far the tape is slid out of the sleeve's open right side, as a share of the sleeve's width. */
const TAPE_OUT = 0.16
function paintSleeve(image: HTMLImageElement, look: CaseLook, title: string): HTMLCanvasElement {
  const [canvas, ctx] = sheet(SHEET_H * SLEEVE_ASPECT, SHEET_H)
  const { width: w, height: h } = canvas
  const spineX = Math.round(w * SLEEVE_SPINE)
  const frontX = Math.round(w * SLEEVE_FRONT)
  const insideX = Math.round(w * SLEEVE_INSIDE)
  // The front: the poster filling it, cropped (not stretched).
  const fw = insideX - frontX
  const scale = Math.max(fw / image.naturalWidth, h / image.naturalHeight)
  const iw = image.naturalWidth * scale
  const ih = image.naturalHeight * scale
  ctx.save()
  ctx.beginPath()
  ctx.rect(frontX, 0, fw, h)
  ctx.clip()
  ctx.drawImage(image, frontX + (fw - iw) / 2, (h - ih) / 2, iw, ih)
  ctx.restore()
  paintBack(ctx, image, title, 0, spineX, h)
  paintSpine(ctx, look, title, spineX, frontX - spineX, h)
  // The inside, the ends and the open edge: plain grey card.
  ctx.fillStyle = '#2b2825'
  ctx.fillRect(insideX, 0, w - insideX, h)
  return canvas
}

/** A Disk System card's label: which side, the title. */
function paintDiskLabel(title: string): HTMLCanvasElement {
  const [canvas, ctx] = sheet(1024, 1024 * (19 / 54))
  const { width: w, height: h } = canvas
  const { display, body } = fonts()
  ctx.fillStyle = '#f4f1ea'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#c8265a'
  ctx.fillRect(0, 0, w, h * 0.2)
  ctx.fillRect(0, h * 0.86, w, h * 0.14)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.font = `${Math.round(h * 0.12)}px ${display}`
  ctx.fillText('DISK SYSTEM', w * 0.05, h * 0.105)
  ctx.fillStyle = '#d2232a'
  ctx.fillRect(w * 0.05, h * 0.36, h * 0.34, h * 0.34)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.font = `${Math.round(h * 0.24)}px ${display}`
  ctx.fillText('A', w * 0.05 + h * 0.17, h * 0.54)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#1d1c1f'
  ctx.font = `600 ${fit(ctx, title, w * 0.72, Math.round(h * 0.24), body)}px ${body}`
  ctx.fillText(title, w * 0.22, h * 0.54)
  return canvas
}

/** The faint light a jewel case's clear walls give off. */
const CLEAR_TINT = 0x14161a

/** The tape's own label, on the edge that shows: paper, the title written down it. */
function paintLabel(title: string): HTMLCanvasElement {
  const [canvas, ctx] = sheet(SHEET_H * (18.8 / 149.4), SHEET_H)
  const { width: w, height: h } = canvas
  ctx.fillStyle = '#e4dfd2'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#b3402f'
  ctx.fillRect(0, 0, w, h * 0.035)
  ctx.translate(w / 2, 0)
  ctx.rotate(Math.PI / 2)
  ctx.fillStyle = '#1d1c1f'
  ctx.textBaseline = 'middle'
  const { body } = fonts()
  ctx.font = `600 ${fit(ctx, title, h * 0.86, Math.round(w * 0.5), body)}px ${body}`
  ctx.fillText(title, h * 0.07, 0)
  return canvas
}

/** How strongly a keep case's clear sleeve reflects the studio. */
const FILM_SHINE = 1.4

function texture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  // glTF's UVs start at the top, as the canvas does: not flipped.
  t.flipY = false
  return t
}

export interface KeepCase {
  /** The case, centred on the origin, front facing +z. */
  object: THREE.Group
  materials: THREE.Material[]
  textures: THREE.Texture[]
  width: number
  height: number
  /** Where its front is, for stickers (a blank case's: stickers.ts). */
  front?: CaseFront
}

/** A case's front, in its object's space: its middle, its size, the depth just outside it (on any clear plastic); and its units per mm. */
export interface CaseFront {
  x: number
  y: number
  width: number
  height: number
  z: number
  perMm: number
}

/** A game's case, sized to fit the box's space as the plain boxes are (1 high, or narrower). */
/**
 * `image` null: a blank case (a game with no cover; DVD and jewel cases), nothing printed (Henry 2026-12-12): a DVD case's
 * shell under its clear sleeve; a jewel case's clear lid and base over its tray, empty.
 */
export function makeKeepCase(model: Template, look: CaseLook, image: HTMLImageElement | null, title: string, envMap: THREE.Texture | null, stockSleeve?: HTMLImageElement, spinePrint?: HTMLImageElement | null, studio: THREE.Texture | null = null): KeepCase {
  const size = jewelSize(look, image)
  if (size === JEWEL && model.standard) return makeKeepCase(model.standard, look, image, title, envMap, stockSleeve, spinePrint, studio)
  const [mmH, mmW, mmD] = size
  const wide = model.model === 'jewel' && !!image && isWideCover(image)
  const aspect = mmW / mmH
  const height = Math.min(1, 0.8 / aspect)
  const width = height * aspect
  const depth = (height * mmD) / mmH
  const translucent = look.opacity < 1
  const shell = new THREE.MeshStandardMaterial({
    color: look.colour,
    roughness: look.roughness,
    metalness: 0,
    transparent: translucent,
    opacity: look.opacity,
    // A clear jewel case's lid mustn't hide what's under it from the depth test.
    depthWrite: !(translucent && model.model === 'jewel') && model.model !== 'disk',
    envMap
  })
  const textures: THREE.Texture[] = []
  // The printed parts unlit, so the cover keeps its own colours (as the plain boxes'); both sides, as the
  // inserts are thin sheets seen from either face.
  const printed = (canvas: HTMLCanvasElement): THREE.MeshBasicMaterial => {
    const map = texture(canvas)
    textures.push(map)
    return new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })
  }
  const materials: Partial<Record<PartName, THREE.Material>> = { Case: shell }
  // Plastic in the photo studio's light, as the consoles are, its own soft shadows on it.
  const lit = (material: THREE.MeshStandardMaterial, part: PartName): THREE.MeshStandardMaterial => {
    material.aoMap = model.shade[part] ?? null
    if (studio) studioLit(material, studio)
    return material
  }
  if (model.model === 'keep') {
    lit(shell, 'Case')
    // The clear sleeve: black and added on, so all it does is shine (never greying the cover under it).
    const film = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.16, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMap: studio ?? envMap, envMapIntensity: FILM_SHINE })
    materials.Film = film
  }
  if (!image && model.model === 'keep') {
    // Nothing printed: the insert's place is the case's own plastic inside, solid (else it's see-through: Henry), lit
    // as the shell is; the clear sleeve over it.
    const inside = new THREE.MeshStandardMaterial({ color: look.colour, roughness: Math.max(look.roughness, 0.35), metalness: 0, side: THREE.DoubleSide, envMap })
    if (studio) studioLit(inside, studio)
    // (More of the sleeve's shine, with nothing printed under it.)
    ;(materials.Film as THREE.MeshStandardMaterial).envMapIntensity = FILM_SHINE * 3
    materials.Insert = inside
  } else if (model.model === 'jewel') {
    // Clear plastic only adds light (its shine, its edges where the walls stack up): as paint it greyed a black tray.
    shell.color.set(CLEAR_TINT)
    shell.opacity = 1
    shell.blending = THREE.AdditiveBlending
    if (studio) shell.envMap = studio
    shell.envMapIntensity = image ? 0.9 : 1.5
    const clear = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false, envMap: studio ?? envMap })
    const solid = (colour: number, part: PartName): THREE.MeshStandardMaterial => lit(new THREE.MeshStandardMaterial({ color: colour, roughness: 0.45, metalness: 0, envMap }), part)
    materials.Tray = look.tray === 'clear' ? clear() : solid(look.tray ?? 0x141416, 'Tray')
    // The ribbed bar by the spine: its plastic; or, over a print (Henry: the ribs are the print's, inside the case), none.
    if (wide) delete materials.Hinge
    else if (!look.prints) materials.Hinge = solid(look.hinge ?? (typeof look.tray === 'number' ? look.tray : 0x141416), 'Hinge')
    else if (!image) materials.Hinge = clear()
    if (image) {
      // A long box's sheets are taller by as much as the case (the booklet 122 × 119 in the standard case; the back insert 154 × 120).
      const extra = mmH - JEWEL[0]
      if (!wide) materials.Cover = printed(paintCover(image, COVER_ASPECT * (119 / (119 + extra))))
      materials.Inlay = printed(paintInlay(image, look, title, INLAY_ASPECT * (120 / (120 + extra))))
    }
  } else if (model.model === 'disk') {
    // The clear case as a jewel case's: it only adds light. No cover: the card's own label shows.
    materials.Disk = lit(new THREE.MeshStandardMaterial({ color: look.colour, roughness: look.roughness, metalness: 0, envMap }), 'Disk')
    materials.Hub = lit(new THREE.MeshStandardMaterial({ color: 0x1a1718, roughness: 0.4, metalness: 0, envMap }), 'Hub')
    shell.color.set(CLEAR_TINT)
    shell.roughness = 0.05
    shell.transparent = true
    shell.blending = THREE.AdditiveBlending
    if (studio) shell.envMap = studio
    shell.envMapIntensity = 0.9
    if (image) materials.Cover = printed(paintCover(image, 76 / 76.8))
    else materials.Label = printed(paintDiskLabel(title))
  } else if (!image && model.model === 'vhs') {
    // A blank tape: a stock sleeve, already in the sleeve's layout (blankSleeve).
    materials.Tape = lit(shell, 'Tape')
    materials.Label = printed(paintLabel(title))
    if (stockSleeve) {
      const [canvas, ctx] = sheet(SHEET_H * SLEEVE_ASPECT, SHEET_H)
      ctx.drawImage(stockSleeve, 0, 0, canvas.width, canvas.height)
      materials.Sleeve = printed(canvas)
    }
  } else if (!image) {
    // (Nothing else has a blank: BoxStage asks for none.)
  } else if (model.model === 'vhs') {
    materials.Tape = lit(shell, 'Tape')
    materials.Label = printed(paintLabel(title))
    materials.Sleeve = printed(paintSleeve(image, look, title))
  } else materials.Insert = printed(paintInsert(image, look, title))
  const object = new THREE.Group()
  // Its scale (units per mm), and a sticker's lift off its front.
  const perMm = height / mmH
  const lift = perMm * 0.5
  for (const part of model.parts) {
    const material = materials[part.name]
    if (!material) continue
    const mesh = new THREE.Mesh(part.geometry.clone(), material)
    mesh.scale.set(width, height, depth)
    // The shell, then what's printed on or under it.
    mesh.renderOrder = part.name === 'Case' ? (model.model === 'jewel' || model.model === 'disk' ? 2 : 0) : part.name === 'Tape' || part.name === 'Disk' ? 0 : part.name === 'Film' ? 2 : 1
    object.add(mesh)
  }
  if (wide && image) {
    // The whole front, corner to corner, just under the lid.
    const [canvas, ctx] = sheet(SHEET_H * WIDE_ASPECT, SHEET_H)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const map = texture(canvas)
    map.flipY = true
    textures.push(map)
    const face = new THREE.MeshBasicMaterial({ map })
    materials.Film = face
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(WIDE_RIGHT - HINGE_LEFT, HINGE_TOP * 2), face)
    plane.position.set(((HINGE_LEFT + WIDE_RIGHT) / 2) * width, 0, HINGE_PRINT_Z * depth)
    plane.scale.set(width, height, 1)
    plane.renderOrder = 1
    object.add(plane)
  } else if (model.model === 'jewel' && spinePrint && image) {
    // The print behind the clear spine bar, filling its front (Henry's prints are its shape), read from the front.
    const map = new THREE.Texture(spinePrint)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    map.needsUpdate = true
    textures.push(map)
    const face = new THREE.MeshBasicMaterial({ map })
    // (Kept with the materials, to be disposed of with them: the jewel case has no film of its own.)
    materials.Film = face
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(HINGE_RIGHT - HINGE_LEFT, HINGE_TOP * 2), face)
    plane.position.set(((HINGE_LEFT + HINGE_RIGHT) / 2) * width, 0, HINGE_PRINT_Z * depth)
    plane.scale.set(width, height, 1)
    plane.renderOrder = 1
    object.add(plane)
  }
  if (model.model === 'vhs') {
    // The tape slid out to the right; the whole thing moved back by half that, so it stays centred in its space.
    const out = width * TAPE_OUT
    for (const mesh of object.children) mesh.position.x = (mesh as THREE.Mesh).material === materials.Sleeve ? -out / 2 : out / 2
    return { object, materials: Object.values(materials), textures, width: width + out, height, front: { x: -out / 2, y: 0, width, height, z: depth / 2 + lift, perMm } }
  }
  // A jewel case's front: its lid, right of the spine bar.
  const front: CaseFront =
    model.model === 'jewel' && !wide
      ? { x: ((HINGE_RIGHT + 0.5) / 2) * width, y: 0, width: (0.5 - HINGE_RIGHT) * width, height, z: depth / 2 + lift, perMm }
      : look.size === SNAP_CASE
        ? // Its cover, short of the grips; a disk's, above the card's NINTENDO.
          { x: -11.5 * perMm, y: 0, width: 148 * perMm, height, z: depth / 2 + lift, perMm }
        : look.size === GX_CASE
          ? { x: 0, y: -13.5 * perMm, width: 118 * perMm, height: 111 * perMm, z: depth / 2 + lift, perMm }
        : look.size === POCKET_CASE
          ? { x: -10 * perMm, y: 0, width: 105 * perMm, height, z: depth / 2 + lift, perMm }
        : model.model === 'disk'
          ? { x: 0, y: 6.6 * perMm, width: 76 * perMm, height: 76.8 * perMm, z: depth / 2 + lift, perMm }
          : { x: 0, y: 0, width, height, z: depth / 2 + lift, perMm }
  return { object, materials: Object.values(materials), textures, width, height, front }
}

let blankList: Promise<string[]> | undefined
let blankCount = 0
/** This build has blank tape sleeves (known once the list's in: asked for at start). */
export function hasBlankSleeves(): boolean {
  void listBlanks()
  return blankCount > 0
}
function listBlanks(): Promise<string[]> {
  blankList ??= fetch(new URL('private/vhs-blanks.json', document.baseURI).href)
    .then((r) => (r.ok ? (r.json() as Promise<string[]>) : []))
    .catch(() => [] as string[])
    .then((list) => ((blankCount = list.length), list))
  return blankList
}
/**
 * A film with no poster's tape sleeve: one of the stock blank-tape prints on Henry's box (private/vhs-blanks.json; none in
 * anyone else's build), the same one for the same title each time. Null when there are none.
 */
export async function blankSleeve(title: string): Promise<HTMLImageElement | null> {
  const list = await listBlanks()
  if (!list.length) return null
  let hash = 0
  for (const c of title) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  const img = new Image()
  img.src = new URL(`private/${list[hash % list.length]}`, document.baseURI).href
  return img.decode().then(
    () => img,
    () => null
  )
}
