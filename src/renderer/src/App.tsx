import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { BackdropStyle, CustomBackdrop, DiamondColor, DotWaveColor, DotWaveSpeed, DriftSpeed, HexFieldColor } from '../../shared/types'
import { CustomBackground } from './background/CustomBackground'
import { REGIONAL_TABS, type HomeData, type LibraryTab, type RegionalTab } from '../../shared/types'
import { DriftBackground } from './background/DriftBackground'
import { StarTunnelBackground, type TunnelColors } from './background/StarTunnelBackground'
import { CityRainBackground } from './background/CityRainBackground'
import { useGpuGeneration } from './background/gpuRecovery'
import { useWarmConsoles } from './background/ConsoleSpin'
import { useWarmScenes } from './components/warmScenes'
import { describeElement, registerDiagnostics } from './diagnostics'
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
import { BACK_EVENT, FAVORITE_EVENT, focus, focusDefault, keepCursorInBar, SETTINGS_EVENT, TAB_EVENT } from './input/focus'
import { play } from './input/sounds'
import { HOME_CHANGED_EVENT } from './screens/Settings'
import { inMore, tabOrder } from './availableTabs'
import { BackgroundMusic } from './components/BackgroundMusic'
import { MediaPlayerHost } from './components/MediaPlayer'
import { MediaDetailsHost } from './components/MediaDetails'
import { MediaTab } from './screens/MediaTab'
import { MusicTab } from './screens/MusicTab'
import { SongMenu } from './music/SongMenu'
import { PlaylistPicker } from './music/PlaylistPicker'
import { LaunchOverlay } from './components/LaunchOverlay'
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
import { DialogPanels } from './components/LivingPanels'

/** The regional consoles' tabs (Mega Drive, PC Engine…), each a loader that stays the same between renders. */
const loadRegional = Object.fromEntries(REGIONAL_TABS.map((tab) => [tab, () => window.steamtv.getRegionalTab(tab)])) as Record<RegionalTab, () => Promise<LibraryTab>>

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

