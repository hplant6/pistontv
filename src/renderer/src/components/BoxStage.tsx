import { onFrontChange } from '../front'
import { outOfSight } from '../sight'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { gpuGeneration, markReleased, useGpuGeneration } from '../background/gpuRecovery'
import { pacer } from '../background/pace'
import { currentGlow, watchGlow } from './backdropGlow'
import { addWindows, isGlossy, studioLit, studioRoom } from './studioRoom'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { makeGameMedia, mediumSize } from './gameMedia'
import { type CameOn, hasMedium, mediumFor } from './gameMedium'
import { blankSleeve, CLAMSHELL_YAW, isClamshell, keepCaseFor, loadKeepCase, makeKeepCase, spinePrintFor, type KeepCase } from './keepCase'
import { withStickers } from './stickers'
import { arrival, ARRIVE_ABOVE, ARRIVE_BACK } from '../background/product/arrival'
import { blankJacket, DISC_OUT, loadRecordModel, makeRecord, WHITE_LABEL } from './recordSleeve'
import { blankBoxAspect, blankPaper, CARD_YAW, isCardboard, isLongBox, loadCardboardLogo, loadCardModel, longBoxDepth, makeCardboardBox } from './cardboardBox'
import { HANDHELD_TVS, loadTv, makeTv, tvFor, type TvKind, type TvSet } from './tvSet'
import { dealTv, eraOf, isEra, LINEUP_SPECS, type LineupTv } from './tvLineup'
import { marqueeTexture } from './marquee'
import { sceneFade } from './sceneFade'
import { loadConsole } from '../background/product/scene'
import { compileScene, uploadTextures } from '../background/compileScene'
import { PRODUCTS } from '../background/products'

// List view's box (docs/list-view-plan.md, step 4): the selected game's box in 3D, floating on the
// right as the boxes do in ES-DE's Alpha theme: the cover on the front of a black board (Henry,
// 2026-12-11: not wrapped round it), seen almost straight on, the camera a little to the side and
// above so the edges just show (facing left, towards the list). The board's shape is the cover's own proportions (an SNES box
// wide, a DVD case tall), its thickness a little more for cartridge cartons than disc cases. It
// floats and sways a touch; a new game's board takes the old one's place at once, without turning
// (Henry: smooth above all, nothing spinning as you move). One canvas, drawn at most 30 times a second (less on battery), and not at all while
// the window's hidden or a game is in front.
// The disc systems and Steam get a real keep case instead of the block (keepCase.ts, Henry 2026-12-11): its plastic
// in the system's colour, the cover printed on an insert under a clear film, a spine with the title.

/** How deep each console's box is, as a share of its height. Anything else: a medium box. */
const DEPTH: Record<string, number> = {
  // Disc cases: DVD-style keep cases and jewel cases.
  ps2: 0.24, ps3: 0.24, ps4: 0.24, xbox: 0.24, xbox360: 0.24, gamecube: 0.24, wii: 0.24, wiiu: 0.24,
  switch: 0.24, switch2: 0.24, psx: 0.24, dreamcast: 0.24, saturn: 0.26, saturnjp: 0.24, pcengine: 0.24, pcenginecd: 0.24, supergrafx: 0.24, segacd: 0.26, neogeocd: 0.24, pcfx: 0.24, '3do': 0.24, amigacd32: 0.24, cdimono1: 0.24, psp: 0.28, psvita: 0.28, nds: 0.3, n3ds: 0.3,
  // Cardboard boxes at their real depths (Henry 2026-12-24; NES, SNES, N64 and Game Boy from box protectors' sizes, the rest
  // by their kind); they were twice as deep. Then Sega's plastic clamshells.
  nes: 0.13, famicom: 0.16, fds: 0.1, 'sg-1000': 0.15, snes: 0.27, sfc: 0.16, n64: 0.27, gb: 0.2, gbc: 0.2, gba: 0.19, atari7800: 0.14, atari2600: 0.12, atari5200: 0.16, pv1000: 0.15, supracan: 0.17, channelf: 0.17, arcadia: 0.15, laseractive: 0.03, scv: 0.17, tic80: 0.16, archimedes: 0.17, atarijaguarcd: 0.17, cdtv: 0.24, gamate: 0.2, gmaster: 0.2, laserdisc: 0.17, vpinball: 0.17, 'type-x': 0.17, pet: 0.17, 'trs-80': 0.17, bbcmicro: 0.15, atom: 0.14, palm: 0.2, amstradcpc: 0.11, flash: 0.14, symbian: 0.2, crvision: 0.15, vsmile: 0.16, ti99: 0.14, vmu: 0.24, zx81: 0.15, moto: 0.15, dragon32: 0.15, pocketstation: 0.24, adam: 0.15, plus4: 0.15, oric: 0.15, astrocde: 0.16, colecovision: 0.15, intellivision: 0.15, odyssey2: 0.17, gameandwatch: 0.3, pokemini: 0.22, megaduck: 0.22, supervision: 0.17, arduboy: 0.2, gamecom: 0.17, vic20: 0.15, msx: 0.15, msx1: 0.15, msx2: 0.15, msxturbor: 0.15, x68000: 0.17, fmtowns: 0.17, pc88: 0.17, pc98: 0.17, apple2: 0.17, zxspectrum: 0.15, apple2gs: 0.17, macintosh: 0.17, atarist: 0.17, x1: 0.17, atari800: 0.17, atarixe: 0.16, ngage: 0.22, pico8: 0.16, wasm4: 0.16, virtualboy: 0.19, ngpc: 0.17, ngp: 0.17, wonderswancolor: 0.18, wonderswan: 0.18, gx4000: 0.17, vectrex: 0.15, amiga: 0.17, dos: 0.17, c64: 0.17, jaguar: 0.16, lynx: 0.17, tg16: 0.15,
  genesis: 0.32, megadrive: 0.32, megadrivejp: 0.32, mastersystem: 0.32, gamegear: 0.17, sega32x: 0.17, neogeo: 0.4, atarijaguar: 0.16, app: 0.18, arcade: 0.17,
  cps: 0.17, mvs: 0.17, racing: 0.17, model2: 0.17, model3: 0.17, naomi: 0.17, naomi2: 0.17, stv: 0.17, atomiswave: 0.17,
  // The Video tab's films and shows: a DVD case, as the disc consoles'. Music's albums: a CD's jewel case.
  media: 0.24,
  music: 0.16
}
const DEFAULT_DEPTH = 0.32

/** Almost straight on, as Alpha's, but facing left, towards the list (Henry): the right edge shows. */
const YAW = -0.2
const TILT = 0.03

interface Loaded {
  image: HTMLImageElement
  aspect: number
}

// Covers already decoded, by URL: the few around the selection, so moving through the list is instant.
const covers = new Map<string, Promise<Loaded | null>>()
/** Covers kept loaded: List preloads 11 around the cursor, Cover grid six rows (Henry 2026-12-14: snappy). */
const KEEP = 40

function loadCover(url: string): Promise<Loaded | null> {
  let found = covers.get(url)
  if (!found) {
    found = new Promise((resolve) => {
      const image = new Image()
      image.crossOrigin = 'anonymous'
      // Proportions within reason: a cover that reports a strange size can't make a sliver of a box.
      image.onload = () => {
        const aspect = image.naturalWidth / image.naturalHeight
        resolve(image.naturalWidth && image.naturalHeight ? { image, aspect: Math.min(1.9, Math.max(0.5, aspect)) } : null)
      }
      image.onerror = () => resolve(null)
      image.src = url
    })
    covers.set(url, found)
    // The oldest go first.
    while (covers.size > KEEP) covers.delete(covers.keys().next().value as string)
  }
  return found
}

/** Loads covers ahead of time (the games around the selection). */
export function preloadCovers(urls: (string | undefined)[]): void {
  for (const url of urls) if (url) void loadCover(url)
}

/** A soft dark ellipse, for the shadow under the box. */
function shadowTexture(): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.5)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

/** A handheld's contact shadow: its footprint's rectangle, dark, its edges softened (the plane's 1.25 x its
 *  footprint, so the solid part just reaches the edges). */
function footprintShadow(): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.filter = 'blur(14px)'
  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)'
  ctx.fillRect(30, 30, 196, 196)
  return new THREE.CanvasTexture(canvas)
}

interface Box {
  group: THREE.Group
  materials: THREE.Material[]
  textures: THREE.Texture[]
  /** When it came in (ms). */
  since: number
  width: number
  height: number
  /** Centred on the screen (an album, an app) rather than on the tall boxes' top line. */
  centre: boolean
  /** Its own turn, when not the stage's. */
  yaw?: number
  /** Where it stands alone (the TV scene moves it from here). */
  home?: THREE.Vector3
  /** Units to a real mm (a keep case's, a cardboard box's), and how far its front stands out. */
  perMm?: number
  front?: number
  /** Game art: Physical media: where the game's disc or floppy goes beside its case, and it, once it's in (gameMedia.ts). */
  slot?: { x: number; width: number; bottom: number; z: number; perMm: number }
  slotAsked?: boolean
  /** Physical media in List view: how far under `home` it stands (INSIDE_FLOOR). */
  drop?: number
  inside?: { object: THREE.Object3D; y: number; shown?: number; at?: number }
  /** What it shows (show's id), and for whom. */
  id?: string
  game?: { platform: string; title: string; cover?: string }
  /** Media only: turns over now and then, to show its other side. */
  turns?: boolean
  /** A new system's first case: kept out until it's known whether it stands before a TV (or this time's up). */
  hold?: number
  /** How far it's faded in, after you moved through a list (away). */
  shown?: number
  shownAt?: number
}

/** A box for a cover: its size from the cover's proportions, its depth from the console. */
/**
 * Cases that aren't a game box (Henry): an album is a square sleeve, sharp-cornered, centred on the
 * screen; an app's tile is as wide as the widest cases (an album, an N64 box: 0.8), centred too, and
 * as thick as a DVD case (Video's): its own short height would make it a wafer. Everything else: a
 * rounded case, its top on the line the tall boxes share, its thickness from its height.
 */
const SHAPES: Record<string, { round: boolean; centre: boolean; width?: number; depth?: number }> = {
  music: { round: false, centre: true },
  app: { round: true, centre: true, width: 0.8, depth: 0.24 }
}
/** The screen's middle, in the canvas's world units (the canvas's middle sits 22px below it). */
const SCREEN_MIDDLE = 0.031

function makeBox(loaded: Loaded, platform: string): Box {
  const { image, aspect } = loaded
  // As big as the space allows: 1 high, or narrower for a wide box so it fits the width.
  // A wide or square box (N64, PlayStation) no wider than 0.8: it would crowd the screen's edge.
  const shape = SHAPES[platform]
  const height = shape?.width ? shape.width / aspect : Math.min(1, 0.8 / aspect)
  const width = height * aspect
  const depth = shape?.depth ?? height * (DEPTH[platform] ?? DEFAULT_DEPTH)
  const front = new THREE.Texture(image)
  front.colorSpace = THREE.SRGBColorSpace
  front.anisotropy = 4
  front.needsUpdate = true
  const textures: THREE.Texture[] = [front]
  // The case: the cover on its faces (unlit, so it keeps its own colours), its sides and rounded
  // rim black and lit, so they catch the light a little.
  const materials: THREE.Material[] = [
    new THREE.MeshBasicMaterial({ map: front }),
    new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.45, metalness: 0 })
  ]
  const mesh = new THREE.Mesh(roundedCase(width, height, depth, shape?.round ?? true), materials)
  const shadowMap = shadowTexture()
  textures.push(shadowMap)
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false })
  materials.push(shadowMaterial)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.05, 0.12), shadowMaterial)
  shadow.position.set(0, -height / 2 - 0.1, -0.2)
  shadow.name = 'shadow'
  const group = new THREE.Group()
  group.add(shadow, mesh)
  mesh.name = 'box'
  return { group, materials, textures, since: performance.now(), width, height, centre: shape?.centre ?? false }
}

/** A disc system's game in its keep case (keepCase.ts), floating and shadowed as the plain boxes are. */
function makeKeepBox(made: ReturnType<typeof makeKeepCase>, centre = false): Box {
  const shadowMap = shadowTexture()
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false })
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(made.width * 1.05, 0.12), shadowMaterial)
  shadow.position.set(0, -made.height / 2 - 0.1, -0.2)
  shadow.name = 'shadow'
  made.object.name = 'box'
  const group = new THREE.Group()
  group.add(shadow, made.object)
  return {
    group,
    materials: [...made.materials, shadowMaterial],
    textures: [...made.textures, shadowMap],
    since: performance.now(),
    width: made.width,
    height: made.height,
    perMm: made.front?.perMm,
    front: made.front?.z,
    centre
  }
}

/**
 * A game case's shape, rounded as a DVD or PS3 case is (Henry): a rounded rectangle extruded to the
 * depth. Its faces (group 0) carry the cover, right to the edge; its sides (group 1) are black. Centred on the origin, the front facing +z.
 */
