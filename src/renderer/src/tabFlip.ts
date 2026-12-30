import { useSyncExternalStore } from 'react'
import { TAB_EVENT, TAB_HOLD_EVENT } from './input/focus'

// Whether you're flipping through tabs with L1/R1. Ink's top bar is only the page's name until then (ink.css). Kept
// here, not in the bar: each screen draws a bar of its own, and the new one has to start with its tabs showing.

/** How long after the last press the tabs stay: long enough to see where you are and press again. */
const STAY_MS = 1600

let flipping = false
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(next: boolean): void {
  if (flipping === next) return
  flipping = next
  for (const listener of listeners) listener()
}

function onFlip(): void {
  clearTimeout(timer)
  timer = setTimeout(() => set(false), STAY_MS)
  set(true)
}

window.addEventListener(TAB_EVENT, onFlip)
window.addEventListener(TAB_HOLD_EVENT, onFlip)

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useFlippingTabs = (): boolean => useSyncExternalStore(subscribe, () => flipping)
