import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { loadModel } from '../background/product/scene'
import { loadCardboardLogo, seeded } from './cardboardBox'
import { type DiscKind, type Medium, type MediumModel, mediumFor, type PictureShape } from './gameMedium'
import { keepCaseFor, unpacked } from './keepCase'
import { shadeAll } from './studioRoom'

// What's inside the box (Henry 2026-12-26): a game's disc or floppy, at its real size (models: ~/pistontv-models/media,
// private/media-*.vtm), printed with its own picture (ES-DE's physicalmedia) or, where there's none, a label of ours; each
// system's discs their own colour underneath (PlayStation's black, the PS2's CDs blue).

type Parts = { name: string; geometry: THREE.BufferGeometry; shade: THREE.Texture | null }[]
const models = new Map<MediumModel, Promise<Parts | null>>()

/** A medium's model, in mm, the front facing +z, loaded once (null if it isn't in this build). */
function loadMedium(model: MediumModel): Promise<Parts | null> {
  let found = models.get(model)
  if (!found) {
    found = (async () => {
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await loadModel(`private/media-${model}.vtm`), '')
      gltf.scene.updateMatrixWorld(true)
      const turn = new THREE.Matrix4().makeScale(1000, 1000, 1000).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2))
      const parts: Parts = []
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        const material = mesh.material as THREE.MeshStandardMaterial
        parts.push({ name: material.name.replace(/\.\d+$/, ''), geometry: unpacked(mesh.geometry).applyMatrix4(mesh.matrixWorld).applyMatrix4(turn), shade: material.aoMap ?? null })
      })
      return parts.length ? parts : null
    })().catch((err) => {
      console.warn(`media model ${model}:`, err)
      return null
    })
    models.set(model, found)
  }
  return found
}

type Rgb = [number, number, number]
/** A disc's colours (linear): its mirror side, its clear rim and hole, its middle from below; how strong its rainbow is, and how fine its tracks (µm: finer ones spread the light further, so a Blu-ray's is mostly blue). */
interface DiscLook {
  data: Rgb
  clear: Rgb
  under: Rgb
  rainbow: number
  pitch: number
  /** A darker ring, from and to (mm from the middle): the GD-ROM's, between its two areas. */
  ring?: [number, number]
}
const DISCS: Record<DiscKind, DiscLook> = {
  cd: { data: [0.44, 0.45, 0.46], clear: [0.72, 0.76, 0.8], under: [0.6, 0.63, 0.66], rainbow: 0.55, pitch: 1.6 },
  ps1: { data: [0.012, 0.009, 0.017], clear: [0.02, 0.014, 0.024], under: [0.018, 0.013, 0.022], rainbow: 0.12, pitch: 1.6 },
  ps2cd: { data: [0.03, 0.1, 0.46], clear: [0.1, 0.22, 0.62], under: [0.08, 0.19, 0.58], rainbow: 0.25, pitch: 1.6 },
  dvd: { data: [0.45, 0.43, 0.46], clear: [0.72, 0.75, 0.78], under: [0.58, 0.6, 0.63], rainbow: 0.42, pitch: 0.74 },
  bluray: { data: [0.016, 0.018, 0.05], clear: [0.5, 0.54, 0.62], under: [0.3, 0.33, 0.42], rainbow: 0.25, pitch: 0.42 },
  gdrom: { data: [0.44, 0.45, 0.46], clear: [0.72, 0.76, 0.8], under: [0.6, 0.63, 0.66], rainbow: 0.5, pitch: 1.4, ring: [29.6, 31.6] },
  wiiu: { data: [0.04, 0.045, 0.085], clear: [0.6, 0.64, 0.7], under: [0.4, 0.43, 0.5], rainbow: 0.25, pitch: 0.42 },
  umd: { data: [0.42, 0.42, 0.45], clear: [0.8, 0.8, 0.8], under: [0.5, 0.5, 0.5], rainbow: 0.45, pitch: 0.7 }
}

/**
 * The rainbow on a disc: its tracks split the light, so each lamp makes a streak out from the middle, its colour from the
 * angle; worked out for where the disc is turned, so it slides round as the disc moves. Added on to `material`'s own light.
 */
