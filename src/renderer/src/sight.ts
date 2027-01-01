// Whether there's anyone to draw for. Apart from front.ts, which keeps it up to date, so a backdrop
// can ask without starting that file's listening.

let behind = false

/** From front.ts: gamescope shows something else. */
export function setBehind(now: boolean): void {
  behind = now
}

/**
 * Nothing to draw for: a game, app or film is on screen instead. `document.hidden` alone never says
 * so on the box (gamescope doesn't tell the windows behind), so backdrops and models went on drawing
 * behind games. Only gamescope's word counts besides, not the window's focus: on a desktop pistonTV
 * can be in plain sight without it.
 */
export function outOfSight(): boolean {
  return document.hidden || behind
}
