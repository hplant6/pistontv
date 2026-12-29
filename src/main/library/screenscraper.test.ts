import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateRawSync, crc32 } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const home = vi.hoisted(() => ({ dir: '' }))
vi.mock('electron', () => ({ app: { getPath: () => home.dir, isPackaged: false }, ipcMain: { handle: () => {} } }))
vi.mock('./screenscraperDev', () => ({ screenScraperDev: () => ({ devid: 'DEV-ID', devpassword: 'DEV-SECRET' }) }))
const library = vi.hoisted(() => ({ games: [] as unknown[], lists: undefined as unknown[] | undefined }))
vi.mock('./systems', () => ({ gamesOnTab: async (_config: unknown, tab: string) => (tab === 'custom:mine' ? [library.games[0]] : []), gamesByConsole: async () => library.lists ?? [{ id: 'genesis', label: 'Genesis', games: [...library.games] }] }))
const saved = vi.hoisted(() => ({ config: {} as Record<string, unknown> }))
vi.mock('../config', () => ({
  loadConfig: async () => saved.config,
  saveConfig: async (change: unknown) => void Object.assign(saved.config, typeof change === 'function' ? change(saved.config) : change)
}))
vi.mock('../history', () => ({ readFavorites: async () => [], readHistory: async () => ({}) }))

const PNG = Buffer.from('\x89PNG\r\n\x1a\n picture', 'latin1')
const MP4 = Buffer.from('\0\0\0\x18ftypmp42 clip', 'latin1')
const media = (type: string, region?: string, format = 'png') => ({ type, parent: 'jeu', url: `https://neoclone.screenscraper.fr/api2/mediaJeu.php?devid=DEV-ID&devpassword=DEV-SECRET&ssid=me&sspassword=MY-SECRET&media=${type}(${region ?? ''})`, region, format, size: '900' })
const SSUSER = { id: 'me', maxthreads: '1', requeststoday: '5', maxrequestsperday: '20000', maxrequestspermin: '3000', requestskotoday: '0', maxrequestskoperday: '2000' }
const SONIC = {
  id: '3',
  notgame: 'false',
  noms: [{ region: 'ss', text: 'Sonic The Hedgehog 2' }, { region: 'jp', text: 'Sonic 2 JP' }],
  systeme: { id: '1', text: 'Megadrive' },
  editeur: { text: 'SEGA' },
  developpeur: { text: 'Sonic Team' },
  joueurs: { text: '1-2' },
  note: { text: '16' },
  synopsis: [{ langue: 'fr', text: 'Un hérisson' }, { langue: 'en', text: 'Tails &amp; Sonic&#039;s race' }],
  dates: [{ region: 'jp', text: '1992-11-21' }, { region: 'us', text: '1993-01-02' }],
  genres: [{ principale: '0', noms: [{ langue: 'en', text: 'Action' }] }, { principale: '1', noms: [{ langue: 'en', text: 'Platform' }] }],
  rom: { romregions: 'wor' },
  medias: [media('box-2D', 'jp'), media('box-2D', 'us'), media('wheel-hd', 'wor'), media('ss', 'wor'), media('fanart'), media('support-2D', 'eu'), media('video-normalized', undefined, 'mp4'), { ...media('box-2D', 'us'), parent: 'editeur' }, { ...media('sstitle'), url: 'https://elsewhere.example/steal' }]
}

let asked: URL[] = []
let answer: (url: URL) => Response
const json = (response: object): Response => new Response(JSON.stringify({ response: { ssuser: SSUSER, ...response } }))
const usual = (url: URL): Response => {
  if (url.pathname.endsWith('ssuserInfos.php')) return json({})
  if (url.pathname.endsWith('mediaVideoJeu.php')) return new Response(MP4)
  if (url.pathname.endsWith('mediaJeu.php')) return new Response(PNG)
  if (url.pathname.endsWith('jeuInfos.php')) return url.searchParams.get('romnom')?.startsWith('Sonic') || url.searchParams.get('gameid') === '3' ? json({ jeu: SONIC }) : new Response('Erreur : Rom/Iso/Dossier non trouvée !', { status: 404 })
  return json({ jeux: [{}] })
}

