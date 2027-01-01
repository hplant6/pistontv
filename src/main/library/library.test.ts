import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { deflateSync, gzipSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { launchUrl, shortcutGameId } from '../launch'

// pistonTV's own launch history and play time live in ~/.local/share/steamtv: on a machine that has run
// pistonTV (Henry's PC, the box) they list real apps and games. The tests start from none.
vi.mock('../history', async (actual) => ({
  ...(await actual<typeof import('../history')>()),
  readHistory: async () => ({}),
  readPlaytime: async () => ({})
}))
import { collectionGames, isSupported, readCollections } from './collections'
import { loadRecents, pickRecent, toRecentItem } from './recents'
import { loadSteamTab } from './steamTab'
import { placesOf, withFresh, withItems, withMoved, withNew, withRemade, withShowOn, withToggled } from '../playlists'
import { due, FRESH_MS } from '../playlistFresh'
import { gameTab, newPlaylistPlace, playlistPlacesLabel, playlistTakes } from '../../shared/tabs'
import { scanDreamcast } from './dreamcast'
import { dreamcastContent } from './dreamcastTab'
import { parseEmuDeckSettings, shortcutAppId } from './emudeck'
import { scanGameCube } from './gamecube'
import { cleanPs3Title, parseSfo, scanPs3 } from './ps3'
import { rpcs3Args } from './ps3Tab'
import { cleanTitle, scanSwitch } from './switch'
import { normalizeName } from './steamgriddb'
import { cleanXbox360Title, scanXbox360 } from './xbox360'
import { activeUserDir, playedShortcuts, playedSteamGames, type Played } from './steam'
import { parseWpctlVolume } from '../volume'
import { assignButton, DEFAULT_CONTROLS, resolveControls } from '../../shared/controls'
import { gbaGames, loadGbaGames, mgbaCommand } from './gbaTab'
import { loadLynxGames, lynxCommand } from './lynxTab'
import { loadNdsGames, melondsCommand } from './ndsTab'
import { loadAtari7800Games, prosystemCommand } from './atari7800Tab'
import { loadPico8Games, pico8Command, pico8Games } from './pico8Tab'
import { loadWasm4Games, wasm4Command } from './wasm4Tab'
import { loadNgageGames, eka2l1Command } from './ngageTab'
import { loadCdIGames, cdiCommand } from './cdimono1Tab'
import { loadColecoVisionGames, colecoCommand } from './colecovisionTab'
import { loadIntellivisionGames, intellivisionCommand } from './intellivisionTab'
import { loadOdyssey2Games, odyssey2Command } from './odyssey2Tab'
import { loadGameAndWatchGames, gameandwatchCommand } from './gameandwatchTab'
import { loadPokeMiniGames, pokeminiCommand } from './pokeminiTab'
import { loadMegaDuckGames, megaduckCommand } from './megaduckTab'
import { loadSupervisionGames, supervisionCommand } from './supervisionTab'
import { loadAtari2600Games, stellaCommand } from './atari2600Tab'
import { loadVirtualBoyGames, beetleVbCommand } from './virtualboyTab'
import { loadNgpcGames, beetleNgpCommand } from './ngpcTab'
import { loadNgpGames } from './ngpTab'
import { beetleWswanCommand, loadWonderSwanGames } from './wonderswanTab'
import { atomCommand, atomDiskStart, atomTape } from './atom'
import { palmCommand } from './palm'
import { ruffleCommand } from './flash'
import { sisProgram, symbianCommand } from './symbian'
import { cap32Command, loadGx4000Games, setCap32Options } from './gx4000Tab'
import { loadSwitch2Games } from './switch2Tab'
import { pico8Path, switch2Path } from './emulators'
import { azaharCommand, loadN3dsGames } from './n3dsTab'
import { gameGearCommand, loadGameGearGames } from './gamegearTab'
import { loadThreeDoGames, threeDoCommand } from './threedoTab'
import { loadAmigaCd32Games, puaeCommand } from './amigacd32Tab'
import { amigaContent, loadAmigaGames } from './amigaTab'
import { loadVectrexGames, vecxCommand } from './vectrexTab'
import { c64Content, loadC64Games, viceCommand } from './c64Tab'
import { dosContent, loadDosGames, dosboxCommand } from './dosTab'
import { loadFamicomGames, loadFdsGames } from './famicomTab'
import { blueMsxCommand, setTurboRMachine } from './msx'
import { orderDisks, px68kCommand, x68000Content } from './x68000'
import { atari800Command } from './atari800'
import { np2kaiCommand, quasi88Command } from './nec'
import { appleWinCommand, fuseCommand, hatariCommand } from './homeComputers'
import { hypseusCommand, tableTitle, typexCommand, vpinballCommand } from './arcadeMachines'
import { a5200Command, adamCommand, arcadiaCommand, archimedesCommand, arduboyCommand, astrocadeCommand, bbcMicroCommand, ccdToCue, cdtvCommand, channelfCommand, crvisionCommand, dragon32Command, dragonTapeCommand, gamateCommand, gamecomCommand, gmasterCommand, jaguarCdCommand, laserActiveCommand, motoCommand, oricCommand, petCommand, pocketstationCommand, pv1000Command, scvCommand, sgxCommand, supracanCommand, ti99Command, tic80Command, trs80Command, vmuCommand, vsmileCommand, xplus4Command, xvicCommand, zx81Command } from './cartridges'
import { a2rImage } from './a2r'
import type { DiscGame } from './discs'
import { iigsCommand, miniVmacCommand } from './apples'
import { regionalCommand, regionalGames, regionalPlatform, loadRegionalGames } from './regionalTab'
import { mesenCommand } from './nesTab'
import { loadSegaCdGames, segaCdCommand } from './segacdTab'
import { pceCommand, tg16Games } from './tg16Tab'
import { loadMasterSystemGames, masterSystemCommand } from './mastersystemTab'
import { jaguarCommand, loadJaguarGames } from './jaguarTab'
import { loadPs4Games, shadps4Command } from './ps4Tab'
import { vitaPrefPath } from './vita'
import { loadVitaGames, vita3kCommand } from './vitaTab'
import { gameBoyCommand, gbcGames, gbGames, loadGbGames } from './gameboyTab'
import { arcadeCommand, arcadeCoreChoices, arcadeGames, arcadeTitle } from './arcade'
import type { Config } from '../config'
import { dumpName } from './discs'
import { libretroAvailable, libretroCover, libretroCovers, thumbnailName } from './libretroThumbnails'
import { customAppFor, customApps } from '../customApps'
import { appState, webShortcuts } from '../appSetup'
import { searchPlaces } from '../location'
import { connectedFamily, controllerFamily, isSwitchOff } from '../../shared/controllers'
import { buttonName } from '../../shared/controls'
import { parseSleepBlocker } from '../power'
import { exifDate } from '../screensaver'
import { deviceKind, parseDevices } from '../bluetooth'
import { parseNetworks, terseFields } from '../wifi'
import { controllersIn, hasKey, remoteKeyboards } from '../remoteKeys'
import { childObject, childString, dumpBinaryVdf, parseBinaryVdf, parseTextVdf, type VdfObject } from './vdf'
import { loadConsoleTab } from './systems'

// Builds binary VDF the way Steam writes shortcuts.vdf.
type Bin = { [key: string]: string | number | Bin }
function binaryVdf(obj: Bin): Buffer {
  const parts: Buffer[] = []
  for (const [key, value] of Object.entries(obj)) {
    const k = Buffer.from(`${key}\0`)
    if (typeof value === 'string') parts.push(Buffer.from([1]), k, Buffer.from(`${value}\0`))
    else if (typeof value === 'number') {
      const n = Buffer.alloc(4)
      n.writeUInt32LE(value)
      parts.push(Buffer.from([2]), k, n)
    } else parts.push(Buffer.from([0]), k, binaryVdf(value))
  }
  parts.push(Buffer.from([8]))
  return Buffer.concat(parts)
}

const DAY = 86400
const NOW = Date.UTC(2026, 9, 14, 12) // 2026-10-14
const now = NOW / 1000

async function fakeSteam(): Promise<{ root: string; user: string }> {
  const root = await mkdtemp(join(tmpdir(), 'steamtv-'))
  const user = join(root, 'userdata', '123')
  await mkdir(join(user, 'config', 'grid'), { recursive: true })
  await mkdir(join(root, 'steamapps'), { recursive: true })

  const manifest = (id: string, name: string): Promise<void> =>
    writeFile(join(root, 'steamapps', `appmanifest_${id}.acf`), `"AppState"\n{\n\t"appid"\t\t"${id}"\n\t"name"\t\t"${name}"\n}\n`)
  await manifest('10', 'Dead Island 2')
  await manifest('20', 'Proton 9.0')
  await manifest('30', 'Old Game')

  await writeFile(
    join(user, 'config', 'localconfig.vdf'),
    `"UserLocalConfigStore"
{
	"Software"
	{
		"Valve"
		{
			"Steam"
			{
				"apps"
				{
					"10"	{ "LastPlayed"	"${now - DAY}"	"Playtime"	"754" }
					"20"	{ "LastPlayed"	"${now - DAY}" }
					"30"	{ "LastPlayed"	"${now - 90 * DAY}" }
					"40"	{ "LastPlayed"	"${now - DAY}" }
					"-294967296"	{ "Playtime"	"95" }
				}
			}
		}
	}
}
`
  )

  // Newer games keep art in hashed subfolders.
  await mkdir(join(root, 'appcache', 'librarycache', '10', 'abc123'), { recursive: true })
  await writeFile(join(root, 'appcache', 'librarycache', '10', 'abc123', 'library_600x900.jpg'), '')

  await writeFile(
    join(user, 'config', 'shortcuts.vdf'),
    binaryVdf({
      shortcuts: {
        '0': { appid: 111, AppName: 'Emby Theater', Exe: '"/usr/bin/emby"', LastPlayTime: now - 2 * DAY },
        '1': { appid: 222, AppName: 'steamtv', Exe: '"/home/deck/Applications/steamtv.AppImage"', LastPlayTime: now },
        '2': { appid: 333, appname: 'EmulationStationDE', exe: '"/x/es-de.sh"', LastPlayTime: now },
        '3': { appid: 444, AppName: 'The Witcher 3', Exe: '"/games/witcher3"', LastPlayTime: now - 3 * DAY },
        '4': { appid: 555, AppName: 'Never Played', Exe: '"/x"', LastPlayTime: 0 },
        // Steam files a shortcut's play time under its id as a signed 32-bit number.
        '5': { appid: 4000000000, AppName: 'Hades', Exe: '"/games/hades"', LastPlayTime: now - 4 * DAY }
      }
    })
  )
  await writeFile(join(user, 'config', 'grid', '444p.png'), '')
  return { root, user }
}

describe('vdf', () => {
  it('parses text VDF with escapes and comments', () => {
    const vdf = parseTextVdf('// comment\n"a"\n{\n\t"b"\t\t"say \\"hi\\""\n\t"c" { "d" "1" }\n}\n')
    expect(vdf).toEqual({ a: { b: 'say "hi"', c: { d: '1' } } })
  })

  it('parses binary VDF', () => {
    const vdf = parseBinaryVdf(binaryVdf({ shortcuts: { '0': { appid: 4159378748, AppName: 'x', tags: {} } } }))
    expect(vdf).toEqual({ shortcuts: { '0': { appid: 4159378748, AppName: 'x', tags: {} } } })
  })
})

describe('steam library', () => {
  it('finds played, installed games and skips tools and uninstalled ones', async () => {
    const { root, user } = await fakeSteam()
    expect(await activeUserDir(root)).toBe(user)
    const games = await playedSteamGames(root, user)
    expect(games.map((g) => g.title).sort()).toEqual(['Dead Island 2', 'Old Game'])
    expect(games.find((g) => g.title === 'Dead Island 2')?.art.portrait).toMatch(/abc123\/library_600x900\.jpg$/)
    expect(games.map((g) => [g.title, g.playtime])).toContainEqual(['Dead Island 2', 754])
    expect(games.find((g) => g.title === 'Old Game')?.playtime).toBe(0)
  })

  it('reads shortcuts, skipping launchers and never-played entries', async () => {
    const { user } = await fakeSteam()
    const shortcuts = await playedShortcuts(user)
    expect(shortcuts.map((s) => [s.title, s.platform])).toEqual([
      ['Emby Theater', 'emby'],
      ['The Witcher 3', 'steam'],
      ['Hades', 'steam']
    ])
    expect(shortcuts[1].art.portrait).toMatch(/444p\.png$/)
    expect(shortcuts.map((s) => s.playtime)).toEqual([0, 0, 95])
  })

  it('recognises streaming shortcuts by name without catching games', async () => {
    const { user } = await fakeSteam()
    await writeFile(
      join(user, 'config', 'shortcuts.vdf'),
      binaryVdf({
        shortcuts: {
          '0': { appid: 1, AppName: 'Max', Exe: '"flatpak"', LastPlayTime: now },
          '1': { appid: 2, AppName: 'Max Payne 3', Exe: '"/games/maxpayne3.exe"', LastPlayTime: now },
          '2': { appid: 3, AppName: 'Paramount+', Exe: '"flatpak"', LastPlayTime: now },
          '3': { appid: 4, AppName: 'Jellyfin', Exe: '"flatpak"', LastPlayTime: now }
        }
      })
    )
    expect((await playedShortcuts(user)).map((s) => [s.title, s.platform])).toEqual([
      ['Max', 'max'],
      ['Max Payne 3', 'steam'],
      ['Paramount+', 'paramount'],
      ['Jellyfin', 'jellyfin']
    ])
  })

  it('keeps the newest plays inside the window', () => {
    const p = (title: string, ago: number): Played => ({ id: title, title, platform: 'steam', lastPlayed: now - ago * DAY, art: {} })
    const picked = pickRecent([p('a', 40), p('b', 1), p('c', 5), p('d', 2)], NOW, 30, 2)
    expect(picked.map((x) => x.title)).toEqual(['b', 'd'])
  })

  it('gives streaming apps their tile as a wide card', () => {
    const tiles = { emby: 'steamtv-art://emby-wide.png' }
    const item = toRecentItem({ id: 'shortcut:1', title: 'Emby Theater', platform: 'emby', lastPlayed: now, art: {} }, tiles)
    expect(item.wide).toBe('steamtv-art://emby-wide.png')
    expect(item.cover).toBeUndefined()
  })

  it('leaves an app without art to its name (no bundled logos)', () => {
    const item = toRecentItem({ id: 'shortcut:1', title: 'Emby Theater', platform: 'emby', lastPlayed: now, art: {} })
    expect(item.wide).toBeUndefined()
    expect(item.cover).toBeUndefined()
  })

  it('merges games and shortcuts newest first', async () => {
    const { root } = await fakeSteam()
    const recents = await loadRecents({ steamRoot: root }, NOW)
    expect(recents.map((r) => r.title)).toEqual(['Dead Island 2', 'Emby Theater', 'The Witcher 3', 'Hades'])
    // Play time shows where Steam has counted some.
    expect(recents.map((r) => r.playtime)).toEqual([754, undefined, undefined, 95])
  })
})

describe('launch', () => {
  it('builds the 64-bit id Steam uses for shortcuts', () => {
    // The steamtv shortcut on the box: Steam logged this game id when it launched.
    expect(shortcutGameId(4159378748)).toBe('17864395694370979840')
  })

  it('maps cards and tiles to steam:// links', async () => {
    const { root } = await fakeSteam()
    const config = { steamRoot: root }
    expect(await launchUrl(config, 'recent', 'steam:10')).toBe('steam://rungameid/10')
    expect(await launchUrl(config, 'recent', 'shortcut:111')).toBe(`steam://rungameid/${shortcutGameId(111)}`)
    expect(await launchUrl(config, 'app', 'emby')).toBe(`steam://rungameid/${shortcutGameId(111)}`)
    expect(await launchUrl(config, 'app', 'steam')).toBe('steam://open/games')
    expect(await launchUrl(config, 'app', 'prime')).toBeNull()
    expect(await launchUrl({ ...config, favorites: { prime: 'the witcher 3' } }, 'app', 'prime')).toBe(
      `steam://rungameid/${shortcutGameId(444)}`
    )
  })
})

describe('collections', () => {
  it('lists collections, skipping Hidden and deleted ones, Favorites first', async () => {
    const { user } = await fakeSteam()
    await mkdir(join(user, 'config', 'cloudstorage'), { recursive: true })
    const entry = (id: string, value: object | null) => [
      `user-collections.${id}`,
      value ? { key: `user-collections.${id}`, value: JSON.stringify(value) } : { key: `user-collections.${id}`, is_deleted: true }
    ]
    await writeFile(
      join(user, 'config', 'cloudstorage', 'cloud-storage-namespace-1.json'),
      JSON.stringify([
        entry('uc-b', { id: 'uc-b', name: 'Couch co-op', added: [10, 20, 30], removed: [20] }),
        entry('hidden', { id: 'hidden', name: 'Hidden', added: [1] }),
        entry('uc-gone', null),
        entry('uc-dyn', { id: 'uc-dyn', name: 'Installed locally', added: [], removed: [], filterSpec: { nFormatVersion: 2 } }),
        entry('favorite', { id: 'favorite', name: 'Favorites', added: [10] }),
        ['some-other-key', { value: '{}' }]
      ])
    )
    const collections = await readCollections(user)
    expect(collections.map((c) => [c.name, c.dynamic, c.appids.length])).toEqual([
      ['Steam favorites', false, 1],
      ['Couch co-op', false, 2],
      ['Installed locally', true, 0]
    ])
    expect(collections[1].appids).toEqual([10, 30])
  })

  it('applies play-state filters and refuses others', async () => {
    const { user } = await fakeSteam()
    await mkdir(join(user, 'config', 'cloudstorage'), { recursive: true })
    // Steam's layout: nine groups; group 1 is play state.
    const spec = (playState: number[], extra: Record<string, unknown> = {}) => ({
      nFormatVersion: 2,
      strSearchText: '',
      filterGroups: Array.from({ length: 9 }, (_, i) => ({ rgOptions: i === 1 ? playState : [], bAcceptUnion: i === 0 })),
      ...extra
    })
    const dynamicEntry = (id: string, filterSpec: object) => [
      `user-collections.${id}`,
      { value: JSON.stringify({ id, name: id, added: [], removed: [], filterSpec }) }
    ]
    const genre = spec([]) as { filterGroups: { rgOptions: number[] }[] }
    genre.filterGroups[2].rgOptions = [7]
    await writeFile(
      join(user, 'config', 'cloudstorage', 'cloud-storage-namespace-1.json'),
      JSON.stringify([
        dynamicEntry('installed', spec([1])),
        dynamicEntry('played', spec([3])),
        dynamicEntry('unplayed', spec([4])),
        dynamicEntry('not-installed', spec([2])),
        dynamicEntry('search', spec([], { strSearchText: 'zelda' })),
        dynamicEntry('genre', genre)
      ])
    )
    const games = [
      { appid: '1', title: 'Played game', lastPlayed: 100, playtime: 5 },
      { appid: '2', title: 'New game', lastPlayed: 0, playtime: 0 }
    ]
    const byId = Object.fromEntries((await readCollections(user)).map((c) => [c.id, c]))
    const titles = (id: string): string[] => collectionGames(byId[id], games).map((g) => g.title)
    expect(titles('installed')).toEqual(['Played game', 'New game'])
    expect(titles('played')).toEqual(['Played game'])
    expect(titles('unplayed')).toEqual(['New game'])
    expect(['not-installed', 'search', 'genre'].map((id) => isSupported(byId[id]))).toEqual([false, false, false])
  })

  it('builds Steam tab rows from every collection, installed games only, the ones not chosen starting hidden', async () => {
    const { root, user } = await fakeSteam()
    await mkdir(join(user, 'config', 'cloudstorage'), { recursive: true })
    await writeFile(
      join(user, 'config', 'cloudstorage', 'cloud-storage-namespace-1.json'),
      JSON.stringify([
        ['user-collections.favorite', { value: JSON.stringify({ id: 'favorite', name: 'Favorites', added: [30, 10, 99] }) }],
        ['user-collections.uc-x', { value: JSON.stringify({ id: 'uc-x', name: 'Other', added: [10] }) }]
      ])
    )
    const { layout, rows } = await loadSteamTab({ steamRoot: root }, [])
    expect(layout).toBe('rows')
    expect(rows.map((r) => [r.name, r.items.map((i) => i.title), r.notInstalled, !!r.startsHidden])).toEqual([
      // Recently played first (installed games and non-Steam shortcuts, newest first; Proton is a tool, not a game).
      ['Recently played', ['Dead Island 2', 'The Witcher 3', 'Hades', 'Old Game'], 0, false],
      // Every collection, Steam's own Favorites renamed so it isn't mistaken for pistonTV's; app 99 isn't
      // installed. None chosen by default, so they start hidden (Customize shows them).
      ['Steam favorites', ['Dead Island 2', 'Old Game'], 1, true],
      ['Other', ['Dead Island 2'], 0, true],
      // Non-Steam games (Heroic's, Lutris's...), played or not; streaming apps and launchers left out.
      ['Non-Steam games', ['Hades', 'Never Played', 'The Witcher 3'], 0, false],
      // Every installed game last, A–Z.
      ['All games', ['Dead Island 2', 'Hades', 'Never Played', 'Old Game', 'The Witcher 3'], 0, false]
    ])
    const witcher = rows[3].items.find((i) => i.title === 'The Witcher 3')
    // Shortcut ids launch through Steam; art comes from the grid folder.
    expect(witcher?.id).toBe('shortcut:444')
    expect(witcher?.cover).toMatch(/444p\.png$/)
    const { rows: both } = await loadSteamTab({ steamRoot: root, steamCollections: ['favorite', 'uc-x'] }, [])
    // Collections chosen back when Settings did start shown.
    expect(both.filter((r) => r.startsHidden).map((r) => r.name)).toEqual([])
  })

  it('puts pistonTV favourites first on the Steam tab, in the order added, starred', async () => {
    const { root } = await fakeSteam()
    const { rows } = await loadSteamTab({ steamRoot: root }, ['switch:x', 'steam:30', 'steam:99', 'shortcut:444', 'steam:10'])
    const favorites = rows[0]
    expect(favorites.name).toBe('Favorites')
    // Installed Steam games and non-Steam shortcuts; other tabs' favourites and uninstalled games are left out.
    expect(favorites.items.map((i) => i.title)).toEqual(['Old Game', 'The Witcher 3', 'Dead Island 2'])
    const all = rows.find((r) => r.id === 'all')
    expect(all?.items.map((i) => [i.title, i.favorite])).toEqual([
      ['Dead Island 2', true],
      ['Hades', false],
      ['Never Played', false],
      ['Old Game', true],
      ['The Witcher 3', true]
    ])
  })
})

describe('game playlists', () => {
  it('makes, fills, empties and orders playlists', () => {
    let lists = withNew([], 'Couch co-op', 'a', ['home'], 'steam:10')
    lists = withNew(lists, 'Racing', 'b', ['home'])
    expect(lists.map((p) => [p.name, p.items])).toEqual([
      ['Couch co-op', ['steam:10']],
      ['Racing', []]
    ])
    // Any console's games, in the order added; a second toggle takes it out.
    let toggled = withToggled(lists, 'b', 'switch:Cruisn_Blast.xci')
    expect(toggled.on).toBe(true)
    toggled = withToggled(toggled.next, 'b', 'steam:30')
    expect(toggled.next[1].items).toEqual(['switch:Cruisn_Blast.xci', 'steam:30'])
    toggled = withToggled(toggled.next, 'b', 'switch:Cruisn_Blast.xci')
    expect(toggled.on).toBe(false)
    expect(toggled.next[1].items).toEqual(['steam:30'])
    // The other playlist is untouched.
    expect(toggled.next[0].items).toEqual(['steam:10'])
    lists = toggled.next
    expect(withMoved(lists, 'b', 'up').map((p) => p.id)).toEqual(['b', 'a'])
    expect(withMoved(lists, 'b', 'down').map((p) => p.id)).toEqual(['a', 'b'])
    expect(withMoved(lists, 'a', 'up').map((p) => p.id)).toEqual(['a', 'b'])
  })

  it("makes one whole from Claude's picks, games and films, remembering what was asked", () => {
    const lists = withNew([], 'Co-op Night', 'c', ['home'], ['steam:10', 'media:emby1:77', 'steam:10'], 'make a playlist of co-op games')
    expect(lists[0]).toMatchObject({ id: 'c', name: 'Co-op Night', items: ['steam:10', 'media:emby1:77'], showOn: ['home'], request: 'make a playlist of co-op games' })
    expect(lists[0].updated).toBeGreaterThan(0)
    // Made by hand: no request kept.
    expect('request' in withNew([], 'Racing', 'b', ['home'])[0]).toBe(false)
  })

  it('adds several or takes several out, counting the ones that changed', () => {
    const lists = withNew([], 'Racing', 'r', ['home'], ['steam:1', 'steam:2'])
    const added = withItems(lists, 'r', ['steam:2', 'media:e:9', 'media:e:9'], true)
    expect(added.changed).toBe(1)
    expect(added.next[0].items).toEqual(['steam:1', 'steam:2', 'media:e:9'])
    const out = withItems(added.next, 'r', ['steam:1', 'snes:x'], false)
    expect(out.changed).toBe(1)
    expect(out.next[0].items).toEqual(['steam:2', 'media:e:9'])
  })

  it("keeps Claude's playlists fresh: only those with a request, once a day, not retried within the hour", () => {
    let lists = withNew([], 'Co-op', 'c', ['home'], ['steam:1'], 'co-op games')
    lists = withFresh(lists, 'c', true)
    // Made by hand: can't be kept fresh.
    expect(withFresh(withNew([], 'Mine', 'm', ['home']), 'm', true)[0].fresh).toBeUndefined()
    const made = lists[0].updated!
    expect(due(lists[0], made + 1000)).toBe(false)
    expect(due(lists[0], made + FRESH_MS)).toBe(true)
    expect(due(lists[0], made + FRESH_MS, made + FRESH_MS - 60_000)).toBe(false)
    expect(due({ ...lists[0], fresh: false }, made + FRESH_MS)).toBe(false)
    const remade = withRemade(lists, 'c', ['steam:5', 'steam:5', 'media:e:2'], made + FRESH_MS)
    expect(remade[0]).toMatchObject({ items: ['steam:5', 'media:e:2'], updated: made + FRESH_MS, fresh: true, request: 'co-op games' })
  })

  it('shows each playlist on Home, a tab, or both', () => {
    // Made before there was a choice: Home.
    expect(placesOf({ id: 'old', name: 'Old', items: [] })).toEqual(['home'])
    let lists = withNew([], 'Mario', 'a', ['switch'])
    expect(placesOf(lists[0])).toEqual(['switch'])
    lists = withShowOn(lists, 'a', ['switch', 'home', 'switch'])
    expect(placesOf(lists[0])).toEqual(['switch', 'home'])
    // Switched off everywhere: nowhere (a new one with no choice still shows on Home).
    expect(placesOf(withShowOn(lists, 'a', [])[0])).toEqual([])
    expect(placesOf(withNew([], 'X', 'b', [])[0])).toEqual(['home'])
    expect(playlistPlacesLabel(['switch', 'home'])).toBe('Home, Switch')
    expect(playlistPlacesLabel([])).toBe('Not shown')
  })

  it('makes a new playlist for the console tab it was made on, else Home', () => {
    expect(newPlaylistPlace('switch')).toBe('switch')
    expect(newPlaylistPlace('arcade')).toBe('arcade')
    expect(newPlaylistPlace('steam')).toBe('steam')
  })

  it('knows the tab a game is on, for its playlists', () => {
    expect(gameTab('snes:Chrono Trigger.sfc')).toBe('snes')
    expect(gameTab('daphne:lair.daphne')).toBe('laserdisc')
    expect(gameTab('steam:422510')).toBe('steam')
    expect(gameTab('shortcut:2829431797')).toBe('steam')
    expect(gameTab('arcade:neogeo/mslug')).toBe('neogeo')
    expect(gameTab('arcade:cps2/sfa3')).toBe('arcade')
    expect(gameTab('gb:Tetris (World).gb')).toBe('gb')
    expect(gameTab('gbc:Pokemon - Crystal Version (USA).gbc')).toBe('gbc')
    expect(gameTab('gba:Metroid Fusion (USA).gba')).toBe('gba')
    expect(gameTab('service:netflix')).toBeNull()
    expect(playlistTakes(['home'], ['snes'])).toBe(true)
    expect(playlistTakes(['snes'], ['snes'])).toBe(true)
    expect(playlistTakes(['switch'], ['snes'])).toBe(false)
    expect(playlistTakes(['switch'], [])).toBe(false)
    expect(newPlaylistPlace('home')).toBe('home')
    expect(newPlaylistPlace('apps')).toBe('home')
    expect(newPlaylistPlace('settings')).toBe('home')
  })
})

describe('switch', () => {
  it('cleans release-folder names', () => {
    expect(cleanTitle('Astral.Chain.NSW-VENOM')).toBe('Astral Chain')
    expect(cleanTitle('Bloodstained_Ritual_of_the_Night_NSW-VENOM')).toBe('Bloodstained Ritual of the Night')
    expect(cleanTitle('Cruisn_Blast.xci')).toBe('Cruisn Blast')
    expect(cleanTitle('Metal_Slug_Tactics_MULTI_NSW-HR')).toBe('Metal Slug Tactics')
    expect(cleanTitle('Bloodstained.Curse.Of.The.Moon.retail-Rakuvfinhel')).toBe('Bloodstained Curse Of The Moon')
  })

  it('finds base games, skipping updates, DLC and folders with nothing playable', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-switch-'))
    const file = async (path: string): Promise<void> => {
      await mkdir(join(root, path, '..'), { recursive: true })
      await writeFile(join(root, path), '')
    }
    await file('Bayonetta/Bayonetta [010076F0049A2000][v0][BASE].nsp')
    await file('Bayonetta/Bayonetta 1.1 [010076F0049A2800][v65536][UPD].nsp')
    await file('Astral.Chain.NSW-VENOM/Astral.Chain.NSW-VENOM.xci')
    await file('Cuphead/ROM.xci')
    await file('Cuphead DLC/Cuphead DLC [0100A5C00D163001][v0][DLC].nsp')
    await file('Breath.of.the.Wild/exeFS/main')
    await file('Loose Game [0100000000010000][v0][BASE].nsp')
    await file('metadata.txt')

    const games = await scanSwitch(root, { Cuphead: 'Cuphead: The Delicious Last Course' })
    expect(games.map((g) => [g.title, g.titleId ?? null, g.path.slice(root.length + 1)])).toEqual([
      ['Astral Chain', null, 'Astral.Chain.NSW-VENOM/Astral.Chain.NSW-VENOM.xci'],
      ['Bayonetta', '010076F0049A2000', 'Bayonetta/Bayonetta [010076F0049A2000][v0][BASE].nsp'],
      ['Cuphead: The Delicious Last Course', null, 'Cuphead/ROM.xci'],
      ['Loose Game', '0100000000010000', 'Loose Game [0100000000010000][v0][BASE].nsp']
    ])
  })
})

