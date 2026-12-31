import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { systemColor } from '../../shared/systemColors'
import { useInkColor } from './inkColor'
import { headerColor } from './stripes'
import { IronFrame } from './components/IronFrame'
import { ToyPage } from './components/ToyParts'
import { useInk } from './theme'
import type { BackdropStyle, CustomBackdrop, DiamondColor, DotWaveColor, DotWaveSpeed, DriftColor, DriftSpeed, HexFieldColor, StudioColor } from '../../shared/types'
import { CustomBackground } from './background/CustomBackground'
import type { HomeData, LibraryTab } from '../../shared/types'
import { isGameTab, tabEmptyNote, type GameTab } from '../../shared/tabs'
import { DriftBackground } from './background/DriftBackground'
import { StarTunnelBackground, type TunnelColors } from './background/StarTunnelBackground'
import { CityRainBackground } from './background/CityRainBackground'
import { useGpuGeneration } from './background/gpuRecovery'
import { useWarmConsoles } from './background/ConsoleSpin'
import { useWarmScenes } from './components/warmScenes'
import { collectDiagnostics, describeElement, registerDiagnostics } from './diagnostics'
import { AuroraBackground } from './background/AuroraBackground'
import { DotWaveBackground } from './background/DotWaveBackground'
import { HexFieldBackground } from './background/HexFieldBackground'
import { DiamondBackground } from './background/DiamondBackground'
import { WavesBackground } from './background/WavesBackground'
import { BACKDROP_CHANGED_EVENT, SeaBackground } from './background/SeaBackground'
import { useBackdropQuality } from './performanceLook'
import { glowOf, setGlow } from './components/backdropGlow'
import { useSeaScene } from './background/useSeaScene'
import { StudioBackdrop } from './background/StudioBackdrop'
import { BACK_EVENT, cursorInBar, FAVORITE_EVENT, focus, focusDefault, keepCursorInBar, SETTINGS_EVENT, TAB_EVENT, TAB_HOLD_EVENT, trap } from './input/focus'
import { play } from './input/sounds'
import { HOME_CHANGED_EVENT } from './screens/Settings'
import { inMore, tabOrder } from './availableTabs'
import { goToPlace, stripNow, tabAt } from './tabStrip'
import { BackgroundMusic } from './components/BackgroundMusic'
import { MediaPlayerHost } from './components/MediaPlayer'
import { MediaDetailsHost } from './components/MediaDetails'
import { MediaTab } from './screens/MediaTab'
import { MusicTab } from './screens/MusicTab'
import { SongMenu } from './music/SongMenu'
import { PlaylistPicker } from './music/PlaylistPicker'
import { LaunchOverlay } from './components/LaunchOverlay'
import { LaunchTroubleDialog } from './components/LaunchTroubleDialog'
import { ArtworkDialog } from './components/ArtworkDialog'
import { RepairDialog } from './components/RepairDialog'
import { UpdateDialog } from './components/UpdateDialog'
import { Intro } from './components/Intro'
import { AppSetupDialog } from './components/AppSetupDialog'
import { Onboarding } from './components/Onboarding'
import { FirstRunKeyPrompt } from './components/KeyPrompt'
import { ArtProgress } from './components/ArtProgress'
import { FilesApp } from './components/FilesApp'
import { ClaudeApp } from './components/ClaudeApp'
import { TranslatorApp } from './components/TranslatorApp'
import { BrowserApp } from './components/BrowserApp'
import { TerminalApp } from './components/TerminalApp'
import { EXTRAS } from '../../shared/build'
import { MusicApp } from './components/MusicApp'
import { SearchScreen } from './components/SearchScreen'
import { BugReportDialog } from './components/BugReportDialog'
import { GuideReader } from './components/GuideReader'
import { ControlsGuide } from './components/ControlsGuide'
import { trail } from './trail'
import { GameDialog } from './components/GameDialog'
import { Screensaver } from './components/Screensaver'
import { SleepPrompt } from './components/SleepPrompt'
import { OPEN_SCREEN_EVENT, type Screen } from './components/NavBar'
import { toast, Toast } from './components/Toast'
import { VolumeOsd } from './components/VolumeOsd'
import { Apps } from './screens/Apps'
import { BlankMedia } from './screens/BlankMedia'
import { VisualizerLab } from './screens/VisualizerLab'
import { Home } from './screens/Home'
import { Settings } from './screens/Settings'
import { Library } from './screens/Library'
import { More, pickedFromMore } from './screens/More'
import { STAGE_W, stageHeight } from './stage'
import { setCurrentScreen } from './currentScreen'
import { watchHere } from './here'
import { SETTINGS_CHANGED_EVENT, takeChange } from './settingsChanged'
import { DialogPanels } from './components/LivingPanels'

