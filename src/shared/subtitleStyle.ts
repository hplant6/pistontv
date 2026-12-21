// How subtitles look in the mpv player (Henry, 2026-12-11): a font, and what's behind the words. Picked in
// the player's Subtitle style menu (the T button) and remembered for every film. Pure: the mpv
// properties come back for externalPlayer.ts to set.

/** A black bar behind the words, or without it a shadow (Henry 2026-12-15: one switch; an outline was a third choice before). */
export type SubtitleBackground = 'bar' | 'shadow'

export interface SubtitleStyle {
  /** An id from SUBTITLE_FONTS. */
  font: string
  /** An id from SUBTITLE_SIZES (Henry 2026-12-21). */
  size: string
  background: SubtitleBackground
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = { font: 'theme', size: 'medium', background: 'bar' }

/** The sizes, as a scale of the usual (Medium: the page's 46 px, mpv's 48). */
export const SUBTITLE_SIZES: { id: string; name: string; scale: number }[] = [
  { id: 'small', name: 'Small', scale: 0.8 },
  { id: 'medium', name: 'Medium', scale: 1 },
  { id: 'large', name: 'Large', scale: 1.25 },
  { id: 'xl', name: 'Extra large', scale: 1.5 }
]

/** A size id's scale (an unknown one is Medium's). */
export function subtitleScale(size: string): number {
  return SUBTITLE_SIZES.find((s) => s.id === size)?.scale ?? 1
}

/**
 * The fonts: pistonTV's own, then Google fonts known for reading well at a distance, sans then serif.
 * `family` is the name libass finds the file by (its weight is in the family name, as the files are
 * single weights; build/subtitle-fonts, TTFs: libass's FreeType may not read WOFF2). The theme's is the OSD's body font, filled in by the player.
 */
export const SUBTITLE_FONTS: { id: string; name: string; family?: string; file?: string }[] = [
  { id: 'theme', name: 'pistonTV' },
  { id: 'atkinson', name: 'Atkinson', family: 'Atkinson Hyperlegible Next SemiBold', file: 'atkinson-hyperlegible-next-600.ttf' },
  { id: 'inter', name: 'Inter', family: 'Inter SemiBold', file: 'inter-600.ttf' },
  { id: 'lexend', name: 'Lexend', family: 'Lexend Medium', file: 'lexend-500.ttf' },
  { id: 'merriweather', name: 'Merriweather', family: 'Merriweather Light 18pt SemiBold', file: 'merriweather-600.ttf' },
  { id: 'source-serif', name: 'Source Serif', family: 'Source Serif 4 SemiBold', file: 'source-serif-4-600.ttf' },
  { id: 'literata', name: 'Literata', family: 'Literata SemiBold', file: 'literata-600.ttf' }
]

/** A saved style, made safe: an unknown font or background (a removed one, a hand edit) falls back to the default. */
export function subtitleStyleOf(saved: { font?: string; size?: string; background?: string } | undefined): SubtitleStyle {
  return {
    font: SUBTITLE_FONTS.some((f) => f.id === saved?.font) ? saved!.font! : DEFAULT_SUBTITLE_STYLE.font,
    size: SUBTITLE_SIZES.some((s) => s.id === saved?.size) ? saved!.size! : DEFAULT_SUBTITLE_STYLE.size,
    // Saved as 'outline' before: the bar was off then too.
    background: ['shadow', 'outline'].includes(saved?.background ?? '') ? 'shadow' : 'bar'
  }
}

/** The family libass should use for a font id (the theme's is passed in). */
export function subtitleFamily(font: string, themeFamily: string): string {
  return SUBTITLE_FONTS.find((f) => f.id === font)?.family ?? themeFamily
}

/**
 * mpv's subtitle properties for a style. Sizes are in mpv's 720p units: Medium is 48, the page's 46 px (mpv sizes by
 * the font's whole line height; Bricolage's is 1.56 em). The bar's padding is its
 * outline size: libass pads the box by it on every side (it was mpv's 1.65, too tight at the ends of a
 * line, Henry). mpv's shadow colour is its back colour (one option), so a shadow and the bar are one
 * choice or the other.
 */
export function subtitleProperties(style: SubtitleStyle, themeFamily: string): [string, string][] {
  const font: [string, string] = ['sub-font', subtitleFamily(style.font, themeFamily)]
  const size: [string, string] = ['sub-font-size', String(Math.round(48 * subtitleScale(style.size)))]
  switch (style.background) {
    case 'bar':
      // The outline's colour is clear: in box mode libass outlines the letters too, which thickened them.
      return [font, size, ['sub-border-style', 'background-box'], ['sub-back-color', '#9E000000'], ['sub-outline-size', '10'], ['sub-outline-color', '#00000000'], ['sub-shadow-offset', '0']]
    case 'shadow':
      return [font, size, ['sub-border-style', 'outline-and-shadow'], ['sub-outline-size', '0.6'], ['sub-outline-color', '#80000000'], ['sub-back-color', '#D0000000'], ['sub-shadow-offset', '3']]
  }
}
