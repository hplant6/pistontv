import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { loadModel } from '../background/product/scene'
import { paintBack, unpacked, type KeepCase } from './keepCase'
import { studioLit } from './studioRoom'

// The cartridge systems' cardboard boxes (Henry 2026-12-11, docs/physical-media-plan.md: the cardboard family),
// our own model since 2026-12-24, private/case-card.vtm: a tuck-flap box resized to each cover): the cover printed on the front with a little paper grain and the
// wear real card gets at its edges and corners; its sides printed in the colour the cover's art runs off its own
// right edge in (as box art wraps round), the system's name at the top and the title down the side, which is
// the edge that's seen; tucked flaps, their cut edges bare card; a back from the cover.

/** The cardboard systems, and the name printed at the top of the side. */
const SYSTEMS: Record<string, string> = {
  nes: 'NES',
  famicom: 'FAMICOM',
  snes: 'SUPER NES',
  sfc: 'SUPER FAMICOM',
  'sg-1000': 'SG-1000',
  n64: 'NINTENDO 64',
  gb: 'GAME BOY',
  gbc: 'GAME BOY COLOR',
  gba: 'GAME BOY ADVANCE',
  lynx: 'LYNX',
  // Cardboard (Henry 2026-12-12), its shape the cover art's.
  gamegear: 'GAME GEAR',
  atari7800: 'ATARI 7800',
  // (Henry 2026-12-24: out of the clamshell.)
  atari2600: 'ATARI 2600',
  atari5200: 'ATARI 5200',
  pv1000: 'PV-1000',
  supracan: "SUPER A'CAN",
  channelf: 'CHANNEL F',
  arcadia: 'ARCADIA 2001',
  laseractive: 'LASERACTIVE',
  scv: 'SUPER CASSETTE VISION',
  tic80: 'TIC-80',
  archimedes: 'ARCHIMEDES',
  atarijaguarcd: 'JAGUAR CD',
  gamate: 'GAMATE',
  gmaster: 'GAME MASTER',
  laserdisc: 'LASERDISC',
  vpinball: 'PINBALL',
  'type-x': 'TAITO TYPE X',
  pet: 'PET',
  'trs-80': 'TRS-80',
  bbcmicro: 'BBC MICRO',
  astrocde: 'ASTROCADE',
  atom: 'ACORN ATOM',
  palm: 'PALM',
  amstradcpc: 'AMSTRAD CPC',
  flash: 'FLASH',
  symbian: 'SYMBIAN',
  crvision: 'CREATIVISION',
  vsmile: 'V.SMILE',
  ti99: 'TI-99/4A',
  vmu: 'VMU',
  zx81: 'ZX81',
  moto: 'THOMSON',
  dragon32: 'DRAGON 32',
  pocketstation: 'POCKETSTATION',
  adam: 'ADAM',
  plus4: 'PLUS/4',
  oric: 'ORIC',
  sega32x: 'SEGA 32X',
  colecovision: 'COLECOVISION',
  intellivision: 'INTELLIVISION',
  odyssey2: 'ODYSSEY 2',
  gameandwatch: 'GAME & WATCH',
  pokemini: 'POKÉMON MINI',
  megaduck: 'MEGA DUCK',
  supervision: 'SUPERVISION',
  msx: 'MSX',
  msx1: 'MSX',
  msx2: 'MSX2',
  msxturbor: 'MSX TURBO R',
  x68000: 'X68000',
  fmtowns: 'FM TOWNS',
  pc88: 'PC-88',
  pc98: 'PC-98',
  apple2: 'APPLE II',
  zxspectrum: 'ZX SPECTRUM',
  apple2gs: 'APPLE IIGS',
  macintosh: 'MACINTOSH',
  atarist: 'ATARI ST',
  arduboy: 'ARDUBOY',
  gamecom: 'GAME.COM',
  vic20: 'VIC-20',
  x1: 'SHARP X1',
  atari800: 'ATARI 800',
  atarixe: 'ATARI XE',
  ngage: 'N-GAGE',
  pico8: 'PICO-8',
  wasm4: 'WASM-4',
  virtualboy: 'VIRTUAL BOY',
  wonderswancolor: 'WONDERSWAN COLOR',
  wonderswan: 'WONDERSWAN',
  vectrex: 'VECTREX',
  amiga: 'AMIGA',
  c64: 'COMMODORE 64',
  dos: 'DOS',
  jaguar: 'JAGUAR',
  atarijaguar: 'JAGUAR',
  tg16: 'TURBOGRAFX-16',
  // Not game boxes, but boxed the same way (Henry 2026-12-12).
  arcade: 'ARCADE',
  // The Arcade tab's other boards (its games carry their board, not 'arcade'): the same box, the board named.
  cps: 'CAPCOM CPS',
  mvs: 'NEO GEO',
  model2: 'SEGA MODEL 2',
  model3: 'SEGA MODEL 3',
  naomi: 'NAOMI',
  naomi2: 'NAOMI 2',
  stv: 'SEGA ST-V',
  atomiswave: 'ATOMISWAVE',
  app: 'APP'
}