// Builds a PARAM.SFO the way Sony lays it out: header, index, key table, data table.
function sfo(values: Record<string, string>): Buffer {
  const keys = Object.keys(values)
  const keyTable = Buffer.concat(keys.map((k) => Buffer.from(`${k}\0`)))
  const data = keys.map((k) => Buffer.from(`${values[k]}\0`))
  const index = Buffer.alloc(16 * keys.length)
  let keyOffset = 0
  let dataOffset = 0
  keys.forEach((k, i) => {
    index.writeUInt16LE(keyOffset, i * 16)
    index.writeUInt16LE(0x0204, i * 16 + 2)
    index.writeUInt32LE(data[i].length, i * 16 + 4)
    index.writeUInt32LE(data[i].length, i * 16 + 8)
    index.writeUInt32LE(dataOffset, i * 16 + 12)
    keyOffset += k.length + 1
    dataOffset += data[i].length
  })
  const header = Buffer.alloc(20)
  header.writeUInt32BE(0x00505346, 0)
  header.writeUInt32LE(0x0101, 4)
  header.writeUInt32LE(20 + index.length, 8)
  header.writeUInt32LE(20 + index.length + keyTable.length, 12)
  header.writeUInt32LE(keys.length, 16)
  return Buffer.concat([header, index, keyTable, ...data])
}

describe('ps3', () => {
  it('reads PARAM.SFO', () => {
    expect(parseSfo(sfo({ CATEGORY: 'HG', TITLE: 'Journey', TITLE_ID: 'NPUA80542' }))).toEqual({
      CATEGORY: 'HG',
      TITLE: 'Journey',
      TITLE_ID: 'NPUA80542'
    })
    expect(parseSfo(Buffer.from('not an sfo'))).toEqual({})
  })

  it('cleans store titles', () => {
    expect(cleanPs3Title('Dead Space™ 3\nHDD')).toBe('Dead Space 3 HDD')
    expect(cleanPs3Title('Call Of Duty® 4: Modern Warfare')).toBe('Call Of Duty 4: Modern Warfare')
  })

  it('finds installed games and disc folders, skipping patches', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-ps3-'))
    const put = async (path: string, values: Record<string, string>): Promise<void> => {
      await mkdir(join(root, path, '..'), { recursive: true })
      await writeFile(join(root, path), sfo(values))
    }
    await put('hdd0/game/NPUA80542/PARAM.SFO', { CATEGORY: 'HG', TITLE: 'Journey', TITLE_ID: 'NPUA80542' })
    await put('hdd0/game/BCUS98111/PARAM.SFO', { CATEGORY: 'GD', TITLE: 'God of War III', TITLE_ID: 'BCUS98111' })
    await put('discs/God of War III (USA)/PS3_GAME/PARAM.SFO', { CATEGORY: 'DG', TITLE: 'God of War® III', TITLE_ID: 'BCUS98111' })
    await put('discs/Skate 3 (USA)/Skate 3 (USA)/PS3_GAME/PARAM.SFO', { CATEGORY: 'DG', TITLE: 'Skate 3', TITLE_ID: 'BLUS30464' })
    await mkdir(join(root, 'discs', 'Not a game'), { recursive: true })

    const games = await scanPs3(join(root, 'hdd0'), join(root, 'discs'), { NPUA80542: 'Journey (PSN)' })
    expect(games.map((g) => [g.title, g.titleId, g.kind, g.path.slice(root.length + 1)])).toEqual([
      ['God of War III', 'BCUS98111', 'disc', 'discs/God of War III (USA)'],
      ['Journey (PSN)', 'NPUA80542', 'hdd', 'hdd0/game/NPUA80542'],
      ['Skate 3', 'BLUS30464', 'disc', 'discs/Skate 3 (USA)/Skate 3 (USA)']
    ])
    // Both kinds boot by their EBOOT.BIN.
    expect(games.map((g) => rpcs3Args(g)[2].slice(root.length + 1))).toEqual([
      'discs/God of War III (USA)/PS3_GAME/USRDIR/EBOOT.BIN',
      'hdd0/game/NPUA80542/USRDIR/EBOOT.BIN',
      'discs/Skate 3 (USA)/Skate 3 (USA)/PS3_GAME/USRDIR/EBOOT.BIN'
    ])
  })
})

describe('xbox360', () => {
  it('takes the title from No-Intro names', () => {
    expect(cleanXbox360Title('BioShock 2 (USA, Europe) (En,Fr,Es).iso')).toBe('BioShock 2')
    expect(cleanXbox360Title('Dark Souls (USA) (En,Fr,Es) (Rev 1).iso')).toBe('Dark Souls')
  })

  it('compares SteamGridDB names loosely', () => {
    expect(normalizeName('Halo - Reach')).toBe(normalizeName('Halo: Reach'))
    expect(normalizeName('SOULCALIBUR Ⅴ')).toBe(normalizeName('SoulCalibur V'))
    expect(normalizeName('Command & Conquer 3')).toBe(normalizeName('Command and Conquer 3'))
    expect(normalizeName('SOULCALIBUR Ⅴ')).not.toBe(normalizeName('SoulCalibur'))
  })

  it('lists each game once, from the disc that boots', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-x360-'))
    const files = [
      'BioShock (World) (En,Fr,De,Es,It).iso',
      'Halo 4 (World) (Disc 1).iso',
      'Halo 4 (World) (Disc 2).iso',
      'Grand Theft Auto V (World) (Disc 2) (Play).iso',
      'Borderlands 2 - Add-On Content Pack (USA).iso',
      'Watch_Dogs.m3u/Watch_Dogs (USA) (Disc 1) (Installation Disc).iso',
      'Watch_Dogs.m3u/Watch_Dogs (USA) (Disc 2) (Game Disc).iso',
      'Watch_Dogs.m3u/Watch_Dogs.m3u',
      'readme.txt'
    ]
    for (const f of files) {
      await mkdir(join(root, f, '..'), { recursive: true })
      await writeFile(join(root, f), '')
    }
    const games = await scanXbox360(root, { 'BioShock (World) (En,Fr,De,Es,It).iso': 'BioShock (Xbox)' })
    expect(games.map((g) => [g.title, g.path.slice(root.length + 1)])).toEqual([
      ['BioShock (Xbox)', 'BioShock (World) (En,Fr,De,Es,It).iso'],
      ['Grand Theft Auto V', 'Grand Theft Auto V (World) (Disc 2) (Play).iso'],
      ['Halo 4', 'Halo 4 (World) (Disc 1).iso'],
      ['Watch_Dogs', 'Watch_Dogs.m3u/Watch_Dogs (USA) (Disc 2) (Game Disc).iso']
    ])
  })
})

describe('gamecube', () => {
  it('opens multi-disc games by their .m3u list and skips preview discs', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-gc-'))
    const files = [
      'Eternal Darkness - Sanity\'s Requiem (USA).rvz',
      'Resident Evil 4 (USA).m3u/Resident Evil 4 (USA) (Disc 1).rvz',
      'Resident Evil 4 (USA).m3u/Resident Evil 4 (USA) (Disc 2).rvz',
      'Resident Evil 4 (USA).m3u/Resident Evil 4 (USA).m3u',
      'Star Wars - Rogue Squadron III - Rebel Strike (USA) (Limited Edition Preview Disc).rvz',
      'media/covers/whatever.png'
    ]
    for (const f of files) {
      await mkdir(join(root, f, '..'), { recursive: true })
      await writeFile(join(root, f), '')
    }
    const games = await scanGameCube(root)
    expect(games.map((g) => [g.id, g.title])).toEqual([
      ['gamecube:Eternal Darkness - Sanity\'s Requiem (USA).rvz', "Eternal Darkness - Sanity's Requiem"],
      ['gamecube:Resident Evil 4 (USA).m3u/Resident Evil 4 (USA).m3u', 'Resident Evil 4']
    ])
  })
})

describe('dreamcast', () => {
  it('groups discs two levels down, drops duplicate formats and writes disc lists', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-dc-'))
    const files = [
      'AeroWings (USA)/AeroWings (USA).cue',
      'AeroWings (USA)/AeroWings (USA) (Track 1).bin',
      'Death Crimson OX (USA)/Death Crimson OX (USA).cue',
      'Death Crimson OX (USA).chd',
      'Resident Evil 2/Resident Evil 2 (USA) (Disc 1)/Resident Evil 2 (USA) (Disc 1).cue',
      'Resident Evil 2/Resident Evil 2 (USA) (Disc 2)/Resident Evil 2 (USA) (Disc 2).cue',
      'Sega Bass Fishing v1.000 (1999)(Sega)(US)[!].gdi',
      'House of the Dead 2, The (USA).cue',
      'Cool Herders (USA) (Unl)/Cool Herders (USA) (Unl) (Track 01).bin'
    ]
    for (const f of files) {
      await mkdir(join(root, f, '..'), { recursive: true })
      await writeFile(join(root, f), '')
    }
    const games = await scanDreamcast(root)
    expect(games.map((g) => [g.title, g.discs.length, g.path.slice(root.length + 1)])).toEqual([
      ['AeroWings', 1, 'AeroWings (USA)/AeroWings (USA).cue'],
      ['Death Crimson OX', 1, 'Death Crimson OX (USA).chd'],
      ['Resident Evil 2', 2, 'Resident Evil 2/Resident Evil 2 (USA) (Disc 1)/Resident Evil 2 (USA) (Disc 1).cue'],
      ['Sega Bass Fishing', 1, 'Sega Bass Fishing v1.000 (1999)(Sega)(US)[!].gdi'],
      ['The House of the Dead 2', 1, 'House of the Dead 2, The (USA).cue']
    ])
    // Single disc: the file itself. Multi-disc: a .m3u with one disc per line.
    expect(await dreamcastContent(games[0])).toBe(games[0].path)
    const list = await dreamcastContent(games[2])
    expect(list.endsWith('Resident Evil 2.m3u')).toBe(true)
    expect((await readFile(list, 'utf8')).trim().split('\n')).toEqual(games[2].discs)
  })
})

// Against the copy of the real box made by `npm run snapshot` (skipped without one).
const snapshot = join(__dirname, '../../../fixtures/box/Steam')
describe.skipIf(!existsSync(snapshot))('box snapshot', () => {
  it('produces recents with art for most games', async () => {
    const recents = await loadRecents({ steamRoot: snapshot, recentDays: 3650, recentLimit: 50 })
    expect(recents.length).toBeGreaterThan(5)
    expect(recents.some((r) => /steamtv|EmulationStation/i.test(r.title))).toBe(false)
    const games = recents.filter((r) => r.platform === 'steam')
    expect(games.filter((r) => r.cover).length / games.length).toBeGreaterThan(0.7)
  })
})

describe('EmuDeck', () => {
  it('reads paths from its settings, quotes and $HOME included', () => {
    const paths = parseEmuDeckSettings(
      [
        'emulationPath="/run/media/deck/SATA"/Emulation',
        'romsPath="/run/media/deck/SATA"/Emulation/roms',
        'toolsPath="$HOME/Emulation/tools"',
        'doRetroArch=true'
      ].join('\n')
    )
    expect(paths.romsPath).toBe('/run/media/deck/SATA/Emulation/roms')
    expect(paths.toolsPath).toMatch(/\/Emulation\/tools$/)
    expect(paths.toolsPath).not.toContain('$HOME')
  })

  it("derives Xenia's prefix id the way EmuDeck does", () => {
    const exe = '"/usr/bin/env bash" "/run/media/deck/SATA/Emulation/tools/launchers/xenia.sh"'
    // The prefix EmuDeck created on a real box for this layout.
    expect(shortcutAppId(exe, 'Xenia')).toBe(2832997896)
  })
})

// Steam's shortcuts.vdf: a made-up one with what a real one has (both spellings of the keys, a gap in the numbering,
// accents, tags), and the box's own where scripts/snapshot-box.sh has copied it here.
const boxShortcuts = 'fixtures/box/Steam/userdata/19236920/config/shortcuts.vdf'
const madeUpShortcuts = (): Buffer => {
  const rest = { icon: '', ShortcutPath: '', IsHidden: 0, AllowDesktopConfig: 1, AllowOverlay: 1, OpenVR: 0, LastPlayTime: 1765432100, FlatpakAppID: '' }
  return Buffer.from(
    dumpBinaryVdf({
      shortcuts: {
        '0': { appid: 4159378748, AppName: 'steamtv', Exe: '"/home/deck/Applications/steamtv.AppImage"', StartDir: '"/home/deck/Applications"', LaunchOptions: '', ...rest, tags: {} },
        '1': { appid: 3000000001, appname: 'Netflix', exe: '"/usr/bin/flatpak"', StartDir: '"/usr/bin"', LaunchOptions: 'run old', ...rest, sortas: '', tags: { '0': 'favorite' } },
        '2': { appid: 3000000002, AppName: 'Pokémon Émeraude', Exe: '"/home/deck/Émulation/run.sh"', StartDir: './', LaunchOptions: '-L "a core" %command%', ...rest, tags: { '0': 'GBA', '1': 'Léa' } },
        '5': { appid: 2147483649, appname: 'Heroic', exe: 'heroic', StartDir: '', LaunchOptions: '', ...rest, tags: {} }
      }
    })
  )
}
const shortcutFiles: [string, () => Promise<Buffer>][] = [['a made-up file', async () => madeUpShortcuts()]]
if (existsSync(boxShortcuts)) shortcutFiles.push(["the box's file", () => readFile(boxShortcuts)])

describe('installer', () => {
  it.each(shortcutFiles)('updates an existing shortcut in place, keeping its id, in %s', async (_, file) => {
    const { upsertShortcut } = await import('../installer')
    const vdf = parseBinaryVdf(await file())
    const before = Object.keys(childObject(vdf, 'shortcuts') ?? {}).length
    const { appid, updated } = upsertShortcut(vdf, '/home/deck/Applications/steamtv.AppImage')
    expect(updated).toBe(true)
    expect(appid).toBe(4159378748)
    expect(Object.keys(childObject(vdf, 'shortcuts') ?? {}).length).toBe(before)
    // Still writes back as valid binary VDF.
    expect(parseBinaryVdf(dumpBinaryVdf(vdf))).toEqual(vdf)
  })

  it('adds a new shortcut with the id Steam would give it', async () => {
    const { upsertShortcut } = await import('../installer')
    const vdf: VdfObject = { shortcuts: {} }
    const { appid, updated } = upsertShortcut(vdf, '/home/deck/Applications/vaporTV.AppImage')
    expect(updated).toBe(false)
    expect(appid).toBe(shortcutAppId('"/home/deck/Applications/vaporTV.AppImage"', 'pistonTV'))
    const entry = childObject(vdf, 'shortcuts', '0')
    expect(childString(entry, 'AppName')).toBe('pistonTV')
    expect(childString(entry, 'LaunchOptions')).toBe('LD_PRELOAD= %command%')
    expect(childString(entry, 'Exe')).toBe('"/home/deck/Applications/vaporTV.AppImage"')
  })

  it('renames the shortcut it made as vaporTV, keeping its id', async () => {
    const { upsertShortcut } = await import('../installer')
    const vdf: VdfObject = { shortcuts: { '0': { appid: 1234, AppName: 'vaporTV', Exe: '"/opt/somewhere/else"', StartDir: '"/opt"', LaunchOptions: '' } } }
    const { appid, updated } = upsertShortcut(vdf, '/home/deck/Applications/vaporTV.AppImage')
    expect(updated).toBe(true)
    expect(appid).toBe(1234)
    expect(childString(childObject(vdf, 'shortcuts', '0'), 'AppName')).toBe('pistonTV')
    expect(Object.keys(childObject(vdf, 'shortcuts') ?? {})).toEqual(['0'])
  })
})

describe('wpctl volume', () => {
  it('reads the level and mute state', () => {
    expect(parseWpctlVolume('Volume: 0.45\n')).toEqual({ level: 45, muted: false })
    expect(parseWpctlVolume('Volume: 1.00 [MUTED]\n')).toEqual({ level: 100, muted: true })
    expect(parseWpctlVolume('nothing')).toBeNull()
  })
})

describe('controls', () => {
  it('swaps a button another action had', () => {
    const next = assignButton(DEFAULT_CONTROLS, 'select', 1)
    expect(next.select).toBe(1)
    expect(next.back).toBe(0)
  })
  it('takes a free button without touching the others', () => {
    // R3 is the music controls': they take Favorite's old Y in the swap.
    const next = assignButton(DEFAULT_CONTROLS, 'favorite', 11)
    expect(next).toEqual({ ...DEFAULT_CONTROLS, favorite: 11, musicBar: 3 })
  })
  it('fills saved choices over the defaults and drops unusable ones', () => {
    // Back took Select, so Settings (Select by default) takes the free B.
    expect(resolveControls({ back: 8, select: 16 } as never)).toEqual({ ...DEFAULT_CONTROLS, back: 8, settings: 1 })
    expect(resolveControls(undefined)).toEqual(DEFAULT_CONTROLS)
  })
  it('gives buttons saved before voice search its L3', () => {
    const { voiceSearch: _, ...before } = DEFAULT_CONTROLS
    expect(resolveControls(before as never).voiceSearch).toBe(10)
  })
  it('gives buttons saved before the music controls R3, or the one button left if R3 was taken', () => {
    const { musicBar: _, ...before } = DEFAULT_CONTROLS
    expect(resolveControls(before as never).musicBar).toBe(11)
    // Favorite was moved to R3 first: the music controls get the free Y.
    expect(resolveControls({ ...before, favorite: 11 } as never).musicBar).toBe(3)
  })
  it('keeps the button saved for Next song for the music controls', () => {
    const { musicBar: _, ...before } = DEFAULT_CONTROLS
    expect(resolveControls({ ...before, voiceSearch: 11, nextSong: 10 } as never)).toMatchObject({ musicBar: 10, voiceSearch: 11 })
  })
})

describe('game boy', () => {
  it('lists roms/gb on the Game Boy tab and roms/gbc on the Game Boy Color tab', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-gb-'))
    await mkdir(join(root, 'gb'))
    await mkdir(join(root, 'gbc'))
    await writeFile(join(root, 'gb', 'Tetris (World) (Rev 1).gb'), '')
    await writeFile(join(root, 'gb', 'readme.txt'), '')
    await writeFile(join(root, 'gbc', 'Pokemon - Crystal Version (USA, Europe) (Rev 1).gbc'), '')
    await writeFile(join(root, 'gbc', "Link's Awakening DX (USA).zip"), '')
    const config = { romRoot: root, retroarch: ['retroarch'], gameboyCore: '/cores/gambatte_libretro.so' } as Config
    expect((await gbGames(config)).map((g) => [g.id, g.title, g.platform])).toEqual([['gb:Tetris (World) (Rev 1).gb', 'Tetris', 'gb']])
    expect((await gbcGames(config)).map((g) => [g.id, g.title, g.platform])).toEqual([
      ["gbc:Link's Awakening DX (USA).zip", "Link's Awakening DX", 'gbc'],
      ['gbc:Pokemon - Crystal Version (USA, Europe) (Rev 1).gbc', 'Pokemon - Crystal Version', 'gbc']
    ])
    const [tetris] = await loadGbGames(config)
    expect(gameBoyCommand(config, tetris)).toEqual({
      command: 'retroarch',
      args: ['-L', '/cores/gambatte_libretro.so', '-f', join(root, 'gb', 'Tetris (World) (Rev 1).gb')]
    })
  })
})

describe('atari jaguar', () => {
  it('lists roms/atarijaguar and opens them in BigPEmu, else Virtual Jaguar', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-jag-'))
    await mkdir(join(root, 'atarijaguar'))
    await writeFile(join(root, 'atarijaguar', 'Tempest 2000 (World).j64'), '')
    const rom = join(root, 'atarijaguar', 'Tempest 2000 (World).j64')
    const withBig = { romRoot: root, bigpemu: '/apps/BigPEmu/bigpemu' } as Config
    const games = await loadJaguarGames(withBig)
    expect(games.map((g) => [g.id, g.title])).toEqual([['jaguar:Tempest 2000 (World).j64', 'Tempest 2000']])
    expect(jaguarCommand(withBig, games[0])).toEqual({ command: '/apps/BigPEmu/bigpemu', args: [rom], emulator: 'BigPEmu' })
    const without = { romRoot: root, retroarch: ['retroarch'], virtualJaguarCore: '/cores/virtualjaguar_libretro.so' } as Config
    expect(jaguarCommand(without, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/virtualjaguar_libretro.so', '-f', rom], emulator: 'Virtual Jaguar' })
    expect(gameTab(games[0].id)).toBe('jaguar')
  })
})

describe('master system', () => {
  it('lists roms/mastersystem and opens them in Genesis Plus GX', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-sms-'))
    await mkdir(join(root, 'mastersystem'))
    await writeFile(join(root, 'mastersystem', 'Alex Kidd in Miracle World (USA, Europe) (Rev 1).sms'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], genesisPlusGxCore: '/cores/genesis_plus_gx_libretro.so' } as Config
    const games = await loadMasterSystemGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['mastersystem:Alex Kidd in Miracle World (USA, Europe) (Rev 1).sms', 'Alex Kidd in Miracle World']])
    expect(masterSystemCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/genesis_plus_gx_libretro.so', '-f', join(root, 'mastersystem', 'Alex Kidd in Miracle World (USA, Europe) (Rev 1).sms')] })
    expect(gameTab(games[0].id)).toBe('mastersystem')
  })
})

