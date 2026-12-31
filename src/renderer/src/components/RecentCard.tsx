import { CardTint } from './TintCover'
import { MediaPoster } from './MediaPoster'
import type { RecentItem } from '../../../shared/types'
import { openGame } from '../launch'
import clock from '../assets/clock.svg'
import { formatDate, formatPlaytime } from './cardText'

export { formatDate, formatPlaytime }

interface Props {
  item: RecentItem
  logo?: string
  isDefault: boolean
  /** Where it is in its row or grid. */
  place: number
  onFocus?: () => void
}

/**
 * A game's card. Its art loads as it comes near the screen (lazy; before `src`, which starts the load): a tab makes all its
 * cards at once, and PICO-8's 1,283 pictures asked for together used up the files the page may have open, freezing it.
 */
export function RecentCard({ item, logo, isDefault, place, onFocus }: Props) {
  // A film, show or episode in a playlist: its own card, which plays (or opens) it.
  if (item.media) return <MediaPoster item={item.media} place={place} isDefault={isDefault} onFocus={onFocus} />
  return (
    <button
      className={`recent-card${awayClass(item)}`}
      tabIndex={-1}
      data-focusable=""
      data-item-id={item.id}
      {...(isDefault ? { 'data-focus-default': '' } : {})}
      onFocus={onFocus}
      onClick={() => openGame(item)}
    >
      {item.favorite && <span className="favorite-star" aria-label="Favourite">★</span>}
      <div className="recent-art">
        {item.cover ? (
          <>
            <img loading="lazy" src={item.cover} alt="" />
            <CardTint url={item.cover} place={place} />
          </>
        ) : item.wide ? (
          // Only wide art (an app's tile, a video thumbnail): centred over a blurred copy.
          <>
            <img loading="lazy" className="recent-art-backdrop" src={item.wide} alt="" />
            <img loading="lazy" className="recent-art-centred" src={item.wide} alt="" />
            <CardTint url={item.wide} place={place} whole />
          </>
        ) : (
          <div className="recent-no-art display">
            <span className="no-art-band" data-title={item.title}>{item.title}</span>
          </div>
        )}
        <InstallMark item={item} />
      </div>
      <CardFooter item={item} logo={logo} />
    </button>
  )
}

/** A Steam game owned but not on the box (dimmed, a download mark), or downloading (a bar). */
export const awayClass = (item: RecentItem): string => (item.installing !== undefined ? ' installing' : item.notInstalled ? ' not-installed' : '')

/** Over a card's art: the download mark on a game not on the box, how far a download's got. */
export function InstallMark({ item }: { item: RecentItem }) {
  if (item.installing !== undefined)
    return (
      <span className="install-progress" aria-label={`Downloading, ${Math.round(item.installing * 100)}%`}>
        <span style={{ width: `${Math.max(3, item.installing * 100)}%` }} />
      </span>
    )
  if (!item.notInstalled) return null
  return (
    <span className="install-mark" aria-label="Not installed">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3v11m0 0-4.5-4.5M12 14l4.5-4.5M5 19h14" />
      </svg>
    </span>
  )
}

/** A card's platform logo, title, last played date and time played (carousel cards; the
    bar under a selected grid card). */
export function CardFooter({ item, logo, className = '' }: { item: RecentItem; logo?: string; className?: string }) {
  return (
    <div className={className ? `recent-footer ${className}` : 'recent-footer'}>
      <div className="recent-logo">{logo && <img src={logo} alt="" />}</div>
      <div className="recent-text">
        <div className="recent-title">{item.title}</div>
        <div className="recent-date">
          {item.installing !== undefined
            ? `Downloading ${Math.round(item.installing * 100)}%`
            : item.notInstalled
              ? 'Not installed'
              : item.lastPlayed
                ? formatDate(item.lastPlayed)
                : 'Unplayed'}
          {item.playtime ? (
            <>
              {/* Total time played, after the date. */}
              <span className="recent-playtime-icon" style={{ maskImage: `url("${clock}")` }} aria-label="Played for" />
              {formatPlaytime(item.playtime)}
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
