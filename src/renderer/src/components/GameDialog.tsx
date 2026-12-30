import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { AppDetails, GameOptions, PlaylistPlace, ScraperMatch, SteamGameDetails } from '../../../shared/types'
import calendar from '../assets/calendar.svg'
import clock from '../assets/clock.svg'
import drive from '../assets/drive.svg'
import trophy from '../assets/trophy.svg'
import program from '../assets/window.svg'
import { ARTWORK_EVENT, FAVORITE_EVENT, focus, GAME_MENU_CLOSE_EVENT, GAME_MENU_EVENT, PLAYLIST_EVENT, useTrapClose } from '../input/focus'
import { NewPlaylistButtons, NewPlaylistKeyboard, PlaylistChoices, usePlaylistCount } from './GamePlaylists'
import { OnScreenKeyboard } from './Keyboard'
import { formatPlaytime } from './RecentCard'
import { SignalPanes } from './SignalPanes'
import { IronPanes } from './IronPanes'
import { ToyPanes } from './ToyPanes'
import { toast } from './Toast'
import { useInk } from '../theme'
import { installGame, startLaunch } from '../launch'

// Start on a game or app: its cover and name, what's known of it (playtime, last play, size,
// and a Steam game's achievements), beside its settings. A console game's: changing its name,
// picking the emulator it opens in, replacing its art (the Artwork window), or deleting it
// from the drive (a second press confirms). A Steam game's hand it to Steam: its page there,
// or checking its files. Both put the game in your playlists (rows on Home). An app's: showing
// it on Home, and updating its program. B or Start closes it.
// X on a game opens it straight on Playlists, where B closes it rather than going back.

const STEAM_GAME = /^steam:/
/** Recents cards that are apps: one pistonTV opened itself, or a Steam shortcut (an app's, or a game's that isn't ours). */
const APP_CARD = /^(app|shortcut):/
/** Delete waits this long for its second press. */
const CONFIRM_MS = 4000

type Step = 'menu' | 'emulator' | 'rename' | 'playlists' | 'newPlaylist' | 'match' | 'matchSearch'

