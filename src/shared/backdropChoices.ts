import type { BackdropStyle, BackdropTime, Settings } from './types'

// The backdrops on offer and the options each has: Settings → Theme's list (the default, with
// each one's options in its row), Settings → Home's and each tab's Customize (a backdrop of their own).

/**
 * How hard a backdrop works the graphics chip, for the lists' plain-text note (Henry, 2026-12-11).
 * Judged by what each draws, not measured: Light = flat gradients, one simple shader, or a video
 * the chip decodes itself; Moderate = a 3D scene or thousands of instanced shapes; Heavy = ray
 * tracing (Sea, Diamond), a layered aurora shader, or the Studio's 3D set with glass and shadows.
 */
export type BackdropCost = 'light' | 'moderate' | 'heavy'

export const COST_TEXT: Record<BackdropCost, string> = {
  light: 'Light on your system',
  moderate: 'Moderate on your system',
  heavy: 'Heavy on your system: the most power and battery'
}

export const BACKDROPS: { id: BackdropStyle; name: string; detail: string; cost: BackdropCost }[] = [
  { id: 'sea', name: 'Sea', detail: 'Follows the time of day', cost: 'heavy' },
  { id: 'cityrain', name: 'City Rain', detail: 'A wet street at night, the city in a puddle', cost: 'moderate' },
  { id: 'dotwave', name: 'Dot Wave', detail: 'A field of dots rolling in slow swells, in focus across the middle', cost: 'light' },
  { id: 'hexfield', name: 'Hex Field', detail: 'Hexagonal columns rising and falling in waves', cost: 'moderate' },
  { id: 'diamond', name: 'Diamond', detail: 'Looking into a diamond as it slowly turns', cost: 'heavy' },
  { id: 'aurora', name: 'Northern Lights', detail: 'A snowy valley under the aurora, always at night', cost: 'heavy' },
  { id: 'drift', name: 'Gradient Drift', detail: 'Curved bands of light sliding over each other', cost: 'light' },
  { id: 'waves', name: 'Chromatic Waves', detail: 'Colour-split lines rolling on navy', cost: 'light' },
  { id: 'tunnel', name: 'Star Tunnel', detail: 'Drifting down a tube of stars', cost: 'light' },
  { id: 'studio', name: 'Studio', detail: 'An arcade stick in the light of the amber studio', cost: 'heavy' }
]

/** Gradient Drift's speeds: how long its pretend pointer takes to go once round the screen. */
export const DRIFT_SPEEDS: { id: Settings['driftSpeed']; name: string; detail: string }[] = [
  { id: 'slow', name: 'Slow', detail: 'Once round every two minutes' },
  { id: 'gentle', name: 'Gentle', detail: 'Once round every minute' },
  { id: 'lively', name: 'Lively', detail: 'Once round every 30 seconds' }
]

export const TUNNEL_COLORS: { id: Settings['tunnelColors']; name: string; detail: string }[] = [
  { id: 'nebula', name: 'Nebula', detail: 'Deep red, blue and violet' },
  { id: 'starlight', name: 'Starlight', detail: 'White, like real stars' },
  { id: 'ice', name: 'Ice', detail: 'Cyan, blue and white' },
  { id: 'ember', name: 'Ember', detail: 'Red, orange and gold' }
]

export const DOT_WAVE_COLORS: { id: Settings['dotWaveColor']; name: string; detail: string }[] = [
  { id: 'grey', name: 'Grey', detail: 'Quiet light grey' },
  { id: 'orange', name: 'Orange', detail: 'The highlight colour' },
  { id: 'cyan', name: 'Cyan', detail: 'Neon cyan, blue and pink' },
  { id: 'violet', name: 'Violet', detail: 'Neon violet, pink and cyan' }
]

export const HEX_FIELD_COLORS: { id: Settings['hexFieldColor']; name: string; detail: string }[] = [
  { id: 'vaportv', name: 'pistonTV', detail: 'The theme’s own orange, warming to gold' },
  { id: 'ocean', name: 'Ocean', detail: 'Blue and cyan, warming to pink' },
  { id: 'violet', name: 'Violet', detail: 'Purple and lilac, with a touch of blue' },
  { id: 'emerald', name: 'Emerald', detail: 'Deep green to mint' },
  { id: 'graphite', name: 'Graphite', detail: 'Greys, quiet and neutral' }
]

