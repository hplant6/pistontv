import { useState } from 'react'
import { NavBar, type Screen } from '../components/NavBar'
import { isClamshell, keepCaseFor } from '../components/keepCase'
import { isCardboard } from '../components/cardboardBox'
import { ListView, type FilterList, type ListSelected } from './ListView'

// Dev only (Henry 2026-12-13): every blank case at once, as the list view shows a game, film or album with no cover,
// each in its system's scene. Open it with the steamtv:open-screen event, detail 'blanks'.

interface Blank {
  id: string
  title: string
  /** The list view's case kind: a system's id, 'media' (a tape) or 'music' (a record). */
  kind: string
  /** Which look it shows. */
  look: string
  /** A tape's sleeve. */
  sleeve?: string
}

const SYSTEMS: [string, string][] = [
  ['ps2', 'PlayStation 2'], ['ps3', 'PlayStation 3'], ['ps4', 'PlayStation 4'], ['psp', 'PSP'], ['psvita', 'PS Vita'],
  ['xbox', 'Xbox'], ['xbox360', 'Xbox 360'], ['gamecube', 'GameCube'], ['wii', 'Wii'], ['wiiu', 'Wii U'],
  ['switch', 'Switch'], ['switch2', 'Switch 2'], ['nds', 'Nintendo DS'], ['n3ds', 'Nintendo 3DS'], ['steam', 'Steam'],
  ['psx', 'PlayStation'], ['saturn', 'Saturn'], ['saturnjp', 'Saturn (Japan)'], ['segacd', 'Sega CD'], ['dreamcast', 'Dreamcast'], ['neogeocd', 'Neo Geo CD'], ['pcfx', 'PC-FX'], ['3do', '3DO'], ['amigacd32', 'Amiga CD32'],
  ['nes', 'NES'], ['famicom', 'Famicom'], ['fds', 'Famicom Disk System'], ['snes', 'Super NES'], ['sfc', 'Super Famicom'], ['sg-1000', 'SG-1000'], ['msx1', 'MSX'], ['msx2', 'MSX2'], ['msxturbor', 'MSX turbo R'], ['x68000', 'X68000'], ['fmtowns', 'FM Towns'], ['pc88', 'PC-88'], ['pc98', 'PC-98'], ['apple2', 'Apple II'], ['zxspectrum', 'ZX Spectrum'], ['apple2gs', 'Apple IIGS'], ['macintosh', 'Macintosh'], ['atarist', 'Atari ST'], ['arduboy', 'Arduboy'], ['gamecom', 'Game.com'], ['vic20', 'VIC-20'], ['atari5200', 'Atari 5200'], ['pv1000', 'PV-1000'], ['supracan', "Super A'Can"], ['cdtv', 'Commodore CDTV'], ['archimedes', 'Acorn Archimedes'], ['pet', 'Commodore PET'], ['trs-80', 'TRS-80'], ['bbcmicro', 'BBC Micro'], ['astrocde', 'Bally Astrocade'], ['atom', 'Acorn Atom'], ['palm', 'Palm'], ['amstradcpc', 'Amstrad CPC'], ['flash', 'Flash'], ['symbian', 'Symbian'], ['crvision', 'CreatiVision'], ['vsmile', 'V.Smile'], ['ti99', 'TI-99/4A'], ['vmu', 'Dreamcast VMU'], ['atarixe', 'Atari XEGS'], ['zx81', 'ZX81'], ['moto', 'Thomson MO5'], ['dragon32', 'Dragon 32'], ['pocketstation', 'PocketStation'], ['adam', 'Coleco Adam'], ['plus4', 'Commodore Plus/4'], ['oric', 'Oric'], ['atarijaguarcd', 'Jaguar CD'], ['channelf', 'Channel F'], ['arcadia', 'Arcadia 2001'], ['laseractive', 'LaserActive'], ['scv', 'Super Cassette Vision'], ['x1', 'Sharp X1'], ['atari800', 'Atari 800'], ['n64', 'Nintendo 64'], ['gb', 'Game Boy'], ['gbc', 'Game Boy Color'],
  ['gba', 'Game Boy Advance'], ['lynx', 'Atari Lynx'], ['atari7800', 'Atari 7800'], ['ngage', 'N-Gage'], ['pico8', 'PICO-8'], ['wasm4', 'WASM-4'], ['tic80', 'TIC-80'], ['gamate', 'Gamate'], ['gmaster', 'Game Master'], ['cdimono1', 'CD-i'], ['colecovision', 'ColecoVision'], ['intellivision', 'Intellivision'], ['odyssey2', 'Odyssey 2'], ['gameandwatch', 'Game & Watch'], ['pokemini', 'Pokémon Mini'], ['megaduck', 'Mega Duck'], ['supervision', 'Watara Supervision'], ['atari2600', 'Atari 2600'], ['virtualboy', 'Virtual Boy'], ['ngpc', 'Neo Geo Pocket Color'], ['ngp', 'Neo Geo Pocket'], ['wonderswancolor', 'WonderSwan Color'], ['gx4000', 'GX4000'], ['vectrex', 'Vectrex'], ['amiga', 'Amiga'], ['c64', 'Commodore 64'], ['dos', 'DOS'], ['jaguar', 'Atari Jaguar'],
  ['tg16', 'TurboGrafx-16'], ['pcengine', 'PC Engine'], ['supergrafx', 'SuperGrafx'], ['gamegear', 'Game Gear'],
  ['genesis', 'Genesis'], ['megadrive', 'Mega Drive'], ['sega32x', '32X'], ['mastersystem', 'Master System'], ['neogeo', 'Neo Geo']
]

