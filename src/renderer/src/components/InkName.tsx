import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { InkLook } from '../theme'
import { fitName, INK_LINE, type InkFit } from './inkFit'

/** A font large names are set in. */
export interface Letters {
  family: string
  /** How tall its capitals are, as a share of its size. */
  cap: number
  /** From one line of a name to the next, and how tall a line's own block is, the same way. */
  line: number
  block: number
  /** A name's size at rest in the list, in px. */
  small: number
  /** Sizes go in steps of this: a pixel font's own pixels. */
  step: number
  /** Its weight, and how narrow it's set, as in CSS's font. */
  weight: number
  stretch?: 'semi-condensed'
  /** The room a name has in the list, and the largest it's set, where that's not what the list says (Ink's is). */
  room?: { height: number; most: number }
}
const INK_CAP = 0.859
/** Ink's: Anton (tokens.css; Henry settled on it 2026-12-30). */
const ANTON: Letters = { family: 'Anton', cap: INK_CAP, line: INK_CAP * INK_LINE, block: INK_CAP, small: 40.6 / INK_CAP, step: 1, weight: 400 }
/** Signal's: each line of the name is a solid block (signal.css), and they touch. At each `step` its pixels are whole ones of the stage's. */
const JERSEY: Letters = { family: 'Jersey 15', cap: 0.7, line: 1.1, block: 1.1, small: 43.2, step: 21.6, weight: 400, room: { height: 300, most: 132 } }
/** Iron Dude's: Tektur, at its lightest and a little narrow. */
const TEKTUR: Letters = { family: 'Tektur', cap: 0.7, line: 1.04, block: 0.92, small: 37, step: 1, weight: 400, stretch: 'semi-condensed', room: { height: 240, most: 98 } }
/** Toybox's: Chewy, on toy blocks (toy.css). */
const CHEWY: Letters = { family: 'Chewy', cap: 0.75, line: 1.02, block: 0.95, small: 37, step: 1, weight: 400, room: { height: 184, most: 98 } }
/** Stripes': Dela Gothic One, wide and heavy (stripes.css). */
const DELA: Letters = { family: 'Dela Gothic One', cap: 0.726, line: 1, block: 0.9, small: 46, step: 1, weight: 400, room: { height: 184, most: 124 } }
export const lettersOf = (ink: InkLook): Letters => (ink.stripes ? DELA : ink.signal ? JERSEY : ink.iron ? TEKTUR : ink.toy ? CHEWY : ANTON)

const AT = 200
const fontOf = (letters: Letters): string => `${letters.weight} ${letters.stretch ?? ''} ${AT}px '${letters.family}'`
let pen: CanvasRenderingContext2D | null = null
/** How wide a text is on one line, at size 1. */
export const inkWidthOf = (text: string, letters: Letters): number => {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return text.length * 0.45
  pen.font = fontOf(letters)
  return pen.measureText(text).width / AT
}

const loaded = new Set<string>()
/** Whether the font's loaded: measured before, every name would be fitted to another. */
export function useLettering(letters: Letters): boolean {
  const [, again] = useState(0)
  useEffect(() => {
    if (loaded.has(letters.family)) return
    let gone = false
    const done = (): void => {
      loaded.add(letters.family)
      if (!gone) again((n) => n + 1)
    }
    document.fonts.load(fontOf(letters), 'Aa').then(done, done)
    return () => {
      gone = true
    }
  }, [letters])
  return loaded.has(letters.family)
}

/** The lines and size that make a name largest in its room, a hair under it for what the letters' edges and rounding add. */
export function fitInk(name: string, width: number, height: number, most: number, letters: Letters): InkFit {
  const fit = fitName(name, (text) => inkWidthOf(text, letters), { width: width * 0.99, height, most: letters !== ANTON ? most : (most * 0.813) / letters.cap, line: letters.line })
  return { ...fit, size: Math.max(letters.step, Math.floor(fit.size / letters.step) * letters.step) }
}

/** A name set as large as its room allows (the Ink theme), broken where that makes it largest. */
export function InkName({ name, ink, width, height, most }: { name: string; ink: InkLook; width: number; height: number; most: number }) {
  const letters = lettersOf(ink)
  const { capitals } = ink
  const ready = useLettering(letters)
  const { lines, size } = useMemo(() => fitInk(capitals ? name.toUpperCase() : name, width, height, most, letters), [name, capitals, width, height, most, letters, ready])
  return (
    <span className="ink-name" style={{ fontSize: size, lineHeight: letters.line, fontWeight: letters.weight, fontStretch: letters.stretch } as CSSProperties}>
      {lines.map((words, i) => (
        <span key={i}>{words}</span>
      ))}
    </span>
  )
}
