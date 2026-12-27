import * as THREE from 'three'

// Piston thinking (Henry 2026-12-27): the square fronts of its eye boxes turn into little green terminals, text loading in,
// and back to eyes when it has an answer. One is its train of thought, the other its memory going by.

export const COLS = 16
export const LINES = 8
/** A letter's cell and the edge round them all, in the screen's own dots. */
const CELL = { w: 6, h: 10 }
const EDGE = { x: 7, y: 7 }
const DOTS = { w: COLS * CELL.w + EDGE.x * 2, h: LINES * CELL.h + EDGE.y * 2 }
/** Pixels to a dot. */
const SCALE = 4

/** 5 x 7 letters, a row to each number, the leftmost dot its 16. */
const LETTERS: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 6, 8, 16, 31], 3: [14, 17, 1, 6, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
  '.': [0, 0, 0, 0, 0, 12, 12], ':': [0, 12, 12, 0, 12, 12, 0], '-': [0, 0, 0, 31, 0, 0, 0], '>': [16, 8, 4, 2, 4, 8, 16], '?': [14, 17, 1, 2, 4, 0, 4],
  '%': [24, 25, 2, 4, 8, 19, 3], '#': [31, 31, 31, 31, 31, 31, 31], '=': [0, 0, 31, 0, 31, 0, 0], '!': [4, 4, 4, 4, 4, 0, 4]
}

/** How it wakes, and then what goes through its mind, over and over in no order. */
const WAKING = ['PTV-1226 READY', '> RUN THINK', 'LOADING....OK']
const THOUGHTS = [
  ['10 THINK', '20 GOTO 10'], ['WARM TUBES...OK'], ['HMM...'], ['CARRY THE 1'], ['> LOAD IDEAS', 'SEARCHING...', 'FOUND 3 IDEAS'], ['SORT IDEAS..OK'],
  ['> PONDER', 'PONDERING...'], ['IDEA 1: NO', 'IDEA 2: NO', 'IDEA 3: MAYBE'], ['CHECK IT TWICE'], ['> WHAT IF', 'WHAT IF WHAT?'], ['FOCUS......OK'], ['ALMOST...']
]
const PAUSE = { line: 0.16, dots: 0.4 }

/** What's on one of the screens: lines typed a letter at a time, older ones going off the top. */
export class Typing {
  lines: string[] = ['']
  private rest = ''
  private waiting: string[] = []
  private wait = 0
  private last = -1

  constructor(private readonly kind: 'thoughts' | 'memory', private readonly random: () => number = Math.random) {
    this.restart()
  }

  restart(): void {
    this.lines = ['']
    this.rest = ''
    this.waiting = this.kind === 'thoughts' ? [...WAKING] : []
    this.wait = this.kind === 'thoughts' ? 0 : 0.25
  }

  /** On by `dt` seconds; true when what's shown has changed. */
  step(dt: number): boolean {
    this.wait -= dt
    let changed = false
    while (this.wait <= 0) {
      changed = true
      if (!this.rest) {
        if (this.lines[this.lines.length - 1]) this.lines.push('')
        if (this.lines.length > LINES) this.lines.shift()
        this.rest = this.next()
      }
      const letter = this.rest[0]
      this.rest = this.rest.slice(1)
      this.lines[this.lines.length - 1] += letter
      // It works away at a row of dots, and stops for breath at the end of a line.
      this.wait += this.kind === 'memory' ? (this.rest ? 0.016 : 0.07) : !this.rest ? PAUSE.line + this.random() * 0.3 : letter === '.' ? PAUSE.dots / 4 : 0.034
    }
    return changed
  }

  private next(): string {
    if (this.kind === 'memory') {
      if (this.random() < 0.2) {
        const full = Math.floor(this.random() * 11)
        return `${'#'.repeat(full)}${'-'.repeat(11 - full)} ${String(Math.min(99, full * 9)).padStart(3)}%`
      }
      const byte = (): string => Math.floor(this.random() * 256).toString(16).toUpperCase().padStart(2, '0')
      return `${byte()}${byte()} ${byte()} ${byte()} ${byte()} ${byte()}`
    }
    if (!this.waiting.length) {
      let i = Math.floor(this.random() * THOUGHTS.length)
      if (i === this.last) i = (i + 1) % THOUGHTS.length
      this.last = i
      this.waiting = [...THOUGHTS[i]]
    }
    return this.waiting.shift()!
  }
}

/** Every line it can type, for the test that they fit and can be drawn. */
export const allLines = (): string[] => [...WAKING, ...THOUGHTS.flat()]
export const canDraw = (letter: string): boolean => letter === ' ' || letter in LETTERS

/** The picture as a tube comes on or goes off: how wide and how tall, 0 to 1. A line across first, then it opens. */
export function raster(on: number): { w: number; h: number } {
  const wide = Math.min(1, Math.max(0, on / 0.4))
  const tall = Math.min(1, Math.max(0, (on - 0.35) / 0.65))
  return { w: on <= 0 ? 0 : 0.08 + 0.92 * wide, h: on <= 0 ? 0 : 0.018 + 0.982 * tall * tall * (3 - 2 * tall) }
}

