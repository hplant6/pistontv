import { BACKDROP_TIMES, BACKDROPS, DIAMOND_COLORS, DOT_WAVE_COLORS, DOT_WAVE_SPEEDS, DRIFT_COLORS, DRIFT_SPEEDS, HEX_FIELD_COLORS, STUDIO_COLORS, TUNNEL_COLORS } from '../shared/backdropChoices'
import { clampLevel, LEVEL_FROM_VOLUME } from '../shared/musicLevel'
import { COVER_MOTIONS, VISUALIZERS } from '../shared/musicLooks'
import { CLOCK_SPOTS, MUSEUM_SHOWS, SCREENSAVER_DELAYS, SCREENSAVER_STYLES } from '../shared/screensaverChoices'
import { INK_LAYOUT, IRON_LAYOUT, SIGNAL_LAYOUT, SLATE_STYLES, STRIPES_LAYOUT, slateOptions, styleFor, THEME_BACKDROPS, THEME_CHOICES, TOY_LAYOUT, type ThemeId, type ThemeOptions } from '../shared/theme'
import type { BackdropStyle, CustomBackdrop, HideableTab, MusicKind, MusicTrack } from '../shared/types'
import { ChangeError, type Proposal } from './appChanges'
import type { Config } from './config'
import { musicChoices } from './music'
import { DEFAULT_SCREENSAVER_DELAY, screensaverSources, screensaverStyle } from './screensaver'

// Looks and sound, changed by asking (Henry 2026-12-27): the theme, backdrops, how the tabs are laid out, the
// screensaver, and background music and ambience. Each is a name with the values it can take, the same ones Settings
// offers, so nothing else can be set. (appChanges.ts applies and undoes them.)

interface Choice {
  id: string
  name: string
  detail?: string
}

interface LookSetting {
  id: string
  /** On the card, and to the assistant. */
  name: string
  note?: string
  /** What it can be, or a whole number up to `most`. */
  choices?: Choice[]
  most?: number
  read: (config: Config) => string | number
  write: (config: Config, value: string | number) => Partial<Config>
}

/** What only this box knows: its tracks and playlists, your own backdrops, and the tabs. */
export interface LookContext {
  tracks: Record<MusicKind, MusicTrack[]>
  playlists: { id: string; name: string }[]
  backdrops: CustomBackdrop[]
  tabs: { id: HideableTab; name: string }[]
  /** Whether your own files' and playlists' names may be told to the assistant. */
  library: boolean
}

const ON_OFF: Choice[] = [
  { id: 'on', name: 'On' },
  { id: 'off', name: 'Off' }
]
const LAYOUTS: Choice[] = [
  { id: 'sections', name: 'Sections', detail: 'Rows of covers with a side bar' },
  { id: 'list', name: 'List', detail: 'A list of titles, with the selected game’s box and video beside it' },
  { id: 'grid', name: 'Cover grid', detail: 'Covers, three across, with the selected game beside them' }
]
const GAME_ART: Choice[] = [
  { id: 'both', name: 'Box and video' },
  { id: 'video', name: 'Video' },
  { id: 'screenshot', name: 'Screenshot' },
  { id: 'poster', name: 'Box' },
  { id: 'physical', name: 'Box with its disc or cartridge' },
  { id: 'media', name: 'Disc or cartridge alone' }
]
const SLATE_NAMES: Partial<Record<keyof ThemeOptions, string>> = {
  base: 'Background shade',
  accent: 'Accent color',
  surface: 'Panels',
  blur: 'Glass blur',
  corners: 'Corners',
  font: 'Font',
  capitals: 'Capitals',
  focus: 'Selected card',
  grow: 'Selected card grows',
  tilt: 'Cards tilt',
  titles: 'Titles',
  ghostTitles: 'Large faint titles',
  nav: 'Top bar',
  density: 'Card size'
}
const title = (id: string): string => (id === 'googlesans' ? 'Google Sans' : id.charAt(0).toUpperCase() + id.slice(1))
const DEFAULT: Choice = { id: 'default', name: 'Same as the rest' }

