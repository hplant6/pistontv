import { useRef, useState } from 'react'
import type { RecentItem } from '../../../shared/types'
import { RecentCard } from './RecentCard'
import { useDrag } from '../input/drag'
import { useScrollTilt } from '../scrollTilt'
import { reveal as revealCard, rowEnd } from '../rowReveal'

interface Props {
  title: string
  items: RecentItem[]
  logos: Record<string, string>
  /** Focus memory group, so returning to the row lands on the card you left. */
  memoryKey: string
  /** Whether the row's first card is where focus starts on the screen. */
  hasDefault: boolean
  /** Small text beside the title. */
  note?: string | null
  className?: string
  /** A card's been focused (the Shelf shows it). */
  onItemFocus?: (item: RecentItem) => void
}

/** A titled, horizontally scrolling row of game cards (Recents, Steam collections). */
export function CardRow({ title, items, logos, memoryKey, hasDefault, note, className = '', onItemFocus }: Props) {
  const [offset, setOffset] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const drag = useDrag('x', offset, setOffset, () => rowEnd(track.current))
  useScrollTilt(track, 'x', offset, '--row-tilt')

  const reveal = (index: number): void => {
    setOffset((was) => revealCard(track.current, index, was))
  }

  return (
    <section className={`card-row ${className}`}>
      <h2 className="section-label display">
        {title}
        {note && <span className="row-note">{note}</span>}
      </h2>
      <div
        ref={track}
        className={`recents-track${drag.dragging ? ' dragging' : ''}`}
        data-focus-memory={memoryKey}
        style={{ transform: `translateX(${-offset}px)` }}
        {...drag.handlers}
      >
        {items.map((item, index) => (
          <RecentCard
            key={item.id}
            item={item}
            place={index}
            logo={logos[item.id] ?? logos[item.platform]}
            isDefault={hasDefault && index === 0}
            onFocus={() => {
              reveal(index)
              onItemFocus?.(item)
            }}
          />
        ))}
      </div>
    </section>
  )
}