describe('turbografx-16', () => {
  it('lists HuCards from roms/tg16 and CDs from roms/tg-cd on one tab, opening them in Beetle PCE', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-tg16-'))
    await mkdir(join(root, 'tg16'))
    await mkdir(join(root, 'tg-cd'))
    await writeFile(join(root, 'tg16', 'Bonk\'s Adventure (USA).pce'), '')
    await writeFile(join(root, 'tg-cd', 'Ys Book I & II (USA).chd'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], pceCore: '/cores/mednafen_pce_libretro.so' } as Config
    const games = await tg16Games(config)
    expect(games.map((g) => [g.id, g.title, g.platform])).toEqual([
      ["tg16:Bonk's Adventure (USA).pce", "Bonk's Adventure", 'tg16'],
      ['tgcd:Ys Book I & II (USA).chd', 'Ys Book I & II', 'tgcd']
    ])
    expect(pceCommand(config, games[1].path!)).toEqual({ command: 'retroarch', args: ['-L', '/cores/mednafen_pce_libretro.so', '-f', join(root, 'tg-cd', 'Ys Book I & II (USA).chd')] })
    expect(gameTab('tgcd:Ys Book I & II (USA).chd')).toBe('tg16')
    expect(gameTab("tg16:Bonk's Adventure (USA).pce")).toBe('tg16')
  })
})

describe('sega cd', () => {
  it('lists roms/segacd discs, a multi-disc game as one, and opens them in Genesis Plus GX', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-segacd-'))
    await mkdir(join(root, 'segacd'))
    await writeFile(join(root, 'segacd', 'Sonic CD (USA).chd'), '')
    await writeFile(join(root, 'segacd', 'Night Trap (USA) (Disc 1).chd'), '')
    await writeFile(join(root, 'segacd', 'Night Trap (USA) (Disc 2).chd'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], genesisPlusGxCore: '/cores/genesis_plus_gx_libretro.so' } as Config
    const games = await loadSegaCdGames(config)
    expect(games.map((g) => [g.title, g.discs.length])).toEqual([
      ['Night Trap', 2],
      ['Sonic CD', 1]
    ])
    expect(segaCdCommand(config, games[1].path)).toEqual({ command: 'retroarch', args: ['-L', '/cores/genesis_plus_gx_libretro.so', '-f', join(root, 'segacd', 'Sonic CD (USA).chd')] })
    expect(gameTab(games[1].id)).toBe('segacd')
  })
})

describe('3do', () => {
  it('lists roms/3do, zipped dumps too, and opens a multi-disc game at its first disc in Opera (no disc lists)', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-3do-'))
    const set = join(root, '3do', 'Policenauts (Japan).m3u')
    await mkdir(set, { recursive: true })
    await writeFile(join(root, '3do', 'Gex (USA, Europe).zip'), '')
    for (const name of ['Policenauts (Japan) (Disc 2).zip', 'Policenauts (Japan) (Disc 1).zip', 'Policenauts (Japan).m3u']) await writeFile(join(set, name), '')
    const config = { romRoot: root, retroarch: ['retroarch'], operaCore: '/cores/opera_libretro.so' } as Config
    const games = await loadThreeDoGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([
      ['3do:Gex (USA, Europe).zip', 'Gex'],
      ['3do:Policenauts (Japan).m3u/Policenauts (Japan) (Disc 1).zip', 'Policenauts']
    ])
    expect(threeDoCommand(config, games[1])).toEqual({ command: 'retroarch', args: ['-L', '/cores/opera_libretro.so', '-f', join(set, 'Policenauts (Japan) (Disc 1).zip')] })
    expect(gameTab(games[0].id)).toBe('3do')
  })
})

describe('amiga cd32', () => {
  it('lists roms/amigacd32, zipped dumps too, and opens them in PUAE', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-cd32-'))
    await mkdir(join(root, 'amigacd32'))
    for (const name of ['Alien Breed 3D (Europe).zip', 'Zool (Europe).cue', 'Zool (Europe).bin', 'readme.txt']) await writeFile(join(root, 'amigacd32', name), '')
    const config = { romRoot: root, retroarch: ['retroarch'], puaeCore: '/cores/puae_libretro.so' } as Config
    const games = await loadAmigaCd32Games(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([
      ['amigacd32:Alien Breed 3D (Europe).zip', 'Alien Breed 3D'],
      ['amigacd32:Zool (Europe).cue', 'Zool']
    ])
    expect(puaeCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/puae_libretro.so', '-f', join(root, 'amigacd32', 'Alien Breed 3D (Europe).zip')] })
    expect(gameTab(games[0].id)).toBe('amigacd32')
  })
})

describe('vectrex', () => {
  it('lists roms/vectrex and opens them in vecx', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-vectrex-'))
    await mkdir(join(root, 'vectrex'))
    for (const name of ['Mine Storm (World).vec', 'Star Castle (USA).zip']) await writeFile(join(root, 'vectrex', name), '')
    const config = { romRoot: root, retroarch: ['retroarch'], vecxCore: '/cores/vecx_libretro.so' } as Config
    const games = await loadVectrexGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([
      ['vectrex:Mine Storm (World).vec', 'Mine Storm'],
      ['vectrex:Star Castle (USA).zip', 'Star Castle']
    ])
    expect(vecxCommand(config, games[1])).toEqual({ command: 'retroarch', args: ['-L', '/cores/vecx_libretro.so', '-f', join(root, 'vectrex', 'Star Castle (USA).zip')] })
    expect(gameTab(games[0].id)).toBe('vectrex')
  })
})

describe('regional consoles', () => {
  it('lists each ES-DE folder on its own tab, and opens it in its Western twin\'s core', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-regional-'))
    const files = ['genesis/Sonic (USA).zip', 'megadrive/Sonic (Europe).zip', 'megadrivejp/Alisia Dragoon (Japan).zip', 'megadrivejp/[SegaNet] 16t (Japan).zip', 'pcengine/1943 Kai (Japan).zip', 'pcengine/1943 Kai (Japan).srm', 'pcenginecd/Ys I & II (Japan).chd', 'saturnjp/Radiant Silvergun (Japan).chd', 'sfc/Accele Brid (Japan).zip', 'sg-1000/Bomb Jack (Japan).zip']
    for (const file of files) {
      await mkdir(join(root, file.split('/')[0]), { recursive: true })
      await writeFile(join(root, file), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], genesisPlusGxCore: '/cores/gpgx.so', snes9xCore: '/cores/snes9x.so', kronosCore: '/cores/kronos.so', pceCore: '/cores/pce.so' } as Config
    const ids = async (tab: Parameters<typeof regionalGames>[1]): Promise<string[]> => (await regionalGames(config, tab)).map((g) => g.id)
    expect(await ids('megadrive')).toEqual(['megadrive:Sonic (Europe).zip'])
    expect(await ids('megadrivejp')).toEqual(['megadrivejp:[SegaNet] 16t (Japan).zip', 'megadrivejp:Alisia Dragoon (Japan).zip'])
    expect((await regionalGames(config, 'megadrivejp'))[0].title).toBe('16t')
    expect(await ids('pcengine')).toEqual(['pcengine:1943 Kai (Japan).zip', 'pcenginecd:Ys I & II (Japan).chd'])
    expect(await ids('saturnjp')).toEqual(['saturnjp:Radiant Silvergun (Japan).chd'])
    expect(await ids('sfc')).toEqual(['sfc:Accele Brid (Japan).zip'])
    expect(await ids('sg-1000')).toEqual(['sg-1000:Bomb Jack (Japan).zip'])
    for (const [platform, core] of [['megadrive', 'gpgx'], ['megadrivejp', 'gpgx'], ['pcengine', 'pce'], ['pcenginecd', 'pce'], ['saturnjp', 'kronos'], ['sfc', 'snes9x'], ['sg-1000', 'gpgx']] as const) {
      const [game] = await loadRegionalGames(config, platform)
      const { command, args } = await regionalCommand(config, platform, game)
      expect([command, ...args]).toEqual(['retroarch', '-L', `/cores/${core}.so`, '-f', game.path])
      expect(regionalPlatform(game.id)).toBe(platform)
    }
    expect(regionalPlatform('genesis:Sonic (USA).zip')).toBeUndefined()
    expect(gameTab('pcenginecd:Ys I & II (Japan).chd')).toBe('pcengine')
    expect(gameTab('sfc:Accele Brid (Japan).zip')).toBe('sfc')
    expect(gameTab('sg-1000:Bomb Jack (Japan).zip')).toBe('sg-1000')
  })
})

describe('msx', () => {
  it('lists ES-DE\'s folders on three tabs, all opening in blueMSX', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-msx-'))
    for (const file of ['msx/Antarctic Adventure (Europe).zip', 'msx1/Zanac (Japan).rom', 'msx2/Aleste (Japan).zip', 'msx2/systeminfo.txt', 'msxturbor/Fray (Japan) (Disk 1).dsk', 'msxturbor/Fray (Japan) (Disk 2).dsk', 'msx2/Ys II (Japan) (Disk 1).zip', 'msx2/Ys II (Japan) (Disk 2).zip']) {
      await mkdir(join(root, file.split('/')[0]), { recursive: true })
      await writeFile(join(root, file), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], blueMsxCore: '/cores/bluemsx.so' } as Config
    expect((await regionalGames(config, 'msx1')).map((g) => g.id)).toEqual(['msx:Antarctic Adventure (Europe).zip', 'msx1:Zanac (Japan).rom'])
    expect((await regionalGames(config, 'msx2')).map((g) => g.title)).toEqual(['Aleste', 'Ys II'])
    expect(gameTab('msx:Antarctic Adventure (Europe).zip')).toBe('msx1')
    const [aleste, ys] = await loadRegionalGames(config, 'msx2')
    expect(await blueMsxCommand(config, aleste)).toEqual({ command: 'retroarch', args: ['-L', '/cores/bluemsx.so', '-f', aleste.path] })
    // Loose disks open as a list, zipped ones on the first.
    expect((await blueMsxCommand(config, ys)).args.at(-1)).toMatch(/Disk 1\)\.zip$/)
    expect((await blueMsxCommand(config, (await loadRegionalGames(config, 'msxturbor'))[0])).args.at(-1)).toMatch(/\.m3u$/)
  })

  it('gives the turbo R folder its machine once, leaving options already set', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'steamtv-retroarch-'))
    const file = join(dir, 'config', 'blueMSX', 'msxturbor.opt')
    await setTurboRMachine(dir)
    expect(await readFile(file, 'utf8')).toBe('bluemsx_msxtype = "MSXturboR"\n')
    await writeFile(file, 'mine')
    await setTurboRMachine(dir)
    expect(await readFile(file, 'utf8')).toBe('mine')
    await setTurboRMachine(join(dir, 'missing'))
  })
})

describe('apple iigs and macintosh', () => {
  it('opens a IIGS game in MAME with its first two disks in the drives of their size, and a Mac one on its first disk', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-apples-'))
    const data = join(root, 'data')
    await mkdir(join(root, 'apple2gs'))
    await mkdir(join(root, 'macintosh'))
    const zip = (path: string, name: string): Buffer => execFileSync('python3', ['-c', "import sys, zipfile\nwith zipfile.ZipFile(sys.argv[1], 'w') as z:\n  z.writestr(sys.argv[2], 'x')", join(root, path), name])
    // The computer's own ROMs aren't a game.
    zip('apple2gs/apple2gs.zip', 'rom.bin')
    zip('apple2gs/Silpheed (USA) (Disk 1).zip', 'Silpheed (USA) (Disk 1).2mg')
    zip('apple2gs/Silpheed (USA) (Disk 2).zip', 'Silpheed (USA) (Disk 2).2mg')
    zip('macintosh/Dark Castle.zip', 'Dark Castle.dsk')
    await writeFile(join(root, 'apple2gs', 'Oregon.po'), Buffer.alloc(143_360))
    await writeFile(join(root, 'apple2gs', 'Recording.a2r'), 'A2R2\xff\n\r\n')
    const config = { romRoot: root, retroarch: ['retroarch'], arcadeCores: { mame: '/cores/mame.so' }, miniVmacCore: '/cores/mac.so' } as Config
    const games = await loadRegionalGames(config, 'apple2gs')
    const game = (title: string): DiscGame => games.find((g) => g.title === title)!
    expect(games.map((g) => g.title).sort()).toEqual(['Oregon', 'Recording', 'Silpheed'])
    const line = async (title: string): Promise<string> => {
      const { args } = await iigsCommand(config, game(title), data)
      expect(args.slice(0, 3)).toEqual(['-L', '/cores/mame.so', '-f'])
      return readFile(args[3], 'utf8')
    }
    const start = `apple2gs -rompath "${join(root, 'apple2gs')}" -gameio joy`
    expect(await line('Oregon')).toBe(`${start} -flop1 "${join(root, 'apple2gs', 'Oregon.po')}"\n`)
    expect(await line('Silpheed')).toMatch(/ joy -flop3 "[^"]*\(Disk 1\)\.2mg" -flop4 "[^"]*\(Disk 2\)\.2mg"\n$/)
    await expect(line('Recording')).rejects.toThrow(/flux recording/)
    const [castle] = await loadRegionalGames(config, 'macintosh')
    const { args } = await miniVmacCommand(config, castle, data)
    expect(args.slice(0, 3)).toEqual(['-L', '/cores/mac.so', '-f'])
    expect(args[3]).toMatch(/Dark Castle\.dsk$/)
  })

  it('reads a 3.5" disk back from its flux recording', () => {
    const G = [...Buffer.from('96979a9b9d9e9fa6a7abacadaeafb2b3b4b5b6b7b9babbbcbdbebfcbcdcecfd3d6d7d9dadbdcdddedfe5e6e7e9eaebecedeeeff2f3f4f5f6f7f9fafbfcfdfeff', 'hex')]
    const image = Buffer.from(Array.from({ length: 819_200 }, (_, i) => (i * 7 + (i >> 9) * 13) & 0xff))
    // Apple's 3.5" encoding: three running sums, each carrying into the next, over 12 tag bytes and the block.
    const encode = (block: Buffer): number[] => {
      const bytes = [...Buffer.alloc(12), ...block]
      const out: number[] = []
      let [a, b, c] = [0, 0, 0]
      const put = (x: number, y: number, z?: number): void => {
        out.push(((x >> 2) & 0x30) | ((y >> 4) & 0x0c) | ((z ?? 0) >> 6), x & 63, y & 63)
        if (z !== undefined) out.push(z & 63)
      }
      for (let i = 0; i < bytes.length; i += 3) {
        const [p, q, r] = bytes.slice(i, i + 3)
        c = ((c << 1) & 0xff) | (c >> 7)
        const carry = c & 1
        let sum = a + p + carry
        a = sum & 0xff
        const x = p ^ c
        sum = b + q + (sum >> 8)
        b = sum & 0xff
        const y = q ^ a
        if (r === undefined) put(x, y)
        else {
          const z = r ^ b
          c = (c + r + (sum >> 8)) & 0xff
          put(x, y, z)
        }
      }
      put(a, b, c)
      return out
    }
    const chunks: Buffer[] = []
    let block = 0
    for (let location = 0; location < 160; location++) {
      const [track, side] = [location >> 1, location & 1]
      const nibbles: number[] = []
      for (let s = 0; s < 12 - (track >> 4); s++, block++) {
        const head = [track & 63, s, (side << 5) | (track >> 6), 0x24]
        const sum = head.reduce((x, y) => x ^ y)
        nibbles.push(...Array(8).fill(0xff), 0xd5, 0xaa, 0x96, ...[...head, sum].map((v) => G[v]), 0xde, 0xaa, 0xff, 0xff, 0xd5, 0xaa, 0xad, G[s], ...encode(image.subarray(block * 512, block * 512 + 512)).map((v) => G[v]), 0xde, 0xaa)
      }
      nibbles.push(...Array(12).fill(0xff))
      const flux: number[] = []
      let cells = 0
      for (const nibble of nibbles)
        for (let bit = 7; bit >= 0; bit--) {
          cells++
          if ((nibble >> bit) & 1) {
            flux.push(cells * 16)
            cells = 0
          }
        }
      const head = Buffer.alloc(10)
      head[0] = location
      head[1] = 1
      head.writeUInt32LE(flux.length, 2)
      chunks.push(head, Buffer.from(flux))
    }
    const body = Buffer.concat([...chunks, Buffer.from([0xff])])
    const size = Buffer.alloc(4)
    size.writeUInt32LE(body.length)
    const recording = Buffer.concat([Buffer.from('A2R2\xff\n\r\n', 'latin1'), Buffer.from('STRM'), size, body])
    expect(a2rImage(recording)?.equals(image)).toBe(true)
    expect(a2rImage(recording.subarray(0, 2000))).toBeUndefined()
  })
})