const themeOf = (config: Config): ThemeId => (config.theme === 'ink' || config.theme === 'signal' || config.theme === 'irondude' || config.theme === 'toybox' || config.theme === 'stripes' ? config.theme : config.theme && config.theme !== 'pistontv' ? 'slate' : 'pistontv')
/** The themes with layouts of their own: where the views keep the default and each tab's, and the default to start. */
const OWN_VIEWS: Partial<Record<ThemeId, { all: 'inkLayout' | 'signalLayout' | 'ironLayout' | 'toyLayout' | 'stripesLayout'; tabs: 'inkViews' | 'signalViews' | 'ironViews' | 'toyViews' | 'stripesViews'; start: string }>> = {
  ink: { all: 'inkLayout', tabs: 'inkViews', start: INK_LAYOUT },
  signal: { all: 'signalLayout', tabs: 'signalViews', start: SIGNAL_LAYOUT },
  irondude: { all: 'ironLayout', tabs: 'ironViews', start: IRON_LAYOUT },
  toybox: { all: 'toyLayout', tabs: 'toyViews', start: TOY_LAYOUT },
  stripes: { all: 'stripesLayout', tabs: 'stripesViews', start: STRIPES_LAYOUT }
}
const slateOf = (config: Config): ThemeOptions => slateOptions(config.themeOptions?.slate)
const setSlate = (config: Config, options: Partial<ThemeOptions>): Partial<Config> => ({ themeOptions: { ...config.themeOptions, slate: { ...slateOf(config), ...options } } })

