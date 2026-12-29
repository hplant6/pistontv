import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, rename, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { crc32 } from 'node:zlib'
import type { ScrapedKind, ScrapedWhere, ScrapeItem, ScrapePlan, ScraperMatch, ScraperStatus } from '../../shared/types'
import { startArtJob } from '../artProgress'
import { loadConfig, saveConfig, type Config } from '../config'
import type { EmulatedGame } from './emulated'
import { esdeMedia, esdeText, type MediaKind } from './esde'
import { zipEntries } from './palm'
import { allowanceAge, checkAccount, clipMedia, currentAllowance, fetchMedia, findById, findByRom, findByTitle, forgetAllowance, pickMedia, sameTitle, ScraperError, type Caller, type FoundGame, type Rom, type Trouble } from './screenscraperApi'
import { screenScraperDev } from './screenscraperDev'
import { deleteScraped, SCRAPED_KINDS, shrinkFanart, wantScraped } from './scrapedStorage'
import { keepScraped, mediaFolder, saveScraped, scrapedGame, type ScrapedGame } from './screenscraperStore'
import { regionOrder, screenScraperSystem } from './screenscraperSystems'

// pistonTV's own scraping, from ScreenScraper: once someone's signed in with their free account and switched on
// Automatic scraping or pressed Start (Settings → Scraping: nothing's fetched until then, or after Stop), for the consoles and the things they've chosen,
// each console game is looked up in the background, once, by its file; its story, facts, box, logo, fanart, screenshots
// and cartridge or disc are kept (screenscraperStore.ts), and its gameplay clip if those are chosen, after everything
// else, as they're big. What ES-DE already has isn't fetched again. Steam's games are never asked for (Henry 2026-12-19).
// Never more at once, or in a day, than the account is allowed; what's left waits for tomorrow.

type Picture = Exclude<MediaKind, 'videos'>
const PICTURES: Picture[] = ['covers', 'marquees', 'screenshots', 'titlescreens', 'fanart', 'physicalmedia']
const ITEMS: ScrapeItem[] = ['details', 'rating', ...PICTURES, 'videos']
/** Everything but clips, which are big. */
const USUAL: ScrapeItem[] = ['details', 'rating', ...PICTURES]
/** Whether it's to scrape: by itself, or as it's been started by hand. */
const active = (config: Config): boolean => !!(config.screenScraper?.auto || config.screenScraper?.on)
const itemsOf = (config: Config): ScrapeItem[] => config.screenScraper?.items ?? USUAL
const picturesIn = (items: ScrapeItem[]): Picture[] => PICTURES.filter((kind) => items.includes(kind))
/** A game it didn't know is asked for again after this long: the site keeps growing. */
const MISS_RETRY = 30 * 24 * 60 * 60 * 1000
/** Files up to this are read whole for their checksum; a disc image goes by its name and size. */
const HASH_UP_TO = 64 * 1024 * 1024
/** Never more than this many at once, however many the account may have. */
const MOST_AT_ONCE = 4
/** The library isn't gone through again within this of the last time, unless something changed. */
const REST_MS = 10 * 60 * 1000
/** Lists reload this often at most as pictures come in. */
const UPDATE_EVERY_MS = 15_000

const caller = (config: Config): Caller | null => {
  const dev = screenScraperDev()
  const account = config.screenScraper
  return dev && account?.user && account.password ? { dev, account } : null
}

// ── Which file ──

const GENERIC = /^(default|eboot|game|main|disc ?\d*|cd ?\d*)\.[a-z0-9]+$/i
const SERIAL = /\b([A-Z]{4})-?(\d{5})\b/

/** What's known of a game's file, to look it up by. */
export async function romOf(game: Pick<EmulatedGame, 'id' | 'platform' | 'title' | 'path'>): Promise<Rom> {
  const serial = ['ps3', 'ps4', 'psvita'].includes(game.platform) ? SERIAL.exec(`${game.id} ${game.path ?? ''}`) : null
  const rom: Rom = { name: game.title, ...(serial ? { serial: serial[1] + serial[2] } : {}) }
  if (!game.path) return rom
  rom.name = GENERIC.test(basename(game.path)) ? basename(dirname(game.path)) : basename(game.path)
  const info = await stat(game.path).catch(() => null)
  if (!info) return rom
  if (info.isDirectory()) return { ...rom, folder: true }
  rom.size = info.size
  if (!info.size) return rom
  // An arcade set is known by its name; a zipped cartridge by what's in the zip, which says its checksum itself.
  const arcade = game.id.startsWith('arcade:')
  if (!arcade && /\.zip$/i.test(game.path)) {
    const files = (await zipEntries(game.path))?.filter((entry) => entry.size && !/\.(txt|nfo|diz)$/i.test(entry.name))
    if (files?.length === 1) return { ...rom, size: files[0].size, crc: files[0].crc }
  }
  // (A disc list or a cue sheet is this box's own text, not the game.)
  if (info.size > HASH_UP_TO || /\.(m3u|cue|gdi|ccd)$/i.test(game.path)) return rom
  return { ...rom, ...(await checksums(game.path).catch(() => ({}))) }
}