function roundedCase(width: number, height: number, depth: number, round = true): THREE.BufferGeometry {
  // No bevel: it ringed the cover with a black rim; the cover runs right to the rounded edge (Henry).
  const w = width
  const h = height
  const r = round ? Math.min(w, h) * 0.05 : 0.0001
  const shape = new THREE.Shape()
  shape.moveTo(r, 0)
  shape.lineTo(w - r, 0)
  shape.quadraticCurveTo(w, 0, w, r)
  shape.lineTo(w, h - r)
  shape.quadraticCurveTo(w, h, w - r, h)
  shape.lineTo(r, h)
  shape.quadraticCurveTo(0, h, 0, h - r)
  shape.lineTo(0, r)
  shape.quadraticCurveTo(0, 0, r, 0)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 })
  // The cover across the face: 0–1 over the shape (Extrude's own UVs are in shape units).
  const position = geometry.attributes.position
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / w, position.getY(i) / h)
  uv.needsUpdate = true
  geometry.center()
  return geometry
}

function dispose(box: Box): void {
  for (const m of box.materials) m.dispose()
  for (const t of box.textures) t.dispose()
  box.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
}

/** Game art: Screenshot: each of a game's pictures in play on the screen this long. */
const SHOT_MS = 5000
/** A game's screenshot before its clip: held this long, then faded into it (Henry 2026-12-15: it flashed by). */
const STILL_MS = 1000
const FADE_MS = 600
/** A handheld's screen coming on. */
const WAKE_MS = 700

/**
 * The still fading into the clip, as one picture any of the screens can show: drawn afresh each frame, as a
 * VideoTexture is (and so are the copies a DS's two screens make of it).
 */
class FadeTexture extends THREE.CanvasTexture {
  isVideoTexture = true
  constructor(canvas?: HTMLCanvasElement) {
    super(canvas as HTMLCanvasElement)
    this.generateMipmaps = false
    this.minFilter = THREE.LinearFilter
  }
  update(): void {
    this.needsUpdate = true
  }
}

/** The video board's picture: a still (pixel art kept sharp when `snap`), and the clip that replaces it once it plays. */
export interface BoardMedia {
  still?: string
  /** More than one: the screen steps through them (Game art: Screenshot), the first being `still`. */
  stills?: string[]
  video?: string
  snap: boolean
}

interface Props {
  /** The selected game's cover (its card's), or none. */
  cover?: string
  /** No cover: a blank case instead of none, where its system's is a DVD case (the layouts with a case). */
  blankCase?: boolean
  /** Its title, for a keep case's spine. */
  title?: string
  platform: string
  /** The game's release year: which arcade cabinet (MAME's older games, the upright). */
  year?: number
  /** The video board's picture, or none (no board). */
  media?: BoardMedia | null
  /** Put away (a list view panel's out): not drawn, the clip paused. */
  hidden?: boolean
  /** Told when the TV scene comes in or goes (the list puts its turning model away while it's in). */
  onScene?: (inScene: boolean) => void
  /** You're moving through the list: the TV and its console stay, its screen off and the game's box out of sight; each comes back for the game you stop on. */
  away?: boolean
  /** The video board on its own (Game art: Video or Screenshot): larger, in the middle of the art's place. */
  soloBoard?: boolean
  /** An arcade game's logo (ES-DE's marquee), lit in its cabinet's sign; none, the board's logo. */
  marquee?: string
  /** The TV scene without its console (Game art: Screenshot, Henry 2026-12-13): the TV or handheld alone. */
  noConsole?: boolean
  /** Henry's stickers on a game's own cover (Settings → Theme → Stickers, or the tab's Filters); a blank case's either way. */
  stickers?: boolean
  /** The TV scene even with no clip (yet): the screenshot or a dark screen, never the case alone (Henry 2026-12-13). */
  tvScene?: boolean
  /** What came in the box (gameMedia.ts): beside its case, or alone in its place. */
  inside?: Inside
  /** Cover grid: the case alone a little smaller, standing where it did, its top clear of the logo over it (Henry 2026-12-17). */
  compact?: boolean
}

export interface Inside {
  layout: 'beside' | 'alone'
  /** The game's own disc's or floppy's picture (ES-DE's physicalmedia). */
  picture?: string
  /** Whether the picture's known yet (its details are in). */
  ready: boolean
  /** What its file says it came on. */
  cameOn?: CameOn
}

/** Beside its case: how much of the case the disc or floppy covers (a share of the narrower one), and how wide the two can be. */
const INSIDE_OVERLAP = 0.4
const INSIDE_WIDTH = 0.98
const INSIDE_WIDTH_COMPACT = 0.9
/** List view: where the foot of the case and its disc, or the medium alone, stands: low, just above the count's line
 *  (about 965px down; Henry 2026-12-28, not in the middle of the screen). */
const INSIDE_FLOOR = -0.574
/** Alone: the middle of the space beside the list. */
const ALONE_X = 0.05
/** Fading in (ms): beside its case, or the box of the game you stopped on. */
const INSIDE_MS = 320
/**
 * A disc or floppy `shown` (0 to 1) of the way in: over its case, by a constant blend, so its opaque materials needn't
 * be compiled again as see-through ones; drawn after the case, for it to show through.
 */
function fadeInside(object: THREE.Object3D, shown: number): void {
  object.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return
    if (part.renderOrder < 1) part.renderOrder = 1
    for (const material of [part.material].flat() as THREE.Material[]) {
      if (material.transparent) {
        material.userData.whole ??= material.opacity
        material.opacity = material.userData.whole * shown
        continue
      }
      material.blending = shown < 1 ? THREE.CustomBlending : THREE.NormalBlending
      // By the constant's colour, not its alpha: Direct3D has no blend by that alone (the disc came in black).
      material.blendSrc = THREE.ConstantColorFactor
      material.blendDst = THREE.OneMinusConstantColorFactor
      material.blendColor.setRGB(shown, shown, shown, THREE.LinearSRGBColorSpace)
      material.blendAlpha = shown
    }
  })
}
/** Alone: how long it shows its front, its back, and takes to turn (ms). */
const TURN = { front: 6000, back: 3500, turn: 1500 }
/** How far round it is, `t` ms after it came in: still, half a turn, still, the other half. */
function turnedOver(t: number): number {
  const soft = (x: number): number => x * x * x * (x * (6 * x - 15) + 10)
  const at = t % (TURN.front + TURN.back + 2 * TURN.turn)
  if (at < TURN.front) return 0
  if (at < TURN.front + TURN.turn) return Math.PI * soft((at - TURN.front) / TURN.turn)
  const back = at - TURN.front - TURN.turn
  return back < TURN.back ? Math.PI : Math.PI * (1 + soft((back - TURN.back) / TURN.turn))
}

/** Makes room beside a case for what came in it: the two as large as fit, the disc or floppy in front at its foot, at its real size against the case. */
function layBeside(box: Box, platform: string, compact: boolean): void {
  const own = mediumFor(platform, null)
  if (!own) return
  const size = mediumSize(own.medium.model)
  // Never larger than its box, whatever that was taken to measure (a LaserDisc's cover isn't always its jacket).
  const perMm = Math.min(box.perMm ?? box.height / 190, (0.95 * Math.max(box.width, box.height)) / Math.max(...size))
  const w = size[0] * perMm
  const total = box.width + w - INSIDE_OVERLAP * Math.min(w, box.width)
  const s = Math.min(1, (compact ? INSIDE_WIDTH_COMPACT : INSIDE_WIDTH) / total)
  const x = ((box.width - total) / 2) * s
  for (const name of ['box', 'shadow']) {
    const part = box.group.getObjectByName(name)!
    part.position.x = x
    if (name === 'box') part.scale.multiplyScalar(s)
  }
  // Clear of the case's near edge as it's turned, and of its own far one.
  const z = ((box.width / 2) * Math.sin(Math.abs(box.yaw ?? YAW)) + (box.front ?? box.width * 0.08)) * s + 0.02
  box.group.getObjectByName('shadow')!.position.y = (-box.height * s) / 2 - 0.1
  box.slot = { x: ((total - w) / 2) * s, width: w * s, bottom: (-box.height * s) / 2, z, perMm: perMm * s }
  box.width = total * s
  box.height *= s
  box.centre = true
}

/** How far the canvas runs past the frame the scene is laid out in (CSS .list-box), so shadows aren't cut off. */
const BLEED = { left: 320, bottom: 38 }

// The canvas spans both pieces (CSS .list-box): the box sits right of its centre, the video board
// in front of the box's lower left, as Alpha places them. World units: 1 = 702px at the box.
const BOX_X = 0.155
/** Every box shares a tall one's right edge and top (Henry: square and wide boxes too). */
const BOX_RIGHT = BOX_X + 0.355
const BOX_TOP = 0.5
/** How much lower a film's tape and an album's record stand than the game boxes (world units; about 80px). */
const LOWERED = 0.12
/** Cover grid's case alone (compact), as a share of its size elsewhere; its bottom and right edge stay put. */
const COMPACT_CASE = 0.84
/** The stage's lights' strengths, and the floor colour bounced up (the Studio set's amber). */
const STAGE_LIGHT = { ambient: 0.25, key: 3.2, bounce: 1.4, fill: 0.6 }
/** The two-screen handhelds: their clips and stills are both screens, one over the other. */
const DUAL_SCREEN = new Set(['nds', 'n3ds'])
/** The systems whose clip plays on a flat, semi-transparent pane, not the rounded board (all of them, once it's right). */
const FLAT_BOARD = new Set(['nds'])
const FLAT_OPACITY = 0.82
/**
 * The TV scene (Henry 2026-12-12): with a clip to show, a system with a TV (tvSet's eras) pulls back to the TV
 * playing it, the case smaller, stood in front of it to the right; with none (poster only), the big case alone.
 */