/** Every setting there is, on this box. */
export function lookSettings(ctx: LookContext): LookSetting[] {
  /** One of `choices`, kept as it is under one key. */
  const one = <K extends keyof Config>(id: string, name: string, key: K, choices: Choice[], start: string, note?: string): LookSetting => ({
    id,
    name,
    note,
    choices,
    read: (c) => String(c[key] ?? start),
    write: (_c, v) => ({ [key]: v }) as Partial<Config>
  })
  const toggle = (id: string, name: string, key: 'spinningConsoles' | 'studioMotion' | 'screensaverDetails', note?: string): LookSetting => ({
    id,
    name,
    note,
    choices: ON_OFF,
    read: (c) => (c[key] ?? true ? 'on' : 'off'),
    write: (_c, v) => ({ [key]: v === 'on' })
  })
  const backdrops: Choice[] = [...BACKDROPS.map(({ id, name, detail }) => ({ id, name, detail })), ...(ctx.backdrops.length ? [{ id: 'custom', name: 'Your videos', detail: 'Their own pictures and videos' }] : [])]
  const sound = (kind: MusicKind): LookSetting => {
    const own = ctx.tracks[kind].filter((t) => !t.builtIn)
    const choices: Choice[] = [
      { id: 'none', name: 'None' },
      { id: 'shuffle', name: 'Shuffle', detail: 'All of these at random' },
      ...ctx.tracks[kind].filter((t) => t.builtIn).map((t) => ({ id: t.file, name: t.name })),
      ...(ctx.library ? [...own.map((t) => ({ id: t.file, name: t.name })), ...(kind === 'music' ? ctx.playlists.map((p) => ({ id: `playlist:${p.id}`, name: `Playlist: ${p.name}` })) : [])] : [])
    ]
    return {
      id: kind,
      name: kind === 'music' ? 'Background music' : 'Ambience',
      note: kind === 'music' ? 'plays quietly while browsing; to play particular songs now, use play_music instead' : 'plays under the music',
      choices,
      read: (c) => musicChoices(c)[kind] ?? 'none',
      write: (c, v) => {
        const next = { ...musicChoices(c), [kind]: v === 'none' ? null : String(v) }
        return { music: next.music ?? undefined, ambience: next.ambience ?? '' }
      }
    }
  }
  const level = (kind: MusicKind): LookSetting => {
    const key = kind === 'music' ? 'musicLevel' : 'ambienceLevel'
    return {
      id: `${kind}_volume`,
      name: kind === 'music' ? 'Music volume' : 'Ambience volume',
      note: kind === 'music' ? 'all of pistonTV’s music, not the TV’s own volume' : undefined,
      most: 100,
      read: (c) => clampLevel(c[key] ?? LEVEL_FROM_VOLUME[(kind === 'music' ? c.musicVolume : c.ambienceVolume) ?? 'medium']),
      write: (_c, v) => ({ [key]: clampLevel(Number(v)) })
    }
  }
  const view = (c: Config): NonNullable<Config['views']> => c.views ?? {}
  // Ink and the themes built on it keep layouts of their own (renderer theme.ts).
  const tabViewsOf = (c: Config): Record<string, string> | undefined => (OWN_VIEWS[themeOf(c)] ? (view(c)[OWN_VIEWS[themeOf(c)]!.tabs] as Record<string, string> | undefined) : view(c).tabViews)
  const games = ctx.tabs.filter((t) => t.id !== 'apps')
  return [
    {
      id: 'theme',
      name: 'Theme',
      choices: [
        { id: 'pistontv', name: 'pistonTV', detail: 'Warm charcoal and amber, lamp-lit, like old hi-fi' },
        { id: 'slate', name: 'Slate', detail: 'Clean and modern, like a new streaming box' },
        { id: 'ink', name: 'Ink', detail: 'Super minimal: black, with huge names in each system’s color, and no backdrop' },
        { id: 'signal', name: 'Signal', detail: 'A red terminal: black and red, with games’ art drawn in red dots, and no backdrop' },
        { id: 'irondude', name: 'Iron Dude', detail: 'A helmet’s display: ice blue on near black, with each console a hologram, and no backdrop' },
        { id: 'toybox', name: 'Toybox', detail: 'A bright cartoon: a color for each tab, chunky buttons and consoles drawn in ink, and no backdrop' },
        { id: 'stripes', name: 'Stripes', detail: 'Bright flat colors: a stripe for each game in the list, covers each tinted a color, chunky names, and no backdrop' }
      ],
      read: themeOf,
      write: (c, v) => {
        // As Settings does: a theme brings its own backdrop, unless another had been picked.
        const was = themeOf(c)
        const follows = v !== was && (c.backdrop ?? 'sea') === THEME_BACKDROPS[was]
        return { theme: v as ThemeId, ...(follows && { backdrop: THEME_BACKDROPS[v as ThemeId] }) }
      }
    },
    {
      id: 'slate_style',
      name: 'Slate’s style',
      note: 'sets all of Slate’s options; Slate’s options only show while the theme is slate',
      choices: [
        { id: 'glass', name: 'Glass', detail: 'Frosted panels, big cards' },
        { id: 'tonal', name: 'Tonal', detail: 'Solid tinted greys, blue' },
        { id: 'flat', name: 'Flat', detail: 'Black and white' }
      ],
      read: (c) => styleFor(slateOf(c)),
      write: (c, v) => setSlate(c, { ...SLATE_STYLES[v as keyof typeof SLATE_STYLES], home: slateOf(c).home })
    },
    ...(Object.keys(SLATE_NAMES) as (keyof ThemeOptions)[]).map((key): LookSetting => {
      const flag = typeof THEME_CHOICES[key][0] === 'boolean'
      return {
        id: `slate_${key}`,
        name: `Slate’s ${SLATE_NAMES[key]!.toLowerCase()}`,
        choices: flag ? ON_OFF : THEME_CHOICES[key].map((v) => ({ id: String(v), name: title(String(v)) })),
        read: (c) => (flag ? (slateOf(c)[key] ? 'on' : 'off') : String(slateOf(c)[key])),
        write: (c, v) => setSlate(c, { [key]: flag ? v === 'on' : v })
      }
    }),
    { ...one('backdrop', 'Backdrop', 'backdrop', backdrops, 'sea', 'behind every screen without one of its own') },
    {
      id: 'backdrop.home',
      name: 'Home’s backdrop',
      choices: [DEFAULT, ...backdrops],
      read: (c) => c.homeBackdrop ?? 'default',
      write: (_c, v) => ({ homeBackdrop: v === 'default' ? undefined : (v as BackdropStyle) })
    },
    ...ctx.tabs.map(
      (tab): LookSetting => ({
        id: `backdrop.${tab.id}`,
        name: `${tab.name}’s backdrop`,
        choices: [DEFAULT, ...backdrops],
        read: (c) => c.tabBackdrops?.[tab.id] ?? 'default',
        write: (c, v) => {
          const { [tab.id]: _was, ...rest } = c.tabBackdrops ?? {}
          return { tabBackdrops: v === 'default' ? rest : { ...rest, [tab.id]: v as BackdropStyle } }
        }
      })
    ),
    one('sea_time', 'Sea’s time of day', 'backdropTime', BACKDROP_TIMES, 'auto'),
    one('drift_speed', 'Gradient Drift’s speed', 'driftSpeed', DRIFT_SPEEDS, 'gentle'),
    one('drift_color', 'Gradient Drift’s color', 'driftColor', DRIFT_COLORS, 'dusk'),
    one('tunnel_colors', 'Star Tunnel’s colors', 'tunnelColors', TUNNEL_COLORS, 'nebula'),
    one('dotwave_color', 'Dot Wave’s color', 'dotWaveColor', DOT_WAVE_COLORS, 'grey'),
    one('dotwave_speed', 'Dot Wave’s speed', 'dotWaveSpeed', DOT_WAVE_SPEEDS, 'gentle'),
    one('hexfield_color', 'Hex Field’s color', 'hexFieldColor', HEX_FIELD_COLORS, 'vaportv'),
    one('studio_color', 'Studio’s color', 'studioColor', STUDIO_COLORS, 'orange'),
    one('diamond_color', 'Diamond’s light', 'diamondColor', DIAMOND_COLORS, 'pistontv'),
    {
      id: 'layout',
      name: 'Tabs’ layout',
      note: 'every tab without one of its own',
      choices: LAYOUTS,
      read: (c) => String((OWN_VIEWS[themeOf(c)] ? view(c)[OWN_VIEWS[themeOf(c)]!.all] ?? OWN_VIEWS[themeOf(c)]!.start : view(c).tabLayout) ?? 'sections'),
      write: (c, v) => ({ views: { ...view(c), [OWN_VIEWS[themeOf(c)]?.all ?? 'tabLayout']: String(v) } })
    },
    ...games.map(
      (tab): LookSetting => ({
        id: `layout.${tab.id}`,
        name: `${tab.name}’s layout`,
        choices: [DEFAULT, ...(tab.id === 'music' ? LAYOUTS.slice(0, 2) : LAYOUTS)],
        read: (c) => tabViewsOf(c)?.[tab.id] ?? 'default',
        write: (c, v) => {
          const { [tab.id]: _was, ...rest } = tabViewsOf(c) ?? {}
          return { views: { ...view(c), [OWN_VIEWS[themeOf(c)]?.tabs ?? 'tabViews']: v === 'default' ? rest : { ...rest, [tab.id]: String(v) } } }
        }
      })
    ),
    {
      id: 'game_art',
      name: 'Game art beside the list',
      note: 'in the list and cover grid layouts',
      choices: GAME_ART,
      read: (c) => view(c).listArt ?? 'both',
      write: (c, v) => ({ views: { ...view(c), listArt: String(v) } })
    },
    {
      id: 'cover_stickers',
      name: 'Stickers on covers',
      choices: ON_OFF,
      read: (c) => (view(c).coverStickers === false ? 'off' : 'on'),
      write: (c, v) => ({ views: { ...view(c), coverStickers: v === 'on' } })
    },
    toggle('spinning_consoles', 'Consoles turning in 3D', 'spinningConsoles', 'on each console’s tab'),
    toggle('studio_motion', 'Studio’s camera moves', 'studioMotion'),
    { ...one('screensaver', 'Screensaver', 'screensaverStyle', SCREENSAVER_STYLES, 'slideshow'), read: screensaverStyle },
    {
      id: 'screensaver_after',
      name: 'Screensaver starts after',
      choices: SCREENSAVER_DELAYS.map((d) => ({ id: String(d.minutes), name: d.minutes ? `${d.minutes} minutes` : 'Never' })),
      read: (c) => String(c.screensaverDelay ?? DEFAULT_SCREENSAVER_DELAY),
      write: (_c, v) => ({ screensaverDelay: Number(v) })
    },
    one('museum_shows', 'Console Museum shows', 'museumShows', MUSEUM_SHOWS, 'all', 'only with the Console Museum screensaver'),
    one('screensaver_clock', 'Screensaver’s clock', 'screensaverClock', CLOCK_SPOTS, 'moving'),
    ...(
      [
        ['gameArt', 'Slideshow: game art'],
        ['screenshots', 'Slideshow: Steam screenshots'],
        ['photos', 'Slideshow: their photos']
      ] as const
    ).map(
      ([key, name]): LookSetting => ({
        id: `slideshow_${key.toLowerCase()}`,
        name,
        choices: ON_OFF,
        read: (c) => (screensaverSources(c)[key] ? 'on' : 'off'),
        write: (c, v) => ({ screensaverSources: { ...screensaverSources(c), [key]: v === 'on' } })
      })
    ),
    toggle('slideshow_details', 'Slideshow: photos’ date and album', 'screensaverDetails'),
    sound('music'),
    level('music'),
    sound('ambience'),
    level('ambience'),
    one('visualizer', 'Music visualizer', 'musicVisualizer', VISUALIZERS, 'both', 'behind the song in the music player'),
    one('cover_motion', 'Album cover’s motion', 'musicCoverMotion', COVER_MOTIONS, 'cycle', 'in the music player')
  ]
}

