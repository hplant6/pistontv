import { outOfSight } from '../sight'
import { useEffect } from 'react'
import { tabOrder } from '../availableTabs'
import { idleMs } from '../input/idle'
import { isList, tabLayout } from '../theme'

// List view's TV scenes made ready in the background a little after pistonTV starts (Henry 2026-12-15: the tabs were
// slow to come in), so a tab's is there the first time it's opened, as it is every time after (BoxStage keeps it).

const AFTER_MS = 4000
/** Between scenes, and how long the controller must have been still: never a hitch while moving about. */
const GAP_MS = 600
const QUIET_MS = 1200

/** App's: warms the tabs shown as List or Cover grid, in the bar's order, one at a time while pistonTV's in front. */
export function useWarmScenes(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const done = new Set<string>()
    const next = async (): Promise<void> => {
      if (stopped) return
      if (!outOfSight() && document.hasFocus() && idleMs() > QUIET_MS) {
        const { KEEP_SYSTEMS, warmScene } = await import('./BoxStage')
        const { tvFor } = await import('./tvSet')
        const tab = tabOrder().find((t) => !done.has(t) && isList(tabLayout(t)) && tvFor(t))
        if (!tab || done.size >= KEEP_SYSTEMS) return
        done.add(tab)
        await warmScene(tab).catch((err) => console.error(`steamtv: warming ${tab}'s scene:`, err))
      }
      if (!stopped) timer = setTimeout(next, GAP_MS)
    }
    timer = setTimeout(next, AFTER_MS)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [])
}
