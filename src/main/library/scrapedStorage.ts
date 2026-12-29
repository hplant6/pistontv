import { readdir, rm, stat, statfs } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { ScrapedKind, ScrapedStorage, ScrapedWhere } from '../../shared/types'
import { tabLabel } from '../../shared/tabs'
import { loadConfig } from '../config'
import type { MediaKind } from './esde'
import { changeScraped, mediaFolder, scrapedPlatforms, scrapedRecords, screenScraperFolder } from './screenscraperStore'

// How much room what pistonTV scraped takes, by kind and by console, and deleting it (Settings → Scraping → Storage,
// and a tab's Customize → Scraping). Only pistonTV's own files: never ES-DE's, a cover picked by hand, or a game. The
// words stay, as they're tiny. What's deleted is marked in each game's record, so scraping doesn't fetch it again
// until it's asked for. Whoever deletes sees that nothing's being scraped meanwhile (screenscraper.ts).

export const SCRAPED_KINDS: ScrapedKind[] = ['covers', 'marquees', 'screenshots', 'titlescreens', 'fanart', 'physicalmedia', 'videos']

type Sizes = Map<ScrapedKind, { files: number; bytes: number; removed: number }>
const none = (): Sizes => new Map(SCRAPED_KINDS.map((kind) => [kind, { files: 0, bytes: 0, removed: 0 }]))
const listed = (sizes: Sizes): ScrapedStorage['kinds'] =>
  [...sizes].map(([kind, size]) => ({ kind, ...size })).filter((size) => size.files || size.removed).sort((a, b) => b.bytes - a.bytes || b.removed - a.removed)

const sizeOf = (path: string): Promise<number | null> => stat(path).then((info) => (info.isFile() ? info.size : null), () => null)

/** A folder's own files (`deep`: its folders' too). */
async function folderSize(dir: string, deep = false): Promise<{ files: number; bytes: number }> {
  const total = { files: 0, bytes: 0 }
  for (const entry of await readdir(dir, { withFileTypes: true, recursive: deep }).catch(() => [])) {
    if (!entry.isFile()) continue
    const size = await sizeOf(join(entry.parentPath, entry.name))
    if (size === null) continue
    total.files++
    total.bytes += size
  }
  return total
}

/** One console's, by kind: what's in its folders, whether or not its games are still there. */
async function platformSizes(platform: string): Promise<Sizes> {
  const sizes = none()
  await Promise.all(SCRAPED_KINDS.map(async (kind) => Object.assign(sizes.get(kind)!, await folderSize(mediaFolder(platform, kind)))))
  for (const record of Object.values(await scrapedRecords(platform)))
    for (const kind of Object.keys(record.removed ?? {}) as MediaKind[]) sizes.get(kind)!.removed++
  return sizes
}

/** A tab's games' ids, by console. */
async function tabGames(tab: string): Promise<Map<string, Set<string>>> {
  // Asked for here, not at the top: every console's list, and through them this file.
  const { gamesOnTab } = await import('./systems')
  const games = new Map<string, Set<string>>()
  for (const { id, platform } of await gamesOnTab(await loadConfig(), tab)) games.set(platform, (games.get(platform) ?? new Set()).add(id))
  return games
}

async function tabSizes(tab: string): Promise<Sizes> {
  const sizes = none()
  for (const [platform, ids] of await tabGames(tab)) {
    const records = await scrapedRecords(platform)
    for (const id of ids) {
      const record = Object.hasOwn(records, id) ? records[id] : undefined
      for (const [kind, name] of Object.entries(record?.media ?? {}) as [ScrapedKind, string][]) {
        const bytes = await sizeOf(join(mediaFolder(platform, kind), name))
        if (bytes === null) continue
        sizes.get(kind)!.files++
        sizes.get(kind)!.bytes += bytes
      }
      for (const kind of Object.keys(record?.removed ?? {}) as ScrapedKind[]) sizes.get(kind)!.removed++
    }
  }
  return sizes
}

/** The consoles' folders under the names of the tabs they're on: Game Boy Color's games are on Game Boy's. */
async function consoleOf(): Promise<(platform: string) => { id: string; label: string }> {
  const { gamesByConsole } = await import('./systems')
  const tabs = new Map<string, { id: string; label: string }>()
  for (const { id, label, games } of await gamesByConsole(await loadConfig())) for (const { platform } of games) if (!tabs.has(platform)) tabs.set(platform, { id, label })
  return (platform) => tabs.get(platform) ?? { id: platform, label: tabLabel(platform) }
}