export function isCardboard(platform: string): boolean {
  return platform in SYSTEMS
}

/** A game in a tall cardboard box where its system's have a plastic case, told by its cover's shape: America's early 3DO games; some PC-FX, Amiga CD32 and CDTV ones; the GX4000's with only their disk version's cover. */
export function isLongBox(platform: string, aspect: number): boolean {
  return (platform === '3do' && aspect < 0.65) || (platform === 'gx4000' && aspect < 0.9) || ((platform === 'pcfx' || platform === 'amigacd32' || platform === 'cdtv') && aspect < 0.85)
}
/** That box's depth, as a share of its height. */
export const longBoxDepth = (platform: string): number => (platform === '3do' ? 0.12 : 0.17)

// The systems' logos (white, the ES-DE Alpha theme's, as the sidebar's), printed on the side in the name's place
// (Henry 2026-12-12); the name's still printed where a system has none.
// Their SVGs' own text (fetching their URLs failed in the app), loaded as each's first wanted.
const LOGO_SVGS = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/logos/*.svg', { query: '?raw', import: 'default' })).map(([path, load]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.svg'.length),
    load
  ])
)
/** A system whose logo is filed under another name. */
const LOGO_AS: Record<string, string> = {
  atarijaguar: 'jaguar',
  arcade: 'arcade-arcade',
  cps: 'arcade-cps2',
  mvs: 'neogeo',
  model2: 'arcade-model2',
  model3: 'arcade-model3',
  naomi: 'arcade-naomi',
  naomi2: 'arcade-naomi2',
  stv: 'arcade-stv',
  atomiswave: 'arcade-atomiswave'
}
const logos = new Map<string, Promise<HTMLImageElement | null>>()

/** A system's logo, ready to print (null if it has none, or it won't load). Its SVG is sized from its viewBox
 *  first, as one with only a viewBox has no size of its own to draw at. */
export function loadCardboardLogo(platform: string): Promise<HTMLImageElement | null> {
  const name = LOGO_AS[platform] ?? platform
  const load = LOGO_SVGS[name]
  if (!load) return Promise.resolve(null)
  let logo = logos.get(name)
  if (!logo) {
    logo = load()
      .then((svg) => {
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
        const root = doc.documentElement
        const box = (root.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number)
        const w = box[2] || parseFloat(root.getAttribute('width') ?? '') || 300
        const h = box[3] || parseFloat(root.getAttribute('height') ?? '') || 100
        root.setAttribute('width', String(1024))
        root.setAttribute('height', String((1024 * h) / w))
        // A data: URL (the page's CSP allows those for images, not blob:).
        const image = new Image()
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(doc))
        return image.decode().then(() => image)
      })
      .catch(() => null)
    logos.set(name, logo)
  }
  return logo
}

const fonts = (): { display: string; body: string } => {
  const css = getComputedStyle(document.documentElement)
  return { display: css.getPropertyValue('--font-display').trim() || 'sans-serif', body: css.getPropertyValue('--font-body').trim() || 'sans-serif' }
}

/** A seeded random, so a box's wear doesn't change each time it's drawn. */
export function seeded(text: string): () => number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

