import { useEffect, useRef, useState } from 'react'
import type { ScrapeItem, ScrapePlan, ScraperStatus } from '../../../shared/types'
import { focus, useTrapClose } from '../input/focus'
import { OverStage } from './GooglePhotos'
import { KeyHelp } from './KeyHelp'
import { OnScreenKeyboard } from './Keyboard'
import { LookupsLeft } from './LookupsLeft'
import { toast } from './Toast'
import { ToggleRow } from './ToggleRow'

// Settings → Scraping → ScreenScraper: signing in with your own free account (its name, then its password, on pistonTV's
// keyboard), then whether it scrapes by itself or by Start and Stop, for which consoles, and what to get: nothing's
// fetched until one or the other, as each account has only so many lookups a day (Henry 2026-12-29, after ES-DE's scraper). The first run's art slide signs in
// the same way. A build without pistonTV's own ScreenScraper credentials shows none of it.

const SIGN_UP = 'https://www.screenscraper.fr/membreinscription.php'
const STEPS = [
  'Scan the code, or go to the address under it on a computer.',
  'Make a free account, and open the link it emails you.',
  'Choose Sign in below, and type its name and password.'
]

/** How ScreenScraper is getting on, as it goes. */
export function useScraper(): ScraperStatus | null {
  const [status, setStatus] = useState<ScraperStatus | null>(null)
  useEffect(() => {
    window.steamtv.scraper.status().then(setStatus, () => undefined)
    return window.steamtv.scraper.onStatus(setStatus)
  }, [])
  return status
}

/** What can be got, in the order it's listed. */
export const ITEMS: { id: ScrapeItem; name: string; detail: string }[] = [
  { id: 'details', name: 'Story and facts', detail: 'What it’s about, its year, genre, players and makers' },
  { id: 'rating', name: 'Ratings', detail: 'How ScreenScraper’s members score it' },
  { id: 'covers', name: 'Box covers', detail: 'The front of its box' },
  { id: 'marquees', name: 'Logos', detail: 'The game’s name as its makers drew it' },
  { id: 'screenshots', name: 'Screenshots', detail: 'The game in play' },
  { id: 'titlescreens', name: 'Title screens', detail: 'The screen it starts on' },
  { id: 'fanart', name: 'Fanart', detail: 'A wide picture, for backgrounds' },
  { id: 'physicalmedia', name: 'Cartridges and discs', detail: 'For Physical media, in Settings → Theme' },
  { id: 'videos', name: 'Gameplay clips', detail: 'About 5 MB a game, after everything else' }
]

const n = (count: number): string => count.toLocaleString('en-US')

/** What it's doing, in a line. */
export function scraperLine(s: ScraperStatus): string {
  if (s.trouble === 'login') return 'It no longer accepts this name and password. Sign in again.'
  if (s.trouble === 'refused') return 'It isn’t accepting this version of pistonTV. An update may be waiting.'
  if (!s.on) return 'Nothing is looked up until you choose Start scraping, or switch on Automatic scraping.'
  const left = Math.max(0, s.total - s.done)
  // (It has another limit, on games it doesn't know.)
  if (s.trouble === 'quota') return `${s.perDay && (s.today ?? 0) < s.perDay ? 'Today’s lookups for games it doesn’t know' : 'Today’s lookups'} are used up. ${n(left)} still to go: it carries on tomorrow.`
  if (s.trouble) return `It isn’t answering just now. ${n(left)} still to go: it tries again in a while.`
  if (s.working && s.total) return `Getting your games’ details: ${n(s.done)} of ${n(s.total)}`
  // (One started by hand is over once it's been through: on and idle, it's about to begin.)
  if (s.working || !s.auto) return 'Looking through your games…'
  return 'These games are up to date. New ones are looked up as you add them.'
}

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

/** The name, then the password, on pistonTV's keyboard; closes once it's signed in, or given up on. */
export function ScreenScraperSignIn({ onClose }: { onClose: () => void }) {
  const [user, setUser] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  if (checking) return null
  if (user === null)
    return (
      // Each step its own keyboard (key): one reused would keep the last one's text.
      <OnScreenKeyboard
        key="user"
        title="Sign in to ScreenScraper"
        prompt="Your ScreenScraper user name"
        onDone={(text) => (text.trim() ? setUser(text.trim()) : onClose())}
        onCancel={onClose}
      />
    )
  return (
    <OnScreenKeyboard
      key="password"
      title="Sign in to ScreenScraper"
      prompt={`${user}’s password`}
      secret
      onDone={(password) => {
        if (!password) return onClose()
        setChecking(true)
        toast('Checking with ScreenScraper…')
        window.steamtv.scraper
          .signIn(user, password)
          .then(() => toast('Signed in to ScreenScraper. Choose what to get in Settings → Scraping', 6000))
          .catch((err: unknown) => toast(message(err)))
          .finally(onClose)
      }}
      onCancel={onClose}
    />
  )
}