async function checksums(path: string): Promise<{ crc: string; md5: string; sha1: string }> {
  const md5 = createHash('md5')
  const sha1 = createHash('sha1')
  let crc = 0
  for await (const chunk of createReadStream(path) as AsyncIterable<Buffer>) {
    md5.update(chunk)
    sha1.update(chunk)
    crc = crc32(chunk, crc)
  }
  return { crc: crc.toString(16).toUpperCase().padStart(8, '0'), md5: md5.digest('hex').toUpperCase(), sha1: sha1.digest('hex').toUpperCase() }
}

// ── One game ──

const regionsFor =
  (game: Pick<EmulatedGame, 'platform' | 'path' | 'title'>) =>
  (matched: string[]): string[] =>
    regionOrder(game.platform, basename(game.path ?? game.title), matched)

/** By its file, else by its exact title (an arcade set's name is all there is to know). */
async function lookUp(who: Caller, game: EmulatedGame, system: number): Promise<FoundGame | null> {
  const regions = regionsFor(game)
  const found = await findByRom(who, system, await romOf(game), regions)
  if (found || game.id.startsWith('arcade:')) return found
  const title = game.artTitle ?? game.title
  return sameTitle(await findByTitle(who, system, title, regions), title) ?? null
}

/** Fetches a game's pictures of these kinds and saves them; the kinds there and not there. */
async function fetchKinds(who: Caller, game: EmulatedGame, found: FoundGame, kinds: MediaKind[]): Promise<ScrapedGame['media']> {
  const regions = regionsFor(game)(found.regions)
  const media: ScrapedGame['media'] = {}
  for (const kind of kinds) {
    const pick = pickMedia(found, kind, regions, game.id.startsWith('arcade:'))
    const name = pick && (await save(game, kind, `${found.gameId}|${pick.type}|${pick.region ?? ''}|${pick.size}`, await fetchMedia(pick, kind)))
    if (name) media[kind] = name
  }
  return media
}

async function save(game: EmulatedGame, kind: MediaKind, source: string, file: { bytes: Buffer; ext: string } | null): Promise<string | undefined> {
  if (!file) return undefined
  const hash = (text: string, n: number): string => createHash('sha1').update(text).digest('hex').slice(0, n)
  // The source in the name: another picture is another address, so the page shows it rather than the one it kept.
  const name = `${hash(game.id, 16)}-${hash(source, 6)}.${file.ext}`
  const folder = mediaFolder(game.platform, kind)
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, `${name}.tmp`), file.bytes)
  await rename(join(folder, `${name}.tmp`), join(folder, name))
  return name
}

/** A game's words, those that are wanted, and which it has that aren't. */
function textOf(found: FoundGame, items: ScrapeItem[]): Partial<ScrapedGame> {
  const { genre, year, description, developer, publisher, players, rating, name, gameId, systemId } = found
  return {
    name,
    gameId,
    systemId,
    ...(items.includes('details') && { genre, year, description, developer, publisher, players }),
    ...(items.includes('rating') && { rating }),
    skipped: (['details', 'rating'] as const).filter((item) => !items.includes(item))
  }
}

