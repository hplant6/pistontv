import { mainGenre } from '../../shared/genres'
import type { GameText, MediaKind } from './esde'
import type { ScreenScraperDev } from './screenscraperDev'

// ScreenScraper's web service (screenscraper.fr, its WebAPI v2): what it knows of a game, by its file's name, size and
// checksum, or by its title. Every request says it's pistonTV asking, and for whom: each person's own free account,
// whose daily allowance it keeps to (they require that). Its addresses carry both passwords, in its answers too, so
// one is never logged, shown, saved or put in an error.

const API = 'https://api.screenscraper.fr/api2'

export interface Account {
  user: string
  password: string
}
export interface Caller {
  dev: ScreenScraperDev
  account: Account
}

/** login: the account's name or password; quota: today's lookups are used up; closed: the service is shut for now; busy: slower, please; refused: pistonTV itself; offline: no answer. */
export type Trouble = 'login' | 'quota' | 'closed' | 'busy' | 'refused' | 'offline'

export class ScraperError extends Error {
  constructor(
    readonly trouble: Trouble,
    message: string
  ) {
    super(message)
  }
}

const SAYS: Record<Trouble, string> = {
  login: 'ScreenScraper doesn’t know that name and password.',
  quota: 'Today’s ScreenScraper lookups are used up.',
  closed: 'ScreenScraper is too busy to answer just now.',
  busy: 'ScreenScraper asked pistonTV to slow down.',
  refused: 'ScreenScraper didn’t accept this version of pistonTV.',
  offline: 'ScreenScraper didn’t answer.'
}
const trouble = (kind: Trouble): ScraperError => new ScraperError(kind, SAYS[kind])

/** The account's allowance, as each answer gives it. */
export interface Allowance {
  user: string
  threads: number
  today: number
  perDay: number
  perMinute: number
  missesToday: number
  missesPerDay: number
}

const count = (value: unknown): number => Math.max(0, Math.floor(Number(value)) || 0)

export function parseAllowance(user: Record<string, unknown> | undefined): Allowance | undefined {
  if (!user) return undefined
  return {
    user: String(user.id ?? ''),
    threads: count(user.maxthreads) || 1,
    today: count(user.requeststoday),
    perDay: count(user.maxrequestsperday),
    perMinute: count(user.maxrequestspermin),
    missesToday: count(user.requestskotoday),
    missesPerDay: count(user.maxrequestskoperday)
  }
}

let allowance: Allowance | undefined
/** When it was last heard. */
let heardAt = 0
const dayInFrance = (at: number): string => new Date(at).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' })
/** The allowance as last heard, today: yesterday's says nothing of today's (it starts over at midnight in France). */
export const currentAllowance = (): Allowance | undefined => (allowance && dayInFrance(heardAt) === dayInFrance(Date.now()) ? allowance : undefined)
export const allowanceAge = (): number => (currentAllowance() ? Date.now() - heardAt : Infinity)
export const forgetAllowance = (): void => void (allowance = undefined)