function rainbow(material: THREE.Material, look: { rainbow: number; pitch: number; ring?: [number, number] }, radius: number): void {
  const num = (n: number): string => n.toFixed(4)
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDiscAt;\nvarying vec3 vDiscMiddle;\nvarying vec3 vDiscFace;\nvarying float vDiscSize;\nvarying vec2 vDiscMm;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vDiscAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vDiscMiddle = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vDiscFace = mat3(modelMatrix) * vec3(0.0, 0.0, 1.0);
        vDiscSize = length(vDiscFace) * ${num(radius)};
        vDiscMm = transformed.xy;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vDiscAt; varying vec3 vDiscMiddle; varying vec3 vDiscFace; varying float vDiscSize; varying vec2 vDiscMm;
        float discBump(float x, float at, float wide) { float d = (x - at) / wide; return exp(-d * d); }
        vec3 discColour(float um) {
          return vec3(discBump(um, 0.62, 0.055) + 0.35 * discBump(um, 0.43, 0.025), discBump(um, 0.54, 0.045), discBump(um, 0.455, 0.035));
        }
        vec3 discLamp(vec3 lamp, vec3 view, vec3 out_, vec3 round_) {
          vec3 h = normalize(vDiscMiddle + lamp * vDiscSize - vDiscAt) + view;
          float across = dot(h, round_) / 0.17;
          float path = abs(dot(h, out_)) * ${num(look.pitch)};
          return exp(-across * across) * (discColour(path) + 0.8 * discColour(path / 2.0) + 0.6 * discColour(path / 3.0) + 0.12);
        }`)
      .replace('#include <opaque_fragment>', `
        vec3 discView = normalize(cameraPosition - vDiscAt);
        vec3 discUp = normalize(vDiscFace);
        vec3 discOut = normalize(vDiscAt - vDiscMiddle - dot(vDiscAt - vDiscMiddle, discUp) * discUp);
        vec3 discRound = cross(discUp, discOut);
        vec3 discShine = discLamp(vec3(2.6, 1.9, 3.0), discView, discOut, discRound) + 0.7 * discLamp(vec3(-3.2, 1.2, 2.2), discView, discOut, discRound) + 0.5 * discLamp(vec3(0.6, -3.4, 2.4), discView, discOut, discRound);
        outgoingLight += discShine * ${num(look.rainbow * 1.25)};
        ${look.ring ? `outgoingLight *= 1.0 - 0.45 * step(${num(look.ring[0])}, length(vDiscMm)) * step(length(vDiscMm), ${num(look.ring[1])});` : ''}
        #include <opaque_fragment>`)
  }
  const key = `disc|${JSON.stringify(look)}|${radius}`
  material.customProgramCacheKey = () => key
}

/** A picture's shape: where it isn't clear, and whether its corners are. */
function shapeOf(image: HTMLImageElement): PictureShape & { x: number; y: number; w: number; h: number } {
  const N = 200
  const c = document.createElement('canvas')
  c.width = c.height = N
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0, N, N)
  const data = ctx.getImageData(0, 0, N, N).data
  const solid = (x: number, y: number): boolean => data[(y * N + x) * 4 + 3] > 128
  let [x0, y0, x1, y1] = [N, N, 0, 0]
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (solid(x, y)) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)]
  if (x1 <= x0) [x0, y0, x1, y1] = [0, 0, N, N]
  const inset = 6
  const round = [[x0 + inset, y0 + inset], [x1 - 1 - inset, y0 + inset], [x0 + inset, y1 - 1 - inset], [x1 - 1 - inset, y1 - 1 - inset]].every(([x, y]) => !solid(x, y))
  const [sx, sy] = [image.naturalWidth / N, image.naturalHeight / N]
  const [w, h] = [(x1 - x0) * sx, (y1 - y0) * sy]
  return { x: x0 * sx, y: y0 * sy, w, h, aspect: w / h, round }
}

/** A floppy's size and where its label is on it (mm, from its top left), and a bare bit of its shell. */
const FLOPPIES: Partial<Record<MediumModel, { size: [number, number]; label: [number, number, number, number]; shell?: [number, number]; colour: Rgb }>> = {
  floppy35: { size: [90, 94], label: [10.2, 40.2, 80.4, 92.2], shell: [5, 45], colour: [0.012, 0.012, 0.014] },
  floppy525: { size: [133.35, 133.35], label: [2.7, 2.4, 126, 37.1], colour: [0.011, 0.011, 0.012] },
  floppy3: { size: [80, 100], label: [4.7, 66.8, 76, 99.75], colour: [0.012, 0.012, 0.013] },
  fdscard: { size: [76, 90], label: [11.5, 56.6, 65, 78.7], colour: [0.8, 0.33, 0.012] }
}
/** Disc sizes, mm: the radius, and its clear middle's. */
const RADIUS: Partial<Record<MediumModel, [number, number]>> = { cd: [59.7, 19], dvd: [59.7, 11.4], minidvd: [39.7, 18.4], wiiudisc: [59.7, 11.4], laserdisc: [49, 0], umd: [29.8, 14.2] }

