import { useEffect } from 'react'
import { channels } from '../../shared/systemColors'
import { wordsOn } from './stripes'

/**
 * The Ink theme's color, on <html> (ink.css): the system of the tab you're on (App), and over it the system of the game
 * you're on (ListView). The rest of the page's highlights follow it, pop-up windows included. Undefined: white.
 */
export function useInkColor(of: 'tab' | 'item', color: string | undefined): void {
  useEffect(() => {
    const { style } = document.documentElement
    if (!color) return
    style.setProperty(`--ink-${of}`, color)
    style.setProperty(`--ink-${of}-rgb`, channels(color))
    // What to write in on it (stripes.css).
    style.setProperty(`--ink-${of}-words`, wordsOn(color))
    return () => {
      style.removeProperty(`--ink-${of}`)
      style.removeProperty(`--ink-${of}-rgb`)
      style.removeProperty(`--ink-${of}-words`)
    }
  }, [of, color])
}
