import { useEffect, useState } from 'react'
import { styleFor, SLATE_STYLES, THEME_STYLES, type ThemeId, type ThemeOptions, type ThemeStyle } from '../../../shared/theme'
import { SelectRow } from '../music/LookOptions'
import { setInk, setIron, setSignal, setStripes, setToy, useInk, isList, currentSlate, currentTheme, chooseTheme, type ListArt, setListArt, setSlate, setCoverStickers, setTabLayout, type TabLayout, useCoverStickers, THEME_CHANGED_EVENT, THEMES, useListArt, useTabLayout } from '../theme'
import { RowSelect } from './RowSelect'
import { ToggleRow } from './ToggleRow'

// Settings → Theme: the theme, and Slate's options, grouped as the model groups them (shared/theme.ts):
// a starting point that sets them all (Custom once one's changed), then Colour, Surfaces, Text,
// Top bar, Layout, Selection and Titles. Every change shows at once, so you see it before leaving.

const STYLE_NAMES: Record<ThemeStyle, { name: string; detail: string }> = {
  glass: { name: 'Glass', detail: 'Frosted, see-through panels; the card under the cursor lifts and tilts' },
  tonal: { name: 'Tonal', detail: 'Solid, softly tinted panels; a ring round the card under the cursor' },
  flat: { name: 'Flat', detail: 'Solid black and greys, in League Spartan' }
}

type Choices<K extends keyof ThemeOptions> = { id: ThemeOptions[K] & string; name: string }[]

const BASES: Choices<'base'> = [
  { id: 'black', name: 'Black' },
  { id: 'graphite', name: 'Graphite' }
]
const ACCENTS: Choices<'accent'> = [
  { id: 'white', name: 'White' },
  { id: 'blue', name: 'Blue' },
  { id: 'mint', name: 'Mint' },
  { id: 'amber', name: 'Amber' },
  { id: 'rose', name: 'Rose' }
]
const SURFACES: Choices<'surface'> = [
  { id: 'glass', name: 'Glass' },
  { id: 'tonal', name: 'Tonal' },
  { id: 'flat', name: 'Flat' }
]
const BLURS: Choices<'blur'> = [
  { id: 'light', name: 'Light' },
  { id: 'medium', name: 'Medium' },
  { id: 'strong', name: 'Strong' }
]
const CORNERS: Choices<'corners'> = [
  { id: 'sharp', name: 'Sharp' },
  { id: 'soft', name: 'Soft' },
  { id: 'round', name: 'Round' }
]
const FONTS: Choices<'font'> = [
  { id: 'inter', name: 'Inter' },
  { id: 'readex', name: 'Readex Pro' },
  { id: 'googlesans', name: 'Google Sans Flex' },
  { id: 'spartan', name: 'League Spartan' }
]
const FOCUSES: Choices<'focus'> = [
  { id: 'lift', name: 'Lift' },
  { id: 'ring', name: 'Ring' }
]
const GROWS: Choices<'grow'> = [
  { id: 'small', name: 'A little' },
  { id: 'medium', name: 'Some' },
  { id: 'large', name: 'A lot' }
]
const NAVS: Choices<'nav'> = [
  { id: 'lamp', name: 'Curve' },
  { id: 'capsule', name: 'Capsule' },
  { id: 'chips', name: 'Chips' }
]
const DENSITIES: Choices<'density'> = [
  { id: 'roomy', name: 'Roomy' },
  { id: 'standard', name: 'Standard' },
  { id: 'compact', name: 'Compact' }
]
const TITLES: Choices<'titles'> = [
  { id: 'always', name: 'Always' },
  { id: 'focused', name: 'Under the cursor' }
]

const STICKERS: { on: boolean; name: string }[] = [
  { on: true, name: 'On' },
  { on: false, name: 'Off' }
]