const game = (name: string, title = name) => ({ id: `genesis:${name}.md`, title, platform: 'genesis', artKey: `genesis:${title}`, path: join(home.dir, 'roms', `${name}.md`) })
let sonic: ReturnType<typeof game>
const errors: string[] = []

beforeEach(async () => {
  vi.resetModules()
  home.dir = await mkdtemp(join(tmpdir(), 'pistontv-ss-'))
  process.env.STEAMTV_SCREENSCRAPER = join(home.dir, 'store')
  process.env.STEAMTV_ESDE_HOME = join(home.dir, 'no-es-de')
  await mkdir(join(home.dir, 'roms'))
  sonic = game('Sonic The Hedgehog 2 (USA)', 'Sonic The Hedgehog 2')
  await writeFile(sonic.path, 'sega')
  saved.config = {}
  library.games = [sonic]
  library.lists = undefined
  asked = []
  answer = usual
  vi.stubGlobal('fetch', async (url: string | URL) => {
    asked.push(new URL(url))
    return answer(new URL(url))
  })
  errors.length = 0
  vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args.join(' ')))
})
afterEach(async () => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  delete process.env.STEAMTV_SCREENSCRAPER
  delete process.env.STEAMTV_ESDE_HOME
  await rm(home.dir, { recursive: true, force: true })
})

const done = async () => {
  const { scraperStatus } = await import('./screenscraper')
  await vi.waitFor(async () => expect((await scraperStatus()).working).toBe(false), { timeout: 4000 })
  return scraperStatus()
}
/** Signs in and presses Start. */
const begin = async () => {
  const { signIn, setScraperOn } = await import('./screenscraper')
  await signIn('me', 'MY-SECRET')
  await setScraperOn(true)
}
const lookups = (): URL[] => asked.filter((url) => !url.pathname.endsWith('ssuserInfos.php'))
const everything = async (dir: string): Promise<string> => {
  const files = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  return (await Promise.all(files.filter((f) => f.isFile()).map((f) => readFile(join(f.parentPath, f.name), 'latin1')))).join('\n')
}