/** Looks a game up and keeps what's wanted of it (`chosen`: found by hand). True if there's something new to show. */
async function scrapeGame(who: Caller, game: EmulatedGame, items: ScrapeItem[], chosen?: FoundGame): Promise<boolean> {
  const system = screenScraperSystem(game)
  if (!system) return false
  // Known already, and only wanting something chosen since: by its number, keeping what it has.
  const record = await scrapedGame(game)
  const before = !chosen && record?.gameId ? record : undefined
  const found = chosen ?? (before?.gameId ? await findById(who, before.gameId, regionsFor(game)) : await lookUp(who, game, system))
  if (!found) {
    await keepScraped(game, before ? { ...before, asked: [...PICTURES, 'videos'], skipped: [] } : { at: Date.now(), media: {}, asked: [...PICTURES, 'videos'] })
    return false
  }
  const wanted = picturesIn(items).filter((kind) => !before?.asked.includes(kind))
  const have = chosen ? {} : await esdeMedia(game, wanted)
  const media = await fetchKinds(who, game, found, wanted.filter((kind) => !have[kind]))
  await keepScraped(game, {
    ...before,
    ...textOf(found, items),
    at: Date.now(),
    media: { ...before?.media, ...media },
    asked: [...new Set<MediaKind>([...(before?.asked ?? []), ...wanted])],
    clip: !!pickMedia(found, 'videos', []),
    ...(chosen ? { manual: true } : {})
  })
  return true
}

/** Fetches the clip of a game already looked up. */
async function scrapeClip(who: Caller, game: EmulatedGame): Promise<boolean> {
  const record = await scrapedGame(game)
  if (!record?.gameId || !record.systemId || !record.clip) return false
  const name = await save(game, 'videos', `${record.gameId}|clip`, await fetchMedia(clipMedia(who, record.systemId, record.gameId), 'videos'))
  await keepScraped(game, { ...record, media: { ...record.media, ...(name ? { videos: name } : {}) }, asked: [...new Set<MediaKind>([...record.asked, 'videos'])] })
  return !!name
}

/** What a game still needs of what's wanted: looking up, or only its clip; and the most lookups that takes. */
export async function needOf(game: EmulatedGame, items: ScrapeItem[], now = Date.now()): Promise<{ need: 'game' | 'clip'; lookups: number } | null> {
  if (!screenScraperSystem(game) || !items.length) return null
  const clips = items.includes('videos')
  const record = await scrapedGame(game)
  if (record?.gameId) {
    const asked = picturesIn(items).filter((kind) => !record.asked.includes(kind))
    const have = asked.length ? await esdeMedia(game, asked) : {}
    const pictures = asked.filter((kind) => !have[kind]).length
    const words = !!record.skipped?.some((item) => items.includes(item))
    const clip = clips && !!record.clip && !record.asked.includes('videos') && !(await esdeMedia(game, ['videos'])).videos
    if (pictures || words) return { need: 'game', lookups: 1 + pictures + (clip ? 1 : 0) }
    return clip ? { need: 'clip', lookups: 1 } : null
  }
  if (record && (record.manual || now - record.at < MISS_RETRY)) return null
  // ES-DE scraped it: nothing to add. (Few games have every kind: judged by those most do, unless only others are wanted.)
  const pictures = picturesIn(items)
  const usual = pictures.filter((kind) => kind === 'covers' || kind === 'marquees' || kind === 'screenshots')
  const [media, text] = await Promise.all([esdeMedia(game, [...pictures, 'videos']), esdeText(game)])
  const words = (items.includes('details') && !text?.description) || (items.includes('rating') && !items.includes('details') && !text?.rating)
  const looked = usual.length || items.includes('details') ? usual : pictures
  if (!words && looked.every((kind) => media[kind]) && (!clips || media.videos)) return null
  return { need: 'game', lookups: 1 + pictures.filter((kind) => !media[kind]).length + (clips && !media.videos ? 1 : 0) }
}

/** What scraping would do, as it's set. */
export async function scrapePlan(tab?: string): Promise<ScrapePlan> {
  const config = await loadConfig()
  const items = itemsOf(config)
  const chosen = tab ? undefined : config.screenScraper?.consoles
  const { gamesByConsole, gamesOnTab } = await import('./systems')
  const plan: ScrapePlan = { consoles: [], games: 0, lookups: 0 }
  for (const { id, label, games } of tab ? [{ id: tab, label: '', games: await gamesOnTab(config, tab) }] : await gamesByConsole(config)) {
    const known = games.filter((game) => screenScraperSystem(game))
    if (!known.length) continue
    let left = 0
    let lookups = 0
    for (const game of known) {
      const need = await needOf(game, items)
      if (!need) continue
      left++
      lookups += need.lookups
    }
    plan.consoles.push({ id, label, games: known.length, left })
    if (chosen && !chosen.includes(id)) continue
    plan.games += left
    plan.lookups += lookups
  }
  return plan
}

// ── The whole library, in the background ──

