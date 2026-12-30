import { TAB_LIST } from '../../shared/tabs'
import { TOY_COLORS, type ToyColor, type ToyOptions } from '../../shared/theme'

// The Toybox theme's page colors (toy.css has what each is made of): one a tab, so its neighbors on the bar differ.

const FIRST = TAB_LIST.findIndex((t) => t.id === 'snes') % TOY_COLORS.length
export function toyColor(tab: string, options: ToyOptions): ToyColor {
  if (options.color !== 'tabs') return options.color
  // pistonTV's logo is there, with a red stripe.
  if (tab === 'settings') return 'teal'
  const place = TAB_LIST.findIndex((t) => t.id === tab)
  // Your own tabs and the like: by name.
  const n = place >= 0 ? place - FIRST + TOY_COLORS.length : [...tab].reduce((sum, c) => sum + c.charCodeAt(0), 0)
  return TOY_COLORS[n % TOY_COLORS.length]
}

/** The color of a window opened from a page: two on, or the same where you've chosen one for everything. */
export const toyWindowColor = (tab: string, options: ToyOptions): ToyColor => (options.color === 'tabs' ? TOY_COLORS[(TOY_COLORS.indexOf(toyColor(tab, options)) + 2) % TOY_COLORS.length] : options.color)
