import { execFile, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { app } from 'electron'
import type { PowerAction } from '../shared/types'

/** The systems pistonTV runs on as a box: SteamOS, and Bazzite (experimental), which has the same Gaming Mode. */
export type BoxSystem = 'steamos' | 'bazzite'

/** Which of them an /etc/os-release is; null for any other (a dev machine). */
export function boxSystemOf(osRelease: string): BoxSystem | null {
  const id = /^ID=["']?([\w.-]+)["']?\s*$/m.exec(osRelease)?.[1]
  return id === 'steamos' || id === 'bazzite' ? id : null
}

export function boxSystem(): BoxSystem | null {
  try {
    return boxSystemOf(readFileSync('/etc/os-release', 'utf8'))
  } catch {
    return null
  }
}

/** Only act on the box itself; on a dev machine these would sleep or switch off the PC. */
export const onBox = (): boolean => boxSystem() !== null

function run(command: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: 'ignore' })
    child.on('error', () => resolve(false))
    child.on('exit', (code) => resolve(code === 0))
  })
}

/** The power menu's actions. Resolves false if the action couldn't be carried out. */
export async function power(action: PowerAction): Promise<boolean> {
  if (action === 'steam') {
    // Quitting steamtv leaves Gaming Mode on Steam's own UI.
    setTimeout(() => app.quit(), 400)
    return true
  }
  if (!onBox()) {
    console.log(`steamtv: power ${action} ignored (not SteamOS or Bazzite)`)
    return false
  }
  switch (action) {
    case 'desktop':
      // The system's own switch, as Steam's "Switch to Desktop" does (Bazzite's goes to GNOME where that's its desktop).
      return run('steamos-session-select', ['plasma'])
    case 'sleep':
      return run('systemctl', ['suspend'])
    case 'restart':
      return run('systemctl', ['reboot'])
    case 'poweroff':
      return run('systemctl', ['poweroff'])
  }
}

/**
 * What, if anything, is holding a sleep block (`systemd-inhibit --list`), e.g. a long
 * copy: its reason. Delay locks (every box has a few) only hold sleep up briefly.
 */
export function parseSleepBlocker(list: string): string | null {
  for (const line of list.split('\n')) {
    // WHO  UID  USER  PID  COMM  WHAT  WHY  MODE, in columns two or more spaces apart.
    const m = /^(.*?)\s{2,}\d+\s+\S+\s+\d+\s+\S+\s+(\S+)\s+(.*?)\s+(block|delay)\s*$/.exec(line)
    if (m && m[4] === 'block' && m[2].split(':').includes('sleep')) return m[3].trim() || m[1].trim()
  }
  return null
}

/** Something's reason for keeping the box awake, or null if nothing is. */
export async function sleepBlocker(): Promise<string | null> {
  if (!onBox()) return null
  const list = await new Promise<string>((resolve) =>
    execFile('systemd-inhibit', ['--list', '--no-pager', '--no-legend'], (err, stdout) => resolve(err ? '' : stdout))
  )
  return parseSleepBlocker(list)
}
