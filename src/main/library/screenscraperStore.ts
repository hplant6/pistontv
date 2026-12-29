import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { GameMedia, GameText, MediaKind } from './esde'

// What pistonTV has scraped from ScreenScraper itself, game by game: a record each (its text, and which pictures
// and clip it has), a file of them a console, and the media beside them. Read through esde.ts, with what ES-DE
// scraped, so everything that shows one shows the other. No address is ever kept: ScreenScraper's carry passwords.

export interface ScrapedGame extends GameText {
  /** When it was looked up (ms). */
  at: number
  /** ScreenScraper's number for the game, and for its system; none when it doesn't know the game. */
  gameId?: string
  systemId?: string
  name?: string
  /** File names, by kind, in the console's own folder. */
  media: Partial<Record<MediaKind, string>>
  /** The kinds already asked for, there or not: only one switched on since is asked for. */
  asked: MediaKind[]
  /** Pictures deleted to save room (scrapedStorage.ts), not to be fetched again unless they're asked for: with all of their kind, or only here. */
  removed?: Partial<Record<MediaKind, 'all' | 'here'>>
  /** Words it has that weren't wanted then: looked up again if they are now. */
  skipped?: ('details' | 'rating')[]
  /** It has a gameplay clip to fetch. */
  clip?: boolean
  /** Matched by hand: goes ahead of ES-DE's, and an automatic lookup leaves it alone. */
  manual?: boolean
}

export const screenScraperFolder = (): string => process.env.STEAMTV_SCREENSCRAPER ?? join(homedir(), '.local', 'share', 'steamtv', 'screenscraper')

/** A console's or a game's name as a file's: nothing that could leave the folder. */
export const safeName = (text: string): string => text.replace(/[^\w-]+/g, '_').slice(0, 80)

type Records = Record<string, ScrapedGame>
const shelves = new Map<string, { root: string; records: Promise<Records> }>()
const recordsFile = (platform: string): string => join(screenScraperFolder(), 'games', `${safeName(platform)}.json`)

function recordsOf(console: string): Promise<Records> {
  const platform = safeName(console)
  const root = screenScraperFolder()
  const known = shelves.get(platform)
  if (known?.root === root) return known.records
  const records = readFile(recordsFile(platform), 'utf8').then(
    (text) => {
      try {
        const parsed = JSON.parse(text) as Records
        return parsed && typeof parsed === 'object' ? parsed : {}
      } catch {
        return {}
      }
    },
    () => ({})
  )
  shelves.set(platform, { root, records })
  return records
}

interface Which {
  id: string
  platform: string
}

export async function scrapedGame(game: Which): Promise<ScrapedGame | undefined> {
  const records = await recordsOf(game.platform)
  return Object.hasOwn(records, game.id) ? records[game.id] : undefined
}

/** Where a game's picture or clip of a kind goes. */
export const mediaFolder = (platform: string, kind: MediaKind): string => join(screenScraperFolder(), 'media', safeName(platform), kind)

/** The media files of a game that are here, by kind. */
export function scrapedFiles(platform: string, found: ScrapedGame | undefined, kinds: MediaKind[]): GameMedia {
  const media: GameMedia = {}
  for (const kind of kinds) {
    const name = found?.media[kind]
    const path = name && join(mediaFolder(platform, kind), name)
    if (path && existsSync(path)) media[kind] = path
  }
  return media
}

/** Every console with something here. */
export async function scrapedPlatforms(): Promise<string[]> {
  const [records, media] = await Promise.all(['games', 'media'].map((part) => readdir(join(screenScraperFolder(), part)).catch((): string[] => [])))
  return [...new Set([...records.filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5)), ...media])].sort()
}

/** A console's records, by game: to look through, not to change. */
export const scrapedRecords = (platform: string): Promise<Readonly<Record<string, ScrapedGame>>> => recordsOf(platform)

/** Changes a console's records where `change` gives a new one, and writes them. */
export async function changeScraped(platform: string, change: (record: ScrapedGame, id: string) => ScrapedGame | undefined): Promise<void> {
  const records = await recordsOf(platform)
  for (const [id, record] of Object.entries(records)) {
    const next = change(record, id)
    if (!next) continue
    records[id] = next
    unsaved.add(platform)
  }
  await saveScraped()
}

/** Whether there are any pictures here yet. */
export const hasScraped = async (): Promise<boolean> => (await readdir(join(screenScraperFolder(), 'media')).catch(() => [])).length > 0

/** A game that's been deleted: its record and pictures go too. */
export async function forgetScraped(id: string, platform: string): Promise<void> {
  const records = await recordsOf(platform)
  const record = Object.hasOwn(records, id) ? records[id] : undefined
  if (!record) return
  delete records[id]
  unsaved.add(platform)
  for (const [kind, name] of Object.entries(record.media) as [MediaKind, string][]) await rm(join(mediaFolder(platform, kind), name), { force: true }).catch(() => {})
  await saveScraped()
}

const unsaved = new Set<string>()
let timer: ReturnType<typeof setTimeout> | null = null
let saving: Promise<void> = Promise.resolve()
/** Records are saved this long after the first change, not at every game: a big console's file is megabytes. */
const SAVE_AFTER_MS = 10_000

export async function keepScraped(game: Which, record: ScrapedGame): Promise<void> {
  const records = await recordsOf(game.platform)
  const before = records[game.id]
  records[game.id] = record
  unsaved.add(game.platform)
  timer ??= setTimeout(() => void saveScraped().catch(() => {}), SAVE_AFTER_MS)
  // A picture replaced by another (its name differs) isn't left behind.
  for (const [kind, name] of Object.entries(before?.media ?? {}) as [MediaKind, string][])
    if (record.media[kind] !== name) await rm(join(mediaFolder(game.platform, kind), name), { force: true }).catch(() => {})
}

/** Writes what's changed now, one save at a time. */
export function saveScraped(): Promise<void> {
  if (timer) clearTimeout(timer)
  timer = null
  saving = saving
    .catch(() => {})
    .then(async () => {
      for (const platform of [...unsaved]) {
        unsaved.delete(platform)
        const file = recordsFile(platform)
        try {
          await mkdir(dirname(file), { recursive: true })
          await writeFile(`${file}.tmp`, JSON.stringify(await recordsOf(platform)))
          await rename(`${file}.tmp`, file)
        } catch (err) {
          unsaved.add(platform)
          throw err
        }
      }
    })
  return saving
}