/** What's here, and the room left: all of it, or one tab's games'. */
export async function scrapedStorage(tab?: string): Promise<ScrapedStorage> {
  const drive = await statfs(screenScraperFolder()).catch(() => statfs(homedir()).catch(() => null))
  const free = drive ? drive.bavail * drive.bsize : undefined
  if (tab) return { kinds: listed(await tabSizes(tab)), consoles: [], others: [], free }
  const { ART_CACHE } = await import('./steamgriddb')
  const { STEAM_TRAILERS } = await import('./steamTrailers')
  const [platforms, tabOf, art, trailers] = await Promise.all([scrapedPlatforms(), consoleOf(), folderSize(ART_CACHE, true), folderSize(STEAM_TRAILERS, true)])
  const all = none()
  const consoles = new Map<string, { id: string; label: string; platforms: string[]; sizes: Sizes }>()
  for (const platform of platforms) {
    const sizes = await platformSizes(platform)
    if (!listed(sizes).length) continue
    const { id, label } = tabOf(platform)
    const console = consoles.get(id) ?? { id, label, platforms: [], sizes: none() }
    consoles.set(id, console)
    console.platforms.push(platform)
    for (const [kind, size] of sizes)
      for (const total of [all.get(kind)!, console.sizes.get(kind)!]) {
        total.files += size.files
        total.bytes += size.bytes
        total.removed += size.removed
      }
  }
  const bytes = (kinds: ScrapedStorage['kinds']): number => kinds.reduce((sum, kind) => sum + kind.bytes, 0)
  return {
    kinds: listed(all),
    consoles: [...consoles.values()].map(({ sizes, ...console }) => ({ ...console, kinds: listed(sizes) })).sort((a, b) => bytes(b.kinds) - bytes(a.kinds)),
    others: [
      { label: 'Covers from other places', ...art },
      { label: 'Steam trailers', ...trailers }
    ].filter((other) => other.files),
    free
  }
}

/** The consoles meant, and which of their games (all of them, unless it's a tab's). */
async function meant(where: ScrapedWhere): Promise<Map<string, Set<string> | null>> {
  if (where.tab) return tabGames(where.tab)
  const known = await scrapedPlatforms()
  return new Map((where.platforms ? known.filter((platform) => where.platforms!.includes(platform)) : known).map((platform) => [platform, null]))
}

/** Deletes these kinds: the records first, so a game never points at a picture that's gone. */
export async function deleteScraped(kinds: ScrapedKind[], where: ScrapedWhere): Promise<void> {
  const mark = where.tab || where.platforms ? 'here' : 'all'
  for (const [platform, ids] of await meant(where)) {
    const files: string[] = []
    await changeScraped(platform, (record, id) => {
      const gone = ids && !ids.has(id) ? [] : kinds.filter((kind) => record.media[kind])
      if (!gone.length) return undefined
      const media = { ...record.media }
      for (const kind of gone) {
        files.push(join(mediaFolder(platform, kind), media[kind]!))
        delete media[kind]
      }
      return { ...record, media, asked: [...new Set([...record.asked, ...gone])], removed: { ...record.removed, ...Object.fromEntries(gone.map((kind) => [kind, mark])) } }
    })
    // A whole console's: the folder, and with it anything a deleted game or a stop halfway left in it.
    if (ids) for (const file of files) await rm(file, { force: true })
    else for (const kind of kinds) await rm(mediaFolder(platform, kind), { recursive: true, force: true })
  }
}

/** Lets scraping fetch these again. `only`: just those deleted with all of their kind. */
export async function wantScraped(kinds: ScrapedKind[], where: ScrapedWhere = {}, only?: 'all'): Promise<void> {
  for (const [platform, ids] of await meant(where))
    await changeScraped(platform, (record, id) => {
      const back = ids && !ids.has(id) ? [] : kinds.filter((kind) => (only ? record.removed?.[kind] === only : record.removed?.[kind]))
      if (!back.length) return undefined
      const removed = { ...record.removed }
      for (const kind of back) delete removed[kind]
      return { ...record, asked: record.asked.filter((kind) => !(back as MediaKind[]).includes(kind)), removed: Object.keys(removed).length ? removed : undefined }
    })
}
