import { channels, systemColor } from '../../shared/systemColors'

// The Stripes theme's colors (stripes.css): eight for its stripes and tinted covers, each easy to read ink on, and the
// header's, the system's own made as bright as they are.

export const STRIPES = ['#ff4d3d', '#ffc21a', '#19c37d', '#2f7bff', '#ff6fb5', '#8a5cff', '#ff8a1f', '#12c4d6'] as const
export const STRIPE_INK = '#120d16'
/** The stripe you're on, and the page under the covers. */
export const STRIPE_CREAM = '#fff3dc'

const wrap = (n: number): number => ((n % STRIPES.length) + STRIPES.length) % STRIPES.length
/** A game's stripe, by its place in the list: it keeps it as the list rolls. */
export const stripeAt = (place: number): string => STRIPES[wrap(place)]
/** A cover's color, by where it is in the grid: never its neighbor's, beside, above or cornerwise. */
export const tintAt = (col: number, row: number): string => STRIPES[wrap(col * 3 + row * 2)]

/** A color made vivid: as saturated as the stripes, and not so pale. A grey stays one. */
export function vivid(hex: string): string {
  const [r, g, b] = channels(hex).split(' ').map((n) => Number(n) / 255)
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)]
  const spread = most - least
  const light = (most + least) / 2
  const sat = spread ? spread / (1 - Math.abs(2 * light - 1)) : 0
  if (sat < 0.25) return hex
  const hue = (most === r ? (g - b) / spread + 6 : most === g ? (b - r) / spread + 2 : (r - g) / spread + 4) % 6
  const [s, l] = [Math.max(sat, 0.92), Math.min(light, 0.64)]
  const part = (n: number): string => {
    const k = (n + hue * 2) % 12
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
  }
  return `#${part(0)}${part(8)}${part(4)}`
}

const light = (hex: string): number => {
  const [r, g, b] = channels(hex).split(' ').map((n) => {
    const x = Number(n) / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string): number => {
  const [x, y] = [light(a), light(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
/** What to write in on a color: white where it's easy to read (large, bold words), else ink. */
export const wordsOn = (hex: string): string => (contrast(hex, '#ffffff') >= 3.4 ? '#ffffff' : STRIPE_INK)

/** The header's color: the system's, or for a tab that isn't one (Home, Music, your own), a stripe of its own. */
export const headerColor = (tab: string): string => {
  const system = systemColor(tab)
  return system ? vivid(system) : stripeAt([...tab].reduce((sum, c) => sum + c.charCodeAt(0), 0))
}