/** The colour the cover's art has along its right edge (where it would wrap onto the side). */
function edgeColour(image: HTMLImageElement): [number, number, number] {
  const c = document.createElement('canvas')
  c.width = 1
  c.height = 1
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const w = image.naturalWidth
  ctx.drawImage(image, w * 0.96, 0, w * 0.04, image.naturalHeight, 0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

/** Paper grain and worn edges over a printed face: fine noise, white scuffs along the edges, heavier at the corners. */
function weather(ctx: CanvasRenderingContext2D, w: number, h: number, random: () => number, edges = true): void {
  ctx.save()
  // Grain: tiny light and dark flecks.
  for (let i = 0; i < (w * h) / 90; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'
    ctx.fillRect(random() * w, random() * h, 1 + random() * 1.5, 1 + random() * 1.5)
  }
  if (edges) {
    // Scuffs: short pale marks hugging the edges, where the print's worn through to the card.
    const along = (x0: number, y0: number, dx: number, dy: number, length: number, count: number): void => {
      for (let i = 0; i < count; i++) {
        const t = random() * length
        const inset = Math.pow(random(), 3) * 7
        ctx.fillStyle = `rgba(236,228,214,${0.12 + random() * 0.3})`
        const size = 0.6 + random() * 1.8
        ctx.fillRect(x0 + dx * t + dy * inset, y0 + dy * t + dx * inset, dx ? size * 2 : size, dy ? size * 2 : size)
      }
    }
    along(0, 0, 1, 0, w, w / 16)
    along(0, h - 3, 1, 0, w, w / 16)
    along(0, 0, 0, 1, h, h / 16)
    along(w - 3, 0, 0, 1, h, h / 16)
    // The corners: rubbed pale.
    for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26 + random() * 14)
      g.addColorStop(0, 'rgba(236,228,214,0.4)')
      g.addColorStop(1, 'rgba(236,228,214,0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - 40, cy - 40, 80, 80)
    }
  }
  ctx.restore()
}

function texture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function sheet(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  return [canvas, canvas.getContext('2d')!]
}

/** Light or dark text, whichever reads on `rgb`. */
const inkFor = ([r, g, b]: [number, number, number]): string => (0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#141414' : '#f4f1ea')

type PartName = 'Front' | 'Side' | 'Back' | 'Lid' | 'Edge' | 'Dark'
/** The box's model: its parts in mm, the front facing +z, and its baked soft shadows. */
export interface CardModel {
  parts: { name: PartName; geometry: THREE.BufferGeometry }[]
  shade: THREE.Texture | null
}
/** The model's size, and how far in from each edge nothing's stretched (its folds, flap ends and knocked corners), in mm. */
const MODEL_MM = [130, 180, 40]
const MARGIN_MM = [14, 14, 9]
/** Turned a little further than the other cases, so its slim side shows. */
export const CARD_YAW = -0.36

let cardModel: Promise<CardModel | null> | undefined
/** The cardboard box's model, loaded once (null if it isn't in this build). */
export function loadCardModel(): Promise<CardModel | null> {
  cardModel ??= (async () => {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await loadModel('private/case-card.vtm'), '')
    gltf.scene.updateMatrixWorld(true)
    const turn = new THREE.Matrix4().makeScale(1000, 1000, 1000).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2))
    const model: CardModel = { parts: [], shade: null }
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const material = mesh.material as THREE.MeshStandardMaterial
      model.shade ??= material.aoMap ?? null
      model.parts.push({ name: material.name as PartName, geometry: unpacked(mesh.geometry).applyMatrix4(mesh.matrixWorld).applyMatrix4(turn) })
    })
    return model.parts.some((p) => p.name === 'Front') ? model : null
  })().catch((err) => {
    console.warn('cardboard box model:', err)
    return null
  })
  return cardModel
}

/**
 * A part of the box at `size` (mm), `perMm` units to each: what's near an edge keeps its distance from it, only the
 * middle stretches; the print laid square on each face.
 */