describe('apple ii and zx spectrum', () => {
  it('opens Arduboy, VIC-20 and Atari 5200 games, each in its core', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-cart-'))
    const files = { arduboy: ['Arcodia.hex', 'Ardu-Racer.arduboy', 'cover.png'], vic20: ['Omega Race.a0', 'Quest (Disk 1).d64', 'Quest (Disk 2).d64'], atari5200: ['Vanguard.a52', 'notes.txt'] }
    for (const [dir, names] of Object.entries(files)) {
      await mkdir(join(root, dir))
      for (const name of names) await writeFile(join(root, dir, name), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], arduousCore: '/c/arduous.so', ardensCore: '/c/ardens.so', xvicCore: '/c/xvic.so', a5200Core: '/c/a5200.so' } as Config
    const [arcodia, racer, ...rest] = await loadRegionalGames(config, 'arduboy')
    expect(rest).toEqual([])
    const core = (game: typeof arcodia, installed: string[]) => arduboyCommand(config, game, (path) => installed.includes(String(path))).args[1]
    expect([core(arcodia, ['/c/arduous.so', '/c/ardens.so']), core(racer, ['/c/arduous.so', '/c/ardens.so']), core(arcodia, ['/c/ardens.so']), core(racer, ['/c/arduous.so'])]).toEqual(['/c/arduous.so', '/c/ardens.so', '/c/ardens.so', '/c/arduous.so'])
    const [omega, quest, ...others] = await loadRegionalGames(config, 'vic20')
    expect(others).toEqual([])
    expect((await xvicCommand(config, omega)).args).toEqual(['-L', '/c/xvic.so', '-f', join(root, 'vic20', 'Omega Race.a0')])
    expect((await xvicCommand(config, quest)).args[3]).toMatch(/\.m3u$/)
    const [vanguard, ...none] = await loadRegionalGames(config, 'atari5200')
    expect(none).toEqual([])
    expect(a5200Command(config, vanguard)).toEqual({ command: 'retroarch', args: ['-L', '/c/a5200.so', '-f', join(root, 'atari5200', 'Vanguard.a52')] })
  })

  it("opens a Game.com game in MAME, with the handheld's own ROMs under MAME's names", async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-gamecom-'))
    const roms = join(root, 'gamecom')
    const data = join(root, 'data')
    await mkdir(roms)
    const zip = (name: string, inside: string, text: string): Buffer => execFileSync('python3', ['-c', "import sys, zipfile\nwith zipfile.ZipFile(sys.argv[1], 'w') as z:\n  z.writestr(sys.argv[2], sys.argv[3])", join(roms, name), inside, text])
    zip('[BIOS] Tiger Game.com (USA) (External).zip', '[BIOS] Tiger Game.com (USA) (External).tgc', 'outer')
    await writeFile(join(roms, '[BIOS] Tiger Game.com (USA) (Internal).tgc'), 'inner')
    zip('Sonic Jam (USA).zip', 'Sonic Jam (USA).tgc', 'x')
    const config = { romRoot: root, retroarch: ['retroarch'], arcadeCores: { mame: '/cores/mame.so' } } as Config
    const [sonic, ...rest] = await loadRegionalGames(config, 'gamecom')
    expect(rest).toEqual([])
    const { command, args } = await gamecomCommand(config, sonic, data)
    expect([command, ...args.slice(0, 3)]).toEqual(['retroarch', '-L', '/cores/mame.so', '-f'])
    expect(await readFile(args[3], 'utf8')).toBe(`gamecom -rompath "${roms};${data}" -cartridge1 "${join(roms, 'Sonic Jam (USA).zip')}"\n`)
    expect(await readFile(join(data, 'gamecom', 'internal.bin'), 'utf8')).toBe('inner')
    expect(await readFile(join(data, 'gamecom', 'external.bin'), 'utf8')).toBe('outer')
    // MAME's own set isn't a game, and nothing is copied when it's there.
    zip('gamecom.zip', 'internal.bin', 'x')
    expect(await loadRegionalGames(config, 'gamecom')).toHaveLength(1)
    await gamecomCommand(config, sonic, join(root, 'other'))
    expect(existsSync(join(root, 'other', 'gamecom'))).toBe(false)
  })

  it('opens a PV-1000 game in MAME and a SuperGrafx one in its core, not the empty dummies beside them', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-pv-'))
    for (const [dir, names] of Object.entries({ pv1000: ['Pooyan (Japan).zip', 'dummy.bin', 'systeminfo.txt'], supergrafx: ['Aldynes (Japan).pce', 'dummy.ccd'] })) {
      await mkdir(join(root, dir))
      for (const name of names) await writeFile(join(root, dir, name), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], arcadeCores: { mame: '/c/mame.so' }, sgxCore: '/c/sgx.so' } as Config
    const [pooyan, ...rest] = await loadRegionalGames(config, 'pv1000')
    expect(rest).toEqual([])
    const { args } = await pv1000Command(config, pooyan, join(root, 'data'))
    expect(args.slice(0, 3)).toEqual(['-L', '/c/mame.so', '-f'])
    expect(await readFile(args[3], 'utf8')).toBe(`pv1000 -rompath "${join(root, 'pv1000')}" -cart "${join(root, 'pv1000', 'Pooyan (Japan).zip')}"\n`)
    const [aldynes, ...none] = await loadRegionalGames(config, 'supergrafx')
    expect(none).toEqual([])
    expect(await sgxCommand(config, aldynes)).toEqual({ command: 'retroarch', args: ['-L', '/c/sgx.so', '-f', join(root, 'supergrafx', 'Aldynes (Japan).pce')] })
  })

  it("opens a Super A'Can game in MAME, its chips joined if they're zipped apart", async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-acan-'))
    const roms = join(root, 'supracan')
    const data = join(root, 'data')
    await mkdir(roms)
    const zip = (name: string, files: Record<string, string>): Buffer => execFileSync('python3', ['-c', "import sys, json, zipfile\nwith zipfile.ZipFile(sys.argv[1], 'w') as z:\n  [z.writestr(k, v) for k, v in json.loads(sys.argv[2]).items()]", join(roms, name), JSON.stringify(files)])
    zip('Boom Zoo (Taiwan).zip', { 'Boom Zoo (Taiwan).bin': 'zoo' })
    zip('Super Dragon Force (Taiwan).zip', { '08002 (Taiwan).bin': 'bb', '16007 (Taiwan).bin': 'aaaa' })
    zip('supracan.zip', { 'internal_68k.bin': 'x' })
    await writeFile(join(roms, 'dummy.bin'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], arcadeCores: { mame: '/c/mame.so' } } as Config
    const [zoo, dragon, ...rest] = await loadRegionalGames(config, 'supracan')
    expect(rest).toEqual([])
    const line = async (game: typeof zoo): Promise<string> => readFile((await supracanCommand(config, game, data)).args[3], 'utf8')
    expect(await line(zoo)).toBe(`supracan -rompath "${roms}" -cart "${join(roms, 'Boom Zoo (Taiwan).zip')}"\n`)
    const joined = join(data, 'Super Dragon Force.bin')
    expect(await line(dragon)).toBe(`supracan -rompath "${roms}" -cart "${joined}"\n`)
    expect(await readFile(joined, 'utf8')).toBe('aaaabb')
  })

  it('opens Channel F, Arcadia 2001, LaserActive and Super Cassette Vision games, none of them a BIOS', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-last-'))
    const data = join(root, 'data')
    const files = { channelf: ['Baseball (USA).chf', 'sl31253.bin'], arcadia: ['Cat Trax (USA, Europe).bin'], laseractive: ['Pyramid Patrol (USA).mmi', 'Pyramid Patrol (USA).mmi.txt'], scv: ['Astro Wars (Japan).zip', 'scv.zip', 'upd7801g.s01'] }
    for (const [dir, names] of Object.entries(files)) {
      await mkdir(join(root, dir))
      for (const name of names) await writeFile(join(root, dir, name), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], freeChafCore: '/c/freechaf.so', ares: ['ares'], arcadeCores: { mame: '/c/mame.so' } } as Config
    const only = async (platform: 'channelf' | 'arcadia' | 'laseractive' | 'scv') => {
      const games = await loadRegionalGames(config, platform)
      expect(games).toHaveLength(1)
      return games[0]
    }
    expect(channelfCommand(config, await only('channelf'))).toEqual({ command: 'retroarch', args: ['-L', '/c/freechaf.so', '-f', join(root, 'channelf', 'Baseball (USA).chf')] })
    expect(laserActiveCommand(config, await only('laseractive'))).toEqual({ command: 'ares', args: ['--system', 'LaserActive (SEGA PAC)', '--fullscreen', '--no-file-prompt', join(root, 'laseractive', 'Pyramid Patrol (USA).mmi')] })
    const line = async (made: Promise<{ args: string[] }>): Promise<string> => readFile((await made).args[3], 'utf8')
    expect(await line(arcadiaCommand(config, await only('arcadia'), data))).toBe(`arcadia -rompath "${join(root, 'arcadia')}" -cart "${join(root, 'arcadia', 'Cat Trax (USA, Europe).bin')}"\n`)
    expect(await line(scvCommand(config, await only('scv'), data))).toBe(`scv -rompath "${join(root, 'scv')}" -cart "${join(root, 'scv', 'Astro Wars (Japan).zip')}"\n`)
  })

  it('opens TIC-80, CDTV and Archimedes games, the CDTV by a path that names it', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-four-'))
    const data = join(root, 'data')
    const files = {
      tic80: ['8 BIT PANDA.tic', 'gamelist.xml'],
      cdtv: ['Battlestorm (1991)(Titus)[!].zip', 'Lemmings (Europe).cue', 'Lemmings (Europe).bin', 'Two (Europe) (Disc 1).chd', 'Two (Europe) (Disc 2).chd'],
      archimedes: ['Blitz (Europe).adf', 'aa310.zip', 'aa3000.zip', 'systeminfo.txt']
    }
    for (const [dir, names] of Object.entries(files)) {
      await mkdir(join(root, dir))
      for (const name of names) await writeFile(join(root, dir, name), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], tic80Core: '/c/tic80.so', puaeCore: '/c/puae.so', arcadeCores: { mame: '/c/mame.so' } } as Config
    const [panda, ...tics] = await loadRegionalGames(config, 'tic80')
    expect(tics).toEqual([])
    expect(tic80Command(config, panda)).toEqual({ command: 'retroarch', args: ['-L', '/c/tic80.so', '-f', join(root, 'tic80', '8 BIT PANDA.tic')] })
    const [battle, lemmings, two, ...discs] = await loadRegionalGames(config, 'cdtv')
    expect(discs).toEqual([])
    const zipped = (await cdtvCommand(config, battle, data)).args[3]
    expect(zipped).toBe(join(data, 'Battlestorm (1991)(Titus)[!] (CDTV).zip'))
    expect(await readFile(zipped, 'utf8')).toBe('')
    // Again, its links already there.
    expect((await cdtvCommand(config, battle, data)).args[3]).toBe(zipped)
    const opened = (await cdtvCommand(config, lemmings, data)).args[3]
    expect(opened).toBe(join(data, 'CDTV', 'Lemmings (Europe).cue'))
    expect(await readFile(opened, 'utf8')).toBe('')
    const list = (await cdtvCommand(config, two, data)).args[3]
    expect(list).toContain('CDTV')
    expect((await readFile(list, 'utf8')).trim().split('\n')).toEqual([1, 2].map((n) => join(data, 'CDTV', `Two (Europe) (Disc ${n}).chd`)))
    const [blitz, ...disks] = await loadRegionalGames(config, 'archimedes')
    expect(disks).toEqual([])
    expect(await readFile((await archimedesCommand(config, blitz, data)).args[3], 'utf8')).toBe(`aa3000 -bios 311 -rompath "${join(root, 'archimedes')}" -flop1 "${blitz.path}"\n`)
  })

  it("opens a Jaguar CD's CloneCD image by a .cue, the gap between its sessions left out", async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-jcd-'))
    const roms = join(root, 'atarijaguarcd')
    await mkdir(roms)
    const entry = (n: number, session: number, point: string, at: number): string => `[Entry ${n}]\r\nSession=${session}\r\nPoint=${point}\r\nControl=0x00\r\nPLBA=${at}\r\n\r\n`
    // Battlemorph's own layout: 261,709 sectors in the .img, 273,109 on the disc.
    const ccd = '[CloneCD]\r\nVersion=3\r\n' + entry(0, 1, '0xa2', 4124) + entry(1, 1, '0x01', 0) + entry(2, 2, '0xa2', 273109) + entry(3, 2, '0x02', 15524) + entry(4, 2, '0x0a', 272662)
    expect(ccdToCue(ccd, '/g/B.img', 261709 * 2352).split('\n')).toEqual(['FILE "/g/B.img" BINARY', 'REM SESSION 01', '  TRACK 01 AUDIO', '    INDEX 01 00:00:00', 'REM SESSION 02', '  TRACK 02 AUDIO', '    INDEX 01 00:54:74', '  TRACK 10 AUDIO', '    INDEX 01 58:03:37', ''])
    expect(() => ccdToCue('[CloneCD]', '/g/B.img', 2352)).toThrow()
    const small = entry(0, 1, '0xa2', 2) + entry(1, 1, '0x01', 0) + entry(2, 2, '0xa2', 14) + entry(3, 2, '0x02', 12)
    await writeFile(join(roms, 'Game (1995)(Atari)(US).ccd'), small)
    await writeFile(join(roms, 'Game (1995)(Atari)(US).img'), Buffer.alloc(4 * 2352))
    await writeFile(join(roms, 'Other (USA).cue'), '')
    const config = { romRoot: root, bigpemu: '/apps/bigpemu' } as Config
    const [game, other, ...rest] = await loadRegionalGames(config, 'atarijaguarcd')
    expect(rest).toEqual([])
    const { command, args } = await jaguarCdCommand(config, game, join(root, 'data'))
    expect(command).toBe('/apps/bigpemu')
    expect(await readFile(args[0], 'utf8')).toContain('TRACK 02 AUDIO\n    INDEX 01 00:00:02')
    expect(await jaguarCdCommand(config, other)).toEqual({ command: '/apps/bigpemu', args: [other.path] })
  })

  it('opens Gamate and Game Master games in MAME, the Game Master by its usual dump', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-lcd-'))
    const data = join(root, 'data')
    for (const [dir, names] of Object.entries({ gamate: ['Boom (Bit Corporation) (1991).zip', 'gamate.zip', 'systeminfo.txt'], gmaster: ['Tennis (Europe).zip', '[BIOS] Hartung Game Master (Germany).bin'] })) {
      await mkdir(join(root, dir))
      for (const name of names) await writeFile(join(root, dir, name), name)
    }
    const config = { romRoot: root, retroarch: ['retroarch'], arcadeCores: { mame: '/c/mame.so' } } as Config
    const [boom, ...gamates] = await loadRegionalGames(config, 'gamate')
    expect([boom.title, gamates]).toEqual(['Boom', []])
    expect(await readFile((await gamateCommand(config, boom, data)).args[3], 'utf8')).toBe(`gamate -rompath "${join(root, 'gamate')}" -cart "${boom.path}"\n`)
    const [tennis, ...masters] = await loadRegionalGames(config, 'gmaster')
    expect([tennis.title, masters]).toEqual(['Tennis', []])
    expect(await readFile((await gmasterCommand(config, tennis, data)).args[3], 'utf8')).toBe(`gmaster -rompath "${join(root, 'gmaster')};${data}" -cart "${tennis.path}"\n`)
    expect(await readFile(join(data, 'gmaster', 'd78c11agu_e19.u1'), 'utf8')).toContain('[BIOS]')
  })

  it("opens PET, TRS-80, BBC Micro and Astrocade games, leaving out the machines' own ROMs", async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-micros-'))
    const data = join(root, 'data')
    const files = {
      pet: ['Cosmic Fighters.prg', 'Two (Disk 1).d64', 'Two (Disk 2).d64', 'systeminfo.txt'],
      'trs-80': ['Galaxy Invasion.cmd', 'Zork I.dsk', 'trs80l2.zip'],
      bbcmicro: ['Elite.ssd'],
      astrocde: ['Muncher (USA).zip', 'astrocde.zip', 'astro.bin']
    }
    for (const [dir, names] of Object.entries(files)) {
      await mkdir(join(root, dir))
      for (const name of names) await writeFile(join(root, dir, name), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], xpetCore: '/c/xpet.so', b2Core: '/c/b2.so', arcadeCores: { mame: '/c/mame.so' } } as Config
    const [fighters, two, ...pets] = await loadRegionalGames(config, 'pet')
    expect([two.discs.length, pets]).toEqual([2, []])
    expect(await petCommand(config, fighters)).toEqual({ command: 'retroarch', args: ['-L', '/c/xpet.so', '-f', fighters.path] })
    const [galaxy, zork, ...tandys] = await loadRegionalGames(config, 'trs-80')
    expect(tandys).toEqual([])
    const line = async (command: Promise<{ args: string[] }>): Promise<string> => readFile((await command).args[3], 'utf8')
    expect(await line(trs80Command(config, galaxy, data))).toBe(`trs80l2 -rompath "${join(root, 'trs-80')}" -quickload "${galaxy.path}"\n`)
    expect(await line(trs80Command(config, zork, data))).toBe(`trs80l2 -rompath "${join(root, 'trs-80')}" -floppydisk1 "${zork.path}"\n`)
    const [elite] = await loadRegionalGames(config, 'bbcmicro')
    expect(await bbcMicroCommand(config, elite, data)).toEqual({ command: 'retroarch', args: ['-L', '/c/b2.so', '-f', elite.path] })
    const zip = join(root, 'bbcmicro', 'Zipped.zip')
    execFileSync('python3', ['-c', `import zipfile; z = zipfile.ZipFile(${JSON.stringify(zip)}, 'w'); z.writestr('Repton.ssd', 'x'); z.close()`])
    const zipped = (await loadRegionalGames(config, 'bbcmicro')).find((g) => g.title === 'Zipped')!
    expect(basename((await bbcMicroCommand(config, zipped, data)).args[3])).toBe('Repton.ssd')
    const [muncher, ...ballys] = await loadRegionalGames(config, 'astrocde')
    expect([muncher.title, ballys]).toEqual(['Muncher', []])
    expect(await line(astrocadeCommand(config, muncher, data))).toBe(`astrocde -rompath "${join(root, 'astrocde')}" -cart "${muncher.path}"\n`)
  })

  it('lists an Atom game once, types for its disk and takes its tape apart', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-atom-'))
    const data = join(root, 'data')
    await mkdir(join(root, 'atom'))
    // A disk's catalogue: two sectors, names in the first, addresses in the second.
    const disk = Buffer.alloc(1024)
    const entry = (i: number, name: string, start: number): void => {
      disk.write(name.padEnd(7), 8 + i * 8, 'latin1')
      disk.writeUInt16LE(start, 0x100 + 10 + i * 8)
    }
    entry(0, 'CODE', 0x5b94)
    entry(1, 'EHRUN', 0xce86)
    disk[0x105] = 2 * 8
    expect(atomDiskStart(disk)).toBe('EHRUN')
    const part = (name: string, load: number, start: number, size: number, fill: number): Buffer => {
      const head = Buffer.alloc(22)
      head.write(name, 'latin1')
      head.writeUInt16LE(load, 16)
      head.writeUInt16LE(start, 18)
      head.writeUInt16LE(size, 20)
      return Buffer.concat([head, Buffer.alloc(size, fill)])
    }
    // Instructions where the game goes, the game, and its map above it.
    const tap = Buffer.concat([part('INFO', 0x2900, 0xc2b2, 100, 1), part('GAME', 0x2900, 0x2910, 600, 2), part('MAP', 0x2c00, 0x2c00, 50, 3)])
    const { atm, plain } = atomTape(tap, false)!
    expect([atm.toString('latin1', 0, 4), atm.readUInt16LE(16), atm.readUInt16LE(18), atm.readUInt16LE(20), atm.length, plain]).toEqual(['GAME', 0x2900, 0x2910, 0x300 + 50, 22 + 0x300 + 50, false])
    expect([atm[22], atm[22 + 700], atm[22 + 0x300]]).toEqual([2, 0, 3])
    // The same game off a .uef: its tape's blocks, gzipped.
    const block = (name: string, n: number, load: number, start: number, body: Buffer): Buffer =>
      Buffer.concat([Buffer.from(`****${name}\r`), Buffer.from([0x40, n >> 8, n & 255, body.length - 1, start >> 8, start & 255, load >> 8, load & 255]), body, Buffer.from([0])])
    const chunk = (type: number, body: Buffer): Buffer => {
      const head = Buffer.alloc(6)
      head.writeUInt16LE(type, 0)
      head.writeUInt32LE(body.length, 2)
      return Buffer.concat([head, body])
    }
    const uef = gzipSync(
      Buffer.concat([
        Buffer.from('UEF File!\0\x05\0'),
        chunk(0x110, Buffer.alloc(2)),
        chunk(0x100, block('OLD GAME', 0, 0x2900, 0xc2b2, Buffer.alloc(256, 7))),
        chunk(0x104, Buffer.concat([Buffer.from([8, 78, 255]), block('OLD GAME', 1, 0x2a00, 0xc2b2, Buffer.alloc(40, 8))]))
      ])
    )
    const old = atomTape(uef, true)!
    expect([old.plain, old.atm.toString('latin1', 0, 8), old.atm.readUInt16LE(16), old.atm.readUInt16LE(20), old.atm.length]).toEqual([true, 'OLD GAME', 0x2900, 296, 318])
    const files: Record<string, Buffer> = { 'Egghead (2016)[32K].dsk': disk, 'Egghead (2016)[Atomulator].uef': uef, 'Old Game (1982)(Bug Byte).uef': uef, 'Mapped (1983).tap': tap, 'Egghead (2016).wav': disk, 'atom.zip': disk, 'atom_discpack.zip': disk }
    for (const [name, body] of Object.entries(files)) await writeFile(join(root, 'atom', name), body)
    const config = { romRoot: root, retroarch: ['retroarch'], arcadeCores: { mame: '/c/mame.so' } } as Config
    const games = await loadRegionalGames(config, 'atom')
    expect(games.map((g) => [g.title, basename(g.path)])).toEqual([
      ['Egghead', 'Egghead (2016)[32K].dsk'],
      ['Mapped', 'Mapped (1983).tap'],
      ['Old Game', 'Old Game (1982)(Bug Byte).uef']
    ])
    const line = async (game: (typeof games)[number]): Promise<string> => readFile((await atomCommand(config, game, data)).args[3], 'utf8')
    const roms = `-rompath "${join(root, 'atom')}"`
    expect(await line(games[0])).toBe(`atom -autoboot_delay 4 -autoboot_command *RUN"EHRUN"\\n ${roms} -floppydisk1 "${games[0].path}"\n`)
    // A lower-case name, which MAME can't type: a copy with it in capitals.
    entry(1, 'runme', 0xce86)
    await writeFile(games[0].path, disk)
    expect(await line(games[0])).toBe(`atom -autoboot_delay 4 -autoboot_command *RUN"RUNME"\\n ${roms} -floppydisk1 "${join(data, basename(games[0].path))}"\n`)
    expect(atomDiskStart(await readFile(join(data, basename(games[0].path))))).toBe('RUNME')
    expect(await line(games[1])).toBe(`atom ${roms} -quickload "${join(data, 'Mapped.atm')}"\n`)
    expect(await line(games[2])).toBe(`atom -autoboot_delay 4 -autoboot_command RUN\\n ${roms} -quickload "${join(data, 'Old Game.atm')}"\n`)
  })

  it('lists what a Palm can open, leaving Pocket PC games out, and opens cards as .img', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-palm-'))
    const palm = join(root, 'palm')
    await mkdir(palm)
    const zip = (name: string, ...inside: string[]): void => {
      execFileSync('python3', ['-c', `import sys, zipfile; z = zipfile.ZipFile(sys.argv[1], 'w'); [z.writestr(n, 'x') for n in sys.argv[2:]]; z.close()`, join(palm, name), ...inside])
    }
    zip('Batty (Europe) (ARM).zip', 'Batty.cab')
    zip('BoxMan (Europe) (ARM).zip', 'BoxMan.exe', 'gx.dll')
    zip('SEGA Classics (USA).zip', 'SEGA Classics (USA).bin')
    zip('Zap (USA).zip', 'read me.txt', 'zap/ZAP.PRC')
    await writeFile(join(palm, 'dummy.img'), '')
    await writeFile(join(palm, 'Loose.prc'), 'x')
    const config = { romRoot: root, retroarch: ['retroarch'], muCore: '/c/mu.so' } as Config
    const games = await loadRegionalGames(config, 'palm')
    expect(games.map((g) => g.title)).toEqual(['Loose', 'SEGA Classics', 'Zap'])
    const content = async (game: (typeof games)[number]): Promise<string> => (await palmCommand(config, game, join(root, 'data'))).args[3]
    expect(await content(games[0])).toBe(join(palm, 'Loose.prc'))
    expect(basename(await content(games[1]))).toBe('SEGA Classics (USA).img')
    expect(await readFile(await content(games[1]), 'utf8')).toBe('x')
    expect(await content(games[2])).toBe(join(palm, 'Zap (USA).zip'))
  })

  it('opens Flash games in Ruffle, let into their folder when it is the Flatpak', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-flash-'))
    await mkdir(join(root, 'flash'))
    for (const name of ['Snake.swf', 'systeminfo.txt']) await writeFile(join(root, 'flash', name), '')
    const games = await loadRegionalGames({ romRoot: root } as Config, 'flash')
    expect(games.map((g) => g.title)).toEqual(['Snake'])
    const { command, args } = ruffleCommand({} as Config, games[0])
    expect([command, ...args.slice(0, 4)]).toEqual(['flatpak', 'run', `--filesystem=${join(root, 'flash')}:ro`, 'rs.ruffle.Ruffle', '--fullscreen'])
    expect(args.at(-1)).toBe(join(root, 'flash', 'Snake.swf'))
    expect(ruffleCommand({ ruffle: ['/apps/ruffle'] } as Config, games[0]).args[0]).toBe('--fullscreen')
  })

  it("starts a Symbian game by its program's number, not its installer's", async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-symbian-'))
    // An installer of two files, the second the program, packed.
    const installer = (uid: number, kind: number): Buffer => {
      const numbers = (...list: number[]): Buffer => {
        const b = Buffer.alloc(list.length * 4)
        list.forEach((n, i) => b.writeUInt32LE(n, i * 4))
        return b
      }
      const files = [
        { name: '!:\\system\\apps\\Game\\Game.rsc', data: Buffer.from('words') },
        { name: '!:\\system\\apps\\Game\\Game.app', data: numbers(0x10000079, kind, uid, 0) }
      ]
      const head = Buffer.alloc(100)
      numbers(0x0f528094, 0x10003a12, 0x10000419).copy(head)
      head.writeUInt16LE(1, 18)
      head.writeUInt16LE(files.length, 20)
      head.writeUInt32LE(100, 52)
      let at = 100 + files.length * 48
      const records: Buffer[] = []
      const bodies: Buffer[] = []
      for (const { name, data } of files) {
        const path = Buffer.from(name, 'utf16le')
        const packed = deflateSync(data)
        records.push(numbers(0, 0, 0, 0, 0, path.length, at, packed.length, at + path.length, data.length, 0, 0))
        bodies.push(path, packed)
        at += path.length + packed.length
      }
      return Buffer.concat([head, ...records, ...bodies])
    }
    expect(sisProgram(installer(0x1020791e, 0x100039ce))).toBe(0x1020791e)
    // Not an ordinary program: the installer's own number.
    expect(sisProgram(installer(0x10000528, 0x100055c1))).toBe(0x0f528094)
    expect(sisProgram(Buffer.from('not one'))).toBeUndefined()
    await mkdir(join(root, 'symbian'))
    const path = join(root, 'symbian', 'Dropathon (USA) (Demo).sis')
    await writeFile(path, installer(0x1020791e, 0x100039ce))
    const [game] = await loadRegionalGames({ romRoot: root } as Config, 'symbian')
    expect(game.title).toBe('Dropathon')
    expect(await symbianCommand({ eka2l1: '/apps/eka2l1', symbianDevice: 'NHL-8' } as Config, game)).toEqual({
      command: '/apps/eka2l1',
      args: ['--fullscreen', '--device', 'NHL-8', '--install', path, '--run', '0x1020791E']
    })
  })

  it("has only system images a browser will draw: no prefix undeclared, no namespace that isn't an address", async () => {
    const assets = join(__dirname, '../../renderer/src/assets')
    const broken: string[] = []
    for (const folder of ['controllers', 'logos'])
      for (const file of (await readdir(join(assets, folder))).filter((name) => name.endsWith('.svg'))) {
        const svg = (await readFile(join(assets, folder, file), 'utf8')).replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>/g, '')
        const declared = new Set(['xml', 'xmlns', ...[...svg.matchAll(/\sxmlns:([\w-]+)=/g)].map((m) => m[1])])
        const used = [...svg.matchAll(/<\/?([\w-]+):[\w-]+|\s([\w-]+):[\w-]+="/g)].map((m) => m[1] ?? m[2])
        if (used.some((prefix) => !declared.has(prefix)) || /\sxmlns:[\w-]+="[^"]*#[^"]*#/.test(svg)) broken.push(`${folder}/${file}`)
      }
    expect(broken).toEqual([])
  })

  it('opens CreatiVision, V.Smile, TI-99/4A and VMU games, and never lists their BIOS', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-vtech-'))
    const files = {
      crvision: ['Sonic Invader (1981)(VTech).rom', 'bioscv.rom', 'crvision.zip'],
      vsmile: ["Alphabet Park Adventure (USA).zip", 'vsmile.zip'],
      ti99: ['Parsec.rpk', 'ti99_4a.zip', 'readme.txt'],
      vmu: ['Chao Adventure.vms', 'icon.vmi']
    }
    for (const [folder, names] of Object.entries(files)) {
      await mkdir(join(root, folder))
      for (const name of names) await writeFile(join(root, folder, name), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], jollyCvCore: '/c/jolly.so', vemulatorCore: '/c/vemu.so' } as Config
    const data = await mkdtemp(join(tmpdir(), 'steamtv-data-'))
    const only = async (tab: 'crvision' | 'vsmile' | 'ti99' | 'vmu') => {
      const games = await loadRegionalGames(config, tab)
      expect(games).toHaveLength(1)
      return games[0]
    }
    const [sonic, alphabet, parsec, chao] = [await only('crvision'), await only('vsmile'), await only('ti99'), await only('vmu')]
    expect(crvisionCommand(config, sonic).args).toEqual(['-L', '/c/jolly.so', '-f', sonic.path])
    expect(vmuCommand(config, chao).args).toEqual(['-L', '/c/vemu.so', '-f', chao.path])
    const line = async (made: Promise<{ args: string[] }>) => readFile((await made).args.at(-1)!, 'utf8')
    expect(await line(vsmileCommand(config, alphabet, data))).toBe(`vsmile -rompath "${join(root, 'vsmile')}" -cart "${alphabet.path}"\n`)
    expect(await line(ti99Command(config, parsec, data))).toBe(`ti99_4a -rompath "${join(root, 'ti99')}" -cart "${parsec.path}"\n`)
  })

  it('opens ZX81, Thomson and Dragon 32 games, types what starts a tape, and never lists their ROMs', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-dragon-'))
    const tape = (type: number): Buffer => Buffer.from([0x55, 0x55, 0x55, 0x3c, 0x00, 0x0f, ...Buffer.from('GAME    '), type, 0, 0, 0, 0, 0, 0])
    expect(dragonTapeCommand(tape(0))).toBe('CLOAD\\nRUN\\n')
    expect(dragonTapeCommand(tape(2))).toBe('CLOADM:EXEC\\n')
    expect(dragonTapeCommand(Buffer.alloc(40))).toBe('CLOADM:EXEC\\n')
    const files: Record<string, Record<string, Buffer | string>> = {
      zx81: { '3D Monster Maze.p': '', 'readme.txt': '' },
      moto: { "L'Aigle d'Or (MO5).k7": '' },
      dragon32: { 'Adventure.cas': tape(0), 'Berserk.rom': '', 'Chuckie Egg.cas': tape(2), 'dragon32.zip': '', 'dragon_fdc.zip': '' }
    }
    for (const [folder, names] of Object.entries(files)) {
      await mkdir(join(root, folder))
      for (const [name, bytes] of Object.entries(names)) await writeFile(join(root, folder, name), bytes)
    }
    const config = { romRoot: root, retroarch: ['retroarch'], eightyOneCore: '/c/81.so', theodoreCore: '/c/theodore.so' } as Config
    const data = await mkdtemp(join(tmpdir(), 'steamtv-data-'))
    const [maze, ...noMore] = await loadRegionalGames(config, 'zx81')
    expect(noMore).toEqual([])
    expect(zx81Command(config, maze).args).toEqual(['-L', '/c/81.so', '-f', maze.path])
    const [aigle] = await loadRegionalGames(config, 'moto')
    expect(motoCommand(config, aigle).args).toEqual(['-L', '/c/theodore.so', '-f', aigle.path])
    const dragon = await loadRegionalGames(config, 'dragon32')
    expect(dragon.map((game) => game.title)).toEqual(['Adventure', 'Berserk', 'Chuckie Egg'])
    const lines = await Promise.all(dragon.map(async (game) => readFile((await dragon32Command(config, game, data)).args.at(-1)!, 'utf8')))
    const roms = `-rompath "${join(root, 'dragon32')}"`
    expect(lines).toEqual([
      `dragon32 -autoboot_delay 4 -autoboot_command CLOAD\\nRUN\\n ${roms} -cass "${dragon[0].path}"\n`,
      `dragon32 ${roms} -cart "${dragon[1].path}"\n`,
      `dragon32 -autoboot_delay 4 -autoboot_command CLOADM:EXEC\\n ${roms} -cass "${dragon[2].path}"\n`
    ])
  })

  it('opens PocketStation, Adam, Plus/4 and Oric games, and never lists their ROMs', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-oric-'))
    const files: Record<string, string[]> = {
      pocketstation: ['Chocobo World.gme', 'pockstat.zip'],
      adam: ["Buck Rogers.ddp", 'CPM.dsk', 'Donkey Kong.col', 'adam.zip', 'adam_ddp.zip', 'adam_kb.zip'],
      plus4: ['Ghost Town.prg', 'Quest (Disk 1).d64', 'Quest (Disk 2).d64'],
      oric: ['Xenon 1.tap', 'Zorgons Revenge.dsk', 'oric1.zip', 'oric_microdisc.zip', 'orica.zip']
    }
    for (const [folder, names] of Object.entries(files)) {
      await mkdir(join(root, folder))
      for (const name of names) await writeFile(join(root, folder, name), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], xplus4Core: '/c/xplus4.so' } as Config
    const data = await mkdtemp(join(tmpdir(), 'steamtv-data-'))
    const line = async (command: Promise<{ args: string[] }>): Promise<string> => readFile((await command).args.at(-1)!, 'utf8')
    const roms = (folder: string): string => `-rompath "${join(root, folder)}"`
    const pocket = await loadRegionalGames(config, 'pocketstation')
    expect(pocket.map((game) => game.title)).toEqual(['Chocobo World'])
    expect(await line(pocketstationCommand(config, pocket[0], data))).toBe(`pockstat ${roms('pocketstation')} -cart "${pocket[0].path}"\n`)
    const adam = await loadRegionalGames(config, 'adam')
    expect(adam.map((game) => game.title)).toEqual(['Buck Rogers', 'CPM', 'Donkey Kong'])
    expect(await Promise.all(adam.map((game) => line(adamCommand(config, game, data))))).toEqual(['cass1', 'flop1', 'cart1'].map((slot, i) => `adam ${roms('adam')} -${slot} "${adam[i].path}"\n`))
    const [ghost, quest, ...noMore] = await loadRegionalGames(config, 'plus4')
    expect(noMore).toEqual([])
    expect((await xplus4Command(config, ghost)).args).toEqual(['-L', '/c/xplus4.so', '-f', join(root, 'plus4', 'Ghost Town.prg')])
    expect((await xplus4Command(config, quest)).args[3]).toMatch(/\.m3u$/)
    const oric = await loadRegionalGames(config, 'oric')
    expect(oric.map((game) => game.title)).toEqual(['Xenon 1', 'Zorgons Revenge'])
    expect(await line(oricCommand(config, oric[0], data))).toBe(`orica -autoboot_delay 4 -autoboot_command CLOAD""\\n ${roms('oric')} -cass "${oric[0].path}"\n`)
    expect(await line(oricCommand(config, oric[1], data))).toBe(`orica -ext microdisc ${roms('oric')} -flop1 "${oric[1].path}"\n`)
  })

  it('lists Type X games by folder or file, and runs them under Proton in their own folder', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-typex-'))
    const files = {
      'Raiden IV': ['game.exe', 'other.exe', 'data.bin'],
      'Trouble Witches.exe': ['Trouble Witches.exe', 'tool.exe'],
      'Battle Fantasia (Japan)': ['run.sh', 'game.exe'],
      'Homura': ['homura_main.exe', 'config.exe'],
      'Unclear': ['a.exe', 'b.exe'],
      '.hidden': ['game.exe']
    }
    for (const [folder, names] of Object.entries(files)) {
      await mkdir(join(root, 'type-x', folder), { recursive: true })
      for (const name of names) await writeFile(join(root, 'type-x', folder, name), '')
    }
    for (const name of ['Shikigami no Shiro III.sh', 'Giga Wing.AppImage', 'dummy.bat', 'systeminfo.txt']) await writeFile(join(root, 'type-x', name), '')
    const config = { romRoot: root, proton: '/p/proton' } as Config
    const games = await loadRegionalGames(config, 'type-x')
    const at = (...path: string[]): string => join(root, 'type-x', ...path)
    expect(games.map((game) => [game.title, game.path])).toEqual([
      ['Battle Fantasia', at('Battle Fantasia (Japan)', 'run.sh')],
      ['Giga Wing', at('Giga Wing.AppImage')],
      ['Homura', at('Homura', 'homura_main.exe')],
      ['Raiden IV', at('Raiden IV', 'game.exe')],
      ['Shikigami no Shiro III', at('Shikigami no Shiro III.sh')],
      ['Trouble Witches', at('Trouble Witches.exe', 'Trouble Witches.exe')]
    ])
    expect(typexCommand(config, games[3])).toMatchObject({ command: '/p/proton', args: ['run', games[3].path], cwd: at('Raiden IV') })
    expect(typexCommand(config, games[3]).env?.STEAM_COMPAT_DATA_PATH).toMatch(/proton\/type-x$/)
    expect(typexCommand(config, games[0])).toEqual({ command: 'bash', args: [games[0].path], cwd: at('Battle Fantasia (Japan)') })
    expect(typexCommand(config, games[1])).toEqual({ command: games[1].path, args: [], cwd: at() })
  })

  it('puts driving games on the racing cabinet and gun, motorcycle, four-player and sit-down table games on theirs, clones too, whatever their board', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-racing-'))
    await mkdir(join(root, 'mame'))
    for (const name of ['outrun.zip', 'outrundx.zip', 'timecris.zip', 'hellngt.zip', 'cabal.zip', 'hangon.zip', 'shangon1.zip', 'simpsons.zip', 'captcomm.zip', 'sf2ce.zip', 'pacman.zip']) await writeFile(join(root, 'mame', name), '')
    process.env.STEAMTV_ARCADE_ROMS = root
    try {
      const games = await arcadeGames({} as Config)
      expect(Object.fromEntries(games.map((g) => [g.id.slice(12), g.cabinet]))).toEqual({ outrun: 'racing', outrundx: 'racing', timecris: 'shooting', hellngt: 'shooting', cabal: undefined, hangon: 'riding', shangon1: 'riding', simpsons: 'party', captcomm: 'party', sf2ce: 'cps', pacman: 'table' })
    } finally {
      delete process.env.STEAMTV_ARCADE_ROMS
    }
  })

  it("lists LaserDisc games by their folders, from both of ES-DE's, and opens them with their own options", async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-ld-'))
    for (const dir of ['laserdisc/lair.daphne', 'laserdisc/sdq.daphne', 'laserdisc/empty.daphne', 'daphne/tq.daphne']) await mkdir(join(root, dir), { recursive: true })
    await writeFile(join(root, 'laserdisc/lair.daphne/lair.txt'), '.\n\n151\tlair.m2v\n')
    await writeFile(join(root, 'laserdisc/sdq.daphne/sdq.txt'), '')
    await writeFile(join(root, 'laserdisc/sdq.daphne/sdq.commands'), '-bank 0 00100001 -bank 1 00000000\r\n')
    await writeFile(join(root, 'daphne/tq.daphne/tq.txt'), '')
    await mkdir(join(root, 'app'))
    const config = { romRoot: root, hypseus: join(root, 'app', 'hypseus.bin') } as Config
    const games = await regionalGames(config, 'laserdisc')
    expect(games.map((g) => [g.id, g.title, g.platform])).toEqual([
      ['laserdisc:lair.daphne', "Dragon's Lair", 'laserdisc'],
      ['laserdisc:sdq.daphne', 'Super Don Quix-ote', 'laserdisc'],
      ['daphne:tq.daphne', "Thayer's Quest", 'laserdisc']
    ])
    const [lair, sdq] = await loadRegionalGames(config, 'laserdisc')
    const film = (name: string): string[] => [name, 'vldp', '-framefile', join(root, 'laserdisc', `${name}.daphne`, `${name}.txt`), '-fullscreen', '-gamepad']
    expect(await hypseusCommand(config, lair)).toEqual({ command: config.hypseus, args: film('lair') })
    await mkdir(join(root, 'app', 'pics'))
    expect((await hypseusCommand(config, sdq)).args).toEqual([...film('sdq'), '-datadir', join(root, 'app'), '-bank', '0', '00100001', '-bank', '1', '00000000'])
  })

  it("names pinball tables without their makers' notes", async () => {
    const names = ['Funhouse (Williams 1990)2.0b.vpx', "JP's Space Cadet v570_VPX8.vpx", 'Gargamel_Park_v4.vpx', 'Attack from Mars LE v4.vpx', 'Robocop(Data East 1989)1.4.vpx', 'Hook (Data East 1992)3.0.vpx', '007 Goldeneye (Sega 1996) 1.4 JPJ - TeamPP.vpx']
    expect(names.map(tableTitle)).toEqual(['Funhouse', "JP's Space Cadet", 'Gargamel Park', 'Attack from Mars LE', 'Robocop', 'Hook', '007 Goldeneye'])
    const root = await mkdtemp(join(tmpdir(), 'steamtv-vpx-'))
    await mkdir(join(root, 'vpinball'))
    for (const name of [names[2], 'Gargamel_Park_v4.directb2s']) await writeFile(join(root, 'vpinball', name), '')
    const config = { romRoot: root, vpinball: '/apps/vpx' } as Config
    const [park, ...rest] = await loadRegionalGames(config, 'vpinball')
    expect([park.title, rest]).toEqual(['Gargamel Park', []])
    expect(vpinballCommand(config, park)).toEqual({ command: '/apps/vpx', args: ['-play', park.path] })
  })

  it("lists an Atari ST game's disks, those of one zip too", async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-st-'))
    const data = join(root, 'data')
    await mkdir(join(root, 'atarist'))
    await writeFile(join(root, 'atarist', 'Oids (Europe).st'), '')
    execFileSync('python3', ['-c', "import sys, zipfile\nwith zipfile.ZipFile(sys.argv[1], 'w') as z:\n  [z.writestr(n, 'x') for n in ('Dungeon Master (Disk 2).stx', 'Dungeon Master (Disk 1).stx', 'readme.txt')]", join(root, 'atarist', 'Dungeon Master.zip')])
    const config = { romRoot: root, retroarch: ['retroarch'], hatariCore: '/cores/h.so' } as Config
    const [master, oids, ...more] = await loadRegionalGames(config, 'atarist')
    expect(more).toEqual([])
    expect((await hatariCommand(config, oids, data)).args).toEqual(['-L', '/cores/h.so', '-f', join(root, 'atarist', 'Oids (Europe).st')])
    const list = await readFile((await hatariCommand(config, master, data)).args[3], 'utf8')
    expect(list).toMatch(/\(Disk 1\)\.stx\n.*\(Disk 2\)\.stx\n$/)
  })

  it('opens a game on its disk or tape, or on a list of them all, zipped or not', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-home-'))
    const data = join(root, 'data')
    for (const file of ['apple2/Karateka.dsk', 'apple2/Ultima (Disk 1).woz', 'apple2/Ultima (Disk 2).woz', 'zxspectrum/Manic Miner.tap']) {
      await mkdir(join(root, file.split('/')[0]), { recursive: true })
      await writeFile(join(root, file), '')
    }
    execFileSync('python3', ['-c', "import sys, zipfile\nwith zipfile.ZipFile(sys.argv[1], 'w') as z:\n  [z.writestr(n, 'x') for n in ('Jet Set Willy.TZX', 'readme.txt')]", join(root, 'zxspectrum', 'Jet Set Willy.zip')])
    const config = { romRoot: root, retroarch: ['retroarch'], appleWinCore: '/cores/a.so', fuseCore: '/cores/f.so' } as Config
    const [karateka, ultima, ...more] = await loadRegionalGames(config, 'apple2')
    expect(more).toEqual([])
    expect((await appleWinCommand(config, karateka, data)).args).toEqual(['-L', '/cores/a.so', '-f', join(root, 'apple2', 'Karateka.dsk')])
    const list = (await appleWinCommand(config, ultima, data)).args[3]
    expect(list).toMatch(/\.m3u$/)
    expect(await readFile(list, 'utf8')).toBe([1, 2].map((d) => join(root, 'apple2', `Ultima (Disk ${d}).woz`) + '\n').join(''))
    const [willy, miner] = await loadRegionalGames(config, 'zxspectrum')
    expect((await fuseCommand(config, miner, data)).args).toEqual(['-L', '/cores/f.so', '-f', join(root, 'zxspectrum', 'Manic Miner.tap')])
    expect((await fuseCommand(config, willy, data)).args[3]).toMatch(/Jet Set Willy\.TZX$/)
  })
})