export const DIAMOND_COLORS: { id: Settings['diamondColor']; name: string; detail: string }[] = [
  { id: 'pistontv', name: 'pistonTV', detail: 'Lit in the theme’s own orange' },
  { id: 'white', name: 'White', detail: 'Plain white light: the stone as it is' },
  { id: 'ice', name: 'Ice', detail: 'Cool blue light' },
  { id: 'violet', name: 'Violet', detail: 'Purple light' },
  { id: 'holo', name: 'Holographic', detail: 'Violet, blue, cyan and pink, drifting' }
]

export const STUDIO_COLORS: { id: Settings['studioColor']; name: string; detail: string }[] = [
  { id: 'orange', name: 'Orange', detail: 'Warm amber, as it’s always been' },
  { id: 'black', name: 'Black', detail: 'Dark greys, no color' },
  { id: 'purple', name: 'Purple', detail: 'Violet light' },
  { id: 'red', name: 'Red', detail: 'Deep red light' },
  { id: 'green', name: 'Green', detail: 'Emerald light' },
  { id: 'blue', name: 'Blue', detail: 'Cool blue light' }
]

export const DRIFT_COLORS: { id: Settings['driftColor']; name: string; detail: string }[] = [
  { id: 'dusk', name: 'Dusk', detail: 'Pink and violet, peach at the edges' },
  { id: 'ember', name: 'Ember', detail: 'Red and magenta, gold at the edges' },
  { id: 'tide', name: 'Tide', detail: 'Blue and teal, mint at the edges' },
  { id: 'aurora', name: 'Aurora', detail: 'Green and purple, lime and cyan at the edges' },
  { id: 'piston', name: 'Piston', detail: 'Amber and teal, pistonTV’s own' }
]

export const DOT_WAVE_SPEEDS: { id: Settings['dotWaveSpeed']; name: string; detail: string }[] = [
  { id: 'still', name: 'Still', detail: 'Frozen swells, no motion' },
  { id: 'slow', name: 'Slow', detail: 'Barely drifting' },
  { id: 'gentle', name: 'Gentle', detail: 'Slow rolling swells' },
  { id: 'lively', name: 'Lively', detail: 'Rolling twice as fast' }
]

/** Backdrops that follow the time of day, so the time can be held. */
export const TIMED_BACKDROPS: BackdropStyle[] = ['sea']

export const BACKDROP_TIMES: { id: BackdropTime; name: string; detail?: string }[] = [
  { id: 'auto', name: 'Auto', detail: 'Follows the clock' },
  { id: 'dawn', name: 'Dawn' },
  { id: 'day', name: 'Day' },
  { id: 'sunset', name: 'Sunset' },
  { id: 'night', name: 'Night' }
]

/** Your own pictures and videos, as one choice (they loop one, or shuffle, as Settings → Theme says). */
export const CUSTOM_BACKDROP = { id: 'custom' as BackdropStyle, name: 'Your videos', cost: 'light' as BackdropCost }

export function backdropName(style: BackdropStyle): string {
  return style === 'custom' ? CUSTOM_BACKDROP.name : (BACKDROPS.find((b) => b.id === style)?.name ?? style)
}

/** A backdrop's note on how hard it works the system ('' for one not listed). */
export function backdropCost(style: BackdropStyle): string {
  const cost = style === 'custom' ? CUSTOM_BACKDROP.cost : BACKDROPS.find((b) => b.id === style)?.cost
  return cost ? COST_TEXT[cost] : ''
}

/** How many screens with a backdrop of their own are named before the rest are only counted. */
const NAMED = 4

/**
 * Settings → Theme, under Backdrop: which screens won't change with it, having another of their own (Henry 2026-12-31: Home
 * kept its own when they picked Studio, and it looked like a bug). Null with none.
 */
export function ownBackdropsNote(main: BackdropStyle, home: BackdropStyle | null, tabs: { name: string; style: BackdropStyle }[]): string | null {
  const others = [...(home ? [{ name: 'Home', style: home }] : []), ...tabs].filter((s) => s.style !== main)
  if (!others.length) return null
  const named = others.slice(0, NAMED).map((s) => `${s.name} (${backdropName(s.style)})`)
  const more = others.length - named.length
  const list = more ? [...named, `${more} more`] : named
  const screens = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]
  const where = !home || home === main ? 'in a tab’s Customize' : others.length > 1 ? 'in Settings → Home, and in a tab’s Customize' : 'in Settings → Home'
  return `Won’t change with this: ${screens}, with ${others.length > 1 ? 'backdrops' : 'a backdrop'} of ${others.length > 1 ? 'their' : 'its'} own. Change ${others.length > 1 ? 'them' : 'it'} ${where}.`
}
