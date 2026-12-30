import type { ReactNode } from 'react'
import type { ToyBarShape } from '../../../shared/theme'

// The Toybox theme's top bar (toy.css: .toy-bar): solid behind the tabs, its lower edge the shape chosen in Settings →
// Theme (Henry 2026-12-30). Drawn over what scrolls by under it, so nothing hangs lower than a page starts (118).

const W = 1920
const times = <T,>(n: number, of: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => of(i))

const PANELS = 24
const PANEL = W / PANELS
const FALL = 72
const panel = (i: number): string => `M${i * PANEL} 0h${PANEL}V${FALL}a${PANEL / 2} 22 0 0 1 ${-PANEL} 0Z`

const wave = (y: number, high: number, turns: number, from = 0): string => `M0 0H${W}${times(W / 8 + 1, (i) => W - i * 8).map((x) => `L${x} ${(y + high * Math.sin((2 * Math.PI * turns * x) / W + from)).toFixed(1)}`).join('')}Z`
const WAVE = wave(77, 8, 7)
const BEHIND = wave(88, 9, 7, 2.4)

const CURVED = `M0 0H${W}V112C${W - 90} 112 ${W - 130} 78 ${W - 270} 78H270C130 78 90 112 0 112Z`

const FLAGS = ['yellow', 'red', 'cream', 'blue', 'plum']
const flag = (i: number): string => {
  const [left, middle] = [i * PANEL, (i + 0.5) * PANEL]
  return `M${left + 5} 72H${left + PANEL - 5}L${middle + 5} 101Q${middle} 107 ${middle - 5} 101Z`
}

const SHAPES: Record<ToyBarShape, () => ReactNode> = {
  awning: () => (
    <>
      <path className="toy-bar-shade" d={times(PANELS, panel).join('')} />
      {times(PANELS, (i) => (
        <path key={i} className={i % 2 ? undefined : 'toy-bar-stripe'} d={panel(i)} />
      ))}
    </>
  ),
  flags: () => (
    <>
      {times(PANELS, (i) => (
        <path key={i} className={`toy-flag ${FLAGS[i % FLAGS.length]}`} d={flag(i)} />
      ))}
      <path d={`M0 0H${W}V74H0Z`} />
    </>
  ),
  waves: () => (
    <>
      <path className="toy-bar-behind" d={BEHIND} />
      <path className="toy-bar-shade" d={WAVE} />
      <path d={WAVE} />
    </>
  ),
  curved: () => (
    <>
      <path className="toy-bar-shade" d={CURVED} />
      <path d={CURVED} />
    </>
  )
}

export function ToyBar({ shape }: { shape: ToyBarShape }) {
  return (
    <svg className="toy-bar" viewBox={`0 0 ${W} 120`} aria-hidden="true">
      {SHAPES[shape]()}
    </svg>
  )
}