/** Each TV: its width, its middle across and depth, and its turn; their feet all on the floor. */
const TV_FLOOR = -0.5
type Place = { width: number; x: number; z: number; yaw: number }
const TV: Record<Exclude<TvKind, LineupTv>, Place> = {
  flat: { width: 1.26, x: -0.03, z: -0.5, yaw: -0.12 },
  // As wide as the Hitachi on the stage, though the real set is a 12-inch portable: its picture is what's shown.
  crt70: { width: 0.94, x: -0.145, z: -0.75, yaw: -0.14 },
  // Set back (from -0.45) to make room for its console in front (Henry); to the left, so the case leaves its name clear.
  crt80: { width: 0.94, x: -0.145, z: -0.75, yaw: -0.14 },
  // Set back (from -0.52) for its console, as the Hitachi.
  crt90: { width: 0.82, x: -0.06, z: -0.75, yaw: -0.14 },
  crt00: { width: 0.94, x: -0.12, z: -0.75, yaw: -0.14 },
  cabinet: { width: 0.39, x: -0.118, z: 0.12, yaw: -0.3 },
  astrocity: { width: 0.55, x: -0.118, z: 0.12, yaw: -0.3 },
  naomicab: { width: 0.41, x: -0.118, z: 0.12, yaw: -0.34 },
  atomiscab: { width: 0.43, x: -0.118, z: 0.12, yaw: -0.34 },
  upright: { width: 0.38, x: -0.118, z: 0.12, yaw: -0.3 },
  laserdisccab: { width: 0.38, x: -0.118, z: 0.12, yaw: -0.3 },
  // Wider than it looks: its control panel stands well out before its screen.
  vewlix: { width: 0.47, x: -0.118, z: 0.08, yaw: -0.34 },
  // Its seat before it: further back, and turned to show the screen past it.
  racecab: { width: 0.505, x: -0.118, z: -0.02, yaw: -0.36 },
  guncab: { width: 0.72, x: -0.118, z: -0.02, yaw: -0.36 },
  bikecab: { width: 0.92, x: -0.118, z: -0.02, yaw: -0.36 },
  fourcab: { width: 0.51, x: -0.118, z: -0.02, yaw: -0.36 },
  cocktail: { width: 0.56, x: -0.118, z: 0, yaw: -0.42 },
  // Its picture's deep under its head: turned less than its length asks for, to keep the picture in view.
  pinball: { width: 0.345, x: -0.118, z: 0.02, yaw: -0.2 },
  mvs: { width: 0.36, x: -0.118, z: 0.12, yaw: -0.3 },
  // In front of its box, to the right, covering the box's side, facing the viewer (Henry).
  gameboy: { width: 0.4, x: 0.16, z: 0.2, yaw: -0.05 },
  gameboycolor: { width: 0.38, x: 0.16, z: 0.2, yaw: -0.05 },
  // The wide first one, 14.5 cm across, its box 12.5 cm tall.
  gba: { width: 0.8, x: 0.14, z: 0.1, yaw: -0.05 },
  nds: { width: 0.56, x: 0.2, z: 0.0, yaw: -0.05 },
  // 15% larger (Henry).
  n3ds: { width: 0.64, x: 0.2, z: 0.15, yaw: -0.05 },
  // 1.7x, then 15% back (Henry).
  gamegear: { width: 0.89, x: 0.18, z: 0.1, yaw: -0.05 },
  // About 1.5x its box's height across, as the real ones (27 cm; the box 18 cm tall; Henry's reference photo).
  lynx: { width: 0.92, x: 0.13, z: 0.1, yaw: -0.05 },
  // 13 cm across, its box 12 cm tall.
  ngpc: { width: 0.78, x: 0.13, z: 0.1, yaw: -0.05 },
  // The Color's size, a little lower; the WonderSwan Color is 13 cm across as well.
  ngp: { width: 0.78, x: 0.13, z: 0.1, yaw: -0.05 },
  wonderswan: { width: 0.8, x: 0.13, z: 0.1, yaw: -0.05 },
  wonderswanmono: { width: 0.77, x: 0.13, z: 0.1, yaw: -0.05 },
  // 8 cm across, 12 tall.
  palm: { width: 0.5, x: 0.16, z: 0.1, yaw: -0.05 },
  // 5 cm across, 8 tall.
  vmu: { width: 0.5, x: 0.16, z: 0.1, yaw: -0.05 },
  // 4 cm across, 6 tall.
  pocketstation: { width: 0.54, x: 0.16, z: 0.1, yaw: -0.05 },
  // 6 cm across, 13 tall.
  nokia3650: { width: 0.38, x: 0.18, z: 0.1, yaw: -0.05 },
  // 13 cm across too, but low.
  // 8 cm across and 13 tall, open.
  rgrotate: { width: 0.56, x: 0.075, z: 0.1, yaw: -0.05 },
  // TIC-80's: as wide as the Vita, and as long and low.
  pocketmicro: { width: 0.95, x: 0.09, z: 0.1, yaw: -0.05 },
  // 6 cm across and 7 tall, shown larger.
  pokemini: { width: 0.58, x: 0.15, z: 0.1, yaw: -0.05 },
  // 10 cm across and 16 tall.
  megaduck: { width: 0.54, x: 0.15, z: 0.1, yaw: -0.05 },
  // 12 cm across and nearly 20 tall.
  supervision: { width: 0.56, x: 0.15, z: 0.1, yaw: -0.05 },
  // 5.4 cm across and 8.6 tall, the smallest of all: shown larger.
  arduboy: { width: 0.52, x: 0.15, z: 0.1, yaw: -0.05 },
  gamecom: { width: 0.84, x: 0.16, z: 0.1, yaw: -0.05 },
  // 17 cm across, both.
  gamate: { width: 0.84, x: 0.16, z: 0.1, yaw: -0.05 },
  gmaster: { width: 0.84, x: 0.16, z: 0.1, yaw: -0.05 },
  ngage: { width: 0.86, x: 0.13, z: 0.1, yaw: -0.05 },
  // About as wide as its UMD case is tall, as the real ones (17 cm); then both 15% back (Henry).
  psp: { width: 0.95, x: 0.07, z: 0.1, yaw: -0.05 },
  // As wide as the PSP (18 cm against its 17), before its smaller case.
  psvita: { width: 0.95, x: 0.07, z: 0.1, yaw: -0.05 },
  // 24 cm with its Joy-Cons, its case 17 cm tall: the case about 0.7 of its width (Henry 2026-12-12, from a photo).
  switch: { width: 0.92, x: 0.11, z: 0.1, yaw: -0.05 },
  // 27 cm across, before the same size of case.
  switch2: { width: 0.98, x: 0.07, z: 0.1, yaw: -0.05 },
  // 30 cm across, its game's case 19 cm tall: about 1.6 times the case's height.
  steamdeck: { width: 0.98, x: 0.02, z: 0.1, yaw: -0.05 },
  // The console with its own tube: 26 cm across and 38 tall, turned a little to show its side.
  // Measured with its controller before it, so nearer than it would stand alone.
  vectrex: { width: 0.746, x: -0.112, z: -0.24, yaw: -0.2 },
  // The computer with its monitor on top, keyboard and mouse: 48 cm across, 42 tall, 56 deep; nearly straight on.
  amiga: { width: 0.93, x: -0.185, z: -0.25, yaw: 0.06 },
  // The tower beside its monitor, keyboard and mouse before them: 59 cm across, 37 tall.
  dos: { width: 0.92, x: -0.17, z: -0.25, yaw: 0.06 },
  x68000: { width: 0.98, x: -0.17, z: -0.25, yaw: 0.06 },
  // The monitor beside its tower, the keyboard before them: 54 cm across, 33 tall, 68 deep.
  fmtowns: { width: 0.92, x: -0.19, z: -0.25, yaw: 0.06 },
  // The monitor on its computer, the keyboard before them: 41 cm across, 41 tall, 67 deep, and 46 across, 46 tall.
  pc88: { width: 0.8, x: -0.18, z: -0.25, yaw: 0.06 },
  pc98: { width: 0.84, x: -0.18, z: -0.25, yaw: 0.06 },
  // The computer with its monitor on it, the drive beside: 56 cm across, 38 tall, 53 deep.
  apple2: { width: 0.87, x: -0.225, z: -0.25, yaw: 0.06 },
  // As above: 57 cm across, 37 tall, 59 deep.
  apple2gs: { width: 0.88, x: -0.225, z: -0.25, yaw: 0.06 },
  // 43 cm across with its mouse, 35 tall, 52 deep.
  macintosh: { width: 0.8, x: -0.18, z: -0.25, yaw: 0.06 },
  // 33 cm across, open.
  macbook: { width: 0.98, x: -0.16, z: -0.2, yaw: 0.06 },
  // 46 cm across with its cord, 37 tall, 51 deep.
  pet: { width: 0.82, x: -0.2, z: -0.25, yaw: 0.06 },
  // The keyboard before its monitor: 48 cm across with its cord, 30 tall, 53 deep.
  trs80: { width: 0.741, x: -0.259, z: -0.25, yaw: 0.06 },
  // 57 cm across with its mouse, 32 tall, 69 deep.
  atarist: { width: 0.83, x: -0.2, z: -0.25, yaw: 0.06 },
  // The TV on its computer, the keyboard before them: 39 cm across, 43 tall, 59 deep.
  x1: { width: 0.75, x: -0.17, z: -0.25, yaw: 0.06 }
}
/** The widescreen decades' consoles stand as the 2020s' do. */
const layoutOf = (kind: TvKind): Exclude<TvKind, LineupTv> => {
  const era = eraOf(kind)
  return era === 'wega' || era === 'c8000' ? 'flat' : era
}
/** A set's place: its own, or in its era's, as large as the room there allows (a tall one by its height), its front in line. */
const LINEUP_FRONT = -0.43
const LINEUP_TALLEST = { tube: 0.8, wide: 0.86 }
function placeOf(kind: TvKind): Place {
  if (!(kind in LINEUP_SPECS)) return TV[kind as Exclude<TvKind, LineupTv>]
  const { width, height } = LINEUP_SPECS[kind as LineupTv]
  const layout = layoutOf(kind)
  const wide = layout === 'flat'
  const scale = Math.min((wide ? TV.flat.width : 0.94) / width, (wide ? LINEUP_TALLEST.wide : LINEUP_TALLEST.tube) / height)
  return { width: width * scale, x: TV[layout].x, z: LINEUP_FRONT - 0.215 * scale, yaw: TV[layout].yaw }
}
/** The case in the TV scene: its height, where it stands (its bottom on the floor), and its extra turn. */
const TV_CASE = { height: 0.56, width: 0.44, x: 0.26, z: 0.3, yaw: -0.18 }
/** The case before each TV: its size as a share of that (Henry: 10% smaller before the Hitachi, then 15% more), and a nudge across. */
const TV_CASE_SCALE: Partial<Record<TvKind, number>> = { flat: 0.765, crt70: 0.765, crt80: 0.765, crt90: 0.765, crt00: 0.765, vectrex: 0.765, amiga: 0.69, dos: 0.62, x68000: 0.62, fmtowns: 0.62, pc88: 0.62, pc98: 0.62, apple2: 0.62, apple2gs: 0.62, macintosh: 0.62, macbook: 0.62, pet: 0.62, trs80: 0.62, atarist: 0.62, x1: 0.62, cabinet: 0.48, astrocity: 0.48, naomicab: 0.48, atomiscab: 0.48, upright: 0.48, laserdisccab: 0.48, racecab: 0.48, guncab: 0.48, bikecab: 0.48, fourcab: 0.48, pinball: 0.48, mvs: 0.48, gameboy: 1.03, gameboycolor: 1.03, gba: 1.1, nds: 0.9, n3ds: 0.9, gamegear: 1.2, lynx: 1, ngpc: 1.1, ngp: 1.1, wonderswan: 1.1, wonderswanmono: 1.1, palm: 1, nokia3650: 1, vmu: 1, pocketstation: 1, ngage: 1, rgrotate: 1, pocketmicro: 1.2, pokemini: 1, megaduck: 1, supervision: 1, arduboy: 1, gamecom: 1, gamate: 1, gmaster: 1, psp: 1.38, psvita: 1.2, switch: 1.32, switch2: 1.25, steamdeck: 1.15 }
// More turn for the case, past TV_CASE.yaw (none yet).
/** The TV-scene kinds that are a handheld itself. */
const HANDHELDS = new Set<TvKind>(['gameboy', 'gameboycolor', 'gba', 'nds', 'n3ds'])
const TV_CASE_YAW: Partial<Record<TvKind, number>> = {}
/** A system's case larger in the scene than its shape allows (a wide box is held to a tall one's width), and moved
 *  across to keep it on the stage. */
// Saturn's long box a little in from the screen's right edge (Henry: the SNES box was cut off there).
const TV_CASE_BY_SYSTEM: Record<string, { scale: number; dx: number }> = { snes: { scale: 1.3, dx: -0.11 }, saturn: { scale: 1, dx: -0.04 } }
// The case further back (behind a handheld), past TV_CASE.z; or forward, in front of a wide console's end.
const TV_CASE_DZ: Partial<Record<TvKind, number>> = { crt70: 0.1, crt80: 0.1, crt90: 0.1, crt00: 0.1, vectrex: 0.1, amiga: 0.1, dos: 0.1, x68000: 0.1, fmtowns: 0.1, pc88: 0.1, pc98: 0.1, apple2: 0.1, apple2gs: 0.1, macintosh: 0.1, macbook: 0.1, pet: 0.1, trs80: 0.1, atarist: 0.1, x1: 0.1, gameboy: -0.45, gameboycolor: -0.45, gba: -0.65, nds: -0.65, n3ds: -0.65, gamegear: -0.65, lynx: -0.65, ngpc: -0.65, ngp: -0.65, wonderswan: -0.65, wonderswanmono: -0.65, palm: -0.65, nokia3650: -0.65, vmu: -0.65, pocketstation: -0.65, ngage: -0.65, rgrotate: -0.65, pocketmicro: -0.65, pokemini: -0.65, megaduck: -0.65, supervision: -0.65, arduboy: -0.65, gamecom: -0.65, gamate: -0.65, gmaster: -0.65, psp: -0.65, psvita: -0.65, switch: -0.65, switch2: -0.65, steamdeck: -0.65 }
/** The arcade cabinets: no case in front (Henry 2026-12-13), the game's marquee lit on the cabinet instead. */
const NO_CASE = new Set<TvKind>(['cabinet', 'astrocity', 'naomicab', 'atomiscab', 'upright', 'laserdisccab', 'vewlix', 'racecab', 'guncab', 'bikecab', 'fourcab', 'cocktail', 'pinball', 'mvs'])
/** How much higher the camera looks from, in degrees, for a set whose screen lies flat (the cocktail table's). */
const LOOK_DOWN: Partial<Record<TvKind, number>> = { cocktail: 30 }
const TV_CASE_DX: Partial<Record<TvKind, number>> = { flat: 0.042, crt70: 0.11, crt80: 0.11, crt90: 0.11, crt00: 0.11, vectrex: 0.11, amiga: 0.13, dos: 0.155, x68000: 0.155, fmtowns: 0.155, pc88: 0.155, pc98: 0.155, apple2: 0.155, apple2gs: 0.155, macintosh: 0.155, macbook: 0.155, pet: 0.155, trs80: 0.155, atarist: 0.155, x1: 0.155, cabinet: 0.06, astrocity: 0.06, naomicab: 0.06, atomiscab: 0.06, upright: 0.06, laserdisccab: 0.06, racecab: 0.06, guncab: 0.06, bikecab: 0.06, fourcab: 0.06, pinball: 0.06, mvs: 0.06, gameboy: -0.52, gameboycolor: -0.52, gba: -0.68, nds: -0.5, n3ds: -0.5, gamegear: -0.72, lynx: -0.76, ngpc: -0.68, ngp: -0.68, wonderswan: -0.68, wonderswanmono: -0.68, palm: -0.6, nokia3650: -0.6, vmu: -0.6, pocketstation: -0.6, ngage: -0.74, rgrotate: -0.74, pocketmicro: -0.72, pokemini: -0.78, megaduck: -0.78, supervision: -0.78, arduboy: -0.78, gamecom: -0.76, gamate: -0.76, gmaster: -0.76, psp: -0.72, psvita: -0.72, switch: -0.75, switch2: -0.78, steamdeck: -0.8 }
/**
 * The console itself in the TV scene (Henry 2026-12-12): its backdrop model on the floor to the TV's left, at its
 * real size beside the TV (the list's turning model put away meanwhile). By the system's tab: its model (PRODUCTS),
 * its real width in cm, a turn of its own to face the viewer, and a nudge back (dz) for a deep one.
 */