/** What an answer that isn't one means. */
export function troubleFor(status: number, body: string): Trouble | 'none' {
  if (status === 404 || status === 400) return 'none'
  if (status === 401 || status === 423) return 'closed'
  if (status === 403) return /utilisateur/i.test(body) ? 'login' : 'refused'
  if (status === 426) return 'refused'
  if (status === 429) return 'busy'
  if (status === 430 || status === 431) return 'quota'
  return 'offline'
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const recent: number[] = []

/** Keeps to the account's allowance: waits out a full minute, stops at the day's end. */
async function withinAllowance(): Promise<void> {
  allowance = currentAllowance()
  if (!allowance) return
  if (allowance.perDay && allowance.today >= allowance.perDay) throw trouble('quota')
  if (allowance.missesPerDay && allowance.missesToday >= allowance.missesPerDay) throw trouble('quota')
  while (allowance?.perMinute) {
    while (recent.length && Date.now() - recent[0] > 60_000) recent.shift()
    if (recent.length < allowance.perMinute) break
    await sleep(60_000 - (Date.now() - recent[0]) + 50)
  }
  recent.push(Date.now())
}

type Json = Record<string, unknown>

/** One request: its `response`, or null for "not found". */
async function ask(caller: Caller, endpoint: string, params: Record<string, string | number | undefined>): Promise<Json | null> {
  await withinAllowance()
  const query = new URLSearchParams({
    devid: caller.dev.devid,
    devpassword: caller.dev.devpassword,
    softname: 'pistonTV',
    output: 'json',
    ssid: caller.account.user,
    sspassword: caller.account.password
  })
  for (const [name, value] of Object.entries(params)) if (value !== undefined && value !== '') query.set(name, String(value))
  let status: number
  let body: string
  try {
    const res = await fetch(`${API}/${endpoint}.php?${query}`, { headers: { 'User-Agent': 'pistonTV' }, signal: AbortSignal.timeout(60_000) })
    status = res.status
    body = await res.text()
  } catch {
    // The reason may quote the address: left out.
    throw trouble('offline')
  }
  if (status !== 200) {
    const why = troubleFor(status, body)
    if (why !== 'none') throw trouble(why)
    // Counted here: an answer with nothing in it doesn't say.
    if (allowance) {
      allowance.today++
      allowance.missesToday++
    }
    return null
  }
  let response: Json | undefined
  try {
    response = (JSON.parse(body) as { response?: Json }).response
  } catch {
    // Cut short, or its text for "nothing found".
    if (/non trouv/i.test(body)) return null
  }
  if (!response) throw trouble('offline')
  const heard = parseAllowance(response.ssuser as Json | undefined)
  if (heard) {
    allowance = heard
    heardAt = Date.now()
  }
  return response
}

/** Signs in: the account's allowance, or a ScraperError saying what's wrong. */
export async function checkAccount(caller: Caller): Promise<Allowance> {
  const response = await ask(caller, 'ssuserInfos', {})
  const found = parseAllowance(response?.ssuser as Json | undefined)
  // An unknown name can come back as nobody rather than an error.
  if (!found?.user) throw trouble('login')
  return found
}

interface Named {
  region?: string
  langue?: string
  text?: string
}
export interface FoundMedia {
  type: string
  region?: string
  format: string
  size: number
  /** Holds both passwords: used once, in memory, never kept. */
  url: string
}
export interface FoundGame extends GameText {
  gameId: string
  systemId?: string
  /** Its name, and every region's. */
  name: string
  names: string[]
  /** The regions of the dump it was matched by. */
  regions: string[]
  media: FoundMedia[]
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
/** Its text without web codes, and without the French space before a colon. */
const plain = (text: unknown): string | undefined =>
  typeof text === 'string'
    ? text.replace(/&(amp|lt|gt|quot|apos|nbsp|#0?39);/g, (all, e: string) => (e.startsWith('#') ? "'" : (ENTITIES[e] ?? all))).replace(/ : /g, ': ').trim() || undefined
    : undefined
const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : [])
const textOf = (value: unknown): string | undefined => plain((value as Named | undefined)?.text)

function byRegion(all: Named[], regions: string[]): string | undefined {
  for (const region of regions) {
    const found = all.find((n) => n.region === region && plain(n.text))
    if (found) return plain(found.text)
  }
  return all.map((n) => plain(n.text)).find(Boolean)
}

/** ScreenScraper's hosts only, over https: where its answers may send a download. */
export function isScreenScraper(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url)
    return protocol === 'https:' && (hostname === 'screenscraper.fr' || hostname.endsWith('.screenscraper.fr'))
  } catch {
    return false
  }
}

/** A game as ScreenScraper describes it, in English and by `regions`; null for nothing, or for what isn't a game (a demo, a BIOS). */
export function parseGame(jeu: Json | undefined, regionsFor: (matched: string[]) => string[]): FoundGame | null {
  if (!jeu?.id || jeu.notgame === 'true' || jeu.notgame === true) return null
  const names = list<Named>(jeu.noms)
  const rom = jeu.rom as Json | undefined
  const regions = typeof rom?.romregions === 'string' ? rom.romregions.split(',').map((r) => r.trim()).filter(Boolean) : []
  const order = regionsFor(regions)
  const name = byRegion(names, order)
  if (!name || name.startsWith('ZZZ(notgame)')) return null
  const genres = list<{ principale?: string; noms?: Named[] }>(jeu.genres)
  const genre = genres.find((g) => g.principale === '1') ?? genres[0]
  const year = Number(byRegion(list<Named>(jeu.dates), order)?.slice(0, 4))
  const note = Number(textOf(jeu.note))
  const english = (all: Named[]): string | undefined => plain(all.find((n) => n.langue === 'en')?.text)
  return {
    gameId: String(jeu.id),
    systemId: (jeu.systeme as Json | undefined)?.id ? String((jeu.systeme as Json).id) : undefined,
    name,
    names: [...new Set(names.map((n) => plain(n.text)).filter((n): n is string => !!n))],
    regions,
    genre: mainGenre(english(list<Named>(genre?.noms))),
    year: year > 1970 && year < 2100 ? year : undefined,
    description: english(list<Named>(jeu.synopsis)),
    developer: textOf(jeu.developpeur),
    publisher: textOf(jeu.editeur),
    players: textOf(jeu.joueurs),
    // Out of 20.
    rating: note > 0 && note <= 20 ? note / 20 : undefined,
    media: list<Json>(jeu.medias)
      // Its publisher's and genre's pictures come in the same list.
      .filter((m) => (m.parent === undefined || m.parent === 'jeu') && typeof m.url === 'string' && isScreenScraper(m.url))
      .map((m) => ({ type: String(m.type), region: m.region ? String(m.region) : undefined, format: String(m.format ?? ''), size: count(m.size), url: String(m.url) }))
  }
}

export interface Rom {
  name: string
  size?: number
  crc?: string
  md5?: string
  sha1?: string
  /** A PlayStation 3's, 4's or Vita's title id. */
  serial?: string
  folder?: boolean
}

/** The game a file is, or null. */
export async function findByRom(caller: Caller, system: number, rom: Rom, regionsFor: (matched: string[]) => string[]): Promise<FoundGame | null> {
  const response = await ask(caller, 'jeuInfos', {
    systemeid: system,
    romtype: rom.folder ? 'dossier' : /\.(iso|chd|cue|rvz|cso|gdi|m3u)$/i.test(rom.name) ? 'iso' : 'rom',
    romnom: rom.name,
    romtaille: rom.size,
    crc: rom.crc,
    md5: rom.md5,
    sha1: rom.sha1,
    serialnum: rom.serial
  })
  return parseGame(response?.jeu as Json | undefined, regionsFor)
}

/** A game by its ScreenScraper number. */
export async function findById(caller: Caller, gameId: string, regionsFor: (matched: string[]) => string[]): Promise<FoundGame | null> {
  return parseGame((await ask(caller, 'jeuInfos', { gameid: gameId }))?.jeu as Json | undefined, regionsFor)
}

/** Up to 30 games a title might be, likeliest first. */
export async function findByTitle(caller: Caller, system: number, title: string, regionsFor: (matched: string[]) => string[]): Promise<FoundGame[]> {
  const response = await ask(caller, 'jeuRecherche', { systemeid: system, recherche: title })
  return list<Json>(response?.jeux).flatMap((jeu) => parseGame(jeu, regionsFor) ?? [])
}

const ROMAN: Record<string, string> = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10', xi: '11', xii: '12', xiii: '13' }

/** A title to compare by: "The Legend of Zelda: …" as "Legend of Zelda, The - …", and VII as 7. */
export function titleKey(title: string): string {
  return title
    .replace(/[([{][^)\]}]*[)\]}]/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/&/g, ' and ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && word !== 'the')
    .map((word, i) => (i ? (ROMAN[word] ?? word) : word))
    .join('')
}

