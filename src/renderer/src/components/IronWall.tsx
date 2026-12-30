import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PULL, turn, type Wheel } from './inkWheel'
import { RADIUS, tiltOf, type Wall, wallItem, wallMove } from './ironShape'

interface Entry {
  id: string
  title: string
  favorite?: boolean
}

const LONGEST_FRAME = 1 / 30
/** Rows kept each side of the middle one. */
const ROWS = 2

/** A cover in the theme's blue: drawn once, so nothing has to be filtered as the wall moves. */
export function BlueCover({ url, width, height }: { url: string; width: number; height: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let live = true
    const image = new Image()
    image.src = url
    image.decode().then(
      () => {
        const pen = canvas.current?.getContext('2d')
        if (!live || !pen) return
        const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
        const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale]
        pen.imageSmoothingQuality = 'high'
        pen.filter = 'grayscale(1) brightness(1.25)'
        pen.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
        pen.filter = 'none'
        pen.globalCompositeOperation = 'multiply'
        pen.fillStyle = '#5cc6e6'
        pen.fillRect(0, 0, width, height)
        pen.globalCompositeOperation = 'source-over'
      },
      () => undefined
    )
    return () => {
      live = false
    }
  }, [url, width, height])
  return <canvas ref={canvas} width={width} height={height} />
}

/**
 * The Iron Dude theme's Cover grid: a wall of covers curved round you, all in blue but the one in the middle, large and in
 * its own colors. The wall moves and the middle stays put: left and right go along the list, up and down a row of it. A
 * long list goes round, so there's always wall on every side. Moved from its own clock, like the names (InkWheel).
 */
