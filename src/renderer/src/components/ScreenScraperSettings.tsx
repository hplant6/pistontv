import { useEffect, useRef, useState } from 'react'
import type { ScraperStatus } from '../../../shared/types'
import { focus } from '../input/focus'
import { KeyHelp } from './KeyHelp'
import { OnScreenKeyboard } from './Keyboard'
import { toast } from './Toast'
import { ToggleRow } from './ToggleRow'

// Settings → Scraping → ScreenScraper: signing in with your own free account (its name, then its password, on
// pistonTV's keyboard), how far through your games it is, and whether gameplay clips are fetched too. The first
// run's art slide signs in the same way. A build without pistonTV's own ScreenScraper credentials shows none of it.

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

const n = (count: number): string => count.toLocaleString('en-US')

/** What it's doing, in a line. */
export function scraperLine(s: ScraperStatus): string {
  if (s.trouble === 'login') return 'It no longer accepts this name and password. Sign in again.'
  if (s.trouble === 'refused') return 'It isn’t accepting this version of pistonTV. An update may be waiting.'
  const left = Math.max(0, s.total - s.done)
  if (s.trouble === 'quota') return `Today’s lookups are used up. The other ${n(left)} carry on tomorrow.`
  if (s.trouble) return `It isn’t answering just now. The other ${n(left)} carry on in a while.`
  if (s.working && s.total) return `Getting your games’ details: ${n(s.done)} of ${n(s.total)}`
  if (s.working) return 'Looking through your games…'
  return 'Your games are up to date. New ones are looked up as you add them.'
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
          .then(() => toast('Signed in to ScreenScraper: your games’ details are on their way'))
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
  const list = useRef<HTMLDivElement>(null)
  const wasSigningIn = useRef(false)
  // Back on its first row once the keyboard has gone.
  useEffect(() => {
    const first = list.current?.querySelector<HTMLElement>('[data-focusable]')
    if (wasSigningIn.current && !signingIn && first) focus(first)
    wasSigningIn.current = signingIn
  }, [signingIn])

  if (!status?.available) return null
  if (signingIn)
    return (
      <ScreenScraperSignIn
        onClose={() => {
          setSigningIn(false)
          void window.steamtv.scraper.status().then(setOwn)
        }}
      />
    )
  const row = (label: string, detail: string, onClick: () => void) => (
    <button className="setting-row" tabIndex={-1} aria-label={label} data-focusable="" data-select-sound="move" onClick={onClick}>
      <span className="setting-name display">{label}</span>
      <span className="setting-detail">{detail}</span>
    </button>
  )
  return (
    <div className="settings-group">
      <h3 className="settings-heading display">Game details: ScreenScraper</h3>
      <p className="settings-help">
        Each console game’s story, players and rating, with its box, logo, screenshots, and cartridge or disc, from{' '}
        <strong>ScreenScraper.fr</strong>, a database its members build. It’s free, with an account of your own:
      </p>
      {!status.user && <KeyHelp url={SIGN_UP} steps={STEPS} />}
      {status.user && <p className="settings-help">{scraperLine(status)}</p>}
      <div className="setting-list" ref={list} data-focus-memory="settings-screenscraper">
        {row(status.user ? 'Account' : 'Sign in', status.user ? `${status.user} · A to change` : 'Your user name and password', () => setSigningIn(true))}
        {status.user && (
          <ToggleRow
            label="Get gameplay clips"
            detail="About 5 MB a game, after everything else"
            on={status.clips}
            onToggle={() => void window.steamtv.scraper.setClips(!status.clips).then(setOwn)}
          />
        )}
        {status.user &&
          row('Sign out', 'What it’s fetched stays', () => {
            void window.steamtv.scraper.signOut().then((next) => {
              setOwn(next)
              toast('Signed out of ScreenScraper')
              requestAnimationFrame(() => {
                const first = list.current?.querySelector<HTMLElement>('[data-focusable]')
                if (first) focus(first)
              })
            })
          })}
      </div>
    </div>
  )
}
