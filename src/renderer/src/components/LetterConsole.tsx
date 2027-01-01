import { outOfSight } from '../sight'
import { useEffect, useRef } from 'react'
import { ConsoleSpin } from '../background/ConsoleSpin'
import { closeUp, type Frame, letterFor, REDS_FINE } from './letters'

/** Drawn this many times a second: letters changing any faster shimmer. */
const FPS = 15
/** Pixels of the model's picture looked at for each letter, across and down. */
const LOOK = 3
/** Room left round the model, as a share of it: enough that turning a little further is still in view. */
const SPARE = 0.1

/** A console turning slowly, drawn in letters (the Signal theme): its real model (ConsoleSpin), unseen, read each frame. */
export function LetterConsole({ tab, cols, rows, size, motion = 'sway', onReady }: { tab: string; cols: number; rows: number; /** The letters', in stage px. */ size: number; motion?: 'turn' | 'sway'; onReady?: () => void }) {
  const holder = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLCanvasElement>(null)
  const cell = { w: size * 0.6, h: size * 1.02 }
  const [width, height] = [Math.round(cols * cell.w), Math.round(rows * cell.h)]
  useEffect(() => {
    const pen = page.current?.getContext('2d')
    const look = document.createElement('canvas')
    look.width = cols * LOOK
    look.height = rows * LOOK
    const eye = look.getContext('2d', { willReadFrequently: true })
    if (!pen || !eye) return
    let frame = 0
    let last = 0
    // How dark and light the model is, eased from frame to frame so the letters don't flicker.
    let range: [number, number] | null = null
    // All the model has covered of its picture so far, as it turns: the letters show that, close up, not the room left round it.
    let covered: Frame | null = null
    const [light, solid] = [new Float32Array(cols * rows), new Float32Array(cols * rows)]
    const tick = (now: number): void => {
      frame = requestAnimationFrame(tick)
      if (now - last < 1000 / FPS || outOfSight()) return
      last = now
      const model = holder.current?.querySelector<HTMLCanvasElement>('canvas.ready')
      if (!model?.width) return
      eye.clearRect(0, 0, look.width, look.height)
      const from = covered ? closeUp(covered, SPARE) : { x: 0, y: 0, w: 1, h: 1 }
      eye.drawImage(model, from.x * model.width, from.y * model.height, from.w * model.width, from.h * model.height, 0, 0, look.width, look.height)
      const { data } = eye.getImageData(0, 0, look.width, look.height)
      light.fill(0)
      solid.fill(0)
      for (let y = 0; y < look.height; y++)
        for (let x = 0; x < look.width; x++) {
          const at = (y * look.width + x) * 4
          const to = Math.floor(y / LOOK) * cols + Math.floor(x / LOOK)
          light[to] += (data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11) / 255 / LOOK / LOOK
          solid[to] += data[at + 3] / 255 / LOOK / LOOK
        }
      let [x0, y0, x1, y1] = [cols, rows, 0, 0]
      for (let i = 0; i < solid.length; i++)
        if (solid[i] > 0.2) [x0, y0, x1, y1] = [Math.min(x0, i % cols), Math.min(y0, Math.floor(i / cols)), Math.max(x1, (i % cols) + 1), Math.max(y1, Math.floor(i / cols) + 1)]
      if (x1 <= x0) return
      const [left, top, right, foot] = [from.x + (x0 / cols) * from.w, from.y + (y0 / rows) * from.h, from.x + (x1 / cols) * from.w, from.y + (y1 / rows) * from.h]
      const first = !covered
      const was: Frame = covered ?? { x: left, y: top, w: right - left, h: foot - top }
      const [x, y] = [Math.min(was.x, left), Math.min(was.y, top)]
      covered = { x, y, w: Math.max(was.x + was.w, right) - x, h: Math.max(was.y + was.h, foot) - y }
      if (first) {
        last = 0
        return
      }
      let [low, high] = [1, 0]
      light.forEach((v, i) => {
        if (solid[i] > 0.9) [low, high] = [Math.min(low, v), Math.max(high, v)]
      })
      if (high <= low) return
      range = range ? [range[0] + (low - range[0]) * 0.1, range[1] + (high - range[1]) * 0.1] : [low, high]
      pen.clearRect(0, 0, width, height)
      pen.font = `600 ${size}px 'Space Mono'`
      pen.textBaseline = 'top'
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x
          if (solid[i] < 0.45) continue
          const edge = Math.abs(light[i] - (x + 1 < cols ? light[i + 1] : 0)) + Math.abs(light[i] - (y + 1 < rows ? light[i + cols] : 0))
          const { letter, shade } = letterFor((light[i] - range[0]) / (range[1] - range[0]), edge)
          pen.fillStyle = REDS_FINE[shade]
          pen.fillText(letter, x * cell.w, y * cell.h)
        }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [cols, rows, size])
  return (
    <div className="letter-console" style={{ width, height }} aria-hidden="true">
      <div ref={holder}>
        <ConsoleSpin key={tab} tab={tab} className="letter-console-model" motion={motion} arrives={false} onReady={onReady} />
      </div>
      <canvas key={tab} ref={page} width={width} height={height} />
    </div>
  )
}