/** A game tab's loader, the same one between renders (Library reads the tab again when it changes). */
const loaders = new Map<GameTab, () => Promise<LibraryTab>>()
function gameTabLoader(tab: GameTab): () => Promise<LibraryTab> {
  const load = loaders.get(tab) ?? (() => window.steamtv.getTab(tab))
  loaders.set(tab, load)
  return load
}

/** Recents also reload whenever the window regains focus, e.g. on returning from a game. */
const HOME_REFRESH = 5 * 60 * 1000
/** Shown only when the WebGL background can't run. */
const FALLBACK_BACKGROUND = 'fixtures/background.jpg'

/**
 * The stage (see stage.ts) scaled to fit the window, and centred: a screen wider than
 * 16:9 gets even bars at the sides. A taller one (the Steam Deck's) gets a taller stage.
 */
function useStageFit(): { scale: number; x: number; y: number; height: number } {
  const measure = (): { scale: number; x: number; y: number; height: number } => {
    const height = stageHeight()
    const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / height)
    return { scale, height, x: Math.round((window.innerWidth - STAGE_W * scale) / 2), y: Math.round((window.innerHeight - height * scale) / 2) }
  }
  const [fit, setFit] = useState(measure)
  useEffect(() => {
    const onResize = (): void => setFit(measure())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return fit
}

/** L1 or R1 let go this long: the tab it stopped on opens. Longer than the gap between two held steps. */
const PASS_STOP_MS = 300

export function App() {
  // Every console's shaders built in the background a while after start, so they appear at once.
  useWarmConsoles()
  // And List view's TV scenes, before them.
  useWarmScenes()
  // Which card they were last on, for the assistant.
  useEffect(watchHere, [])
  // What it changed, or a setup did, shown at once, whether or not the conversation's open.
  useEffect(
    () =>
      window.steamtv.claude.onEvent((event) => {
        if (event.type === 'change' && event.change.state !== 'offered') void takeChange(event.change)
        else if (event.type === 'checkup') window.steamtv.claude.checkup(event.id, collectDiagnostics())
        else if (event.type === 'setups') window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT))
      }),
    []
  )
  const fit = useStageFit()
  const [home, setHome] = useState<HomeData | null>(null)
  const [screen, setScreen] = useState<Screen>('home')
  const screenRef = useRef(screen)
  screenRef.current = screen
  setCurrentScreen(screen)
  const [webgl, setWebgl] = useState(true)
  const disableWebgl = useCallback(() => setWebgl(false), [])
  // Null until the setting loads, so the sea doesn't flash up before another backdrop.
  // Ink: plain black, whatever backdrop is picked, and the tab's system for its color.
  const ink = useInk()
  useInkColor('tab', ink?.stripes ? headerColor(screen) : ink?.color === 'system' ? systemColor(screen) : undefined)
  const [backdrop, setBackdrop] = useState<BackdropStyle | null>(null)
  // Home's own backdrop (Settings → Home → Backdrop), or null for the default.
  const [homeBackdrop, setHomeBackdrop] = useState<BackdropStyle | null>(null)
  // Tabs with one of their own (their Customize → Backdrop); the rest show the default.
  const [tabBackdrops, setTabBackdrops] = useState<Partial<Record<string, BackdropStyle>>>({})
  // Backdrops that couldn't run here: the sea stands in for them, wherever they were chosen.
  const [failed, setFailed] = useState<ReadonlySet<BackdropStyle>>(new Set())
  const chosenBackdrop = backdrop && ((screen === 'home' ? homeBackdrop : tabBackdrops[screen]) ?? backdrop)
  const shownBackdrop = chosenBackdrop && failed.has(chosenBackdrop) ? 'sea' : chosenBackdrop
  const [driftSpeed, setDriftSpeed] = useState<DriftSpeed>('gentle')
  const [tunnelColors, setTunnelColors] = useState<TunnelColors>('nebula')
  const [hexFieldColor, setHexFieldColor] = useState<HexFieldColor>('vaportv')
  const [diamondColor, setDiamondColor] = useState<DiamondColor>('pistontv')
  const [driftColor, setDriftColor] = useState<DriftColor>('dusk')
  const [studioColor, setStudioColor] = useState<StudioColor>('orange')
  const [dotWave, setDotWave] = useState<{ color: DotWaveColor; speed: DotWaveSpeed }>({ color: 'grey', speed: 'gentle' })
  const [custom, setCustom] = useState<{ items: CustomBackdrop[]; start: string; shuffle: boolean } | null>(null)
  // The list view's models take some of their light from it; the Sea's changes with its time of day.
  const seaScene = useSeaScene(shownBackdrop === 'sea')
  useEffect(() => {
    if (shownBackdrop) setGlow(glowOf(shownBackdrop, { dotWave: dotWave.color, hexField: hexFieldColor, diamond: diamondColor, studio: studioColor, drift: driftColor, tunnel: tunnelColors, sea: seaScene }))
  }, [shownBackdrop, dotWave.color, hexFieldColor, diamondColor, studioColor, driftColor, tunnelColors, seaScene])
  const shownRef = useRef(shownBackdrop)
  shownRef.current = shownBackdrop
  const backdropUnavailable = useCallback(() => {
    const broken = shownRef.current
    if (broken) setFailed((was) => new Set([...was, broken]))
  }, [])

  useEffect(() => {
    const load = (): void => {
      window.steamtv.getBackdrop().then(({ style, homeStyle, tabStyles, driftSpeed, driftColor, tunnelColors, dotWaveColor, dotWaveSpeed, hexFieldColor, diamondColor, studioColor, custom }) => {
        setHexFieldColor(hexFieldColor)
        setDiamondColor(diamondColor)
        setStudioColor(studioColor)
        setTunnelColors(tunnelColors)
        setDotWave((was) => (was.color === dotWaveColor && was.speed === dotWaveSpeed ? was : { color: dotWaveColor, speed: dotWaveSpeed }))
        setCustom(custom)
        setBackdrop(style)
        setHomeBackdrop(homeStyle)
        setTabBackdrops(tabStyles ?? {})
        setDriftSpeed(driftSpeed)
        setDriftColor(driftColor)
      })
    }
    load()
    window.addEventListener(BACKDROP_CHANGED_EVENT, load)
    return () => window.removeEventListener(BACKDROP_CHANGED_EVENT, load)
  }, [])

  useEffect(() => {
    const load = (): void => {
      // Failing, Home keeps what it showed (it tries again on the next refresh); logged, as "steamtv:" lines are.
      window.steamtv.getHome().then(setHome, (err: unknown) => console.error('steamtv: home:', err))
    }
    load()
    const timer = setInterval(load, HOME_REFRESH)
    window.addEventListener('focus', load)
    window.addEventListener(HOME_CHANGED_EVENT, load)
    const offArt = window.steamtv.onArtUpdated(load)
    // A playlist Claude keeps fresh, made again: Home and Settings' lists follow.
    const offPlaylists = window.steamtv.gamePlaylists.onChanged(() => window.dispatchEvent(new Event(HOME_CHANGED_EVENT)))
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', load)
      window.removeEventListener(HOME_CHANGED_EVENT, load)
      offArt()
      offPlaylists()
    }
  }, [])

  // Y on an app tile (Apps tab or Home) adds it to Favorite Apps or takes it off.
  useEffect(() => {
    const onFavorite = (event: Event): void => {
      const tile = (event as CustomEvent<HTMLElement>).detail
      const id = tile.dataset.appId
      if (!id) return
      const name = tile.getAttribute('aria-label') ?? 'App'
      // Taken off Home, its tile goes: the cursor moves to a neighbour.
      const neighbour = (tile.nextElementSibling ?? tile.previousElementSibling) as HTMLElement | null
      const neighbourId = neighbour?.dataset.appId
      window.steamtv.toggleFavoriteApp(id).then((on) => {
        play(on ? 'favorite' : 'move')
        toast(on ? `Added ${name} to Favorite Apps` : `Removed ${name} from Favorite Apps`)
        window.steamtv.getHome().then((data) => {
          setHome(data)
          requestAnimationFrame(() => {
            if (tile.isConnected) return
            const next = neighbourId && document.querySelector<HTMLElement>(`.app-tile[data-app-id="${neighbourId}"]`)
            if (next) focus(next)
            else focusDefault()
          })
        })
      })
    }
    window.addEventListener(FAVORITE_EVENT, onFavorite)
    return () => window.removeEventListener(FAVORITE_EVENT, onFavorite)
  }, [])

  // Back from any other screen returns Home.
  useEffect(() => {
    const onBack = (): void => {
      // Inside a pane that has its own way back (Settings' categories), B goes there first.
      const backTo = document.activeElement?.closest<HTMLElement>('[data-back-focus]')?.dataset.backFocus
      const target = backTo ? document.querySelector<HTMLElement>(backTo) : null
      if (target) focus(target)
      // From one of More's tabs, back to More (onto its tile); from anywhere else, Home.
      else setScreen((current) => (inMore(current) ? 'more' : 'home'))
    }
    window.addEventListener(BACK_EVENT, onBack)
    return () => window.removeEventListener(BACK_EVENT, onBack)
  }, [])

  // L1/R1 step to the previous or next tab, in the bar's order. Past the rightmost tab
  // they stop on the power button (at the right end) before wrapping round to Settings.
  // Held, a scrolling bar's names go by without opening, straight round past Home; the one it stops
  // on opens, so forty consoles aren't loaded on the way.
  useEffect(() => {
    let stopped: ReturnType<typeof setTimeout> | undefined
    const open = (): void => {
      const { at, passing } = stripNow()
      const target = tabAt(at) as Screen | undefined
      if (!passing) return
      goToPlace(at)
      if (!target || trap()) return
      const power = document.getElementById('power-button')
      if (power && document.activeElement === power) power.blur()
      else if (cursorInBar()) keepCursorInBar()
      setScreen(target)
    }
    const pass = (step: number): void => {
      goToPlace(stripNow().at + step, true)
      play('bar')
      clearTimeout(stopped)
      stopped = setTimeout(open, PASS_STOP_MS)
    }
    const onHold = (event: Event): void => {
      if (stripNow().layout) pass((event as CustomEvent<number>).detail)
    }
    const onTab = (event: Event): void => {
      const step = (event as CustomEvent<number>).detail
      // One more press before it's opened: on from there.
      if (stripNow().passing) return pass(step)
      const current = screenRef.current
      // Only the tabs on show, in the bar's order then More, so L1/R1 skips empty ones. On one
      // of More's tabs, it steps on from More.
      const power = document.getElementById('power-button')
      // A bar with no Settings or power button (barAlone.ts) goes straight round its tabs.
      const order = (tabOrder() as Screen[]).filter((id) => power || id !== 'settings')
      const onPower = !!power && document.activeElement === power
      const outside = onPower || (!power && current === 'settings')
      const i = outside ? (step > 0 ? -1 : order.length) : order.indexOf(inMore(current) ? 'more' : current)
      const next = i + step
      if (power && !onPower && (next < 0 || next >= order.length)) {
        focus(power)
        return
      }
      const target = order[(next + order.length) % order.length]
      if (onPower) {
        // Off the power button: the screen's own default focus takes over.
        power.blur()
        if (target === current) focusDefault()
      } else if (cursorInBar()) {
        // From the bar, the cursor stays in the bar, on the new tab.
        keepCursorInBar()
      }
      setScreen(target)
    }
    window.addEventListener(TAB_EVENT, onTab)
    window.addEventListener(TAB_HOLD_EVENT, onHold)
    return () => {
      clearTimeout(stopped)
      window.removeEventListener(TAB_EVENT, onTab)
      window.removeEventListener(TAB_HOLD_EVENT, onHold)
    }
  }, [])

  // A screen opened by name (the Apps tab's Music tile: the Music tab).
  useEffect(() => {
    const onOpen = (event: Event): void => {
      const target = (event as CustomEvent<Screen>).detail
      // Opened by name (the Music tile) into one of More's tabs: B comes back via More, onto it.
      if (inMore(target)) pickedFromMore(target)
      setScreen(target)
    }
    window.addEventListener(OPEN_SCREEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_SCREEN_EVENT, onOpen)
  }, [])

  // A remote's Menu key: Settings, and from Settings back Home.
  useEffect(() => {
    const onSettings = (): void => {
      // Off whatever has the cursor (the nav bar stays put): the screen's default takes over.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      setScreen((current) => (current === 'settings' ? 'home' : 'settings'))
    }
    window.addEventListener(SETTINGS_EVENT, onSettings)
    return () => window.removeEventListener(SETTINGS_EVENT, onSettings)
  }, [])

  // Cards are keyed by id, so a refresh keeps focus where it was unless the
  // focused card went away.
  useEffect(() => {
    if (home && !document.activeElement?.matches('[data-focusable]')) focusDefault()
  }, [home, screen])

  // After the GPU's reset (waking from sleep), the backdrop starts again on a fresh canvas.
  const gpuGeneration = useGpuGeneration()
  const backdropQuality = useBackdropQuality()

  // Report a problem's snapshot: the screen, what's drawn behind it, and where the cursor is.
  const latest = useRef({ screen, shownBackdrop, webgl, custom: !!custom })
  latest.current = { screen, shownBackdrop, webgl, custom: !!custom }
  // Reports are opened from Settings, so the screens before it say where the trouble was.
  const visited = useRef<string[]>([])
  useEffect(() => {
    visited.current = [...visited.current, `${new Date().toISOString().slice(11, 19)} ${screen}`].slice(-8)
    trail(`screen ${screen}`)
  }, [screen])
  useEffect(
    () =>
      registerDiagnostics('screen', () => ({
        ...latest.current,
        recentScreens: visited.current,
        canvases: document.querySelectorAll('.stage canvas').length,
        focused: describeElement(document.activeElement),
        overlaysOpen: document.querySelectorAll('.dialog-backdrop, [data-focus-trap]').length,
        pageHidden: document.hidden,
        stageScale: document.querySelector<HTMLElement>('.stage')?.style.transform ?? null
      })),
    []
  )

  // Set inline so the URL resolves against the page, not the bundled stylesheet.
  const fallback: CSSProperties = { backgroundImage: `url("${FALLBACK_BACKGROUND}")` }

  return (
    <div className="stage" style={{ transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})`, ['--stage-h' as string]: `${fit.height}px` }}>
      {/* Every modal's panel drawn in 3D, as Settings' and the tabs' are. */}
      <DialogPanels />
      {/* Started again when the GPU resets, or Performance changes how they're drawn. */}
      <Fragment key={`${gpuGeneration}:${backdropQuality}`}>
        {ink ? (
          ink.iron ? <IronFrame /> : ink.toy ? <ToyPage screen={screen} toy={ink.toy} /> : <div className="stage-ink" />
        ) : shownBackdrop === 'custom' && custom ? (
          // Your own picture or video needs no WebGL.
          <CustomBackground items={custom.items} start={custom.start} shuffle={custom.shuffle} />
        ) : !webgl ? (
          <div className="stage-bg" style={fallback} />
        ) : shownBackdrop === 'cityrain' ? (
          <CityRainBackground onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'dotwave' ? (
          <DotWaveBackground color={dotWave.color} speed={dotWave.speed} onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'hexfield' ? (
          <HexFieldBackground color={hexFieldColor} onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'diamond' ? (
          <DiamondBackground color={diamondColor} onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'aurora' ? (
          <AuroraBackground onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'waves' ? (
          <WavesBackground onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'studio' ? (
          <StudioBackdrop screen={screen} color={studioColor} onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'tunnel' ? (
          <StarTunnelBackground colors={tunnelColors} onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'drift' ? (
          <DriftBackground speed={driftSpeed} color={driftColor} />
        ) : (
          shownBackdrop === 'sea' && <SeaBackground onUnavailable={disableWebgl} />
        )}
      </Fragment>
      {!ink && <div className="stage-scrim" />}
      {screen === 'home' && home && <Home data={home} onNavigate={setScreen} />}
      {screen === 'apps' && home && <Apps apps={home.allApps} onNavigate={setScreen} />}
      {screen === 'more' && <More onNavigate={setScreen} />}
      {screen === 'media' && <MediaTab onNavigate={setScreen} />}
      {screen === 'music' && <MusicTab onNavigate={setScreen} />}
      {import.meta.env.DEV && screen === 'blanks' && <BlankMedia onNavigate={setScreen} />}
      {import.meta.env.DEV && screen === 'vizlab' && <VisualizerLab />}
      {isGameTab(screen) && home && (
        <Library
          key={screen}
          screen={screen}
          load={gameTabLoader(screen)}
          onFavorite={window.steamtv.toggleFavorite}
          empty={tabEmptyNote(screen)}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'settings' && <Settings onNavigate={setScreen} />}
      <FilesApp />
      <ClaudeApp />
      <BrowserApp />
      <TerminalApp />
      {EXTRAS && <TranslatorApp />}
      <MusicApp />
      <SongMenu />
      <PlaylistPicker />
      <SearchScreen apps={home?.allApps ?? []} logos={home?.platformLogos ?? {}} />
      <LaunchOverlay />
      <LaunchTroubleDialog />
      <SleepPrompt />
      <ArtworkDialog />
      <GameDialog />
      <UpdateDialog />
      <RepairDialog />
      <BugReportDialog />
      <GuideReader />
      <AppSetupDialog apps={home?.allApps ?? []} />
      <Onboarding />
      <FirstRunKeyPrompt />
      <Screensaver />
      <BackgroundMusic />
      <MediaPlayerHost />
      <MediaDetailsHost />
      <Intro />
      <VolumeOsd />
      <ArtProgress />
      <Toast />
      <ControlsGuide />
    </div>
  )
}