interface Listeners {
  /** Pictures came in: lists may reload. */
  updated: () => void
  /** One game's details changed. */
  changed: (id: string) => void
  status: (status: ScraperStatus) => void
}
let tell: Listeners = { updated: () => {}, changed: () => {}, status: () => {} }
export function onScraper(listeners: Listeners): void {
  tell = listeners
}

let working = false
let again = false
let restedAt = 0
/** Counts up at each sign-in, sign-out, start, stop and choice: a run from before it stops, once the game it's on is done. */
let turn = 0
let stopped: Trouble | null = null
let retry: ReturnType<typeof setTimeout> | null = null
let queue: EmulatedGame[] = []
let clipQueue: EmulatedGame[] = []
const counts = { done: 0, total: 0, found: 0 }
/** The games being fetched this moment. */
const inHand = new Set<Promise<boolean>>()

export async function scraperStatus(): Promise<ScraperStatus> {
  const config = await loadConfig()
  const allowance = currentAllowance()
  return {
    available: !!screenScraperDev(),
    user: config.screenScraper?.user ?? null,
    auto: !!config.screenScraper?.auto,
    on: active(config),
    items: itemsOf(config),
    consoles: config.screenScraper?.consoles ?? null,
    tab: (config.screenScraper?.on && config.screenScraper.tab) || null,
    // (Stopped, it may still be finishing a game.)
    working: working && active(config),
    ...(shrinking && { shrinking }),
    trouble: stopped,
    ...counts,
    today: allowance?.today,
    perDay: allowance?.perDay,
    resetsAt: allowance && dayEnds()
  }
}

/** How old the account's count of lookups may be before it's asked for again, when Settings shows it: the TV box may be using it too. */
const ALLOWANCE_FRESH_MS = 5 * 60_000
let refreshing: Promise<unknown> | null = null
/** How it's getting on, with the day's lookups as they are now. */
export async function refreshAllowance(): Promise<ScraperStatus> {
  const config = await loadConfig()
  const who = caller(config)
  // One that was under way when pistonTV closed carries on, if nothing's set it off yet.
  if (who && active(config)) scrapeLibrary()
  // (Under way, every answer says.)
  if (who && !working && !stopped && allowanceAge() > ALLOWANCE_FRESH_MS) {
    refreshing ??= checkAccount(who)
      .catch(() => undefined)
      .finally(() => (refreshing = null))
    await refreshing
  }
  return scraperStatus()
}
let statusTimer: ReturnType<typeof setTimeout> | null = null
const report = (): void => {
  statusTimer ??= setTimeout(() => {
    statusTimer = null
    void scraperStatus().then(tell.status)
  }, 500)
}

/** When the day's allowance starts over: midnight in France, and a little after. */
export const nextDay = (now = Date.now()): number => dayEnds(now) + 10 * 60_000
function dayEnds(now = Date.now()): number {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now).split(':').map(Number)
  return now - (now % 60_000) + (24 * 60 - (h * 60 + m)) * 60_000
}

function tryLater(why: Trouble): void {
  if (retry) clearTimeout(retry)
  retry = null
  // A wrong password, or a version they've turned away, waits for the person.
  if (why === 'login' || why === 'refused') return
  retry = setTimeout(() => {
    retry = null
    forgetAllowance()
    scrapeLibrary(true)
  }, why === 'quota' ? nextDay() - Date.now() : 30 * 60_000)
  retry.unref?.()
}

/** Goes through the library for what's missing. Quick to call: one run at a time, and not again straight after. */
export function scrapeLibrary(now = false): void {
  if (working) {
    if (now) again = true
    return
  }
  // (Stopped: it's waiting to try again, or for the person to sign in afresh.)
  if (!now && (stopped || Date.now() - restedAt < REST_MS)) return
  working = true
  const mine = turn
  void run(mine)
    .catch((err: unknown) => console.error('steamtv: ScreenScraper:', err instanceof ScraperError ? err.trouble : err instanceof Error ? err.name : 'failed'))
    .finally(() => {
      working = false
      restedAt = Date.now()
      report()
      if (again) {
        again = false
        scrapeLibrary(true)
      }
    })
}