const plain = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** The value asked for, as it's kept; by its name too. */
function valueOf(setting: LookSetting, asked: unknown): string | number {
  if (setting.most !== undefined) {
    const n = typeof asked === 'number' ? asked : Number(String(asked).replace('%', ''))
    if (!Number.isFinite(n) || String(asked).trim() === '') throw new ChangeError(`${setting.id} is a whole number, 0 to ${setting.most}.`)
    return Math.max(0, Math.min(setting.most, Math.round(n)))
  }
  const wanted = asked === true ? 'on' : asked === false ? 'off' : String(asked)
  const found = setting.choices!.find((c) => c.id === wanted) ?? setting.choices!.find((c) => plain(c.name) === plain(wanted) || plain(c.id) === plain(wanted))
  if (!found) throw new ChangeError(`${setting.id} can’t be ${wanted}. It can be: ${setting.choices!.map((c) => c.id).join(', ')}.`)
  return found.id
}

const shown = (setting: LookSetting, value: string | number): string => (setting.most !== undefined ? `${value}%` : (setting.choices!.find((c) => c.id === value)?.name ?? (setting.id === 'slate_style' ? 'Your own mix' : 'One of yours')))

export interface LookRequest {
  title?: unknown
  settings?: unknown
  /** They left the choosing to the assistant: always a card. */
  suggestion?: unknown
}