function resized(source: THREE.BufferGeometry, name: PartName, size: number[], perMm: number): THREE.BufferGeometry {
  const geometry = source.clone()
  const position = geometry.attributes.position as THREE.BufferAttribute
  const normal = geometry.attributes.normal as THREE.BufferAttribute
  const uv = new Float32Array(position.count * 2)
  const at = [0, 0, 0]
  for (let i = 0; i < position.count; i++) {
    for (let a = 0; a < 3; a++) {
      const v = position.getComponent(i, a)
      const half = MODEL_MM[a] / 2
      const margin = Math.min(MARGIN_MM[a], size[a] * 0.4)
      const inner = half - MARGIN_MM[a]
      const beyond = Math.abs(v) - inner
      const to = beyond <= 0 ? (v / inner) * (size[a] / 2 - margin) : Math.sign(v) * (size[a] / 2 - margin + (beyond * margin) / MARGIN_MM[a])
      at[a] = to
      position.setComponent(i, a, to * perMm)
    }
    const [x, y, z] = [at[0] / size[0] + 0.5, at[1] / size[1] + 0.5, at[2] / size[2] + 0.5]
    // As a box's faces: each read the right way round from outside.
    uv[i * 2] = name === 'Side' ? (at[0] > 0 ? 1 - z : z) : name === 'Back' ? 1 - x : x
    uv[i * 2 + 1] = name === 'Lid' ? (normal.getY(i) > 0 ? 1 - z : z) : y
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geometry
}

/** A cartridge box's longer side, in mm (for stickers' size): a console game's about 180, a handheld's smaller. */
const LONG_SIDE_MM: Record<string, number> = { x68000: 260, fmtowns: 240, pc88: 260, pc98: 260, apple2: 230, apple2gs: 230, macintosh: 230, atarist: 230, arduboy: 125, gamecom: 160, vic20: 200, pv1000: 165, supracan: 190, channelf: 165, arcadia: 180, laseractive: 315, scv: 160, archimedes: 230, pet: 215, 'trs-80': 230, bbcmicro: 210, astrocde: 180, atom: 200, palm: 180, amstradcpc: 140, flash: 190, symbian: 180, crvision: 180, vsmile: 190, ti99: 200, vmu: 110, zx81: 110, moto: 180, dragon32: 120, pocketstation: 124, adam: 180, plus4: 180, oric: 120, gamate: 130, gmaster: 130, atari800: 230, atarixe: 200, x1: 260, amiga: 230, dos: 240, c64: 230, atari7800: 178, atari2600: 190, atari5200: 200, '3do': 270, sfc: 190, famicom: 135, fds: 130, gb: 125, gbc: 125, gba: 125, gamegear: 150, lynx: 150, wonderswancolor: 125, wonderswan: 125, ngage: 150, pico8: 125, gameandwatch: 150, pokemini: 90, megaduck: 125, supervision: 125, wasm4: 125, virtualboy: 150 }

/** A cartridge game's cardboard box, `width` × `height` × `depth`, centred on the origin, the front facing +z. */
export function makeCardboardBox(
  model: CardModel,
  image: HTMLImageElement,
  platform: string,
  title: string,
  width: number,
  height: number,
  depth: number,
  logo: HTMLImageElement | null = null,
  studio: THREE.Texture | null = null
): KeepCase {
  const random = seeded(title + platform)
  const textures: THREE.Texture[] = []
  const card = edgeColour(image)
  const cardCss = `rgb(${card.join(',')})`
  const ink = inkFor(card)
  const { display, body } = fonts()
  const H = 1024

  // The front: the cover, weathered.
  const [front, fctx] = sheet(H * (width / height), H)
  fctx.drawImage(image, 0, 0, front.width, front.height)
  weather(fctx, front.width, front.height, random)

  // The side (the right edge, and the left the same): card in the cover's edge colour, the system at the top, the title down it.
  const [side, sctx] = sheet(Math.max(64, H * (depth / height)), H)
  sctx.fillStyle = cardCss
  sctx.fillRect(0, 0, side.width, side.height)
  sctx.save()
  sctx.translate(side.width / 2, 0)
  sctx.rotate(Math.PI / 2)
  sctx.textBaseline = 'middle'
  sctx.fillStyle = ink
  const across = side.width
  let size = Math.round(across * 0.32)
  sctx.font = `${size}px ${display}`
  sctx.textAlign = 'left'
  let labelEnd: number
  if (logo) {
    // The logo, in the side's ink: no taller than half across, no longer than half the side (the title fits the rest).
    let tall = across * 0.5
    let long = (tall * logo.naturalWidth) / logo.naturalHeight
    if (long > H / 2) {
      tall *= H / 2 / long
      long = H / 2
    }
    // A fifth smaller (Henry), still starting at the top.
    tall *= 0.8
    long *= 0.8
    const [inked, ictx] = sheet(Math.ceil(long), Math.ceil(tall))
    ictx.drawImage(logo, 0, 0, inked.width, inked.height)
    ictx.globalCompositeOperation = 'source-in'
    ictx.fillStyle = ink
    ictx.fillRect(0, 0, inked.width, inked.height)
    sctx.drawImage(inked, 40, -tall / 2, long, tall)
    labelEnd = 40 + long + 50
  } else {
    const label = SYSTEMS[platform] ?? ''
    sctx.fillText(label, 40, 0)
    labelEnd = 40 + sctx.measureText(label).width + 50
  }
  size = Math.round(across * 0.4)
  sctx.font = `600 ${size}px ${body}`
  while (size > 12 && sctx.measureText(title).width > H - labelEnd - 40) sctx.font = `600 ${(size -= 2)}px ${body}`
  sctx.fillText(title, labelEnd, 0)
  sctx.restore()
  weather(sctx, side.width, side.height, random)

  // The top and bottom flaps: the same card.
  const [lid, lctx] = sheet(front.width, Math.max(64, H * (depth / height)))
  lctx.fillStyle = cardCss
  lctx.fillRect(0, 0, lid.width, lid.height)
  weather(lctx, lid.width, lid.height, random)

  // The back: the cover again, dark and soft, the title over it.
  const [back, bctx] = sheet(front.width, H)
  paintBack(bctx, image, title, 0, back.width, H)
  weather(bctx, back.width, back.height, random)

  // Coated card in the photo studio's light, with its own soft shadows.
  const printed = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, side: THREE.DoubleSide, aoMap: model.shade, ...o })
    if (studio) {
      // Print keeps its own brightness (plastic's is taken down for its shine): card hardly shines.
      const colour = material.color.clone()
      studioLit(material, studio, 1, 0.55)
      material.color.copy(colour)
    }
    return material
  }
  const lit = (canvas: HTMLCanvasElement): THREE.MeshStandardMaterial => {
    const map = texture(canvas)
    textures.push(map)
    // (A little light of its own, so the side's title reads.)
    return printed({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16 })
  }
  const frontMap = texture(front)
  textures.push(frontMap)
  // The front unlit, so the cover keeps its own colours (as every box's does); the rest lit, so the box has form.
  const materials: Record<PartName, THREE.Material> = {
    Front: new THREE.MeshBasicMaterial({ map: frontMap, side: THREE.DoubleSide }),
    Side: lit(side),
    Back: lit(back),
    Lid: lit(lid),
    // The cut edges: bare card.
    Edge: printed({ color: 0xb9ab92, roughness: 0.95 }),
    Dark: new THREE.MeshBasicMaterial({ color: 0x050505 })
  }
  const object = new THREE.Group()
  const perMm = Math.max(width, height) / (LONG_SIDE_MM[platform] ?? 180)
  const mm = [width / perMm, height / perMm, depth / perMm]
  for (const part of model.parts) object.add(new THREE.Mesh(resized(part.geometry, part.name, mm, perMm), materials[part.name]))
  return { object, materials: Object.values(materials), textures, width, height, front: { x: 0, y: 0, width, height, z: depth / 2 + perMm, perMm } }
}

