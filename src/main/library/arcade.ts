import { existsSync } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { ARCADE_LISTS, arcadeListHidden, arcadeListName, type ArcadeList } from '../../shared/arcade'
import type { CollectionRow, LibraryTab } from '../../shared/types'
import { recentsLayout, type Config } from '../config'
import { readFavorites, readHistory, readPlaytime, readRemovedRecents, stillRecent } from '../history'
import { emulatedItem, emulatedTab, fillEmulatedArt, withNames, type EmulatedGame } from './emulated'
import { romRoot } from './emudeck'
import { gameFacts } from './esde'
import { arcadeCoreFile, model2Installed, model2Path, protonPath, RETROARCH, steamDir, SUPERMODEL, supermodelInstalled, type ArcadeCore } from './emulators'

// The Arcade tab gathers several boards' folders: each game is a MAME-style ROM set
// (sf2.zip), named from MAME's list, and opens in RetroArch with that board's core.
// Sega's Model 2 and Model 3 sets are the exception: they open in their own emulators
// (Model 2 Emulator under Proton, Supermodel), and only when those are installed.
// Neo Geo sets are found the same way (ids stay arcade:neogeo/<set>, so history,
// favourites and chosen cores carry over) but have a tab of their own.

export interface ArcadeSystem {
  id: 'model2' | 'model3' | 'atomiswave' | 'naomi' | 'naomi2' | 'stv' | 'cps' | 'neogeo' | 'arcade'
  name: string
  /** Folders under the ROM root (EmuDeck's names), and the core each one's sets are for. */
  folders: { dir: string; core: Core }[]
}

/** What a board's sets open in: a RetroArch core, or a standalone emulator. */
type Core = ArcadeCore | 'model2' | 'supermodel'

const STANDALONE: Record<'model2' | 'supermodel', { name: string; installed: (config: Config) => boolean }> = {
  model2: { name: 'Model 2 Emulator', installed: model2Installed },
  supermodel: { name: 'Supermodel', installed: supermodelInstalled }
}

const isStandalone = (core: string): core is keyof typeof STANDALONE => core in STANDALONE

/** The tab's rows after Recently played and Favorites, in this order. */
export const ARCADE_SYSTEMS: ArcadeSystem[] = [
  // EmuDeck's Model 2 folder holds the emulator itself, sets in roms/ beside it (or loose).
  { id: 'model2', name: 'Model 2', folders: [{ dir: 'model2', core: 'model2' }, { dir: 'model2/roms', core: 'model2' }] },
  { id: 'model3', name: 'Model 3', folders: [{ dir: 'model3', core: 'supermodel' }] },
  { id: 'atomiswave', name: 'Atomiswave', folders: [{ dir: 'atomiswave', core: 'flycast' }] },
  { id: 'naomi', name: 'NAOMI', folders: [{ dir: 'naomi', core: 'flycast' }, { dir: 'naomigd', core: 'flycast' }] },
  { id: 'naomi2', name: 'NAOMI 2', folders: [{ dir: 'naomi2', core: 'flycast' }] },
  // Sega's Titan board, a Saturn for arcades: MAME runs it (with stvbios beside the sets).
  { id: 'stv', name: 'ST-V', folders: [{ dir: 'stv', core: 'mame' }] },
  {
    id: 'cps',
    name: 'CPS',
    folders: ['cps', 'cps1', 'cps2', 'cps3'].map((dir) => ({ dir, core: 'fbneo' as const }))
  },
  { id: 'neogeo', name: 'Neo Geo', folders: [{ dir: 'neogeo', core: 'fbneo' }] },
  {
    id: 'arcade',
    name: 'MAME',
    folders: [
      { dir: 'arcade', core: 'mame' },
      { dir: 'mame', core: 'mame' },
      { dir: 'fbneo', core: 'fbneo' }
    ]
  }
]

/**
 * Sets current MAME has renamed since the MAME 2010-era sets many collections still
 * have. Anything else MAME's list doesn't know shows its set name, until named in
 * config (`arcadeTitles`).
 */
const OLD_SET_TITLES: Record<string, string> = {
  acedrvrw: 'Ace Driver',
  victlapw: 'Ace Driver: Victory Lap',
  raveracw: 'Rave Racer',
  souledga: 'Soul Edge',
  xmen2p: 'X-Men',
  zigzag: 'Zig Zag',
  sqixbl: 'Super Qix'
}

