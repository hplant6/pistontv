import { tabLabel } from '../../../shared/tabs'
import { LibrarySettings } from '../components/LibrarySettings'
import { PassthroughSettings } from '../components/PassthroughSettings'
import { SurroundSettings } from '../components/SurroundSettings'
import { useEffect, useRef, useState, type ReactNode, useLayoutEffect } from 'react'
import { isList, setShelf, setShelfPicture, shelfOn, type ShelfPicture, THEME_CHANGED_EVENT, useEsde, useInk, useShelfPicture, useTabLayout } from '../theme'
import type { BackdropStyle, BackdropTime, MuseumShows, RecentsTab, ScreensaverClockSpot, ScreensaverSources, ScreensaverStyle, MusicKind, Settings as SettingsData, SteamLayout } from '../../../shared/types'
import { MUSIC_CHANGED_EVENT } from '../components/BackgroundMusic'
import { BACKDROP_TIMES, backdropCost, BACKDROPS, backdropName, CUSTOM_BACKDROP, DOT_WAVE_COLORS, DOT_WAVE_SPEEDS, HEX_FIELD_COLORS, DIAMOND_COLORS, DRIFT_COLORS, DRIFT_SPEEDS, ownBackdropsNote, STUDIO_COLORS, TIMED_BACKDROPS, TUNNEL_COLORS } from '../../../shared/backdropChoices'
import { KeyHelp } from '../components/KeyHelp'
import { KEY_SERVICES } from '../components/KeyPrompt'
import { PerformanceSettings } from '../components/PerformanceSettings'
import { RowChecks, RowSelect } from '../components/RowSelect'
import { AmbienceVolumeSlider, MusicVolumeSlider } from '../components/MusicVolumeSlider'
import { AddMusicRow } from '../components/AddMusic'
import { AddBackdropRow } from '../components/AddBackdrop'
import { RemoveBackdropRow } from '../components/RemoveBackdrop'
import { BACKDROP_CHANGED_EVENT } from '../background/SeaBackground'
import { ControlsSettings } from '../components/ControlsSettings'
import { DEFAULT_KEYS } from '../../../shared/controls'
import { GeneralSettings } from '../components/GeneralSettings'
import { ThemeSettings } from '../components/ThemeSettings'
import { HelpSettings } from '../components/HelpSettings'
import { TabsSettings } from '../components/TabsSettings'
import { ClockSettings } from '../components/ClockSettings'
import { BluetoothSettings } from '../components/Bluetooth'
import { ScreenScraperSettings } from '../components/ScreenScraperSettings'
import { ScrapedStorageSettings } from '../components/ScrapedStorage'
import { TvSettings } from '../components/TvSettings'
import { WifiSettings } from '../components/Wifi'
import { GooglePhotosSettings } from '../components/GooglePhotos'
import { CLOCK_SPOTS, MUSEUM_SHOWS, SCREENSAVER_DELAYS, SCREENSAVER_STYLES } from '../../../shared/screensaverChoices'
import { SetupsSettings } from '../components/SetupsSettings'
import { SETTINGS_CHANGED_EVENT } from '../settingsChanged'
import { SCREENSAVER_EVENT } from '../components/Screensaver'
import { SLEEP_SETTING_EVENT } from '../components/SleepPrompt'
import { NavBar, type Screen } from '../components/NavBar'
import { focus, focusContentDefault } from '../input/focus'
import { EXTRAS } from '../../../shared/build'
import { usePageScroll } from './usePageScroll'
import { stageHeight } from '../stage'
import { ToggleRow } from '../components/ToggleRow'
import { RowLabel } from '../components/RowLabel'
import { OnScreenKeyboard } from '../components/Keyboard'
import { TrackLine } from '../components/TrackLine'
import { toast } from '../components/Toast'
import { LivingPanels, SETTINGS_PANELS } from '../components/LivingPanels'
import { GamePlaylistsSettings, HomePlaylistsSettings } from '../components/GamePlaylists'
import { ActionRow } from '../components/GooglePhotos'
import { useClaudeReady, useMusicFavorites } from '../music/favorites'
import { BG_ALBUM, BG_LIBRARY, BG_LIKED, BG_STATION } from '../../../shared/backgroundMusic'
import { PistonLogo } from '../components/PistonLogo'
import { useAssistant } from '../assistant'

const LAYOUTS: { id: SteamLayout; name: string; detail: string }[] = [
  { id: 'rows', name: 'Rows', detail: 'Poster art · scroll sideways' },
  { id: 'grid', name: 'Grid', detail: 'Wide art · scroll down' }
]

function LayoutRow({
  layout,
  selected,
  isDefault = false,
  onSelect
}: {
  layout: (typeof LAYOUTS)[number]
  selected: boolean
  isDefault?: boolean
  onSelect: () => void
}) {
  return (
    <button
      className={`setting-row${selected ? ' on' : ''}`}
      tabIndex={-1}
      role="radio"
      aria-checked={selected}
      aria-label={`${layout.name} layout`}
      data-focusable=""
      data-select-sound="move"
      {...(isDefault ? { 'data-focus-default': '' } : {})}
      onClick={onSelect}
    >
      <span className="radio" aria-hidden="true" />
      <span className="setting-name display">{layout.name}</span>
      <span className="setting-detail">{layout.detail}</span>
    </button>
  )
}

function KeyRow({ service, hint, onSave }: { service: string; hint: string | null; onSave: (key: string) => void }) {
  // Typed on pistonTV's keyboard (a real text box brings Steam's up too, and every press lands twice).
  const [editing, setEditing] = useState(false)
  const row = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  // Back on this row once the keyboard has gone.
  useEffect(() => {
    if (wasEditing.current && !editing && row.current) focus(row.current)
    wasEditing.current = editing
  }, [editing])
  if (editing) {
    return (
      <OnScreenKeyboard
        title={`${service} API key`}
        prompt={`Type your ${service} API key`}
        onDone={(key) => {
          setEditing(false)
          if (key.trim()) onSave(key.trim())
        }}
        onCancel={() => setEditing(false)}
      />
    )
  }
  return (
    <button
      ref={row}
      className="setting-row"
      tabIndex={-1}
      aria-label={`${service} API key`}
      data-focusable=""
      data-select-sound="move"
      onClick={() => setEditing(true)}
    >
      <span className="setting-name display">API key</span>
      <span className="setting-detail">{hint ? `Set · ends in ${hint} · A to change` : 'Not set · A to add'}</span>
    </button>
  )
}

