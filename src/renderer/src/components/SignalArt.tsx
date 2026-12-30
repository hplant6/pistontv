import { useEffect, useRef, useState } from 'react'
import { gainOf, grainAt, REDS, toDots } from './dither'

// Games' art in dots, for the Signal theme (dither.ts): behind the list, and as Cover grid's covers.

async function load(url: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.src = url
  await image.decode()
  return image
}

const penFor = (width: number, height: number): CanvasRenderingContext2D => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  pen.imageSmoothingQuality = 'high'
  return pen
}

/** The screen in dots of 4 stage pixels. */
const WIDTH = 480
const HEIGHT = 270
/** Art that isn't wide (an album's cover, a film's poster) is shown whole, on the right: its middle, and the most it takes. */
const COVER = { x: 365, y: 138, width: 190, height: 206 }

/** The art's light: out by the names on the left, under the tabs, and at the foot. */
const lightAt = (x: number, y: number): number => {
  const left = Math.max(0, Math.min(1, (x / WIDTH - 0.4) * 3))
  const top = Math.max(0.02, Math.min(1, (y / HEIGHT - 0.085) * 8))
  const foot = Math.max(0.05, Math.min(1, (1.02 - y / HEIGHT) * 4))
  return left * top * foot
}

async function screenOf(url: string | null, own: boolean): Promise<Uint8ClampedArray> {
  const pen = penFor(WIDTH, HEIGHT)
  pen.fillStyle = '#000'
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  let whole = false
  if (url) {
    const image = await load(url)
    whole = image.naturalWidth / image.naturalHeight < 1.25
    const scale = whole ? Math.min(COVER.width / image.naturalWidth, COVER.height / image.naturalHeight) : Math.max(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight)
    const [w, h] = [Math.round(image.naturalWidth * scale), Math.round(image.naturalHeight * scale)]
    if (whole) pen.drawImage(image, Math.round(COVER.x - w / 2), Math.round(COVER.y - h / 2), w, h)
    else pen.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) * 0.4, w, h)
  }
  const { data } = pen.getImageData(0, 0, WIDTH, HEIGHT)
  toDots(data, WIDTH, { own, light: whole ? undefined : lightAt, gain: gainOf(data) })
  return data
}

/** How long one picture takes to turn into the next, dot by dot. */
const TURN_MS = 420

/**
 * The art of the game you're on, filling the screen. The last one stays while you move and until the next is ready
 * (`url` undefined), then changes to it a dot at a time in the grain's order; null: no art.
 */
export function SignalArt({ url, own }: { url: string | null | undefined; own: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const shown = useRef<ImageData | null>(null)
  useEffect(() => {
    if (url === undefined) return
    let frame = 0
    let live = true
    void screenOf(url, own)
      .catch(() => screenOf(null, own))
      .then((next) => {
        const pen = canvas.current?.getContext('2d')
        if (!live || !pen) return
        const now = (shown.current ??= pen.createImageData(WIDTH, HEIGHT))
        const [from, to] = [new Uint32Array(now.data.buffer), new Uint32Array(next.buffer)]
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches
        const start = performance.now()
        const step = (time: number): void => {
          const done = still ? 1 : Math.min(1, (time - start) / TURN_MS)
          for (let i = 0; i < to.length; i++) if (from[i] !== to[i] && grainAt(i % WIDTH, Math.floor(i / WIDTH)) <= done) from[i] = to[i]
          pen.putImageData(now, 0, 0)
          if (done < 1) frame = requestAnimationFrame(step)
        }
        frame = requestAnimationFrame(step)
      })
    return () => {
      live = false
      cancelAnimationFrame(frame)
    }
  }, [url, own])
  return <canvas ref={canvas} className="signal-art" width={WIDTH} height={HEIGHT} aria-hidden="true" style={{ background: `rgb(${REDS[0].join()})` }} />
}

/** Stage pixels a dot, in a cover. */
const COVER_DOT = 2

/** A cover in dots, filling its cell where it's about that shape, else whole and standing on the cell's floor. */
export function DotCover({ url, width, height, own, near, onBroken }: { url: string; width: number; height: number; own: boolean; /** How far off the cell's shape still fills it. */ near: number; onBroken: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState<{ width: number; height: number }>()
  const broken = useRef(onBroken)
  broken.current = onBroken
  useEffect(() => {
    let live = true
    load(url)
      .then((image) => {
        const target = canvas.current
        if (!live || !target) return
        const shape = image.naturalWidth / image.naturalHeight
        const off = shape / (width / height)
        const fills = off < near && off > 1 / near
        const [w, h] = fills ? [width, height] : off > 1 ? [width, width / shape] : [height * shape, height]
        const [cols, rows] = [Math.round(w / COVER_DOT), Math.round(h / COVER_DOT)]
        const pen = penFor(cols, rows)
        const scale = Math.max(cols / image.naturalWidth, rows / image.naturalHeight)
        const [iw, ih] = [image.naturalWidth * scale, image.naturalHeight * scale]
        pen.drawImage(image, (cols - iw) / 2, (rows - ih) / 2, iw, ih)
        const dots = pen.getImageData(0, 0, cols, rows)
        toDots(dots.data, cols, { own })
        target.width = cols
        target.height = rows
        target.getContext('2d')!.putImageData(dots, 0, 0)
        setSize({ width: cols * COVER_DOT, height: rows * COVER_DOT })
      })
      .catch(() => live && broken.current())
    return () => {
      live = false
    }
  }, [url, width, height, own, near])
  return <canvas ref={canvas} width={1} height={1} style={size ?? { width: 0, height: 0 }} />
}