export function ScreenScraperSettings() {
  const live = useScraper()
  // Its own changes show at once, before the next word from main.
  const [own, setOwn] = useState<ScraperStatus | null>(null)
  useEffect(() => setOwn(null), [live])
  const status = own ?? live
  const [signingIn, setSigningIn] = useState(false)
  const [picking, setPicking] = useState(false)
  const list = useRef<HTMLDivElement>(null)

  // How much there is to do, as it's set now (counted again as a run ends).
  const [plan, setPlan] = useState<ScrapePlan | null>(null)
  const user = status?.user
  /** Counts up as each choice is saved, for the count after it; `saving` until then. */
  const [saves, setSaves] = useState(0)
  const saving = useRef(0)
  const save = (change: { items?: ScrapeItem[]; consoles?: string[] | null }): void => {
    if (status) setOwn({ ...status, ...change })
    saving.current++
    setCounting(true)
    void window.steamtv.scraper.setOptions(change).then(setOwn).finally(() => {
      saving.current--
      setSaves((count) => count + 1)
    })
  }
  const [counting, setCounting] = useState(false)
  const working = !!status?.working
  // The day's lookups as they are now, on opening and after signing in.
  useEffect(() => {
    if (user) window.steamtv.scraper.refresh().then(setOwn, () => undefined)
  }, [user])
  useEffect(() => {
    if (!user || working) return
    let gone = false
    setCounting(true)
    window.steamtv.scraper.plan().then(
      (next) => {
        if (gone || saving.current) return
        setPlan(next)
        setCounting(false)
      },
      () => undefined
    )
    return () => {
      gone = true
    }
  }, [user, saves, working])

  if (!status?.available) return null
  const row = (label: string, detail: string, onClick: () => void, id?: string) => (
    <button id={id} className="setting-row" tabIndex={-1} aria-label={label} data-focusable="" data-select-sound="move" onClick={onClick}>
      <span className="setting-name display">{label}</span>
      <span className="setting-detail">{detail}</span>
    </button>
  )
  const back = (id: string): void => void requestAnimationFrame(() => {
    const target = document.getElementById(id) ?? list.current?.querySelector<HTMLElement>('[data-focusable]')
    if (target) focus(target)
  })
  const toDo = !plan || counting ? 'Counting your games…' : plan.games ? `${n(plan.games)} ${plan.games === 1 ? 'game' : 'games'} · up to ${n(plan.lookups)} lookups` : 'Nothing left to get, as it’s set'
  const consoles = status.consoles ? (plan ? plan.consoles.filter((c) => status.consoles?.includes(c.id)).map((c) => c.label) : null) : undefined
  const consolesLine = consoles === undefined ? (plan ? `All ${n(plan.consoles.length)} consoles` : 'All consoles') : consoles === null ? '…' : consoles.length === 0 ? 'None chosen yet' : consoles.length <= 3 ? consoles.join(', ') : `${consoles.length} of ${plan?.consoles.length} consoles`
  const toggle = (item: ScrapeItem): void => {
    const items = status.items.includes(item) ? status.items.filter((i) => i !== item) : [...status.items, item]
    save({ items })
  }

  return (
    <>
      <div className="settings-group">
        <h3 className="settings-heading display">Game details: ScreenScraper</h3>
        <p className="settings-help">
          Stories, box covers, logos, screenshots and more for your console games, from <strong>ScreenScraper.fr</strong>, a database its members build. It’s free,
          with an account of your own, and each account has a number of lookups a day.
        </p>
        {!status.user && <KeyHelp url={SIGN_UP} steps={STEPS} />}
        {status.user && (
          <>
            <p className="settings-help">{scraperLine(status)}</p>
            <LookupsLeft status={status} planned={status.on || counting ? 0 : plan?.lookups} />
          </>
        )}
        <div className="setting-list" ref={list} data-focus-memory="settings-screenscraper">
          {status.user && (
            <>
              <ToggleRow
                label="Automatic scraping"
                detail={status.auto ? 'Gets what’s missing, and new games as you add them' : 'Only when you choose Start scraping'}
                on={status.auto}
                onToggle={() => {
                  setOwn({ ...status, auto: !status.auto, on: !status.auto, working: false })
                  void window.steamtv.scraper.setAuto(!status.auto).then(setOwn)
                }}
              />
              {!status.auto &&
                (status.on
                  ? row('Stop scraping', 'What it’s fetched stays', () => void window.steamtv.scraper.setOn(false).then(setOwn), 'scraper-start')
                  : row('Start scraping', toDo, () => void window.steamtv.scraper.setOn(true).then(setOwn), 'scraper-start'))}
              {row('Choose consoles to scrape', consolesLine, () => setPicking(true), 'scraper-consoles')}
            </>
          )}
          {!status.user && row('Sign in', 'Your user name and password', () => setSigningIn(true), 'scraper-account')}
        </div>
        {status.user && (
          <>
            <h4 className="settings-subheading display">What to scrape</h4>
            <p className="settings-help">
              Story and facts and Ratings come together, in a game’s first lookup. Everything else is one more lookup each, so switch off what you don’t need. Anything
              already fetched stays: delete it under Storage, below.
            </p>
            <div className="setting-list" data-focus-memory="settings-scrape-items">
              {ITEMS.map((item) => (
                <ToggleRow key={item.id} label={item.name} detail={item.detail} on={status.items.includes(item.id)} onToggle={() => toggle(item.id)} />
              ))}
            </div>
            <h4 className="settings-subheading display">Your account</h4>
            <div className="setting-list" data-focus-memory="settings-scrape-account">
              <button id="scraper-account" className="setting-row" tabIndex={-1} aria-label={`Signed in as ${status.user}`} data-focusable="" data-select-sound="move" onClick={() => setSigningIn(true)}>
                <span className="setting-name display">
                  Signed in as <span className="setting-account">{status.user}</span>
                </span>
                <span className="setting-detail">A to change account</span>
              </button>
              {row('Sign out', 'What it’s fetched stays', () => {
                void window.steamtv.scraper.signOut().then((next) => {
                  setOwn(next)
                  toast('Signed out of ScreenScraper')
                  back('scraper-account')
                })
              })}
            </div>
          </>
        )}
      </div>

      {signingIn && (
        <ScreenScraperSignIn
          onClose={() => {
            setSigningIn(false)
            void window.steamtv.scraper.status().then(setOwn)
            back('scraper-account')
          }}
        />
      )}
      {picking && (
        <ConsolePicker
          plan={plan}
          chosen={status.consoles}
          onChoose={(next) => save({ consoles: next })}
          onClose={() => {
            setPicking(false)
            back('scraper-consoles')
          }}
        />
      )}
    </>
  )
}

