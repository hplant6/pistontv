import { Fragment, useEffect, useRef, useState } from 'react'
import type { ConsoleBackdropQuality } from '../../../shared/types'
import { EXHIBITS, MUSEUM_COLORS, type Exhibit } from '../background/museum/exhibits'
import { nextMove, tour } from '../background/museum/moves'
import { exhibitsFor } from '../background/museum/yours'
import type { Museum } from '../background/museum/scene'
import { useGpuGeneration } from '../background/gpuRecovery'
import { onScreensaverStep } from '../input/idle'

/** The last model and its words fading out, then (the colour changing meanwhile) the next's in (app.css's museum transitions). */
const OUT_MS = 1100
const IN_MS = 1800
/** How long each is up once it's in: its story read at an easy pace, and the camera's move kept slow. */
const HOLD_MS = 27_000
/** This many in a row that won't load: there are no models in this build. */
const GIVE_UP = 4
/** The words sit a little differently each time, so they don't wear into an OLED. */
const NUDGE = 14

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const nudge = (): number => Math.round((Math.random() * 2 - 1) * NUDGE)

/** The words' column, as app.css has it, and the largest a name is. */
const COLUMN = 610
const NAME_MAX = 108
let ruler: CanvasRenderingContext2D | null = null

/** A name's lines can break only at these: not at TurboGrafx-16's hyphen, nor before the 2 of PlayStation 2. */
const pieces = (name: string): string[] => name.split(/ (?!\S{1,2}$)/)

/** The name as large as its widest word lets it be. */
function nameSize(name: string): number {
  ruler ??= document.createElement('canvas').getContext('2d')!
  const family = getComputedStyle(document.querySelector('.stage') ?? document.body).getPropertyValue('--font-display') || 'sans-serif'
  ruler.font = `700 100px ${family}`
  const widest = Math.max(...pieces(name).map((word) => ruler!.measureText(word).width))
  return Math.min(name.length > 16 ? 88 : NAME_MAX, Math.floor((COLUMN * 98) / widest))
}

/**
 * The Console Museum screensaver (Henry 2026-12-26): the collection one at a time on flat bright colours, as the website's
 * models page shows them: the name, who made it and when, and its story, while the camera moves slowly over the model.
 * Left and right step through. `tabs`: only the machines those tabs are for (null: every one). `otherwise` if nothing can be shown (a build without the models, no WebGL).
 */
export function MuseumShow({ tabs, clock, logo, otherwise }: { tabs: string[] | null; clock: React.ReactNode; logo: React.ReactNode; otherwise: React.ReactNode }) {
  const holder = useRef<HTMLDivElement>(null)
  const generation = useGpuGeneration()
  const [quality, setQuality] = useState<ConsoleBackdropQuality | null>(null)
  const [on, setOn] = useState<{ exhibit: Exhibit; x: number; y: number } | null>(null)
  const [words, setWords] = useState(false)
  const [model, setModel] = useState(false)
  const [failed, setFailed] = useState(false)
  // Kept through a restart (the GPU reset): the tour goes on from where it was.
  const trip = useRef<{ order: Exhibit[]; at: number }>({ order: [], at: -1 })

  useEffect(() => {
    window.steamtv.getBackdrop().then((backdrop) => setQuality(backdrop.consoleBackdropQuality))
  }, [])

  useEffect(() => {
    if (!quality) return
    const canvas = document.createElement('canvas')
    canvas.className = 'studio-canvas'
    holder.current?.appendChild(canvas)
    let museum: Museum | null = null
    let stopped = false
    let request = 0
    let failures = 0
    let last: string | null = null
    let timer: ReturnType<typeof setTimeout>

    const go = async (step: 1 | -1): Promise<void> => {
      clearTimeout(timer)
      const mine = ++request
      const over = (): boolean => stopped || mine !== request
      const t = trip.current
      t.at = Math.max(0, t.at + step)
      if (t.at >= t.order.length) {
        const after = t.order.at(-1) ?? null
        // The one just seen is kept, to step back to.
        t.order = [...(after ? [after] : []), ...tour(exhibitsFor(EXHIBITS, tabs), after)]
        t.at = after ? 1 : 0
      }
      const exhibit = t.order[t.at]
      setWords(false)
      setModel(false)
      await wait(OUT_MS)
      if (over()) return
      setOn({ exhibit, x: nudge(), y: nudge() })
      setWords(true)
      const move = nextMove(last)
      last = move.name
      try {
        if (!(await museum!.show(exhibit, move)) || over()) return
      } catch (err) {
        if (over()) return
        console.error(`steamtv: museum: ${exhibit.model} unavailable:`, err)
        if (++failures >= GIVE_UP) return setFailed(true)
        return void go(step === -1 && t.at > 0 ? -1 : 1)
      }
      failures = 0
      museum!.start(IN_MS + HOLD_MS + OUT_MS)
      setModel(true)
      timer = setTimeout(() => void go(1), IN_MS + HOLD_MS)
    }

    import('../background/museum/scene')
      .then(({ openMuseum }) => {
        if (stopped) return
        museum = openMuseum(canvas, quality)
        void go(1)
      })
      .catch((err) => {
        console.error('steamtv: museum unavailable:', err)
        if (!stopped) setFailed(true)
      })
    const unstep = onScreensaverStep((direction) => museum && void go(direction === 'left' || direction === 'up' ? -1 : 1))
    return () => {
      stopped = true
      clearTimeout(timer)
      unstep()
      museum?.stop()
      canvas.remove()
    }
  }, [quality, generation, tabs])

  if (failed) return <>{otherwise}</>
  const exhibit = on?.exhibit
  return (
    <div className="museum" style={{ backgroundColor: exhibit ? MUSEUM_COLORS[exhibit.color] : undefined }}>
      <div className={`museum-model${model ? ' in' : ''}`} ref={holder} />
      {/* The page's colour over the model's left, so it never runs under the words. */}
      <div className="museum-margin" style={{ backgroundColor: exhibit ? MUSEUM_COLORS[exhibit.color] : undefined }} />
      {on && exhibit && (
        <div className={`museum-words${words ? ' in' : ''}`} style={{ left: 96 + on.x, bottom: 92 + on.y }}>
          <h1 className="museum-name" style={{ fontSize: nameSize(exhibit.name) }}>
            {pieces(exhibit.name).map((word, i) => (
              <Fragment key={i}>
                {i > 0 && ' '}
                <span>{word}</span>
              </Fragment>
            ))}
          </h1>
          <p className="museum-made">
            {exhibit.maker}, {exhibit.about ? 'about ' : ''}
            {exhibit.year}
          </p>
          <p className="museum-story">{exhibit.story}</p>
        </div>
      )}
      {clock}
      {logo}
    </div>
  )
}