/** Rows / Grid for one screen's Recents. */
function RecentsChoice({
  tab,
  value,
  onChoose
}: {
  tab: RecentsTab
  value: SteamLayout
  onChoose: (tab: RecentsTab, layout: SteamLayout) => void
}) {
  return (
    <>
      <p className="settings-help">{tab === 'home' ? 'How the games and apps you used last are laid out on Home, in the Sections layout.' : 'Recently played:'}</p>
      <div className="setting-list" data-focus-memory={`settings-recents-${tab}`}>
        {LAYOUTS.map((layout) => (
          <LayoutRow key={layout.id} layout={layout} selected={value === layout.id} onSelect={() => onChoose(tab, layout.id)} />
        ))}
      </div>
    </>
  )
}

/** Where a game tab's look is set now. */



/** Fired after a setting that changes Home, so it reloads. */
export const HOME_CHANGED_EVENT = 'steamtv:home-changed'

const FAVORITES_LAYOUTS: { id: SteamLayout; name: string; detail: string }[] = [
  { id: 'rows', name: 'Carousel', detail: 'One row · scroll sideways' },
  { id: 'grid', name: 'Grid', detail: 'Two rows · scroll down' }
]

/** The included playlists, in the order Settings lists them before yours. */
const INCLUDED_ORDER = ['retro', 'zabriskie']

type Category = 'general' | 'theme' | 'tabs' | 'library' | 'home' | 'sounds' | 'screensaver' | 'performance' | 'controls' | 'network' | 'scraping' | 'help'

const CATEGORIES: { id: Category; name: string }[] = [
  { id: 'general', name: 'General' },
  { id: 'theme', name: 'Theme' },
  { id: 'library', name: 'Library' },
  { id: 'tabs', name: 'Tabs' },
  { id: 'home', name: 'Home' },
  { id: 'performance', name: 'Performance' },
  { id: 'controls', name: 'Controls' },
  { id: 'screensaver', name: 'Screensaver' },
  { id: 'sounds', name: 'Audio' },
  { id: 'network', name: 'Network' },
  { id: 'scraping', name: 'Scraping' },
  { id: 'help', name: 'Help' }
]

/** The settings pane runs the full height of the screen (its panels start under the bar). */
const PANE_HEIGHT = stageHeight()

/**
 * One category's settings. It scrolls on its own, so the categories stay put; B in
 * here goes back to its category (`backTo`), and B there goes Home. Left goes back to it too,
 * once there's nothing further left in the row: from a row's drop-downs (Dot Wave's Speed),
 * Left steps back along the row first (it used to jump straight out, so Colour, beside Speed,
 * couldn't be reached from it).
 */
function SettingsPane({ backTo, children }: { backTo: string; children: ReactNode }) {
  // The cursor stays near the middle of the screen as it moves down a long list.
  const scroll = usePageScroll(PANE_HEIGHT, { center: true })
  return (
    <div className="settings-pane" data-back-focus={backTo} data-nav-left-out={backTo} data-nav-scope="">
      <div className="settings-pane-content" {...scroll}>
        {children}
      </div>
    </div>
  )
}



const ON_OFF: { id: 'on' | 'off'; name: string }[] = [
  { id: 'on', name: 'On' },
  { id: 'off', name: 'Off' }
]

/** What Slideshow can mix: banners from your games, screenshots taken in Steam, and your screensaver folder. */
const SCREENSAVER_SOURCES: { id: keyof ScreensaverSources; name: string }[] = [
  { id: 'gameArt', name: 'Game art' },
  { id: 'screenshots', name: 'Steam screenshots' },
  { id: 'photos', name: 'Your photos' }
]

/**
 * Settings → Theme's backdrops and the screensavers: one to choose (a radio, like ChoiceRow), with its own options as
 * drop-downs at the end of the row; the row's two or three parts are side by side for the cursor.
 */
function OptionsRow({ label, detail, selected, onSelect, children }: { label: string; detail?: string; selected: boolean; onSelect: () => void; children?: ReactNode }) {
  return (
    <div className={`setting-row backdrop-row${selected ? ' on' : ''}`}>
      <button className="backdrop-choice" tabIndex={-1} role="radio" aria-checked={selected} aria-label={label} data-focusable="" data-select-sound="move" onClick={onSelect}>
        <span className="radio" aria-hidden="true" />
        <RowLabel label={label} />
        {detail && <span className="setting-detail">{detail}</span>}
      </button>
      {children}
    </div>
  )
}

/** What can be behind Home's games, in the order Settings lists them. */
const HOME_PICTURES: { id: ShelfPicture; name: string; detail: string }[] = [
  { id: 'art', name: 'Fanart', detail: 'Wide art of the game, or its banner' },
  { id: 'screenshot', name: 'Screenshot', detail: 'The game being played' },
  { id: 'title', name: 'Title screen', detail: 'The screen the game starts on' },
  { id: 'video', name: 'Video', detail: 'A silent clip of the game being played' },
  { id: 'cover', name: 'Box art', detail: 'The cover, over its own colors' }
]

/**
 * The top of Home (either theme): the Shelf's switch, which only the Sections layout has and only once ScreenScraper or
 * ES-DE has scraped what it needs; and the picture behind the games, on the Shelf or behind List and Cover grid.
 */