describe('ScreenScraper', () => {
  it('signs in, gets each game’s details and pictures, and shows them where ES-DE’s would', async () => {
    await begin()
    expect(await done()).toMatchObject({ user: 'me', done: 1, total: 1, found: 1, trouble: null })
    const { gameMedia, gameText, gameFacts, hasEsdeData } = await import('./esde')
    expect(await gameText(sonic)).toEqual({ genre: 'Platform', year: 1993, description: "Tails & Sonic's race", developer: 'Sonic Team', publisher: 'SEGA', players: '1-2', rating: 0.8 })
    expect((await gameFacts('genesis', [sonic])).get(sonic.id)).toEqual({ genre: 'Platform', year: 1993 })
    const files = await gameMedia(sonic, ['covers', 'marquees', 'screenshots', 'fanart', 'physicalmedia', 'titlescreens', 'videos'])
    // (No clip until they're switched on; the title screen's address wasn't ScreenScraper's.)
    expect(Object.keys(files).sort()).toEqual(['covers', 'fanart', 'marquees', 'physicalmedia', 'screenshots'])
    expect(asked.some((url) => url.hostname === 'elsewhere.example')).toBe(false)
    // The American box, for a file marked (USA).
    expect(asked.filter((url) => url.searchParams.get('media')?.startsWith('box-2D')).map((url) => url.searchParams.get('media'))).toEqual(['box-2D(us)'])
    expect(await hasEsdeData()).toBe(true)
  })

  it('keeps no password with what it fetched, nor in its errors', async () => {
    const { signIn } = await import('./screenscraper')
    await begin()
    await done()
    expect(await everything(join(home.dir, 'store'))).not.toMatch(/SECRET|DEV-ID|https?:/)
    answer = () => {
      throw new TypeError(`Failed to fetch https://api.screenscraper.fr/?devpassword=DEV-SECRET&sspassword=MY-SECRET`)
    }
    await expect(signIn('me', 'MY-SECRET')).rejects.toThrow('ScreenScraper didn’t answer.')
    expect(errors.join('\n')).not.toMatch(/SECRET/)
  })

  it('looks each game up once, a game it doesn’t know too', async () => {
    library.games = [sonic, game('Homebrew Thing')]
    const { scrapeLibrary } = await import('./screenscraper')
    await begin()
    expect(await done()).toMatchObject({ done: 2, found: 1 })
    const before = asked.length
    scrapeLibrary(true)
    await done()
    expect(asked.length).toBe(before)
    const { forgetScraped } = await import('./screenscraperStore')
    await forgetScraped(sonic.id, 'genesis')
    const { gameMedia } = await import('./esde')
    expect(await gameMedia(sonic)).toEqual({})
  })

  it('fetches clips once they’re switched on, without looking the game up again', async () => {
    const { setScraperOn, setScraperOptions } = await import('./screenscraper')
    await begin()
    await done()
    asked = []
    await setScraperOptions({ items: ['details', 'covers', 'videos'] })
    await setScraperOn(true)
    await done()
    expect(asked.filter((url) => url.pathname.endsWith('jeuInfos.php'))).toEqual([])
    const { gameMedia } = await import('./esde')
    expect((await gameMedia(sonic, ['videos'])).videos).toMatch(/\.mp4$/)
  })

  it('fetches nothing until it’s started, nor after it’s stopped', async () => {
    const { signIn, setScraperOn, scrapeLibrary, scraperStatus } = await import('./screenscraper')
    await signIn('me', 'x')
    scrapeLibrary(true)
    expect(await done()).toMatchObject({ on: false, working: false })
    expect(lookups()).toEqual([])
    library.games = [sonic, game('Sonic 3'), game('Sonic CD')]
    let release = (): void => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    vi.stubGlobal('fetch', async (url: string | URL) => {
      asked.push(new URL(url))
      if (String(url).includes('jeuInfos')) await held
      return answer(new URL(url))
    })
    await setScraperOn(true)
    await vi.waitFor(() => expect(lookups()).toHaveLength(1))
    expect(await setScraperOn(false)).toMatchObject({ on: false, working: false })
    release()
    await new Promise((resolve) => setTimeout(resolve, 100))
    // The game it was on is finished and kept; the others aren't asked for, now or the next time the library's gone through.
    expect(lookups().filter((url) => url.pathname.endsWith('jeuInfos.php'))).toHaveLength(1)
    expect(await scraperStatus()).toMatchObject({ on: false, done: 0, total: 0 })
    const before = asked.length
    scrapeLibrary(true)
    await done()
    expect(asked.length).toBe(before)
    const { gameText } = await import('./esde')
    expect((await gameText(sonic))?.year).toBe(1993)
  })

  it('scrapes by itself once that’s switched on, and once through when it’s started by hand', async () => {
    const { signIn, setScraperAuto, setScraperOn, scrapeLibrary } = await import('./screenscraper')
    await signIn('me', 'x')
    await setScraperOn(true)
    // Started by hand: over once it's been through, so a new game waits.
    expect(await done()).toMatchObject({ auto: false, on: false, done: 1 })
    library.games = [sonic, game('Sonic 3')]
    asked = []
    scrapeLibrary(true)
    await done()
    expect(asked).toEqual([])
    // By itself: that one now, and the next as it's added.
    await setScraperAuto(true)
    expect(await done()).toMatchObject({ auto: true, on: true, done: 1 })
    library.games = [sonic, game('Sonic 3'), game('Sonic CD')]
    scrapeLibrary(true)
    expect(await done()).toMatchObject({ auto: true, on: true, done: 1 })
    expect(await setScraperAuto(false)).toMatchObject({ auto: false, on: false })
    library.games = [game('Sonic Spinball')]
    asked = []
    scrapeLibrary(true)
    await done()
    expect(asked).toEqual([])
  })

  it('carries on with a run pistonTV was closed in the middle of', async () => {
    saved.config = { screenScraper: { user: 'me', password: 'x', on: true } }
    const { refreshAllowance } = await import('./screenscraper')
    expect(await refreshAllowance()).toMatchObject({ on: true, working: true })
    expect(await done()).toMatchObject({ on: false, found: 1 })
  })

  it('scrapes one tab, whichever consoles are chosen, and nothing else', async () => {
    const other = game('Sonic Spinball (USA)')
    await writeFile(other.path, 'spin')
    library.games = [sonic, other]
    const { signIn, setScraperOn, setScraperOptions, scrapePlan, scraperStatus } = await import('./screenscraper')
    await signIn('me', 'MY-SECRET')
    await setScraperOptions({ consoles: [] })
    expect(await scrapePlan()).toMatchObject({ games: 0 })
    expect(await scrapePlan('custom:mine')).toMatchObject({ games: 1 })
    expect(await setScraperOn(true, 'custom:mine')).toMatchObject({ on: true, tab: 'custom:mine' })
    expect(await done()).toMatchObject({ total: 1, found: 1 })
    await vi.waitFor(async () => expect(await scraperStatus()).toMatchObject({ on: false, tab: null, consoles: [] }))
    expect(await scrapePlan('custom:mine')).toMatchObject({ games: 0 })
  })

  it('goes back to scraping by itself after one tab, done or stopped', async () => {
    const other = game('Sonic Spinball (USA)')
    await writeFile(other.path, 'spin')
    library.games = [sonic, other]
    saved.config = { screenScraper: { user: 'me', password: 'x', auto: true, on: true, tab: 'custom:mine' } }
    const { scrapeLibrary, scraperStatus, scrapePlan, setScraperOn } = await import('./screenscraper')
    scrapeLibrary(true)
    await vi.waitFor(async () => expect((await scrapePlan()).games).toBe(0), { timeout: 4000 })
    expect(await scraperStatus()).toMatchObject({ auto: true, tab: null })
    await done()
    await setScraperOn(true, 'custom:mine')
    expect(await setScraperOn(false)).toMatchObject({ auto: true, on: true, tab: null })
    await done()
    expect(await setScraperOn(false)).toMatchObject({ auto: false, on: false })
  })

  it('gets only what’s chosen, and later only what’s been added', async () => {
    const { signIn, setScraperOn, setScraperOptions, scrapePlan } = await import('./screenscraper')
    await signIn('me', 'x')
    await setScraperOptions({ items: ['rating', 'covers'] })
    expect(await scrapePlan()).toMatchObject({ games: 1, lookups: 2 })
    await setScraperOn(true)
    await done()
    expect(lookups().map((url) => url.searchParams.get('media') ?? 'game')).toEqual(['game', 'box-2D(us)'])
    const { gameText } = await import('./esde')
    expect(await gameText(sonic)).toEqual({ rating: 0.8 })
    expect(await scrapePlan()).toMatchObject({ games: 0, lookups: 0 })
    asked = []
    await setScraperOptions({ items: ['details', 'rating', 'covers', 'marquees'] })
    await setScraperOn(true)
    expect(await done()).toMatchObject({ found: 1 })
    expect(lookups().map((url) => url.searchParams.get('media') ?? url.searchParams.get('gameid'))).toEqual(['3', 'wheel-hd(wor)'])
    const { gameMedia } = await import('./esde')
    expect(Object.keys(await gameMedia(sonic)).sort()).toEqual(['covers', 'marquees'])
    expect((await gameText(sonic))?.year).toBe(1993)
  })

  it('goes through only the consoles chosen', async () => {
    const other = { ...game('Sonic 3'), id: 'snes:Sonic 3', platform: 'snes' }
    library.lists = [{ id: 'genesis', label: 'Genesis', games: [sonic] }, { id: 'snes', label: 'SNES', games: [other] }]
    const { signIn, setScraperOn, setScraperOptions, scrapePlan } = await import('./screenscraper')
    await signIn('me', 'x')
    await setScraperOptions({ consoles: ['snes'] })
    expect(await scrapePlan()).toEqual({ consoles: [{ id: 'genesis', label: 'Genesis', games: 1, left: 1 }, { id: 'snes', label: 'SNES', games: 1, left: 1 }], games: 1, lookups: 7 })
    await setScraperOn(true)
    expect(await done()).toMatchObject({ done: 1, total: 1, consoles: ['snes'] })
    expect(lookups().filter((url) => url.pathname.endsWith('jeuInfos.php')).map((url) => url.searchParams.get('systemeid'))).toEqual(['4'])
    await setScraperOptions({ consoles: [] })
    expect(await scrapePlan()).toMatchObject({ games: 0, lookups: 0 })
  })

  it('says when the name or password is wrong, and keeps neither', async () => {
    answer = () => new Response('Erreur de login : Vérifier les identifiants utilisateurs !', { status: 403 })
    const { signIn } = await import('./screenscraper')
    await expect(signIn('me', 'nope')).rejects.toThrow('ScreenScraper doesn’t know that name and password.')
    expect(saved.config.screenScraper).toBeUndefined()
  })

  it('stops for the day when its lookups are used up, and isn’t asked again by opening a tab', async () => {
    library.games = [sonic, game('Sonic 3')]
    answer = (url) => (url.pathname.endsWith('jeuInfos.php') ? new Response('Votre quota', { status: 430 }) : usual(url))
    const { scrapeLibrary } = await import('./screenscraper')
    await begin()
    expect(await done()).toMatchObject({ trouble: 'quota', done: 0, total: 2 })
    const before = asked.length
    scrapeLibrary()
    await done()
    expect(asked.length).toBe(before)
  })

  it('lets a game be matched by hand, ahead of what was there', async () => {
    library.games = []
    const odd = game('hack')
    const { chooseMatch, matchOf } = await import('./screenscraper')
    await begin()
    await done()
    await chooseMatch(odd, '3')
    expect(await matchOf(odd)).toEqual({ offered: true, name: 'Sonic The Hedgehog 2', none: false })
    await chooseMatch(odd, null)
    expect(await matchOf(odd)).toMatchObject({ none: true })
    const { gameMedia, gameText } = await import('./esde')
    expect(await gameMedia(odd)).toEqual({})
    expect(await gameText(odd)).toBeUndefined()
  })

  it('knows a file by its checksum, a zipped one by what’s inside', async () => {
    const { romOf } = await import('./screenscraper')
    expect(await romOf(sonic)).toMatchObject({ name: 'Sonic The Hedgehog 2 (USA).md', size: 4, crc: crc32('sega').toString(16).toUpperCase().padStart(8, '0'), md5: expect.stringMatching(/^[0-9A-F]{32}$/) })
    const data = Buffer.from('a cartridge')
    const packed = deflateRawSync(data)
    const name = Buffer.from('Game.md')
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(name.length, 26)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt32LE(crc32(data), 16)
    entry.writeUInt32LE(packed.length, 20)
    entry.writeUInt32LE(data.length, 24)
    entry.writeUInt16LE(name.length, 28)
    const end = Buffer.alloc(22)
    end.writeUInt32LE(0x06054b50, 0)
    end.writeUInt16LE(1, 10)
    end.writeUInt32LE(entry.length + name.length, 12)
    end.writeUInt32LE(local.length + name.length + packed.length, 16)
    const path = join(home.dir, 'roms', 'Game (USA).zip')
    await writeFile(path, Buffer.concat([local, name, packed, entry, name, end]))
    expect(await romOf({ ...sonic, path })).toEqual({ name: 'Game (USA).zip', size: data.length, crc: crc32(data).toString(16).toUpperCase().padStart(8, '0') })
    expect(await romOf({ id: 'ps3:BLUS30443', platform: 'ps3', title: 'Demon’s Souls', path: undefined })).toEqual({ name: 'Demon’s Souls', serial: 'BLUS30443' })
  })

  describe('Storage', () => {
    const picture = async (kind: string): Promise<string[]> => readdir(join(home.dir, 'store', 'media', 'genesis', kind)).catch(() => [])
    const other = { ...game('Sonic Spinball'), title: 'Sonic Spinball' }
    beforeEach(() => {
      library.games = [sonic, other]
    })

    it('says how much room each kind takes, by console, and for one tab', async () => {
      await begin()
      await done()
      const { scrapedStorage } = await import('./scrapedStorage')
      const all = await scrapedStorage()
      expect(all.kinds.map(({ kind }) => kind).sort()).toEqual(['covers', 'fanart', 'marquees', 'physicalmedia', 'screenshots'])
      expect(all.kinds.find(({ kind }) => kind === 'fanart')).toMatchObject({ files: 2, bytes: 2 * PNG.length, removed: 0, shrink: { files: 2 } })
      expect(all.consoles).toMatchObject([{ id: 'genesis', label: 'Genesis', platforms: ['genesis'] }])
      expect(all.free).toBeGreaterThan(0)
      expect((await scrapedStorage('custom:mine')).kinds.find(({ kind }) => kind === 'fanart')).toMatchObject({ files: 1 })
    })

    it('deletes a kind everywhere, switches it off, and leaves the rest', async () => {
      await begin()
      await done()
      const { removeScraped, setScraperOn, setScraperOptions, scrapePlan } = await import('./screenscraper')
      const { gameMedia, gameText } = await import('./esde')
      const status = await removeScraped(['fanart'], {})
      expect(status.items).not.toContain('fanart')
      expect(await picture('fanart')).toEqual([])
      expect(await picture('covers')).toHaveLength(2)
      expect(Object.keys(await gameMedia(sonic, ['covers', 'fanart']))).toEqual(['covers'])
      expect((await gameText(sonic))?.description).toBeTruthy()
      asked = []
      await setScraperOn(true)
      await done()
      expect(lookups()).toEqual([])
      // Switched on again, it's wanted again.
      await setScraperOptions({ items: [...status.items, 'fanart'] })
      expect(await scrapePlan()).toMatchObject({ games: 2, lookups: 4 })
    })

    it('deletes for one console or tab and doesn’t fetch it again until asked', async () => {
      await begin()
      await done()
      const { getScrapedAgain, removeScraped, scrapePlan, setScraperOptions } = await import('./screenscraper')
      const { scrapedStorage } = await import('./scrapedStorage')
      expect((await removeScraped(['fanart', 'covers'], { tab: 'custom:mine' })).items).toContain('fanart')
      expect(await picture('fanart')).toHaveLength(1)
      expect(await scrapePlan()).toMatchObject({ games: 0 })
      const items = (await setScraperOptions({ items: ['details', 'covers'] })).items
      await setScraperOptions({ items: [...items, 'fanart'] })
      expect(await scrapePlan()).toMatchObject({ games: 0 })
      expect((await scrapedStorage('custom:mine')).kinds.find(({ kind }) => kind === 'fanart')).toMatchObject({ files: 0, removed: 1 })
      asked = []
      await getScrapedAgain(['fanart'], { tab: 'custom:mine' }, 'custom:mine')
      await done()
      expect(lookups()).toHaveLength(2)
      expect(await picture('fanart')).toHaveLength(2)
      expect(await picture('covers')).toHaveLength(1)
    })

    it('clears a console’s folder whole, and never touches another’s', async () => {
      await begin()
      await done()
      await mkdir(join(home.dir, 'store', 'media', 'snes', 'fanart'), { recursive: true })
      await writeFile(join(home.dir, 'store', 'media', 'snes', 'fanart', 'left.png'), PNG)
      await writeFile(join(home.dir, 'store', 'media', 'genesis', 'fanart', 'half.png.tmp'), PNG)
      const { removeScraped } = await import('./screenscraper')
      const { scrapedStorage } = await import('./scrapedStorage')
      await removeScraped(['fanart'], { platforms: ['genesis', '../../roms'] })
      expect(await picture('fanart')).toEqual([])
      expect((await scrapedStorage()).consoles.map(({ id }) => id).sort()).toEqual(['genesis', 'snes'])
      expect(await readFile(sonic.path, 'utf8')).toBe('sega')
      await removeScraped(['fanart'], { platforms: [] })
      expect((await scrapedStorage()).kinds.find(({ kind }) => kind === 'fanart')).toMatchObject({ files: 1 })
    })

    it('shrinks large fanart, keeping every picture and leaving what can’t be', async () => {
      await begin()
      await done()
      const { shrinkScraped } = await import('./screenscraper')
      const { scrapedStorage } = await import('./scrapedStorage')
      const { gameMedia } = await import('./esde')
      const JPG = Buffer.from('\xff\xd8\xff', 'latin1')
      expect(await shrinkScraped({}, () => null)).toEqual({ files: 0, bytes: 0 })
      expect((await picture('fanart')).every((name) => name.endsWith('.png'))).toBe(true)
      // One tab's first, then the rest.
      expect(await shrinkScraped({ tab: 'custom:mine' }, () => JPG)).toEqual({ files: 1, bytes: PNG.length - JPG.length })
      expect((await picture('fanart')).map((name) => name.slice(-4)).sort()).toEqual(['.jpg', '.png'])
      const shown = (await gameMedia(sonic, ['fanart'])).fanart!
      expect(await readFile(shown)).toEqual(JPG)
      expect((await scrapedStorage()).kinds.find(({ kind }) => kind === 'fanart')).toMatchObject({ files: 2, removed: 0, shrink: { files: 1 } })
      await shrinkScraped({}, () => JPG)
      expect((await picture('fanart')).every((name) => name.endsWith('.jpg'))).toBe(true)
      expect((await scrapedStorage()).kinds.find(({ kind }) => kind === 'fanart')!.shrink).toBeUndefined()
      expect(await picture('covers')).toHaveLength(2)
      // Nothing's fetched again for it.
      const { scrapePlan } = await import('./screenscraper')
      expect(await scrapePlan()).toMatchObject({ games: 0 })
    })

    it('keeps a picture that was deleted while it was being shrunk deleted', async () => {
      await begin()
      await done()
      const { removeScraped, shrinkScraped } = await import('./screenscraper')
      await Promise.all([shrinkScraped({}, () => Buffer.from('\xff\xd8\xff', 'latin1')), removeScraped(['fanart'], {})])
      expect(await picture('fanart')).toEqual([])
    })

    it('waits for the game in hand, so it can’t bring back what was deleted', async () => {
      await begin()
      await done()
      const { removeScraped, setScraperAuto, setScraperOptions } = await import('./screenscraper')
      const { gameMedia } = await import('./esde')
      let release = (): void => {}
      const held = new Promise<void>((resolve) => (release = resolve))
      const real = globalThis.fetch
      vi.stubGlobal('fetch', async (url: string | URL) => {
        if (String(url).includes('mediaVideoJeu')) await held
        return real(url)
      })
      await setScraperOptions({ items: ['details', 'videos'] })
      asked = []
      await setScraperAuto(true)
      await new Promise((resolve) => setTimeout(resolve, 100))
      let over = false
      const removing = removeScraped(['fanart'], {}).then(() => (over = true))
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(over).toBe(false)
      release()
      await removing
      await done()
      expect(await gameMedia(sonic, ['fanart'])).toEqual({})
      expect(await picture('fanart')).toEqual([])
      expect(await picture('videos')).toHaveLength(2)
    })
  })

  it('takes only the same title from a search', async () => {
    const { titleKey } = await import('./screenscraperApi')
    expect(titleKey('The Legend of Zelda: Breath of the Wild')).toBe(titleKey('Legend of Zelda, The - Breath of the Wild'))
    expect(titleKey('Final Fantasy VII (USA)')).toBe(titleKey('Final Fantasy 7'))
    expect(titleKey('Killzone')).not.toBe(titleKey('Killzone 2'))
  })

  it('knows how many lookups are left today, counting downloads, and forgets them at midnight in France', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 28, 20, 0) })
    try {
      const { signIn, setScraperOn, refreshAllowance, scraperStatus } = await import('./screenscraper')
      await signIn('me', 'x')
      await done()
      expect(await scraperStatus()).toMatchObject({ today: 5, perDay: 20000, resetsAt: Date.UTC(2026, 11, 28, 23, 0) })
      await setScraperOn(true)
      await done()
      // The count as the game's own answer gave it, and its five pictures.
      expect(await scraperStatus()).toMatchObject({ today: 10 })
      asked = []
      await refreshAllowance()
      expect(asked).toEqual([])
      vi.setSystemTime(Date.UTC(2026, 11, 28, 23, 1))
      expect((await scraperStatus()).perDay).toBeUndefined()
      expect(await refreshAllowance()).toMatchObject({ today: 5, perDay: 20000 })
      expect(asked).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('waits for midnight in France when the day’s lookups are gone', async () => {
    const { nextDay } = await import('./screenscraper')
    const at = Date.UTC(2026, 11, 28, 22, 30)
    expect(new Date(nextDay(at)).toISOString()).toBe('2026-12-28T23:10:00.000Z')
  })
})
