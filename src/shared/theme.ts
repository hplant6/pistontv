import type { BackdropStyle } from './types'

// Themes and their options (Settings → Theme). pistonTV is fixed: the retro look, unchanged. Slate
// is the neutral theme, and its options are the look: each a style choice (colours, surfaces, type,
// how the cursor shows a card), never a change to menus or layout. Like Settings → Performance, a
// starting point (Glass, Tonal, Flat) sets every option at once, and changing any one makes it Custom.
// The starting point isn't stored: it's whichever one the options match.
//
// Each theme keeps its own options (config.themeOptions[theme]), so switching themes and back
// brings back what you'd set.

export type ThemeId = 'pistontv' | 'slate' | 'ink' | 'signal' | 'irondude' | 'toybox' | 'stripes'

export type ThemeBase = 'black' | 'graphite'
export type ThemeAccent = 'white' | 'blue' | 'mint' | 'amber' | 'rose'
/** Glass: frosted, see-through panels with a bright edge. Tonal: solid, slightly tinted greys. Flat: solid greys, no edges. */
export type ThemeSurface = 'glass' | 'tonal' | 'flat'
export type ThemeBlur = 'light' | 'medium' | 'strong'
export type ThemeCorners = 'sharp' | 'soft' | 'round'
export type ThemeFont = 'inter' | 'readex' | 'googlesans' | 'spartan'
/** How the cursor shows the card it's on. Lift: it grows and casts a deep shadow. Ring: a white outline round it. */
export type ThemeFocus = 'lift' | 'ring'
export type ThemeGrow = 'small' | 'medium' | 'large'
/** The top bar: pistonTV's curved shade (Lamp), the tabs in one frosted pill (Capsule, as on an Apple TV), or each tab a chip (Chips, as on a Google TV). */
export type ThemeNav = 'lamp' | 'capsule' | 'chips'
/** Card size: Roomy (bigger, fewer across), Standard (as designed), Compact (smaller, more across). */
export type ThemeDensity = 'roomy' | 'standard' | 'compact'
/** The top of Home: Recents as a row (Rows), or the selected game's art in a band above it (Shelf, as on an Apple TV). Hero (a Spotlight banner) was removed with the Spotlight (Henry, 2026-12-11): a saved one reads as the default. */
// Shelf needs high-resolution wide pictures, which most console games only have once something has
// scraped them: it's offered only where ES-DE has scraped data (its fanart, logos and descriptions;
// renderer theme.ts useEsde), and a saved 'shelf' is read as the starting point's anywhere else.
export type ThemeHome = 'rows' | 'shelf'
/** A card's title under it: always, or only on the card the cursor is on. */
export type ThemeTitles = 'always' | 'focused'

export interface ThemeOptions {
  // Colour
  base: ThemeBase
  accent: ThemeAccent
  // Surfaces
  surface: ThemeSurface
  blur: ThemeBlur
  corners: ThemeCorners
  // Text
  font: ThemeFont
  capitals: boolean
  // Selection
  focus: ThemeFocus
  grow: ThemeGrow
  tilt: boolean
  // Titles
  titles: ThemeTitles
  ghostTitles: boolean
  // Top bar
  nav: ThemeNav
  // Layout
  density: ThemeDensity
  home: ThemeHome
}

export const THEME_OPTION_KEYS: (keyof ThemeOptions)[] = ['base', 'accent', 'surface', 'blur', 'corners', 'font', 'capitals', 'focus', 'grow', 'tilt', 'titles', 'ghostTitles', 'nav', 'density', 'home']

export type ThemeStyle = 'glass' | 'tonal' | 'flat'
export const THEME_STYLES: ThemeStyle[] = ['glass', 'tonal', 'flat']