describe('pc-88 and pc-98', () => {
  it('puts the first two floppies in the drives, zipped or not, each emulator its own way', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-nec-'))
    const data = join(root, 'data')
    for (const file of ['pc88/Ys (Disk A).d88', 'pc88/Ys (Disk B).d88', 'pc88/Thexder.d88', 'pc98/Rusty (Disk 1).hdm', 'pc98/Rusty (Disk 2).hdm', 'pc98/Rusty (Disk 3).hdm', 'pc98/Policenauts.hdi']) {
      await mkdir(join(root, file.split('/')[0]), { recursive: true })
      await writeFile(join(root, file), '')
    }
    execFileSync('python3', ['-c', "import sys, zipfile\nwith zipfile.ZipFile(sys.argv[1], 'w') as z:\n  [z.writestr(n, 'x') for n in ('Brandish/Brandish (Disk 2).FDI', 'Brandish/Brandish (Disk 1).FDI', 'readme.txt')]", join(root, 'pc98', 'Brandish.zip')])
    const config = { romRoot: root, retroarch: ['retroarch'], quasi88Core: '/cores/q.so', np2kaiCore: '/cores/n.so' } as Config
    const [thexder, ys] = await loadRegionalGames(config, 'pc88')
    expect((await quasi88Command(config, thexder, data)).args).toEqual(['-L', '/cores/q.so', '-f', join(root, 'pc88', 'Thexder.d88')])
    const list = (await quasi88Command(config, ys, data)).args[3]
    expect(await readFile(list, 'utf8')).toBe(['A', 'B'].map((d) => join(root, 'pc88', `Ys (Disk ${d}).d88`) + '\n').join(''))
    const [brandish, policenauts, rusty, ...rest] = await loadRegionalGames(config, 'pc98')
    expect(rest).toEqual([])
    expect((await np2kaiCommand(config, policenauts, data)).args[3]).toBe(join(root, 'pc98', 'Policenauts.hdi'))
    const line = async (game: typeof rusty): Promise<string> => readFile((await np2kaiCommand(config, game, data)).args[3], 'utf8')
    expect(await line(rusty)).toBe(`np2kai "${join(root, 'pc98', 'Rusty (Disk 1).hdm')}" "${join(root, 'pc98', 'Rusty (Disk 2).hdm')}"\n`)
    expect(await line(brandish)).toMatch(/^np2kai ".*Brandish \(Disk 1\)\.FDI" ".*Brandish \(Disk 2\)\.FDI"\n$/)
  })
})

describe('fm towns', () => {
  it('lists a CD game once, not its tracks, and opens it in Geartowns', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-towns-'))
    await mkdir(join(root, 'fmtowns'))
    for (const file of ['Viewpoint (Japan).cue', 'Viewpoint (Japan) (Track 01).bin', 'Viewpoint (Japan) (Track 02).bin', 'systeminfo.txt']) await writeFile(join(root, 'fmtowns', file), '')
    const config = { romRoot: root, retroarch: ['retroarch'], geartownsCore: '/cores/g.so' } as Config
    expect((await regionalGames(config, 'fmtowns')).map((g) => [g.id, g.title])).toEqual([['fmtowns:Viewpoint (Japan).cue', 'Viewpoint']])
    expect(gameTab('fmtowns:Viewpoint (Japan).cue')).toBe('fmtowns')
    const [game] = await loadRegionalGames(config, 'fmtowns')
    expect((await regionalCommand(config, 'fmtowns', game)).args).toEqual(['-L', '/cores/g.so', '-f', join(root, 'fmtowns', 'Viewpoint (Japan).cue')])
  })
})

describe('atari 800 and sharp x1', () => {
  it('lists the Atari 800 and the XEGS on a tab each, with short names in full, and opens them', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-atari-'))
    for (const file of ['atari800/M.U.L.E. (1983)(Electronic Arts).atr', 'atarixe/brnblstr.zip', 'atarixe/dummy.a52', 'x1/Xevious (Disk 1).d88', 'x1/Xevious (Disk 2).d88']) {
      await mkdir(join(root, file.split('/')[0]), { recursive: true })
      await writeFile(join(root, file), '')
    }
    const config = { romRoot: root, retroarch: ['retroarch'], atari800Core: '/cores/a.so', x1Core: '/cores/x1.so' } as Config
    expect((await regionalGames(config, 'atari800')).map((g) => g.id)).toEqual(['atari800:M.U.L.E. (1983)(Electronic Arts).atr'])
    expect((await regionalGames(config, 'atarixe')).map((g) => g.id)).toEqual(['atarixe:brnblstr.zip'])
    expect((await regionalGames(config, 'atarixe'))[0].title).toBe('Barnyard Blaster')
    expect(gameTab('atarixe:brnblstr.zip')).toBe('atarixe')
    const [barnyard] = await loadRegionalGames(config, 'atarixe')
    expect(await atari800Command(config, barnyard)).toEqual({ command: 'retroarch', args: ['-L', '/cores/a.so', '-f', barnyard.path] })
    const [xevious, ...rest] = await loadRegionalGames(config, 'x1')
    expect(rest).toEqual([])
    expect((await regionalCommand(config, 'x1', xevious)).args).toEqual(['-L', '/cores/x1.so', '-f', join(root, 'x1', 'Xevious (Disk 1).d88')])
  })
})

describe('x68000', () => {
  it('puts a game\'s disks in order, without other dumps of them', () => {
    expect(orderDisks(['a (Disk A) [Alt 1].hdm', 'a (Disk B).hdm', 'a (Disk A).hdm', 'read.txt'])).toEqual(['a (Disk A).hdm', 'a (Disk B).hdm'])
    expect(orderDisks(['a (Disk 10).hdm', 'a (Disk 2).hdm', 'a (System disk).hdm'])).toEqual(['a (System disk).hdm', 'a (Disk 2).hdm', 'a (Disk 10).hdm'])
    expect(orderDisks(['a [Alt 1].hdm'])).toEqual(['a [Alt 1].hdm'])
    expect(orderDisks(['a (Disk 1).hdm', 'a.hdf'])).toEqual(['a.hdf'])
  })

  it('opens a zip\'s disks as a list, unpacked once so saves on them stay, and loose sets too', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-x68-'))
    const data = join(root, 'data')
    await mkdir(join(root, 'x68000'))
    const zip = join(root, 'x68000', 'Salamander [FD].zip')
    execFileSync('python3', ['-c', "import sys, zipfile\nz = zipfile.ZipFile(sys.argv[1], 'w')\nfor n in ('alts/S (Disk A) [Alt 1].hdm', 'S (Disk A).hdm', '../S (Disk B).hdm', 'read.txt'): z.writestr(n, n)\nz.close()", zip])
    for (const file of ['Mad Stalker (Disk A).hdm', 'Mad Stalker (Disk B).hdm', 'Solo.xdf', 'Zapped.zip', 'systeminfo.txt']) await writeFile(join(root, 'x68000', file), 'x')
    const config = { romRoot: root, retroarch: ['retroarch'], px68kCore: '/cores/px68k.so' } as Config
    const games = await loadRegionalGames(config, 'x68000')
    expect(games.map((g) => g.title)).toEqual(['Mad Stalker', 'Salamander', 'Solo', 'Zapped'])
    const lines = async (list: string): Promise<string[]> => (await readFile(list, 'utf8')).trim().split('\n')

    const { command, args } = await px68kCommand(config, games[1], data)
    expect([command, ...args.slice(0, 3)]).toEqual(['retroarch', '-L', '/cores/px68k.so', '-f'])
    const disks = await lines(args[3])
    expect(disks.map((d) => basename(d))).toEqual(['S (Disk A).hdm', 'S (Disk B).hdm'])
    expect(disks.every((d) => d.startsWith(data))).toBe(true)
    await writeFile(disks[1], 'saved')
    await px68kCommand(config, games[1], data)
    expect(await readFile(disks[1], 'utf8')).toBe('saved')

    expect((await lines(await x68000Content(games[0], data))).map((d) => basename(d))).toEqual(['Mad Stalker (Disk A).hdm', 'Mad Stalker (Disk B).hdm'])
    expect(await x68000Content(games[2], data)).toBe(games[2].path)
    // A zip that won't open goes to the core as it is.
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await x68000Content(games[3], data)).toBe(games[3].path)
    error.mockRestore()
  })
})

describe('famicom and disk system', () => {
  it('lists roms/famicom and roms/fds as tabs of their own, and opens both in Mesen', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-famicom-'))
    await mkdir(join(root, 'famicom'))
    await mkdir(join(root, 'fds'))
    for (const name of ['famicom/Gimmick! (Japan).zip', 'famicom/Mother (Japan).nes', 'famicom/readme.txt', 'fds/Zelda no Densetsu (Japan).fds', 'fds/disksys.rom']) await writeFile(join(root, name), '')
    const config = { romRoot: root, retroarch: ['retroarch'], mesenCore: '/cores/mesen_libretro.so' } as Config
    expect((await loadFamicomGames(config)).map((g) => g.id)).toEqual(['famicom:Gimmick! (Japan).zip', 'famicom:Mother (Japan).nes'])
    const [zelda, ...others] = await loadFdsGames(config)
    expect(others).toEqual([])
    expect([zelda.id, zelda.title]).toEqual(['fds:Zelda no Densetsu (Japan).fds', 'Zelda no Densetsu'])
    expect(mesenCommand(config, zelda)).toEqual({ command: 'retroarch', args: ['-L', '/cores/mesen_libretro.so', '-f', join(root, 'fds', 'Zelda no Densetsu (Japan).fds')] })
    expect(gameTab(zelda.id)).toBe('fds')
  })
})

describe('amiga', () => {
  it('lists roms/amiga, one entry for a game on several disks, and opens them in PUAE', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-amiga-'))
    await mkdir(join(root, 'amiga'))
    for (const name of ['Turrican II - The Final Fight (Europe).zip', 'Chaos Engine, The (Europe) (Disk 2).adf', 'Chaos Engine, The (Europe) (Disk 1).adf', 'Zool.lha', 'readme.txt']) await writeFile(join(root, 'amiga', name), '')
    const config = { romRoot: root, retroarch: ['retroarch'], puaeCore: '/cores/puae_libretro.so' } as Config
    const games = await loadAmigaGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([
      ['amiga:Chaos Engine, The (Europe) (Disk 1).adf', 'The Chaos Engine'],
      ['amiga:Turrican II - The Final Fight (Europe).zip', 'Turrican II - The Final Fight'],
      ['amiga:Zool.lha', 'Zool']
    ])
    expect(games[0].discs).toHaveLength(2)
    expect(puaeCommand(config, { ...games[1], path: await amigaContent(games[1]) })).toEqual({ command: 'retroarch', args: ['-L', '/cores/puae_libretro.so', '-f', join(root, 'amiga', 'Turrican II - The Final Fight (Europe).zip')] })
    expect(gameTab(games[1].id)).toBe('amiga')
  })
})

describe('the systems added 2026-12-23', () => {
  const library = async (files: string[]): Promise<Config> => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-new-'))
    for (const file of files) {
      await mkdir(dirname(join(root, file)), { recursive: true })
      await writeFile(join(root, file), '')
    }
    return { romRoot: root, retroarch: ['retroarch'], beetleNgpCore: '/cores/ngp.so', beetleWswanCore: '/cores/wswan.so', cap32Core: '/cores/cap32.so' } as Config
  }

  it('lists roms/ngp apart from the Color', async () => {
    const config = await library(['ngp/King of Fighters R-1 (Japan, Europe).ngp', 'ngpc/Sonic (World).ngc'])
    const games = await loadNgpGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['ngp:King of Fighters R-1 (Japan, Europe).ngp', 'King of Fighters R-1']])
    expect(beetleNgpCommand(config, games[0]).args).toEqual(['-L', '/cores/ngp.so', '-f', join(config.romRoot!, 'ngp', 'King of Fighters R-1 (Japan, Europe).ngp')])
    expect(gameTab(games[0].id)).toBe('ngp')
  })

  it('lists both WonderSwans on one tab', async () => {
    const config = await library(['wonderswancolor/Riviera (Japan).wsc', 'wonderswan/Gunpey (Japan).ws'])
    const games = await loadWonderSwanGames(config)
    expect(games.map((g) => g.id)).toEqual(['wonderswan:Gunpey (Japan).ws', 'wonderswancolor:Riviera (Japan).wsc'])
    expect(games.map((g) => gameTab(g.id))).toEqual(['wonderswancolor', 'wonderswancolor'])
    expect(beetleWswanCommand(config, games[0]).args).toEqual(['-L', '/cores/wswan.so', '-f', join(config.romRoot!, 'wonderswan', 'Gunpey (Japan).ws')])
  })

  it('lists GX4000 cartridges, not disks', async () => {
    const config = await library(['gx4000/Pang (1990)(Ocean).cpr', 'gx4000/Klax (1990)(Domark).zip', 'gx4000/Other_Disk1.adf'])
    const games = await loadGx4000Games(config)
    expect(games.map((g) => g.title)).toEqual(['Klax', 'Pang'])
    expect(cap32Command(config, games[1]).args).toEqual(['-L', '/cores/cap32.so', '-f', join(config.romRoot!, 'gx4000', 'Pang (1990)(Ocean).cpr')])
  })

  it('sets Caprice32 up for cartridges once, keeping later changes', async () => {
    const config = await library(['gx4000/Pang (1990)(Ocean).cpr'])
    const [game] = await loadGx4000Games(config)
    const options = join(config.romRoot!, 'config', 'cap32')
    await setCap32Options(game, options)
    expect(await readFile(join(options, 'gx4000.opt'), 'utf8')).toContain('cap32_model = "6128+ (experimental)"')
    await writeFile(join(options, 'gx4000.opt'), 'changed')
    await setCap32Options(game, options)
    expect(await readFile(join(options, 'gx4000.opt'), 'utf8')).toBe('changed')
  })

  it('lists roms/switch2 apart from the Switch, and finds its emulator by name', async () => {
    const config = await library(['switch2/Homebrew Two/Homebrew Two [0400000000010000][v0].nsp', 'switch/Homebrew One.xci', 'apps/Eden-Linux.AppImage', 'apps/Eglantine-x86_64.AppImage'])
    const games = await loadSwitch2Games(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['switch2:Homebrew Two', 'Homebrew Two']])
    expect(gameTab(games[0].id)).toBe('switch2')
    const apps = join(config.romRoot!, 'apps')
    expect(switch2Path(config, apps)).toBe(join(apps, 'Eglantine-x86_64.AppImage'))
    expect(switch2Path(config, join(config.romRoot!, 'switch'))).toBeUndefined()
    expect(switch2Path({ ...config, switch2: '/opt/other' }, apps)).toBe('/opt/other')
  })
})

