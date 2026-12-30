import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { fitName, INK_LINE, type InkFit } from './inkFit'

/** Ink's font (tokens.css; Henry settled on it 2026-12-30), and how tall its capitals are, as a share of its size. */
export const INK_FAMILY = 'Anton'
export const INK_CAP = 0.859
const AT = 200
const FONT = `400 ${AT}px '${INK_FAMILY}'`
let pen: CanvasRenderingContext2D | null = null
/** How wide a text is on one line, at size 1. */
export const inkWidthOf = (text: string): number => {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return text.length * 0.45
  pen.font = FONT
  return pen.measureText(text).width / AT
}

let loaded = false
/** Whether the font's loaded: measured before, every name would be fitted to another. */
export function useLettering(): boolean {
  const [, again] = useState(0)
  useEffect(() => {
    if (loaded) return
    let gone = false
    const done = (): void => {
      loaded = true
      if (!gone) again((n) => n + 1)
    }
    document.fonts.load(FONT, 'Aa').then(done, done)
    return () => {
      gone = true
    }
  }, [])
  return loaded
}

/** The lines and size that make a name largest in its room, a hair under it for what the letters' edges and rounding add. */
export const fitInk = (name: string, width: number, height: number, most: number): InkFit =>
  fitName(name, inkWidthOf, { width: width * 0.99, height, most: (most * 0.813) / INK_CAP, line: INK_CAP * INK_LINE })

/** A name set as large as its room allows (the Ink theme), broken where that makes it largest. */
export function InkName({ name, capitals, width, height, most }: { name: string; capitals: boolean; width: number; height: number; most: number }) {
  const ready = useLettering()
  const { lines, size } = useMemo(() => fitInk(capitals ? name.toUpperCase() : name, width, height, most), [name, capitals, width, height, most, ready])
  return (
    <span className="ink-name" style={{ fontSize: size, lineHeight: INK_CAP * INK_LINE, fontWeight: 400 } as CSSProperties}>
      {lines.map((words, i) => (
        <span key={i}>{words}</span>
      ))}
    </span>
  )
}