/** BIOS sets older MAME versions had under names current MAME doesn't use. */
const OLD_BIOS = new Set(['cpzn1', 'cpzn2', 'galgbios', 'taitofx1', 'taitogn', 'psarc95', 'tps', 'vspsx'])

interface Names {
  /** Set name → [description, year, parent set if a clone]. */
  games: Record<string, [string, string, string?]>
  skip: string[]
  /** Capcom's sets by the CPS board they run on (MAME's driver for them). */
  cps: Record<string, 1 | 2 | 3>
  /** The Neo Geo's sets. */
  neogeo: string[]
}

let names: { games: Names['games']; skip: Set<string>; cps: Names['cps']; neogeo: Set<string> } | null = null

async function arcadeNames(): Promise<NonNullable<typeof names>> {
  if (!names) {
    // 2 MB of names: read only when the Arcade tab or Recents needs them.
    const data = (await import('./arcade-names.json')).default as unknown as Names
    names = { games: data.games, skip: new Set(data.skip), cps: data.cps ?? {}, neogeo: new Set(data.neogeo) }
  }
  return names
}

/**
 * MAME's name down to the game's: no region or revision, and of a western / Japanese
 * pair just the first ("Samurai Shodown / Samurai Spirits" → "Samurai Shodown").
 */
export function arcadeTitle(description: string): string {
  return description.replace(/\s*\(.*$/, '').split(' / ')[0].trim() || description
}

export interface ArcadeGame extends EmulatedGame {
  system: ArcadeSystem['id']
  path: string
  /** A Capcom set's CPS board (whatever folder it's in), for the bar's CPS1, CPS2 and CPS3. */
  board?: 1 | 2 | 3
  /** Its year, as MAME has it. */
  year?: number
  /** The core it opens in: the one chosen for it, else its board's. */
  core: string
  defaultCore: Core
}

/**
 * RetroArch cores that run arcade sets, and the boards each can run. Older MAME
 * versions want sets dumped for them, which is why a game may need one of these.
 */
const ARCADE_CORES: { id: string; name: string; boards: ArcadeSystem['id'][] }[] = [
  { id: 'flycast', name: 'Flycast', boards: ['atomiswave', 'naomi', 'naomi2'] },
  { id: 'fbneo', name: 'FinalBurn Neo', boards: ['cps', 'neogeo', 'arcade'] },
  { id: 'mame', name: 'MAME (current)', boards: ['atomiswave', 'naomi', 'naomi2', 'stv', 'cps', 'neogeo', 'arcade'] },
  { id: 'mame2016', name: 'MAME 2016', boards: ['stv', 'cps', 'neogeo', 'arcade'] },
  { id: 'mame2015', name: 'MAME 2015', boards: ['stv', 'cps', 'neogeo', 'arcade'] },
  { id: 'mame2010', name: 'MAME 2010', boards: ['stv', 'cps', 'neogeo', 'arcade'] },
  { id: 'mame2003_plus', name: 'MAME 2003-Plus', boards: ['cps', 'neogeo', 'arcade'] },
  { id: 'mame2003', name: 'MAME 2003', boards: ['cps', 'neogeo', 'arcade'] },
  { id: 'mame2000', name: 'MAME 2000', boards: ['cps', 'neogeo', 'arcade'] },
  { id: 'fbalpha2012', name: 'FB Alpha 2012', boards: ['cps', 'neogeo', 'arcade'] }
]


/** The cores installed that can run this game's board, its board's own first (none for Model 2 and 3). */
export function arcadeCoreChoices(config: Config, game: ArcadeGame): { id: string; name: string }[] {
  if (isStandalone(game.defaultCore)) return []
  return ARCADE_CORES.filter((core) => core.boards.includes(game.system) && existsSync(arcadeCoreFile(config, core.id)))
    .sort((a, b) => Number(b.id === game.defaultCore) - Number(a.id === game.defaultCore))
    .map(({ id, name }) => ({ id, name }))
}

const ROM_SET = /\.(zip|7z)$/i

/** Driving games with a wheel, by set or by parent's: on a sit-down racing cabinet, whatever board they're for (Henry 2026-12-24). */
const DRIVING = new Set(
  [
    // Sega's
    'daytona indy500 overrev sgt24h srallyc stcc daytona2 dayto2pe dirtdvls eca lemans24 scud srally2 outrun toutrun smgp radm radr vr sgnascar',
    'initd initdexp initdv2j initdv3j initdv3e inidv3cy f355 f355twin f355twn2 18wheelr crzytaxi wangmid wangmid2',
    // Namco's
    'polepos polepos2 finallap finalap2 finalap3 ridgerac ridgera2 ridgeracf raverace acedrive victlap dirtdash',
    // Atari's and Midway's
    'harddriv racedriv sfrush sfrushrk sf2049 sf2049se sf2049te crusnusa crusnwld crusnexo offroadc',
    // Taito's, Konami's and others'
    'chasehq sci contcirc sidebs sidebs2 batlgear batlgr2 konamigt wecleman hotchase racingj racingj2 gticlub midnrun thrilld windheat bigrun cischeat f1gpstar scudhamm speedrcr'
  ].flatMap((sets) => sets.split(' '))
)

/** Light gun games (and those with a gun fixed to the cabinet), by set or by parent's: on a twin gun cabinet, whatever board they're for (Henry 2026-12-26). */
const SHOOTING = new Set(
  [
    // Namco's
    'timecris timecrs2 crszone ptblank ptblank2 ptblank3 gunsur2 ghlpanic ninjaslt sgunner sgunner2',
    // Sega's
    'vcop vcop2 vcop3 hotd hotd2 hotd3 gunblade lamachin lostwsga jpark alien3 rchase rchase2 lghost loffire confmiss mok lupinsho deathcox ghostsqu',
    // Taito's and Konami's
    'opwolf opwolf3 othunder spacegun undrfire lethalen le2 cryptklr evilngt sscope sscope2 sscopex p911',
    // Atari's, Midway's and Exidy's
    'area51 maxforce area51mx a51site4 term2 revx crossbow cheyenne chiller hitnmiss',
    // Nintendo's, SNK's and others'
    'duckhunt hogalley pc_duckh pc_hgaly pc_wgnmn bbusters bbust2 mechatt zombraid gdfs bang invasnab eggventr targeth tgtpanic combh policetr sshooter claybust wschamp trophyh turkhunt'
  ].flatMap((sets) => sets.split(' '))
)

/** Motorcycle games played with handlebars, by set or by parent's: on a ride-on bike, whatever board they're for (Henry 2026-12-26). */
const RIDING = new Set(
  'hangon hangonp hangonjr shangon enduror gprider manxtt motoraid harley coolridr wldrider suzuka8h suzuk8h2 cybrcycc 500gp motoxgo motofren radikalb kikstart stuntcyc'.split(' ')
)

/** Games four can play at once, by set or by parent's: on a four-player cabinet, whatever board they're for (Henry 2026-12-26). */
const PARTY = new Set(
  [
    // Konami's
    'tmnt tmnt2 simpsons xmen ssriders crimfght vendetta bucky moomesa punkshot gijoe metamrph hook',
    // Atari's and Midway's
    'gauntlet gaunt2 gauntleg gauntdl nbajam nbajamte nbahangt blitz blitz99 blitz2k',
    // Capcom's, Sega's, Taito's and others'
    'captcomm slammast batcir spidman quartet ga2 ddcrew ninjak growl arabianm lightbr ringrage captaven wwfwfest'
  ].flatMap((sets) => sets.split(' '))
)

/** The early games sold as sit-down tables too, their screens upright, by set or by parent's: on a cocktail table (Henry 2026-12-26). */
const TABLE = new Set(
  [
    // Namco's and Midway's
    'puckman pacman pacplus mspacman superpac galaxian galaga digdug',
    // Taito's, Atari's, Konami's, Sega's and others'
    'invaders invadpt2 qix centiped milliped frogger scramble scobra amidar timeplt gyruss mooncrst phoenix pleiads crush ladybug'
  ].flatMap((sets) => sets.split(' '))
)

export async function arcadeGames(config: Config): Promise<ArcadeGame[]> {
  const { games: known, skip, cps, neogeo } = await arcadeNames()
  const root = process.env.STEAMTV_ARCADE_ROMS ?? romRoot(config)
  const titles = config.arcadeTitles ?? {}
  const found: ArcadeGame[] = []
  const seen = new Set<string>()
  for (const system of ARCADE_SYSTEMS) {
    for (const { dir, core } of system.folders) {
      // A Model 2 or 3 set is only listed when there's something to open it in.
      if (isStandalone(core) && !STANDALONE[core].installed(config)) continue
      const files = await readdir(join(root, dir)).catch(() => [] as string[])
      // Ids name the system's folder (model2/roms/daytona.zip is arcade:model2/daytona).
      const idDir = dir.split('/')[0]
      for (const file of files) {
        if (!ROM_SET.test(file)) continue
        const set = file.replace(ROM_SET, '')
        if (skip.has(set) || OLD_BIOS.has(set)) continue
        const id = `arcade:${idDir}/${set}`
        if (seen.has(id)) continue
        seen.add(id)
        const entry = known[set]
        const parent = entry?.[2]
        const description = titles[set] ?? entry?.[0] ?? OLD_SET_TITLES[set] ?? set
        // Clones share their parent's art: one search for sf2, sf2ce, sf2hf...
        const board = cps[set] ?? (parent ? cps[parent] : undefined)
        const artTitle = parent && known[parent] ? arcadeTitle(known[parent][0]) : arcadeTitle(description)
        found.push({
          id,
          title: arcadeTitle(description),
          platform: system.id,
          artKey: `arcade:${artTitle}`,
          artTitle,
          // The libretro thumbnails name arcade art after MAME's full name for the set.
          thumbnailNames: [description, ...(parent && known[parent] ? [known[parent][0]] : [])],
          system: system.id,
          // A set MAME doesn't know in a CPS folder: its parent's board, else the folder's (cps2/), else CPS1's.
          board: board ?? (system.id === 'cps' ? ((Number(dir.slice(3)) || 1) as 1 | 2 | 3) : undefined),
          // In the MAME folders, Capcom's and the Neo Geo's games still play on their own cabinets (Henry 2026-12-23).
          cabinet: DRIVING.has(set) || (parent && DRIVING.has(parent)) ? 'racing' : SHOOTING.has(set) || (parent && SHOOTING.has(parent)) ? 'shooting' : RIDING.has(set) || (parent && RIDING.has(parent)) ? 'riding' : PARTY.has(set) || (parent && PARTY.has(parent)) ? 'party' : TABLE.has(set) || (parent && TABLE.has(parent)) ? 'table' : system.id !== 'arcade' ? undefined : board ? 'cps' : neogeo.has(set) || (parent && neogeo.has(parent)) ? 'mvs' : undefined,
          year: Number(entry?.[1]) || undefined,
          path: join(root, dir, file),
          // A standalone emulator's sets have no other core to choose.
          core: (!isStandalone(core) && config.arcadeGameCores?.[id]) || core,
          defaultCore: core
        })
      }
    }
  }
  // Two sets of one game (regions, revisions) keep the rest of MAME's name apart.
  const counts = new Map<string, number>()
  for (const game of found) counts.set(`${game.system}:${game.title}`, (counts.get(`${game.system}:${game.title}`) ?? 0) + 1)
  for (const game of found) {
    if ((counts.get(`${game.system}:${game.title}`) ?? 0) < 2) continue
    const set = game.id.slice(game.id.lastIndexOf('/') + 1)
    const full = titles[set] ?? known[set]?.[0]
    if (full) game.title = full
  }
  return withNames(config, found.sort((a, b) => a.title.localeCompare(b.title)))
}

const isNeoGeo = (game: ArcadeGame): boolean => game.system === 'neogeo'

/** The Arcade tab's games: every board but the Neo Geo. */
export async function arcadeTabGames(config: Config): Promise<ArcadeGame[]> {
  return (await arcadeGames(config)).filter((game) => !isNeoGeo(game))
}

/** The Neo Geo tab's games. */
export async function neoGeoGames(config: Config): Promise<ArcadeGame[]> {
  return (await arcadeGames(config)).filter(isNeoGeo)
}

export async function loadNeoGeoTab(config: Config): Promise<LibraryTab> {
  return emulatedTab(await neoGeoGames(config), config.neogeoLayout ?? 'rows', recentsLayout(config, 'neogeo'))
}

/** Which of the bar's system lists a set goes in: its CPS board's, if it's Capcom's, else its board's. */
export function arcadeList(game: ArcadeGame): ArcadeList | null {
  if (game.board) return `cps${game.board}`
  return game.system === 'cps' || game.system === 'neogeo' ? null : game.system
}

/**
 * The Arcade tab: Recently played and Favorites (when there are any), a list per system
 * (Atomiswave, NAOMI, NAOMI 2, ST-V, CPS1-3, MAME) bar those hidden in Settings, then every game A–Z.
 */
export async function loadArcadeTab(config: Config): Promise<LibraryTab> {
  const layout = config.arcadeLayout ?? 'rows'
  const recents = recentsLayout(config, 'arcade')
  const games = await arcadeTabGames(config)
  if (!games.length) return { layout, recentsLayout: recents, rows: [] }
  const [history, favorites, playtime] = await Promise.all([readHistory(), readFavorites(), readPlaytime()])
  // Genres from ES-DE, folder by folder (it keeps a gamelist per folder: arcade/, cps/, naomi/...); years from it, else MAME.
  const byDir = new Map<string, ArcadeGame[]>()
  for (const game of games) {
    const dir = game.id.slice('arcade:'.length, game.id.lastIndexOf('/'))
    byDir.set(dir, [...(byDir.get(dir) ?? []), game])
  }
  const facts = new Map([...(await Promise.all([...byDir].map(([dir, sets]) => gameFacts(dir, sets))))].flatMap((found) => [...found]))
  const items = await Promise.all(
    games.map(async (game) => ({
      ...(await emulatedItem(game, history[game.id], favorites.includes(game.id), playtime[game.id])),
      genre: facts.get(game.id)?.genre,
      year: facts.get(game.id)?.year ?? game.year,
      added: await stat(game.path).then((info) => info.mtimeMs, () => undefined)
    }))
  )
  const byId = new Map(items.map((item) => [item.id, item]))
  const rows: CollectionRow[] = []
  const removed = await readRemovedRecents()
  const recent = items.filter((item) => history[item.id] && stillRecent(removed, item.id, history[item.id])).sort((a, b) => history[b.id] - history[a.id])
  if (recent.length) rows.push({ id: 'recent', name: 'Recently played', items: recent, notInstalled: 0 })
  const favorite = favorites.map((id) => byId.get(id)).filter((item) => item !== undefined)
  if (favorite.length) rows.push({ id: 'favorites', name: 'Favorites', items: favorite, notInstalled: 0 })
  // Every system with games; Customize shows or hides each. Ones switched off back when Settings
  // did start hidden. A hidden one's games still count in All games, Genres and Years.
  const hidden = config.arcadeRowsHidden ?? []
  const lists = games.map(arcadeList)
  for (const { id } of ARCADE_LISTS) {
    const listed = items.filter((_, i) => lists[i] === id)
    if (listed.length) rows.push({ id, name: arcadeListName(id), items: listed, notInstalled: 0, ...(arcadeListHidden(hidden, id) ? { startsHidden: true } : {}) })
  }
  rows.push({ id: 'all', name: 'All games', items, notInstalled: 0, hint: 'Y to favourite' })
  return { layout, recentsLayout: recents, rows }
}

export function fillArcadeArt(config: Config, onUpdate: () => void): void {
  fillEmulatedArt('arcade', config.steamGridDbKey, () => arcadeGames(config), onUpdate)
}

/** What a set opens in, by name, for the log. */
export function arcadeEmulatorName(game: ArcadeGame): string {
  return isStandalone(game.core) ? STANDALONE[game.core].name : `RetroArch (${game.core})`
}

export interface ArcadeCommand {
  command: string
  args: string[]
  env?: Record<string, string>
  cwd?: string
}

/**
 * RetroArch with the set's core, full-screen; a Model 3 set in Supermodel; a Model 2 set
 * in Model 2 Emulator under Proton. That one is given the set's name, not its path: it
 * finds sets through the folders in its EMULATOR.INI (EmuDeck points them at its roms),
 * and reads that from the folder it's started in.
 */
export function arcadeCommand(config: Config, game: ArcadeGame): ArcadeCommand {
  if (game.core === 'supermodel') {
    const [command, ...args] = config.supermodel ?? SUPERMODEL
    return { command, args: [...args, '-fullscreen', game.path] }
  }
  if (game.core === 'model2') {
    const exe = model2Path(config)
    const steam = steamDir(config)
    return {
      command: protonPath(config),
      args: ['run', exe, basename(game.path).replace(ROM_SET, '')],
      cwd: dirname(exe),
      env: {
        STEAM_COMPAT_DATA_PATH: config.model2Prefix ?? join(homedir(), '.local', 'share', 'steamtv', 'proton', 'model2'),
        STEAM_COMPAT_CLIENT_INSTALL_PATH: steam
      }
    }
  }
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', arcadeCoreFile(config, game.core), '-f', game.path] }
}
