import { useEffect, useState } from 'react'
import type { MusicTags } from '../../../shared/types'
import { songGroove } from '../../../shared/musicGroove'
import { current, playerState, subscribe } from './player'

// How much what's playing grooves (Henry 2026-12-19): the cover dances fully to a groove and barely sways to a harp.
// From the index when the song's been measured; else its genre's guess until the measure comes back (a second or
// two into its first play). The song after it is asked about as this one starts, so it's known before it plays.

/** Below this, the cover's All keeps to the calm motions. */
export const CALM_GROOVE = 0.35

const measured = new Map<string, number | null>()
const asked = new Set<string>()
const listeners = new Set<() => void>()

function ask(song: MusicTags | undefined): void {
  if (!song || song.groove !== undefined || asked.has(song.path)) return
  asked.add(song.path)
  void window.steamtv.music
    .groove(song.path)
    .catch(() => null)
    .then((groove) => {
      measured.set(song.path, groove)
      for (const listener of listeners) listener()
    })
}

let watching = false
function watch(): void {
  if (watching) return
  watching = true
  let was = ''
  subscribe((s) => {
    const now = current()
    if (!now || now.path === was) return
    was = now.path
    ask(now)
    ask(s.queue[s.order[s.at + 1]])
  })
  const s = playerState()
  ask(current() ?? undefined)
  ask(s.queue[s.order[s.at + 1]])
}

/** The groove of what's playing, 0 to 1 (0.5 with nothing playing). */
export function grooveNow(): number {
  watch()
  const song = current()
  if (!song) return 0.5
  return songGroove(song.groove ?? measured.get(song.path), song.genre)
}

/** Whether what's playing is calm music (re-renders as the song or its measure changes). */
export function useCalmMusic(): boolean {
  const [calm, setCalm] = useState(() => grooveNow() < CALM_GROOVE)
  useEffect(() => {
    const check = (): void => setCalm(grooveNow() < CALM_GROOVE)
    listeners.add(check)
    const off = subscribe(check)
    return () => {
      listeners.delete(check)
      off()
    }
  }, [])
  return calm
}