describe('dos', () => {
  it('lists roms/dos, zips and disc images but no loose programs, and opens them in DOSBox Pure', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-dos-'))
    await mkdir(join(root, 'dos', 'Doom'), { recursive: true })
    for (const name of ['Jazz Jackrabbit (USA).zip', 'Blood [b1] (1997)(GT Interactive Software Corp.) [Action].zip', 'Commander Keen Combo CD (USA).cue', 'Commander Keen Combo CD (USA).bin', 'HEXEN.WAD', 'Doom/SETUP.EXE']) await writeFile(join(root, 'dos', name), '')
    const config = { romRoot: root, retroarch: ['retroarch'], dosboxCore: '/cores/dosbox_pure_libretro.so' } as Config
    const games = await loadDosGames(config)
    expect(games.map((g) => g.title)).toEqual(['Blood', 'Commander Keen Combo CD', 'Jazz Jackrabbit'])
    expect(dosboxCommand(config, await dosContent(games[2]))).toEqual({ command: 'retroarch', args: ['-L', '/cores/dosbox_pure_libretro.so', '-f', join(root, 'dos', 'Jazz Jackrabbit (USA).zip')] })
    expect(gameTab(games[2].id)).toBe('dos')
  })
})

describe('commodore 64', () => {
  it('lists roms/c64, one entry for a game on several disks, and opens them in VICE', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-c64-'))
    await mkdir(join(root, 'c64'))
    for (const name of ['Turrican (USA).zip', 'Last Ninja, The (USA) (Disk 2).d64', 'Last Ninja, The (USA) (Disk 1).d64', 'readme.txt']) await writeFile(join(root, 'c64', name), '')
    const config = { romRoot: root, retroarch: ['retroarch'], viceCore: '/cores/vice_x64sc_libretro.so' } as Config
    const games = await loadC64Games(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([
      ['c64:Last Ninja, The (USA) (Disk 1).d64', 'The Last Ninja'],
      ['c64:Turrican (USA).zip', 'Turrican']
    ])
    expect(games[0].discs).toHaveLength(2)
    const content = await c64Content(games[1])
    expect(viceCommand(config, content)).toEqual({ command: 'retroarch', args: ['-L', '/cores/vice_x64sc_libretro.so', '-f', join(root, 'c64', 'Turrican (USA).zip')] })
    expect(gameTab(games[1].id)).toBe('c64')
  })

  it('opens the first of several zipped disks, as VICE takes each zip as a game', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-c64-'))
    await mkdir(join(root, 'c64'))
    for (const n of [2, 1]) await writeFile(join(root, 'c64', `Maniac Mansion (USA) (Disk ${n}).zip`), '')
    const [game] = await loadC64Games({ romRoot: root } as Config)
    expect(await c64Content(game)).toBe(join(root, 'c64', 'Maniac Mansion (USA) (Disk 1).zip'))
  })
})

describe('game gear', () => {
  it('lists roms/gamegear and opens them in Genesis Plus GX', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-gg-'))
    await mkdir(join(root, 'gamegear'))
    await writeFile(join(root, 'gamegear', 'Sonic the Hedgehog (World).gg'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], genesisPlusGxCore: '/cores/genesis_plus_gx_libretro.so' } as Config
    const games = await loadGameGearGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['gamegear:Sonic the Hedgehog (World).gg', 'Sonic the Hedgehog']])
    expect(gameGearCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/genesis_plus_gx_libretro.so', '-f', join(root, 'gamegear', 'Sonic the Hedgehog (World).gg')] })
    expect(gameTab(games[0].id)).toBe('gamegear')
  })
})

describe('nintendo 3ds', () => {
  it('lists roms/n3ds (but not installable .cia files) and opens them full-screen in Azahar', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-3ds-'))
    await mkdir(join(root, 'n3ds'))
    await writeFile(join(root, 'n3ds', 'Mario Kart 7 (USA) (En,Fr,Es).3ds'), '')
    await writeFile(join(root, 'n3ds', 'Some Update (USA).cia'), '')
    const config = { romRoot: root, azahar: ['/apps/azahar.AppImage'] } as Config
    const games = await loadN3dsGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['n3ds:Mario Kart 7 (USA) (En,Fr,Es).3ds', 'Mario Kart 7']])
    expect(azaharCommand(config, games[0])).toEqual({ command: '/apps/azahar.AppImage', args: ['-f', join(root, 'n3ds', 'Mario Kart 7 (USA) (En,Fr,Es).3ds')] })
    expect(gameTab(games[0].id)).toBe('n3ds')
  })
})

describe('atari 7800', () => {
  it('lists roms/atari7800 and opens them in ProSystem', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-7800-'))
    await mkdir(join(root, 'atari7800'))
    await writeFile(join(root, 'atari7800', 'Ms. Pac-Man (USA).a78'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], prosystemCore: '/cores/prosystem_libretro.so' } as Config
    const games = await loadAtari7800Games(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['atari7800:Ms. Pac-Man (USA).a78', 'Ms. Pac-Man']])
    expect(prosystemCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/prosystem_libretro.so', '-f', join(root, 'atari7800', 'Ms. Pac-Man (USA).a78')] })
    expect(gameTab(games[0].id)).toBe('atari7800')
  })
})

describe('pico-8', () => {
  it('lists roms/pico8 by name and opens them in Retro8, or in PICO-8 itself', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-pico8-'))
    await mkdir(join(root, 'pico8'))
    for (const file of ['Acceler-8 (v3.0).p8.png', 'Celeste.p8', 'readme.txt']) await writeFile(join(root, 'pico8', file), '')
    const config = { romRoot: root, retroarch: ['retroarch'], retro8Core: '/cores/retro8_libretro.so' } as Config
    const games = await loadPico8Games(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['pico8:Acceler-8 (v3.0).p8.png', 'Acceler-8'], ['pico8:Celeste.p8', 'Celeste']])
    const file = join(root, 'pico8', 'Celeste.p8')
    if (!pico8Path(config)) expect(pico8Command(config, games[1])).toEqual({ command: 'retroarch', args: ['-L', '/cores/retro8_libretro.so', '-f', file] })
    expect(pico8Command({ ...config, pico8: '/apps/pico8' }, games[1])).toEqual({ command: '/apps/pico8', args: ['-root_path', join(root, 'pico8'), '-run', file] })
    expect(gameTab(games[0].id)).toBe('pico8')
    // A cartridge saved as a picture is its own cover when there's no other.
    expect((await pico8Games(config)).map((g) => g.localPortrait)).toEqual([join(root, 'pico8', 'Acceler-8 (v3.0).p8.png'), undefined])
  })
})

describe('wasm-4', () => {
  it('lists roms/wasm4 and opens them in the WASM-4 core', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-wasm4-'))
    await mkdir(join(root, 'wasm4'))
    await writeFile(join(root, 'wasm4', 'Watris.wasm'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], wasm4Core: '/cores/wasm4_libretro.so' } as Config
    const games = await loadWasm4Games(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['wasm4:Watris.wasm', 'Watris']])
    expect(wasm4Command(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/wasm4_libretro.so', '-f', join(root, 'wasm4', 'Watris.wasm')] })
    expect(gameTab(games[0].id)).toBe('wasm4')
  })
})

describe('cd-i', () => {
  it('lists roms/cdimono1 and opens them in SAME CDi', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-cdimono1-'))
    await mkdir(join(root, 'cdimono1'))
    await writeFile(join(root, 'cdimono1', 'Hotel Mario (USA).chd'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], cdiCore: '/cores/same_cdi_libretro.so' } as Config
    const games = await loadCdIGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['cdimono1:Hotel Mario (USA).chd', 'Hotel Mario']])
    expect(cdiCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/same_cdi_libretro.so', '-f', join(root, 'cdimono1', 'Hotel Mario (USA).chd')] })
    expect(gameTab(games[0].id)).toBe('cdimono1')
  })
})

describe('colecovision', () => {
  it('lists roms/colecovision and opens them in Gearcoleco', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-colecovision-'))
    await mkdir(join(root, 'colecovision'))
    await writeFile(join(root, 'colecovision', 'Donkey Kong (USA).col'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], colecoCore: '/cores/gearcoleco_libretro.so' } as Config
    const games = await loadColecoVisionGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['colecovision:Donkey Kong (USA).col', 'Donkey Kong']])
    expect(colecoCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/gearcoleco_libretro.so', '-f', join(root, 'colecovision', 'Donkey Kong (USA).col')] })
    expect(gameTab(games[0].id)).toBe('colecovision')
  })
})

describe('intellivision', () => {
  it('lists roms/intellivision and opens them in FreeIntv', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-intellivision-'))
    await mkdir(join(root, 'intellivision'))
    await writeFile(join(root, 'intellivision', 'Astrosmash (USA).int'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], intellivisionCore: '/cores/freeintv_libretro.so' } as Config
    const games = await loadIntellivisionGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['intellivision:Astrosmash (USA).int', 'Astrosmash']])
    expect(intellivisionCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/freeintv_libretro.so', '-f', join(root, 'intellivision', 'Astrosmash (USA).int')] })
    expect(gameTab(games[0].id)).toBe('intellivision')
  })
})

describe('odyssey2', () => {
  it('lists roms/odyssey2 and opens them in O2EM', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-odyssey2-'))
    await mkdir(join(root, 'odyssey2'))
    await writeFile(join(root, 'odyssey2', 'Pick Axe Pete! (USA).bin'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], odyssey2Core: '/cores/o2em_libretro.so' } as Config
    const games = await loadOdyssey2Games(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['odyssey2:Pick Axe Pete! (USA).bin', 'Pick Axe Pete!']])
    expect(odyssey2Command(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/o2em_libretro.so', '-f', join(root, 'odyssey2', 'Pick Axe Pete! (USA).bin')] })
    expect(gameTab(games[0].id)).toBe('odyssey2')
  })
})

describe('gameandwatch', () => {
  it('lists roms/gameandwatch and opens them in GW', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-gameandwatch-'))
    await mkdir(join(root, 'gameandwatch'))
    await writeFile(join(root, 'gameandwatch', 'Ball (Nintendo, Silver).mgw'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], gameandwatchCore: '/cores/gw_libretro.so' } as Config
    const games = await loadGameAndWatchGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['gameandwatch:Ball (Nintendo, Silver).mgw', 'Ball']])
    expect(gameandwatchCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/gw_libretro.so', '-f', join(root, 'gameandwatch', 'Ball (Nintendo, Silver).mgw')] })
    expect(gameTab(games[0].id)).toBe('gameandwatch')
  })

  it('keeps different games with one name apart, and looks in roms/lcdgames too', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-lcdgames-'))
    await mkdir(join(root, 'gameandwatch'))
    await mkdir(join(root, 'lcdgames'))
    for (const file of ['Donkey Kong Jr. (Coleco).mgw', 'Donkey Kong Jr. (Nintendo, Table Top).mgw', 'Fire (Nintendo, Wide Screen).mgw', 'metadata.txt'])
      await writeFile(join(root, 'lcdgames', file), '')
    const games = await loadGameAndWatchGames({ romRoot: root } as Config)
    expect(games.map((g) => g.title)).toEqual(['Donkey Kong Jr. (Coleco)', 'Donkey Kong Jr. (Table Top)', 'Fire'])
  })
})

describe('pokemini', () => {
  it('lists roms/pokemini and opens them in PokeMini', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-pokemini-'))
    await mkdir(join(root, 'pokemini'))
    await writeFile(join(root, 'pokemini', 'Pokemon Zany Cards (USA).min'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], pokeminiCore: '/cores/pokemini_libretro.so' } as Config
    const games = await loadPokeMiniGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['pokemini:Pokemon Zany Cards (USA).min', 'Pokemon Zany Cards']])
    expect(pokeminiCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/pokemini_libretro.so', '-f', join(root, 'pokemini', 'Pokemon Zany Cards (USA).min')] })
    expect(gameTab(games[0].id)).toBe('pokemini')
  })
})

describe('megaduck', () => {
  it('lists roms/megaduck and opens them in SameDuck', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-megaduck-'))
    await mkdir(join(root, 'megaduck'))
    await writeFile(join(root, 'megaduck', 'Puppet Knight (USA).bin'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], megaduckCore: '/cores/sameduck_libretro.so' } as Config
    const games = await loadMegaDuckGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['megaduck:Puppet Knight (USA).bin', 'Puppet Knight']])
    expect(megaduckCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/sameduck_libretro.so', '-f', join(root, 'megaduck', 'Puppet Knight (USA).bin')] })
    expect(gameTab(games[0].id)).toBe('megaduck')
  })
})

describe('supervision', () => {
  it('lists roms/supervision and opens them in Potator', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-supervision-'))
    await mkdir(join(root, 'supervision'))
    await writeFile(join(root, 'supervision', 'Crystball (USA).sv'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], supervisionCore: '/cores/potator_libretro.so' } as Config
    const games = await loadSupervisionGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['supervision:Crystball (USA).sv', 'Crystball']])
    expect(supervisionCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/potator_libretro.so', '-f', join(root, 'supervision', 'Crystball (USA).sv')] })
    expect(gameTab(games[0].id)).toBe('supervision')
  })
})

describe('n-gage', () => {
  it('lists the zipped game cards of roms/ngage, not .rar files, and opens them in EKA2L1 by name', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-ngage-'))
    await mkdir(join(root, 'ngage'))
    await writeFile(join(root, 'ngage', 'Ashen.zip'), '')
    await writeFile(join(root, 'ngage', 'Pocket Kingdom.rar'), '')
    const config = { romRoot: root, eka2l1: '/apps/eka2l1' } as Config
    const games = await loadNgageGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['ngage:Ashen.zip', 'Ashen']])
    expect(eka2l1Command(config, games[0])).toEqual({ command: '/apps/eka2l1', args: ['--fullscreen', '--device', 'RH-29', '--mount', join(root, 'ngage', 'Ashen.zip'), '--run', 'Ashen'] })
    expect(gameTab(games[0].id)).toBe('ngage')
  })
})

describe('atari 2600', () => {
  it('lists roms/atari2600 and opens them in Stella', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-atari2600-'))
    await mkdir(join(root, 'atari2600'))
    await writeFile(join(root, 'atari2600', 'Pitfall! (USA).a26'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], stellaCore: '/cores/stella_libretro.so' } as Config
    const games = await loadAtari2600Games(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['atari2600:Pitfall! (USA).a26', 'Pitfall!']])
    expect(stellaCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/stella_libretro.so', '-f', join(root, 'atari2600', 'Pitfall! (USA).a26')] })
    expect(gameTab(games[0].id)).toBe('atari2600')
  })
})

describe('virtual boy', () => {
  it('lists roms/virtualboy and opens them in Beetle VB', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-virtualboy-'))
    await mkdir(join(root, 'virtualboy'))
    await writeFile(join(root, 'virtualboy', 'Mario Clash (Japan, USA).vb'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], beetleVbCore: '/cores/mednafen_vb_libretro.so' } as Config
    const games = await loadVirtualBoyGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['virtualboy:Mario Clash (Japan, USA).vb', 'Mario Clash']])
    expect(beetleVbCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/mednafen_vb_libretro.so', '-f', join(root, 'virtualboy', 'Mario Clash (Japan, USA).vb')] })
    expect(gameTab(games[0].id)).toBe('virtualboy')
  })
})

describe('neo geo pocket color', () => {
  it('lists roms/ngpc and opens them in Beetle NeoPop', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-ngpc-'))
    await mkdir(join(root, 'ngpc'))
    await writeFile(join(root, 'ngpc', 'Metal Slug - 1st Mission (World) (En,Ja).ngc'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], beetleNgpCore: '/cores/mednafen_ngp_libretro.so' } as Config
    const games = await loadNgpcGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['ngpc:Metal Slug - 1st Mission (World) (En,Ja).ngc', 'Metal Slug - 1st Mission']])
    expect(beetleNgpCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/mednafen_ngp_libretro.so', '-f', join(root, 'ngpc', 'Metal Slug - 1st Mission (World) (En,Ja).ngc')] })
    expect(gameTab(games[0].id)).toBe('ngpc')
  })
})

describe('nintendo ds', () => {
  it('lists roms/nds and opens them full-screen in melonDS', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-nds-'))
    await mkdir(join(root, 'nds'))
    await writeFile(join(root, 'nds', 'Mario Kart DS (USA, Australia) (En,Fr,Es).nds'), '')
    await writeFile(join(root, 'nds', 'bios7.bin'), '')
    const config = { romRoot: root, melonds: ['melonDS'] } as Config
    const games = await loadNdsGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['nds:Mario Kart DS (USA, Australia) (En,Fr,Es).nds', 'Mario Kart DS']])
    expect(melondsCommand(config, games[0])).toEqual({ command: 'melonDS', args: ['-f', join(root, 'nds', 'Mario Kart DS (USA, Australia) (En,Fr,Es).nds')] })
    expect(gameTab(games[0].id)).toBe('nds')
  })
})

describe('atari lynx', () => {
  it('lists roms/atarilynx and opens them in the Lynx core', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-lynx-'))
    await mkdir(join(root, 'atarilynx'))
    await writeFile(join(root, 'atarilynx', 'Batman Returns (USA, Europe).lnx'), '')
    await writeFile(join(root, 'atarilynx', 'lynxboot.img'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], lynxCore: '/cores/handy_libretro.so' } as Config
    const games = await loadLynxGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([['lynx:Batman Returns (USA, Europe).lnx', 'Batman Returns']])
    expect(lynxCommand(config, games[0])).toEqual({ command: 'retroarch', args: ['-L', '/cores/handy_libretro.so', '-f', join(root, 'atarilynx', 'Batman Returns (USA, Europe).lnx')] })
    expect(gameTab(games[0].id)).toBe('lynx')
  })
})

describe('ps vita', () => {
  it("lists the games installed in Vita3K's ux0, and runs them by title id", async () => {
    const ux0 = await mkdtemp(join(tmpdir(), 'steamtv-vita-'))
    const app = async (id: string, values: Record<string, string>): Promise<void> => {
      await mkdir(join(ux0, 'app', id, 'sce_sys'), { recursive: true })
      await writeFile(join(ux0, 'app', id, 'sce_sys', 'param.sfo'), sfo(values))
    }
    await app('PCSE00120', { TITLE: 'Persona 4 Golden', TITLE_ID: 'PCSE00120', CATEGORY: 'gd' })
    await app('PCSB00245', { TITLE: 'Gravity Rush™', TITLE_ID: 'PCSB00245', CATEGORY: 'gdc' })
    // Not games: a system app.
    await app('NPXS10007', { TITLE: 'Welcome Park', TITLE_ID: 'NPXS10007', CATEGORY: 'ms' })
    const config = { vitaUx0: ux0, vita3k: '/apps/Vita3K/Vita3K' } as Config
    const games = await loadVitaGames(config)
    expect(games.map((g) => [g.id, g.title])).toEqual([
      ['psvita:PCSB00245', 'Gravity Rush'],
      ['psvita:PCSE00120', 'Persona 4 Golden']
    ])
    expect(vita3kCommand(config, games[1])).toEqual({ command: '/apps/Vita3K/Vita3K', args: ['-F', '-r', 'PCSE00120'] })
    expect(vitaPrefPath("pref-path: '/run/media/deck/SD/Emulation/storage/Vita3K/'\nother: 1")).toBe('/run/media/deck/SD/Emulation/storage/Vita3K/')
    expect(vitaPrefPath('other: 1')).toBeUndefined()
    expect(gameTab('psvita:PCSE00120')).toBe('psvita')
  })
})

describe('ps4', () => {
  it('lists dumped game folders by their param.sfo, leaving updates and add-ons out, and boots eboot.bin in ShadPS4', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-ps4-'))
    const game = async (folder: string, values: Record<string, string>, picture = false): Promise<void> => {
      await mkdir(join(root, folder, 'sce_sys'), { recursive: true })
      await writeFile(join(root, folder, 'eboot.bin'), '')
      await writeFile(join(root, folder, 'sce_sys', 'param.sfo'), sfo(values))
      if (picture) await writeFile(join(root, folder, 'sce_sys', 'pic1.png'), '')
    }
    await game('CUSA00900', { TITLE: 'Bloodborne™', TITLE_ID: 'CUSA00900', CATEGORY: 'gd' }, true)
    // Dumped into a folder of its own.
    await game('Gravity Rush/CUSA01113', { TITLE: 'Gravity Rush™ Remastered', TITLE_ID: 'CUSA01113', CATEGORY: 'gd' })
    await game('CUSA00900-UPDATE', { TITLE: 'Bloodborne™', TITLE_ID: 'CUSA00900', CATEGORY: 'gp' })
    await game('CUSA00900-DLC', { TITLE: 'The Old Hunters', TITLE_ID: 'CUSA00900', CATEGORY: 'ac' })
    await mkdir(join(root, 'not a game'))
    const config = { romRoot: root, shadps4: '/apps/Shadps4-qt.AppImage' } as Config
    process.env.STEAMTV_PS4_ROMS = root
    try {
      const games = await loadPs4Games(config)
      expect(games.map((g) => [g.id, g.title])).toEqual([
        ['ps4:CUSA00900', 'Bloodborne'],
        ['ps4:CUSA01113', 'Gravity Rush Remastered']
      ])
      expect(games[0].picture).toBe(join(root, 'CUSA00900', 'sce_sys', 'pic1.png'))
      expect(shadps4Command(config, games[1])).toEqual({
        command: '/apps/Shadps4-qt.AppImage',
        args: ['-g', join(root, 'Gravity Rush', 'CUSA01113', 'eboot.bin'), '-f', 'true']
      })
      expect(gameTab('ps4:CUSA00900')).toBe('ps4')
    } finally {
      delete process.env.STEAMTV_PS4_ROMS
    }
  })
})

describe('game boy advance', () => {
  it('lists roms/gba and opens them in mGBA', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-gba-'))
    await mkdir(join(root, 'gba'))
    await writeFile(join(root, 'gba', 'Metroid Fusion (USA).gba'), '')
    await writeFile(join(root, 'gba', 'Advance Wars (USA) (Rev 1).zip'), '')
    await writeFile(join(root, 'gba', 'gba_bios.bin'), '')
    const config = { romRoot: root, retroarch: ['retroarch'], mgbaCore: '/cores/mgba_libretro.so' } as Config
    expect((await gbaGames(config)).map((g) => [g.id, g.title, g.platform])).toEqual([
      ['gba:Advance Wars (USA) (Rev 1).zip', 'Advance Wars', 'gba'],
      ['gba:Metroid Fusion (USA).gba', 'Metroid Fusion', 'gba']
    ])
    const [, fusion] = await loadGbaGames(config)
    expect(mgbaCommand(config, fusion)).toEqual({ command: 'retroarch', args: ['-L', '/cores/mgba_libretro.so', '-f', join(root, 'gba', 'Metroid Fusion (USA).gba')] })
  })
})