async function run(mine: number): Promise<void> {
  await tidying
  const config = await loadConfig()
  const who = caller(config)
  if (!who || !config.screenScraper || !active(config)) return
  const items = itemsOf(config)
  const { consoles, on, tab } = config.screenScraper
  // Asked for here, not at the top: every console's list, and through them this file.
  const { gamesByConsole, gamesOnTab } = await import('./systems')
  const { readFavorites, readHistory } = await import('../history')
  // One tab's, from its Customize window, whichever consoles are chosen; or theirs.
  const chosen = async (): Promise<EmulatedGame[]> =>
    on && tab ? gamesOnTab(config, tab) : (await gamesByConsole(config)).filter(({ id }) => !consoles || consoles.includes(id)).flatMap((list) => list.games)
  const [games, favorites, history] = await Promise.all([chosen(), readFavorites(), readHistory()])
  const liked = new Set(favorites)
  // What's played and liked first.
  const rank = (game: EmulatedGame): number => (history[game.id] ?? 0) + (liked.has(game.id) ? 1e15 : 0)
  queue = []
  clipQueue = []
  for (const game of games.sort((a, b) => rank(b) - rank(a))) {
    const need = (await needOf(game, items))?.need
    if (need === 'game') queue.push(game)
    else if (need === 'clip') clipQueue.push(game)
  }
  Object.assign(counts, { done: 0, total: queue.length + clipQueue.length, found: 0 })
  stopped = null
  if (mine !== turn) return
  if (!counts.total) {
    await finished(mine)
    return
  }
  report()
  const allowance = currentAllowance() ?? (await checkAccount(who).catch((err: unknown) => stop(err)))
  if (!allowance || mine !== turn) return
  const job = startArtJob('screenscraper', 'ScreenScraper', counts.total)
  let updatedAt = Date.now()
  const showNew = (): void => {
    if (Date.now() - updatedAt < UPDATE_EVERY_MS) return
    updatedAt = Date.now()
    tell.updated()
  }
  let strikes = 0
  const worker = async (n: number): Promise<void> => {
    while (mine === turn && !stopped && !(await busyBox())) {
      if (n >= Math.min(MOST_AT_ONCE, currentAllowance()?.threads ?? 1)) return
      const game = queue.shift()
      const clip = game ? undefined : clipQueue.shift()
      const one = game ?? clip
      if (!one) return
      try {
        const fetching = game ? scrapeGame(who, game, items) : scrapeClip(who, one)
        inHand.add(fetching)
        const found = await fetching.finally(() => inHand.delete(fetching))
        // Stopped, or set differently, meanwhile: the game's kept, but the counts are another run's.
        if (mine !== turn) {
          if (found) tell.changed(one.id)
          return
        }
        strikes = 0
        counts.done++
        job.tick()
        if (found) {
          counts.found++
          tell.changed(one.id)
          showNew()
          if (game && (await needOf(game, items))?.need === 'clip') {
            clipQueue.push(game)
            counts.total++
            job.add(1)
          }
        }
        report()
      } catch (err) {
        // Signed out, or in as someone else, meanwhile: not this run's any more.
        if (mine !== turn) return
        if (!(err instanceof ScraperError)) {
          // This game's own trouble (its file, the disk): on to the next.
          console.error(`steamtv: scraping ${one.title}:`, err instanceof Error ? err.message : err)
          counts.done++
          job.tick()
          if (++strikes >= 20) return stop(new ScraperError('offline', ''))
          continue
        }
        if ((err.trouble === 'busy' || err.trouble === 'offline') && ++strikes < 6) {
          ;(game ? queue : clipQueue).unshift(one)
          await new Promise((resolve) => setTimeout(resolve, Math.min(60_000, 5000 * 2 ** (strikes - 1))))
          continue
        }
        ;(game ? queue : clipQueue).unshift(one)
        return stop(err)
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: MOST_AT_ONCE }, (_, n) => worker(n)))
  } finally {
    job.end()
    await saveScraped().catch((err: Error) => console.error('steamtv: saving what ScreenScraper sent:', err.message))
    if (counts.found) tell.updated()
  }
  if (mine === turn && !stopped) await finished(mine)
}

/** Gone through once: one started by hand is over. After one tab's, scraping by itself carries on where it was. */
const finished = (mine: number): Promise<unknown> =>
  saveConfig((config) => {
    const set = config.screenScraper
    if (!set?.on || mine !== turn) return {}
    if (set.auto && set.tab) again = true
    return { screenScraper: { ...set, on: false, tab: undefined } }
  })