/** A blank box's shape (width / height), as the system's real boxes: there's no cover to take it from. */
const BLANK_ASPECT: Record<string, number> = {
  nes: 0.71,
  famicom: 0.71,
  snes: 1.39,
  sfc: 0.55,
  'sg-1000': 0.72,
  n64: 1.38,
  gb: 0.94,
  gbc: 0.94,
  gba: 0.94,
  gamegear: 0.78,
  lynx: 0.8,
  atari7800: 0.72,
  atari2600: 0.74,
  atari5200: 0.73,
  pv1000: 0.62,
  supracan: 0.555,
  channelf: 0.74,
  arcadia: 0.75,
  // A LaserDisc's sleeve.
  laseractive: 1,
  scv: 1.3,
  tic80: 0.74,
  archimedes: 0.76,
  atarijaguarcd: 0.71,
  gamate: 0.8,
  gmaster: 0.73,
  laserdisc: 0.71,
  vpinball: 0.71,
  'type-x': 0.71,
  pet: 0.71,
  'trs-80': 0.71,
  bbcmicro: 0.71,
  astrocde: 0.72,
  atom: 0.71,
  palm: 0.8,
  amstradcpc: 0.79,
  flash: 0.72,
  symbian: 0.8,
  crvision: 0.72,
  vsmile: 0.72,
  ti99: 0.75,
  vmu: 0.8,
  zx81: 0.66,
  moto: 0.7,
  dragon32: 0.66,
  pocketstation: 1,
  adam: 0.72,
  plus4: 0.75,
  oric: 0.66,
  sega32x: 0.71,
  colecovision: 0.76,
  intellivision: 0.73,
  odyssey2: 0.73,
  gameandwatch: 1.84,
  pokemini: 1,
  megaduck: 1.28,
  supervision: 0.76,
  // ScreenScraper's covers.
  msx: 0.71,
  msx1: 0.71,
  msx2: 0.71,
  msxturbor: 0.71,
  x68000: 0.71,
  fmtowns: 0.76,
  pc88: 0.76,
  pc98: 0.76,
  apple2: 0.76,
  zxspectrum: 0.72,
  apple2gs: 0.76,
  macintosh: 0.76,
  atarist: 0.76,
  arduboy: 0.73,
  gamecom: 0.7,
  vic20: 0.73,
  x1: 0.71,
  atari800: 0.73,
  atarixe: 0.73,
  ngage: 0.74,
  // ScreenScraper's covers, 497 by 680.
  pico8: 0.73,
  wasm4: 0.73,
  virtualboy: 1.12,
  wonderswancolor: 0.72,
  wonderswan: 0.72,
  vectrex: 0.73,
  amiga: 0.78,
  c64: 0.78,
  dos: 0.78,
  jaguar: 0.72,
  atarijaguar: 0.72,
  tg16: 0.75
}
export const blankBoxAspect = (platform: string): number => BLANK_ASPECT[platform] ?? 0.72

