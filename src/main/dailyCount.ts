import type { Config } from './config'
import { newer } from './updater'

// How many boxes run pistonTV, and which version (Henry 2026-12-31). Each release carries two tiny files
// (scripts/release.sh), and GitHub shows how many times each has been downloaded: a box gets count-day.txt once a day,
// and count-updated.txt once, the first time it opens after updating itself. ~/.local/bin/pistontv-downloads reads them.
//
// Nothing about the box or its owner goes with it: no id, no settings, only the address of the file, which has the version
// in it. It's off with Settings → General → Updates → Count this box, in builds that don't update themselves, and until the
// welcome's been seen. docs/guides/privacy.md and the website say all this: keep them in step.

const FILES = 'https://github.com/hplant6/pistontv/releases/download'
export const DAY_FILE = 'count-day.txt'
export const UPDATED_FILE = 'count-updated.txt'
/** After one that failed (no network, just after waking): how soon to try again. */
const RETRY_MS = 60 * 60 * 1000

/** The day on the box's own clock, as 2026-12-31. */
export const dayOf = (now: Date): string => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

export const countsBox = (config: Config): boolean => config.countBox !== false

/** What's due: the day's, and the update's once the new version is the one running. */
export function countsDue(config: Config, version: string, today: string): { day: boolean; updated: boolean } {
  if (!countsBox(config) || !config.welcomeSeen) return { day: false, updated: false }
  return { day: config.countedDay !== today, updated: !!config.updatedTo && !newer(config.updatedTo, version) }
}

let tried = 0

/** Gets what's due, and saves that it did. One that fails is tried again in an hour. */
export async function countBox(
  version: string,
  load: () => Promise<Config>,
  save: (changes: Partial<Config>) => Promise<unknown>,
  now = new Date(),
  get: typeof fetch = fetch
): Promise<void> {
  const today = dayOf(now)
  const due = countsDue(await load(), version, today)
  const since = now.getTime() - tried
  if ((!due.day && !due.updated) || (since >= 0 && since < RETRY_MS)) return
  tried = now.getTime()
  const got = async (file: string): Promise<boolean> => {
    try {
      const res = await get(`${FILES}/v${version}/${file}`, { headers: { 'User-Agent': 'pistonTV' }, signal: AbortSignal.timeout(15_000) })
      await res.arrayBuffer()
      return res.ok
    } catch {
      return false
    }
  }
  const day = due.day && (await got(DAY_FILE))
  const updated = due.updated && (await got(UPDATED_FILE))
  if (day) await save({ countedDay: today })
  if (updated) await save({ updatedTo: undefined })
  if ((!due.day || day) && (!due.updated || updated)) tried = 0
}