/** The front of an eye box, clipped corners and all, bowed like a picture tube (mm). */
function tube(): THREE.BufferGeometry {
  const [w, h, corner, bow] = [98.4, 86.4, 8, 4.5]
  const plane = new THREE.PlaneGeometry(w, h, 28, 24)
  const p = plane.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i)
    let y = p.getY(i)
    // Past the clipped corner: brought back onto it.
    const over = Math.abs(x) + Math.abs(y) - (w / 2 + h / 2 - corner)
    if (over > 0) {
      x -= (Math.sign(x) * over) / 2
      y -= (Math.sign(y) * over) / 2
      p.setXY(i, x, y)
      plane.attributes.uv.setXY(i, x / w + 0.5, y / h + 0.5)
    }
    p.setZ(i, bow * (1 - (2 * x / w) ** 2) * (1 - (2 * y / h) ** 2))
  }
  plane.computeVertexNormals()
  return plane
}

/** The tube's own faint light, brightest in the middle. */
const DARK = ['rgb(9 46 25)', 'rgb(3 17 9)']
const GREEN = 'rgb(70 255 130)'

export interface TerminalEyes {
  /** `thinking`: on, or going off. Returns how far on they are, 0 to 1. */
  update(thinking: boolean, still: boolean, t: number, dt: number): number
}

export function terminalEyes(pods: THREE.Object3D[], own: <T extends { dispose(): void }>(x: T) => T): TerminalEyes {
  const shape = own(tube())
  const letters = new Map<string, Path2D>()
  for (const [letter, rows] of Object.entries(LETTERS)) {
    const path = new Path2D()
    rows.forEach((row, y) => {
      for (let x = 0; x < 5; x++) if (row & (16 >> x)) path.rect(x * SCALE, y * SCALE, SCALE, SCALE * 0.82)
    })
    letters.set(letter, path)
  }
  const block = new Path2D()
  block.rect(0, 0, 5 * SCALE, 7 * SCALE)
  const canvas = (w: number, h: number): CanvasRenderingContext2D => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    return c.getContext('2d')!
  }
  const W = DOTS.w * SCALE
  const H = DOTS.h * SCALE
  const page = canvas(W, H)
  const soft = canvas(W / 8, H / 8)
  const tint = page.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.62)
  DARK.forEach((colour, i) => tint.addColorStop(i, colour))

  const screens = pods.map((pod, i) => {
    const typing = new Typing(i ? 'memory' : 'thoughts')
    const c = canvas(W, H)
    const picture = own(new THREE.CanvasTexture(c.canvas))
    picture.colorSpace = THREE.SRGBColorSpace
    picture.anisotropy = 4
    const material = own(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.08, metalness: 0, envMapIntensity: 1.1, emissive: 0xffffff, emissiveMap: picture, emissiveIntensity: 1.25, transparent: true }))
    const mesh = new THREE.Mesh(shape, material)
    mesh.position.z = 60
    mesh.renderOrder = 3
    mesh.visible = false
    pod.add(mesh)
    return { typing, c, picture, material, mesh, drawn: '', drawnAt: 0 }
  })

  const draw = (s: (typeof screens)[number], on: number, cursor: boolean): void => {
    page.setTransform(1, 0, 0, 1, 0, 0)
    page.clearRect(0, 0, W, H)
    page.fillStyle = GREEN
    s.typing.lines.forEach((line, y) => {
      for (let x = 0; x <= line.length && x < COLS; x++) {
        const path = x < line.length ? letters.get(line[x]) : cursor && y === s.typing.lines.length - 1 ? block : undefined
        if (!path) continue
        page.setTransform(1, 0, 0, 1, (EDGE.x + x * CELL.w) * SCALE, (EDGE.y + y * CELL.h + 1) * SCALE)
        page.fill(path)
      }
    })
    // The same again, small and stretched back up: the letters' glow in the glass.
    soft.clearRect(0, 0, W / 8, H / 8)
    soft.drawImage(page.canvas, 0, 0, W / 8, H / 8)
    const { c } = s
    const { w, h } = raster(on)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    c.fillStyle = tint
    c.fillRect(0, 0, W, H)
    c.globalCompositeOperation = 'lighter'
    const at: [number, number, number, number] = [(W * (1 - w)) / 2, (H * (1 - h)) / 2, W * w, H * h]
    // Squeezed into a line, all its light is in the line.
    c.globalAlpha = Math.min(1, (1 - h) * 1.1)
    c.fillStyle = 'rgb(150 255 190)'
    c.fillRect(...at)
    c.globalAlpha = 0.75
    c.drawImage(soft.canvas, ...at)
    c.globalAlpha = 1
    c.drawImage(page.canvas, ...at)
    s.picture.needsUpdate = true
  }

  let on = 0
  return {
    update(thinking, still, t, dt) {
      if (thinking && on <= 0) for (const s of screens) s.typing.restart()
      on = Math.min(1, Math.max(0, on + (thinking ? dt / 0.5 : -dt / 0.3)))
      const cursor = still || t % 0.8 < 0.5
      let drew = false
      for (const s of screens) {
        s.mesh.visible = on > 0
        if (!on) continue
        // The glass goes dark before the picture comes, and clears after it's gone.
        s.material.opacity = Math.min(1, on * 5)
        if (on > 0.6) s.typing.step(dt)
        const now = `${on} ${cursor} ${s.typing.lines.join('\n')}`
        // Typing shows no better at more than 20 a second, and only one of them is drawn in a frame.
        if (now === s.drawn || (on === 1 && (drew || t - s.drawnAt < 0.048))) continue
        drew = true
        s.drawn = now
        s.drawnAt = t
        draw(s, on, cursor)
      }
      return on
    }
  }
}