/** The one with exactly this title, under any region's name: a near miss is usually another game ("Killzone 2"). */
export function sameTitle(found: FoundGame[], title: string): FoundGame | undefined {
  const wanted = titleKey(title)
  return wanted ? found.find((game) => game.names.some((name) => titleKey(name) === wanted)) : undefined
}

/** ScreenScraper's kinds of picture for each of ours, best first, and how big one needs to be. */
const TYPES: Record<Exclude<MediaKind, 'videos'>, { types: string[]; most: Record<string, string> }> = {
  covers: { types: ['box-2D'], most: { maxheight: '1200' } },
  fanart: { types: ['fanart'], most: { maxwidth: '1920' } },
  marquees: { types: ['wheel-hd', 'wheel'], most: { maxwidth: '1000' } },
  screenshots: { types: ['ss'], most: { maxwidth: '1280' } },
  titlescreens: { types: ['sstitle'], most: { maxwidth: '1280' } },
  physicalmedia: { types: ['support-2D'], most: { maxwidth: '800' } }
}
/** A picture under this is fetched as it is: resizing is work for their server. */
const BIG = 400 * 1024

/** The picture or clip of a kind to fetch, in the best region there is. */
export function pickMedia(game: FoundGame, kind: MediaKind, regions: string[], arcade = false): FoundMedia | undefined {
  // (video, not normalized, runs to 20 MB and up: left.)
  const types = kind === 'videos' ? ['video-normalized'] : kind === 'covers' && arcade ? ['box-2D', 'flyer'] : TYPES[kind].types
  for (const type of types) {
    const all = game.media.filter((m) => m.type === type)
    if (!all.length) continue
    return regions.map((region) => all.find((m) => m.region === region)).find(Boolean) ?? all[0]
  }
  return undefined
}

