import { useLayoutEffect, useRef } from 'react'
import type { InkLook } from '../theme'
import { fitInk, inkWidthOf, lettersOf, useLettering } from './InkName'
import { STRIPE_CREAM, stripeAt } from '../stripes'
import { BAND, BAND_LIFT, BAND_ROWS, bandEdges, between, growthAt, piecesOf, PULL, spread, TOY_ROWS, turn, type Piece, type Wheel } from './inkWheel'

/** Names in sight each side, and how many are kept drawn: the wheel can be a few rows behind you. */
const EACH_SIDE = 4
const KEPT = EACH_SIDE + 4
/** Toybox's: names in sight each side, and how wide their blocks are. */
const TOY_SIDE = 3
const TOY_WIDE = { small: 640, big: 720 }
/** The least room between a name and the next, in px. */
const APART = 16
/** Never a longer frame than this: after a hitch it carries on, not leaps. */
const LONGEST_FRAME = 1 / 30

interface Set {
  small: number
  big: number
  lines: number
  pieces: Piece[]
}

const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/**
 * The Ink list's names as one wheel (Henry 2026-12-29/30): a single place along the list follows the cursor with a speed
 * of its own, and each name's place, size and color come only from how far it is from the middle. So a press, a held
 * button and a change of mind are all one motion, and there's always a large name. Drawn from its own clock, not React's.
 * The list's title button is under the middle one, unseen (ink.css): it has the cursor, and keeps the facts' place.
 */