const fonts = (): { display: string; body: string } => {
  const css = getComputedStyle(document.documentElement)
  return { display: css.getPropertyValue('--font-display').trim() || 'sans-serif', body: css.getPropertyValue('--font-body').trim() || 'sans-serif' }
}

/** `title` in at most `lines` lines round (x, y), as large as fits up to `size` (and in `height`). */
function writeTitle(ctx: CanvasRenderingContext2D, title: string, x: number, y: number, width: number, size: number, lines: number, font: string, height = Infinity): void {
  const words = title.split(/\s+/)
  let rows: string[] = []
  let s = size
  for (; s > 12; s *= 0.92) {
    ctx.font = `${font.startsWith(MARKER) ? 400 : 600} ${s}px ${font}`
    rows = ['']
    for (const word of words) {
      const next = rows[rows.length - 1] ? `${rows[rows.length - 1]} ${word}` : word
      if (ctx.measureText(next).width <= width || !rows[rows.length - 1]) rows[rows.length - 1] = next
      else rows.push(word)
    }
    if (rows.length <= lines && rows.length * s * 1.12 <= height && rows.every((r) => ctx.measureText(r).width <= width)) break
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  rows.forEach((row, i) => ctx.fillText(row, x, y + (i - (rows.length - 1) / 2) * s * 1.15))
}

/** A title written on with a marker pen (Henry 2026-12-26), as you'd label a disc of your own: a little uphill, never twice the same. */
const MARKER = "'Permanent Marker'"
const markerReady = (): Promise<unknown> => document.fonts.load(`40px ${MARKER}`).catch(() => null)
function penTitle(ctx: CanvasRenderingContext2D, title: string, on: string, x: number, y: number, width: number, size: number, lines: number, height = Infinity): void {
  ctx.save()
  // A black pen, unless it really wouldn't show on that colour: a white one then.
  const { r, g, b } = new THREE.Color(on)
  ctx.fillStyle = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.075 ? '#0b0b0d' : '#f4f4f4'
  ctx.translate(x, y)
  ctx.rotate(-0.012 - seeded(title)() * 0.035)
  writeTitle(ctx, title, 0, 0, width, size, lines, `${MARKER}, ${fonts().body}`, height)
  ctx.restore()
}

/** The system's logo (white) in `colour`, inside a box round (x, y); its name where it has none. */
function drawLogo(ctx: CanvasRenderingContext2D, logo: HTMLImageElement | null, name: string, colour: string, x: number, y: number, w: number, h: number): void {
  if (!logo?.naturalWidth) {
    ctx.fillStyle = colour
    return writeTitle(ctx, name, x, y, w, h * 0.8, 1, fonts().display)
  }
  const k = Math.min(w / logo.naturalWidth, h / logo.naturalHeight)
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(logo.naturalWidth * k))
  c.height = Math.max(1, Math.round(logo.naturalHeight * k))
  const inner = c.getContext('2d')!
  inner.drawImage(logo, 0, 0, c.width, c.height)
  inner.globalCompositeOperation = 'source-in'
  inner.fillStyle = colour
  inner.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(c, x - c.width / 2, y - c.height / 2)
}

/** A disc of ours for a game with no picture of its own: its cover's art, a band at the foot with the system's logo; no cover, the band's colour and its title. */
function paintDisc(ctx: CanvasRenderingContext2D, S: number, title: string, platform: string, cover: HTMLImageElement | null, logo: HTMLImageElement | null, middle: number): void {
  const look = keepCaseFor(platform)
  const band = look?.band ?? '#141416'
  const ink = look?.bandText ?? '#ffffff'
  ctx.fillStyle = band
  ctx.fillRect(0, 0, S, S)
  if (cover) {
    // A little closer than the whole width, below the system's own strip along a cover's top.
    const k = (S * 1.12) / Math.min(cover.naturalWidth, cover.naturalHeight)
    const [w, h] = [cover.naturalWidth * k, cover.naturalHeight * k]
    ctx.drawImage(cover, (S - w) / 2, Math.min(0, Math.max(S - h, -h * 0.13)), w, h)
    ctx.fillStyle = band
    ctx.beginPath()
    ctx.ellipse(S / 2, S * 1.42, S * 0.95, S * 0.62, 0, 0, Math.PI * 2)
    ctx.fill()
  } else {
    // Between the rim and the clear middle (`middle`, a share of the disc), a wide one on a CD.
    const [top, foot] = [0.07, 0.485 - middle / 2]
    penTitle(ctx, title, band, S / 2, (S * (top + foot)) / 2, S * 0.6, S * 0.12, 2, S * (foot - top))
  }
  drawLogo(ctx, logo, look?.label ?? '', ink, S / 2, S * 0.885, S * 0.34, S * 0.075)
}