/** The clip's own address, for one fetched later than its game was looked up. */
export function clipMedia(caller: Caller, systemId: string, gameId: string): FoundMedia {
  const query = new URLSearchParams({
    devid: caller.dev.devid,
    devpassword: caller.dev.devpassword,
    softname: 'pistonTV',
    ssid: caller.account.user,
    sspassword: caller.account.password,
    systemeid: systemId,
    jeuid: gameId,
    media: 'video-normalized'
  })
  return { type: 'video-normalized', format: 'mp4', size: 0, url: `${API}/mediaVideoJeu.php?${query}` }
}

const MAX_BYTES = 60 * 1024 * 1024

/** What a file is by how it starts; null for its "NOMEDIA" and the like. */
export function mediaExtension(bytes: Uint8Array): 'png' | 'jpg' | 'gif' | 'webp' | 'mp4' | null {
  const head = Buffer.from(bytes.subarray(0, 12)).toString('latin1')
  if (head.startsWith('\x89PNG')) return 'png'
  if (head.startsWith('\xff\xd8\xff')) return 'jpg'
  if (head.startsWith('GIF8')) return 'gif'
  if (head.startsWith('RIFF') && head.slice(8) === 'WEBP') return 'webp'
  if (head.slice(4, 8) === 'ftyp') return 'mp4'
  return null
}

/** A picture's or clip's bytes; null when there turns out to be none. */
export async function fetchMedia(media: FoundMedia, kind: MediaKind): Promise<{ bytes: Buffer; ext: string } | null> {
  if (media.size > MAX_BYTES) return null
  await withinAllowance()
  const url = new URL(media.url)
  if (kind !== 'videos' && media.size > BIG) {
    for (const [name, value] of Object.entries(TYPES[kind].most)) url.searchParams.set(name, value)
    // Photographs, with no see-through parts: far smaller this way.
    if (kind === 'covers' || kind === 'fanart') url.searchParams.set('outputformat', 'jpg')
  }
  let status: number
  let bytes: Buffer
  try {
    // Downloads are held to a set speed (128 KB a second without an account): a clip takes its time.
    const res = await fetch(url, { headers: { 'User-Agent': 'pistonTV' }, signal: AbortSignal.timeout(kind === 'videos' ? 10 * 60_000 : 2 * 60_000) })
    status = res.status
    bytes = Buffer.from(await res.arrayBuffer())
  } catch {
    throw trouble('offline')
  }
  if (status !== 200) {
    const why = troubleFor(status, bytes.subarray(0, 400).toString('utf8'))
    if (why === 'none') return null
    throw trouble(why)
  }
  // A download is a lookup too; the next answer has the true count.
  if (allowance) allowance.today++
  const ext = mediaExtension(bytes)
  return ext && (ext === 'mp4') === (kind === 'videos') ? { bytes, ext } : null
}