export function InkWheel<T extends { title: string }>({ items, at, keyOf, colorOf, width, most, ink }: { items: T[]; at: number; keyOf: (item: T) => string; colorOf: (item: T) => string; width: number; most: number; ink: InkLook }) {
  const { capitals, pace } = ink
  const letters = lettersOf(ink)
  // Signal and Iron Dude color their names in their styles.
  const styled = !!(ink.signal || ink.iron || ink.toy || ink.stripes)
  // Iron Dude's names stand on a curve.
  const curve = ink.iron ? 78 : 0
  // Toybox's are each on a toy block, which grows with it.
  const blocks = !!ink.toy
  // Stripes' each a band the whole width.
  const bands = !!ink.stripes
  const ready = useLettering(letters)
  const list = useRef<HTMLOListElement>(null)
  const wheel = useRef<Wheel>({ at, speed: 0 })
  const target = useRef(at)
  const frame = useRef(0)
  const last = useRef(0)

  // Each name's sizes and pieces, once.
  const sets = useRef(new Map<string, Set>())
  const setFor = useRef('')
  const kind = [letters.family, capitals, width, most, ready].join()
  if (setFor.current !== kind) {
    setFor.current = kind
    sets.current.clear()
  }
  const setOf = (title: string): Set => {
    let set = sets.current.get(title)
    if (!set) {
      const name = capitals ? title.toUpperCase() : title
      const { lines, size } = letters.room ? fitInk(name, width, letters.room.height, letters.room.most, letters) : fitInk(name, width, most, most, letters)
      set = { small: Math.min(letters.small, (width * 0.99) / inkWidthOf(name, letters)), big: size, lines: lines.length, pieces: piecesOf(name, lines, (text) => inkWidthOf(text, letters)) }
      sets.current.set(title, set)
    }
    return set
  }

  const first = Math.max(0, at - KEPT)
  const kept = items.slice(first, at + KEPT + 1)
  const shown = useRef({ first, kept, setOf, colorOf, letters, styled, curve, blocks, bands })
  shown.current = { first, kept, setOf, colorOf, letters, styled, curve, blocks, bands }

  const draw = useRef(() => {
    const root = list.current
    if (!root) return
    const { first, kept, setOf, colorOf, letters, styled, curve, blocks, bands } = shown.current
    const sides = blocks ? TOY_SIDE : EACH_SIDE
    const looks = kept.map((item, n) => {
      const d = first + n - wheel.current.at
      const set = setOf(item.title)
      const grown = growthAt(d)
      const size = set.small + (set.big - set.small) * grown
      // Lines part first, then slide back to the left: a word never crosses the one it was after.
      const down = between(0, 0.45, grown)
      return { d, set, grown, size, down, tall: bands ? BAND.small + (BAND.big - BAND.small) * grown : size * (letters.block + (set.lines - 1) * letters.line * down) + (blocks ? 39 + 14 * grown : 0) }
    })
    const places = bands ? spread(looks, 0, BAND_ROWS) : blocks ? spread(looks, 20, TOY_ROWS) : spread(looks, APART)
    const edges = bands ? bandEdges(places, looks.map((l) => l.tall)) : null
    kept.forEach((item, n) => {
      const el = root.children[n] as HTMLElement | undefined
      if (!el) return
      const { d, set, grown, size, down, tall } = looks[n]
      const away = Math.abs(d)
      const seen = Math.max(0, Math.min(1, sides + 1 - away))
      el.style.visibility = seen ? '' : 'hidden'
      if (!seen) return
      const grey = 150 - 25 * Math.max(0, Math.min(3, away - 1))
      const tint = between(0, 0.8, grown)
      el.style.transform = `translate(${(curve * -((d / 4.6) ** 2)).toFixed(2)}px, ${places[n].toFixed(2)}px)`
      // Signal's colors, and Iron Dude's, are their styles': the one nearest the middle is a solid block, the rest fade with distance.
      el.toggleAttribute('data-on', styled && (away < 0.5 || (away === 0.5 && d > 0)))
      el.style.opacity = (edges ? 1 : styled ? seen * Math.min(1, 1.06 - 0.12 * away) : seen).toFixed(3)
      el.style.color = styled ? '' : `rgb(${rgb(colorOf(item)).map((c) => Math.round(grey + (c - grey) * tint)).join()})`
      const back = between(0.2, 0.85, grown)
      if (blocks) {
        const block = el.lastElementChild as HTMLElement
        const wide = between(0, 1, grown)
        el.style.transform += ` rotate(${(-2 * wide).toFixed(2)}deg)`
        block.style.width = `${(TOY_WIDE.small - 24 * Math.max(0, away - 1) + (TOY_WIDE.big - TOY_WIDE.small) * wide).toFixed(1)}px`
        block.style.height = `${tall.toFixed(1)}px`
        block.style.transform = `translate(${(-32 - 12 * wide).toFixed(1)}px, -50%)`
        block.style.setProperty('--on', wide.toFixed(3))
      }
      if (edges) {
        const band = el.lastElementChild as HTMLElement
        // A pixel over the next, so no line shows between them.
        band.style.top = `${(edges[n].top - places[n]).toFixed(2)}px`
        band.style.height = `${(edges[n].bottom - edges[n].top + 1).toFixed(2)}px`
        ;(band.firstElementChild as HTMLElement).style.opacity = between(0.35, 1, grown).toFixed(3)
      }
      const lift = bands ? BAND_LIFT * between(0.2, 1, grown) : 0
      set.pieces.forEach((piece, p) => {
        const part = el.children[p] as HTMLElement | undefined
        if (!part) return
        const x = (piece.x + (piece.bigX - piece.x) * back) * size
        const y = (piece.line - (set.lines - 1) / 2) * letters.line * size * down - lift
        part.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(size / set.small).toFixed(4)})`
        if (piece.dash) part.style.opacity = (1 - down).toFixed(3)
      })
    })
    // The facts are the game's you're on: there once its name is.
    const about = root.closest('.list-main')?.querySelector<HTMLElement>('.list-about')
    if (about) about.style.opacity = (1 - between(0.03, 0.4, Math.abs(target.current - wheel.current.at))).toFixed(3)
  })

  const pull = PULL[pace]
  const step = useRef<(now: number) => void>(() => undefined)
  step.current = (now) => {
    const seconds = Math.min(LONGEST_FRAME, (now - last.current) / 1000)
    last.current = now
    wheel.current = turn(wheel.current, target.current, seconds, pull)
    draw.current()
    frame.current = wheel.current.at === target.current ? 0 : requestAnimationFrame((t) => step.current(t))
  }

  // Another list, or this one sorted or filtered: it's simply there.
  const keys = useRef<T[]>(items)
  useLayoutEffect(() => {
    const same = keys.current === items || (keys.current.length === items.length && keyOf(keys.current[0]) === keyOf(items[0]) && keys.current[at] && keyOf(keys.current[at]) === keyOf(items[at]))
    keys.current = items
    target.current = at
    if (!same || matchMedia('(prefers-reduced-motion: reduce)').matches) wheel.current = { at, speed: 0 }
    draw.current()
    if (!frame.current && wheel.current.at !== at) {
      last.current = performance.now()
      frame.current = requestAnimationFrame((t) => step.current(t))
    }
  })
  useLayoutEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    []
  )

  return (
    <ol className="ink-names" ref={list} aria-hidden="true" style={{ fontFamily: `'${letters.family}'`, fontWeight: letters.weight, fontStretch: letters.stretch }}>
      {kept.map((item, n) => {
        const set = setOf(item.title)
        return (
          <li key={keyOf(item)} style={{ fontSize: set.small }}>
            {set.pieces.map((piece, p) => (
              <span key={p}>{piece.text}</span>
            ))}
            {blocks && <i />}
            {bands && <b style={{ background: stripeAt(first + n) }}><b style={{ background: STRIPE_CREAM }} /></b>}
          </li>
        )
      })}
    </ol>
  )
}
