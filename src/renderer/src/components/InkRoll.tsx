import { useLayoutEffect, useRef } from 'react'
import type { InkLook } from '../theme'
import { stripeAt } from '../stripes'
import { inkWidthOf, lettersOf, useLettering } from './InkName'
import { BAND_ROLL, bandPlace, INK_ROLL, type Roll, rolledTo, rollPlace, ROLL_MS, rollTo } from './inkRoll'

/** Names in sight each side, and how many are kept drawn: the roll can be a few rows behind you. */
const EACH_SIDE = 4
const KEPT = EACH_SIDE + 5

/**
 * The names above and below the large one, rolling past behind it as in Apex (inkRoll.ts). The large one is the list's own
 * title, over them, and changes at once; the one you're on is behind it, unseen. Drawn from its own clock, not React's.
 */
export function InkRoll<T extends { title: string }>({ items, at, keyOf, width, ink }: { items: T[]; at: number; keyOf: (item: T) => string; width: number; ink: InkLook }) {
  const letters = lettersOf(ink)
  const bands = !!ink.stripes
  const ms = ROLL_MS[ink.pace]
  useLettering(letters)
  const list = useRef<HTMLOListElement>(null)
  const roll = useRef<Roll>({ from: at, to: at, since: 0 })
  const frame = useRef(0)
  const first = Math.max(0, at - KEPT)
  const kept = items.slice(first, at + KEPT + 1)

  const draw = useRef<(now: number) => void>(() => undefined)
  draw.current = (now) => {
    const middle = rolledTo(roll.current, now, ms)
    kept.forEach((_, n) => {
      const el = list.current?.children[n] as HTMLElement | undefined
      if (!el) return
      const d = first + n - middle
      const away = Math.abs(d)
      const seen = away < EACH_SIDE + 1
      el.style.visibility = seen ? '' : 'hidden'
      if (!seen) return
      el.style.transform = `translateY(${(bands ? bandPlace(d, BAND_ROLL) : rollPlace(d, INK_ROLL)).toFixed(2)}px)`
      if (!bands) {
        const grey = Math.round(150 - 25 * Math.max(0, Math.min(3, away - 1)))
        el.style.color = `rgb(${grey},${grey},${grey})`
        el.style.opacity = Math.min(1, EACH_SIDE + 1 - away).toFixed(3)
      }
    })
    frame.current = middle === roll.current.to ? 0 : requestAnimationFrame((t) => draw.current(t))
  }

  const was = useRef({ items, at })
  useLayoutEffect(() => {
    const before = was.current
    was.current = { items, at }
    // Another list, or this one sorted or filtered: it's simply there.
    const same = before.items === items || (before.items.length === items.length && !!items[before.at] && keyOf(before.items[before.at]) === keyOf(items[before.at]))
    const now = performance.now()
    if (!same || matchMedia('(prefers-reduced-motion: reduce)').matches) roll.current = { from: at, to: at, since: now }
    else if (at !== roll.current.to) roll.current = rollTo(rolledTo(roll.current, now, ms), at, now)
    cancelAnimationFrame(frame.current)
    draw.current(now)
  })
  useLayoutEffect(() => () => cancelAnimationFrame(frame.current), [])

  return (
    <>
      <ol className="ink-names rolling" ref={list} aria-hidden="true" style={{ fontFamily: `'${letters.family}'`, fontWeight: letters.weight }}>
        {kept.map((item, n) => {
          const name = ink.capitals ? item.title.toUpperCase() : item.title
          return (
            <li key={`${letters.family} ${keyOf(item)}`} style={{ fontSize: Math.min(letters.small, (width * 0.99) / inkWidthOf(name, letters)) }}>
              <span>{name}</span>
              {bands && <b style={{ background: stripeAt(first + n) }} />}
            </li>
          )
        })}
      </ol>
      {bands && <div className="stripes-plate" aria-hidden="true" />}
    </>
  )
}