const message = (err: unknown): string =>
  (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

function size(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`
}

/** "Today", "Yesterday", "Oct 21", or "Mar 3, 2025" from another year. */
function day(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const days = Math.round((today.getTime() - date.getTime()) / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(y === today.getFullYear() ? {} : { year: 'numeric' }) })
}

export type Fact = [icon: string, label: string, value: string]

/** The facts every game has: how long and when it was last played. */
const playFacts = (playtime?: number, lastPlayed?: string): Fact[] => [
  [clock, 'Playtime', playtime ? formatPlaytime(playtime) : 'Unplayed'],
  [calendar, 'Last played', lastPlayed ? day(lastPlayed) : 'Never']
]

/** A setting: its name, and what it's set to or does. */
export const row = (label: string, detail: ReactNode, onClick: () => void, extra = '') => (
  <button className={`setting-row${extra}`} tabIndex={-1} data-focusable="" data-select-sound="move" onClick={onClick}>
    <span className="setting-name display">{label}</span>
    {detail && <span className="setting-detail">{detail}</span>}
  </button>
)

/** Starts a game from its own window, which closes. */
function playFrom(id: string, title: string, close: () => void): void {
  close()
  const system = id.split(':')[0]
  startLaunch('recent', id, title, `Can't launch ${title}`, system === 'shortcut' ? 'steam' : system)
}

/** The modal around a game: its cover, name and facts, beside its settings box. */
export function GamePanel({
  id,
  panel,
  title,
  cover,
  wide = false,
  facts,
  heading,
  error,
  children,
  footer,
  play
}: {
  /** A game's, for what's known of it (Signal and Iron Dude show that beside its settings). */
  id?: string
  panel: RefObject<HTMLDivElement | null>
  title?: string
  cover?: string
  /** An app's tile: shown whole over a blur of itself, in the poster's place. */
  wide?: boolean
  facts?: Fact[]
  heading: string
  error?: string | null
  children?: ReactNode
  /** Below the settings box, outside it (a game's Playlists: its New playlist buttons). The panel's taller with one. */
  footer?: ReactNode
  /** Starts the game, on its first page: Toybox has a button for it. */
  play?: () => void
}) {
  const ink = useInk()
  const signal = ink?.signal
  if (ink?.iron && id) return <IronPanes {...{ id, panel, title, cover, facts, heading, error, children, footer }} />
  if (ink?.toy && id) return <ToyPanes {...{ id, toy: ink.toy, panel, title, cover, facts, heading, error, children, footer, play }} />
  if (signal && id) return <SignalPanes {...{ id, signal, panel, title, cover, facts, heading, error, children, footer }} />
  return (
    <div className="dialog-backdrop">
      <div className={`dialog-panel game-panel${footer ? ' with-footer' : ''}`} ref={panel} data-focus-trap="">
        <div className={`game-cover${wide ? ' wide' : ''}`}>
          {cover && wide && <img className="game-cover-blur" src={cover} alt="" />}
          {cover ? <img src={cover} alt="" /> : <span className="display">{title}</span>}
        </div>
        <div className="game-side">
          <h2 className="game-title">{title ?? 'Game'}</h2>
          {facts && (
            <ul className="game-facts">
              {facts.map(([icon, label, value]) => (
                <li key={label}>
                  <img src={icon} alt="" />
                  <span className="display">{label}:</span>
                  {value}
                </li>
              ))}
            </ul>
          )}
          {error && <p className="dialog-message">{error}</p>}
          {children && (
            // Five rows and up run past the box: it scrolls to keep the cursor's row in view.
            <div className="game-settings" onFocus={(e) => e.target.scrollIntoView({ block: 'nearest' })}>
              <h3 className="game-settings-title display">{heading}</h3>
              {children}
            </div>
          )}
          {footer && <div className="game-footer">{footer}</div>}
        </div>
      </div>
    </div>
  )
}

/** The Playlists row: how many it's in. */
function playlistsRow(count: number | null, open: () => void) {
  return row('Playlists', count === null ? '' : count ? `In ${count === 1 ? '1 playlist' : `${count} playlists`}` : 'Add it to a playlist on Home', open)
}

/** B and Start close it (B on a step goes back to the menu first, through `back`). Off while the keyboard has B. */
export function useCloseKeys(onClose: () => void, back?: () => void, off = false): void {
  useTrapClose(() => (back ?? onClose)(), !off)
  useEffect(() => {
    if (off) return
    window.addEventListener(GAME_MENU_CLOSE_EVENT, onClose)
    return () => window.removeEventListener(GAME_MENU_CLOSE_EVENT, onClose)
  }, [onClose, off])
}

/** Where the panel opens: its menu (Start), or its Playlists (X). */
type Start = 'menu' | 'playlists'

/** Remove from Recents, for a game that's been played: out of Recently played until it's next played. */
function recentsRow(id: string, title: string, lastPlayed: string | undefined, onClose: () => void): ReactNode {
  if (!lastPlayed) return null
  const take = (): void => {
    window.steamtv
      .removeFromRecents(id)
      .then(() => toast(`${title} is out of Recents until you play it again`))
      .catch((err: unknown) => toast(message(err)))
    onClose()
  }
  return row('Remove from Recents', 'Until you play it again', take)
}

export function GameDialog() {
  const [item, setItem] = useState<{ id: string; card: HTMLElement; start: Start; game?: boolean } | null>(null)

  useEffect(() => {
    const opener = (start: Start) => (event: Event) => {
      const card = (event as CustomEvent<HTMLElement>).detail
      const id = card.dataset.itemId ?? card.dataset.appId
      if (!id) return
      // Only games go in playlists; an app tile (Home, Apps) has no item id.
      if (start === 'playlists' && !card.dataset.itemId) return toast('Only games go in playlists')
      setItem({ id, card, start })
    }
    const openMenu = opener('menu')
    const openPlaylists = opener('playlists')
    window.addEventListener(GAME_MENU_EVENT, openMenu)
    window.addEventListener(PLAYLIST_EVENT, openPlaylists)
    return () => {
      window.removeEventListener(GAME_MENU_EVENT, openMenu)
      window.removeEventListener(PLAYLIST_EVENT, openPlaylists)
    }
  }, [])

  if (!item) return null
  const close = (): void => {
    setItem(null)
    if (item.card.isConnected) focus(item.card)
  }
  // Shortcuts that turn out to be games, not apps, get a Steam game's panel.
  if (STEAM_GAME.test(item.id) || item.game) return <SteamGame id={item.id} start={item.start} onClose={close} />
  if (item.card.dataset.appId || APP_CARD.test(item.id))
    return <App id={item.id} start={item.start} onClose={close} onGame={() => setItem({ ...item, game: true })} />
  return <Game id={item.id} card={item.card} start={item.start} onClose={close} />
}

function App({ id, start, onClose, onGame }: { id: string; start: Start; onClose: () => void; onGame: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const [details, setDetails] = useState<AppDetails | null>(null)
  const [updating, setUpdating] = useState(false)

  useEffect(() => {
    window.steamtv.game
      .app(id)
      .then((found) => {
        if (found && start === 'playlists') {
          toast('Only games go in playlists')
          return onClose()
        }
        if (found) return setDetails(found)
        // A Steam shortcut that isn't one of the apps: a game added to Steam (Heroic's, Lutris's...).
        if (id.startsWith('shortcut:')) return onGame()
        toast('Steam looks after its own shortcuts')
        onClose()
      })
      .catch((err: unknown) => toast(message(err)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useCloseKeys(onClose)

  // Once, when it's loaded: an update reloading it leaves the cursor where it is.
  const loaded = details !== null
  useEffect(() => {
    const el = panel.current?.querySelector<HTMLElement>('[data-focusable]')
    if (el) focus(el)
  }, [loaded])

  // As Y on its tile does: App adds or removes it, says so and redraws Home.
  const toggleHome = (): void => {
    if (!details) return
    const tile = document.createElement('span')
    tile.dataset.appId = details.id
    tile.setAttribute('aria-label', details.name)
    onClose()
    window.dispatchEvent(new CustomEvent(FAVORITE_EVENT, { detail: tile }))
  }

  const update = (): void => {
    if (!details || updating) return
    setUpdating(true)
    window.steamtv.game
      .updateApp(details.id)
      .then((changed) => {
        toast(changed ? `${details.name} is updated` : `${details.name} is up to date`)
        return window.steamtv.game.app(id).then((found) => found && setDetails(found))
      })
      .catch((err: unknown) => toast(message(err)))
      .finally(() => setUpdating(false))
  }

  const facts: Fact[] | undefined = details
    ? [
        [program, 'Opens in', details.opensIn],
        [calendar, 'Last opened', details.lastPlayed ? day(details.lastPlayed) : 'Never'],
        [clock, 'Time open', details.playtime ? formatPlaytime(details.playtime) : 'None yet'],
        ...(details.size ? [[drive, 'Size', details.size] as Fact] : [])
      ]
    : undefined

  return (
    <GamePanel panel={panel} title={details?.name} cover={details?.tile} wide facts={facts} heading="App settings">
      {details && (
        <>
          <button
            className={`setting-row${details.onHome ? ' on' : ''}`}
            tabIndex={-1}
            role="switch"
            aria-checked={details.onHome}
            data-focusable=""
            data-select-sound="move"
            onClick={toggleHome}
          >
            <span className="toggle" aria-hidden="true">
              <span className="toggle-knob" />
            </span>
            <span className="setting-name display">Show on Home</span>
            <span className="setting-detail">{details.onHome ? 'In Favorite Apps' : 'Only in Apps'}</span>
          </button>
          {details.updatable &&
            row('Update', updating ? 'Updating…' : details.version ? `Version ${details.version}` : 'From Flathub', update)}
        </>
      )}
    </GamePanel>
  )
}

function SteamGame({ id, start, onClose }: { id: string; start: Start; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const [details, setDetails] = useState<SteamGameDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState<'menu' | 'playlists' | 'newPlaylist'>(start)
  const [newPlace, setNewPlace] = useState<PlaylistPlace>('home')
  const newPlaylist = (place: PlaylistPlace): void => {
    setNewPlace(place)
    setStep('newPlaylist')
  }
  const playlists = usePlaylistCount(id, step)

  useEffect(() => {
    window.steamtv.game
      .steam(id)
      .then((found) => (found ? setDetails(found) : setError(id.startsWith('shortcut:') ? 'This game isn’t in Steam any more.' : 'Steam doesn’t have this game installed.')))
      .catch((err: unknown) => setError(message(err)))
  }, [id])

  const backToMenu = useCallback(() => setStep('menu'), [])
  useCloseKeys(onClose, step === 'playlists' && start === 'menu' ? backToMenu : undefined, step === 'newPlaylist')

  useEffect(() => {
    if (step !== 'menu') return
    const el = panel.current?.querySelector<HTMLElement>('[data-focusable]')
    if (el) focus(el)
  }, [details, step])

  const hand = (what: 'page' | 'verify'): void => {
    if (!details) return
    window.steamtv.game.openInSteam(id, what).catch((err: unknown) => toast(message(err)))
    if (what === 'verify') toast(`Steam is checking ${details.title}’s files`)
    onClose()
  }

  const facts: Fact[] | undefined = details
    ? [
        ...playFacts(details.playtime, details.lastPlayed),
        ...(details.achievements ? [[trophy, 'Achievements', `${details.achievements.achieved} of ${details.achievements.total}`] as Fact] : []),
        ...(details.bytes ? [[drive, 'Size', size(details.bytes)] as Fact] : [])
      ]
    : undefined

  if (step === 'newPlaylist' && details)
    return <NewPlaylistKeyboard gameId={id} gameTitle={details.title} place={newPlace} onDone={(made) => (made ? onClose() : setStep('playlists'))} />

  return (
    <GamePanel
      id={id}
      panel={panel}
      title={details?.title}
      cover={details?.cover}
      facts={facts}
      heading={step === 'playlists' ? 'Playlists' : 'Game settings'}
      error={error}
      footer={details && step === 'playlists' && <NewPlaylistButtons gameId={id} onNew={newPlaylist} />}
      play={details && !details.notInstalled && step === 'menu' ? () => playFrom(id, details.title, onClose) : undefined}
    >
      {details &&
        (step === 'playlists' ? (
          <PlaylistChoices gameId={id} gameTitle={details.title} />
        ) : (
          <>
            {details.notInstalled &&
              row('Install', 'Steam asks which drive, then downloads it', () => {
                installGame(id, details.title)
                onClose()
              })}
            {playlistsRow(playlists, () => setStep('playlists'))}
            {row('Open in Steam', 'Its page in your library', () => hand('page'))}
            {!details.shortcut && !details.notInstalled && row('Verify files', 'Steam checks and repairs the install', () => hand('verify'))}
            {!details.notInstalled && recentsRow(id, details.title, details.lastPlayed, onClose)}
          </>
        ))}
    </GamePanel>
  )
}

function Game({ id, card, start, onClose }: { id: string; card: HTMLElement; start: Start; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const [options, setOptions] = useState<GameOptions | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState<Step>(start)
  const [newPlace, setNewPlace] = useState<PlaylistPlace>('home')
  const newPlaylist = (place: PlaylistPlace): void => {
    setNewPlace(place)
    setStep('newPlaylist')
  }
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  // ScreenScraper's match for it, and the others it might be (null while they're looked up).
  const [match, setMatch] = useState<{ offered: boolean; name?: string; none?: boolean } | null>(null)
  const [matches, setMatches] = useState<ScraperMatch[] | null>(null)
  useEffect(() => {
    window.steamtv.scraper.match(id).then(setMatch, () => undefined)
  }, [id])
  const playlists = usePlaylistCount(id, step)

  useEffect(() => {
    window.steamtv.game
      .options(id)
      .then(setOptions)
      .catch((err: unknown) => setError(message(err)))
  }, [id])

  // B goes back a step, then closes; Start closes from any step. The keyboard handles its own B.
  const backToMenu = useCallback(() => setStep('menu'), [])
  useCloseKeys(
    onClose,
    step === 'emulator' || step === 'match' || (step === 'playlists' && start === 'menu') ? backToMenu : undefined,
    step === 'rename' || step === 'newPlaylist' || step === 'matchSearch'
  )

  // The cursor starts on the first row, or on the emulator in use (Playlists places its own).
  useEffect(() => {
    if (!options || step === 'rename' || step === 'newPlaylist' || step === 'matchSearch' || step === 'playlists') return
    const el =
      (step === 'emulator' && panel.current?.querySelector<HTMLElement>('[aria-checked="true"]')) ||
      panel.current?.querySelector<HTMLElement>('[data-focusable]')
    if (el) focus(el)
  }, [options, step, matches])

  useEffect(() => {
    if (!confirming) return
    const timer = setTimeout(() => setConfirming(false), CONFIRM_MS)
    return () => clearTimeout(timer)
  }, [confirming])

  const fail = (err: unknown): void => {
    setBusy(false)
    toast(message(err))
  }

  const rename = (name: string | null): void => {
    if (!options) return
    const next = name?.trim() && name.trim() !== options.originalTitle ? name.trim() : null
    window.steamtv.game
      .rename(id, next)
      .then(() => {
        toast(next ? `Renamed to ${next}` : `Back to ${options.originalTitle}`)
        onClose()
      })
      .catch(fail)
  }

  const chooseEmulator = (emulator: string, name: string): void => {
    if (!options) return
    if (emulator === options.emulator) return setStep('menu')
    window.steamtv.game
      .setEmulator(id, emulator)
      .then(() => {
        toast(`${options.title} will open in ${name}`)
        onClose()
      })
      .catch(fail)
  }

  const replaceArt = (): void => {
    onClose()
    window.dispatchEvent(new CustomEvent(ARTWORK_EVENT, { detail: card }))
  }

  const findMatches = (query?: string): void => {
    setMatches(null)
    setStep('match')
    window.steamtv.scraper.matches(id, query).then(setMatches, (err: unknown) => {
      toast(message(err))
      setStep('menu')
    })
  }

  const chooseMatch = (chosen: ScraperMatch | null): void => {
    if (busy) return
    setBusy(true)
    if (chosen) toast(`Getting ${chosen.name} from ScreenScraper`)
    window.steamtv.scraper
      .choose(id, chosen?.id ?? null)
      .then(() => {
        toast(chosen ? `Matched to ${chosen.name}` : 'ScreenScraper’s details are off this game')
        onClose()
      })
      .catch(fail)
  }

  const remove = (): void => {
    if (!options || busy) return
    if (!confirming) return setConfirming(true)
    setBusy(true)
    window.steamtv.game
      .delete(id)
      .then(() => {
        toast(`Deleted ${options.title}`)
        onClose()
      })
      .catch(fail)
  }

  if (step === 'rename' && options)
    return (
      <OnScreenKeyboard
        title={`Rename ${options.title}`}
        prompt={options.renamed ? `Clear it for the file's name, ${options.originalTitle}` : undefined}
        initial={options.title}
        onDone={rename}
        onCancel={() => setStep('menu')}
      />
    )

  if (step === 'matchSearch' && options)
    return (
      <OnScreenKeyboard
        title="Find it on ScreenScraper"
        prompt="The game’s name"
        initial={options.title}
        onDone={(name) => (name.trim() ? findMatches(name.trim()) : setStep('match'))}
        onCancel={() => setStep('match')}
      />
    )

  if (step === 'newPlaylist' && options)
    return <NewPlaylistKeyboard gameId={id} gameTitle={options.title} place={newPlace} onDone={(made) => (made ? onClose() : setStep('playlists'))} />

  const current = options?.emulators.find((e) => e.id === options.emulator)?.name ?? options?.emulators[0]?.name

  return (
    <GamePanel
      id={id}
      panel={panel}
      title={options?.title}
      cover={options?.cover}
      facts={options ? [...playFacts(options.playtime, options.lastPlayed), [drive, 'Size', size(options.files.bytes)]] : undefined}
      heading={step === 'emulator' ? 'Choose emulator' : step === 'playlists' ? 'Playlists' : step === 'match' ? 'Which game is it?' : 'Game settings'}
      error={error}
      footer={options && step === 'playlists' && <NewPlaylistButtons gameId={id} onNew={newPlaylist} />}
      play={options && step === 'menu' ? () => playFrom(id, options.title, onClose) : undefined}
    >
      {options && (
        <>
        {step === 'playlists' && <PlaylistChoices gameId={id} gameTitle={options.title} />}
        {step === 'menu' && (
          <>
            {playlistsRow(playlists, () => setStep('playlists'))}
            {row('Change name', options.renamed ? `Was ${options.originalTitle}` : options.title, () => setStep('rename'))}
            {row(
              'Change emulator',
              options.emulators.length > 1 ? (
                current
              ) : (
                <>
                  {current} <span className="regular">is the only one installed</span>
                </>
              ),
              () => (options.emulators.length > 1 ? setStep('emulator') : toast(`No other emulator for this game is installed`))
            )}
            {row('Change artwork', options.cover ? 'Replace the cover' : 'No cover yet', replaceArt)}
            {match?.offered && row('Fix its details', match.name ? `ScreenScraper has it as ${match.name}` : match.none ? 'ScreenScraper didn’t know it' : 'Find it on ScreenScraper', () => findMatches())}
            {recentsRow(id, options.title, options.lastPlayed, onClose)}
            {row(
              confirming ? 'Press A again to delete' : 'Delete files',
              busy
                ? 'Deleting…'
                : confirming && `${options.files.count} ${options.files.count === 1 ? 'file' : 'files'} · ${size(options.files.bytes)} · can’t be undone`,
              remove,
              confirming ? ' danger' : ''
            )}
          </>
        )}
        {step === 'match' && (
          <>
            {busy && <p className="dialog-message">Getting its details and pictures…</p>}
            {!busy && !matches && <p className="dialog-message">Asking ScreenScraper…</p>}
            {!busy && matches && (
              <>
                {matches.length === 0 && <p className="dialog-message">Nothing by that name.</p>}
                {matches.map((m) => (
                  <div key={m.id}>{row(m.name, [m.year, m.publisher].filter(Boolean).join(' · '), () => chooseMatch(m))}</div>
                ))}
                {row('Search by another name', '', () => setStep('matchSearch'))}
                {row('None of these', 'Leave ScreenScraper’s details off it', () => chooseMatch(null))}
              </>
            )}
          </>
        )}
        {step === 'emulator' &&
          options.emulators.map((emulator) => (
            <button
              key={emulator.id}
              className={`setting-row${emulator.id === options.emulator ? ' on' : ''}`}
              tabIndex={-1}
              role="radio"
              aria-checked={emulator.id === options.emulator}
              data-focusable=""
              data-select-sound="move"
              onClick={() => chooseEmulator(emulator.id, emulator.name)}
            >
              <span className="radio" aria-hidden="true" />
              <span className="setting-name display">{emulator.name}</span>
              {emulator.id === '' && <span className="setting-detail">Default</span>}
            </button>
          ))}
        </>
      )}
    </GamePanel>
  )
}