const TAB_LAYOUTS: { id: TabLayout; name: string; detail: string }[] = [
  { id: 'sections', name: 'Sections', detail: 'Rows and grids down the page, the lists in a bar on the left' },
  { id: 'list', name: 'List', detail: 'One list of names, the selected game large with its art; left: lists, right: filters' },
  { id: 'grid', name: 'Cover grid', detail: 'List, with four columns of covers in place of the names (Music, Apps and More stay List)' }
]
/** Iron Dude's (IronWall.tsx). */
const IRON_GRID = 'A wall of covers curved round you, the one you’re on large in the middle'
/** Toybox's: the same moves, laid flat. */
const TOY_GRID = 'Covers laid out like stickers, the one you’re on large in the middle with its name on a ribbon'
/** Ink's grid is its own (InkGrid.tsx). */
const INK_GRID = 'The game’s name across the top, covers the whole width below (Music, Apps and More stay List)'

/** What list view shows on its right. */
export const LIST_ARTS: { id: ListArt; name: string; detail: string }[] = [
  { id: 'both', name: 'Video and poster art', detail: 'The game’s box, with its gameplay video in front' },
  { id: 'video', name: 'Video', detail: 'Its gameplay video, on the TV' },
  { id: 'poster', name: 'Poster art', detail: 'The game’s box on its own' },
  { id: 'physical', name: 'Physical media', detail: 'The game’s box with its disc, floppy, tape, cartridge or card beside it (just the box on a few systems)' },
  { id: 'media', name: 'Media only', detail: 'Just the disc, floppy, tape, cartridge or card, turning over now and then' },
  { id: 'screenshot', name: 'Screenshot', detail: 'A still of the game in play, larger' }
]