const SCENE_CONSOLES: Record<string, { product: string; cm: number; yaw?: number; dz?: number; dx?: number }> = {
  // Larger than their real 26 and 28 cm, as big as the others (Henry: they read too small beside them; the NES, tall for its width, 10% back).
  nes: { product: 'nes', cm: 30.6 },
  famicom: { product: 'famicom', cm: 26.5 },
  // The whole stack, twice as tall: smaller, under the screen.
  fds: { product: 'fds', cm: 20 },
  mastersystem: { product: 'mastersystem', cm: 36.5 },
  'sg-1000': { product: 'sg-1000', cm: 32 },
  atari7800: { product: 'atari7800', cm: 32 },
  colecovision: { product: 'colecovision', cm: 35.6 },
  // 38 cm across: under that, clear of the game's case.
  intellivision: { product: 'intellivision', cm: 35.8 },
  // Nearly as deep as it's wide: smaller, or its back hides the screen.
  odyssey2: { product: 'odyssey2', cm: 33.2 },
  // Not a console on the TV, but its clips film the whole thing, so they play on the TV behind it and its own screens
  // keep their picture (Henry 2026-12-23). 11.5 cm across, shown larger so it reads.
  gameandwatch: { product: 'gameandwatch', cm: 18 },
  gx4000: { product: 'gx4000', cm: 32.5 },
  // The widest of all at 42 cm: under that, clear of the game's case.
  cdimono1: { product: 'cdimono1', cm: 36.5, dx: -0.01 },
  atari2600: { product: 'atari2600', cm: 36 },
  // The biggest of its time, with its controller before it: under its 38 cm.
  atari5200: { product: 'atari5200', cm: 32 },
  pv1000: { product: 'pv1000', cm: 30.4 },
  // 22 cm across, but deep with its pad before it.
  supracan: { product: 'supracan', cm: 25 },
  // Its hand controllers lie before it.
  channelf: { product: 'channelf', cm: 29 },
  arcadia: { product: 'arcadia', cm: 28 },
  // 42 cm across, and its games' sleeves are a LaserDisc's: smaller and to the left, clear of them.
  laseractive: { product: 'laseractive', cm: 31.5, dx: -0.05 },
  scv: { product: 'scv', cm: 26 },
  // 43 cm across, as the CD-i, its remote before it.
  cdtv: { product: 'cdtv', cm: 36 },
  // A computer all in its keyboard, 48 cm across.
  archimedes: { product: 'archimedes', cm: 36 },
  // The same, 41 cm across and 34 deep.
  bbcmicro: { product: 'bbcmicro', cm: 31.3 },
  // 38 cm across, 24 deep.
  atom: { product: 'atom', cm: 30 },
  // 57 cm across, its tape deck and all.
  amstradcpc: { product: 'amstradcpc', cm: 46 },
  crvision: { product: 'crvision', cm: 35 },
  vsmile: { product: 'vsmile', cm: 28.6 },
  ti99: { product: 'ti99', cm: 36 },
  // 17 cm across: larger than to scale, still a small one.
  zx81: { product: 'zx81', cm: 24 },
  moto: { product: 'moto', cm: 28.2 },
  dragon32: { product: 'dragon32', cm: 34 },
  // With its keyboard before it.
  adam: { product: 'adam', cm: 36 },
  plus4: { product: 'plus4', cm: 34 },
  oric: { product: 'oric', cm: 32 },
  // 39 cm across, its two hand grips before it.
  astrocde: { product: 'astrocde', cm: 31.5 },
  atarijaguarcd: { product: 'atarijaguarcd', cm: 38, dx: -0.06 },
  // Wider than the consoles: a little under its 40 cm and to the left, clear of the game's box.
  c64: { product: 'c64', cm: 34.5, dx: -0.02 },
  vic20: { product: 'vic20', cm: 34.5, dx: -0.02 },
  zxspectrum: { product: 'zxspectrum', cm: 23.3 },
  // The MSX computers, wider still (44, 41 and 42 cm): the same.
  msx: { product: 'msx1', cm: 34, dx: -0.02 },
  msx1: { product: 'msx1', cm: 34, dx: -0.02 },
  msx2: { product: 'msx2', cm: 34, dx: -0.02 },
  msxturbor: { product: 'msxturbor', cm: 34, dx: -0.02 },
  // 40 cm across: the same.
  atari800: { product: 'atari800', cm: 34, dx: -0.02 },
  // With its keyboard before it.
  atarixe: { product: 'atarixe', cm: 37, dx: -0.04 },
  genesis: { product: 'genesis', cm: 34 },
  megadrive: { product: 'megadrive', cm: 34 },
  megadrivejp: { product: 'megadrivejp', cm: 34 },
  tg16: { product: 'tg16', cm: 35.6 },
  // A tiny 14 cm, the smallest console there is: larger than to scale, still the smallest here.
  // The width is with its pad, out to the left.
  pcengine: { product: 'pcengine', cm: 29, dz: -0.05 },
  // Twice the PC Engine across, with its pad before it.
  supergrafx: { product: 'supergrafx', cm: 30 },
  // A TurboGrafx-CD game: the TurboDuo, which played them itself. Deep, so a little under its 36 cm: clear of the case.
  tgcd: { product: 'turboduo', cm: 34.5 },
  pcenginecd: { product: 'turboduo', cm: 34.5 },
  // The 90s, beside the PVM: about as big as each other too, rather than strictly to scale (the Dreamcast,
  // square, a little smaller). The Sega CD and 32X are the Genesis with them.
  // A little smaller, its wide box larger (Henry: the cartridge's box looked too small to fit it).
  // Left with its box (Henry: the box ran off the screen's right edge).
  snes: { product: 'snes', cm: 25, dx: -0.05 },
  sfc: { product: 'sfc', cm: 24.5, dx: -0.02 },
  // Stacked on the Genesis, tall: smaller, under the screen.
  segacd: { product: 'segacd', cm: 29 },
  neogeocd: { product: 'neogeocd', cm: 26.4 },
  // A tower, narrow across its front: smaller than to scale and turned to show its vented side, so it
  // doesn't hide the screen (to scale it stood nearly as tall as the PVM).
  // The width is with its pad.
  pcfx: { product: 'pcfx', cm: 14.8, yaw: 0.2, dx: -0.02 },
  '3do': { product: '3do', cm: 31 },
  amigacd32: { product: 'amigacd32', cm: 37.7 },
  sega32x: { product: 'sega32x', cm: 27 },
  // Both Jaguars: the big pad beside them (Henry), so under size, or the game's case hid it.
  jaguar: { product: 'jaguar', cm: 38, dx: -0.06 },
  // On its stand it's taller than it's wide (22 by 34 cm): smaller, clear of the screen.
  virtualboy: { product: 'virtualboy', cm: 17 },
  saturn: { product: 'saturn', cm: 29 },
  saturnjp: { product: 'saturnjp', cm: 29 },
  psx: { product: 'psx', cm: 32 },
  n64: { product: 'n64', cm: 31 },
  // Its pad before it: back a little, clear of the screen's bottom edge.
  // Its pad beside it (Henry), so the pair a little under size.
  dreamcast: { product: 'dreamcast', cm: 40, dz: -0.08, dx: -0.075 },
  // Its stick beside it (Henry): the pair a little under size, or the game's case hid the console.
  neogeo: { product: 'neogeo', cm: 44.5, dx: -0.035 },
  // Before the flat screen. The small cubes (GameCube, Wii, the Steam Machine) a little smaller than the rest.
  ps2: { product: 'ps2', cm: 30 },
  ps3: { product: 'ps3', cm: 30 },
  // Its pad beside it, so the pair a little under size.
  ps4: { product: 'ps4', cm: 43, dx: -0.07 },
  xbox: { product: 'xbox', cm: 32 },
  // Its pad beside it, so the pair a little under size.
  xbox360: { product: 'xbox360', cm: 43, dx: -0.07 },
  // Its pad beside it (Henry), so the pair a little under size.
  gamecube: { product: 'gamecube', cm: 38, dx: -0.075 },
  // Standing in its stand (the width is its clear foot's), turned to show its side.
  // With its remote.
  wii: { product: 'wii', cm: 19.5, yaw: -0.62 },
  // Deep: set back, or its front ran off the bottom of the stage (Henry: it looked sunk into the floor).
  // With its GamePad before it, wider than it is.
  // Its GamePad beside it (Henry), so the pair a little under size.
  wiiu: { product: 'wiiu', cm: 39, dz: -0.08, dx: -0.13 },
  // The Steam Machine on a desktop, the Deck on a Deck (PRODUCTS.steam picks).
  // The Machine's front is its model's +x: turned a quarter to face out. A 15 cm cube; a little larger. `cm` is across its depth, the controller beside it (Henry).
  steam: { product: 'steam', cm: 20.6, yaw: -Math.PI / 2, dx: -0.04 }
}
/** Where a TV's console stands (on the floor: its left end, so a wide one reaches towards the TV, never off the
 *  stage), its turn, and the TV's own width in cm, for scale. */
const CONSOLE_SPOT: Partial<Record<TvKind, { x: number; z: number; yaw: number; tvCm: number }>> = {
  // Larger than to scale (Henry): 50 cm to the stage's unit, the same for all the TVs.
  crt70: { x: -0.62, z: 0.22, yaw: 0.3, tvCm: 47 },
  crt80: { x: -0.62, z: 0.22, yaw: 0.3, tvCm: 47 },
  // The same scale as the Hitachi's (0.82 wide).
  crt90: { x: -0.62, z: 0.22, yaw: 0.3, tvCm: 41 },
  crt00: { x: -0.62, z: 0.22, yaw: 0.3, tvCm: 47 },
  // The same scale again (1.26 wide: 63 cm).
  flat: { x: -0.62, z: 0.22, yaw: 0.3, tvCm: 63 }
}
const BOARD = { x: -0.16, y: -0.24, z: 0.34, w: 0.73, h: 0.54, d: 0.13 }
/** The board alone: where the pair's middle is, half as big again. */
const SOLO = { x: 0.02, y: 0.0, z: 0.1, scale: 1.5 }

/** The box, in its own canvas: restarted on a fresh one after the GPU resets (sleep). */
export function BoxStage(props: Props) {
  const generation = useGpuGeneration()
  return <BoxCanvas key={generation} {...props} />
}

/** What the stage is asked to show now: the list's props, read as it draws. */
interface Live {
  stickers: boolean
  noConsole: boolean
  marquee?: string
  onScene?: (on: boolean) => void
  solo: boolean
  platform: string
  year?: number
  /** The TV its scene is round; null: the case (and board) alone. */
  tv: TvKind | null
  hidden: boolean
  away: boolean
  compact?: boolean
  /** What came in the box, where its system has one. */
  inside: Inside | null
}

function liveOf({ platform, year, media = null, hidden = false, soloBoard = false, onScene, marquee, noConsole = false, stickers = true, tvScene = false, compact = false, away = false, inside }: Props): Live {
  // The TV scene whether or not the game has a clip (yet), its screenshot or a dark screen instead, where the art asks for it
  // (tvScene) and always for the arcade cabinets: the old case-and-board scene never shows between games (Henry 2026-12-13).
  const shownInside = inside && hasMedium(platform) ? inside : null
  // (A LaserDisc's disc too, asked for: not its cabinet.)
  const era = soloBoard || shownInside ? null : tvFor(platform, year)
  return { stickers, noConsole, marquee, onScene, solo: soloBoard, platform, year, tv: era && (media || tvScene || NO_CASE.has(era)) ? era : null, hidden, away, compact, inside: shownInside }
}

interface Stage {
  canvas: HTMLCanvasElement
  /** The last console's scene, dissolving into this one's (sceneFade.ts). */
  last: HTMLCanvasElement
  set: (live: Live) => void
  show: (cover: string | undefined, platform: string, title: string, blank: boolean) => void
  showMedia: (media: BoardMedia | null) => void
  redraw: () => void
  /** Onto a tab's page: sized to it, empty, its camera's arrival to come. */
  attach: (host: HTMLElement) => void
  /** Off it: what it showed put away, its TVs and consoles kept for the next. */
  detach: () => void
  lost: () => boolean
  dispose: () => void
  /** A system's TV and console made ready ahead of its tab. */
  warm: (platform: string) => Promise<void>
}

/**
 * The stage, kept between tabs (Henry 2026-12-15: list tabs were slow to come in). Each tab made its own, so every visit
 * built the shaders again (over a second) and the room's reflections, frozen meanwhile; now the next takes it over.
 */
let spare: Stage | null = null
/** The one on the page. */
let onPage: Stage | null = null
function takeStage(): Stage {
  const kept = spare
  spare = null
  if (kept && !kept.lost()) return kept
  kept?.dispose()
  return makeStage()
}
function leaveStage(stage: Stage): void {
  stage.detach()
  // Lost to a GPU reset, or a second one (a window over a list had its own): let go.
  if (spare || stage.lost()) stage.dispose()
  else spare = stage
}
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    spare?.dispose()
    spare = null
  })
/** The systems whose TV and console it keeps: the last few tabs', so going round them all doesn't fill the GPU's memory. */
export const KEEP_SYSTEMS = 8

/** A system's TV scene made ready before its tab's opened (App's, in the background), on the stage the tabs share. */
export async function warmScene(platform: string): Promise<void> {
  if (onPage && !onPage.lost()) return onPage.warm(platform)
  spare = takeStage()
  await spare.warm(platform)
}

