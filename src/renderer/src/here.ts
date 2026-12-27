import type { Here } from '../../shared/types'
import { currentScreen, screensBefore } from './currentScreen'
import { connectedFamily } from '../../shared/controllers'
import { playerState } from './music/player'

// Where someone is, for the assistant's "this tab" and "more like this one" (Henry 2026-12-27). Claude is usually
// opened from its tile, by when the cursor has left the game they mean, so the last card it was on is kept.

const LOOK_MS = 1000
let last: { id: string; title: string; screen: string; at: number } | null = null

function look(): void {
  const el = document.activeElement?.closest<HTMLElement>('[data-item-id], [data-album-id]')
  if (!el) return
  const title = el.dataset.title ?? el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 80) ?? ''
  last = { id: el.dataset.itemId ?? `album:${el.dataset.albumId}`, title, screen: currentScreen(), at: Date.now() }
}

/** Starts keeping track (once, at start). List view's title stands for each game in turn, so it's looked at now and then too, not only as the cursor moves. */
export function watchHere(): () => void {
  document.addEventListener('focusin', look)
  const timer = setInterval(look, LOOK_MS)
  return () => {
    document.removeEventListener('focusin', look)
    clearInterval(timer)
  }
}

export function here(): Here {
  look()
  const player = playerState()
  const song = player.at >= 0 ? player.queue[player.order[player.at]] : undefined
  return {
    screen: currentScreen(),
    before: screensBefore(),
    controller: connectedFamily([...navigator.getGamepads()].filter((p) => p !== null)),
    ...(last && { item: { id: last.id, title: last.title, screen: last.screen, seconds: Math.round((Date.now() - last.at) / 1000) } }),
    ...(song && { song: { title: song.title, artist: song.artist, playing: player.playing } })
  }
}
