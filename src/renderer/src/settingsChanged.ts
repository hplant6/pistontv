import type { AppChange } from '../../shared/types'
import { allTabs, refreshTabs, tabOrder } from './availableTabs'
import { BACKDROP_CHANGED_EVENT } from './background/SeaBackground'
import { SCREENSAVER_EVENT } from './components/Screensaver'
import { OPEN_SCREEN_EVENT } from './components/NavBar'
import { currentScreen } from './currentScreen'
import { MUSIC_CHANGED_EVENT } from './music/musicEvents'
import { reloadMusicLevel } from './music/player'
import { reloadTheme } from './theme'
import { CONTROLS_CHANGED_EVENT } from './input/gamepad'
import { reloadFavorites } from './music/favorites'
import { reloadPlaylists } from './music/playlists'
import { HOME_CHANGED_EVENT } from './screens/Settings'
import { toast } from './components/Toast'

// A change the assistant made or undid (main/appChanges.ts), shown at once: whatever draws or plays from those
// settings looks at them again, as it does when Settings changes them.

/** Settings, open underneath, reads them all again. */
export const SETTINGS_CHANGED_EVENT = 'steamtv:settings-changed'

const TABS = ['tabLayout', 'tabsHidden', 'customTabs', 'tabsHidByCustom', 'arcadeSplit', 'tabBar']
const THEME = ['theme', 'themeOptions', 'views']
const BACKDROP = ['backdrop', 'homeBackdrop', 'tabBackdrops', 'backdropTime', 'driftSpeed', 'driftColor', 'backdropFile', 'tunnelColors', 'dotWaveColor', 'dotWaveSpeed', 'hexFieldColor', 'diamondColor', 'studioColor', 'spinningConsoles', 'studioMotion']
const SOUND = ['music', 'ambience', 'ambienceLevel']

/** Whether any of these stores' things changed (main/listChanges.ts). */
const inStore = (change: AppChange, names: string[]): boolean => !!change.keys?.some((k) => names.some((n) => k.startsWith(`${n}:`)))
const some = (change: AppChange, keys: string[]): boolean => !!change.keys?.some((k) => keys.includes(k))
/** Whether there's something to see on the screen behind the conversation. */
export const showsBehind = (change: AppChange): boolean => some(change, [...TABS, ...THEME, ...BACKDROP])

export async function takeChange(change: AppChange): Promise<void> {
  const fire = (event: string): void => void window.dispatchEvent(new Event(event))
  if (some(change, THEME)) await reloadTheme()
  if (some(change, BACKDROP)) fire(BACKDROP_CHANGED_EVENT)
  if (some(change, SOUND)) fire(MUSIC_CHANGED_EVENT)
  if (some(change, ['musicLevel'])) await reloadMusicLevel()
  if (some(change, ['screensaverDelay'])) fire(SCREENSAVER_EVENT)
  if (some(change, ['controls', 'combos'])) fire(CONTROLS_CHANGED_EVENT)
  if (some(change, ['gameEmulators', 'arcadeGameCores']) || inStore(change, ['playlist', 'favorite'])) fire(HOME_CHANGED_EVENT)
  if (inStore(change, ['songs'])) await reloadPlaylists()
  if (inStore(change, ['liked'])) await reloadFavorites()
  if (change.timedOut) toast('No one kept the new buttons, so they’re back as they were')
  if (some(change, TABS)) {
    await refreshTabs()
    // Its tab hidden from under it: Home.
    const screen = currentScreen()
    if (!['home', 'settings'].includes(screen) && !tabOrder().includes(screen) && !allTabs().includes(screen)) window.dispatchEvent(new CustomEvent(OPEN_SCREEN_EVENT, { detail: 'home' }))
  }
  fire(SETTINGS_CHANGED_EVENT)
}