/** Slate's starting points: Glass (as on an Apple TV), Tonal (as on a Google TV), Flat (black and white). */
export const SLATE_STYLES: Record<ThemeStyle, ThemeOptions> = {
  glass: {
    base: 'black',
    accent: 'white',
    surface: 'glass',
    blur: 'medium',
    corners: 'round',
    font: 'inter',
    capitals: false,
    focus: 'lift',
    grow: 'large',
    tilt: true,
    titles: 'focused',
    ghostTitles: false,
    nav: 'capsule',
    density: 'roomy',
    home: 'rows'
  },
  tonal: {
    base: 'graphite',
    accent: 'blue',
    surface: 'tonal',
    blur: 'medium',
    corners: 'soft',
    font: 'readex',
    capitals: false,
    focus: 'ring',
    grow: 'small',
    tilt: false,
    titles: 'always',
    ghostTitles: false,
    nav: 'chips',
    density: 'standard',
    home: 'rows'
  },
  flat: {
    base: 'black',
    accent: 'white',
    surface: 'flat',
    blur: 'medium',
    corners: 'round',
    font: 'spartan',
    capitals: false,
    focus: 'lift',
    grow: 'medium',
    tilt: true,
    titles: 'always',
    ghostTitles: false,
    nav: 'lamp',
    density: 'standard',
    home: 'rows'
  }
}

/** Slate as it first appears. */
export const SLATE_DEFAULT: ThemeOptions = SLATE_STYLES.glass

/** The starting point these options make up, or 'custom'. */
export function styleFor(options: ThemeOptions): ThemeStyle | 'custom' {
  return THEME_STYLES.find((style) => THEME_OPTION_KEYS.every((key) => SLATE_STYLES[style][key] === options[key])) ?? 'custom'
}

/** Every value each option can take. */
export const THEME_CHOICES: { [K in keyof ThemeOptions]: readonly ThemeOptions[K][] } = {
  base: ['black', 'graphite'],
  accent: ['white', 'blue', 'mint', 'amber', 'rose'],
  surface: ['glass', 'tonal', 'flat'],
  blur: ['light', 'medium', 'strong'],
  corners: ['sharp', 'soft', 'round'],
  font: ['inter', 'readex', 'googlesans', 'spartan'],
  capitals: [false, true],
  focus: ['lift', 'ring'],
  grow: ['small', 'medium', 'large'],
  tilt: [true, false],
  titles: ['always', 'focused'],
  ghostTitles: [false, true],
  nav: ['lamp', 'capsule', 'chips'],
  density: ['roomy', 'standard', 'compact'],
  home: ['rows', 'shelf']
}

/** Ink's options: black, large type, and the selected game's name in its system's color. */
export interface InkOptions {
  /** The selected name, and the highlights: its system's color, or white. */
  color: 'system' | 'white'
  /** The console, TV and box coming in beside a game you've stopped on. */
  scene: boolean
  capitals: boolean
  /** How fast the list's names roll, and how soon the console and box come in. */
  pace: 'quick' | 'calm'
  /** Covers you're not on in black and white. */
  greyCovers: boolean
  /** The tab bar out of sight, the page's name in its place, until you go to it or flip through tabs (Henry 2026-12-31: a choice). */
  hideTabs: boolean
}
export const INK_DEFAULT: InkOptions = { color: 'system', scene: true, capitals: true, pace: 'calm', greyCovers: true, hideTabs: true }
const INK_CHOICES: { [K in keyof InkOptions]: readonly InkOptions[K][] } = {
  color: ['system', 'white'],
  scene: [true, false],
  capitals: [true, false],
  pace: ['quick', 'calm'],
  greyCovers: [true, false],
  hideTabs: [true, false]
}
/** How Ink lays tabs out unless you choose (Henry 2026-12-30). */
export const INK_LAYOUT = 'grid'
export function inkOptions(saved: Partial<InkOptions> | undefined): InkOptions {
  const out = { ...INK_DEFAULT }
  for (const key of Object.keys(INK_CHOICES) as (keyof InkOptions)[]) if ((INK_CHOICES[key] as readonly unknown[]).includes(saved?.[key])) (out as Record<string, unknown>)[key] = saved![key]
  return out
}

/** Signal's options: a red terminal, with games' art in red dots (Henry 2026-12-30). Built on Ink (renderer signal.css). */
export interface SignalOptions {
  /** The art of the game you're on: in red like the rest, or in its own colors. */
  art: 'red' | 'color'
  /** How fast the list's names roll, and how soon the art comes in. */
  pace: 'quick' | 'calm'
}
export const SIGNAL_DEFAULT: SignalOptions = { art: 'red', pace: 'quick' }
export const SIGNAL_LAYOUT = 'list'
export function signalOptions(saved: Partial<SignalOptions> | undefined): SignalOptions {
  return { art: saved?.art === 'color' ? 'color' : 'red', pace: saved?.pace === 'calm' ? 'calm' : 'quick' }
}

