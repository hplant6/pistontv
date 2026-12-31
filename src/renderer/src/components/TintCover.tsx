import { useEffect, useRef } from 'react'
import { stripeAt } from '../stripes'
import { useInk } from '../theme'

/** Covers are drawn this much larger than the stage has them: it's scaled up on a 4K TV. */
const FINER = 1.5

/** Draws a cover in black and one color over the whole canvas: filling it, or (`whole`) all of it, on its floor or in its middle. */
function drawTint(canvas: HTMLCanvasElement, image: HTMLImageElement, color: string, whole: 'floor' | 'middle' | false): void {
  const pen = canvas.getContext('2d')
  if (!pen) return
  const { width: w, height: h } = canvas
  const [across, down] = [w / image.naturalWidth, h / image.naturalHeight]
  const scale = whole ? Math.min(across, down) : Math.max(across, down)
  const [iw, ih] = [image.naturalWidth * scale, image.naturalHeight * scale]
  const [x, y] = whole === 'floor' ? [0, h - ih] : [(w - iw) / 2, (h - ih) / 2]
  pen.clearRect(0, 0, w, h)
  pen.imageSmoothingQuality = 'high'
  pen.filter = 'grayscale(1) contrast(1.15) brightness(1.2)'
  pen.drawImage(image, x, y, iw, ih)
  pen.filter = 'none'
  pen.globalCompositeOperation = 'multiply'
  pen.fillStyle = color
  pen.fillRect(Math.max(0, x), Math.max(0, y), Math.min(w, iw), Math.min(h, ih))
  pen.globalCompositeOperation = 'source-over'
}

/** A cover in black and one color (the Stripes theme): drawn once, so nothing has to be filtered as the grid moves. Fills its cell if it's `near` its shape, else stands whole on its floor. */
export function TintCover({ url, width, height, near, color }: { url: string; width: number; height: number; near: number; color: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [w, h] = [Math.round(width * FINER), Math.round(height * FINER)]
  useEffect(() => {
    let live = true
    const image = new Image()
    image.src = url
    image.decode().then(
      () => {
        if (!live || !canvas.current) return
        const off = (h * image.naturalWidth) / (image.naturalHeight * w)
        drawTint(canvas.current, image, color, off < near && off > 1 / near ? false : 'floor')
      },
      () => undefined
    )
    return () => {
      live = false
    }
  }, [url, w, h, near, color])
  return <canvas ref={canvas} className="tint-cover" width={w} height={h} style={{ width, height }} />
}

/** How far off the screen a card's cover is drawn, and let go of. */
const AHEAD = '500px 700px'
const watchers = new WeakMap<Element, { io: IntersectionObserver; of: Map<Element, (near: boolean) => void> }>()
function watchNear(root: Element, el: Element, tell: (near: boolean) => void): () => void {
  let watcher = watchers.get(root)
  if (!watcher) {
    const of = new Map<Element, (near: boolean) => void>()
    watcher = { of, io: new IntersectionObserver((seen) => seen.forEach((s) => of.get(s.target)?.(s.isIntersecting)), { root, rootMargin: AHEAD }) }
    watchers.set(root, watcher)
  }
  const { io, of } = watcher
  of.set(el, tell)
  io.observe(el)
  return () => {
    of.delete(el)
    io.unobserve(el)
  }
}

/**
 * Over a card's art in Sections (the Stripes theme; nothing in the others): its cover tinted, by its `place` in its row or
 * grid (the card's own color there: stripes.css's --tint). A tab makes all its cards at once, thousands on some, so each
 * is drawn only near the screen and let go of past it.
 */
export function CardTint({ url, place, whole = false }: { url: string; place: number; whole?: boolean }) {
  const on = useInk()?.stripes?.covers === 'tinted'
  const canvas = useRef<HTMLCanvasElement>(null)
  const color = stripeAt(place)
  useEffect(() => {
    const el = canvas.current
    const root = el?.closest('.page-viewport')
    if (!on || !el || !root) return
    let near = false
    const stop = watchNear(root, el, (now) => {
      if (now === near) return
      near = now
      if (!now) {
        el.width = el.height = 0
        return
      }
      const image = new Image()
      image.src = url
      image.decode().then(
        () => {
          if (!near) return
          el.width = Math.round(el.clientWidth * FINER)
          el.height = Math.round(el.clientHeight * FINER)
          drawTint(el, image, color, whole && 'middle')
        },
        () => undefined
      )
    })
    return () => {
      near = false
      stop()
    }
  }, [on, url, color, whole])
  return on ? <canvas ref={canvas} className="card-tint" width={0} height={0} aria-hidden="true" /> : null
}
