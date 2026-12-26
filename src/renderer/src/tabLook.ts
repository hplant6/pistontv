import { boardList, isBoardTab } from '../../shared/arcade'
import { customTab } from '../../shared/tabs'
import { PRODUCTS } from './background/products'
import { LOGOS } from './components/SideBar'

// What a tab wears: its logo and the model that turns beside it. A console has its own; Arcade's
// boards their logos and the arcade cabinet; a tab you made its chosen system's, or its name.

/** A tab's logo (its picture's address), or undefined to show its name. */
export function tabLogo(id: string): string | undefined {
  const custom = customTab(id)
  if (custom) return custom.logo && tabLogo(custom.logo)
  return isBoardTab(id) ? LOGOS[`arcade-${boardList(id)}`] : LOGOS[id]
}

/** The tab whose model it shows: a combined tab's is its logo's system's, else its first system's that has one. */
export function tabModel(id: string): string {
  const custom = customTab(id)
  if (custom) return [...(custom.logo ? [custom.logo] : []), ...custom.systems].map(tabModel).find((tab) => PRODUCTS[tab]) ?? id
  return isBoardTab(id) ? 'arcade' : id
}

/** Arcade's logo while one of its systems is chosen in its bar (`row:cps2`): that system's. A tab you made keeps its own. */
export function rowLogo(tab: string, listId: string | undefined): string | undefined {
  if (tab !== 'arcade' || !listId?.startsWith('row:')) return undefined
  const system = listId.slice('row:'.length)
  return LOGOS[`arcade-${system}`] ?? tabLogo(system)
}
