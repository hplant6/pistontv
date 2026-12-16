// The sideways rows' scrolling (game cards, films, music, apps): how far a row slides to keep the selected card in view.
// Measured from the cards themselves: each row once had its own copy of their width and gap, and when the gap changed the
// selected card drifted further off the edge the further along it was.

/** A row's width on screen away from a tab's left bar (Home): from its left edge, 36 px in, to 36 px short of the right. */
const SCREEN_ROW = 1848

/** How much of the row shows: its own box beside a tab's left bar, else the screen's. */
export function rowWidth(track: HTMLElement | null): number {
  return (track?.closest('.side-grid') && track.parentElement?.clientWidth) || SCREEN_ROW
}

/** The furthest a row slides. */
export function rowEnd(track: HTMLElement | null): number {
  return Math.max(0, (track?.scrollWidth ?? 0) - rowWidth(track))
}

/** A card from `left`, `width` wide, growing by `growLeft` and `growRight` when selected: the slide that shows it all, nearest to `was`. */
export function slideTo(card: { left: number; width: number; growLeft: number; growRight: number }, was: number, view: number): number {
  return Math.max(0, Math.min(card.left - card.growLeft, Math.max(was, card.left + card.width + card.growRight - view)))
}

/** The slide that brings the `index`th card of `track` into view, grown. `pinned`: the first card grows only to the right. */
export function reveal(track: HTMLElement | null, index: number, was: number, pinned = false): number {
  const card = track?.children[index] as HTMLElement | undefined
  if (!track || !card) return was
  const grow = card.offsetWidth * ((parseFloat(getComputedStyle(card).getPropertyValue('--focus-scale')) || 1) - 1)
  const first = pinned && index === 0
  const left = card.offsetLeft - (track.children[0] as HTMLElement).offsetLeft
  return slideTo({ left, width: card.offsetWidth, growLeft: first ? 0 : grow / 2, growRight: first ? grow : grow / 2 }, was, rowWidth(track))
}
