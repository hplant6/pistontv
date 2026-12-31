import { useEffect, useRef, useState } from 'react'
import type { MediaItem } from '../../../shared/types'
import { CardTint } from './TintCover'
import { useDrag } from '../input/drag'
import { useScrollTilt } from '../scrollTilt'
import { HOME_CHANGED_EVENT } from '../screens/Settings'
import { reveal as revealCard, rowEnd } from '../rowReveal'

// Home's Continue watching: the films and episodes part-watched on every media server signed
// in to (Emby, Jellyfin), merged newest first, as wide cards with how far in they are. A plays
// one in pistonTV's own player (MediaPlayer), from where it was left. Not there at all until a
// server's signed in to in Settings, nor while none can be reached or nothing's part-watched.

/** MediaPlayer listens: detail is { source, id } (the account and the item), and fromStart to begin at the start rather than resume. */
export const MEDIA_PLAY_EVENT = 'steamtv:media-play'
/** A film, show or episode changed (favourite, watched, from its details or Y): detail is { source, id, patch }. Lists patch it in and ask again. */
export const MEDIA_CHANGED_EVENT = 'steamtv:media-changed'
/** The player closed: the row asks again (what was just watched moves to the front). */
export const MEDIA_WATCHED_EVENT = 'steamtv:media-watched'

/** What's part-watched on every server, kept up to date. */
export function useContinueWatching(): MediaItem[] {
  const [items, setItems] = useState<MediaItem[]>([])
  // Asked on opening Home, coming back to pistonTV, after watching, and after signing in or out.
  useEffect(() => {
    const load = (): void => {
      window.steamtv.media
        .resume()
        .then(setItems)
        .catch(() => setItems([]))
    }
    load()
    window.addEventListener('focus', load)
    window.addEventListener(MEDIA_WATCHED_EVENT, load)
    window.addEventListener(MEDIA_CHANGED_EVENT, load)
    window.addEventListener(HOME_CHANGED_EVENT, load)
    return () => {
      window.removeEventListener(MEDIA_CHANGED_EVENT, load)
      window.removeEventListener('focus', load)
      window.removeEventListener(MEDIA_WATCHED_EVENT, load)
      window.removeEventListener(HOME_CHANGED_EVENT, load)
    }
  }, [])
  return items
}

export function ContinueWatching() {
  const items = useContinueWatching()
  const [offset, setOffset] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const drag = useDrag('x', offset, setOffset, () => rowEnd(track.current))
  useScrollTilt(track, 'x', offset, '--row-tilt')

  if (!items.length) return null

  const reveal = (index: number): void => {
    setOffset((was) => revealCard(track.current, index, was))
  }

  return (
    <section className="card-row watch-row">
      <h2 className="section-label display">Continue watching</h2>
      <div
        ref={track}
        className={`recents-track${drag.dragging ? ' dragging' : ''}`}
        data-focus-memory="continue-watching"
        style={{ transform: `translateX(${-offset}px)` }}
        {...drag.handlers}
      >
        {items.map((item, index) => (
          <WatchCard key={`${item.source}:${item.id}`} item={item} place={index} onFocus={() => reveal(index)} />
        ))}
      </div>
    </section>
  )
}

/**
 * A film or episode as a wide card: its still, the name and how much is left over a fade at
 * the bottom, and a gold line for how far in. A plays it (MediaPlayer). Home's Continue watching
 * and the Media tab's wide lists.
 */
/**
 * `barOnHold` (the Video tab's grids): only the picture, its name and how much is left sliding up
 * once the cursor's rested on it a moment, as Steam's grid's bar does; the gold line stays in sight.
 */
export function WatchCard({ item, place = 0, isDefault, onFocus, barOnHold = false }: { item: MediaItem; /** Where it is in its row or grid. */ place?: number; isDefault?: boolean; onFocus?: () => void; barOnHold?: boolean }) {
  return (
    <button
      className={`wide-card watch-card${barOnHold ? ' bar-on-hold' : ''}`}
      tabIndex={-1}
      data-focusable=""
      data-select-sound="move"
      data-item-id={item.id}
      data-media-source={item.source}
      {...(isDefault ? { 'data-focus-default': '' } : {})}
      aria-label={`${item.title}${item.subtitle ? `, ${item.subtitle}` : ''}`}
      onFocus={onFocus}
      onClick={() => window.dispatchEvent(new CustomEvent(MEDIA_PLAY_EVENT, { detail: { source: item.source, id: item.id } }))}
    >
      <span className="wide-card-art">
        {item.favorite && (
          <span className="favorite-star media-star" aria-label="Favourite">
            ★
          </span>
        )}
        {item.wide ? (
          <>
            <img loading="lazy" src={item.wide} alt="" />
            <CardTint url={item.wide} place={place} />
          </>
        ) : item.cover ? (
          <>
            <img loading="lazy" className="wide-card-backdrop" src={item.cover} alt="" />
            <img loading="lazy" className="wide-card-poster" src={item.cover} alt="" />
            <CardTint url={item.cover} place={place} whole />
          </>
        ) : null}
        <span className="watch-card-info">
          <span className="watch-card-title">{item.title}</span>
          <span className="watch-card-detail">
            {[item.subtitle, item.remainingMinutes !== undefined && `${remaining(item.remainingMinutes)} left`].filter(Boolean).join(' · ')}
          </span>
        </span>
        {item.progress > 0 && (
          <span className="watch-progress">
            <span className="watch-progress-fill" style={{ width: `${Math.round(item.progress * 100)}%` }} />
          </span>
        )}
      </span>
    </button>
  )
}

/** "1h 12m", "38m". */
function remaining(minutes: number): string {
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`
}
