import { isBoardTab } from '../../../../shared/arcade'
import { PRODUCTS } from '../products'
import type { Exhibit } from './exhibits'

// Which of the Console Museum's machines are yours, by the tabs with games in them.

/** Machines a tab's games also played on, besides the one on the tab (PRODUCTS). */
const ALSO: Partial<Record<string, string[]>> = {
  channelf: ['channelf2'],
  tg16: ['turboduo'],
  pcengine: ['turboduo'],
  wonderswancolor: ['wonderswan'],
  neogeo: ['neogeomvs'],
  arcade: ['astrocity'],
  naomi: ['naomicab'],
  naomi2: ['naomicab'],
  atomiswave: ['atomiscab']
}

/** The exhibits for these tabs; all of them if there are none (`tabs` null: all were asked for). */
export function exhibitsFor(all: Exhibit[], tabs: string[] | null): Exhibit[] {
  if (!tabs) return all
  // A board's games are Arcade's too, whichever of the tabs is in use.
  const systems = tabs.some(isBoardTab) ? ['arcade', ...tabs] : tabs
  const models = new Set(systems.flatMap((tab) => [PRODUCTS[tab]?.model.replace(/^private\/|\.vtm$/g, ''), ...(ALSO[tab] ?? [])]))
  const yours = all.filter((exhibit) => models.has(exhibit.model))
  return yours.length ? yours : all
}
