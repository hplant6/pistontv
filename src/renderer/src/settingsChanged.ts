import type { AppChange } from '../../shared/types'
import { allTabs, refreshTabs } from './availableTabs'
import { BACKDROP_CHANGED_EVENT } from './background/SeaBackground'
import { SCREENSAVER_EVENT } from './components/Screensaver'
import { OPEN_SCREEN_EVENT } from './components/NavBar'
import { currentScreen } from './currentScreen'
import { MUSIC_CHANGED_EVENT } from './music/musicEvents'
import { reloadMusicLevel } from './music/player'
import { reloadTheme } from './theme'

// A change the assistant made or undid (main/appChanges.ts), shown at once: whatever draws or plays from those
// settings looks at them again, as it does when Settings changes them.

/** Settings, open underneath, reads them all again. */
export const SETTINGS_CHANGED_EVENT = 'steamtv:settings-changed'

const TABS = ['tabLayout', 'tabsHidden', 'customTabs', 'tabsHidByCustom']
const THEME = ['theme', 'themeOptions', 'views']
const BACKDROP = ['backdrop', 'homeBackdrop', 'tabBackdrops', 'backdropTime', 'driftSpeed', 'tunnelColors', 'dotWaveColor', 'dotWaveSpeed', 'hexFieldColor', 'diamondColor', 'spinningConsoles', 'studioMotion']
const SOUND = ['music', 'ambience', 'ambienceLevel']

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
  if (some(change, TABS)) {
    await refreshTabs()
    // Its tab hidden from under it: Home.
    const screen = currentScreen()
    if (!['home', 'settings', 'more'].includes(screen) && !allTabs().includes(screen)) window.dispatchEvent(new CustomEvent(OPEN_SCREEN_EVENT, { detail: 'home' }))
  }
  fire(SETTINGS_CHANGED_EVENT)
}
