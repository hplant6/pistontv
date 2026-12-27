import * as THREE from 'three'

// The robots' moving parts (Beacon's MachineFace.swift, the phone app's: change both). Every part is an object of its own,
// named in Blender: brows on posts, rabbit-ear antennas and a mouth of 7 × 5 LEDs, and for eyes either camera lenses
// (irises that slide, pupils that widen, steel shutters for lids) or a crossing signal's grid of LED bulbs.
// head.ts works out the feelings; this turns them into where each part goes. Parts are in millimetres, Y up, facing +Z.

export interface Feeling {
  blink: number
  squint: number
  happy: number
  widen: number
  open: number
  round: number
  wide: number
  /** Where it looks, in metres across and up. */
  look: [number, number]
  thinking: boolean
  speaking: boolean
  still: boolean
}

export interface MachineFace {
  apply(f: Feeling, t: number, dt: number): void
  dispose(): void
}

const COLUMNS = 7
const ROWS = 5
/** Which rows (0 at the foot) are lit in each column for a smile. */
const SMILE = [[3, 4], [1, 2], [0, 1], [0, 1], [0, 1], [1, 2], [3, 4]]
const rad = THREE.MathUtils.degToRad

const ease = (x: number, to: number, dt: number, speed: number): number => x + (to - x) * (1 - Math.exp(-speed * dt))

/** Whether each of the mouth's LEDs is lit, for its bars' heights: from the middle row out. */
export function mouthLit(column: number, row: number, bar: number, grin: boolean, thinking: boolean): boolean {
  if (grin) return SMILE[column].includes(row)
  const away = Math.abs(row - 2)
  if (away === 0) return !thinking || Math.abs(column - 3) < 1.5
  return bar > (away === 1 ? 0.24 : 0.62)
}

export function machineFace(root: THREE.Object3D): MachineFace {
  const part = (name: string): THREE.Object3D => {
    const o = root.getObjectByName(name)
    if (!o) throw new Error(`the robot has no ${name}`)
    return o
  }
  const sides = (['L', 'R'] as const).map((k, i) => {
    const iris = root.getObjectByName(`Iris_${k}`)
    const lens = iris && { iris, irisRest: iris.position.clone(), pupil: part(`Pupil_${k}`), pupilRest: part(`Pupil_${k}`).scale.clone(), lidUp: part(`LidUp_${k}`), lidLow: part(`LidLow_${k}`) }
    const brow = part(`Brow_${k}`)
    // −1 the viewer's left, 1 the right.
    return { s: i ? 1 : -1, lens, signal: lens ? null : signalEye(part(`Signal_${k}`)), brow, browRest: brow.position.clone(), ear: part(`Antenna_${k}`), raise: 1, tilt: 2, lid: 68, lean: 24 }
  })
  const leds = Array.from({ length: COLUMNS }, (_, c) => Array.from({ length: ROWS }, (_, r) => part(`Seg_${c}_${r}`)))
  const bars = new Array<number>(COLUMNS).fill(0)
  let pupil = 1
  let low = 70

  return {
    apply(f, t, dt) {
      const voice = Math.max(f.open, f.round * 0.8, f.wide * 0.7)
      const b = f.blink
      pupil = ease(pupil, 1 + 0.15 * f.happy - 0.18 * f.widen, dt, 8)
      low = ease(low, 70 - 26 * f.happy - 6 * f.squint, dt, 14)
      sides.forEach((p, i) => {
        const { s } = p
        // Thinking: the brow on the side it's looking to goes up, the other comes down.
        const toward = f.thinking && !f.still && f.look[0] * s > 0.001 ? 1 : 0
        const away = f.thinking && !f.still && f.look[0] * s < -0.001 ? 1 : 0
        p.raise = ease(p.raise, 1 + 8 * f.widen + 7 * f.happy + 9 * toward - 3 * away + (f.still ? 0 : 3 * voice), dt, 13)
        p.tilt = ease(p.tilt, 2 + 6 * f.widen + 6 * f.happy + 5 * toward - 9 * away, dt, 13)
        p.lid = ease(p.lid, Math.min(82, 68 + 14 * f.widen + 5 * f.happy - 12 * f.squint - 14 * away), dt, 15)
        p.lean = ease(p.lean, 24 + 10 * f.happy - 12 * f.widen + 14 * toward - 8 * away, dt, 9)
        const wag = f.speaking && !f.still ? 3 * voice * Math.sin(t * 9 + i) : 0
        if (p.lens) {
          const { iris, irisRest, pupilRest, lidUp, lidLow } = p.lens
          iris.position.set(irisRest.x + f.look[0] * 1000, irisRest.y + f.look[1] * 1000, irisRest.z)
          p.lens.pupil.scale.set(pupilRest.x * pupil, pupilRest.y * pupil, pupilRest.z)
          lidUp.rotation.x = -rad(p.lid + (-1 - p.lid) * b)
          lidLow.rotation.x = rad(low + (1 - low) * b)
        }
        p.signal?.show(f, (82 - p.lid) / 60)
        p.brow.position.set(p.browRest.x, p.browRest.y + p.raise - 2 * b, p.browRest.z)
        p.brow.rotation.z = -rad(s * p.tilt)
        p.ear.rotation.z = -rad(s * (p.lean + wag))
      })
      const grin = f.happy > 0.4 && voice < 0.12
      for (let c = 0; c < COLUMNS; c++) {
        const d = Math.abs(c - 3)
        // "a" opens the middle most, "o" and "u" only the middle, "e" and "i" its whole width; no two bars quite alike, as on a real meter.
        const height = f.open * (1.05 - 0.13 * d) + f.round * (d < 1.5 ? 0.45 : -0.25) + f.wide * (0.12 + 0.11 * d) + voice * 0.16 * Math.sin(t * 23 + c * 2.1)
        bars[c] = ease(bars[c], Math.max(0, height), dt, 34)
        for (let r = 0; r < ROWS; r++) leds[c][r].visible = mouthLit(c, r, bars[c], grin, f.thinking)
      }
    },
    dispose() {
      for (const p of sides) p.signal?.dispose()
    }
  }
}