export function IronWall<T extends Entry>({ items, at, wall, keyOf, coverOf, pace, table = false }: { items: T[]; at: number; wall: Wall; keyOf: (item: T) => string; coverOf?: (item: T) => string | undefined; pace: 'quick' | 'calm'; /** Toybox's: flat, in its own colors. */ table?: boolean }) {
  const { cols, width, height, step, part, pitch, grown } = wall
  const root = useRef<HTMLOListElement>(null)
  // The wall's own places, which only ever count on: `here` is the one in the middle, holding `held`.
  const here = useRef({ along: 0, down: 0 })
  const held = useRef({ at, items })
  const x = useRef<Wheel>({ at: 0, speed: 0 })
  const y = useRef<Wheel>({ at: 0, speed: 0 })
  if (held.current.at !== at || held.current.items !== items) {
    const same = held.current.items === items || keyOf(held.current.items[held.current.at] ?? items[at]) === keyOf(items[Math.min(held.current.at, items.length - 1)])
    const move = same && held.current.at !== at ? wallMove(held.current.at, at, cols, items.length) : null
    if (move) here.current = { along: here.current.along + move.along, down: here.current.down + move.down }
    else if (held.current.at !== at || !same) {
      // Somewhere else altogether: it's simply there.
      x.current = { at: here.current.along, speed: 0 }
      y.current = { at: here.current.down, speed: 0 }
    }
    held.current = { at, items }
  }

  const side = (cols - 1) / 2 + 2
  const cells: { key: string; along: number; down: number; item: T }[] = []
  for (let r = -ROWS; r <= ROWS; r++)
    for (let c = -side; c <= side; c++) {
      const i = wallItem(at, r * cols + c, cols, items.length)
      if (i === undefined) continue
      const [along, down] = [here.current.along + c, here.current.down + r]
      cells.push({ key: `${along}:${down}`, along, down, item: items[i] })
    }
  const drawn = useRef(cells)
  drawn.current = cells

  const draw = (): void => {
    drawn.current.forEach((cell, n) => {
      const el = root.current?.children[n] as HTMLElement | undefined
      if (!el) return
      const [dx, dy] = [cell.along - x.current.at, cell.down - y.current.at]
      const [ax, ay] = [Math.abs(dx), Math.abs(dy)]
      const near = Math.max(0, 1 - Math.max(ax, ay))
      const eased = near * near * (3 - 2 * near)
      const open = Math.min(1, ax)
      if (table) {
        const inRow = 1 - Math.min(1, ay)
        const x = dx * step + Math.sign(dx) * part * open * open * (3 - 2 * open) * inRow
        el.style.transform = `translate(${x.toFixed(2)}px, ${(dy * pitch).toFixed(2)}px) rotate(${(tiltOf(cell.along, cell.down) * (1 - eased) - 2 * eased).toFixed(2)}deg) scale(${(1 + (grown - 1) * eased).toFixed(4)})`
        el.style.zIndex = String(Math.round(near * 10))
        el.style.setProperty('--near', eased.toFixed(3))
        return
      }
      const angle = Math.sign(dx) * (ax * step + part * open * open * (3 - 2 * open))
      // Above and below the middle one there's nothing: it takes their room.
      const column = Math.max(0, 1 - ax)
      const shown = Math.max(near, (1 - column) * Math.max(0, Math.min(1, 1.9 - ay)) * Math.max(0, Math.min(1, side + 0.2 - ax)))
      el.style.visibility = shown > 0.01 ? '' : 'hidden'
      if (shown <= 0.01) return
      el.style.transform = `rotateY(${(-angle).toFixed(3)}deg) translate3d(0, ${(dy * pitch).toFixed(2)}px, ${-RADIUS}px) scale(${(1 + (grown * FLAT - 1) * eased).toFixed(4)})`
      el.style.opacity = (shown * (near > 0 ? 1 : Math.max(0.45, 1 - ax * step * 0.011))).toFixed(3)
      el.style.zIndex = String(Math.round(near * 10))
      el.style.setProperty('--near', eased.toFixed(3))
    })
  }
  const frame = useRef(0)
  const last = useRef(0)
  const go = useRef<(now: number) => void>(() => undefined)
  go.current = (now) => {
    const seconds = Math.min(LONGEST_FRAME, (now - last.current) / 1000)
    last.current = now
    x.current = turn(x.current, here.current.along, seconds, PULL[pace] * 0.62)
    y.current = turn(y.current, here.current.down, seconds, PULL[pace] * 0.62)
    draw()
    const settled = x.current.at === here.current.along && y.current.at === here.current.down
    frame.current = settled ? 0 : requestAnimationFrame((t) => go.current(t))
  }
  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      x.current = { at: here.current.along, speed: 0 }
      y.current = { at: here.current.down, speed: 0 }
    }
    draw()
    if (frame.current || (x.current.at === here.current.along && y.current.at === here.current.down)) return
    last.current = performance.now()
    frame.current = requestAnimationFrame((t) => go.current(t))
  })
  useLayoutEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    []
  )

  return (
    <div className={table ? 'toy-table' : 'iron-wall'} aria-hidden="true">
      <ol ref={root}>
        {cells.map(({ key, item }) => (
          <li key={key} style={{ width, height, left: -width / 2, top: -height / 2 }}>
            <WallCover key={keyOf(item)} title={item.title} favorite={item.favorite} cover={coverOf?.(item)} width={width} height={height} plain={table} />
          </li>
        ))}
      </ol>
    </div>
  )
}

/** The wall's middle as seen: a cover there is this much smaller than its own size (iron.css's perspective and depth). */
const FLAT = (1150 - 1130 + RADIUS) / 1150

function WallCover({ title, favorite, cover, width, height, plain }: { title: string; favorite?: boolean; cover?: string; width: number; height: number; plain: boolean }) {
  const [broken, setBroken] = useState(false)
  return (
    <>
      {cover && !broken ? (
        <>
          {!plain && <BlueCover url={cover} width={width} height={height} />}
          <img src={cover} alt="" decoding="async" onError={() => setBroken(true)} />
        </>
      ) : (
        <span className="iron-no-cover">{title}</span>
      )}
      {favorite && <span className="list-cover-star">★</span>}
    </>
  )
}
