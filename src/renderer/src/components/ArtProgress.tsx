import { useEffect, useRef, useState } from 'react'
import type { ArtProgress as Progress } from '../../../shared/types'
import { artTitle } from '../artTitle'
import { LookupsRing } from './LookupsLeft'
import { PistonLoader } from './PistonLoader'
import { useScraper } from './ScreenScraperSettings'

// The artwork indicator: a slim pill in the bottom-right corner while covers, app tiles, artist photos and
// ScreenScraper's details download in the background ("Getting SNES artwork · 120 of 800"), so a card showing only
// its name reads as "on its way", not "missing". It waits a moment before showing (a few covers that arrive at once
// don't flash it), and says "Artwork up to date" briefly when it's done. The same pill whatever's being got (Henry
// 2026-12-29); ScreenScraper's ends with the day's lookups left. The counts come from main (artProgress.ts).

/** Not shown for downloads over this quickly. */
const SHOW_AFTER_MS = 800
/** How long "Artwork up to date" stays. */
const DONE_MS = 2500

type View = { kind: 'hidden' } | { kind: 'working'; progress: Progress } | { kind: 'done'; count: number }

export function ArtProgress() {
  const scraper = useScraper()
  const [view, setView] = useState<View>({ kind: 'hidden' })
  const shown = useRef(false)
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** The most there was to get in this run, for the done line. */
  const most = useRef(0)

  useEffect(() => {
    const clear = (): void => {
      if (showTimer.current) clearTimeout(showTimer.current)
      showTimer.current = null
    }
    const update = (progress: Progress): void => {
      if (progress.active) {
        if (doneTimer.current) clearTimeout(doneTimer.current)
        doneTimer.current = null
        most.current = Math.max(most.current, progress.total)
        if (shown.current) setView({ kind: 'working', progress })
        else if (!showTimer.current) {
          showTimer.current = setTimeout(() => {
            showTimer.current = null
            shown.current = true
            void window.steamtv.art.progress().then((p) => p.active && setView({ kind: 'working', progress: p }))
          }, SHOW_AFTER_MS)
        }
        return
      }
      clear()
      if (!shown.current) return
      shown.current = false
      setView({ kind: 'done', count: most.current })
      most.current = 0
      doneTimer.current = setTimeout(() => setView({ kind: 'hidden' }), DONE_MS)
    }
    void window.steamtv.art.progress().then(update)
    const off = window.steamtv.art.onProgress(update)
    return () => {
      off()
      clear()
      if (doneTimer.current) clearTimeout(doneTimer.current)
    }
  }, [])

  if (view.kind === 'hidden') return null
  const done = view.kind === 'done'
  const p = view.kind === 'working' ? view.progress : null
  const fraction = p?.total ? p.done / p.total : 0
  // ScreenScraper's has how many of the day's lookups are left at its end, once it's said.
  const scraping = !!p && (p.label === 'ScreenScraper' || !!scraper?.working)
  const count = view.kind === 'done' ? `${view.count.toLocaleString('en-US')} checked` : `${view.progress.done.toLocaleString('en-US')} of ${view.progress.total.toLocaleString('en-US')}`
  return (
    <div className={`art-progress${done ? ' done' : ''}`} role="status" aria-live="polite">
      {done ? (
        <span className="art-progress-icon" aria-hidden="true">
          ✓
        </span>
      ) : (
        <PistonLoader height={54} />
      )}
      <span className="art-progress-text">
        <span className="art-progress-line">
          <span className="art-progress-title">{done ? 'Artwork up to date' : scraping ? 'Scraping games' : artTitle(p!.label)}</span>
          <span className="art-progress-count">{count}</span>
        </span>
        <span className="art-progress-bar">
          <span style={{ width: `${Math.round(fraction * 100)}%` }} />
        </span>
      </span>
      {scraping && scraper && <LookupsRing status={scraper} />}
    </div>
  )
}
