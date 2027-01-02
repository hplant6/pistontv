// The controller in Plex HTPC. In Gaming Mode, Steam shows programs every controller as an Xbox 360
// pad ("Microsoft X-Box 360 pad 0"). Plex sees its presses, but acts only on controllers it has a button
// map for, and it ships none for that name ("No match for: Microsoft X-Box 360 pad 0" in its log), so
// nothing happened. pistonTV puts one in Plex's own folder for added maps, before Plex opens.

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const MAPS = join(homedir(), '.var/app/tv.plex.PlexHTPC/data/plex/inputmaps')
const FILE = 'pistontv-controller.json'

/**
 * Plex's own Xbox layout (its xbox-one.json), for the names its maps miss: Steam's pad, and the kernel's for
 * Xbox 360 and One pads on their own. Plex's maps already cover "Xbox One S Controller" and the Series pads.
 */
export const PLEX_MAP = {
  name: 'Steam controller (pistonTV)',
  idmatcher: '(Microsoft|Generic) X-Box.*|Steam Virtual Gamepad.*',
  mapping: {
    KEY_HAT_UP: 'up',
    KEY_HAT_DOWN: 'down',
    KEY_HAT_LEFT: 'left',
    KEY_HAT_RIGHT: 'right',
    // Left stick. Plex calls an axis's negative side UP.
    KEY_AXIS_0_UP: 'left',
    KEY_AXIS_0_DOWN: 'right',
    KEY_AXIS_1_UP: 'up',
    KEY_AXIS_1_DOWN: 'down',
    // A, B, X, Y
    KEY_BUTTON_0: { short: 'enter', long: 'menu' },
    KEY_BUTTON_1: { short: 'back', long: 'home' },
    KEY_BUTTON_2: 'play_pause',
    KEY_BUTTON_3: 'search',
    // Bumpers, then triggers
    KEY_BUTTON_4: ['seek_backward', 'previous_pivot_tab'],
    KEY_BUTTON_5: ['seek_forward', 'next_pivot_tab'],
    KEY_AXIS_2_DOWN: ['page_up', 'step_backward'],
    KEY_AXIS_5_DOWN: ['page_down', 'step_forward'],
    // View, Menu, and the sticks pressed in
    KEY_BUTTON_6: 'info',
    KEY_BUTTON_7: 'menu',
    KEY_BUTTON_9: 'cycle_audio',
    KEY_BUTTON_10: 'cycle_subtitles',
    // Right stick
    KEY_AXIS_4_UP: 'increase_volume',
    KEY_AXIS_4_DOWN: 'decrease_volume'
  }
}

/** Adds the map, unless it's there (perhaps changed by hand) or someone's own map already covers Steam's pad. */
export async function ensurePlexController(dir = MAPS): Promise<void> {
  await mkdir(dir, { recursive: true })
  for (const file of (await readdir(dir)).filter((name) => name.endsWith('.json'))) {
    if (file === FILE || /X-Box/i.test(await readFile(join(dir, file), 'utf8'))) return
  }
  await writeFile(join(dir, FILE), `${JSON.stringify(PLEX_MAP, null, 2)}\n`)
}
