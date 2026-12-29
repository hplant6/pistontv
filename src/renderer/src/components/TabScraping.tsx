import { useEffect, useState } from 'react'
import type { ScrapePlan, ScraperStatus } from '../../../shared/types'
import { focus } from '../input/focus'
import { StorageRows } from './ScrapedStorage'
import { LookupsLeft } from './LookupsLeft'
import { scraperLine, ScreenScraperSignIn, useScraper } from './ScreenScraperSettings'

// A game tab's Customize → Scraping (Henry 2026-12-29): this tab's games looked up on ScreenScraper, once, without
// touching which consoles Settings → Scraping is for. What's fetched for each game is set there.

/** Whether this build can use ScreenScraper: without pistonTV's own credentials, tabs don't have the page. */
export function useCanScrape(): boolean {
  const [can, setCan] = useState(false)
  useEffect(() => void window.steamtv.scraper.status().then((status) => setCan(status.available), () => undefined), [])
  return can
}

const n = (count: number): string => count.toLocaleString('en-US')

export function TabScraping({ tab, label }: { tab: string; label: string }) {
  const live = useScraper()
  // Its own changes show at once, before the next word from main.
  const [own, setOwn] = useState<ScraperStatus | null>(null)
  useEffect(() => setOwn(null), [live])
  const status = own ?? live
  const [plan, setPlan] = useState<ScrapePlan | null>(null)
  const [signingIn, setSigningIn] = useState(false)
  const user = status?.user
  const working = !!status?.working

  useEffect(() => {
    if (user) window.steamtv.scraper.refresh().then(setOwn, () => undefined)
  }, [user])
  // Counted on opening, and again as a run starts or ends.
  useEffect(() => {
    let gone = false
    window.steamtv.scraper.plan(tab).then((next) => !gone && setPlan(next), () => undefined)
    return () => {
      gone = true
    }
  }, [tab, working])

  if (!status) return null
  const mine = status.on && status.tab === tab
  const known = plan?.consoles[0]?.games ?? 0
  const row = (name: string, detail: string, onClick: () => void) => (
    <button id="tab-scrape" className="setting-row" tabIndex={-1} aria-label={name} data-focusable="" data-select-sound="move" onClick={onClick}>
      <span className="setting-name display">{name}</span>
      <span className="setting-detail">{detail}</span>
    </button>
  )
  const run = (on: boolean) => (): void => void window.steamtv.scraper.setOn(on, on ? tab : undefined).then(setOwn)
  const toDo = !plan ? 'Counting your games…' : `${n(plan.games)} to look up · up to ${n(plan.lookups)} lookups`
  return (
    <div className="settings-group tab-scraping">
      <h3 className="settings-heading display">Scrape {label}</h3>
      <p className="settings-help">
        Gets what these games are missing from ScreenScraper. Choose what to get in Settings → Scraping.
      </p>
      {plan && !known ? (
        <p className="settings-help">{'There’s nothing here ScreenScraper can look up.'}</p>
      ) : !user ? (
        row('Sign in to ScreenScraper', 'With your own free account', () => setSigningIn(true))
      ) : (
        <>
          {mine
            ? row('Stop scraping', 'What it’s fetched stays', run(false))
            : plan && !plan.games
              ? row('Up to date', `${n(known)} ${known === 1 ? 'game' : 'games'}, nothing left to get`, () => undefined)
              : row('Scrape these games', toDo, run(true))}
          {mine && <p className="settings-help">{scraperLine(status)}</p>}
          {!mine && status.on && !!plan?.games && (
            <p className="settings-help">{status.auto && !status.tab ? 'Automatic scraping is on. These would go first.' : 'Something else is being scraped. This would take its place.'}</p>
          )}
          <LookupsLeft status={status} planned={status.on ? 0 : plan?.lookups} />
        </>
      )}
      <StorageRows tab={tab} label={label} />
      {signingIn && (
        <ScreenScraperSignIn
          onClose={() => {
            setSigningIn(false)
            void window.steamtv.scraper.status().then(setOwn)
            requestAnimationFrame(() => {
              const target = document.getElementById('tab-scrape')
              if (target) focus(target)
            })
          }}
        />
      )}
    </div>
  )
}