export function App() {
  // Every console's shaders built in the background a while after start, so they appear at once.
  useWarmConsoles()
  // And List view's TV scenes, before them.
  useWarmScenes()
  const fit = useStageFit()
  const [home, setHome] = useState<HomeData | null>(null)
  const [screen, setScreen] = useState<Screen>('home')
  const screenRef = useRef(screen)
  screenRef.current = screen
  setCurrentScreen(screen)
  const [webgl, setWebgl] = useState(true)
  const disableWebgl = useCallback(() => setWebgl(false), [])
  // Null until the setting loads, so the sea doesn't flash up before another backdrop.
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
  const [dotWave, setDotWave] = useState<{ color: DotWaveColor; speed: DotWaveSpeed }>({ color: 'grey', speed: 'gentle' })
  const [custom, setCustom] = useState<{ items: CustomBackdrop[]; start: string; shuffle: boolean } | null>(null)
  // The list view's models take some of their light from it; the Sea's changes with its time of day.
  const seaScene = useSeaScene(shownBackdrop === 'sea')
  useEffect(() => {
    if (shownBackdrop) setGlow(glowOf(shownBackdrop, { dotWave: dotWave.color, hexField: hexFieldColor, diamond: diamondColor, tunnel: tunnelColors, sea: seaScene }))
  }, [shownBackdrop, dotWave.color, hexFieldColor, diamondColor, tunnelColors, seaScene])
  const shownRef = useRef(shownBackdrop)
  shownRef.current = shownBackdrop
  const backdropUnavailable = useCallback(() => {
    const broken = shownRef.current
    if (broken) setFailed((was) => new Set([...was, broken]))
  }, [])

  useEffect(() => {
    const load = (): void => {
      window.steamtv.getBackdrop().then(({ style, homeStyle, tabStyles, driftSpeed, tunnelColors, dotWaveColor, dotWaveSpeed, hexFieldColor, diamondColor, custom }) => {
        setHexFieldColor(hexFieldColor)
        setDiamondColor(diamondColor)
        setTunnelColors(tunnelColors)
        setDotWave((was) => (was.color === dotWaveColor && was.speed === dotWaveSpeed ? was : { color: dotWaveColor, speed: dotWaveSpeed }))
        setCustom(custom)
        setBackdrop(style)
        setHomeBackdrop(homeStyle)
        setTabBackdrops(tabStyles ?? {})
        setDriftSpeed(driftSpeed)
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
  useEffect(() => {
    const onTab = (event: Event): void => {
      const step = (event as CustomEvent<number>).detail
      const current = screenRef.current
      // Only the tabs on show, in the bar's order then More, so L1/R1 skips empty ones. On one
      // of More's tabs, it steps on from More.
      const order = tabOrder() as Screen[]
      const power = document.getElementById('power-button')
      const onPower = !!power && document.activeElement === power
      const i = onPower ? (step > 0 ? -1 : order.length) : order.indexOf(inMore(current) ? 'more' : current)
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
      } else if (document.activeElement?.closest('.nav')) {
        // From the bar, the cursor stays in the bar, on the new tab.
        keepCursorInBar()
      }
      setScreen(target)
    }
    window.addEventListener(TAB_EVENT, onTab)
    return () => window.removeEventListener(TAB_EVENT, onTab)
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
        {shownBackdrop === 'custom' && custom ? (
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
          <StudioBackdrop screen={screen} onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'tunnel' ? (
          <StarTunnelBackground colors={tunnelColors} onUnavailable={backdropUnavailable} />
        ) : shownBackdrop === 'drift' ? (
          <DriftBackground speed={driftSpeed} />
        ) : (
          shownBackdrop === 'sea' && <SeaBackground onUnavailable={disableWebgl} />
        )}
      </Fragment>
      <div className="stage-scrim" />
      {screen === 'home' && home && <Home data={home} onNavigate={setScreen} />}
      {screen === 'steam' && home && (
        <Library
          screen="steam"
          load={window.steamtv.getSteamTab}
          onFavorite={window.steamtv.toggleFavorite}
          empty="No Steam games installed."
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'apps' && home && <Apps apps={home.allApps} onNavigate={setScreen} />}
      {screen === 'more' && <More onNavigate={setScreen} />}
      {screen === 'media' && <MediaTab onNavigate={setScreen} />}
      {screen === 'music' && <MusicTab onNavigate={setScreen} />}
      {import.meta.env.DEV && screen === 'blanks' && <BlankMedia onNavigate={setScreen} />}
      {import.meta.env.DEV && screen === 'vizlab' && <VisualizerLab />}
      {screen === 'switch' && home && (
        <Library
          screen="switch"
          load={window.steamtv.getSwitchTab}
          onFavorite={window.steamtv.toggleFavorite}
          empty="No Switch games found. pistonTV looks in your EmuDeck roms/switch folder."
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'ps3' && home && (
        <Library
          screen="ps3"
          load={window.steamtv.getPs3Tab}
          empty="No PS3 games found. They're read from RPCS3's game folders."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'xbox360' && home && (
        <Library
          screen="xbox360"
          load={window.steamtv.getXbox360Tab}
          empty="No Xbox 360 games found. pistonTV looks in your EmuDeck roms/xbox360/roms folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'xbox' && home && (
        <Library
          screen="xbox"
          load={window.steamtv.getXboxTab}
          empty="No Xbox games found. pistonTV looks in your EmuDeck roms/xbox folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'ps2' && home && (
        <Library
          screen="ps2"
          load={window.steamtv.getPs2Tab}
          empty="No PS2 games found. pistonTV looks in your EmuDeck roms/ps2 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gamecube' && home && (
        <Library
          screen="gamecube"
          load={window.steamtv.getGameCubeTab}
          empty="No GameCube games found. pistonTV looks in your EmuDeck roms/gc folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'wii' && home && (
        <Library
          screen="wii"
          load={window.steamtv.getWiiTab}
          empty="No Wii games found. pistonTV looks in your EmuDeck roms/wii folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'dreamcast' && home && (
        <Library
          screen="dreamcast"
          load={window.steamtv.getDreamcastTab}
          empty="No Dreamcast games found. pistonTV looks in your EmuDeck roms/dreamcast folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'saturn' && home && (
        <Library
          screen="saturn"
          load={window.steamtv.getSaturnTab}
          empty="No Saturn games found. pistonTV looks in your EmuDeck roms/saturn folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'saturnjp' && home && (
        <Library
          screen="saturnjp"
          load={loadRegional.saturnjp}
          empty="No Saturn (Japan) games found. pistonTV looks in your EmuDeck roms/saturnjp folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'n64' && home && (
        <Library
          screen="n64"
          load={window.steamtv.getN64Tab}
          empty="No N64 games found. pistonTV looks in your EmuDeck roms/n64 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'wiiu' && home && (
        <Library
          screen="wiiu"
          load={window.steamtv.getWiiUTab}
          empty="No Wii U games found. pistonTV looks in your EmuDeck roms/wiiu folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'psx' && home && (
        <Library
          screen="psx"
          load={window.steamtv.getPsxTab}
          empty="No PSX games found. pistonTV looks in your EmuDeck roms/psx folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'psp' && home && (
        <Library
          screen="psp"
          load={window.steamtv.getPspTab}
          empty="No PSP games found. pistonTV looks in your EmuDeck roms/psp folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'nes' && home && (
        <Library
          screen="nes"
          load={window.steamtv.getNesTab}
          empty="No NES games found. pistonTV looks in your EmuDeck roms/nes folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'famicom' && home && (
        <Library
          screen="famicom"
          load={window.steamtv.getFamicomTab}
          empty="No Famicom games found. pistonTV looks in your EmuDeck roms/famicom folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'fds' && home && (
        <Library
          screen="fds"
          load={window.steamtv.getFdsTab}
          empty="No Famicom Disk System games found. pistonTV looks in your EmuDeck roms/fds folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'snes' && home && (
        <Library
          screen="snes"
          load={window.steamtv.getSnesTab}
          empty="No SNES games found. pistonTV looks in your EmuDeck roms/snes folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'sfc' && home && (
        <Library
          screen="sfc"
          load={loadRegional.sfc}
          empty="No Super Famicom games found. pistonTV looks in your EmuDeck roms/sfc folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'genesis' && home && (
        <Library
          screen="genesis"
          load={window.steamtv.getGenesisTab}
          empty="No Genesis games found. pistonTV looks in your EmuDeck roms/genesis folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'megadrive' && home && (
        <Library
          screen="megadrive"
          load={loadRegional.megadrive}
          empty="No Mega Drive games found. pistonTV looks in your EmuDeck roms/megadrive folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'megadrivejp' && home && (
        <Library
          screen="megadrivejp"
          load={loadRegional.megadrivejp}
          empty="No Mega Drive (Japan) games found. pistonTV looks in your EmuDeck roms/megadrivejp folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'sega32x' && home && (
        <Library
          screen="sega32x"
          load={window.steamtv.getSega32xTab}
          empty="No 32X games found. pistonTV looks in your EmuDeck roms/sega32x folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gb' && home && (
        <Library
          screen="gb"
          load={window.steamtv.getGbTab}
          empty="No Game Boy games found. pistonTV looks in your EmuDeck roms/gb folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gbc' && home && (
        <Library
          screen="gbc"
          load={window.steamtv.getGbcTab}
          empty="No Game Boy Color games found. pistonTV looks in your EmuDeck roms/gbc folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'psvita' && home && (
        <Library
          screen="psvita"
          load={window.steamtv.getVitaTab}
          empty="No PS Vita games found. pistonTV lists the games installed in Vita3K: install them there in Desktop Mode (File → Install .pkg or .zip)."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'ps4' && home && (
        <Library
          screen="ps4"
          load={window.steamtv.getPs4Tab}
          empty="No PS4 games found. pistonTV looks in your EmuDeck roms/ps4 folder for game folders (each with eboot.bin and sce_sys inside)."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'atari7800' && home && (
        <Library
          screen="atari7800"
          load={window.steamtv.getAtari7800Tab}
          empty="No Atari 7800 games found. pistonTV looks in your EmuDeck roms/atari7800 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'pico8' && home && (
        <Library
          screen="pico8"
          load={window.steamtv.getPico8Tab}
          empty="No PICO-8 games found. pistonTV looks in your EmuDeck roms/pico8 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'wasm4' && home && (
        <Library
          screen="wasm4"
          load={window.steamtv.getWasm4Tab}
          empty="No WASM-4 games found. pistonTV looks in your EmuDeck roms/wasm4 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'ngage' && home && (
        <Library
          screen="ngage"
          load={window.steamtv.getNgageTab}
          empty="No N-Gage games found. pistonTV looks in your EmuDeck roms/ngage folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'cdimono1' && home && (
        <Library
          screen="cdimono1"
          load={window.steamtv.getCdITab}
          empty="No CD-i games found. pistonTV looks in your EmuDeck roms/cdimono1 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'colecovision' && home && (
        <Library
          screen="colecovision"
          load={window.steamtv.getColecoVisionTab}
          empty="No ColecoVision games found. pistonTV looks in your EmuDeck roms/colecovision folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'intellivision' && home && (
        <Library
          screen="intellivision"
          load={window.steamtv.getIntellivisionTab}
          empty="No Intellivision games found. pistonTV looks in your EmuDeck roms/intellivision folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'odyssey2' && home && (
        <Library
          screen="odyssey2"
          load={window.steamtv.getOdyssey2Tab}
          empty="No Odyssey 2 games found. pistonTV looks in your EmuDeck roms/odyssey2 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gameandwatch' && home && (
        <Library
          screen="gameandwatch"
          load={window.steamtv.getGameAndWatchTab}
          empty="No Game & Watch games found. pistonTV looks in your EmuDeck roms/gameandwatch and roms/lcdgames folders."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'pokemini' && home && (
        <Library
          screen="pokemini"
          load={window.steamtv.getPokeMiniTab}
          empty="No Pokémon Mini games found. pistonTV looks in your EmuDeck roms/pokemini folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'megaduck' && home && (
        <Library
          screen="megaduck"
          load={window.steamtv.getMegaDuckTab}
          empty="No Mega Duck games found. pistonTV looks in your EmuDeck roms/megaduck folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'supervision' && home && (
        <Library
          screen="supervision"
          load={window.steamtv.getSupervisionTab}
          empty="No Watara Supervision games found. pistonTV looks in your EmuDeck roms/supervision folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'atari2600' && home && (
        <Library
          screen="atari2600"
          load={window.steamtv.getAtari2600Tab}
          empty="No Atari 2600 games found. pistonTV looks in your EmuDeck roms/atari2600 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'virtualboy' && home && (
        <Library
          screen="virtualboy"
          load={window.steamtv.getVirtualBoyTab}
          empty="No Virtual Boy games found. pistonTV looks in your EmuDeck roms/virtualboy folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'ngpc' && home && (
        <Library
          screen="ngpc"
          load={window.steamtv.getNgpcTab}
          empty="No Neo Geo Pocket Color games found. pistonTV looks in your EmuDeck roms/ngpc folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'ngp' && home && (
        <Library
          screen="ngp"
          load={window.steamtv.getNgpTab}
          empty="No Neo Geo Pocket games found. pistonTV looks in your EmuDeck roms/ngp folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'wonderswancolor' && home && (
        <Library
          screen="wonderswancolor"
          load={window.steamtv.getWonderSwanTab}
          empty="No WonderSwan Color games found. pistonTV looks in your EmuDeck roms/wonderswancolor and roms/wonderswan folders."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gx4000' && home && (
        <Library
          screen="gx4000"
          load={window.steamtv.getGx4000Tab}
          empty="No Amstrad GX4000 games found. pistonTV looks in your EmuDeck roms/gx4000 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'switch2' && home && (
        <Library
          screen="switch2"
          load={window.steamtv.getSwitch2Tab}
          empty="No Switch 2 games found. pistonTV looks in roms/switch2, beside your EmuDeck roms/switch folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'n3ds' && home && (
        <Library
          screen="n3ds"
          load={window.steamtv.getN3dsTab}
          empty="No Nintendo 3DS games found. pistonTV looks in your EmuDeck roms/n3ds folder for decrypted .3ds, .cci, .cxi and .3dsx files."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'nds' && home && (
        <Library
          screen="nds"
          load={window.steamtv.getNdsTab}
          empty="No Nintendo DS games found. pistonTV looks in your EmuDeck roms/nds folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'jaguar' && home && (
        <Library
          screen="jaguar"
          load={window.steamtv.getJaguarTab}
          empty="No Atari Jaguar games found. pistonTV looks in your EmuDeck roms/atarijaguar folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'sg-1000' && home && (
        <Library
          screen="sg-1000"
          load={loadRegional['sg-1000']}
          empty="No SG-1000 games found. pistonTV looks in your EmuDeck roms/sg-1000 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'msx1' && home && (
        <Library
          screen="msx1"
          load={loadRegional.msx1}
          empty="No MSX games found. pistonTV looks in your EmuDeck roms/msx1 or roms/msx folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'msx2' && home && (
        <Library
          screen="msx2"
          load={loadRegional.msx2}
          empty="No MSX2 games found. pistonTV looks in your EmuDeck roms/msx2 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'msxturbor' && home && (
        <Library
          screen="msxturbor"
          load={loadRegional.msxturbor}
          empty="No MSX turbo R games found. pistonTV looks in your EmuDeck roms/msxturbor folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'x68000' && home && (
        <Library
          screen="x68000"
          load={loadRegional.x68000}
          empty="No X68000 games found. pistonTV looks in your EmuDeck roms/x68000 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'fmtowns' && home && (
        <Library
          screen="fmtowns"
          load={loadRegional.fmtowns}
          empty="No FM Towns games found. pistonTV looks in your EmuDeck roms/fmtowns folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'pc88' && home && (
        <Library
          screen="pc88"
          load={loadRegional.pc88}
          empty="No PC-88 games found. pistonTV looks in your EmuDeck roms/pc88 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'pc98' && home && (
        <Library
          screen="pc98"
          load={loadRegional.pc98}
          empty="No PC-98 games found. pistonTV looks in your EmuDeck roms/pc98 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'apple2' && home && (
        <Library
          screen="apple2"
          load={loadRegional.apple2}
          empty="No Apple II games found. pistonTV looks in your EmuDeck roms/apple2 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'zxspectrum' && home && (
        <Library
          screen="zxspectrum"
          load={loadRegional.zxspectrum}
          empty="No ZX Spectrum games found. pistonTV looks in your EmuDeck roms/zxspectrum folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'apple2gs' && home && (
        <Library
          screen="apple2gs"
          load={loadRegional.apple2gs}
          empty="No Apple IIGS games found. pistonTV looks in your EmuDeck roms/apple2gs folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'macintosh' && home && (
        <Library
          screen="macintosh"
          load={loadRegional.macintosh}
          empty="No Macintosh games found. pistonTV looks in your EmuDeck roms/macintosh folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'atarist' && home && (
        <Library
          screen="atarist"
          load={loadRegional.atarist}
          empty="No Atari ST games found. pistonTV looks in your EmuDeck roms/atarist folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'arduboy' && home && (
        <Library
          screen="arduboy"
          load={loadRegional.arduboy}
          empty="No Arduboy games found. pistonTV looks in your EmuDeck roms/arduboy folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gamecom' && home && (
        <Library
          screen="gamecom"
          load={loadRegional.gamecom}
          empty="No Game.com games found. pistonTV looks in your EmuDeck roms/gamecom folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'vic20' && home && (
        <Library
          screen="vic20"
          load={loadRegional.vic20}
          empty="No VIC-20 games found. pistonTV looks in your EmuDeck roms/vic20 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'atari5200' && home && (
        <Library
          screen="atari5200"
          load={loadRegional.atari5200}
          empty="No Atari 5200 games found. pistonTV looks in your EmuDeck roms/atari5200 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'pv1000' && home && (
        <Library
          screen="pv1000"
          load={loadRegional.pv1000}
          empty="No PV-1000 games found. pistonTV looks in your EmuDeck roms/pv1000 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'supracan' && home && (
        <Library
          screen="supracan"
          load={loadRegional.supracan}
          empty="No Super A'Can games found. pistonTV looks in your EmuDeck roms/supracan folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'channelf' && home && (
        <Library
          screen="channelf"
          load={loadRegional.channelf}
          empty="No Channel F games found. pistonTV looks in your EmuDeck roms/channelf folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'arcadia' && home && (
        <Library
          screen="arcadia"
          load={loadRegional.arcadia}
          empty="No Arcadia 2001 games found. pistonTV looks in your EmuDeck roms/arcadia folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'laseractive' && home && (
        <Library
          screen="laseractive"
          load={loadRegional.laseractive}
          empty="No LaserActive games found. pistonTV looks in your EmuDeck roms/laseractive folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'scv' && home && (
        <Library
          screen="scv"
          load={loadRegional.scv}
          empty="No Super Cassette Vision games found. pistonTV looks in your EmuDeck roms/scv folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'tic80' && home && (
        <Library
          screen="tic80"
          load={loadRegional.tic80}
          empty="No TIC-80 games found. pistonTV looks in your EmuDeck roms/tic80 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'cdtv' && home && (
        <Library
          screen="cdtv"
          load={loadRegional.cdtv}
          empty="No Commodore CDTV games found. pistonTV looks in your EmuDeck roms/cdtv folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'archimedes' && home && (
        <Library
          screen="archimedes"
          load={loadRegional.archimedes}
          empty="No Acorn Archimedes games found. pistonTV looks in your EmuDeck roms/archimedes folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'atarijaguarcd' && home && (
        <Library
          screen="atarijaguarcd"
          load={loadRegional.atarijaguarcd}
          empty="No Jaguar CD games found. pistonTV looks in your EmuDeck roms/atarijaguarcd folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gamate' && home && (
        <Library
          screen="gamate"
          load={loadRegional.gamate}
          empty="No Gamate games found. pistonTV looks in your EmuDeck roms/gamate folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gmaster' && home && (
        <Library
          screen="gmaster"
          load={loadRegional.gmaster}
          empty="No Game Master games found. pistonTV looks in your EmuDeck roms/gmaster folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'laserdisc' && home && (
        <Library
          screen="laserdisc"
          load={loadRegional.laserdisc}
          empty="No LaserDisc Arcade games found. pistonTV looks in your EmuDeck roms/laserdisc folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'vpinball' && home && (
        <Library
          screen="vpinball"
          load={loadRegional.vpinball}
          empty="No Pinball games found. pistonTV looks in your EmuDeck roms/vpinball folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'pet' && home && (
        <Library
          screen="pet"
          load={loadRegional.pet}
          empty="No Commodore PET games found. pistonTV looks in your EmuDeck roms/pet folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'type-x' && home && (
        <Library
          screen="type-x"
          load={loadRegional['type-x']}
          empty="No Taito Type X games found. pistonTV looks in your EmuDeck roms/type-x folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'trs-80' && home && (
        <Library
          screen="trs-80"
          load={loadRegional['trs-80']}
          empty="No TRS-80 games found. pistonTV looks in your EmuDeck roms/trs-80 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'bbcmicro' && home && (
        <Library
          screen="bbcmicro"
          load={loadRegional.bbcmicro}
          empty="No BBC Micro games found. pistonTV looks in your EmuDeck roms/bbcmicro folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'astrocde' && home && (
        <Library
          screen="astrocde"
          load={loadRegional.astrocde}
          empty="No Bally Astrocade games found. pistonTV looks in your EmuDeck roms/astrocde folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'atom' && home && (
        <Library
          screen="atom"
          load={loadRegional.atom}
          empty="No Acorn Atom games found. pistonTV looks in your EmuDeck roms/atom folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'palm' && home && (
        <Library
          screen="palm"
          load={loadRegional.palm}
          empty="No Palm games found. pistonTV looks in your EmuDeck roms/palm folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'amstradcpc' && home && (
        <Library
          screen="amstradcpc"
          load={loadRegional.amstradcpc}
          empty="No Amstrad CPC games found. pistonTV looks in your EmuDeck roms/amstradcpc folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'flash' && home && (
        <Library
          screen="flash"
          load={loadRegional.flash}
          empty="No Flash games found. pistonTV looks in your EmuDeck roms/flash folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'symbian' && home && (
        <Library
          screen="symbian"
          load={loadRegional.symbian}
          empty="No Symbian games found. pistonTV looks in your EmuDeck roms/symbian folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'crvision' && home && (
        <Library
          screen="crvision"
          load={loadRegional.crvision}
          empty="No CreatiVision games found. pistonTV looks in your EmuDeck roms/crvision folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'vsmile' && home && (
        <Library
          screen="vsmile"
          load={loadRegional.vsmile}
          empty="No V.Smile games found. pistonTV looks in your EmuDeck roms/vsmile folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'ti99' && home && (
        <Library
          screen="ti99"
          load={loadRegional.ti99}
          empty="No TI-99/4A games found. pistonTV looks in your EmuDeck roms/ti99 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'vmu' && home && (
        <Library
          screen="vmu"
          load={loadRegional.vmu}
          empty="No Dreamcast VMU games found. pistonTV looks in your EmuDeck roms/vmu folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'atarixe' && home && (
        <Library
          screen="atarixe"
          load={loadRegional.atarixe}
          empty="No Atari XEGS games found. pistonTV looks in your EmuDeck roms/atarixe folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'zx81' && home && (
        <Library
          screen="zx81"
          load={loadRegional.zx81}
          empty="No ZX81 games found. pistonTV looks in your EmuDeck roms/zx81 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'moto' && home && (
        <Library
          screen="moto"
          load={loadRegional.moto}
          empty="No Thomson MO5 games found. pistonTV looks in your EmuDeck roms/moto folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'dragon32' && home && (
        <Library
          screen="dragon32"
          load={loadRegional.dragon32}
          empty="No Dragon 32 games found. pistonTV looks in your EmuDeck roms/dragon32 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'pocketstation' && home && (
        <Library
          screen="pocketstation"
          load={loadRegional.pocketstation}
          empty="No PocketStation games found. pistonTV looks in your EmuDeck roms/pocketstation folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'adam' && home && (
        <Library
          screen="adam"
          load={loadRegional.adam}
          empty="No Coleco Adam games found. pistonTV looks in your EmuDeck roms/adam folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'plus4' && home && (
        <Library
          screen="plus4"
          load={loadRegional.plus4}
          empty="No Commodore Plus/4 games found. pistonTV looks in your EmuDeck roms/plus4 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'oric' && home && (
        <Library
          screen="oric"
          load={loadRegional.oric}
          empty="No Oric games found. pistonTV looks in your EmuDeck roms/oric folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'supergrafx' && home && (
        <Library
          screen="supergrafx"
          load={loadRegional.supergrafx}
          empty="No SuperGrafx games found. pistonTV looks in your EmuDeck roms/supergrafx folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'x1' && home && (
        <Library
          screen="x1"
          load={loadRegional.x1}
          empty="No Sharp X1 games found. pistonTV looks in your EmuDeck roms/x1 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'atari800' && home && (
        <Library
          screen="atari800"
          load={loadRegional.atari800}
          empty="No Atari 800 games found. pistonTV looks in your EmuDeck roms/atari800 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'mastersystem' && home && (
        <Library
          screen="mastersystem"
          load={window.steamtv.getMasterSystemTab}
          empty="No Master System games found. pistonTV looks in your EmuDeck roms/mastersystem folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'tg16' && home && (
        <Library
          screen="tg16"
          load={window.steamtv.getTg16Tab}
          empty="No TurboGrafx-16 games found. pistonTV looks in your EmuDeck roms/tg16 (HuCards) and roms/tg-cd (CDs) folders."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'pcengine' && home && (
        <Library
          screen="pcengine"
          load={loadRegional.pcengine}
          empty="No PC Engine games found. pistonTV looks in your EmuDeck roms/pcengine (HuCards) and roms/pcenginecd (CDs) folders."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'pcfx' && home && (
        <Library
          screen="pcfx"
          load={window.steamtv.getPcfxTab}
          empty="No PC-FX games found. pistonTV looks in your EmuDeck roms/pcfx folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === '3do' && home && (
        <Library
          screen="3do"
          load={window.steamtv.getThreeDoTab}
          empty="No 3DO games found. pistonTV looks in your EmuDeck roms/3do folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'amigacd32' && home && (
        <Library
          screen="amigacd32"
          load={window.steamtv.getAmigaCd32Tab}
          empty="No Amiga CD32 games found. pistonTV looks in your EmuDeck roms/amigacd32 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'vectrex' && home && (
        <Library
          screen="vectrex"
          load={window.steamtv.getVectrexTab}
          empty="No Vectrex games found. pistonTV looks in your EmuDeck roms/vectrex folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'amiga' && home && (
        <Library
          screen="amiga"
          load={window.steamtv.getAmigaTab}
          empty="No Amiga games found. pistonTV looks in your EmuDeck roms/amiga folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'c64' && home && (
        <Library
          screen="c64"
          load={window.steamtv.getC64Tab}
          empty="No Commodore 64 games found. pistonTV looks in your EmuDeck roms/c64 folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'dos' && home && (
        <Library
          screen="dos"
          load={window.steamtv.getDosTab}
          empty="No DOS games found. pistonTV looks in your EmuDeck roms/dos folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'neogeocd' && home && (
        <Library
          screen="neogeocd"
          load={window.steamtv.getNeoGeoCdTab}
          empty="No Neo Geo CD games found. pistonTV looks in your EmuDeck roms/neogeocd folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'segacd' && home && (
        <Library
          screen="segacd"
          load={window.steamtv.getSegaCdTab}
          empty="No Sega CD games found. pistonTV looks in your EmuDeck roms/segacd folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gamegear' && home && (
        <Library
          screen="gamegear"
          load={window.steamtv.getGameGearTab}
          empty="No Game Gear games found. pistonTV looks in your EmuDeck roms/gamegear folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'lynx' && home && (
        <Library
          screen="lynx"
          load={window.steamtv.getLynxTab}
          empty="No Atari Lynx games found. pistonTV looks in your EmuDeck roms/atarilynx folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'gba' && home && (
        <Library
          screen="gba"
          load={window.steamtv.getGbaTab}
          empty="No Game Boy Advance games found. pistonTV looks in your EmuDeck roms/gba folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'neogeo' && home && (
        <Library
          screen="neogeo"
          load={window.steamtv.getNeoGeoTab}
          empty="No Neo Geo games found. pistonTV looks in your EmuDeck roms/neogeo folder."
          onFavorite={window.steamtv.toggleFavorite}
          logos={home.platformLogos}
          onNavigate={setScreen}
        />
      )}
      {screen === 'arcade' && home && (
        <Library
          screen="arcade"
          load={window.steamtv.getArcadeTab}
          empty="No arcade games to show. pistonTV looks in your EmuDeck roms folders (model2, model3, atomiswave, naomi, naomi2, stv, cps and arcade), and shows the systems switched on in the tab's Customize."
          onFavorite={window.steamtv.toggleFavorite}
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