/** Settings → Theme. */
export function ThemeSettings() {
  const [theme, setTheme] = useState(currentTheme)
  const [options, setOptions] = useState(currentSlate)
  const ink = useInk()
  const layout = useTabLayout()
  const stickers = useCoverStickers()
  const art = useListArt()
  useEffect(() => {
    // Slate's saved options arrive a moment after start.
    const on = (): void => {
      setTheme(currentTheme())
      setOptions(currentSlate())
    }
    window.addEventListener(THEME_CHANGED_EVENT, on)
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on)
  }, [])

  const pickTheme = (id: ThemeId): void => {
    if (id === theme) return
    setTheme(id)
    void chooseTheme(id)
  }
  const style = styleFor(options)
  const pickStyle = (next: ThemeStyle): void => {
    if (style === next) return
    setOptions(SLATE_STYLES[next])
    setSlate(SLATE_STYLES[next])
  }
  const set = <K extends keyof ThemeOptions>(key: K, value: ThemeOptions[K]): void => {
    if (options[key] === value) return
    const next = { ...options, [key]: value }
    setOptions(next)
    setSlate(next)
  }
  const select = <K extends keyof ThemeOptions>(key: K, name: string, detail: string, choices: Choices<K>) => (
    <SelectRow name={name} detail={detail}>
      <RowSelect id={`theme-${key}`} label={name} value={options[key] as ThemeOptions[K] & string} options={choices} onPick={(value) => set(key, value)} />
    </SelectRow>
  )
  const toggle = (key: 'capitals' | 'tilt' | 'ghostTitles', label: string, onDetail: string, offDetail: string) => (
    <ToggleRow label={label} detail={options[key] ? onDetail : offDetail} on={options[key]} onToggle={() => set(key, !options[key])} />
  )

  return (
    <>
      <div className="settings-group">
        <h3 className="settings-heading display">Theme</h3>
        <p className="settings-help">pistonTV’s whole look: its colours, lettering and panels. Slate, Ink, Signal, Iron Dude, Toybox and Stripes have options of their own, which show further down once chosen.</p>
        <div className="setting-list" data-focus-memory="settings-theme">
          {THEMES.map((t) => (
            <button
              key={t.id}
              className={`setting-row${theme === t.id ? ' on' : ''}`}
              tabIndex={-1}
              role="radio"
              aria-checked={theme === t.id}
              data-focusable=""
              data-select-sound="move"
              onClick={() => pickTheme(t.id)}
            >
              <span className="radio" aria-hidden="true" />
              <span className="setting-name display">{t.name}</span>
              <span className="setting-detail">{t.detail}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Either theme: the game tabs as stacked sections with the left bar, or as one list (list view),
          and in List, what shows on its right. */}
      <div className="settings-group">
        <h3 className="settings-heading display">Layout</h3>
        <p className="settings-help">How Home and the tabs are arranged. This is the default for all of them; any one can have its own in Settings → Tabs, under Tab layouts.</p>
        <div className="setting-list" data-focus-memory="settings-theme-tabs">
          {TAB_LAYOUTS.map((l) => (
            <button
              key={l.id}
              className={`setting-row${layout === l.id ? ' on' : ''}`}
              tabIndex={-1}
              role="radio"
              aria-checked={layout === l.id}
              data-focusable=""
              data-select-sound="move"
              onClick={() => setTabLayout(l.id)}
            >
              <span className="radio" aria-hidden="true" />
              <span className="setting-name display">{l.name}</span>
              <span className="setting-detail">{ink?.toy && l.id === 'grid' ? TOY_GRID : ink?.iron && l.id === 'grid' ? IRON_GRID : ink && l.id === 'grid' ? INK_GRID : l.detail}</span>
            </button>
          ))}
        </div>
        {isList(layout) && !ink?.signal && !ink?.iron && !ink?.toy && (
          <>
            <h3 className="settings-heading display">Game art</h3>
            <p className="settings-help">What’s shown for the game you’re on, in the List and Cover grid layouts. A tab can have its own, in its Customize.</p>
            <div className="setting-list" data-focus-memory="settings-theme-art">
              {LIST_ARTS.map((a) => (
                <button
                  key={a.id}
                  className={`setting-row${art === a.id ? ' on' : ''}`}
                  tabIndex={-1}
                  role="radio"
                  aria-checked={art === a.id}
                  data-focusable=""
                  data-select-sound="move"
                  onClick={() => setListArt(a.id)}
                >
                  <span className="radio" aria-hidden="true" />
                  <span className="setting-name display">{a.name}</span>
                  <span className="setting-detail">{a.detail}</span>
                </button>
              ))}
            </div>
            {/* Henry's stickers on games' own covers (a badge and its price): the default; each tab's Filters can differ. */}
            <h3 className="settings-heading display">Stickers on game boxes</h3>
            <p className="settings-help">
              Puts a badge and a price sticker on the front of your games’ boxes, like a store’s shelf. Boxes without cover art always have them. A tab can have its own choice, in its Customize.
            </p>
            <div className="setting-list" data-focus-memory="settings-theme-stickers">
              {STICKERS.map((o) => (
                <button
                  key={String(o.on)}
                  className={`setting-row${stickers === o.on ? ' on' : ''}`}
                  tabIndex={-1}
                  role="radio"
                  aria-checked={stickers === o.on}
                  data-focusable=""
                  data-select-sound="move"
                  onClick={() => setCoverStickers(o.on)}
                >
                  <span className="radio" aria-hidden="true" />
                  <span className="setting-name display">{o.name}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>


      {theme === 'ink' && ink && (
        <div className="settings-group">
          <h3 className="settings-heading display">Ink options</h3>
          <p className="settings-help">Ink is always on plain black, so your backdrop and the picture behind Home’s games wait until you’re back on another theme. Its layouts are its own too: changing them here leaves the other themes’ as they are.</p>
          <div className="setting-list" data-focus-memory="settings-theme-ink">
            <SelectRow name="Name color" detail="The game you’re on, and highlights: each system’s own color, or white for all">
              <RowSelect id="ink-color" label="Name color" value={ink.color} options={[{ id: 'system', name: 'By system' }, { id: 'white', name: 'White' }]} onPick={(color) => setInk({ ...ink, color })} />
            </SelectRow>
            <SelectRow name="Speed in lists" detail="How fast names roll by, and how soon the console and box come in">
              <RowSelect id="ink-pace" label="Speed" value={ink.pace} options={[{ id: 'quick', name: 'Quick' }, { id: 'calm', name: 'Calm' }]} onPick={(pace) => setInk({ ...ink, pace })} />
            </SelectRow>
            <ToggleRow label="Console and game box" detail={ink.scene ? 'In List, they appear beside the name' : 'In List, names only, set across the whole screen'} on={ink.scene} onToggle={() => setInk({ ...ink, scene: !ink.scene })} />
            <ToggleRow label="Capitals" detail={ink.capitals ? 'Names and titles in capitals' : 'Names and titles as written'} on={ink.capitals} onToggle={() => setInk({ ...ink, capitals: !ink.capitals })} />
            <ToggleRow label="Black and white covers" detail={ink.greyCovers ? 'In Cover grid, only the game you’re on is in color' : 'In Cover grid, every cover is in color'} on={ink.greyCovers} onToggle={() => setInk({ ...ink, greyCovers: !ink.greyCovers })} />
            <ToggleRow label="Hide the tab bar" detail={ink.hideTabs ? 'Only the tab’s name, until you go up to the bar or press L1 or R1' : 'The tabs are always along the top'} on={ink.hideTabs} onToggle={() => setInk({ ...ink, hideTabs: !ink.hideTabs })} />
          </div>
        </div>
      )}

      {ink?.signal && (
        <div className="settings-group">
          <h3 className="settings-heading display">Signal options</h3>
          <p className="settings-help">Signal has no backdrop, so yours waits until you’re back on another theme. Its layouts are its own too: changing them here leaves the other themes’ as they are.</p>
          <div className="setting-list" data-focus-memory="settings-theme-signal">
            <SelectRow name="Art color" detail="The art of the game you’re on. Everything else stays red">
              <RowSelect id="signal-art" label="Art color" value={ink.signal.art} options={[{ id: 'red', name: 'Red' }, { id: 'color', name: 'Its own colors' }]} onPick={(art) => ink.signal && setSignal({ ...ink.signal, art })} />
            </SelectRow>
            <SelectRow name="Speed in lists" detail="How fast names roll by">
              <RowSelect id="signal-pace" label="Speed" value={ink.signal.pace} options={[{ id: 'quick', name: 'Quick' }, { id: 'calm', name: 'Calm' }]} onPick={(pace) => ink.signal && setSignal({ ...ink.signal, pace })} />
            </SelectRow>
          </div>
        </div>
      )}

      {ink?.iron && (
        <div className="settings-group">
          <h3 className="settings-heading display">Iron Dude options</h3>
          <p className="settings-help">Iron Dude has no backdrop, so yours waits until you’re back on another theme. Its layouts are its own too: changing them here leaves the other themes’ as they are.</p>
          <div className="setting-list" data-focus-memory="settings-theme-iron">
            <SelectRow name="Projected picture" detail="What the console shows of the game you’re on, in List. Video has no sound">
              <RowSelect id="iron-picture" label="Picture" value={ink.iron.picture} options={[{ id: 'video', name: 'Gameplay video' }, { id: 'still', name: 'Screenshot' }]} onPick={(picture) => ink.iron && setIron({ ...ink.iron, picture })} />
            </SelectRow>
            <SelectRow name="Speed in lists" detail="How fast names and covers go by">
              <RowSelect id="iron-pace" label="Speed" value={ink.iron.pace} options={[{ id: 'quick', name: 'Quick' }, { id: 'calm', name: 'Calm' }]} onPick={(pace) => ink.iron && setIron({ ...ink.iron, pace })} />
            </SelectRow>
          </div>
        </div>
      )}

      {ink?.toy && (
        <div className="settings-group">
          <h3 className="settings-heading display">Toybox options</h3>
          <p className="settings-help">Toybox has no backdrop, so yours waits until you’re back on another theme. Its layouts are its own too: changing them here leaves the other themes’ as they are.</p>
          <div className="setting-list" data-focus-memory="settings-theme-toy">
            <SelectRow name="Page color" detail="The color behind everything: a different one for each tab, or one you choose">
              <RowSelect id="toy-color" label="Color" value={ink.toy.color} options={[{ id: 'tabs', name: 'Each tab its own' }, { id: 'teal', name: 'Teal' }, { id: 'red', name: 'Red' }, { id: 'blue', name: 'Blue' }, { id: 'plum', name: 'Plum' }]} onPick={(color) => ink.toy && setToy({ ...ink.toy, color })} />
            </SelectRow>
            <SelectRow name="Top bar" detail="The shape of its lower edge">
              <RowSelect id="toy-bar" label="Shape" value={ink.toy.bar} options={[{ id: 'awning', name: 'Awning' }, { id: 'flags', name: 'Party flags' }, { id: 'waves', name: 'Waves' }, { id: 'curved', name: 'Curved' }]} onPick={(bar) => ink.toy && setToy({ ...ink.toy, bar })} />
            </SelectRow>
            <SelectRow name="Game picture" detail="What’s shown of the game you’re on, in List. Video has no sound">
              <RowSelect id="toy-picture" label="Picture" value={ink.toy.picture} options={[{ id: 'video', name: 'Gameplay video' }, { id: 'still', name: 'Screenshot' }]} onPick={(picture) => ink.toy && setToy({ ...ink.toy, picture })} />
            </SelectRow>
            <SelectRow name="Speed in lists" detail="How fast names and covers go by">
              <RowSelect id="toy-pace" label="Speed" value={ink.toy.pace} options={[{ id: 'quick', name: 'Quick' }, { id: 'calm', name: 'Calm' }]} onPick={(pace) => ink.toy && setToy({ ...ink.toy, pace })} />
            </SelectRow>
          </div>
        </div>
      )}

      {ink?.stripes && (
        <div className="settings-group">
          <h3 className="settings-heading display">Stripes options</h3>
          <p className="settings-help">Stripes has no backdrop, so yours waits until you’re back on another theme. Its layouts are its own too: changing them here leaves the other themes’ as they are.</p>
          <div className="setting-list" data-focus-memory="settings-theme-stripes">
            <SelectRow name="Covers" detail="The ones you’re not on: each tinted one of the theme’s colors, or in their own">
              <RowSelect id="stripes-covers" label="Covers" value={ink.stripes.covers} options={[{ id: 'tinted', name: 'Tinted' }, { id: 'own', name: 'Their own colors' }]} onPick={(covers) => ink.stripes && setStripes({ ...ink.stripes, covers })} />
            </SelectRow>
            <SelectRow name="Speed in lists" detail="How fast the stripes roll by, and how soon the console and box come in">
              <RowSelect id="stripes-pace" label="Speed" value={ink.stripes.pace} options={[{ id: 'quick', name: 'Quick' }, { id: 'calm', name: 'Calm' }]} onPick={(pace) => ink.stripes && setStripes({ ...ink.stripes, pace })} />
            </SelectRow>
            <ToggleRow label="Hide the tab bar" detail={ink.stripes.hideTabs ? 'Only the tab’s name, until you go up to the bar or press L1 or R1' : 'The tabs are always along the top'} on={ink.stripes.hideTabs} onToggle={() => ink.stripes && setStripes({ ...ink.stripes, hideTabs: !ink.stripes.hideTabs })} />
          </div>
        </div>
      )}

      {theme === 'slate' && (
        <>
          <div className="settings-group">
            <h3 className="settings-heading display">Slate style</h3>
            <p className="settings-help">A ready-made look for Slate, which sets all of Slate’s options below at once. Change any of them and it’s Custom.</p>
            <div className="setting-list" data-focus-memory="settings-theme-style">
              {THEME_STYLES.map((s) => (
                <button
                  key={s}
                  className={`setting-row${style === s ? ' on' : ''}`}
                  tabIndex={-1}
                  role="radio"
                  aria-checked={style === s}
                  data-focusable=""
                  data-select-sound="move"
                  onClick={() => pickStyle(s)}
                >
                  <span className="radio" aria-hidden="true" />
                  <span className="setting-name display">{STYLE_NAMES[s].name}</span>
                  <span className="setting-detail">{STYLE_NAMES[s].detail}</span>
                </button>
              ))}
              {style === 'custom' && (
                <div className="setting-row on custom-preset" aria-current="true">
                  <span className="radio" aria-hidden="true" />
                  <span className="setting-name display">Custom</span>
                  <span className="setting-detail">Your own mix, below: pick one above to go back to it</span>
                </div>
              )}
            </div>
          </div>

          <div className="settings-group">
            <h3 className="settings-heading display">Colour</h3>
            <div className="setting-list" data-focus-memory="settings-theme-colour">
              {select('base', 'Background', 'Behind everything', BASES)}
              {select('accent', 'Accent', 'The cursor, the tab under it, and highlights', ACCENTS)}
            </div>
          </div>

          <div className="settings-group">
            <h3 className="settings-heading display">Panels and cards</h3>
            <div className="setting-list" data-focus-memory="settings-theme-surfaces">
              {select('surface', 'Material', 'Glass: see-through. Tonal: solid, tinted. Flat: solid grey', SURFACES)}
              {options.surface === 'glass' && select('blur', 'Blur', 'How much glass blurs what’s behind it', BLURS)}
              {select('corners', 'Corners', 'Of cards, tiles and panels', CORNERS)}
            </div>
          </div>

          <div className="settings-group">
            <h3 className="settings-heading display">Text</h3>
            <div className="setting-list" data-focus-memory="settings-theme-text">
              {select('font', 'Font', 'Every title, tab, label and the clock', FONTS)}
              {toggle('capitals', 'Capitals', 'Titles and tabs in capitals', 'Titles and tabs as written')}
            </div>
          </div>

          <div className="settings-group">
            <h3 className="settings-heading display">Top bar</h3>
            <div className="setting-list" data-focus-memory="settings-theme-topbar">
              {select('nav', 'Tab style', 'Curve: the bar’s curved shade. Capsule: the tabs in one frosted pill. Chips: each tab its own', NAVS)}
            </div>
          </div>

          <div className="settings-group">
            <h3 className="settings-heading display">Card size</h3>
            <div className="setting-list" data-focus-memory="settings-theme-layout">
              {select('density', 'Card size', 'Roomy: bigger cards, fewer across. Compact: smaller, more across', DENSITIES)}
            </div>
          </div>

          <div className="settings-group">
            <h3 className="settings-heading display">Selected card</h3>
            <div className="setting-list" data-focus-memory="settings-theme-selection">
              {select('focus', 'Highlight', 'Lift: the card rises, with a deep shadow. Ring: an outline round it', FOCUSES)}
              {select('grow', 'Grow', 'How much bigger the card under the cursor gets', GROWS)}
              {toggle('tilt', 'Tilt', 'The card under the cursor leans as you move', 'Cards stay flat')}
            </div>
          </div>

          <div className="settings-group">
            <h3 className="settings-heading display">Titles</h3>
            <div className="setting-list" data-focus-memory="settings-theme-titles">
              {select('titles', 'Under cards', 'A game’s or video’s name under its art', TITLES)}
              {toggle('ghostTitles', 'Faint copies', 'A big faint copy of a title behind it', 'One of each title')}
            </div>
          </div>
        </>
      )}
    </>
  )
}