function HomePictureSettings() {
  const esde = useEsde()
  const lists = isList(useTabLayout('home'))
  const [on, setOn] = useState(shelfOn)
  const saved = useShelfPicture()
  // Video is only offered with a clip to play (they may come in, or be deleted, meanwhile).
  const [clips, setClips] = useState(false)
  useEffect(() => {
    const ask = (): void => void window.steamtv.clipsAvailable().then(setClips, () => undefined)
    ask()
    return window.steamtv.scraper.onStatus(ask)
  }, [])
  const picture = saved === 'video' && !clips ? 'art' : saved
  useEffect(() => {
    const changed = (): void => setOn(shelfOn())
    window.addEventListener(THEME_CHANGED_EVENT, changed)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, changed)
  }, [])
  return (
    <>
      {esde && !lists && (
        <div className="settings-group">
          <h3 className="settings-heading display">Shelf</h3>
          <p className="settings-help">The selected game across the top of Home: its name, details and a synopsis on the left, its logo on the right.</p>
          <div className="setting-list" data-focus-memory="settings-home-shelf">
            <ToggleRow label="Shelf" detail={on ? 'On: the top of Home shows the selected game' : 'Off: Home starts with your Recents row'} on={on} onToggle={() => setShelf(!on)} />
          </div>
        </div>
      )}
      {(lists || (esde && on)) && (
        <div className="settings-group">
          <h3 className="settings-heading display">Picture behind games</h3>
          <p className="settings-help">What fills the {lists ? 'background' : 'Shelf'} as you move through your games on Home. A game without the kind you pick shows its fanart. Settings → Scraping gets the ones you’re missing.</p>
          <div className="setting-list" data-focus-memory="settings-home-picture">
            {HOME_PICTURES.filter((p) => p.id !== 'video' || clips).map((p) => (
              <ChoiceRow key={p.id} label={p.name} detail={lists && p.id === 'cover' ? 'The cover’s colors, softened' : p.detail} selected={picture === p.id} onSelect={() => setShelfPicture(p.id)} />
            ))}
          </div>
        </div>
      )}
    </>
  )
}

/** One single-choice row (a radio), styled like the layout options. */
function ChoiceRow({
  label,
  subtitle,
  detail,
  selected,
  onSelect
}: {
  label: string
  /** A second line under the name (a track's credit). */
  subtitle?: ReactNode
  detail?: string
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      className={`setting-row${selected ? ' on' : ''}`}
      tabIndex={-1}
      role="radio"
      aria-checked={selected}
      aria-label={label}
      data-focusable=""
      data-select-sound="move"
      onClick={onSelect}
    >
      <span className="radio" aria-hidden="true" />
      <RowLabel label={label} subtitle={subtitle} />
      {detail && <span className="setting-detail">{detail}</span>}
    </button>
  )
}

