// Modals leave as they arrive: when one is taken off the page, however it closed, a still copy
// of it sinks and fades over what's behind (app.css, .dialog-backdrop.leaving), then goes.
// One place for every modal, rather than each holding itself on screen while it leaves.

/** The leaving animation's length (app.css); the copy goes when it ends, or at most a few times this later. */
const LEAVE_MS = 220

function modalsIn(node: HTMLElement): HTMLElement[] {
  if (node.matches('.dialog-backdrop')) return [node]
  return [...node.querySelectorAll<HTMLElement>('.dialog-backdrop')]
}

/**
 * Canvases that can draw their last picture again on demand (LivingPanels, which draws a modal's
 * panel): a copy of a WebGL canvas is blank, and its drawing buffer is cleared once shown, so the
 * leaving copy asks for one more draw and takes it straight away.
 */
const redraws = new WeakMap<HTMLCanvasElement, () => void>()

/** For a canvas drawn in a modal: how to draw its last picture again, so a leaving copy can show it. */
export function canRedraw(canvas: HTMLCanvasElement, redraw: (() => void) | null): void {
  if (redraw) redraws.set(canvas, redraw)
  else redraws.delete(canvas)
}

/** The copy's canvases show what the modal's did, and leave with its panel, as one. */
function keepPictures(modal: HTMLElement, copy: HTMLElement): void {
  const from = [...modal.querySelectorAll<HTMLCanvasElement>('canvas')]
  const to = [...copy.querySelectorAll<HTMLCanvasElement>('canvas')]
  const panel = copy.querySelector<HTMLElement>('.dialog-panel')
  from.forEach((canvas, i) => {
    const redraw = redraws.get(canvas)
    const into = to[i]
    if (!redraw || !into) return
    try {
      redraw()
      into.getContext('2d')?.drawImage(canvas, 0, 0)
    } catch {
      return
    }
    // Sinking about the panel's middle, as the panel does (app.css, .dialog-backdrop.leaving):
    // measured on the copy, on the page by now (the modal itself is gone from it).
    const box = into.getBoundingClientRect()
    const p = panel?.getBoundingClientRect()
    if (!p || !box.width) return
    const scale = box.width / into.offsetWidth || 1
    into.style.transformOrigin = `${(p.left + p.width / 2 - box.left) / scale}px ${(p.top + p.height / 2 - box.top) / scale}px`
    into.classList.add('leaving-picture')
  })
}

function leave(modal: HTMLElement): void {
  const copy = modal.cloneNode(true) as HTMLElement
  // Only a picture of it: nothing in it can take the cursor or be pressed.
  for (const el of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) {
    el.removeAttribute('id')
    el.removeAttribute('data-focus-trap')
    el.removeAttribute('data-focusable')
    el.removeAttribute('tabindex')
  }
  copy.inert = true
  copy.setAttribute('aria-hidden', 'true')
  copy.classList.remove('arriving')
  copy.classList.add('leaving')
  document.body.appendChild(copy)
  keepPictures(modal, copy)
  // Gone once it has sunk away: its animations' own end, not a timer, which on a busy page (the
  // box, as the screen behind settles) ran out before the copy was even shown, and it blinked out.
  const gone = (): void => copy.remove()
  // (The copy's own: its panel's starts and ends with it; something inside may loop for ever.)
  Promise.all(copy.getAnimations().map((a) => a.finished)).then(gone, gone)
  setTimeout(gone, LEAVE_MS * 5)
}

export function startModalExits(): void {
  new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.removedNodes) if (node instanceof HTMLElement && !node.classList.contains('leaving')) modalsIn(node).forEach(leave)
  }).observe(document.body, { childList: true, subtree: true })
}