/** Ends the run for a reason the person's told, and tries again when it may have passed. */
function stop(err: unknown): undefined {
  const why = err instanceof ScraperError ? err.trouble : 'offline'
  if (!stopped) {
    stopped = why
    console.error(`steamtv: ScreenScraper stopped: ${why}`)
    tryLater(why)
  }
  report()
  return undefined
}

let playing: () => boolean = () => false
/** Whether something's being played: nothing's fetched then. */
export function pauseScraperWhile(test: () => boolean): void {
  playing = test
}
/** Waits while a game's on; always false, for the loop's condition. */
async function busyBox(): Promise<false> {
  while (playing()) await new Promise((resolve) => setTimeout(resolve, 10_000))
  return false
}

/** The game the cursor's on goes next, if it's waiting. */
export function scrapeSoon(id: string): void {
  for (const waiting of [queue, clipQueue]) {
    const at = waiting.findIndex((game) => game.id === id)
    if (at > 0) waiting.unshift(...waiting.splice(at, 1))
  }
}

// ── Settings, and one game by hand ──

/** `sameAccount`: what's known of its allowance still holds. */
function freshTurn(sameAccount = false): void {
  turn++
  stopped = null
  Object.assign(counts, { done: 0, total: 0, found: 0 })
  queue = []
  clipQueue = []
  if (!sameAccount) forgetAllowance()
  if (retry) clearTimeout(retry)
  retry = null
}

/** Checks the account with ScreenScraper, then keeps it; throws (in words for the person) if it's refused. */
export async function signIn(user: string, password: string): Promise<ScraperStatus> {
  const dev = screenScraperDev()
  if (!dev) throw new Error('This build of pistonTV can’t use ScreenScraper.')
  const before = currentAllowance()
  forgetAllowance()
  try {
    await checkAccount({ dev, account: { user, password } })
  } catch (err) {
    if (before === undefined) forgetAllowance()
    throw new Error(err instanceof ScraperError ? err.message : 'ScreenScraper didn’t answer.')
  }
  const allowance = currentAllowance()
  // (What's known of the allowance is this account's.)
  freshTurn(true)
  if (allowance) await saveConfig((config) => ({ screenScraper: { ...config.screenScraper, user, password } }))
  scrapeLibrary(true)
  return scraperStatus()
}

/** Forgets the account. What was fetched stays. */
export async function signOut(): Promise<ScraperStatus> {
  freshTurn()
  await saveConfig({ screenScraper: undefined })
  return scraperStatus()
}

/** Scraping by itself, on or off; off stops what it's doing. */
export async function setScraperAuto(auto: boolean): Promise<ScraperStatus> {
  return setRunning({ auto, on: false, tab: undefined })
}

/** Goes through the games once, or stops: the game it's on is finished, and nothing more is asked for, now or the next time pistonTV opens. `tab`: only that tab's games. */
export async function setScraperOn(on: boolean, tab?: string): Promise<ScraperStatus> {
  if (on) return setRunning({ on, tab })
  // Stopping one tab's leaves scraping by itself as it was.
  const set = (await loadConfig()).screenScraper
  return setRunning(set?.on && set.tab ? { on, tab: undefined } : { auto: false, on, tab: undefined })
}

async function setRunning(change: { auto?: boolean; on: boolean; tab: string | undefined }): Promise<ScraperStatus> {
  freshTurn(true)
  await saveConfig((config) => (config.screenScraper ? { screenScraper: { ...config.screenScraper, ...change } } : {}))
  if (active(await loadConfig())) scrapeLibrary(true)
  const status = await scraperStatus()
  tell.status(status)
  return status
}

/** What to get, or for which consoles (null: all). A run that's on goes by it from the next game. */
export async function setScraperOptions(change: { items?: ScrapeItem[]; consoles?: string[] | null }): Promise<ScraperStatus> {
  const { items, consoles } = change
  // Switched on again, a kind that was deleted everywhere is wanted after all.
  const before = itemsOf(await loadConfig())
  const back = SCRAPED_KINDS.filter((kind) => items?.includes(kind) && !before.includes(kind))
  if (back.length) await wantScraped(back, {}, 'all')
  await saveConfig((config) =>
    config.screenScraper
      ? {
          screenScraper: {
            ...config.screenScraper,
            ...(Array.isArray(items) && { items: ITEMS.filter((item) => items.includes(item)) }),
            ...(consoles !== undefined && { consoles: Array.isArray(consoles) ? consoles.map(String) : undefined })
          }
        }
      : {}
  )
  if (active(await loadConfig())) {
    freshTurn(true)
    scrapeLibrary(true)
  }
  const status = await scraperStatus()
  tell.status(status)
  return status
}