export function Settings({ onNavigate }: { onNavigate: (screen: Screen) => void }) {
  const { name: assistantName } = useAssistant()
  const [settings, setSettings] = useState<SettingsData | null>(null)
  const [category, setCategory] = useState<Category>('general')
  /** Wi-Fi and Bluetooth, once found missing (no adapter): left off Network, which goes too without either. Asked each
   * time Settings opens, so a dongle plugged in later shows up; shown until the answer's in, as they usually are there. */
  const [missing, setMissing] = useState<ReadonlySet<'wifi' | 'bluetooth'>>(new Set())
  const noNetwork = missing.has('wifi') && missing.has('bluetooth')
  const categories = CATEGORIES.filter((c) => c.id !== 'network' || !noNetwork)

  /** The categories scroll, if there are ever more than fit: the one on show stays near the middle. */
  const categoriesView = useRef<HTMLDivElement>(null)
  const [categoriesY, setCategoriesY] = useState(0)
  useLayoutEffect(() => {
    const view = categoriesView.current
    const list = view?.firstElementChild as HTMLElement | null | undefined
    const row = document.getElementById(`settings-category-${category}`)
    if (!view || !list || !row) return
    const middle = row.offsetTop + row.offsetHeight / 2 - view.clientHeight / 2
    setCategoriesY(Math.max(0, Math.min(middle, list.offsetHeight - view.clientHeight)))
  }, [category, categories.length])

  useEffect(() => {
    const load = (): void => void window.steamtv.getSettings().then(setSettings)
    load()
    // Changed by asking Claude, over this screen.
    window.addEventListener(SETTINGS_CHANGED_EVENT, load)
    return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, load)
  }, [])

  useEffect(() => {
    let cancelled = false
    const gone = new Set<'wifi' | 'bluetooth'>()
    const absent = (adapter: 'wifi' | 'bluetooth') => (status: { available: boolean }) => {
      if (cancelled || status.available) return
      gone.add(adapter)
      if (gone.size === 2) {
        // The cursor on Network as it goes: on to the next category before it's gone.
        if (document.activeElement?.id === 'settings-category-network') {
          const at = CATEGORIES.findIndex((c) => c.id === 'network')
          const next = document.getElementById(`settings-category-${CATEGORIES[at + 1].id}`)
          if (next) focus(next)
        }
        setCategory((current) => (current === 'network' ? 'general' : current))
      }
      setMissing(new Set(gone))
    }
    window.steamtv.wifi.status().then(absent('wifi')).catch(() => undefined)
    window.steamtv.bluetooth.status().then(absent('bluetooth')).catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  // Only on first load; toggling a row also updates `settings`. The categories are
  // there before it finishes (a big Steam library takes a few seconds): if the cursor
  // has already moved into them, it stays where it is.
  const loaded = settings !== null
  useEffect(() => {
    if (loaded && !document.activeElement?.closest('.settings')) focusContentDefault()
  }, [loaded])

  const saveKey = (key: string): void => {
    if (!settings) return
    const trimmed = key.trim()
    setSettings({ ...settings, steamGridDbKeyHint: trimmed ? trimmed.slice(-4) : null })
    window.steamtv.setSteamGridDbKey(trimmed)
  }

  const saveBraveKey = (key: string): void => {
    if (!settings) return
    const trimmed = key.trim()
    setSettings({ ...settings, braveSearchKeyHint: trimmed ? trimmed.slice(-4) : null })
    window.steamtv.setBraveSearchKey(trimmed)
  }

  const chooseMusic = (kind: MusicKind, choice: string | null): void => {
    if (!settings || settings[kind] === choice) return
    setSettings({ ...settings, [kind]: choice })
    window.steamtv.setMusic(kind, choice).then(() => window.dispatchEvent(new Event(MUSIC_CHANGED_EVENT)))
  }




  /** The single song music is set to, if it is (an older choice: shown, selected). */
  const playingSong = settings?.musicTracks.music.find((t) => t.file === settings.music)
  const favoriteSongs = useMusicFavorites().songs.length
  const claudeReady = useClaudeReady()
  // An album set from the Music tab: its name.
  const [backgroundAlbum, setBackgroundAlbum] = useState<string | null>(null)
  useEffect(() => {
    const id = settings?.music?.startsWith(BG_ALBUM) ? settings.music.slice(BG_ALBUM.length) : null
    if (!id) return setBackgroundAlbum(null)
    window.steamtv.music.albums().then((all) => setBackgroundAlbum(all.find((a) => a.id === id)?.title ?? null))
  }, [settings?.music])

  /**
   * Background music's choices, all from the library (the Music tab's): none, your whole
   * library shuffled, Liked songs, a Claude station from your likes, each playlist (the
   * included Ambient and Retro among them), and an album or a single song when one was set
   * (from the Music tab, or before). Ambience's: none, shuffle, and each sound.
   */
  const musicChoices = (kind: MusicKind) =>
    settings &&
    (kind === 'music' ? (
      <>
        <ChoiceRow label="None" selected={!settings.music} onSelect={() => chooseMusic('music', null)} />
        <ChoiceRow
          label="Shuffle my library"
          detail="Every song, in random order"
          selected={settings.music === BG_LIBRARY || settings.music === 'shuffle'}
          onSelect={() => chooseMusic('music', BG_LIBRARY)}
        />
        {favoriteSongs > 0 && <ChoiceRow label="Liked songs" detail={`${favoriteSongs} songs, shuffled`} selected={settings.music === BG_LIKED} onSelect={() => chooseMusic('music', BG_LIKED)} />}
        {claudeReady && favoriteSongs > 0 && (
          <ChoiceRow label="A station from your likes" detail={`${assistantName} picks songs like one you liked, new each day`} selected={settings.music === BG_STATION} onSelect={() => chooseMusic('music', BG_STATION)} />
        )}
        {/* The included two first (Ambient, Retro), then yours, newest first. */}
        {[...settings.playlists].sort((a, b) => INCLUDED_ORDER.indexOf(b.id) - INCLUDED_ORDER.indexOf(a.id)).map((playlist) => (
          <ChoiceRow
            key={playlist.id}
            label={playlist.name}
            detail={`${playlist.id === 'zabriskie' || playlist.id === 'retro' ? 'Included with pistonTV' : 'Playlist'} · ${playlist.files.length} ${playlist.files.length === 1 ? 'song' : 'songs'}`}
            selected={settings.music === `playlist:${playlist.id}`}
            onSelect={() => chooseMusic('music', `playlist:${playlist.id}`)}
          />
        ))}
        {settings.music?.startsWith(BG_ALBUM) && <ChoiceRow label={backgroundAlbum ?? 'An album'} detail="Album · set from the Music tab" selected onSelect={() => undefined} />}
        {playingSong && <ChoiceRow label={playingSong.name} detail="A single song" selected onSelect={() => undefined} />}
      </>
    ) : (
      <>
        <ChoiceRow label="None" selected={!settings.ambience} onSelect={() => chooseMusic('ambience', null)} />
        {settings.musicTracks.ambience.length > 1 && (
          <ChoiceRow label="Shuffle" detail={`All ${settings.musicTracks.ambience.length}, in random order`} selected={settings.ambience === 'shuffle'} onSelect={() => chooseMusic('ambience', 'shuffle')} />
        )}
        {settings.musicTracks.ambience.map((track) => (
          <ChoiceRow key={track.file} label={track.name} subtitle={<TrackLine track={track} />} selected={settings.ambience === track.file} onSelect={() => chooseMusic('ambience', track.file)} />
        ))}
      </>
    ))

  const toggleSleepOnControllerOff = (): void => {
    if (!settings) return
    const on = !settings.sleepOnControllerOff
    setSettings({ ...settings, sleepOnControllerOff: on })
    window.steamtv.setSleepOnControllerOff(on).then(() => window.dispatchEvent(new Event(SLEEP_SETTING_EVENT)))
  }

  const toggleSteamTrailers = (): void => {
    if (!settings) return
    const on = !settings.steamTrailers
    setSettings({ ...settings, steamTrailers: on })
    void window.steamtv.setSteamTrailers(on)
  }

  const toggleSleepWarning = (): void => {
    if (!settings) return
    const on = !settings.sleepWarning
    setSettings({ ...settings, sleepWarning: on })
    window.steamtv.setSleepWarning(on).then(() => window.dispatchEvent(new Event(SLEEP_SETTING_EVENT)))
  }

  const chooseScreensaverStyle = (style: ScreensaverStyle): void => {
    if (!settings || settings.screensaverStyle === style) return
    setSettings({ ...settings, screensaverStyle: style })
    window.steamtv.setScreensaverStyle(style)
  }

  const chooseMuseumShows = (shows: MuseumShows): void => {
    if (!settings || settings.museumShows === shows) return
    setSettings({ ...settings, museumShows: shows })
    window.steamtv.setMuseumShows(shows)
  }

  const chooseScreensaverClock = (spot: ScreensaverClockSpot): void => {
    if (!settings || settings.screensaverClock === spot) return
    setSettings({ ...settings, screensaverClock: spot })
    window.steamtv.setScreensaverClock(spot)
  }

  const toggleScreensaverSource = (id: keyof ScreensaverSources): void => {
    if (!settings) return
    const sources = { ...settings.screensaverSources, [id]: !settings.screensaverSources[id] }
    setSettings({ ...settings, screensaverSources: sources })
    window.steamtv.setScreensaverSources(sources)
  }

  const toggleScreensaverDetails = (): void => {
    if (!settings) return
    setSettings({ ...settings, screensaverDetails: !settings.screensaverDetails })
    window.steamtv.setScreensaverDetails(!settings.screensaverDetails)
  }

  /** A screensaver's own options, as drop-downs at the end of its row. The clock's spot is one setting for all that have it. */
  const screensaverOptions = (style: ScreensaverStyle): ReactNode => {
    if (!settings) return null
    if (style === 'slideshow')
      return (
        <>
          <RowChecks id="screensaver-pictures" label="Pictures" on={settings.screensaverSources} options={SCREENSAVER_SOURCES} onToggle={toggleScreensaverSource} />
          <RowSelect id="screensaver-details" label="Photo dates" value={settings.screensaverDetails ? 'on' : 'off'} options={ON_OFF} onPick={toggleScreensaverDetails} />
        </>
      )
    if (style === 'museum') return <RowSelect id="screensaver-museum" label="Shows" value={settings.museumShows} options={MUSEUM_SHOWS} onPick={chooseMuseumShows} />
    return <RowSelect id={`screensaver-clock-${style}`} label="Clock" value={settings.screensaverClock} options={CLOCK_SPOTS} onPick={chooseScreensaverClock} />
  }

  const chooseScreensaverDelay = (minutes: number): void => {
    if (!settings || settings.screensaverDelay === minutes) return
    setSettings({ ...settings, screensaverDelay: minutes })
    window.steamtv.setScreensaverDelay(minutes).then(() => window.dispatchEvent(new Event(SCREENSAVER_EVENT)))
  }

  /** The default backdrop: every screen without one of its own shows it. */
  const ink = useInk()
  const chooseBackdrop = (style: BackdropStyle): void => {
    if (!settings || settings.backdrop === style) return
    setSettings({ ...settings, backdrop: style })
    window.steamtv.setBackdrop(style).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }

  /** Puts one of your own backdrops in the shuffle or leaves it out; at least one stays in. */
  const toggleShuffled = (file: string): void => {
    if (!settings) return
    const off = settings.backdropShuffleOff.filter((f) => settings.customBackdrops.some((b) => b.file === f))
    const next = off.includes(file) ? off.filter((f) => f !== file) : [...off, file]
    if (next.length >= settings.customBackdrops.length) return toast('Keep at least one in the shuffle')
    setSettings({ ...settings, backdropShuffleOff: next })
    window.steamtv.setBackdropShuffleOff(next).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }

  /**
   * Your own: one to loop (by file name), or 'shuffle' for all of them, wherever Your videos is
   * shown. `show` also makes them the default (just added one).
   */
  const chooseCustomBackdrop = (file: string, show = false): void => {
    if (!settings) return
    const style = show ? 'custom' : settings.backdrop
    if (settings.backdrop === style && settings.backdropFile === file) return
    setSettings((current) => current && { ...current, backdrop: style, backdropFile: file })
    window.steamtv.setBackdrop(style, file).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }

  /** A backdrop's own options, as drop-downs at the end of its row (one setting each, wherever it shows). */
  const backdropOptions = (style: BackdropStyle): ReactNode => {
    if (!settings) return null
    if (TIMED_BACKDROPS.includes(style))
      return <RowSelect id={`backdrop-time-${style}`} label="Time" value={settings.backdropTime} options={BACKDROP_TIMES} onPick={chooseBackdropTime} />
    if (style === 'drift')
      return (
        <>
          <RowSelect id="backdrop-drift-color" label="Color" value={settings.driftColor} options={DRIFT_COLORS} onPick={chooseDriftColor} />
          <RowSelect id="backdrop-drift-speed" label="Speed" value={settings.driftSpeed} options={DRIFT_SPEEDS} onPick={chooseDriftSpeed} />
        </>
      )
    if (style === 'dotwave')
      return (
        <>
          <RowSelect id="backdrop-dotwave-colour" label="Colour" value={settings.dotWaveColor} options={DOT_WAVE_COLORS} onPick={(color) => chooseDotWave({ color })} />
          <RowSelect id="backdrop-dotwave-speed" label="Speed" value={settings.dotWaveSpeed} options={DOT_WAVE_SPEEDS} onPick={(speed) => chooseDotWave({ speed })} />
        </>
      )
    if (style === 'hexfield') return <RowSelect id="backdrop-hexfield-colours" label="Colours" value={settings.hexFieldColor} options={HEX_FIELD_COLORS} onPick={chooseHexFieldColor} />
    if (style === 'diamond') return <RowSelect id="backdrop-diamond-colours" label="Colours" value={settings.diamondColor} options={DIAMOND_COLORS} onPick={chooseDiamondColor} />
    if (style === 'studio') return <RowSelect id="backdrop-studio-color" label="Color" value={settings.studioColor} options={STUDIO_COLORS} onPick={chooseStudioColor} />
    if (style === 'tunnel') return <RowSelect id="backdrop-tunnel-colours" label="Colours" value={settings.tunnelColors} options={TUNNEL_COLORS} onPick={chooseTunnelColors} />
    if (style === 'custom')
      return (
        <RowSelect
          id="backdrop-custom-plays"
          label="Plays"
          value={settings.backdropFile ?? settings.customBackdrops[0]?.file ?? ""}
          options={[...(settings.customBackdrops.length > 1 ? [{ id: 'shuffle', name: 'Shuffle all' }] : []), ...settings.customBackdrops.map((b) => ({ id: b.file, name: b.name }))]}
          onPick={(file) => chooseCustomBackdrop(file)}
        />
      )
    return null
  }

  const chooseHomeBackdrop = (style: BackdropStyle | null): void => {
    if (!settings || settings.homeBackdrop === style) return
    setSettings({ ...settings, homeBackdrop: style })
    window.steamtv.setHomeBackdrop(style).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }

  const chooseDotWave = (options: { color?: SettingsData['dotWaveColor']; speed?: SettingsData['dotWaveSpeed'] }): void => {
    if (!settings) return
    if ((options.color ?? settings.dotWaveColor) === settings.dotWaveColor && (options.speed ?? settings.dotWaveSpeed) === settings.dotWaveSpeed) return
    setSettings({ ...settings, ...(options.color && { dotWaveColor: options.color }), ...(options.speed && { dotWaveSpeed: options.speed }) })
    window.steamtv.setDotWave(options).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }

  const chooseDiamondColor = (color: SettingsData['diamondColor']): void => {
    if (!settings || settings.diamondColor === color) return
    setSettings({ ...settings, diamondColor: color })
    window.steamtv.setDiamondColor(color).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }
  const chooseDriftColor = (color: SettingsData['driftColor']): void => {
    if (!settings || settings.driftColor === color) return
    setSettings({ ...settings, driftColor: color })
    window.steamtv.setDriftColor(color).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }

  const chooseStudioColor = (color: SettingsData['studioColor']): void => {
    if (!settings || settings.studioColor === color) return
    setSettings({ ...settings, studioColor: color })
    window.steamtv.setStudioColor(color).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }
  const chooseHexFieldColor = (color: SettingsData['hexFieldColor']): void => {
    if (!settings || settings.hexFieldColor === color) return
    setSettings({ ...settings, hexFieldColor: color })
    window.steamtv.setHexFieldColor(color).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }

  const chooseTunnelColors = (colors: SettingsData['tunnelColors']): void => {
    if (!settings || settings.tunnelColors === colors) return
    setSettings({ ...settings, tunnelColors: colors })
    window.steamtv.setTunnelColors(colors).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }


  const chooseDriftSpeed = (speed: SettingsData['driftSpeed']): void => {
    if (!settings || settings.driftSpeed === speed) return
    setSettings({ ...settings, driftSpeed: speed })
    window.steamtv.setDriftSpeed(speed).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }

  const chooseBackdropTime = (time: BackdropTime): void => {
    if (!settings || settings.backdropTime === time) return
    setSettings({ ...settings, backdropTime: time })
    window.steamtv.setBackdropTime(time).then(() => window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT)))
  }

  const chooseRecentsLayout = (tab: RecentsTab, layout: SteamLayout): void => {
    if (!settings || settings.recentsLayouts[tab] === layout) return
    setSettings({ ...settings, recentsLayouts: { ...settings.recentsLayouts, [tab]: layout } })
    window.steamtv.setRecentsLayout(tab, layout).then(() => window.dispatchEvent(new Event(HOME_CHANGED_EVENT)))
  }

  const chooseFavoritesLayout = (layout: SteamLayout): void => {
    if (!settings || settings.favoritesLayout === layout) return
    setSettings({ ...settings, favoritesLayout: layout })
    window.steamtv.setFavoritesLayout(layout).then(() => window.dispatchEvent(new Event(HOME_CHANGED_EVENT)))
  }

  /** The screens the default backdrop doesn't reach. */
  const ownBackdrops =
    settings &&
    ownBackdropsNote(
      settings.backdrop,
      settings.homeBackdrop,
      Object.entries(settings.tabBackdrops).flatMap(([tab, style]) => (style ? [{ name: tabLabel(tab), style }] : []))
    )

  /** Theme’s backdrop panels. */
  const backdropPanels = (
    <>
      <div className="settings-group">
        <h3 className="settings-heading display">Backdrop</h3>
        <p className="settings-help">The moving picture behind every screen. Home (in Settings → Home) and each tab (in its Customize) can have one of their own instead. A backdrop’s own options are at the end of its row. Each says how hard it works your system: on a Steam Deck the Heavy ones use the most battery.</p>
        {ownBackdrops && <p className="settings-help own-backdrops">{ownBackdrops}</p>}
        <div className="setting-list cost-list" data-focus-memory="settings-backdrop-style">
          {settings &&
            BACKDROPS.map((b) => (
              <OptionsRow key={b.id} label={b.name} detail={backdropCost(b.id)} selected={settings.backdrop === b.id} onSelect={() => chooseBackdrop(b.id)}>
                {backdropOptions(b.id)}
              </OptionsRow>
            ))}
          {settings && settings.customBackdrops.length > 0 && (
            <OptionsRow
              label={CUSTOM_BACKDROP.name}
              detail={backdropCost('custom')}
              selected={settings.backdrop === 'custom'}
              onSelect={() => chooseBackdrop('custom')}
            >
              {backdropOptions('custom')}
            </OptionsRow>
          )}
        </div>
      </div>

      {settings && settings.customBackdrops.length > 0 && (
        <>
          {settings.backdropFile === 'shuffle' && (
            <div className="settings-group">
              <h3 className="settings-heading display">Backdrops in the shuffle</h3>
              <p className="settings-help">Switch off any you'd rather not see. They stay in the list to loop on their own.</p>
              <div className="setting-list" data-focus-memory="settings-custom-shuffle">
                {settings.customBackdrops.map((b) => (
                  <ToggleRow key={b.file} label={b.name} on={!settings.backdropShuffleOff.includes(b.file)} onToggle={() => toggleShuffled(b.file)} />
                ))}
              </div>
            </div>
          )}

          <div className="settings-group">
            <h3 className="settings-heading display">Remove a backdrop</h3>
            <p className="settings-help">Deletes a picture or video you’ve added from ~/Pictures/pistonTV Backdrops.</p>
            <div className="setting-list" data-focus-memory="settings-custom-remove">
              {settings.customBackdrops.map((b) => (
                <RemoveBackdropRow
                  key={b.file}
                  backdrop={b}
                  onRemoved={() =>
                    window.steamtv.getSettings().then((next) => {
                      setSettings(next)
                      window.dispatchEvent(new Event(BACKDROP_CHANGED_EVENT))
                      // The cursor goes back to the list (the row it was on has gone).
                      requestAnimationFrame(() => {
                        const target =
                          document.querySelector<HTMLElement>('[data-focus-memory="settings-custom-remove"] [data-focusable]') ??
                          document.querySelector<HTMLElement>('#settings-add-backdrop')
                        if (target) focus(target)
                      })
                    })
                  }
                />
              ))}
            </div>
          </div>
        </>
      )}

      <div className="settings-group">
        <h3 className="settings-heading display">Add your own backdrop</h3>
        <p className="settings-help">Copies a picture or video into ~/Pictures/pistonTV Backdrops and shows it. Videos play muted, on a loop.</p>
        <div className="setting-list" data-focus-memory="settings-backdrop-add">
          <AddBackdropRow
            onAdded={(file) =>
              window.steamtv.getSettings().then((next) => {
                setSettings(next)
                chooseCustomBackdrop(file, true)
              })
            }
          />
        </div>
      </div>
    </>
  )

  /** Settings → Screensaver. */
  const screensaverPanels = (
    <>
      <div className="settings-group">
        <h3 className="settings-heading display">Screensaver</h3>
        <p className="settings-help">
          How long pistonTV waits with nothing pressed before the screensaver starts. It only starts while pistonTV is on screen. Any button wakes it.
        </p>
        <div className="setting-list" data-focus-memory="settings-screensaver-test">
          <button
            className="setting-row"
            tabIndex={-1}
            aria-label="Test the screensaver"
            data-focusable=""
            data-select-sound="move"
            onClick={() => window.dispatchEvent(new CustomEvent(SCREENSAVER_EVENT, { detail: 'preview' }))}
          >
            <span className="setting-name display">Test the screensaver</span>
            <span className="setting-detail">Starts it now, as chosen below · any button ends it</span>
          </button>
        </div>
        <div className="setting-list" data-focus-memory="settings-screensaver">
          {settings &&
            SCREENSAVER_DELAYS.map((d) => (
              <ChoiceRow
                key={d.minutes}
                label={d.name}
                selected={settings.screensaverDelay === d.minutes}
                onSelect={() => chooseScreensaverDelay(d.minutes)}
              />
            ))}
        </div>
      </div>

      <div className="settings-group">
        <h3 className="settings-heading display">Screensaver style</h3>
        <p className="settings-help">
          What the screensaver shows. Each one’s own options are at the end of its row. On an OLED TV, keep the clock on Moving: one that stays put can mark the
          screen. Slideshow’s Your photos are the ones in {settings?.screensaverFolder ?? '~/Pictures/Screensaver'}.
        </p>
        <div className="setting-list cost-list" data-focus-memory="settings-screensaver-style">
          {settings &&
            SCREENSAVER_STYLES.map((st) => (
              <OptionsRow key={st.id} label={st.name} detail={st.detail} selected={settings.screensaverStyle === st.id} onSelect={() => chooseScreensaverStyle(st.id)}>
                {screensaverOptions(st.id)}
              </OptionsRow>
            ))}
        </div>
      </div>

      <GooglePhotosSettings />
    </>
  )

  const panes: Record<Category, ReactNode> = {
    general: <GeneralSettings />,
    // Setups last: get it how you like it, then save it.
    theme: (
      <>
        <ThemeSettings />
        {/* Ink has none. */}
        {!ink && backdropPanels}
        <SetupsSettings />
      </>
    ),
    tabs: <TabsSettings />,
    library: <LibrarySettings />,
    home: (
      <>
        <HomePictureSettings />

        <div className="settings-group">
          <h3 className="settings-heading display">Recently used</h3>
          {settings && <RecentsChoice tab="home" value={settings.recentsLayouts.home} onChoose={chooseRecentsLayout} />}
        </div>

        <div className="settings-group">
          <h3 className="settings-heading display">Favorite apps</h3>
          <p className="settings-help">How your favorite apps are laid out on Home, in the Sections layout. To add one, press Y on it in the Apps tab.</p>
          <div className="setting-list" data-focus-memory="settings-favorites">
            {settings &&
              FAVORITES_LAYOUTS.map((l) => (
                <ChoiceRow
                  key={l.id}
                  label={l.name}
                  detail={l.detail}
                  selected={settings.favoritesLayout === l.id}
                  onSelect={() => chooseFavoritesLayout(l.id)}
                />
              ))}
          </div>
        </div>

        <HomePlaylistsSettings />

        <GamePlaylistsSettings />

        {/* The top bar's two corners, and the unit their temperatures are in. */}
        <ClockSettings />

        <div className="settings-group">
          <h3 className="settings-heading display">Home backdrop</h3>
          <p className="settings-help">The moving picture behind Home. Give it one of its own, or keep the default from Settings → Theme, where each one’s options are.</p>
          <div className="setting-list cost-list" data-focus-memory="settings-home-backdrop">
            {settings && (
              <ChoiceRow
                label="Same as default"
                detail={backdropName(settings.backdrop)}
                selected={settings.homeBackdrop === null}
                onSelect={() => chooseHomeBackdrop(null)}
              />
            )}
            {settings &&
              [...BACKDROPS, ...(settings.customBackdrops.length > 0 ? [CUSTOM_BACKDROP] : [])].map((b) => (
                <ChoiceRow key={b.id} label={b.name} detail={backdropCost(b.id)} selected={settings.homeBackdrop === b.id} onSelect={() => chooseHomeBackdrop(b.id)} />
              ))}
          </div>
        </div>
      </>
    ),
    sounds: (
      <>
        <SurroundSettings />
        <PassthroughSettings />

        <div className="settings-group">
          <h3 className="settings-heading display">Volume</h3>
          <p className="settings-help">How loud the background music and ambience play. Press A on one to pick it up, left and right to set it, then A to put it down.</p>
          <div className="setting-list" data-focus-memory="settings-volume">
            <MusicVolumeSlider />
            {settings && <AmbienceVolumeSlider off={!settings.ambience} />}
          </div>
        </div>

        <div className="settings-group">
          <h3 className="settings-heading display">Background music</h3>
          <p className="settings-help">Your music, played quietly while you browse; it pauses during games and steps aside when you play something in the Music tab. Any album or playlist there can be set as background music too.</p>
          <div className="setting-list" data-focus-memory="settings-music">
            {musicChoices('music')}
            <ActionRow
              label="Music sources"
              detail="Where your music comes from, in Settings → Library"
              onSelect={() => {
                const library = document.getElementById('settings-category-library')
                if (library) focus(library)
              }}
            />
          </div>
        </div>

        <div className="settings-group">
          <h3 className="settings-heading display">Ambience</h3>
          <p className="settings-help">Sounds of a place, such as rain, played under the music. Add a sound copies an audio file into {settings?.musicFolder ?? '~/Music'}/Ambience, to choose here.</p>
          <div className="setting-list" data-focus-memory="settings-ambience">
            {musicChoices('ambience')}
            <AddMusicRow kind="ambience" onAdded={() => window.steamtv.getSettings().then(setSettings)} />
          </div>
        </div>
      </>
    ),
    screensaver: screensaverPanels,
    performance: <PerformanceSettings />,
    controls: (
      <>
        <TvSettings />

        <div className="settings-group">
          <h3 className="settings-heading display">Controller and sleep</h3>
          <p className="settings-help">
            Switch your controller off to put the box to sleep, and on to wake it. It works with controllers that use a wireless USB
            receiver, and only while pistonTV is on screen, never during a game.
          </p>
          <div className="setting-list" data-focus-memory="settings-controller">
            {settings && (
              <button
                className={`setting-row${settings.sleepOnControllerOff ? ' on' : ''}`}
                tabIndex={-1}
                role="switch"
                aria-checked={settings.sleepOnControllerOff}
                aria-label="Sleep when the controller is switched off"
                data-focusable=""
                data-select-sound="move"
                onClick={toggleSleepOnControllerOff}
              >
                <span className="toggle" aria-hidden="true">
                  <span className="toggle-knob" />
                </span>
                <span className="setting-name display">Sleep when switched off</span>
              </button>
            )}
            {settings?.sleepOnControllerOff && (
              <button
                className={`setting-row${settings.sleepWarning ? ' on' : ''}`}
                tabIndex={-1}
                role="switch"
                aria-checked={settings.sleepWarning}
                aria-label="Warn before sleeping"
                data-focusable=""
                data-select-sound="move"
                onClick={toggleSleepWarning}
              >
                <span className="toggle" aria-hidden="true">
                  <span className="toggle-knob" />
                </span>
                <span className="setting-name display">Warn before sleeping</span>
                <span className="setting-detail">5s countdown · switch back on to cancel</span>
              </button>
            )}
          </div>
        </div>

        {settings && (
          <ControlsSettings
            controls={settings.controls}
            combos={settings.combos}
            keys={settings.keys ?? DEFAULT_KEYS}
            onChange={(controls) => setSettings({ ...settings, controls })}
            onCombosChange={(combos) => setSettings({ ...settings, combos })}
            onKeysChange={(keys) => setSettings({ ...settings, keys })}
          />
        )}
      </>
    ),
    // Bluetooth first: the networks around can make a long list, which would bury it.
    network: (
      <>
        {!missing.has('bluetooth') && <BluetoothSettings />}
        {!missing.has('wifi') && <WifiSettings />}
      </>
    ),
    scraping: (
      <>
        <div className="settings-group">
          <h3 className="settings-heading display">Covers and logos: SteamGridDB</h3>
          <p className="settings-help">Gets covers, logos and wide banners for your games and apps from SteamGridDB.com. It needs a key, which is free:</p>
          <KeyHelp url={KEY_SERVICES.steamgriddb.url} steps={KEY_SERVICES.steamgriddb.steps} />
          <div className="setting-list" data-focus-memory="settings-key">
            {settings && <KeyRow service="SteamGridDB" hint={settings.steamGridDbKeyHint} onSave={saveKey} />}
          </div>
        </div>

        <ScreenScraperSettings />
        <ScrapedStorageSettings />

        <div className="settings-group">
          <h3 className="settings-heading display">Steam trailers</h3>
          <p className="settings-help">Downloads a trailer from Steam’s store for each Steam game you’ve installed, to play beside it in the List and Cover grid layouts (36 seconds, about 6 MB a game).</p>
          <div className="setting-list">
            {settings && (
              <button
                className={`setting-row${settings.steamTrailers ? ' on' : ''}`}
                tabIndex={-1}
                role="switch"
                aria-checked={settings.steamTrailers}
                aria-label="Get Steam trailers"
                data-focusable=""
                data-select-sound="move"
                onClick={toggleSteamTrailers}
              >
                <span className="toggle" aria-hidden="true">
                  <span className="toggle-knob" />
                </span>
                <span className="setting-name display">Get Steam trailers</span>
              </button>
            )}
          </div>
        </div>

        <div className="settings-group">
          <h3 className="settings-heading display">Web image search</h3>
          <p className="settings-help">
            {EXTRAS
              ? "Start on a game, then Change artwork and Search the web, for any picture as its cover. Free through DuckDuckGo, which has no official API and may stop working; with a Brave Search API key it uses Brave's API instead:"
              : 'Start on a game, then Change artwork and Search the web, for any picture as its cover. Uses the Brave Search API (about 1,000 free searches a month):'}
          </p>
          <KeyHelp url={KEY_SERVICES.brave.url} steps={KEY_SERVICES.brave.steps} />
          <div className="setting-list" data-focus-memory="settings-brave-key">
            {settings && <KeyRow service="Brave Search" hint={settings.braveSearchKeyHint} onSave={saveBraveKey} />}
          </div>
        </div>
      </>
    ),
    help: <HelpSettings />
  }

  return (
    <div className="page">
      <div className="settings-scrim" aria-hidden="true" />
      <NavBar active="settings" onNavigate={onNavigate} />

      <section className="settings">
        <LivingPanels panels={SETTINGS_PANELS} />
        <div className="settings-sidebar">
          {/* pistonTV's logo at the head of the column, above the title, its left edge on the title's (Henry 2026-12-08). */}
          <PistonLogo className="settings-logo" />
          <h2 className="settings-title display">Settings</h2>
          <div className="settings-categories-view" ref={categoriesView}>
            <div className="settings-categories" data-focus-memory="settings-categories" data-nav-scope="" style={{ transform: `translateY(${-categoriesY}px)` }}>
              {categories.map((c, i) => (
                <button
                  key={c.id}
                  id={`settings-category-${c.id}`}
                  className={`settings-category display${c.id === category ? ' active' : ''}`}
                  tabIndex={-1}
                  data-focusable=""
                  data-select-sound="move"
                  {...(i === 0 ? { 'data-focus-default': '' } : {})}
                  data-nav-right=".settings-pane [data-focusable]"
                  // The right side follows the cursor, as on Android TV; A steps into it.
                  onFocus={() => setCategory(c.id)}
                  onClick={() => {
                    const first = document.querySelector<HTMLElement>('.settings-pane [data-focusable]')
                    if (first) focus(first)
                  }}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <SettingsPane key={category} backTo={`#settings-category-${category}`}>
          {panes[category]}
        </SettingsPane>
      </section>
    </div>
  )
}