// ---- A crossing signal for an eye: 18 × 16 bulbs, one mesh, each bulb showing its own cell of a small picture, drawn
// again only when the eye changes. Bright green while it's with you, deeper while it thinks.

const W = 18
const H = 16
const CELL = 12
const BRIGHT = { heart: '184 255 194', body: '31 237 77', rim: '5 122 33' }
const DEEP = { heart: '77 219 107', body: '5 148 43', rim: '0 69 18' }

export interface EyeLook {
  x: number
  y: number
  /** 6 open, 0 shut. */
  height: number
  /** How far the lid is down, 0 to 5. */
  top: number
  happy: boolean
  wide: boolean
}

/** Which bulbs are lit, row 0 at the foot. */
export function eyeBulbs(k: EyeLook): boolean[][] {
  const cx = 8.5 + k.x
  const cy = 7.5 + k.y
  const r = k.wide ? 7.5 : 7
  return Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => {
      const dx = x - cx
      const dy = y - cy
      // Shut: a line. Glad: an arch.
      if (k.height === 0) return Math.abs(dy + 0.5) < 0.6 && Math.abs(dx) < 7
      if (k.happy) {
        const d = Math.hypot(dx, dy + 2.5)
        return d < 7.4 && d > 4.6 && dy > -2.6
      }
      // A soft square, squashed as it blinks, its top cut off by a lowered lid.
      const v = dy / (k.height / 6)
      if ((Math.abs(dx) / r) ** 3 + (Math.abs(v) / r) ** 3 >= 1 || dy >= r - k.top * 1.1 + 0.5) return false
      const px = dx - Math.sign(k.x)
      const py = v - Math.sign(k.y)
      const glint = px > 0 && px < 2 && py > 0 && py < 2
      return glint || Math.hypot(px, py) >= (k.wide ? 3 : 3.6)
    })
  )
}

function signalEye(node: THREE.Object3D): { show(f: Feeling, lid: number): void; dispose(): void } {
  let mesh: THREE.Mesh | null = null
  node.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) mesh ??= o as THREE.Mesh
  })
  if (!mesh) throw new Error(`the robot's ${node.name} is empty`)
  const canvas = document.createElement('canvas')
  canvas.width = W * CELL
  canvas.height = H * CELL
  const c = canvas.getContext('2d')!
  const picture = new THREE.CanvasTexture(canvas)
  picture.colorSpace = THREE.SRGBColorSpace
  picture.flipY = false
  picture.anisotropy = 4
  // Lit by itself, over dark glass that still catches the room.
  const material = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.15, emissive: 0xffffff, emissiveMap: picture, toneMapped: false })
  const target = mesh as THREE.Mesh
  ;(target.material as THREE.Material).dispose()
  target.material = material
  let shown = ''

  return {
    show(f, lid) {
      const k: EyeLook = {
        x: Math.round(f.look[0] * 310),
        y: Math.round(f.look[1] * 220),
        height: Math.round(Math.max(0, 1 - f.blink) * 6),
        top: Math.round(Math.min(1, Math.max(0, lid)) * 5),
        happy: f.happy > 0.45,
        wide: f.widen > 0.4
      }
      const id = JSON.stringify([k, f.thinking])
      if (id === shown) return
      shown = id
      const colour = f.thinking ? DEEP : BRIGHT
      const lit = eyeBulbs(k)
      c.fillStyle = '#000'
      c.fillRect(0, 0, canvas.width, canvas.height)
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const left = x * CELL
          const top = (H - 1 - y) * CELL
          if (lit[y][x]) {
            const mid: [number, number] = [left + CELL / 2, top + CELL / 2]
            const g = c.createRadialGradient(...mid, 0, ...mid, CELL / 2)
            g.addColorStop(0, `rgb(${colour.heart})`)
            g.addColorStop(0.55, `rgb(${colour.body})`)
            g.addColorStop(1, `rgb(${colour.rim})`)
            c.fillStyle = g
          } else {
            // Unlit, catching a little of its neighbours' light.
            const near = [lit[y][x - 1], lit[y][x + 1], lit[y - 1]?.[x], lit[y + 1]?.[x]].filter(Boolean).length
            c.fillStyle = `rgb(${colour.body} / ${0.03 + 0.045 * near})`
          }
          c.fillRect(left, top, CELL, CELL)
        }
      }
      picture.needsUpdate = true
    },
    dispose() {
      picture.dispose()
      material.dispose()
    }
  }
}