/** A floppy's label of ours: plain paper, the system along its top, the title under it. */
function paintLabel(ctx: CanvasRenderingContext2D, w: number, h: number, title: string, platform: string, logo: HTMLImageElement | null): void {
  ctx.fillStyle = '#efece2'
  ctx.fillRect(0, 0, w, h)
  const strip = Math.min(h * 0.3, w * 0.16)
  ctx.fillStyle = '#23262d'
  ctx.fillRect(0, 0, w, strip)
  drawLogo(ctx, logo, platform.toUpperCase(), '#ffffff', w / 2, strip / 2, w * 0.7, strip * 0.6)
  penTitle(ctx, title, '#efece2', w / 2, strip + (h - strip) / 2, w * 0.88, Math.min(h * 0.3, w * 0.15), 3)
}

export interface GameMedia {
  /** Centred on the origin, front facing +z. */
  object: THREE.Group
  materials: THREE.Material[]
  textures: THREE.Texture[]
  /** Its size at `perMm`. */
  width: number
  height: number
  depth: number
}

/** A game's medium's size, mm, before its picture's known (its system's own). */
export function mediumSize(model: MediumModel): [number, number] {
  if (model === 'umd') return [64, 65]
  if (model === 'laserdisc') return [300, 300]
  return FLOPPIES[model]?.size ?? (model === 'minidvd' ? [80, 80] : [120, 120])
}

/**
 * A game's disc or floppy: `picture` its own (all of it, front on), or null; `perMm` units to each mm, from its size (mm).
 * Null: none for this system, or the models aren't in this build.
 */