/** An object's geometry and pictures off the GPU (three puts them back if it's drawn again). */
function freeFromGpu(object: THREE.Object3D): void {
  object.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    for (const material of [mesh.material].flat()) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture && value !== (material as THREE.MeshStandardMaterial).envMap) value.dispose()
    }
  })
}

function BoxCanvas(props: Props) {
  const { cover, blankCase = false, title = '', platform, media = null, hidden = false, away = false, soloBoard = false, stickers = true } = props
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const live = liveOf(props)
  const liveRef = useRef(live)
  liveRef.current = live
  stage.current?.set(live)

  useEffect(() => {
    const taken = takeStage()
    taken.set(liveRef.current)
    taken.attach(host.current!)
    stage.current = onPage = taken
    return () => {
      stage.current = null
      if (onPage === taken) onPage = null
      leaveStage(taken)
    }
  }, [])
  useEffect(() => {
    for (const canvas of [stage.current!.canvas, stage.current!.last]) canvas.className = `list-box${hidden ? ' away' : ''}`
  }, [hidden])
  useEffect(() => {
    stage.current!.show(cover, platform, title, blankCase)
  }, [cover, platform, title, blankCase, stickers, props.inside?.layout, props.inside?.picture, props.inside?.ready, props.inside?.cameOn])
  useEffect(() => {
    stage.current!.showMedia(away ? null : media)
  }, [media, away])
  // The art choice changed: drawn again (a still alone doesn't redraw by itself).
  useEffect(() => {
    stage.current!.redraw()
  }, [soloBoard])

  return <div ref={host} style={{ display: 'contents' }} />
}

