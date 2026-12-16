import { useRef, useState } from 'react'
import type { AppItem } from '../../../shared/types'
import { AppTile } from './AppTile'
import { useDrag } from '../input/drag'
import { useScrollTilt } from '../scrollTilt'
import { reveal as revealCard, rowEnd } from '../rowReveal'

/** Favorite Apps as one sideways-scrolling row. */
export function AppRow({ apps, hasDefault }: { apps: AppItem[]; hasDefault: boolean }) {
  const [offset, setOffset] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const drag = useDrag('x', offset, setOffset, () => rowEnd(track.current))
  useScrollTilt(track, 'x', offset, '--row-tilt')

  // Keep the enlarged tile, not just its layout box, in view (the first one grows rightward only).
  const reveal = (index: number): void => {
    setOffset((was) => revealCard(track.current, index, was, true))
  }

  return (
    <div
      ref={track}
      className={`favorites-track${drag.dragging ? ' dragging' : ''}`}
      style={{ transform: `translateX(${-offset}px)` }}
      {...drag.handlers}
    >
      {apps.map((app, index) => (
        <AppTile key={app.id} app={app} isDefault={hasDefault && index === 0} onFocus={() => reveal(index)} />
      ))}
    </div>
  )
}
