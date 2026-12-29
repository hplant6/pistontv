import type { MuseumShows, ScreensaverClockSpot, ScreensaverStyle } from './types'

// The screensavers on offer: Settings → Screensaver's lists, and what the assistant can choose from.

export const SCREENSAVER_STYLES: { id: ScreensaverStyle; name: string; detail: string }[] = [
  { id: 'slideshow', name: 'Slideshow', detail: 'Game art and photos' },
  { id: 'backdrop', name: 'Living backdrop', detail: 'The backdrop with a big clock' },
  { id: 'consoles', name: 'Consoles', detail: 'Each of your consoles in turn, 5 seconds apiece' },
  { id: 'studio', name: 'Console Studio', detail: 'Your consoles one at a time in the amber studio, the camera coming down onto each' },
  { id: 'museum', name: 'Console Museum', detail: 'Over 100 consoles, handhelds and computers on bright colors, with the story of each' },
  { id: 'clock', name: 'Clock & weather', detail: 'On black' }
]

/** Console Museum's machines (all until chosen). */
export const MUSEUM_SHOWS: { id: MuseumShows; name: string; detail: string }[] = [
  { id: 'all', name: 'All consoles', detail: 'Every one in pistonTV’s collection' },
  { id: 'yours', name: 'Only yours', detail: 'The systems you have games for' }
]

export const CLOCK_SPOTS: { id: ScreensaverClockSpot; name: string; detail: string }[] = [
  { id: 'moving', name: 'Moving', detail: 'A new spot every minute · safest for OLED TVs' },
  { id: 'topLeft', name: 'Top left', detail: 'Stays put' },
  { id: 'bottomLeft', name: 'Bottom left', detail: 'Stays put' },
  { id: 'center', name: 'Center', detail: 'Stays put' }
]

export const SCREENSAVER_DELAYS: { minutes: number; name: string }[] = [
  { minutes: 0, name: 'Off' },
  { minutes: 5, name: 'After 5 minutes' },
  { minutes: 10, name: 'After 10 minutes' },
  { minutes: 15, name: 'After 15 minutes' },
  { minutes: 30, name: 'After 30 minutes' }
]
