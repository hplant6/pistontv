import { CardTint } from './TintCover'
import { WatchCard } from './ContinueWatching'
import type { RecentItem } from '../../../shared/types'
import { openGame } from '../launch'
import { awayClass, CardFooter, InstallMark, RecentCard } from './RecentCard'

/** One collection as a grid of wide (header art) cards, four across. The selected card
    slides the carousel cards' footer (logo, title, last played, time played) up over the
    bottom of its art. */
export function CollectionGrid({
  title,
  items,
  logos,
  note,
  memoryKey,
  hasDefault
}: {
  title: string
  items: RecentItem[]
  logos: Record<string, string>
  note?: string | null
  memoryKey: string
  hasDefault: boolean
}) {
  return (
    <section className="collection-grid">
      <h2 className="section-label display">
        {title}
        {note && <span className="row-note">{note}</span>}
      </h2>
      <div className="wide-grid" data-focus-memory={memoryKey}>
        {items.map((item, index) =>
          // A film, show or episode in a playlist: its own wide card, which plays it.
          item.media ? (
            <WatchCard key={item.id} item={item.media} place={index} isDefault={hasDefault && index === 0} />
          ) : (
          <button
            key={item.id}
            className={`wide-card${awayClass(item)}`}
            tabIndex={-1}
            data-focusable=""
            data-item-id={item.id}
            {...(hasDefault && index === 0 ? { 'data-focus-default': '' } : {})}
            aria-label={item.title}
            onClick={() => openGame(item)}
          >
            <span className="wide-card-art">
              {item.favorite && <span className="favorite-star" aria-label="Favourite">★</span>}
              {item.wide ? (
                <>
                  <img loading="lazy" src={item.wide} alt="" />
                  <CardTint url={item.wide} place={index} />
                </>
              ) : item.cover ? (
                // No wide art: the poster, centred over a blurred copy of itself.
                <>
                  <img loading="lazy" className="wide-card-backdrop" src={item.cover} alt="" />
                  <img loading="lazy" className="wide-card-poster" src={item.cover} alt="" />
                  <CardTint url={item.cover} place={index} whole />
                </>
              ) : (
                <span className="wide-card-title display">
                  <span className="no-art-band" data-title={item.title}>{item.title}</span>
                </span>
              )}
              <InstallMark item={item} />
              <CardFooter item={item} logo={logos[item.id] ?? logos[item.platform]} className="wide-card-bar" />
            </span>
          </button>
          )
        )}
      </div>
    </section>
  )
}

/** One collection as a grid of the carousels' portrait cards, as many across as fit (a tab with a left bar, laid out as rows). */
export function PosterGrid({
  title,
  items,
  logos,
  memoryKey,
  hasDefault
}: {
  title: string
  items: RecentItem[]
  logos: Record<string, string>
  memoryKey: string
  hasDefault: boolean
}) {
  return (
    <section className="collection-grid">
      <h2 className="section-label display">{title}</h2>
      <div className="poster-grid" data-focus-memory={memoryKey}>
        {items.map((item, index) => (
          <RecentCard key={item.id} item={item} place={index} logo={logos[item.id] ?? logos[item.platform]} isDefault={hasDefault && index === 0} />
        ))}
      </div>
    </section>
  )
}