/** Which consoles to scrape: All, None, then each with a switch. B closes. */
function ConsolePicker({ plan, chosen, onChoose, onClose }: { plan: ScrapePlan | null; chosen: string[] | null; onChoose: (consoles: string[] | null) => void; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useTrapClose(onClose)
  useEffect(() => {
    const first = panel.current?.querySelector<HTMLElement>('[data-focusable]')
    if (first) focus(first)
  }, [plan === null])
  // Keep the row the cursor's on in view, scrolling only the list.
  const reveal = (el: HTMLElement): void => {
    const box = list.current
    if (!box) return
    if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop
    else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight
  }
  const all = plan?.consoles.map((c) => c.id) ?? []
  const on = (id: string): boolean => !chosen || chosen.includes(id)
  const flip = (id: string): void => {
    const next = all.filter((other) => (other === id ? !on(id) : on(other)))
    onChoose(next.length === all.length ? null : next)
  }
  const pick = (label: string, detail: string, next: string[] | null) => (
    <button className="setting-row" tabIndex={-1} aria-label={label} data-focusable="" data-select-sound="move" onFocus={(e) => reveal(e.currentTarget)} onClick={() => onChoose(next)}>
      <span className="setting-name display">{label}</span>
      <span className="setting-detail">{detail}</span>
    </button>
  )
  return (
    <OverStage>
      <div className="dialog-backdrop">
        <div className="dialog-panel folder-picker" ref={panel} data-focus-trap="">
          <h2 className="section-label display">Consoles to scrape</h2>
          {!plan && <p className="dialog-message">Counting your games…</p>}
          {plan && (
            <div className="folder-list" ref={list}>
              {pick('All consoles', 'New consoles too, as you add them', null)}
              {pick('None', 'Then switch on just the ones you want', [])}
              {plan.consoles.map((c) => (
                <ToggleRow
                  key={c.id}
                  label={c.label}
                  detail={`${n(c.games)} ${c.games === 1 ? 'game' : 'games'} · ${c.left ? `${n(c.left)} to look up` : 'up to date'}`}
                  on={on(c.id)}
                  onToggle={() => flip(c.id)}
                  onFocus={reveal}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </OverStage>
  )
}
