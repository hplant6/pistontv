import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { InkLetters } from '../../../shared/theme'
import { fitName, INK_LINE } from './inkFit'

/** Each font's name and weight (tokens.css), and how tall its capitals are, as a share of its size: names are the same height in any. */
const LETTERS: Record<InkLetters, { family: string; weight: number; cap: number }> = {
  fjalla: { family: 'Fjalla One', weight: 400, cap: 0.844 },
  anton: { family: 'Anton', weight: 400, cap: 0.859 },
  oswald: { family: 'Oswald', weight: 700, cap: 0.813 },
  league: { family: 'League Gothic', weight: 400, cap: 0.75 },
  barlow: { family: 'Barlow Condensed', weight: 800, cap: 0.703 },
  shoulders: { family: 'Big Shoulders', weight: 900, cap: 0.813 }
}
/** Measured this large, past where Big Shoulders' optical size stops changing its shapes. */
const AT = 200
const fontOf = (letters: InkLetters): string => `${LETTERS[letters].weight} ${AT}px '${LETTERS[letters].family}'`
let pen: CanvasRenderingContext2D | null = null
const widthIn = (letters: InkLetters) => (text: string): number => {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return text.length * 0.45
  pen.font = fontOf(letters)
  return pen.measureText(text).width / AT
}

const loaded = new Set<InkLetters>()
/** Whether the lettering's loaded: measured before, every name would be fitted to another font. */
function useLettering(letters: InkLetters): boolean {
  const [, again] = useState(0)
  useEffect(() => {
    if (loaded.has(letters)) return
    let gone = false
    const done = (): void => {
      loaded.add(letters)
      if (!gone) again((n) => n + 1)
    }
    document.fonts.load(fontOf(letters), 'Aa').then(done, done)
    return () => {
      gone = true
    }
  }, [letters])
  return loaded.has(letters)
}

/** A name set as large as its room allows (the Ink theme), broken where that makes it largest. */
export function InkName({ name, letters, capitals, width, height, most }: { name: string; letters: InkLetters; capitals: boolean; width: number; height: number; most: number }) {
  const ready = useLettering(letters)
  const { cap, weight } = LETTERS[letters]
  const line = cap * INK_LINE
  const { lines, size } = useMemo(
    // A hair under the room, for what the letters' edges and rounding add.
    () => fitName(capitals ? name.toUpperCase() : name, widthIn(letters), { width: width * 0.99, height, most: (most * 0.813) / cap, line }),
    [name, letters, capitals, width, height, most, ready]
  )
  return (
    <span className="ink-name" style={{ fontSize: size, lineHeight: line, fontWeight: weight } as CSSProperties}>
      {lines.map((words, i) => (
        <span key={i}>{words}</span>
      ))}
    </span>
  )
}