/** Iron Dude's options: a helmet's display, with consoles as holograms (Henry 2026-12-30). Built on Ink too (renderer iron.css). */
export interface IronOptions {
  /** What a console projects of the game you're on: its gameplay video, where it has one, or a picture. */
  picture: 'video' | 'still'
  /** How fast the list's names roll, and how soon the picture comes in. */
  pace: 'quick' | 'calm'
}
export const IRON_DEFAULT: IronOptions = { picture: 'video', pace: 'quick' }
export const IRON_LAYOUT = 'list'
export function ironOptions(saved: Partial<IronOptions> | undefined): IronOptions {
  return { picture: saved?.picture === 'still' ? 'still' : 'video', pace: saved?.pace === 'calm' ? 'calm' : 'quick' }
}

/** Toybox's options: a cartoon, each tab its own flat color, with consoles drawn in ink (Henry 2026-12-30). Built on Ink too (renderer toy.css). */
export const TOY_COLORS = ['teal', 'red', 'blue', 'plum'] as const
export type ToyColor = (typeof TOY_COLORS)[number]
/** The top bar's lower edge (components/ToyBar.tsx). */
export const TOY_BARS = ['awning', 'flags', 'waves', 'curved'] as const
export type ToyBarShape = (typeof TOY_BARS)[number]
export interface ToyOptions {
  bar: ToyBarShape
  /** Each tab its own color, or one for them all. */
  color: 'tabs' | ToyColor
  /** What's shown of the game you're on: its gameplay video, where it has one, or a picture. */
  picture: 'video' | 'still'
  pace: 'quick' | 'calm'
}
export const TOY_DEFAULT: ToyOptions = { bar: 'awning', color: 'tabs', picture: 'video', pace: 'quick' }
export const TOY_LAYOUT = 'list'
export function toyOptions(saved: Partial<ToyOptions> | undefined): ToyOptions {
  return { bar: TOY_BARS.find((b) => b === saved?.bar) ?? 'awning', color: TOY_COLORS.find((c) => c === saved?.color) ?? 'tabs', picture: saved?.picture === 'still' ? 'still' : 'video', pace: saved?.pace === 'calm' ? 'calm' : 'quick' }
}

/** Stripes' options: Ink in bright flat colors, one for each game (Henry 2026-12-31). Built on Ink too (renderer stripes.css). */
export interface StripesOptions {
  /** Covers you're not on: each in one of the theme's colors, or their own. */
  covers: 'tinted' | 'own'
  /** As Ink's. */
  hideTabs: boolean
  /** How fast the list's stripes roll, and how soon the console and box come in. */
  pace: 'quick' | 'calm'
}
export const STRIPES_DEFAULT: StripesOptions = { covers: 'tinted', pace: 'calm', hideTabs: true }
export const STRIPES_LAYOUT = 'grid'
export function stripesOptions(saved: Partial<StripesOptions> | undefined): StripesOptions {
  return { covers: saved?.covers === 'own' ? 'own' : 'tinted', pace: saved?.pace === 'quick' ? 'quick' : 'calm', hideTabs: saved?.hideTabs !== false }
}

/** Slate's options from what's saved: anything missing or no longer offered takes the default. */
export function slateOptions(saved: Partial<ThemeOptions> | undefined): ThemeOptions {
  const out = { ...SLATE_DEFAULT }
  if (!saved) return out
  for (const key of THEME_OPTION_KEYS) {
    const value = saved[key]
    if ((THEME_CHOICES[key] as readonly unknown[]).includes(value)) (out as Record<string, unknown>)[key] = value
  }
  return out
}

/**
 * Each theme's own backdrop, the one it starts with: pistonTV's Studio, Slate's Gradient Drift
 * (Henry 2026-12-09). Choosing a theme brings its backdrop along, but only when the backdrop in use
 * is still the old theme's own: one you picked yourself stays. (Ink and the themes built on it draw none.)
 */
export const THEME_BACKDROPS: Record<ThemeId, BackdropStyle> = { pistontv: 'studio', slate: 'drift', ink: 'studio', signal: 'studio', irondude: 'studio', toybox: 'studio', stripes: 'studio' }