/** As many exact changes are made at once; more are offered. */
const SMALL = 3

/** Those named, in the settings' own order: a whole style goes before the options that alter it. */
function asked(all: LookSetting[], request: LookRequest): [LookSetting, string | number][] {
  const wanted = request.settings && typeof request.settings === 'object' && !Array.isArray(request.settings) ? (request.settings as Record<string, unknown>) : {}
  const unknown = Object.keys(wanted).filter((id) => !all.some((s) => s.id === id))
  if (unknown.length) throw new ChangeError(`There’s no setting called ${unknown.join(', ')}. Use the ids the settings tool gives.`)
  return all.filter((s) => s.id in wanted).map((s) => [s, valueOf(s, wanted[s.id])])
}

/** `config` with these set, and only what that changes. */
export function changeLooks(config: Config, all: LookSetting[], request: LookRequest): Partial<Config> {
  let patch: Partial<Config> = {}
  for (const [setting, value] of asked(all, request)) patch = { ...patch, ...setting.write({ ...config, ...patch }, value) }
  return patch
}

/** The change with its card, and whether it's plain enough to just do. */
export function proposeLooks(config: Config, ctx: LookContext, request: LookRequest): Proposal & { small: boolean } {
  const all = lookSettings(ctx)
  const picked = asked(all, request)
  if (!picked.length) throw new ChangeError('Nothing to change: name at least one setting.')
  const next = { ...config, ...changeLooks(config, all, request) }
  // What's different after, asked for or brought along (a theme's backdrop). Slate's options show as its style when that was set.
  const styled = picked.some(([s]) => s.id === 'slate_style')
  const lines = all
    .filter((s) => s.read(config) !== s.read(next) && (picked.some(([p]) => p === s) || !(s.id === 'slate_style' || (styled && s.id.startsWith('slate_')))))
    .map((s) => `${s.name}: ${shown(s, s.read(config))} → ${shown(s, s.read(next))}`)
  if (!lines.length) throw new ChangeError('Nothing would change: it’s like that already.')
  return {
    card: { title: String(request.title ?? '').replace(/["“”]/g, '').trim().slice(0, 60) || 'Looks and sound', lines },
    patch: (at) => changeLooks(at, all, request),
    small: request.suggestion !== true && picked.length <= SMALL
  }
}

/** What differs between two configs, a line each (a setup's card). */
export function lookLines(config: Config, next: Config, ctx: LookContext): string[] {
  const slate = next.theme === 'slate'
  return lookSettings(ctx)
    .filter((s) => (slate || !s.id.startsWith('slate_')) && !(s.id.startsWith('slate_') && s.id !== 'slate_style') && s.read(config) !== s.read(next))
    .map((s) => `${s.name}: ${shown(s, s.read(config))} → ${shown(s, s.read(next))}`)
}

/** Every setting for the assistant: "id | name | now | what it can be". The same one for each tab is one line, with those set apart. */
export function describeLooks(config: Config, ctx: LookContext): string {
  const all = lookSettings(ctx)
  const perTab = (s: LookSetting): boolean => s.id.includes('.') && s.id !== 'backdrop.home'
  const now = (s: LookSetting): string => {
    const value = s.read(config)
    return s.most === undefined && !s.choices!.some((c) => c.id === value) ? (s.id === 'slate_style' ? 'a mix of their own' : 'one of their own') : String(value)
  }
  const values = (s: LookSetting): string =>
    s.most !== undefined ? `0 to ${s.most}` : s.choices!.map((c) => (c.detail ? `${c.id} (${c.detail})` : plain(c.name) === plain(c.id) ? c.id : `${c.id} (${c.name})`)).join(', ')
  const apart = all.filter((s) => perTab(s) && s.read(config) !== 'default')
  return [
    'id | name | now | what it can be',
    // Home's list is the backdrop's again: said once.
    ...all.filter((s) => !perTab(s)).map((s) => [s.id, s.note ? `${s.name} (${s.note})` : s.name, now(s), s.id === 'backdrop.home' ? 'default (same as backdrop), or as backdrop' : values(s)].join(' | ')),
    'backdrop.<tab id> and layout.<tab id> set one tab apart (ids as the tabs tool gives them): default, or as backdrop and layout.',
    apart.length ? `Set apart now: ${apart.map((s) => `${s.id} ${now(s)}`).join(', ')}` : 'No tab is set apart now.'
  ].join('\n')
}