function lookOf(kind: string): string {
  if (isClamshell(kind)) return 'Clamshells'
  if (isCardboard(kind)) return 'Cardboard boxes'
  const model = keepCaseFor(kind)?.model
  return model === 'jewel' ? 'Jewel cases' : model === 'vhs' ? 'VHS sleeves' : model === 'disk' ? 'Disk cases' : 'DVD cases'
}

// The tapes' titles pick their sleeve (by a hash of the title): these four land on each of the four.
const TAPES: [string, string][] = [
  ['Home Movies', 'Polaroid'],
  ['Saturday Morning', 'Rainbow'],
  ['Mixtape', 'Sony'],
  ['Recorded Off TV', 'T-120']
]

const BLANKS: Blank[] = [
  ...SYSTEMS.map(([kind, name]) => ({ id: kind, title: name, kind, look: lookOf(kind) })),
  ...TAPES.map(([title, sleeve]) => ({ id: `tape:${title}`, title, kind: 'media', look: 'VHS sleeves', sleeve })),
  { id: 'record', title: 'An album', kind: 'music', look: 'Records' }
]

const LOOKS = ['DVD cases', 'Jewel cases', 'Cardboard boxes', 'Clamshells', 'Disk cases', 'VHS sleeves', 'Records']

function useBlankSelected(item: Blank | null): ListSelected {
  return {
    facts: item ? [item.look, item.sleeve ?? item.kind] : [],
    blankCase: true,
    caseKind: item?.kind ?? '',
    media: null,
    soloBoard: false,
    attrs: {},
    open: () => undefined
  }
}

export function BlankMedia({ onNavigate }: { onNavigate: (screen: Screen) => void }) {
  const [list, setList] = useState('all')
  const lists: FilterList[] = [
    { id: 'all', name: 'All', count: BLANKS.length },
    ...LOOKS.map((look) => ({ id: look, name: look, count: BLANKS.filter((b) => b.look === look).length, section: look === 'DVD cases' ? 'Case' : undefined }))
  ]
  const items = list === 'all' ? [...BLANKS].sort((a, b) => LOOKS.indexOf(a.look) - LOOKS.indexOf(b.look)) : BLANKS.filter((b) => b.look === list)
  return (
    <div className="page list-layout">
      <NavBar active="blanks" onNavigate={onNavigate} />
      <ListView
        placeKey={`blanks:${list}`}
        tab="blanks"
        items={items}
        useSelected={useBlankSelected}
        consoleName="Blank media"
        empty="Nothing here."
        lists={lists}
        list={list}
        onList={setList}
        menus={[]}
        noFavorites
      />
    </div>
  )
}
