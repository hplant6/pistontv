import type { PadDirection } from '../media/padInput'

// The TV's volume on a controller: a button held (Select, unless Settings → Controls says another) with
// the D-pad up or down, over anything: menus, games, films. Pure, so it can be tested.

const REPEAT_DELAY_MS = 400
const REPEAT_MS = 150

export interface VolumeHold {
  /** What's held on one device now. */
  update: (device: string, held: ReadonlySet<number>, direction: PadDirection | null) => void
  gone: (device: string) => void
  /** The button's down: the D-pad is the volume's for now. */
  holding: () => boolean
}

/** `button`: the one to hold, or null for off. `step`: up (1) or down (-1), again and again while held. */
export function volumeHold(button: () => number | null, step: (direction: 1 | -1) => void): VolumeHold {
  // A controller and Steam's copy of it both say the same: what counts is whether any does.
  const devices = new Map<string, { held: ReadonlySet<number>; direction: PadDirection | null }>()
  let going: 1 | -1 | 0 = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  const wanted = (): 1 | -1 | 0 => {
    const hold = button()
    if (hold === null) return 0
    for (const { held, direction } of devices.values())
      if (held.has(hold) && (direction === 'up' || direction === 'down')) return direction === 'up' ? 1 : -1
    return 0
  }
  const check = (): void => {
    const now = wanted()
    if (now === going) return
    going = now
    clearTimeout(timer)
    if (!now) return
    step(now)
    const again = (): void => {
      step(now)
      timer = setTimeout(again, REPEAT_MS)
    }
    timer = setTimeout(again, REPEAT_DELAY_MS)
  }
  return {
    update: (device, held, direction) => {
      devices.set(device, { held, direction })
      check()
    },
    gone: (device) => {
      devices.delete(device)
      check()
    },
    holding: () => {
      const hold = button()
      return hold !== null && [...devices.values()].some((d) => d.held.has(hold))
    }
  }
}
