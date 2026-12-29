import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, rename, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { crc32 } from 'node:zlib'
import type { ScraperMatch, ScraperStatus } from '../../shared/types'
import { startArtJob } from '../artProgress'
import { loadConfig, saveConfig, type Config } from '../config'
import type { EmulatedGame } from './emulated'
import { esdeMedia, esdeText, type MediaKind } from './esde'
import { zipEntries } from './palm'
import { checkAccount, clipMedia, currentAllowance, fetchMedia, findById, findByRom, findByTitle, forgetAllowance, pickMedia, sameTitle, ScraperError, type Caller, type FoundGame, type Rom, type Trouble } from './screenscraperApi'
import { screenScraperDev } from './screenscraperDev'
import { keepScraped, mediaFolder, saveScraped, scrapedGame, type ScrapedGame } from './screenscraperStore'
import { regionOrder, screenScraperSystem } from './screenscraperSystems'

// pistonTV's own scraping, from ScreenScraper: once someone's signed in with their free account (Settings → Scraping),
// each console game is looked up in the background, once, by its file; its story, facts, box, logo, fanart, screenshots
// and cartridge or disc are kept (screenscraperStore.ts), and its gameplay clip if those are switched on, after everything
// else, as they're big. What ES-DE already has isn't fetched again. Steam's games are never asked for (Henry 2026-12-19).
// Never more at once, or in a day, than the account is allowed; what's left waits for tomorrow.

const PICTURES: MediaKind[] = ['covers', 'marquees', 'screenshots', 'titlescreens', 'fanart', 'physicalmedia']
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

const textOf = ({ genre, year, description, developer, publisher, players, rating, name, gameId, systemId }: FoundGame): Partial<ScrapedGame> => ({ genre, year, description, developer, publisher, players, rating, name, gameId, systemId })

/** Looks a game up and keeps what it finds (`found`: chosen by hand). True if there's something new to show. */
async function scrapeGame(who: Caller, game: EmulatedGame, chosen?: FoundGame): Promise<boolean> {
  const system = screenScraperSystem(game)
  if (!system) return false
  const found = chosen ?? (await lookUp(who, game, system))
  if (!found) {
    await keepScraped(game, { at: Date.now(), media: {}, asked: [...PICTURES, 'videos'] })
    return false
  }
  const have = chosen ? {} : await esdeMedia(game, PICTURES)
  const media = await fetchKinds(who, game, found, PICTURES.filter((kind) => !have[kind]))
  await keepScraped(game, { ...textOf(found), at: Date.now(), media, asked: [...PICTURES], clip: !!pickMedia(found, 'videos', []), ...(chosen ? { manual: true } : {}) })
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

/** What a game still needs: looking up, or only its clip. */
export async function needOf(game: EmulatedGame, clips: boolean, now = Date.now()): Promise<'game' | 'clip' | null> {
  if (!screenScraperSystem(game)) return null
  const record = await scrapedGame(game)
  if (record && !record.gameId) return record.manual || now - record.at < MISS_RETRY ? null : 'game'
  if (record) {
    if (!clips || !record.clip || record.asked.includes('videos')) return null
    return (await esdeMedia(game, ['videos'])).videos ? null : 'clip'
  }
  // ES-DE scraped it: nothing to add.
  const [media, text] = await Promise.all([esdeMedia(game, ['covers', 'marquees', 'screenshots', ...(clips ? (['videos'] as const) : [])]), esdeText(game)])
  return text?.description && media.covers && media.marquees && media.screenshots && (!clips || media.videos) ? null : 'game'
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
/** Counts up at each sign-in, sign-out and switch: a run from before it stops. */
let turn = 0
let stopped: Trouble | null = null
let retry: ReturnType<typeof setTimeout> | null = null
let queue: EmulatedGame[] = []
let clipQueue: EmulatedGame[] = []
const counts = { done: 0, total: 0, found: 0 }

export async function scraperStatus(): Promise<ScraperStatus> {
  const config = await loadConfig()
  const allowance = currentAllowance()
  return {
    available: !!screenScraperDev(),
    user: config.screenScraper?.user ?? null,
    clips: !!config.screenScraper?.clips,
    working,
    trouble: stopped,
    ...counts,
    today: allowance?.today,
    perDay: allowance?.perDay
  }
}
let statusTimer: ReturnType<typeof setTimeout> | null = null
const report = (): void => {
  statusTimer ??= setTimeout(() => {
    statusTimer = null
    void scraperStatus().then(tell.status)
  }, 500)
}

/** When the day's allowance starts over: midnight in France, and a little after. */
export function nextDay(now = Date.now()): number {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now).split(':').map(Number)
  return now + ((24 * 60 - (h * 60 + m)) + 10) * 60_000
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
  const config = await loadConfig()
  const who = caller(config)
  if (!who) return
  const clips = !!config.screenScraper?.clips
  // Asked for here, not at the top: every console's list, and through them this file.
  const { allGames } = await import('./systems')
  const { readFavorites, readHistory } = await import('../history')
  const [games, favorites, history] = await Promise.all([allGames(config), readFavorites(), readHistory()])
  const liked = new Set(favorites)
  // What's played and liked first.
  const rank = (game: EmulatedGame): number => (history[game.id] ?? 0) + (liked.has(game.id) ? 1e15 : 0)
  queue = []
  clipQueue = []
  for (const game of games.sort((a, b) => rank(b) - rank(a))) {
    const need = await needOf(game, clips)
    if (need === 'game') queue.push(game)
    else if (need === 'clip') clipQueue.push(game)
  }
  Object.assign(counts, { done: 0, total: queue.length + clipQueue.length, found: 0 })
  stopped = null
  if (!counts.total || mine !== turn) return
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
        const found = game ? await scrapeGame(who, game) : await scrapeClip(who, one)
        strikes = 0
        counts.done++
        job.tick()
        if (found) {
          counts.found++
          tell.changed(one.id)
          showNew()
          if (game && clips && (await needOf(game, true)) === 'clip') {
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
}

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

function freshTurn(): void {
  turn++
  stopped = null
  Object.assign(counts, { done: 0, total: 0, found: 0 })
  queue = []
  clipQueue = []
  forgetAllowance()
  if (retry) clearTimeout(retry)
  retry = null
}

/** Checks the account with ScreenScraper, then keeps it and starts; throws (in words for the person) if it's refused. */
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
  freshTurn()
  if (allowance) await saveConfig((config) => ({ screenScraper: { user, password, clips: config.screenScraper?.clips } }))
  scrapeLibrary(true)
  return scraperStatus()
}

/** Forgets the account. What was fetched stays. */
export async function signOut(): Promise<ScraperStatus> {
  freshTurn()
  await saveConfig({ screenScraper: undefined })
  return scraperStatus()
}

export async function setClips(on: boolean): Promise<ScraperStatus> {
  await saveConfig((config) => (config.screenScraper ? { screenScraper: { ...config.screenScraper, clips: on } } : {}))
  freshTurn()
  scrapeLibrary(true)
  return scraperStatus()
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
    await scrapeGame(who, game, found)
    if ((await loadConfig()).screenScraper?.clips) await scrapeClip(who, game)
  }
  await saveScraped()
  tell.changed(game.id)
  tell.updated()
}