export async function makeGameMedia(platform: string, title: string, picture: HTMLImageElement | null, cover: HTMLImageElement | null, cd: boolean, scale: (size: [number, number]) => number, studio: () => THREE.Texture | null): Promise<GameMedia | null> {
  const shape = picture && shapeOf(picture)
  const found = mediumFor(platform, shape, cd)
  if (!found) return null
  const { medium, usePicture }: { medium: Medium; usePicture: boolean } = found
  const own = usePicture && picture && shape ? { image: picture, ...shape } : null
  const [parts, logo] = await Promise.all([loadMedium(medium.model), own ? null : loadCardboardLogo(platform), own ? null : markerReady()])
  if (!parts) return null
  const size = mediumSize(medium.model)
  const perMm = scale(size)
  const floppy = FLOPPIES[medium.model]
  const disc = medium.disc ? DISCS[medium.disc] : null
  const [radius, middle] = RADIUS[medium.model] ?? [0, 0]

  // Its print.
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  let shell = new THREE.Color(...(floppy?.colour ?? [0.84, 0.84, 0.85]))
  if (floppy) {
    const [x0, y0, x1, y1] = floppy.label
    canvas.width = 768
    canvas.height = Math.round((768 * (y1 - y0)) / (x1 - x0))
    if (own) {
      const [kx, ky] = [own.w / floppy.size[0], own.h / floppy.size[1]]
      if (floppy.shell) {
        // Its shell's own colour, where the picture shows it.
        ctx.drawImage(own.image, own.x + floppy.shell[0] * kx - 2, own.y + floppy.shell[1] * ky - 2, 5, 5, 0, 0, 1, 1)
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
        if (a > 200) shell = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
      }
      ctx.fillStyle = `#${shell.getHexString()}`
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(own.image, own.x + x0 * kx, own.y + y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, 0, 0, canvas.width, canvas.height)
    } else paintLabel(ctx, canvas.width, canvas.height, title, platform, logo)
  } else {
    const S = (canvas.width = canvas.height = 1024)
    // The plain disc under it: a picture's hole is cut larger than the real one.
    const plain = disc!.clear
    const grey = `#${new THREE.Color(...plain).multiplyScalar(0.72).getHexString()}`
    const umd = medium.model === 'umd'
    ctx.fillStyle = umd ? '#f0f0f0' : grey
    ctx.fillRect(0, 0, S, S)
    if (own) ctx.drawImage(own.image, own.x, own.y, own.w, own.h, 0, 0, S, S)
    else if (medium.model === 'laserdisc') {
      // Its paper label, clear of the hole.
      ctx.fillStyle = '#efece2'
      ctx.fillRect(0, 0, S, S)
      drawLogo(ctx, logo, 'LASERDISC', '#23262d', S / 2, S * 0.2, S * 0.4, S * 0.1)
      penTitle(ctx, title, '#efece2', S / 2, S * 0.78, S * 0.6, S * 0.12, 2)
    }
    else if (umd) {
      const r = (radius / 32) * (S / 2)
      ctx.save()
      ctx.beginPath()
      ctx.arc(S / 2, S * 0.492, r, 0, Math.PI * 2)
      ctx.clip()
      ctx.translate(S / 2 - r, S * 0.492 - r)
      paintDisc(ctx, r * 2, title, platform, cover, logo, middle / radius)
      ctx.restore()
      ctx.fillStyle = '#f4f4f4'
      ctx.beginPath()
      ctx.arc(S / 2, S * 0.492, (middle / 32) * (S / 2), 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#2b4a9b'
      writeTitle(ctx, 'UMD', S / 2, S * 0.492, S * 0.34, S * 0.14, 1, fonts().body)
    } else {
      paintDisc(ctx, S, title, platform, cover, logo, middle / radius)
      ctx.fillStyle = grey
      ctx.beginPath()
      ctx.arc(S / 2, S / 2, (middle / radius) * (S / 2), 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const print = new THREE.CanvasTexture(canvas)
  print.colorSpace = THREE.SRGBColorSpace
  print.anisotropy = 8
  // glTF's UVs start at the top, as the canvas does.
  print.flipY = false

  const lit = (colour: THREE.Color | Rgb, roughness: number, metalness = 0, o: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshStandardMaterial =>
    new THREE.MeshPhysicalMaterial({ color: colour instanceof THREE.Color ? colour : new THREE.Color(...colour), roughness, metalness, envMap: studio(), envMapIntensity: 0.8, side: THREE.DoubleSide, ...o })
  const printed = (): THREE.Material => {
    // Unlit, so it keeps its own colours, as the covers are; a disc's with a little of the light its tracks throw.
    const material = new THREE.MeshBasicMaterial({ map: print, side: THREE.DoubleSide })
    if (disc && medium.model !== 'umd' && medium.model !== 'laserdisc') rainbow(material, { rainbow: 0.07, pitch: disc.pitch }, radius)
    return material
  }
  const make: Record<string, () => THREE.Material> = {
    Face: printed, Label: printed, Front: printed, Cap: printed,
    Hub: () => (disc && medium.model !== 'umd' ? printed() : lit(medium.model === 'floppy3' ? [0.66, 0.62, 0.48] : medium.model === 'fdscard' ? [0.62, 0.55, 0.45] : [0.6, 0.6, 0.62], medium.model === 'floppy35' || medium.model === 'umd' ? 0.3 : 0.45, medium.model === 'floppy35' || medium.model === 'umd' ? 1 : 0)),
    Shell: () => lit(shell, 0.42),
    CapSide: () => lit(shell, 0.42),
    Shutter: () => lit([0.6, 0.61, 0.63], 0.4, 0.55, { envMapIntensity: 1.6 }),
    Media: () => lit([0.035, 0.022, 0.016], 0.28),
    Eyelet: () => lit([0.02, 0.02, 0.022], 0.2),
    Tab: () => lit([0.8, 0.8, 0.78], 0.45),
    Window: () => lit([1, 1, 1], 0.06, 0, { transparent: true, opacity: 0.1, depthWrite: false }),
    Back: () => lit([0.8, 0.78, 0.7], 0.6),
    Clear: () => lit(disc!.clear, 0.12),
    Under: () => lit(disc!.under, 0.15, 0.6),
    Data: () => {
      // Some light of its own: a mirror with only the dark room to show came out grey.
      const material = lit(disc!.data, 0.24, 0.85, { envMapIntensity: 1.5, emissive: new THREE.Color(...disc!.data), emissiveIntensity: 0.55 })
      rainbow(material, disc!, medium.model === 'laserdisc' ? 150 : radius)
      return material
    }
  }
  const object = new THREE.Group()
  const materials: THREE.Material[] = []
  for (const part of parts) {
    const material = make[part.name]?.()
    if (!material) continue
    if (part.shade && material instanceof THREE.MeshStandardMaterial) {
      material.aoMap = part.shade
      shadeAll(material)
    }
    materials.push(material)
    const mesh = new THREE.Mesh(part.geometry, material)
    if (part.name === 'Window') mesh.renderOrder = 2
    object.add(mesh)
  }
  object.scale.setScalar(perMm)
  const holder = new THREE.Group()
  holder.add(object)
  return { object: holder, materials, textures: [print], width: size[0] * perMm, height: size[1] * perMm, depth: 5 * perMm }
}

/** Its models fetched ahead, so its first game's doesn't wait. */
export function warmMedium(platform: string): void {
  const found = mediumFor(platform, null)
  if (found) void loadMedium(found.medium.model)
}
