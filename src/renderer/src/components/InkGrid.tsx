import { type CSSProperties, useRef, useState } from 'react'
import { useInk } from '../theme'
import { DotCover } from './SignalArt'
import { BlueCover } from './IronWall'
import { TintCover } from './TintCover'
import { tintAt } from '../stripes'
import { INK_GAP, INK_ROW_GAP, INK_TOP, INK_WIDTH, type InkCells, rowSlide } from './inkShape'

// The Ink theme's Cover grid (Henry 2026-12-29): the name large across the top (ListView's title), and the covers under it
// the whole width of the screen, black and white and dark but for the one you're on.

interface Entry {
  id: string
  title: string
  favorite?: boolean
}

/** Close enough to its cell's shape, a cover fills it; else it's whole, standing on the cell's floor. */
const NEAR = 1.14

function Cover({ entry, cover, width, height, on, color }: { entry: Entry; cover?: string; width: number; height: number; on: boolean; /** What Stripes tints it. */ color: string }) {
  const ink = useInk()
  const signal = ink?.signal
  // A cover that won't load is a game without one.
  const [broken, setBroken] = useState<string>()
  return (
    <span className="ink-cover" style={{ width, height, ...(ink?.stripes && { '--tint': color }) } as CSSProperties}>
      {cover && cover !== broken && signal ? (
        <DotCover url={cover} width={width} height={height} own={on && signal.art === 'color'} near={NEAR} onBroken={() => setBroken(cover)} />
      ) : cover && cover !== broken ? (
        <>
        {ink?.iron && !on && <BlueCover url={cover} width={width} height={height} />}
        {ink?.stripes?.covers === 'tinted' && <TintCover url={cover} width={width} height={height} near={NEAR} color={color} />}
        <img
          src={cover}
          alt=""
          decoding="async"
          onError={() => setBroken(cover)}
          onLoad={({ currentTarget: img }) => {
            const off = img.naturalWidth / img.naturalHeight / (width / height)
            img.toggleAttribute('data-fills', off < NEAR && off > 1 / NEAR)
          }}
        />
        </>
      ) : (
        <span className="ink-no-cover">{entry.title}</span>
      )}
      {entry.favorite && <span className="list-cover-star">★</span>}
    </span>
  )
}

/** A tab's covers: the rows near the cursor, each cover one element kept as the cursor moves, so the grid slides a row at a time. */
export function InkGrid<T extends Entry>({ items, at, cells, keyOf, coverOf }: { items: T[]; at: number; cells: InkCells; keyOf: (item: T) => string; coverOf?: (item: T) => string | undefined }) {
  const { cols, width, height } = cells
  const row = Math.floor(at / cols)
  // The top row in view: moved only when the cursor leaves the two whole ones (kept between renders).
  const top = useRef(row)
  if (row < top.current) top.current = row
  if (row > top.current + 1) top.current = row - 1
  const first = Math.max(0, (top.current - 1) * cols)
  return (
    <ol className="ink-grid" aria-hidden="true">
      {items.slice(first, (top.current + 4) * cols).map((entry, n) => {
        const i = first + n
        const r = Math.floor(i / cols) - top.current
        return (
          <li key={keyOf(entry)} data-on={i === at ? '' : undefined} data-past={r < 0 ? '' : undefined} style={{ transform: `translate(${(i % cols) * (width + INK_GAP)}px, ${INK_TOP + r * (height + INK_ROW_GAP)}px)` } as CSSProperties}>
            <Cover entry={entry} cover={coverOf?.(entry)} width={width} height={height} on={i === at} color={tintAt(i % cols, Math.floor(i / cols))} />
          </li>
        )
      })}
    </ol>
  )
}

export interface InkRow<T> {
  id: string
  name: string
  items: T[]
  /** Where its cursor is, or was left. */
  at: number
  /** How tall its covers are; each is as wide as its own shape makes it. */
  height: number
}

/** Home's lists: two in view, the one you're in the upper (the lower, for the last), each its name over a row of covers. */
const ROW_PITCH = 342
export function InkRows<T extends Entry>({ rows, list, shapeOf, keyOf, coverOf }: { rows: InkRow<T>[]; list: string; shapeOf: (item: T, row: string) => number; keyOf: (item: T) => string; coverOf?: (item: T) => string | undefined }) {
  const current = rows.findIndex((r) => r.id === list)
  const top = Math.max(0, Math.min(current, rows.length - 2))
  const slides = useRef(new Map<string, number>())
  return (
    <div className="ink-rows" aria-hidden="true">
      {rows.map((row, n) => {
        const r = n - top
        if (r < -1 || r > 2) return null
        const on = n === current
        let x = 0
        const placed = row.items.map((entry, place) => {
          const width = Math.round(row.height * shapeOf(entry, row.id))
          const left = x
          x += width + INK_GAP
          return { entry, left, width, place }
        })
        const here = placed[Math.min(row.at, placed.length - 1)]
        const slide = here ? rowSlide(Math.max(0, Math.min(slides.current.get(row.id) ?? 0, x - INK_GAP - INK_WIDTH)), here.left, here.width) : 0
        slides.current.set(row.id, slide)
        return (
          <section key={row.id} data-on={on ? '' : undefined} data-away={r < 0 || r > 1 ? '' : undefined} style={{ transform: `translateY(${INK_TOP + r * ROW_PITCH}px)` }}>
            <h3>
              {row.name}
              {on && row.items.length > 0 && <span className="ink-count">{`${row.at + 1} of ${row.items.length}`}</span>}
            </h3>
            <ol>
              {placed
                .filter((p) => p.left + p.width > slide - 500 && p.left < slide + INK_WIDTH + 500)
                .map(({ entry, left, width, place }) => (
                  <li key={keyOf(entry)} data-on={on && entry === here?.entry ? '' : undefined} style={{ transform: `translateX(${left - slide}px)` }}>
                    <Cover entry={entry} cover={coverOf?.(entry)} width={width} height={row.height} on={on && entry === here?.entry} color={tintAt(place, n)} />
                  </li>
                ))}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