function makeStage(): Stage {
  let live: Live = { stickers: true, noConsole: false, solo: false, platform: '', tv: null, hidden: false, away: false, inside: null }
  const canvas = document.createElement('canvas')
  canvas.className = 'list-box'
  canvas.setAttribute('aria-hidden', 'true')
  const last = document.createElement('canvas')
  last.className = canvas.className
  last.setAttribute('aria-hidden', 'true')
  last.style.opacity = '0'
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(1)
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  // Real soft shadows in the TV scene, as the Studio set's (its VSM, radius 4).
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.VSMShadowMap
  let gone = false
  // Never carried over a GPU reset (sleep), whether or not it heard of its own loss.
  const made = gpuGeneration()
  canvas.addEventListener('webglcontextlost', () => (gone = true))
  // three drops a shader once nothing in the scene uses it, and builds it again for the next game's case: kept instead
  // (there are only so many kinds).
  const pinned = new WeakSet<object>()
  const pinPrograms = (): void => {
    for (const program of renderer.info.programs ?? []) {
      if (pinned.has(program)) continue
      pinned.add(program)
      program.usedTimes++
    }
  }
  const scene = new THREE.Scene()
  // Framed for the 930×960 the scene was laid out in; the canvas bleeds past it left and down (CSS .list-box),
  // drawn as more of the same view rather than a wider one, so nothing moves.
  const camera = new THREE.PerspectiveCamera(30, 930 / 960, 0.1, 20)
  const fitPage = (): void => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight]
    const frameW = w - BLEED.left
    const frameH = h - BLEED.bottom
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    camera.aspect = frameW / frameH
    camera.setViewOffset(frameW, frameH, -BLEED.left, 0, w, h)
  }
  // A little to the right of and above the board, looking at it: the cover faces left (towards
  // the list), its right and top edges just show.
  const rest = new THREE.Spherical().setFromVector3(new THREE.Vector3(0.22, 0.3, 2.55))
  /**
   * Where it looks from, `left` of its arrival still to go (arrival.ts): further off, then in. From higher up too,
   * coming down; only just for a TV scene (Henry 2026-12-15: all the way, the whole scene looked to turn).
   */
  let arriveAbove = 0
  let arriveBack = ARRIVE_BACK
  /** Its set's LOOK_DOWN, as far as it's in. */
  let lookDown = 0
  const placeCamera = (left: number): void => {
    camera.position.setFromSphericalCoords(rest.radius * (1 + arriveBack * left), rest.phi - THREE.MathUtils.degToRad(arriveAbove * left + lookDown), rest.theta)
    camera.lookAt(0, 0, 0)
  }
  placeCamera(0)
  // Lit as the Studio set is (its Mark's lights, Henry 2026-12-12: the objects looked pasted on): a strong
  // light from overhead, a touch right and behind; little ambient; the floor's light bounced up from
  // below; a soft fill from the front so faces still read. What bounces up is the backdrop's own light.
  scene.add(new THREE.AmbientLight(0xffffff, STAGE_LIGHT.ambient))
  const key = new THREE.DirectionalLight(0xffffff, STAGE_LIGHT.key)
  key.position.set(0.5, 3, -0.55)
  key.target.position.set(0, TV_FLOOR, 0)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 1, far: 6 })
  key.shadow.radius = 4
  key.shadow.blurSamples = 16
  key.shadow.bias = -0.0005
  scene.add(key, key.target)
  // The floor the TV and the case stand on: shows only their shadows (the Studio set's way).
  const floorMaterial = new THREE.ShadowMaterial({ opacity: 0 })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), floorMaterial)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = TV_FLOOR + 0.001
  floor.receiveShadow = true
  floor.visible = false
  scene.add(floor)
  const bounce = new THREE.HemisphereLight(0x000000, currentGlow().floor, STAGE_LIGHT.bounce)
  scene.add(bounce)
  const fill = new THREE.DirectionalLight(0xffffff, STAGE_LIGHT.fill)
  fill.position.set(0.6, 0.5, 3)
  scene.add(fill)

  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  /** When a handheld's screen began coming on (null: it isn't). */
  let wakeAt: number | null = null
  /** How much of the scene's arrival is left (1: all of it). */
  let arriveLeft = 1
  // Once a tab opened (attach), as its scene (or case) first shows.
  let arriving = arrival(calm.matches)
  let firstSeen = 0
  /** How far the arrival has faded it up. */
  let arrived = 1
  // One console's scene into another's.
  const fading = sceneFade()
  /** The new console's case is in (or it has none); and when it was asked for. */
  let caseIn = true
  let changedAt = 0
  /** All of the new scene's there (set as it's drawn). */
  let complete = false
  const showScene = ({ scene: on, picture }: { scene: number; picture: number }): void => {
    const strength = on * arrived
    canvas.style.opacity = strength < 1 ? String(strength) : ''
    last.style.opacity = String(picture)
  }
  /** Another console next: this scene as it is, kept to dissolve from. */
  const changeScene = (): void => {
    if (!canvas.isConnected || !firstSeen || live.hidden || paused || calm.matches) return
    if (fading.begin()) {
      if (last.width !== canvas.width || last.height !== canvas.height) Object.assign(last, { width: canvas.width, height: canvas.height })
      const ctx = last.getContext('2d')
      ctx?.clearRect(0, 0, last.width, last.height)
      // Drawn again just now: a WebGL canvas can only be read in the same turn.
      renderer.render(scene, camera)
      ctx?.drawImage(canvas, 0, 0)
    }
    caseIn = complete = false
    changedAt = performance.now()
    showScene(fading.step(changedAt, false))
  }
  const boxes: Box[] = []
  let wanted = ''
  /** You moved since the box was asked for: the next fades in, and the last game's isn't kept for it. */
  let moved = false
  let dirty = true

  // The keep cases' reflections: a soft studio room, made the first time one's shown.
  let room: THREE.Texture | null = null
  const roomTexture = (): THREE.Texture => {
    if (!room) {
      const pmrem = new THREE.PMREMGenerator(renderer)
      room = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
      pmrem.dispose()
    }
    return room
  }
  // The photo studio the models are lit by, in the backdrop's own light.
  let studio: THREE.Texture | null = null
  const studioTexture = (): THREE.Texture => {
    if (!studio) {
      const pmrem = new THREE.PMREMGenerator(renderer)
      studio = pmrem.fromScene(studioRoom(currentGlow()), 0.03).texture
      pmrem.dispose()
    }
    return studio
  }
  // The same with windows all round it, for glossy plastic.
  let gloss: THREE.Texture | null = null
  const glossTexture = (): THREE.Texture => {
    if (!gloss) {
      const pmrem = new THREE.PMREMGenerator(renderer)
      gloss = pmrem.fromScene(addWindows(studioRoom(currentGlow())), 0.03).texture
      pmrem.dispose()
    }
    return gloss
  }
  const unwatchGlow = watchGlow(() => {
    bounce.groundColor.set(currentGlow().floor)
    const old = studio
    studio = null
    if (old) {
      scene.traverse((o) => {
        const material = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
        if (material && 'envMap' in material && material.envMap === old) material.envMap = studioTexture()
      })
      old.dispose()
    }
    const oldGloss = gloss
    gloss = null
    if (oldGloss) {
      scene.traverse((o) => {
        const material = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
        if (material && 'envMap' in material && material.envMap === oldGloss) material.envMap = glossTexture()
      })
      oldGloss.dispose()
    }
    dirty = true
  })

  // The TVs, each loaded the first time a system wants it, hidden until the scene does.
  let disposed = false
  const tvs = new Map<TvKind, TvSet>()
  // The system whose console the scene shows: the tab's (dev: window.__sceneAs, to try one with no games here).
  const sceneSystem = (): string => (import.meta.env.DEV && (window as unknown as { __sceneAs?: string }).__sceneAs) || live.platform
  // Each system's console for the scene, loaded the first time its tab's TV is.
  const consoles = new Map<string, THREE.Object3D | null>()
  const tvLoading = new Set<TvKind>()
  const tvShadows: { dispose: () => void }[] = []
  // Dev only: the stage's scene, to look into from the console.
  if (import.meta.env.DEV) (window as unknown as { __stage: unknown }).__stage = { scene, tvs, consoles, camera, board: () => shown }
  let tv: TvSet | null = null
  // The set dealt for each era this visit, and the one for the next (loaded ahead by a warm-up).
  const visit = new Map<TvKind, TvKind>()
  const next = new Map<TvKind, TvKind>()
  const nextOf = (era: TvKind): TvKind => {
    if (!isEra(era)) return era
    // Dev: window.__tv, to see one set whatever's dealt.
    const asked = import.meta.env.DEV && (window as unknown as { __tv?: TvKind }).__tv
    if (asked && eraOf(asked) === era) return asked
    if (!next.has(era)) next.set(era, dealTv(era))
    return next.get(era)!
  }
  const setFor = (era: TvKind): TvKind => {
    if (!visit.has(era)) {
      visit.set(era, nextOf(era))
      next.delete(era)
    }
    return visit.get(era)!
  }
  /** Which sign the cabinet's marquee shows (its cabinet, board and logo). */
  let marqueeKey = ''
  let sceneWas = false
  let tvSystemWas = live.platform
  let tvMix = 0
  /**
   * An object's shaders built and its pictures put on the GPU before it's shown, a little each frame: all in its first
   * frame, they froze the page.
   */
  const prepare = async (object: THREE.Object3D): Promise<void> => {
    await compileScene(renderer, object, camera, () => disposed || gone, scene)
    pinPrograms()
    await uploadTextures(renderer, object, () => disposed || gone)
  }
  const wantTv = (kind: TvKind): Promise<void> => {
    if (tvLoading.has(kind)) return Promise.resolve()
    tvLoading.add(kind)
    return loadTv(kind).then((model) => {
      if (!model || disposed) return
      const set = makeTv(kind, model, roomTexture(), studioTexture())
      // Its footprint in its own space, before it's placed.
      const foot = new THREE.Box3().setFromObject(set.object)
      const at = placeOf(kind)
      const scale = at.width / set.width
      set.object.scale.setScalar(scale)
      set.object.position.set(at.x, TV_FLOOR - set.bottom * scale, at.z)
      set.object.rotation.y = at.yaw
      set.object.traverse((o) => (o.castShadow = true))
      // A soft shadow lying on the floor under it (the case's upright one hid behind a TV's depth).
      const handheld = HANDHELDS.has(kind)
      const shadowMap = handheld ? footprintShadow() : shadowTexture()
      // Now only the contact darkness right under it; the cast shadow comes from the key light.
      // A handheld's fits its own footprint, darker (Henry: the GBA SP's barely showed under its base, the TV's
      // size centred on its middle, which the open lid pulls back).
      const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: handheld ? 1 : 0.8 })
      const shadow = new THREE.Mesh(
        handheld
          ? new THREE.PlaneGeometry((foot.max.x - foot.min.x) * 1.25, (foot.max.z - foot.min.z) * 1.2)
          : new THREE.PlaneGeometry(set.width * 1.35, set.width * 1.1),
        shadowMaterial
      )
      shadow.rotation.x = -Math.PI / 2
      shadow.position.set(
        handheld ? (foot.min.x + foot.max.x) / 2 : 0,
        // Above the shadow-catching floor (TV_FLOOR + 0.001), which hid a handheld's (a small set's 0.002 widths fell under it).
        set.bottom + Math.max(0.002 * set.width, 0.003 / scale),
        handheld ? (foot.min.z + foot.max.z) / 2 : 0
      )
      set.object.add(shadow)
      tvShadows.push(shadowMap, shadowMaterial, shadow.geometry)
      set.object.visible = false
      scene.add(set.object)
      return prepare(set.object).then(() => {
        if (disposed) return
        tvs.set(kind, set)
        dirty = true
      })
    })
  }

  const wantConsole = (platform: string, kind: TvKind): Promise<void> => {
    const entry = SCENE_CONSOLES[platform]
    const layout = layoutOf(kind)
    const spot = CONSOLE_SPOT[layout]
    const product = entry && PRODUCTS[entry.product]
    if (!entry || !spot || !product || consoles.has(platform)) return Promise.resolve()
    consoles.set(platform, null)
    return loadConsole(product)
      .then((model) => {
        if (disposed) return
        const foot = new THREE.Box3().setFromObject(model)
        const size = foot.getSize(new THREE.Vector3())
        const scale = ((entry.cm / spot.tvCm) * TV[layout].width) / size.x
        const holder = new THREE.Group()
        model.position.set(-(foot.min.x + foot.max.x) / 2, -foot.min.y, -(foot.min.z + foot.max.z) / 2)
        holder.add(model)
        // The contact darkness under it, as a handheld's: its own footprint.
        const shadowMap = footprintShadow()
        const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false })
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.25, size.z * 1.2), shadowMaterial)
        shadow.rotation.x = -Math.PI / 2
        shadow.position.y = Math.max(0.002 * size.x, 0.003 / scale)
        holder.add(shadow)
        tvShadows.push(shadowMap, shadowMaterial, shadow.geometry)
        model.traverse((o) => {
          o.castShadow = true
          const material = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
          if (!material?.isMeshStandardMaterial || material.envMap) return
          studioLit(material, isGlossy(material) ? glossTexture() : studioTexture())
        })
        holder.scale.setScalar(scale)
        const turn = spot.yaw + (entry.yaw ?? 0)
        // Its left end at the spot: half its turned width across from it.
        const half = ((Math.abs(Math.cos(turn)) * size.x + Math.abs(Math.sin(turn)) * size.z) / 2) * scale
        holder.position.set(spot.x + half + (entry.dx ?? 0), TV_FLOOR, spot.z + (entry.dz ?? 0))
        holder.rotation.y = turn
        holder.visible = false
        scene.add(holder)
        return prepare(holder).then(() => {
          if (disposed) return
          consoles.set(platform, holder)
          dirty = true
        })
      })
      .catch((err) => console.warn(`scene console ${platform}:`, err))
  }

  /** Game art: Physical media: the shown case's disc or floppy, put beside it once its picture's known. */
  const putInside = (): void => {
    const box = boxes[0]
    const inside = live.inside
    if (!box?.slot || !box.game || box.slotAsked || box.id !== wanted || inside?.layout !== 'beside' || !inside.ready) return
    box.slotAsked = true
    const { platform, title, cover } = box.game
    const slot = box.slot
    void Promise.all([inside.picture ? loadCover(inside.picture) : null, cover ? loadCover(cover) : null]).then(async ([picture, front]) => {
      const made = await makeGameMedia(platform, title, picture?.image ?? null, front?.image ?? null, inside.cameOn, () => slot.perMm, studioTexture)
      if (!made) return
      await prepare(made.object)
      if (boxes[0] !== box) {
        for (const spent of [...made.materials, ...made.textures]) spent.dispose()
        return
      }
      box.materials.push(...made.materials)
      box.textures.push(...made.textures)
      // Wider than the room left (a floppy where a tape's usual): over the case, rather than off the edge.
      slot.x -= Math.max(0, made.width - slot.width) / 2
      box.inside = { object: made.object, y: slot.bottom + made.height / 2 }
      made.object.visible = false
      box.group.add(made.object)
      dirty = true
    })
  }

  let shownConsole: string | null = null
  const show: Stage['show'] = (url, console, title, blank) => {
    const inside = live.inside
    // Alone: the disc waits for its picture (the last one stays till then). Beside: the case comes at once, the disc once its picture's known.
    const id = `${url ?? ''}|${console}|${title}|${blank}|${live.stickers}|${inside?.layout ?? ''}|${inside?.layout === 'alone' ? `${inside.ready}|${inside.picture ?? ''}|${inside.cameOn ?? ''}` : ''}`
    if (id === wanted) return putInside()
    wanted = id
    const fades = moved
    // One board at a time (fading ones overlapped and showed through each other when moving
    // fast): the shown one stays until the new cover's ready, then they swap at once, as Alpha's
    // instant fade. No cover: none.
    const clear = (): void => {
      for (const box of boxes.splice(0)) {
        scene.remove(box.group)
        dispose(box)
      }
      dirty = true
    }
    const swap = (next: Box | null): void => {
      clear()
      caseIn = true
      if (next) {
        next.id = id
        next.game = { platform: console, title, cover: url }
        if (fades && !calm.matches) next.shown = 0
        if (live.inside?.layout === 'beside') layBeside(next, console, !!live.compact)
        // Its system has a TV and a clip may be coming: wait for it, so the case doesn't show in the poster
        // layout and then move (Henry).
        if (fresh && tvFor(console) && !live.solo && !live.inside) {
          next.hold = performance.now() + 1500
          next.group.visible = false
        }
        // A tape and a record stand lower (Henry 2026-12-14), clear of the logo top right, nearer the floor.
        const lower = console === 'music' || keepCaseFor(console)?.model === 'vhs' ? LOWERED : 0
        next.group.position.set(next.turns ? ALONE_X : BOX_RIGHT - next.width / 2, (next.centre ? SCREEN_MIDDLE : BOX_TOP - next.height / 2) - lower, 0)
        next.home = next.group.position.clone()
        if (next.slot || next.turns) next.drop = next.home.y - (INSIDE_FLOOR + next.height / 2)
        boxes.push(next)
        scene.add(next.group)
        putInside()
      }
      dirty = true
    }
    const look = keepCaseFor(console)
    // No cover: a DVD or jewel case stands empty, a DVD case's under its clear sleeve (Henry 2026-12-12); anyone else's, none.
    // A tape: in one of the stock blank sleeves.
    const blankModel = look?.model === 'keep' || look?.model === 'jewel' || look?.model === 'vhs' || look?.model === 'disk' ? look.model : null
    // (An app with no tile: its name on its floppy.)
    if (!url && !(console === 'app' && inside) && !(blank && (blankModel || console === 'music' || isCardboard(console)))) return swap(null)
    // Another system: the last one's case goes at once, not when the new cover's in (Henry: the previous scene
    // showed first); what's seen of it is its picture, dissolving (changeScene). Scrolling one list keeps the old case until the new one's ready.
    const fresh = console !== shownConsole
    if (fresh || moved) clear()
    moved = false
    shownConsole = console
    if (inside?.layout === 'alone' && hasMedium(console)) {
      if (!inside.ready) return
      void Promise.all([inside.picture ? loadCover(inside.picture) : null, url ? loadCover(url) : null]).then(async ([picture, cover]) => {
        // Nearer one another than they really are: a GameCube's a little smaller than a DVD, a LaserDisc no bigger than the space.
        const made = await makeGameMedia(console, title, picture?.image ?? null, cover?.image ?? null, inside.cameOn, ([w, h]) => Math.min(0.96, 0.86 * (Math.max(w, h) / 120) ** 0.35) / Math.max(w, h), studioTexture)
        if (!made) return wanted === id ? swap(cover ? makeBox(cover, console) : null) : undefined
        const box = { ...makeKeepBox(made, true), turns: true }
        await prepare(box.group)
        if (wanted !== id) return dispose(box)
        swap(box)
      })
      return
    }
    const turned = <T extends object>(box: T): T & { yaw?: number } => (isClamshell(console) ? { ...box, yaw: CLAMSHELL_YAW } : isCardboard(console) ? { ...box, yaw: CARD_YAW } : box)
    // Every blank case with Henry's stickers on (stickers.ts), once they're on (no "box only" on one with its disc beside it).
    const stuck = (made: KeepCase, then: (made: KeepCase) => void, noBoxes = inside?.layout !== 'beside'): void => {
      void withStickers(made, title, noBoxes).then((m) => (wanted === id ? then(m) : undefined))
    }
    // A game's own cover gets them too, a badge and its price, never a no-box sticker (Henry 2026-12-13).
    const covered = (made: KeepCase, then: (made: KeepCase) => void): void => (live.stickers ? stuck(made, then, false) : then(made))
    // An album's: a record with a white label in a worn black jacket.
    if (!url && console === 'music') {
      void Promise.all([blankJacket(title), loadRecordModel()]).then(([jacket, record]) => {
        if (wanted !== id) return
        if (!jacket || !record) return swap(null)
        stuck(makeRecord(record, jacket, title, 0.8 / (1 + DISC_OUT), studioTexture(), WHITE_LABEL), (m) => swap(makeKeepBox(m, true)))
      })
      return
    }
    if (!url && isCardboard(console)) {
      // A cartridge game's: a plain box of black paper, the system and title down its side as ever.
      const aspect = blankBoxAspect(console)
      void Promise.all([blankPaper(title, aspect), loadCardboardLogo(console), loadCardModel()]).then(([paper, logo, card]) => {
        if (wanted !== id) return
        if (!paper || !card) return swap(null)
        const height = Math.min(1, 0.8 / aspect)
        stuck(makeCardboardBox(card, paper, console, title, height * aspect, height, height * (DEPTH[console] ?? DEFAULT_DEPTH), logo, studioTexture()), (m) => swap(turned(makeKeepBox(m, SHAPES[console]?.centre ?? false))))
      })
      return
    }
    if (!url) {
      void Promise.all([loadKeepCase(look), blankModel === 'vhs' ? blankSleeve(title) : undefined]).then(([model, stock]) => {
        if (wanted !== id) return
        if (blankModel === 'vhs' && !stock) return swap(null)
        if (!model || !look) return swap(null)
        stuck(makeKeepCase(model, look, null, title, roomTexture(), stock ?? undefined, null, studioTexture()), (m) => swap(turned(makeKeepBox(m))))
      })
      return
    }
    void Promise.all([loadCover(url), look ? loadKeepCase(look) : null, isCardboard(console) ? loadCardboardLogo(console) : null, isCardboard(console) ? loadCardModel() : null]).then(async ([loaded, model, logo, card]) => {
      if (wanted !== id) return
      // A clear spine bar's print (PlayStation's, Dreamcast's), chosen by the cover.
      const print = await spinePrintFor(look, loaded?.image ?? null)
      if (wanted !== id) return
      if (!loaded) return swap(null)
      // A disc system's case when the model's here; else (anyone else's build) the plain box.
      // An album: its record, half out of its jacket, in a clear sleeve (as wide as the square sleeve was).
      // A cartridge system's cardboard box: today's size and depth, printed card.
      if (card) {
        const height = Math.min(1, 0.8 / loaded.aspect)
        return covered(makeCardboardBox(card, loaded.image, console, title, height * loaded.aspect, height, height * (DEPTH[console] ?? DEFAULT_DEPTH), logo, studioTexture()), (m) => swap(turned(makeKeepBox(m, SHAPES[console]?.centre ?? false))))
      }
      if (isLongBox(console, loaded.aspect)) {
        const [longBox, longLogo] = await Promise.all([loadCardModel(), loadCardboardLogo(console)])
        if (wanted !== id) return
        if (longBox) return covered(makeCardboardBox(longBox, loaded.image, console, title, loaded.aspect, 1, longBoxDepth(console), longLogo, studioTexture()), (m) => swap({ ...makeKeepBox(m), yaw: CARD_YAW }))
      }
      if (console === 'music') {
        const record = await loadRecordModel()
        if (wanted !== id) return
        return swap(record ? makeKeepBox(makeRecord(record, loaded.image, title, 0.8 / (1 + DISC_OUT), studioTexture()), true) : makeBox(loaded, console))
      }
      if (!look || !model) return swap(makeBox(loaded, console))
      const made = makeKeepCase(model, look, loaded.image, title, roomTexture(), undefined, print, studioTexture())
      // Games' cases only: a film's tape sleeve stays as printed.
      if (look.model === 'vhs') return swap(makeKeepBox(made))
      covered(made, (m) => swap(turned(makeKeepBox(m))))
    })
  }

  // The video board: a rounded case like the box (Henry: flat page panels couldn't round its
  // corners), the still on its front until the clip plays, then the clip (a VideoTexture of a
  // muted, looping <video> kept off the page).
  const clip = document.createElement('video')
  clip.muted = true
  clip.loop = true
  clip.playsInline = true
  clip.crossOrigin = 'anonymous'
  type Board = { group: THREE.Group; face: THREE.MeshBasicMaterial; side: THREE.Material; geometry: THREE.BufferGeometry; textures: THREE.Texture[] }
  // The board shown, and the next one, built but kept out of sight until it has a picture (so
  // the board never shows blank while the cursor moves).
  let board: Board | null = null
  let shown: Board | null = null
  let boardWanted = ''
  const drop = (b: Board | null): void => {
    if (!b) return
    scene.remove(b.group)
    b.geometry.dispose()
    b.face.dispose()
    b.side.dispose()
    for (const t of b.textures) t.dispose()
  }
  const dropBoard = (): void => {
    if (board !== shown) drop(board)
    drop(shown)
    board = shown = null
  }
  const setFace = (texture: THREE.Texture, snap: boolean, w: number, h: number): void => {
    if (!board) return
    texture.colorSpace = THREE.SRGBColorSpace
    // A DS's clip or still with both screens stacked (taller than wide): only the top screen shown (Henry), as
    // the Cathode theme did; the board's 4:3 is the top screen's own shape.
    if (DUAL_SCREEN.has(live.platform) && h > w) {
      texture.repeat.set(1, 0.5)
      texture.offset.set(0, 0.5)
    }
    if (snap) texture.magFilter = THREE.NearestFilter
    board.textures.push(texture)
    board.face.map = texture
    board.face.color.set(0xffffff)
    board.face.needsUpdate = true
    // Its first picture: it takes the shown board's place.
    if (shown !== board) {
      drop(shown)
      shown = board
      board.group.visible = true
    }
    dirty = true
  }
  let clipFor = ''
  // Game art: Screenshot's slideshow: the next picture every SHOT_MS.
  let stepping: ReturnType<typeof setInterval> | undefined
  /** When the clip may start: once its game's still has had its time (Infinity: still waiting for the still). */
  let clipFrom = 0
  const playClip = (): void => {
    if (clip.getAttribute('src') && performance.now() >= clipFrom) void clip.play().catch(() => undefined)
  }
  let fade: { still: HTMLImageElement; canvas: HTMLCanvasElement; start: number } | null = null
  const toClip = (): void => {
    fade = null
    const was = board?.face.map
    const video = new THREE.VideoTexture(clip)
    // Its frame now, not from the next one on: a blank frame flashed between the still and the clip.
    if (clip.readyState >= 2) video.needsUpdate = true
    setFace(video, false, clip.videoWidth, clip.videoHeight)
    if (board && was) {
      was.dispose()
      board.textures = board.textures.filter((t) => t !== was)
    }
  }
  /** The fade's next picture: the clip, the still over it going. */
  const drawFade = (now: number): void => {
    if (!fade) return
    const { still, canvas: c, start } = fade
    const t = Math.min(1, (now - start) / FADE_MS)
    if (t >= 1) return toClip()
    const ctx = c.getContext('2d')!
    const gone = t * t * (3 - 2 * t)
    // Each where it's shown on its own: a screen that letterboxes keeps both at their own proportions, the rest of it
    // clear (the glass as it is); one that doesn't fills with each.
    const place = (w: number, h: number): [number, number, number, number] => {
      if (!tv?.screenAspect) return [0, 0, c.width, c.height]
      const k = Math.min(c.width / w, c.height / h)
      return [(c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k]
    }
    const clipAt = place(clip.videoWidth, clip.videoHeight)
    const stillAt = place(still.naturalWidth, still.naturalHeight)
    ctx.clearRect(0, 0, c.width, c.height)
    // Beside the still the clip comes up as the still goes; under it, it's whole, so the two never dim between them.
    ctx.globalAlpha = gone
    ctx.drawImage(clip, ...clipAt)
    ctx.save()
    ctx.beginPath()
    ctx.rect(...stillAt)
    ctx.clip()
    ctx.globalAlpha = 1
    ctx.drawImage(clip, ...clipAt)
    ctx.restore()
    ctx.globalAlpha = 1 - gone
    ctx.drawImage(still, ...stillAt)
  }
  const onPlaying = (): void => {
    if (!board || fade || clipFor !== boardWanted || board.face.map instanceof THREE.VideoTexture) return
    const still = board.face.map?.image as HTMLImageElement | undefined
    if (!still?.naturalWidth || !clip.videoWidth || calm.matches) return toClip()
    // As sharp as the sharper of the two, in the shape of the screen (a letterboxing one) or else the clip.
    const width = Math.min(1280, Math.max(clip.videoWidth, still.naturalWidth))
    const c = document.createElement('canvas')
    c.width = width
    c.height = Math.round(width / (tv?.screenAspect ?? clip.videoWidth / clip.videoHeight))
    fade = { still, canvas: c, start: performance.now() }
    drawFade(fade.start)
    setFace(new FadeTexture(c), false, c.width, c.height)
  }
  clip.addEventListener('playing', onPlaying)
  const showMedia: Stage['showMedia'] = (next) => {
    const id = next ? `${next.still ?? ''}|${next.video ?? ''}` : ''
    if (id === boardWanted) return
    boardWanted = id
    fade = null
    clearInterval(stepping)
    // The one waiting for a picture goes; the shown one stays until the new one has its own, but black (Henry):
    // the last game's clip mustn't linger while the list scrolls on.
    if (board && board !== shown) drop(board)
    board = null
    if (shown?.face.map) {
      shown.face.map = null
      shown.face.color.set(0x000000)
      shown.face.needsUpdate = true
      dirty = true
    }
    clip.pause()
    clip.removeAttribute('src')
    if (!next || (!next.still && !next.video)) {
      dropBoard()
      return void (dirty = true)
    }
    // A flat, see-through pane, square-cornered (Henry: trying it on the DS first); else the rounded board.
    const flat = FLAT_BOARD.has(live.platform)
    const face = new THREE.MeshBasicMaterial(flat ? { color: 0x000000, transparent: true, opacity: FLAT_OPACITY, depthWrite: false } : { color: 0x000000 })
    const side = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.45, metalness: 0 })
    const geometry = flat ? new THREE.PlaneGeometry(BOARD.w, BOARD.h) : roundedCase(BOARD.w, BOARD.h, BOARD.d)
    const mesh = new THREE.Mesh(geometry, flat ? face : [face, side])
    if (flat) mesh.renderOrder = 4
    const group = new THREE.Group()
    group.add(mesh)
    group.position.set(BOARD.x, BOARD.y, BOARD.z)
    group.rotation.set(TILT, YAW, 0)
    group.visible = false
    board = { group, face, side, geometry, textures: [] }
    scene.add(group)
    if (next.still) {
      void loadCover(next.still).then((loaded) => {
        if (boardWanted !== id || !board) return
        clipFrom = loaded ? performance.now() + STILL_MS : 0
        if (!loaded) return playClip()
        // Not over the clip if that's already playing.
        if (board.face.map instanceof THREE.VideoTexture) return
        const texture = new THREE.Texture(loaded.image)
        texture.needsUpdate = true
        setFace(texture, next.snap, loaded.image.naturalWidth, loaded.image.naturalHeight)
      })
    }
    const stills = next.stills
    if (stills && stills.length > 1) {
      let at = 0
      stepping = setInterval(() => {
        at = (at + 1) % stills.length
        void loadCover(stills[at]).then((loaded) => {
          if (!loaded || boardWanted !== id || !board || board !== shown) return
          const was = board.face.map
          const texture = new THREE.Texture(loaded.image)
          texture.needsUpdate = true
          setFace(texture, next.snap, loaded.image.naturalWidth, loaded.image.naturalHeight)
          // The last one's freed: the board would otherwise hold every picture it had shown.
          if (was && was !== texture) {
            was.dispose()
            board.textures = board.textures.filter((t) => t !== was)
          }
        })
      }, SHOT_MS)
    }
    if (next.video) {
      clipFor = id
      // Loaded now, started once its still has had its second, so its opening isn't missed under it.
      clipFrom = next.still ? Infinity : 0
      clip.preload = 'auto'
      clip.src = next.video
      if (!live.hidden && !paused) playClip()
    }
  }

  const due = pacer(30)
  let frame = 0
  let paused = outOfSight()
  const draw = (now: number): void => {
    frame = requestAnimationFrame(draw)
    // Put away (a panel out): the clip waits too; back, it plays on.
    if (live.hidden) {
      fading.reset()
      arrived = 1
      showScene({ scene: 1, picture: 0 })
      if (!clip.paused) clip.pause()
      return
    }
    if (!paused && clip.paused) playClip()
    // Every frame, however often the scene itself is drawn.
    if (!paused && fading.active()) showScene(fading.step(now, complete))
    if (paused || !due(now)) return
    const moving = !calm.matches
    let animating = false
    // The TV scene coming in or going: eased, quickly (at once with reduced motion).
    const kind = live.tv && setFor(live.tv)
    // The system's TV loads as its tab opens, not only once a game with a clip comes up (the first may have none).
    const base = live.solo ? null : tvFor(live.platform, live.year)
    const era = base && setFor(base)
    if (era) void wantTv(era)
    if (kind) void wantTv(kind)
    // On the Arcade tab, every cabinet from the start: none is waited for when the list moves between eras and boards.
    if (era && NO_CASE.has(era)) for (const cabinet of NO_CASE) void wantTv(cabinet)
    if (era) void wantConsole(sceneSystem(), era)
    // The set changes only once the scene's out (or straight away when it isn't in).
    // Another system (a tab changed) wanting another TV, or none: the old one goes at once rather than fading
    // out first. The same system's art choice changing still eases it out.
    const tvSystem = live.platform
    if (tv && tv.kind !== kind && tvSystem !== tvSystemWas) {
      tv.object.visible = false
      tv = null
      tvMix = 0
      dirty = true
    }
    tvSystemWas = tvSystem
    // One cabinet for another (an older game, a newer one): straight across, the scene staying in.
    if (tv && kind && tv.kind !== kind && NO_CASE.has(tv.kind) && NO_CASE.has(kind) && tvs.has(kind)) {
      tv.object.visible = false
      tv = tvs.get(kind)!
      dirty = true
    }
    if (kind && tvs.has(kind) && (tvMix === 0 || !tv)) tv = tvs.get(kind)!
    const tvWant = kind && tv?.kind === kind ? 1 : 0
    if (tvMix !== tvWant) {
      // (Behind the last scene's picture, straight to where it ends up.)
      tvMix = moving && !fading.waiting() ? Math.max(0, Math.min(1, tvMix + (tvWant ? 0.09 : -0.09))) : tvWant
      animating = true
    }
    // A held case: straight into the TV scene once its TV's in, or out as it is when the clip doesn't come.
    let holding = false
    for (const box of boxes) {
      if (box.hold === undefined) continue
      if (tvWant) tvMix = 1
      // Its TV still loading (the first time): a while longer.
      const loading = kind !== null && tvLoading.has(kind) && now < box.hold + 2500
      if (tvWant || (now > box.hold && !loading)) {
        box.hold = undefined
        box.group.visible = true
      } else holding = true
      animating = true
    }
    const ease = tvMix * tvMix * (3 - 2 * tvMix)
    const down = (LOOK_DOWN[layoutOf(tv?.kind ?? 'flat')] ?? 0) * ease
    if (down !== lookDown) {
      lookDown = down
      placeCamera(arriving.done() ? 0 : arriveLeft)
      dirty = true
    }
    for (const box of [...boxes]) {
      const mesh = box.group.getObjectByName('box')!
      const shadow = box.group.getObjectByName('shadow')!
      // Floating: a slow bob and a gentle sway, the shadow under it growing as it sinks; still in the TV scene,
      // where it stands on the floor (Henry).
      const bob = moving ? Math.sin(now / 1300) * 0.018 * (1 - ease) : 0
      const sway = moving ? Math.sin(now / 2600) * 0.025 * (1 - ease) : 0
      mesh.position.y = bob
      const over = box.turns && moving ? turnedOver(now - box.since) : 0
      mesh.rotation.set(TILT, over + (box.yaw ?? YAW) + (TV_CASE.yaw + (TV_CASE_YAW[layoutOf(tv?.kind ?? 'flat')] ?? 0)) * ease + sway, 0)
      // In the TV scene: smaller, in front of the TV to the right, its bottom on the floor.
      if (box.home) {
        // As tall as a tall case, no wider than one (a wide box, an SNES's, smaller).
        const size = Math.min(TV_CASE.height / box.height, TV_CASE.width / box.width) * (TV_CASE_SCALE[layoutOf(tv?.kind ?? 'flat')] ?? 1) * (TV_CASE_BY_SYSTEM[live.platform]?.scale ?? 1)
        // An arcade cabinet: the case shrinks away as it comes in.
        const gone = NO_CASE.has(tv?.kind ?? 'flat') ? ease : 0
        // Cover grid: the case alone smaller (compact), from its bottom right corner.
        const s = live.compact ? COMPACT_CASE : 1
        const hx = box.home.x + (box.width * (1 - s)) / 2
        const hy = box.home.y - (box.height * (1 - s)) / 2 - (live.compact ? 0 : (box.drop ?? 0))
        const k = (s + (size - s) * ease) * (1 - gone)
        box.group.scale.setScalar(Math.max(k, 1e-4))
        if (gone > 0.999) box.group.visible = false
        else if (box.hold === undefined) box.group.visible = true
        box.group.position.set(
          hx + (TV_CASE.x + (TV_CASE_DX[layoutOf(tv?.kind ?? 'flat')] ?? 0) + (TV_CASE_BY_SYSTEM[live.platform]?.dx ?? 0) - hx) * ease,
          hy + (TV_FLOOR + (box.height * size) / 2 - hy) * ease,
          box.home.z + (TV_CASE.z + (TV_CASE_DZ[layoutOf(tv?.kind ?? 'flat')] ?? 0) - box.home.z) * ease
        )
      }
      shadow.scale.set(1 - bob * 4, 1, 1)
      if (box.inside && box.slot) {
        // Fading in where it goes (Henry 2026-12-28: no growing or sliding out); floating a little out of step with its case.
        // Timed by the frames drawn, not the clock: its first can take long enough to draw to miss the fade.
        const step = Math.min(40, now - (box.inside.at ?? now))
        box.inside.at = now
        const t = moving ? Math.min(1, (box.inside.shown ?? 0) + step / INSIDE_MS) : 1
        const { object, y } = box.inside
        object.visible = true
        if (box.inside.shown !== t) {
          box.inside.shown = t
          // Never quite 0: three.js takes a constant of 0 as set already, leaving the last disc's (a flash of this one, whole).
          fadeInside(object, Math.max(0.004, t * t * (3 - 2 * t)))
        }
        object.position.set(box.slot.x, y + (moving ? Math.sin(now / 1300 - 0.7) * 0.014 : 0), box.slot.z)
        object.rotation.set(TILT, YAW * 0.7 + (moving ? Math.sin(now / 2600 - 0.7) * 0.05 : 0), 0)
      }
      if (!box.group.userData.casts) {
        mesh.traverse((o) => (o.castShadow = true))
        box.group.userData.casts = true
      }
      if (live.away) box.group.visible = false
      else if (box.shown !== undefined && box.shown < 1 && box.group.visible) {
        // By the frames drawn, as its disc's.
        const step = Math.min(40, now - (box.shownAt ?? now))
        box.shownAt = now
        box.shown = Math.min(1, box.shown + step / INSIDE_MS)
        for (const part of [mesh, shadow]) fadeInside(part, Math.max(0.004, box.shown * box.shown * (3 - 2 * box.shown)))
      }
      if (moving && !live.away) animating = true
    }
    if (fade) {
      drawFade(now)
      animating = true
    }
    // The board where it belongs: beside the box, or alone in the middle, larger.
    if (shown) {
      const solo = live.solo
      shown.group.position.set(solo ? SOLO.x : BOARD.x, solo ? SOLO.y : BOARD.y, solo ? SOLO.z : BOARD.z)
      shown.group.scale.setScalar(solo ? SOLO.scale : 1)
    }
    // The TV: in when the scene's more than half in; the board's picture on its screen, the board itself away.
    for (const set of tvs.values()) if (set !== tv) set.object.visible = false
    if (tv) {
      tv.object.visible = ease > 0.5
      const map = ease > 0.5 ? (shown?.face.map ?? null) : null
      if (map !== tv.picture.material.map) {
        // A handheld's first picture: its screen comes on with it.
        const first = map && !tv.picture.material.map && HANDHELD_TVS.has(tv.kind) && !calm.matches
        if (first) wakeAt = now
        else if (!map) wakeAt = null
        tv.picture.material.map = map
        if (wakeAt === null) tv.light(map ? 1 : 0)
        if (tv.idle) tv.picture.visible = !!map
        // Clear round the pictures while they fade (drawFade).
        tv.picture.material.transparent = map instanceof FadeTexture
        tv.picture.material.needsUpdate = true
        const image = map?.image as (HTMLVideoElement & HTMLImageElement) | undefined
        const w = image?.videoWidth || image?.naturalWidth || image?.width
        const h = image?.videoHeight || image?.naturalHeight || image?.height
        if (w && h) tv.fit(w / h)
      }
      if (wakeAt !== null) {
        // It arrives dark: on once the scene has faded in, and the still's second counted from then.
        if (!arriving.done() && arriveLeft > 0.5) {
          wakeAt = now
          if (Number.isFinite(clipFrom) && clipFrom > now) clipFrom = now + WAKE_MS + STILL_MS
        }
        const t = Math.min(1, (now - wakeAt) / WAKE_MS)
        tv.light(t * t * (3 - 2 * t))
        if (t >= 1) wakeAt = null
        animating = true
      }
    }
    // The board on its own only when it's asked for (Game art: Video), or where there's no TV for it: a system with
    // a TV shows its clip on the TV, never the old case-and-board scene while the TV comes in (Henry 2026-12-13).
    if (shown) shown.group.visible = ease <= 0.5 && !holding && (live.solo || !tvFor(live.platform, live.year))
    // An arcade cabinet's sign: the game's marquee, drawn once it changes (the cabinet's own until then).
    if (tv?.marquee) {
      const want = `${tv.kind}|${live.platform}|${live.marquee ?? ''}`
      if (want !== marqueeKey) {
        marqueeKey = want
        const sign = tv.marquee
        const own = live.marquee ? null : tv.ownSign
        void (own ? Promise.resolve(own) : marqueeTexture(live.marquee, live.platform, tv.marqueeAspect)).then((texture) => {
          if (marqueeKey !== want) return own ? undefined : texture.dispose()
          sign.map?.dispose()
          sign.map = texture
          sign.color.set(0xffffff)
          sign.needsUpdate = true
          dirty = true
        })
      }
    }
    // Its console beside it, with it.
    for (const [platform, holder] of consoles) {
      const was = holder?.visible
      if (holder) holder.visible = !!tv && tv.object.visible && platform === sceneSystem() && !live.noConsole
      if (holder && holder.visible !== was) dirty = true
    }
    const sceneIn = !!tv && tv.object.visible
    if (sceneIn !== sceneWas) {
      sceneWas = sceneIn
      live.onScene?.(sceneIn)
    }
    floor.visible = ease > 0
    floorMaterial.opacity = 0.55 * ease
    // The still's second counts from when it can be seen: not while its TV's still loading, as a tab opens.
    if (Number.isFinite(clipFrom) && clipFrom > now && !sceneIn && !shown?.group.visible) clipFrom = now + STILL_MS
    // The camera comes in on it once there's something to see; its console, if it's still loading, waited for a moment
    // so it comes in with the rest.
    if (!arriving.done()) {
      const seen = sceneIn || !!shown?.group.visible || boxes.some((b) => b.group.visible && b.hold === undefined)
      if (seen && !firstSeen) {
        firstSeen = now
        // A scene: a quarter of the tilt, half as far (Henry).
        arriveAbove = sceneIn ? ARRIVE_ABOVE / 4 : ARRIVE_ABOVE
        arriveBack = sceneIn ? ARRIVE_BACK / 2 : ARRIVE_BACK
      }
      const consoleDue = sceneIn && !live.noConsole && consoles.get(sceneSystem()) === null && now < firstSeen + 700
      const left = arriving.step(now, !seen || consoleDue)
      placeCamera(left)
      arriveLeft = left
      // Faded up with its first steps: often the page is all in by now, and it popped. By its progress, not the
      // clock: a scene's first frame can take long enough to draw to miss a timed fade.
      arrived = Math.min(1, (1 - left) * 2)
      if (!fading.active()) showScene({ scene: 1, picture: 0 })
      animating = true
    }
    // A clip playing: every frame drawn (its texture updates as it plays).
    if (board?.face.map instanceof THREE.VideoTexture && !clip.paused) animating = true
    if (!animating && !dirty && !fading.waiting()) return
    dirty = false
    renderer.render(scene, camera)
    pinPrograms()
    // Now drawn: whether that was all of the new console's scene. Its case, its console and its screen's picture are
    // each waited for, but only so long.
    if (fading.waiting()) {
      const late = now - changedAt
      const something = sceneIn || !!shown?.group.visible || boxes.some((b) => b.group.visible && b.hold === undefined)
      const consoleDue = sceneIn && !live.noConsole && consoles.get(sceneSystem()) === null
      const pictureDue = !!board && board !== shown
      complete = something && (caseIn || late > 900) && (!consoleDue || late > 900) && (!pictureDue || late > 500)
    }
  }

  // Not while the window's hidden or a game is in front of it.
  const pause = (): void => {
    paused = true
    clip.pause()
    // Halfway into another console's scene: straight there, not left part faded.
    if (fading.active()) {
      fading.reset()
      showScene({ scene: 1, picture: 0 })
    }
  }
  let stopFront = (): void => undefined
  const resume = (): void => {
    paused = outOfSight()
    dirty = true
    if (!paused && !live.hidden) playClip()
  }

  /** The last systems' TVs and consoles kept (the one just shown last in line), the oldest let go. */
  const trim = (): void => {
    const platform = sceneSystem()
    const last = consoles.get(platform)
    if (last) {
      consoles.delete(platform)
      consoles.set(platform, last)
    }
    if (tv) {
      tvs.delete(tv.kind)
      tvs.set(tv.kind, tv)
    }
    for (const [system, holder] of [...consoles].slice(0, -KEEP_SYSTEMS)) {
      if (!holder) continue
      scene.remove(holder)
      freeFromGpu(holder)
      consoles.delete(system)
    }
    for (const [kind, set] of [...tvs].slice(0, -KEEP_SYSTEMS)) {
      scene.remove(set.object)
      freeFromGpu(set.object)
      set.dispose()
      tvs.delete(kind)
      tvLoading.delete(kind)
      if (set.marquee) marqueeKey = ''
    }
  }

  const emptyCases = (): void => {
    wanted = ''
    shownConsole = null
    for (const box of boxes.splice(0)) {
      scene.remove(box.group)
      dispose(box)
    }
  }
  const warm = async (platform: string): Promise<void> => {
    const era = tvFor(platform)
    if (!era) return
    const kind = nextOf(era)
    await Promise.all([...(NO_CASE.has(kind) ? [...NO_CASE] : [kind]).map(wantTv), wantConsole(platform, kind)])
    // Its case too, a blank one: as many shaders again.
    if (!canvas.isConnected && !NO_CASE.has(kind)) {
      show(undefined, platform, 'Warm', true)
      for (let i = 0; i < 40 && !boxes.length && !canvas.isConnected; i++) await new Promise((resolve) => setTimeout(resolve, 50))
      if (boxes[0] && !canvas.isConnected) await prepare(boxes[0].group)
    }
    // Its screen with a picture on, as it is and as it fades (they're shaders of their own).
    const set = tvs.get(kind)
    if (set && set !== tv && !canvas.isConnected) {
      const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1)
      for (const transparent of [true, false]) {
        Object.assign(set.picture.material, { map: blank, transparent, needsUpdate: true })
        await prepare(set.picture)
      }
      if (set.picture.material.map === blank) Object.assign(set.picture.material, { map: null, needsUpdate: true })
      blank.dispose()
    }
    // Drawn once unseen while no tab has the stage: the driver finishes a shader only as it's first used.
    if (canvas.isConnected || disposed || gone) return
    const shown = [tvs.get(kind)?.object, consoles.get(platform), boxes[0]?.group].filter((o) => !!o)
    for (const o of shown) o.visible = true
    floor.visible = true
    renderer.render(scene, camera)
    pinPrograms()
    for (const o of shown) o.visible = false
    emptyCases()
    renderer.clear()
  }

  const attach = (host: HTMLElement): void => {
    // A warming one's blank case, if it was caught at it.
    emptyCases()
    // Another of its era's sets each time a tab's opened (Henry 2026-12-28).
    visit.clear()
    host.append(canvas, last)
    fading.reset()
    arrived = 1
    showScene({ scene: 1, picture: 0 })
    fitPage()
    placeCamera(0)
    arriving = arrival(calm.matches)
    firstSeen = 0
    tvSystemWas = live.platform
    paused = outOfSight()
    dirty = true
    window.addEventListener('blur', pause)
    window.addEventListener('focus', resume)
    document.addEventListener('visibilitychange', resume)
    // Steam's menu can take the screen, and gamescope give it back, without the window's focus changing.
    stopFront = onFrontChange((front) => (front ? resume() : pause()))
    frame = requestAnimationFrame(draw)
  }
  const detach = (): void => {
    cancelAnimationFrame(frame)
    window.removeEventListener('blur', pause)
    window.removeEventListener('focus', resume)
    document.removeEventListener('visibilitychange', resume)
    stopFront()
    live.onScene?.(false)
    live = { ...live, onScene: undefined }
    emptyCases()
    showMedia(null)
    trim()
    for (const set of tvs.values()) {
      set.object.visible = false
      set.picture.material.map = null
      set.picture.material.color.set(0x000000)
      set.picture.material.needsUpdate = true
    }
    for (const holder of consoles.values()) if (holder) holder.visible = false
    tv = null
    tvMix = 0
    sceneWas = false
    // Wiped: the next tab mustn't open on this one's last frame.
    renderer.clear()
    fading.reset()
    arrived = 1
    showScene({ scene: 1, picture: 0 })
    canvas.remove()
    last.remove()
  }
  const disposeStage = (): void => {
    disposed = true
    for (const set of tvs.values()) set.dispose()
    for (const d of tvShadows) d.dispose()
    for (const holder of consoles.values()) holder?.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    room?.dispose()
    studio?.dispose()
    gloss?.dispose()
    unwatchGlow()
    clip.removeEventListener('playing', onPlaying)
    floor.geometry.dispose()
    floorMaterial.dispose()
    renderer.dispose()
    markReleased(canvas)
    renderer.forceContextLoss()
  }
  return {
    canvas,
    last,
    set: (next) => {
      if (next.platform !== live.platform) changeScene()
      if (next.compact !== live.compact || next.away !== live.away) dirty = true
      if (next.away && !live.away) {
        moved = true
        if (!calm.matches) for (const box of boxes) Object.assign(box, { shown: 0, shownAt: undefined })
      }
      live = next
    },
    show,
    showMedia,
    redraw: () => (dirty = true),
    attach,
    detach,
    lost: () => gone || made !== gpuGeneration() || renderer.getContext().isContextLost(),
    dispose: disposeStage,
    warm
  }
}