/** Deleting and shrinking, one at a time; scraping waits for them (run). */
let tidying: Promise<unknown> = Promise.resolve()
function tidy<T>(job: () => Promise<T>): Promise<T> {
  const mine = tidying.then(async () => {
    freshTurn(true)
    while (inHand.size) await Promise.allSettled(inHand)
    return job()
  })
  tidying = mine.catch(() => {})
  return mine.finally(async () => {
    if (active(await loadConfig())) scrapeLibrary(true)
    tell.updated()
  })
}

/** Fanart being made smaller, how far along. */
let shrinking: { done: number; total: number } | undefined

/** Makes the large fanart smaller, every picture kept: everywhere, or for some consoles or one tab. */
export function shrinkScraped(where: ScrapedWhere, smaller?: (bytes: Buffer) => Buffer | null): Promise<{ files: number; bytes: number }> {
  return tidy(async () => {
    try {
      return await shrinkFanart(
        where,
        (done, total) => {
          shrinking = { done, total }
          void scraperStatus().then((status) => tell.status(status))
        },
        smaller
      )
    } finally {
      shrinking = undefined
      tell.status(await scraperStatus())
    }
  })
}

/**
 * Deletes these kinds of picture or clip: everywhere (then they're not fetched any more either), or for some
 * consoles or one tab. Scraping stops for it once the games in hand are done, then carries on.
 */
export async function removeScraped(kinds: ScrapedKind[], where: ScrapedWhere): Promise<ScraperStatus> {
  await tidy(async () => {
    if (!where.tab && !where.platforms)
      await saveConfig((config) => (config.screenScraper ? { screenScraper: { ...config.screenScraper, items: itemsOf(config).filter((item) => !(kinds as ScrapeItem[]).includes(item)) } } : {}))
    await deleteScraped(kinds, where)
  })
  const status = await scraperStatus()
  tell.status(status)
  return status
}

/** Fetches what was deleted again: these kinds, everywhere, or for some consoles or one tab (`run`: the tab to go through for it). */
export async function getScrapedAgain(kinds: ScrapedKind[], where: ScrapedWhere, run?: string): Promise<ScraperStatus> {
  await wantScraped(kinds, where)
  await saveConfig((config) => (config.screenScraper ? { screenScraper: { ...config.screenScraper, items: ITEMS.filter((item) => itemsOf(config).includes(item) || (kinds as ScrapeItem[]).includes(item)) } } : {}))
  return setScraperOn(true, run)
}

async function forOne(game: EmulatedGame): Promise<{ who: Caller; system: number }> {
  const who = caller(await loadConfig())
  if (!who) throw new Error('Sign in to ScreenScraper in Settings → Scraping first.')
  const system = screenScraperSystem(game)
  if (!system) throw new Error('ScreenScraper doesn’t have this system.')
  return { who, system }
}

/** What a game is matched to now. */
export async function matchOf(game: EmulatedGame): Promise<{ offered: boolean; name?: string; none?: boolean }> {
  const record = await scrapedGame(game)
  return { offered: !!caller(await loadConfig()) && !!screenScraperSystem(game), name: record?.name, none: !!record && !record.gameId }
}

/** Games it might be, for choosing by hand. */
export async function matchesFor(game: EmulatedGame, query?: string): Promise<ScraperMatch[]> {
  const { who, system } = await forOne(game)
  const found = await findByTitle(who, system, query?.trim() || (game.artTitle ?? game.title), regionsFor(game))
  return found.slice(0, 20).map(({ gameId, name, year, publisher }) => ({ id: gameId, name, year, publisher }))
}

/** Uses this one of them (null: none is right, so its details go). */
export async function chooseMatch(game: EmulatedGame, gameId: string | null): Promise<void> {
  if (gameId === null) await keepScraped(game, { at: Date.now(), media: {}, asked: [...PICTURES, 'videos'], manual: true })
  else {
    const { who } = await forOne(game)
    const found = await findById(who, String(gameId), regionsFor(game))
    if (!found) throw new Error('ScreenScraper doesn’t have that game any more.')
    const items = itemsOf(await loadConfig())
    await scrapeGame(who, game, items, found)
    if (items.includes('videos')) await scrapeClip(who, game)
  }
  await saveScraped()
  tell.changed(game.id)
  tell.updated()
}