let papers: Promise<string[]> | undefined
/**
 * A cartridge game with no cover's box front: plain black card (Henry 2026-12-12: his black texture, on his
 * box only: private/box-papers.json; one by the title, if there are more), cut to the box's shape. Null in anyone else's build.
 */
export async function blankPaper(title: string, aspect: number): Promise<HTMLImageElement | null> {
  papers ??= fetch(new URL('private/box-papers.json', document.baseURI).href)
    .then((r) => (r.ok ? (r.json() as Promise<string[]>) : []))
    .catch(() => [] as string[])
  const list = await papers
  if (!list.length) return null
  let hash = 0
  for (const c of title) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  const paper = new Image()
  paper.src = new URL(`private/${list[hash % list.length]}`, document.baseURI).href
  if (!(await paper.decode().then(() => true, () => false))) return null
  // The middle of the sheet, in the box's shape (not stretched: the fibres keep their grain).
  let h = paper.naturalHeight
  let w = h * aspect
  if (w > paper.naturalWidth) {
    w = paper.naturalWidth
    h = w / aspect
  }
  const [canvas, ctx] = sheet(Math.round(1024 * aspect), 1024)
  ctx.drawImage(paper, (paper.naturalWidth - w) / 2, (paper.naturalHeight - h) / 2, w, h, 0, 0, canvas.width, canvas.height)
  const out = new Image()
  out.src = canvas.toDataURL('image/jpeg', 0.9)
  return out.decode().then(
    () => out,
    () => null
  )
}