describe('arcade', () => {
  it('shortens MAME names to the game', () => {
    expect(arcadeTitle('Street Fighter II: The World Warrior (World 910522)')).toBe('Street Fighter II: The World Warrior')
    expect(arcadeTitle('Metal Slug - Super Vehicle-001')).toBe('Metal Slug - Super Vehicle-001')
    expect(arcadeTitle('Samurai Shodown II / Shin Samurai Spirits - Haohmaru Jigokuhen')).toBe('Samurai Shodown II')
  })

  it('lists Model 2 and 3 sets only when their emulators are installed, and opens them there', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-arcade-model-'))
    await mkdir(join(root, 'model2', 'roms'), { recursive: true })
    await mkdir(join(root, 'model3'), { recursive: true })
    await writeFile(join(root, 'model2', 'emulator_multicpu.exe'), '')
    await writeFile(join(root, 'model2', 'roms', 'daytona.zip'), '')
    await writeFile(join(root, 'model2', 'vf2.zip'), '')
    await writeFile(join(root, 'model3', 'scud.zip'), '')
    const proton = join(root, 'proton')
    await writeFile(proton, '')
    process.env.STEAMTV_ARCADE_ROMS = root
    try {
      // Neither emulator: nothing listed (no Proton for Model 2; Supermodel's Flatpak isn't here).
      expect(await arcadeGames({ romRoot: root, proton: join(root, 'none') } as Config)).toEqual([])

      const config = { romRoot: root, proton, supermodel: ['supermodel'], arcadeGameCores: { 'arcade:model3/scud': 'mame' } } as Config
      const games = await arcadeGames(config)
      const byId = Object.fromEntries(games.map((g) => [g.id, g]))
      expect(Object.keys(byId).sort()).toEqual(['arcade:model2/daytona', 'arcade:model2/vf2', 'arcade:model3/scud'])
      expect(byId['arcade:model2/daytona']).toMatchObject({ system: 'model2', core: 'model2', title: 'Daytona USA' })
      // A chosen RetroArch core doesn't apply to a standalone emulator's set, and there's none to choose.
      expect(byId['arcade:model3/scud']).toMatchObject({ system: 'model3', core: 'supermodel', title: 'Scud Race' })
      expect(arcadeCoreChoices(config, byId['arcade:model3/scud'])).toEqual([])

      expect(arcadeCommand(config, byId['arcade:model3/scud'])).toEqual({
        command: 'supermodel',
        args: ['-fullscreen', join(root, 'model3', 'scud.zip')]
      })
      const model2 = arcadeCommand(config, byId['arcade:model2/daytona'])
      expect(model2).toMatchObject({ command: proton, args: ['run', join(root, 'model2', 'emulator_multicpu.exe'), 'daytona'], cwd: join(root, 'model2') })
      expect(model2.env?.STEAM_COMPAT_DATA_PATH).toMatch(/steamtv\/proton\/model2$/)

      const tab = await loadConsoleTab(config, 'arcade')
      expect(tab.rows.map((row) => [row.id, row.items.length])).toEqual([
        ['model2', 2],
        ['model3', 1],
        ['all', 3]
      ])
    } finally {
      delete process.env.STEAMTV_ARCADE_ROMS
    }
  })

  it("gives Neo Geo and Capcom games in the MAME folders their own cabinets, a Neo Geo folder's none", async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-cabinets-'))
    // kof98k and sf2ce are clones; Ikari Warriors is SNK's, but from before the Neo Geo.
    const files: Record<string, string[]> = { neogeo: ['mslug.zip'], arcade: ['svc.zip'], mame: ['kof98k.zip', 'sf2ce.zip', 'ikari.zip', '720.zip'] }
    for (const [dir, names] of Object.entries(files)) {
      await mkdir(join(root, dir), { recursive: true })
      for (const name of names) await writeFile(join(root, dir, name), '')
    }
    process.env.STEAMTV_ARCADE_ROMS = root
    try {
      const games = await arcadeGames({} as Config)
      expect(Object.fromEntries(games.map((g) => [g.id, g.cabinet]))).toEqual({
        'arcade:neogeo/mslug': undefined,
        'arcade:arcade/svc': 'mvs',
        'arcade:mame/kof98k': 'mvs',
        'arcade:mame/sf2ce': 'cps',
        'arcade:mame/ikari': undefined,
        'arcade:mame/720': undefined
      })
      const all = (await loadConsoleTab({} as Config, 'arcade')).rows.find((row) => row.id === 'all')!
      expect(all.items.find((item) => item.id === 'arcade:arcade/svc')?.cabinet).toBe('mvs')
    } finally {
      delete process.env.STEAMTV_ARCADE_ROMS
    }
  })

  it('finds sets across the boards, names them and leaves BIOS out', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-arcade-'))
    const files: Record<string, string[]> = {
      naomi: ['cvs2.zip', 'naomi.zip'],
      stv: ['astrass.zip', 'stvbios.zip'],
      cps: ['sf2ua.zip', 'dino.nv'],
      cps2: ['sfa3.zip'],
      neogeo: ['mslug.zip', 'neogeo.zip'],
      arcade: ['victlapw.zip', 'cpzn1.zip', 'mystery1.zip', '720.zip']
    }
    for (const [dir, names] of Object.entries(files)) {
      await mkdir(join(root, dir), { recursive: true })
      for (const name of names) await writeFile(join(root, dir, name), '')
    }
    await mkdir(join(root, 'naomi', 'cvs2'))
    await writeFile(join(root, 'naomi', 'cvs2', 'gdl-0008.chd'), '')
    process.env.STEAMTV_ARCADE_ROMS = root
    try {
      const games = await arcadeGames({ arcadeTitles: { mystery1: 'Mystery Game' } } as Config)
      const byId = Object.fromEntries(games.map((g) => [g.id, g]))
      expect(Object.keys(byId).sort()).toEqual([
        'arcade:arcade/720',
        'arcade:arcade/mystery1',
        'arcade:arcade/victlapw',
        'arcade:cps/sf2ua',
        'arcade:cps2/sfa3',
        'arcade:naomi/cvs2',
        'arcade:neogeo/mslug',
        'arcade:stv/astrass'
      ])
      expect(byId['arcade:stv/astrass']).toMatchObject({ system: 'stv', core: 'mame', title: 'Astra SuperStars' })
      expect(byId['arcade:naomi/cvs2']).toMatchObject({ system: 'naomi', core: 'flycast', title: 'Capcom Vs. SNK 2: Mark Of The Millennium 2001' })
      // A clone searches for (and shares) its parent's art.
      expect(byId['arcade:cps/sf2ua']).toMatchObject({ system: 'cps', core: 'fbneo', artTitle: 'Street Fighter II: The World Warrior' })
      expect(byId['arcade:arcade/victlapw'].title).toBe('Ace Driver: Victory Lap')
      expect(byId['arcade:arcade/mystery1'].title).toBe('Mystery Game')
      expect(byId['arcade:arcade/720']).toMatchObject({ system: 'arcade', core: 'mame' })

      // A core chosen for one game is the one it opens in; the board's stays its default.
      const chosen = await arcadeGames({ arcadeGameCores: { 'arcade:arcade/720': 'mame2003_plus' } } as Config)
      expect(chosen.find((g) => g.id === 'arcade:arcade/720')).toMatchObject({ core: 'mame2003_plus', defaultCore: 'mame' })
      expect(chosen.find((g) => g.id === 'arcade:cps2/sfa3')).toMatchObject({ core: 'fbneo', defaultCore: 'fbneo' })

      // Every system with games is a row; ones switched off back in Settings start hidden (Customize
      // shows them). Neo Geo sets are on their own tab, not here.
      const tab = await loadConsoleTab({ arcadeRowsHidden: ['cps'] } as Config, 'arcade')
      expect(tab.rows.map((row) => [row.id, !!row.startsHidden])).toEqual([
        ['naomi', false],
        ['stv', false],
        ['cps1', true],
        ['cps2', true],
        ['arcade', false],
        ['all', false]
      ])
      // Capcom's sets split by board, whatever folder: Street Fighter II on CPS1, Alpha 3 on CPS2.
      expect([byId['arcade:cps/sf2ua'].board, byId['arcade:cps2/sfa3'].board, byId['arcade:arcade/720'].board]).toEqual([1, 2, undefined])
      const split = await loadConsoleTab({ arcadeRowsHidden: ['cps2'] } as Config, 'arcade')
      expect(split.rows.map((row) => [row.id, row.items.length, !!row.startsHidden])).toEqual([
        ['naomi', 1, false],
        ['stv', 1, false],
        ['cps1', 1, false],
        ['cps2', 1, true],
        ['arcade', 3, false],
        ['all', 7, false]
      ])
      const neoGeo = await loadConsoleTab({} as Config, 'neogeo')
      expect(neoGeo.rows.map((row) => row.id)).toEqual(['all'])
      expect(neoGeo.rows[0].items.map((item) => item.id)).toEqual(['arcade:neogeo/mslug'])
    } finally {
      delete process.env.STEAMTV_ARCADE_ROMS
    }
  })
})

describe('libretro thumbnails', () => {
  it('names files the way the thumbnail server does', () => {
    expect(thumbnailName('Street Fighter II: The World Warrior (World 910522)')).toBe('Street Fighter II_ The World Warrior (World 910522)')
    expect(thumbnailName('Cannon Spike / Gun Spike')).toBe('Cannon Spike _ Gun Spike')
  })

  it("takes a disc game's dump name from its first disc", () => {
    const disc = (path: string, discs = [path]) => ({ id: 'x', title: 'x', path, discs })
    expect(dumpName(disc('/r/gc/Metroid Prime 2 - Echoes (USA).rvz'))).toBe('Metroid Prime 2 - Echoes (USA)')
    expect(dumpName(disc('/l/sh.m3u', ['/r/dc/Shenmue (USA) (Disc 1).chd', '/r/dc/Shenmue (USA) (Disc 2).chd']))).toBe('Shenmue (USA)')
  })

  it('finds a cover by exact name, else by title preferring USA', async () => {
    process.env.STEAMTV_THUMBNAIL_CACHE = await mkdtemp(join(tmpdir(), 'steamtv-thumbs-'))
    const listing = ['Ikaruga (Europe)', 'Ikaruga (USA)', 'Ikaruga (Japan)', 'F-Zero GX (Japan)', 'Super Smash Bros. Melee (USA) (Rev 2)']
    vi.stubGlobal('fetch', async () => new Response(listing.map((n) => `<a href="${encodeURIComponent(n)}.png">x</a>`).join('')))
    try {
      const game = (title: string, thumbnailNames?: string[]) => ({ id: 'gamecube:x', title, platform: 'gamecube', artKey: 'k', thumbnailNames })
      expect((await libretroCover(game('Smash', ['Super Smash Bros. Melee (USA) (Rev 2)'])))?.name).toBe('Super Smash Bros. Melee (USA) (Rev 2)')
      expect((await libretroCover(game('Ikaruga', ['Ikaruga (Brazil)'])))?.name).toBe('Ikaruga (USA)')
      expect((await libretroCover(game('F-Zero GX')))?.url).toBe('https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_GameCube/master/Named_Boxarts/F-Zero%20GX%20(Japan).png')
      expect(await libretroCover(game('Metroid Prime'))).toBeNull()
      expect((await libretroCovers(game('Ikaruga'))).map((t) => t.name)).toEqual(['Ikaruga (Europe)', 'Ikaruga (USA)', 'Ikaruga (Japan)'])
    } finally {
      vi.unstubAllGlobals()
      delete process.env.STEAMTV_THUMBNAIL_CACHE
    }
  })

  it("keeps using a week-old listing when the server won't give a new one", async () => {
    const dir = await mkdtemp(join(tmpdir(), 'steamtv-thumbs-'))
    process.env.STEAMTV_THUMBNAIL_CACHE = dir
    const file = join(dir, 'Nintendo - Wii.json')
    await writeFile(file, JSON.stringify(['Super Mario Galaxy (USA)']))
    const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    await utimes(file, monthAgo, monthAgo)
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }))
    try {
      const game = { id: 'wii:x', title: 'Super Mario Galaxy', platform: 'wii', artKey: 'k' }
      expect((await libretroCover(game))?.name).toBe('Super Mario Galaxy (USA)')
      expect(await libretroAvailable('wii')).toBe(true)
      // Never listed, and the server's down: not searchable (and not counted as on its way).
      expect(await libretroAvailable('snes')).toBe(false)
    } finally {
      vi.unstubAllGlobals()
      delete process.env.STEAMTV_THUMBNAIL_CACHE
    }
  })
})

describe('custom apps', () => {
  it('reads your own tiles, kept to the tiles folder, and finds them by shortcut name', () => {
    const config = {
      customApps: [
        { id: 'jme', name: 'Jme', shortcut: 'JME', tile: '../../etc/jme.webp' },
        { id: 'doki', name: 'Doki' },
        { id: '', name: 'nameless' }
      ]
    } as Config
    const apps = customApps(config)
    expect(apps.map((a) => a.id)).toEqual(['jme', 'doki'])
    expect(decodeURIComponent(apps[0].tile!)).toContain(join('.config', 'steamtv', 'tiles', 'jme.webp'))
    expect(apps[1].shortcuts).toEqual(['Doki'])
    expect(customAppFor(config, 'jme')?.id).toBe('jme')
    expect(customAppFor(config, 'Netflix')).toBeUndefined()
  })
})

describe('app setup', () => {
  it('says how each kind of app gets set up', () => {
    expect(appState('netflix', true)).toEqual({ ready: true })
    expect(appState('netflix', false)).toEqual({ ready: false, setup: 'web' })
    expect(appState('esde', false)).toEqual({ ready: false, setup: 'emudeck' })
    expect(appState('someone-elses', false)).toEqual({ ready: false, setup: 'shortcut' })
    // pistonTV's own apps open as they are: no Steam shortcut to ask for.
    for (const own of ['files', 'claude', 'translator']) expect(appState(own, false)).toEqual({ ready: true })
    expect(webShortcuts(['netflix', 'youtube'])).toEqual([
      {
        name: 'Netflix',
        exe: '"flatpak"',
        startDir: './',
        launchOptions: '"run" "com.google.Chrome" "--kiosk" "--start-fullscreen" "--no-first-run" "--noerrdialogs" "https://www.netflix.com/browse"'
      }
    ])
    // On a 4K TV the sites are drawn at 2x, so their text is readable from the couch.
    expect(webShortcuts(['netflix'], 2)[0].launchOptions).toContain('"--force-device-scale-factor=2" "https://www.netflix.com/browse"')
  })

  it.each(shortcutFiles)('adds and updates shortcuts without disturbing the rest, in %s', async (_, file) => {
    const dir = await mkdtemp(join(tmpdir(), 'steamtv-shortcuts-'))
    const vdf = join(dir, 'shortcuts.vdf')
    await writeFile(vdf, await file())
    const before = childObject(parseBinaryVdf(await readFile(vdf)), 'shortcuts')!
    const entries = [...webShortcuts(['netflix']), { name: 'Crunchyroll', exe: '"flatpak"', startDir: './', launchOptions: '"run" "x"' }]
    await writeFile(join(dir, 'entries.json'), JSON.stringify(entries))
    const out = execFileSync('python3', ['session/add-app-shortcuts.py', vdf, join(dir, 'entries.json')]).toString()
    expect(out).toContain('updated Netflix')
    expect(out).toContain('added Crunchyroll')

    const after = childObject(parseBinaryVdf(await readFile(vdf)), 'shortcuts')!
    const byName = (s: VdfObject, name: string) =>
      Object.values(s).find((e) => typeof e === 'object' && Object.entries(e).some(([k, v]) => k.toLowerCase() === 'appname' && v === name)) as VdfObject
    expect(Object.keys(after)).toHaveLength(Object.keys(before).length + 1)
    expect(byName(after, 'Netflix').appid).toBe(byName(before, 'Netflix').appid)
    expect(byName(after, 'Crunchyroll').appid).toBe(shortcutAppId('"flatpak"', 'Crunchyroll'))
    // Everything else is as it was.
    for (const [key, entry] of Object.entries(before)) {
      if (byName(before, 'Netflix') !== entry) expect(after[key]).toEqual(entry)
    }
    expect(existsSync(`${vdf}.vaportv-backup`)).toBe(true)
  })
})

describe('weather location', () => {
  it('turns place search results into names with their country', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({
        results: [
          { name: 'Portland', admin1: 'Oregon', country: 'United States', country_code: 'US', latitude: 45.5, longitude: -122.7 },
          { name: 'Berlin', country: 'Germany', country_code: 'DE', latitude: 52.5, longitude: 13.4 }
        ]
      })
    )
    try {
      expect(await searchPlaces('x')).toEqual([
        { name: 'Portland, Oregon, United States', latitude: 45.5, longitude: -122.7, country: 'US' },
        { name: 'Berlin, Germany', latitude: 52.5, longitude: 13.4, country: 'DE' }
      ])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('controller switched off', () => {
  const flydigi = { id: 'Flydigi VADER3 (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true }
  const steamPad = { id: 'Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)', index: 1, connected: true }

  it("ignores Steam's virtual controller coming and going as a real one connects", () => {
    // What happened on the box: the Flydigi connected and Steam's pad blinked out.
    expect(isSwitchOff(steamPad, [flydigi], 2)).toBe(false)
    expect(isSwitchOff(steamPad, [flydigi], 60_000)).toBe(false)
  })

  it('ignores disconnects just after a controller connected', () => {
    expect(isSwitchOff(flydigi, [steamPad], 1500)).toBe(false)
  })

  it('counts the last real controller going away', () => {
    expect(isSwitchOff(flydigi, [steamPad], 60_000)).toBe(true)
    expect(isSwitchOff(flydigi, [], 60_000)).toBe(true)
  })

  it('not while another real controller is still on', () => {
    const second = { id: 'Xbox Wireless Controller (Vendor: 045e Product: 0b13)', index: 2, connected: true }
    expect(isSwitchOff(flydigi, [steamPad, second], 60_000)).toBe(false)
  })
})

describe('sleep blocks', () => {
  // systemd-inhibit --list --no-legend, as on the box during the photos copy.
  const list = [
    'NetworkManager 0    root 1583  NetworkManager  sleep      NetworkManager needs to turn off networks   delay',
    'Realtime Kit   0    root 1781  rtkit-daemon    sleep      Demote realtime scheduling and stop canary. delay',
    'Photos copy    1000 deck 22225 systemd-inhibit sleep:idle Copying the Google Photos export to NZB     block',
    'cecd           1000 deck 1861  cecd            sleep      Put TV to sleep                             delay'
  ].join('\n')

  it('finds a block on sleep, with its reason', () => {
    expect(parseSleepBlocker(list)).toBe('Copying the Google Photos export to NZB')
  })

  it("ignores delay locks and blocks on other things", () => {
    expect(parseSleepBlocker(list.split('\n').filter((l) => !l.startsWith('Photos')).join('\n'))).toBeNull()
    expect(parseSleepBlocker('Shutdown guard   1000 deck 5 x   shutdown   Saving   block')).toBeNull()
  })
})

describe('exifDate', () => {
  const exif = (...dates: string[]): Buffer => Buffer.from(`\xff\xd8\xff\xe1Exif\0\0MM${dates.join('\0junk\0')}\0`, 'latin1')

  it('takes the earliest date: when it was taken, not when it was last edited', () => {
    expect(exifDate(exif('2024:01:05 09:00:00', '2019:07:04 18:30:12', '2019:07:04 18:30:12'))).toBe('2019-07-04T18:30:12')
  })

  it('skips the blank dates cameras leave', () => {
    expect(exifDate(exif('0000:00:00 00:00:00', '2021:12:25 08:15:00'))).toBe('2021-12-25T08:15:00')
  })

  it('is null without any', () => {
    expect(exifDate(Buffer.from('no metadata here'))).toBeNull()
  })
})

describe('bluetooth', () => {
  it("reads bluetoothctl's device list", () => {
    const list = 'Device 12:34:56:78:9A:BC Sofabaton X2\nDevice AA:BB:CC:DD:EE:FF 12-34-56-78-9A-BC\nsome other line\n'
    expect(parseDevices(list)).toEqual([
      { address: '12:34:56:78:9A:BC', name: 'Sofabaton X2' },
      { address: 'AA:BB:CC:DD:EE:FF', name: '12-34-56-78-9A-BC' }
    ])
  })

  it('tells what a device is from its icon', () => {
    expect(deviceKind('input-keyboard')).toBe('keyboard')
    expect(deviceKind('audio-headset')).toBe('audio')
    expect(deviceKind('input-gaming')).toBe('controller')
    expect(deviceKind(undefined)).toBe('other')
  })
})

describe('wifi', () => {
  it("splits nmcli's terse lines, keeping escaped colons", () => {
    expect(terseFields('*:Cafe\\: Guest:70:WPA2')).toEqual(['*', 'Cafe: Guest', '70', 'WPA2'])
    expect(terseFields(' :back\\\\slash:5:--')).toEqual([' ', 'back\\slash', '5', '--'])
  })

  it('lists each network once, the one in use first, then saved, then by signal', () => {
    const list = [' :Neighbour:80:WPA2', '*:Home:60:WPA2', ' :Home:90:WPA2', ' ::70:WPA2', ' :Cafe:40:--', ' :Office:30:WPA2'].join('\n')
    const networks = parseNetworks(list, new Set(['Office']))
    expect(networks.map((n) => n.ssid)).toEqual(['Home', 'Office', 'Neighbour', 'Cafe'])
    expect(networks[0]).toEqual({ ssid: 'Home', signal: 60, secure: true, saved: false, connected: true })
    expect(networks.find((n) => n.ssid === 'Cafe')?.secure).toBe(false)
  })
})

describe('remote power', () => {
  // From a box: its own power button, a USB TV remote's system keys, a Sofabaton hub.
  const devices = [
    'I: Bus=0019 Vendor=0000 Product=0001 Version=0000\nN: Name="Power Button"\nH: Handlers=kbd event0 \nB: KEY=8000 10000000000000 0',
    'I: Bus=0003 Vendor=25a7 Product=0122 Version=0101\nN: Name="ZYSD.Ltd HCY RC System Control"\nH: Handlers=kbd event5 \nB: KEY=4000 10000000000000 0',
    'I: Bus=0005 Vendor=2717 Product=32b8 Version=0001\nN: Name="ble-Sofabaton FA80 Keyboard"\nH: Handlers=sysrq kbd event21 \nB: KEY=3f00033fff 0 0 483ffff17aff32d bfd4444600000000 1 130ff38b17d007 ffff7bfad9415fff ffbeffdfffefffff fffffffffffffffe',
    'I: Bus=0003 Vendor=045e Product=028e Version=0114\nN: Name="Microsoft X-Box 360 pad"\nH: Handlers=event7 js0 \nB: KEY=7cdb000000000000 0 0 0 0'
  ].join('\n\n')

  it('reads key capabilities', () => {
    expect(hasKey('8000 10000000000000 0', 116)).toBe(true)
    expect(hasKey('7cdb000000000000 0 0 0 0', 116)).toBe(false)
  })

  it("watches keyboards with a Power key, not the box's own button or controllers; remotes' Home counts", () => {
    expect(remoteKeyboards(devices)).toEqual([
      // The USB remote's System Control part: Power, but no Home on it.
      { path: '/dev/input/event5', remote: false },
      { path: '/dev/input/event21', remote: true }
    ])
  })

  it("leaves an ordinary keyboard's Home alone", () => {
    const keyboard = 'I: Bus=0003 Vendor=046d Product=c31c Version=0110\nN: Name="Logitech USB Keyboard"\nH: Handlers=sysrq kbd event9 \nB: KEY=10004000000000 0'
    expect(hasKey('10004000000000 0', 102)).toBe(true)
    expect(hasKey('10004000000000 0', 116)).toBe(true)
    expect(remoteKeyboards(keyboard)).toEqual([{ path: '/dev/input/event9', remote: false }])
  })

  it('names the controllers that are on, to tell when one is switched on during a bounce', () => {
    expect(controllersIn(devices)).toEqual(['Microsoft X-Box 360 pad'])
  })
})

describe('controller family', () => {
  it("tells a controller's maker from its id", () => {
    expect(controllerFamily('Microsoft X-Box 360 pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)')).toBe('xbox')
    expect(controllerFamily('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('ps5')
    expect(controllerFamily('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)')).toBe('ps4')
    expect(controllerFamily('Sony PLAYSTATION(R)3 Controller (Vendor: 054c Product: 0268)')).toBe('ps3')
    expect(controllerFamily('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('switch')
  })

  it("goes by the real controller, not Steam's stand-in for it", () => {
    const steam = { id: 'Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)', connected: true }
    const dualsense = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', connected: true }
    expect(connectedFamily([steam, dualsense])).toBe('ps5')
    expect(connectedFamily([steam])).toBe('xbox')
  })

  it("names buttons as each maker does", () => {
    expect(buttonName(0)).toBe('A')
    expect(buttonName(0, 'ps5')).toBe('Cross')
    expect(buttonName(8, 'ps4')).toBe('Share')
    expect(buttonName(0, 'switch')).toBe('B')
  })
})

describe('updater', () => {
  it('compares release versions', async () => {
    const { newer } = await import('../updater')
    expect(newer('v1.0.0', '0.9.9')).toBe(true)
    expect(newer('0.10.0', '0.9.0')).toBe(true)
    expect(newer('1.0', '1.0.0')).toBe(false)
    expect(newer('v1.0.1', 'v1.0.1')).toBe(false)
    expect(newer('0.2.0', '1.0.0')).toBe(false)
    expect(newer('v1.1.0-beta', '1.0.0')).toBe(false)
  })

  it('installs only what the key signed', async () => {
    const { signedBy } = await import('../updater')
    const { createHash, generateKeyPairSync, sign } = await import('node:crypto')
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    const digest = createHash('sha256').update('pistonTV').digest()
    const signature = sign(null, digest, privateKey).toString('base64') + '\n'
    expect(signedBy(digest, signature, publicKey)).toBe(true)
    expect(signedBy(createHash('sha256').update('something else').digest(), signature, publicKey)).toBe(false)
    expect(signedBy(digest, sign(null, digest, generateKeyPairSync('ed25519').privateKey).toString('base64'), publicKey)).toBe(false)
    expect(signedBy(digest, 'not a signature', publicKey)).toBe(false)
    // pistonTV's own key, not a test one, by default.
    expect(signedBy(digest, signature)).toBe(false)
  })

  it('offers only releases signed with their version, and takes no old file as a new one', async () => {
    vi.resetModules()
    vi.doMock('electron', () => ({ app: { getVersion: () => '2.0.1' } }))
    const { checkForUpdate, signedBy, versionDigest } = await import('../updater')
    const { createHash, generateKeyPairSync, sign } = await import('node:crypto')
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    const digest = createHash('sha256').update('pistonTV 2.0.2').digest()
    const signature = sign(null, versionDigest('v2.0.2', digest), privateKey).toString('base64')
    expect(signedBy(versionDigest('2.0.2', digest), signature, publicKey)).toBe(true)
    expect(signedBy(versionDigest('99.0.0', digest), signature, publicKey)).toBe(false)
    const feed = join(await mkdtemp(join(tmpdir(), 'vaportv-update-')), 'releases.json')
    const release = (tag_name: string, names: string[]) => ({ tag_name, assets: names.map((name) => ({ name, browser_download_url: '', size: 1 })) })
    const old = ['vaporTV.AppImage', 'vaporTV.AppImage.sig']
    await writeFile(feed, JSON.stringify([release('v99.0.0', old), release('v98.0.0', [...old, 'vaporTV.AppImage.version.sig'])]))
    expect((await checkForUpdate({ updateFeed: feed }))?.version).toBe('98.0.0')
    vi.doUnmock('electron')
    vi.resetModules()
  })

  it('gives up on a download it can no longer write, rather than waiting forever', async () => {
    const { installUpdate } = await import('../updater')
    const dir = await mkdtemp(join(tmpdir(), 'vaportv-update-'))
    const feed = join(dir, 'releases.json')
    const size = 4 * 1024 * 1024
    const asset = (name: string, bytes: number) => ({ name, browser_download_url: `https://example.test/${name}`, size: bytes })
    await writeFile(feed, JSON.stringify([{ tag_name: 'v99.0.0', assets: [asset('vaporTV.AppImage', size), asset('vaporTV.AppImage.sig', 4), asset('vaporTV.AppImage.version.sig', 4)] }]))
    // Somewhere it can't be written (as when the disk fills), and more than a stream buffers.
    vi.stubEnv('APPIMAGE', join(dir, 'gone', 'vaporTV.AppImage'))
    vi.stubGlobal('fetch', async (url: string) => new Response(url.endsWith('.sig') ? 'AAAA' : new Uint8Array(size)))
    try {
      const info = { current: '0.1.0', version: '99.0.0', size, notes: [] }
      await expect(installUpdate({ updateFeed: feed }, info, () => {})).rejects.toThrow(/ENOENT/)
    } finally {
      vi.unstubAllEnvs()
      vi.unstubAllGlobals()
      await rm(dir, { recursive: true, force: true })
    }
  }, 5000)
})

describe('boot video', () => {
  const tree = (customization: string): string =>
    `"InstallConfigStore"\n{\n\t"Software"\n\t{\n\t\t"Valve"\n\t\t{\n\t\t}\n\t}\n${customization}}\n`
  const startupMovie = async (text: string): Promise<VdfObject | undefined> => {
    const { parseTextVdf, childObject } = await import('./vdf')
    return childObject(parseTextVdf(text), 'InstallConfigStore', 'Customization', 'StartupMovie')
  }

  it('sets the startup movie in place, keeping the rest', async () => {
    const { withStartupMovie } = await import('../bootVideo')
    const before = tree(
      `\t"Customization"\n\t{\n\t\t"StartupMovie"\n\t\t{\n\t\t\t"Shuffle"\t\t"1"\n\t\t\t"MovieID"\t\t"0"\n\t\t\t"LocalPath"\t\t""\n\t\t}\n\t\t"Screensaver"\n\t\t{\n\t\t\t"WhileInGame"\t\t"0"\n\t\t}\n\t}\n`
    )
    const after = withStartupMovie(before, '/uioverrides/movies/vaportv.webm')
    expect(await startupMovie(after)).toEqual({ Shuffle: '0', MovieID: '0', LocalPath: '/uioverrides/movies/vaportv.webm' })
    expect(after.split('\n').length).toBe(before.split('\n').length)
    expect(after).toContain('"Screensaver"')
    // And back to Steam's own.
    expect((await startupMovie(withStartupMovie(after, '')))?.LocalPath).toBe('')
  })

  it('adds the block when Steam has none yet', async () => {
    const { withStartupMovie } = await import('../bootVideo')
    const inCustomization = withStartupMovie(tree(`\t"Customization"\n\t{\n\t}\n`), '/m.webm')
    expect((await startupMovie(inCustomization))?.LocalPath).toBe('/m.webm')
    const fresh = withStartupMovie(tree(''), '/m.webm')
    expect(await startupMovie(fresh)).toEqual({ Shuffle: '0', MovieID: '0', LocalPath: '/m.webm' })
  })

  it('adds a missing value to an existing block', async () => {
    const { withStartupMovie } = await import('../bootVideo')
    const partial = tree(`\t"Customization"\n\t{\n\t\t"StartupMovie"\n\t\t{\n\t\t\t"Shuffle"\t\t"1"\n\t\t}\n\t}\n`)
    expect(await startupMovie(withStartupMovie(partial, '/m.webm'))).toEqual({ Shuffle: '0', MovieID: '0', LocalPath: '/m.webm' })
  })
})

describe('PS2', () => {
  it('finds isos, cue/bin games in folders, a loose bin, and one entry per multi-disc game', async () => {
    const { scanPs2 } = await import('./ps2')
    const root = await mkdtemp(join(tmpdir(), 'ps2-'))
    const files = [
      'Ape Escape 2 (USA).iso',
      'Ico (USA)/Ico (USA).bin',
      'Ico (USA)/Ico (USA).cue',
      'MDK2 - Armageddon (USA) (Beta) (2001-03-09).bin',
      'Metal Gear Solid 3 - Subsistence/Metal Gear Solid 3 - Subsistence (USA) (En,Es) (Disc 1) (Subsistence).iso',
      'Metal Gear Solid 3 - Subsistence/Metal Gear Solid 3 - Subsistence (USA) (En,Es) (Disc 2) (Persistence).iso',
      'Metal Gear Solid 3 - Subsistence/Metal Gear Solid 3 - Subsistence (USA) (En,Es) (Disc 3) (Existence) (Limited Edition).iso',
      'systeminfo.txt'
    ]
    for (const file of files) {
      await mkdir(join(root, file, '..'), { recursive: true })
      await writeFile(join(root, file), '')
    }
    const games = await scanPs2(root)
    const byTitle = Object.fromEntries(games.map((g) => [g.title, g.path.slice(root.length + 1)]))
    expect(Object.keys(byTitle).sort()).toEqual(['Ape Escape 2', 'Ico', 'MDK2 - Armageddon', 'Metal Gear Solid 3 - Subsistence'])
    expect(byTitle['Ico']).toBe('Ico (USA)/Ico (USA).cue')
    expect(byTitle['Metal Gear Solid 3 - Subsistence']).toMatch(/\(Disc 1\)/)
  })
})

describe('Xbox', () => {
  it('takes titles from folder names and opens each folder\'s iso', async () => {
    const { scanXbox } = await import('./xbox')
    const root = await mkdtemp(join(tmpdir(), 'xbox-'))
    const files = [
      'Aliens Vs Predator - Extinction (USA)/Aliens Vs Predator - Extinct (USA).1.iso',
      'Aliens Vs Predator - Extinction (USA)/default.xbe',
      'Aliens Vs Predator - Extinction (USA)/default.tbn',
      '007 - Nightfire (USA)/007 - Nightfire (USA).1.iso',
      'Halo (USA).iso',
      'PAL/Alien Hominid (PAL)/Alien Hominid (PAL).iso',
      'systeminfo.txt'
    ]
    for (const file of files) {
      await mkdir(join(root, file, '..'), { recursive: true })
      await writeFile(join(root, file), '')
    }
    const games = await scanXbox(root)
    expect(games.map((g) => g.title)).toEqual(['007 - Nightfire', 'Alien Hominid', 'Aliens Vs Predator - Extinction', 'Halo'])
    expect(games.find((g) => g.title.startsWith('Aliens'))!.path).toMatch(/Extinct \(USA\)\.1\.iso$/)
  })
})

describe('tab arrangement', () => {
  const all = ['steam', 'apps', 'switch', 'ps3', 'xbox', 'xbox360', 'ps2', 'gamecube', 'wii', 'dreamcast', 'saturn', 'arcade'] as const

  it('fills the bar in bar order, then More', async () => {
    const { arrangeTabs } = await import('../../shared/tabs')
    // Nine fill the bar (with Home and More, eleven); the rest go in More.
    expect(arrangeTabs(all, [])).toEqual({ bar: all.slice(0, 9), more: ['dreamcast', 'saturn', 'arcade'] })
    // More has no limit.
    expect(arrangeTabs(all, [], { bar: [], more: [...all] }).more).toEqual([...all])
    // Room for everything: nothing in More.
    expect(arrangeTabs(['apps', 'switch'], [])).toEqual({ bar: ['apps', 'switch'], more: [] })
    // Switched off, or without content: left out.
    expect(arrangeTabs(['apps', 'switch'], ['switch'])).toEqual({ bar: ['apps'], more: [] })
  })

  it('follows a saved arrangement, placing new tabs and keeping the bar within its nine', async () => {
    const { arrangeTabs } = await import('../../shared/tabs')
    const saved = { bar: ['switch', 'apps'] as const, more: ['steam'] as const }
    // Saved order kept; PS3 isn't in it yet, so it joins the bar (there's room).
    expect(arrangeTabs(['steam', 'apps', 'switch', 'ps3'], [], { bar: [...saved.bar], more: [...saved.more] })).toEqual({
      bar: ['switch', 'apps', 'ps3'],
      more: ['steam']
    })
    // A bar saved too full: what doesn't fit goes to the front of More.
    const crowded = arrangeTabs(all, [], { bar: [...all], more: [] })
    expect(crowded.bar).toHaveLength(9)
    expect(crowded.more).toEqual(['dreamcast', 'saturn', 'arcade'])
  })
})

describe('Wii', () => {
  it('finds rvz and wbfs images with clean titles', async () => {
    const { scanWii } = await import('./wii')
    const root = await mkdtemp(join(tmpdir(), 'wii-'))
    const files = ['A Boy and His Blob [SBLE5G].wbfs', 'Baroque (USA).rvz', 'Fishing Master World Tour (USA) (Beta) (2008-11-14).rvz', 'Fishing Master World Tour (USA) (En,Fr,Es).rvz', 'systeminfo.txt']
    for (const file of files) await writeFile(join(root, file), '')
    const games = await scanWii(root)
    expect(games.map((g) => g.title).sort()).toEqual(['A Boy and His Blob', 'Baroque', 'Fishing Master World Tour'])
    // The release, not the beta.
    expect(games.find((g) => g.title === 'Fishing Master World Tour')!.path).toMatch(/\(En,Fr,Es\)\.rvz$/)
  })
})

describe('n64', () => {
  it('lists one game per cartridge, released over beta, with No-Intro titles tidied', async () => {
    const { scanN64 } = await import('./n64')
    const root = await mkdtemp(join(tmpdir(), 'steamtv-n64-'))
    for (const name of [
      'Super Mario 64 (USA).zip',
      "Legend of Zelda, The - Ocarina of Time (USA).zip",
      'Bust-A-Move 3 DX (USA) (Beta) (1998-08-28).zip',
      'Bust-A-Move 3 DX (USA).z64',
      'Mario Kart 64 (USA) (LodgeNet).zip',
      'metadata.txt'
    ])
      await writeFile(join(root, name), '')
    const games = await scanN64(root)
    expect(games.map((g) => g.title)).toEqual(['Bust-A-Move 3 DX', 'Mario Kart 64', 'Super Mario 64', 'The Legend of Zelda - Ocarina of Time'])
    expect(games.find((g) => g.title === 'Bust-A-Move 3 DX')!.path).toMatch(/\(USA\)\.z64$/)
    expect(games[0].id).toBe('n64:Bust-A-Move 3 DX (USA).z64')
  })
})

describe('saturn', () => {
  it('lists zipped and loose discs, multi-disc games from their folder as one game', async () => {
    const { scanSaturn } = await import('./saturn')
    const root = await mkdtemp(join(tmpdir(), 'steamtv-saturn-'))
    await mkdir(join(root, 'Panzer Dragoon Saga (USA)'))
    await mkdir(join(root, 'DecAthlete (Japan) (1M)'))
    for (const name of [
      'Bug! (USA).zip',
      'Daytona USA (Europe) (1S).zip',
      'Panzer Dragoon Saga (USA)/Panzer Dragoon Saga (USA) (Disc 2).zip',
      'Panzer Dragoon Saga (USA)/Panzer Dragoon Saga (USA) (Disc 1).zip',
      'DecAthlete (Japan) (1M)/DecAthlete (Japan) (1M).cue',
      'DecAthlete (Japan) (1M)/DecAthlete (Japan) (1M) (Track 01).bin',
      'metadata.txt'
    ])
      await writeFile(join(root, name), '')
    const games = await scanSaturn(root)
    expect(games.map((g) => g.title)).toEqual(['Bug!', 'Daytona USA', 'DecAthlete', 'Panzer Dragoon Saga'])
    const saga = games.find((g) => g.title === 'Panzer Dragoon Saga')!
    expect(saga.path).toMatch(/\(Disc 1\)\.zip$/)
    expect(saga.discs.map((d) => /\(Disc (\d)\)/.exec(d)![1])).toEqual(['1', '2'])
    expect(games.find((g) => g.title === 'DecAthlete')!.path).toMatch(/\.cue$/)
  })
})

describe('cartridge tabs', () => {
  it('lists a game per zipped or loose dump, skipping saves and lists', async () => {
    const { scanSnes } = await import('./snes')
    const root = await mkdtemp(join(tmpdir(), 'steamtv-retro-'))
    for (const name of [
      'Super Metroid (Japan, USA) (En,Ja).zip',
      'Legend of Zelda, The - A Link to the Past (USA).sfc',
      'Star Fox (USA) (Super Weekend Competition).zip',
      'Star Fox (USA).zip',
      'Spider-Man (World) (Sega).zip',
      'Spider-Man (USA, Europe) (Acclaim).zip',
      'gamelist.xml',
      'Chrono Trigger (USA).srm'
    ])
      await writeFile(join(root, name), '')
    const snes = await scanSnes(root, { 'Spider-Man (World) (Sega).zip': 'Spider-Man vs. The Kingpin' })
    expect(snes.map((g) => g.title)).toEqual(['Spider-Man', 'Spider-Man vs. The Kingpin', 'Star Fox', 'Super Metroid', 'The Legend of Zelda - A Link to the Past'])
    // The retail cart, not the contest one.
    expect(snes.find((g) => g.title === 'Star Fox')!.path).toMatch(/Star Fox \(USA\)\.zip$/)
  })
})

describe('renamed games', () => {
  it('show their new name, A–Z again, with art still keyed by the old one', async () => {
    const { withNames } = await import('./emulated')
    const game = (id: string, title: string) => ({ id, title, platform: 'snes', artKey: `snes:${title}` })
    const games = [game('snes:a', 'Aero Fighters'), game('snes:b', 'Brain Lord')]
    const renamed = withNames({ gameTitles: { 'snes:a': 'Zzz' } }, games)
    expect(renamed.map((g) => g.title)).toEqual(['Brain Lord', 'Zzz'])
    expect(renamed[1].artKey).toBe('snes:Aero Fighters')
    expect(withNames({}, games)).toBe(games)
  })
})

describe('deleting a game', () => {
  it('removes its own files and folder, never a neighbour', async () => {
    const root = await mkdtemp(join(tmpdir(), 'steamtv-delete-'))
    const files = [
      'Bug! (USA).zip',
      'DecAthlete (Japan) (1M)/DecAthlete (Japan) (1M).cue',
      'DecAthlete (Japan) (1M)/DecAthlete (Japan) (1M) (Track 01).bin',
      'Collection/Alpha (USA).cue',
      'Collection/Alpha (USA) (Track 1).bin',
      'Collection/Beta (USA).cue',
      'Collection/Beta (USA) (Track 1).bin',
      'Saga (USA)/Saga (USA) (Disc 1).zip',
      'Saga (USA)/Saga (USA) (Disc 2).zip'
    ]
    for (const file of files) {
      await mkdir(join(root, file, '..'), { recursive: true })
      await writeFile(join(root, file), file.endsWith('.cue') ? `FILE "${file.split('/').pop()!.replace('.cue', ' (Track 1).bin').replace('(1M) (Track 1)', '(1M) (Track 01)')}" BINARY\n` : 'x')
    }
    process.env.STEAMTV_SATURN_ROMS = root
    const { deleteGame, gameOptions } = await import('./gameOptions')
    const left = async (): Promise<string[]> => {
      const out: string[] = []
      const walk = async (dir: string): Promise<void> => {
        for (const entry of await readdir(join(root, dir), { withFileTypes: true })) {
          const rel = dir ? `${dir}/${entry.name}` : entry.name
          if (entry.isDirectory()) await walk(rel)
          else out.push(rel)
        }
      }
      await walk('')
      return out.sort()
    }
    expect((await gameOptions({}, 'saturn:Collection/Alpha (USA).cue', 'Alpha')).files.count).toBe(2)
    await deleteGame({}, 'saturn:Collection/Alpha (USA).cue')
    await deleteGame({}, 'saturn:DecAthlete (Japan) (1M)/DecAthlete (Japan) (1M).cue')
    await deleteGame({}, 'saturn:Saga (USA)/Saga (USA) (Disc 1).zip')
    expect(await left()).toEqual(['Bug! (USA).zip', 'Collection/Beta (USA) (Track 1).bin', 'Collection/Beta (USA).cue'])
    // The game folders went whole; the shared one stayed.
    expect(existsSync(join(root, 'DecAthlete (Japan) (1M)'))).toBe(false)
    expect(existsSync(join(root, 'Saga (USA)'))).toBe(false)
    await expect(deleteGame({}, 'saturn:Nothing (USA).zip')).rejects.toThrow()
    delete process.env.STEAMTV_SATURN_ROMS
  })
})

describe('wii u', () => {
  it('lists title folders with a bootable .rpx, named from meta.xml', async () => {
    const { scanWiiU, wiiUTitle } = await import('./wiiu')
    const root = await mkdtemp(join(tmpdir(), 'steamtv-wiiu-'))
    const game = async (folder: string, rpxs: string[], longname?: string, argstr?: string): Promise<void> => {
      await mkdir(join(root, folder, 'code'), { recursive: true })
      for (const rpx of rpxs) await writeFile(join(root, folder, 'code', rpx), '')
      if (argstr) await writeFile(join(root, folder, 'code', 'cos.xml'), `<app><argstr type="string" length="4096">${argstr}</argstr></app>`)
      if (longname) {
        await mkdir(join(root, folder, 'meta'), { recursive: true })
        await writeFile(join(root, folder, 'meta', 'meta.xml'), `<menu><longname_en type="string" length="512">${longname}</longname_en></menu>`)
      }
    }
    await game('Mario Luigi Superstar Saga [Game] [0005000010157400]', ['WUP-AA8E.rpx'], 'Mario &amp; Luigi:\nSuperstar Saga')
    await game('Need for Speed Most Wanted U [Game] [0005000010128800]', ['a.rpx', 'NFS.rpx'], 'Need for Speed™ Most Wanted U', 'NFS.rpx')
    await game('Runbow [Game] [0005000010183000]', ['Runbow.rpx'])
    await mkdir(join(root, 'mlc01', 'usr'), { recursive: true })
    const games = await scanWiiU(root)
    expect(games.map((g) => g.title)).toEqual(['Mario & Luigi: Superstar Saga', 'Need for Speed Most Wanted U', 'Runbow'])
    expect(games[1].path).toMatch(/code\/NFS\.rpx$/)
    expect(games[2].id).toBe('wiiu:Runbow [Game] [0005000010183000]')
    expect(wiiUTitle(null, 'TANK TANK TANK DL [Game] [0005000010133800]')).toBe('TANK TANK TANK DL')
  })
})

describe('psx and psp', () => {
  const files = async (root: string, names: string[]): Promise<void> => {
    for (const name of names) {
      await mkdir(join(root, name, '..'), { recursive: true })
      await writeFile(join(root, name), '')
    }
  }

  it('psx: a folder per game, its .cue (or .ccd) not the track .bins', async () => {
    const { scanPsx } = await import('./psx')
    const root = await mkdtemp(join(tmpdir(), 'steamtv-psx-'))
    await files(root, [
      'Castlevania - Symphony of the Night/Castlevania - Symphony of the Night.cue',
      'Castlevania - Symphony of the Night/Castlevania - Symphony of the Night (Track 1).bin',
      'Castlevania - Symphony of the Night/Castlevania - Symphony of the Night (Track 2).bin',
      'Metal Slug X/Metal Slug X.ccd',
      'Metal Slug X/Metal Slug X.img',
      'Metal Gear Solid/Metal Gear Solid (Disc 1)/Metal Gear Solid (Disc 1).cue',
      'Metal Gear Solid/Metal Gear Solid (Disc 1)/Metal Gear Solid (Disc 1).bin',
      'Metal Gear Solid/Metal Gear Solid (Disc 2)/Metal Gear Solid (Disc 2).cue',
      'metadata.txt'
    ])
    const games = await scanPsx(root)
    expect(games.map((g) => g.title)).toEqual(['Castlevania - Symphony of the Night', 'Metal Gear Solid', 'Metal Slug X'])
    // Both discs, disc 1 first: opened as a disc list.
    expect(games[1].discs.map((d) => d.split('/').pop())).toEqual(['Metal Gear Solid (Disc 1).cue', 'Metal Gear Solid (Disc 2).cue'])
    expect(games[0].path).toMatch(/Night\.cue$/)
  })

  it('psx: CHDs with their own .m3u for multi-disc games', async () => {
    const { scanPsx } = await import('./psx')
    const { discContent } = await import('./discs')
    const root = await mkdtemp(join(tmpdir(), 'steamtv-psx-chd-'))
    await files(root, [
      'Command & Conquer - Red Alert (USA) (Disc 1) (Allies).chd',
      'Command & Conquer - Red Alert (USA) (Disc 2) (Soviet).chd',
      'Command & Conquer - Red Alert (USA).m3u',
      'Area 51 (v1.0).chd'
    ])
    const games = await scanPsx(root)
    expect(games.map((g) => g.title)).toEqual(['Area 51', 'Command & Conquer - Red Alert'])
    // The set's own list is what opens.
    expect(await discContent(games[1])).toMatch(/Red Alert \(USA\)\.m3u$/)
  })

  it('psp: one entry for a game that is there loose and in a folder', async () => {
    const { scanPsp } = await import('./psp')
    const root = await mkdtemp(join(tmpdir(), 'steamtv-psp-'))
    await files(root, ['Bomberman Land (USA).iso', 'Bomberman Land (USA)/Bomberman Land (USA).iso', 'Daxter (USA) (En,Fr,De,Es,It).iso'])
    expect((await scanPsp(root)).map((g) => g.title)).toEqual(['Bomberman Land', 'Daxter'])
  })
})

describe('ES-DE game facts', () => {
  it('reads genres and years, and matches games by file or title', async () => {
    const { parseGamelist, matchKey } = await import('./esde')
    const entries = parseGamelist(`<?xml version="1.0"?><gameList>
      <game><path>./Aero the Acro-Bat 2 (USA).zip</path><name>Aero the Acro-Bat 2</name><releasedate>19940101T000000</releasedate><genre>Platform / Run &amp; Jump</genre></game>
      <game><path>./ABZU/ABZU [0100C1300BBC6000][v0][BASE].nsp</path><name>ABZÛ</name><releasedate>20210428T000000</releasedate><genre>Adventure</genre></game>
      <game><path>./Nothing.zip</path><name>Nothing</name></game>
    </gameList>`)
    expect(entries.map((e) => [e.name, e.genre, e.year])).toEqual([
      ['Aero the Acro-Bat 2', 'Platform', 1994],
      ['ABZÛ', 'Adventure', 2021],
      ['Nothing', undefined, undefined]
    ])
    expect(matchKey('Aero the Acro-Bat 2 (USA).sfc')).toBe(matchKey('Aero the Acro-Bat 2 (USA).zip'))
    expect(matchKey('ABZU [0100C1300BBC6000][v0][BASE].nsp')).toBe('abzu')
    expect(matchKey('Batman： Arkham City™.desktop')).toBe(matchKey('Batman Arkham City'))
  })
  it('reads the rest of an entry: description, makers, players, rating', async () => {
    const { parseGamelist } = await import('./esde')
    const [entry] = parseGamelist(`<gameList><game><path>./Aladdin (USA).zip</path><name>Disney's Aladdin</name>
      <desc>Jafar &amp; the lamp.</desc><rating>0.8</rating><developer>Capcom</developer><publisher>Capcom</publisher><players>1</players></game></gameList>`)
    expect(entry).toMatchObject({ description: 'Jafar & the lamp.', rating: 0.8, developer: 'Capcom', publisher: 'Capcom', players: '1' })
  })

  it("finds a game's scraped media, in ES-DE's own folder or the one its settings name", async () => {
    const home = await mkdtemp(join(tmpdir(), 'steamtv-esde-'))
    const media = join(home, 'elsewhere')
    for (const [kind, file] of [['covers', 'Aladdin (USA).png'], ['fanart', 'Aladdin (USA).jpg'], ['marquees', 'Aladdin (USA).png'], ['covers', 'Sub/Earthbound (USA).png']]) {
      await mkdir(join(media, 'snes', kind, file.includes('/') ? 'Sub' : ''), { recursive: true })
      await writeFile(join(media, 'snes', kind, file), '')
    }
    await mkdir(join(media, 'switch', 'videos'), { recursive: true })
    await writeFile(join(media, 'switch', 'videos', 'Cruisn_Blast.xci.mp4'), '')
    await mkdir(join(home, 'settings'), { recursive: true })
    await writeFile(join(home, 'settings', 'es_settings.xml'), `<string name="MediaDirectory" value="${media}/" />`)
    vi.stubEnv('STEAMTV_ESDE_HOME', home)
    try {
      const { gameMedia, mediaDir, hasEsdeData } = await import('./esde')
      expect(await mediaDir()).toBe(media)
      const aladdin = await gameMedia({ id: 'snes:a', title: "Disney's Aladdin", platform: 'snes', path: '/roms/snes/Aladdin (USA).sfc' }, ['covers', 'fanart', 'marquees', 'screenshots'])
      expect(aladdin).toEqual({ covers: join(media, 'snes', 'covers', 'Aladdin (USA).png'), fanart: join(media, 'snes', 'fanart', 'Aladdin (USA).jpg'), marquees: join(media, 'snes', 'marquees', 'Aladdin (USA).png') })
      // In a sub-folder, and matched by title when the file's name differs.
      expect((await gameMedia({ id: 'snes:e', title: 'EarthBound', platform: 'snes' }, ['covers'])).covers).toBe(join(media, 'snes', 'covers', 'Sub', 'Earthbound (USA).png'))
      expect(await gameMedia({ id: 'snes:z', title: 'Zelda', platform: 'snes' })).toEqual({})
      // Its own extension kept in the media's name (a cartridge dump's, a game folder's).
      expect((await gameMedia({ id: 'switch:c', title: 'Cruisn Blast', platform: 'switch', path: '/roms/switch/Cruisn_Blast.xci' }, ['videos'])).videos).toBe(join(media, 'switch', 'videos', 'Cruisn_Blast.xci.mp4'))
      expect(await hasEsdeData()).toBe(true)
    } finally {
      vi.unstubAllEnvs()
      await rm(home, { recursive: true, force: true })
    }
  })
})

describe('Steam store facts', () => {
  it('takes the first real genre and the release year', async () => {
    const { parseAppDetails } = await import('./steamStore')
    const body = (genres: string[], date: string) => ({ '10': { success: true, data: { genres: genres.map((description) => ({ description })), release_date: { date } } } })
    expect(parseAppDetails('10', body(['Indie', 'Action', 'RPG'], 'Apr 18, 2011'))).toEqual({ genre: 'Action', year: 2011 })
    expect(parseAppDetails('10', body(['RPG'], '24 Feb, 2022'))).toEqual({ genre: 'Role-Playing', year: 2022 })
    // Only "not really genres": the first of them, rather than nothing.
    expect(parseAppDetails('10', body(['Free to Play'], 'Coming soon'))).toEqual({ genre: 'Free to Play', year: undefined })
    expect(parseAppDetails('10', { '10': { success: false } })).toEqual({})
  })
})

describe('RetroArch thumbnails on GitHub', () => {
  it('follows a picture that links to another', async () => {
    const { gitHubLink } = await import('./webImages')
    const url = 'https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Nintendo_3DS/master/Named_Boxarts/Animal%20Crossing%20-%20New%20Leaf%20(USA)%20(En%2CFr%2CEs).png'
    expect(gitHubLink(url, Buffer.from('Animal Crossing - New Leaf (USA).png'))).toBe(
      'https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Nintendo_3DS/master/Named_Boxarts/Animal%20Crossing%20-%20New%20Leaf%20(USA).png'
    )
    expect(gitHubLink(url, Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBeNull()
    expect(gitHubLink('https://example.com/a.png', Buffer.from('b.png'))).toBeNull()
  })
})
