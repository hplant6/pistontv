// One color for each system (the Ink theme: the selected game's name, and the highlights around it). Taken from the
// machine itself where it has one: the SNES's lavender switches, the Genesis's gold "16-BIT", the Dreamcast's swirl.
// All bright enough to read on black (systemColors.test.ts). Families stay near each other; a few share one.

const NES = '#ff4b42'
const SNES = '#b69cff'
const GENESIS = '#f3c04b'
const SATURN = '#56c9ee'
const DREAMCAST = '#ff8a2b'
const ARCADE = '#ff5fa2'
const COMMODORE = '#8f9bff'
const ATARI = '#ff7347'
const SPECTRUM = '#ff5a5a'

export const SYSTEM_COLORS: Record<string, string> = {
  // Nintendo
  nes: NES,
  famicom: '#f2645f',
  fds: '#ffd83d',
  snes: SNES,
  sfc: '#5fd0a0',
  n64: '#35d268',
  gamecube: '#7d86ff',
  wii: '#4cc8f0',
  wiiu: '#2fb8e6',
  switch: '#ff4f5e',
  switch2: '#ff6a4d',
  virtualboy: '#ff3b3b',
  gb: '#f0559b',
  gbc: '#c6e03a',
  gba: '#9a86ff',
  nds: '#8fc4e8',
  n3ds: '#46d3d9',
  gameandwatch: '#d9b46a',
  pokemini: '#ffd23f',
  // Sega
  'sg-1000': '#6aa8ff',
  mastersystem: '#ff5148',
  genesis: GENESIS,
  megadrive: GENESIS,
  megadrivejp: GENESIS,
  sega32x: '#ffa93b',
  segacd: '#62b5ff',
  saturn: SATURN,
  saturnjp: SATURN,
  dreamcast: DREAMCAST,
  vmu: DREAMCAST,
  gamegear: '#4fd1e8',
  // Sony
  psx: '#2fd3b0',
  ps2: '#4b9bff',
  ps3: '#f0555b',
  ps4: '#3f8dff',
  psp: '#9fb8d9',
  psvita: '#5a9dff',
  pocketstation: '#dfe3e8',
  // Microsoft
  xbox: '#a4e02c',
  xbox360: '#8fd43a',
  // NEC, SNK, Bandai
  tg16: '#ff9d2e',
  pcengine: '#ff6b57',
  supergrafx: '#e8a13a',
  pcfx: '#c9a0ff',
  neogeo: '#ffe03d',
  neogeocd: '#ffd24a',
  ngp: '#c5d0dc',
  ngpc: '#4bc4ff',
  wonderswancolor: '#5fdcc3',
  // Atari
  atari2600: '#e89a4f',
  atari5200: '#6fa8ff',
  atari7800: '#ff8f6b',
  jaguar: '#ff4c3d',
  atarijaguarcd: '#ff4c3d',
  lynx: '#ffb03b',
  atarist: '#7fd77f',
  atari800: ATARI,
  atarixe: '#9fd3c7',
  // Commodore
  c64: COMMODORE,
  vic20: '#ffcf6b',
  pet: '#5fe08a',
  plus4: '#7fc7ff',
  amiga: '#ff6d5a',
  amigacd32: '#ff8a70',
  cdtv: '#b0bccb',
  // Other consoles
  '3do': '#ffc247',
  cdimono1: '#5fb4ff',
  vectrex: '#7fe3ff',
  colecovision: '#ff7a59',
  adam: '#ffb48a',
  intellivision: '#d9a55b',
  odyssey2: '#ffd84f',
  channelf: '#ffb45a',
  arcadia: '#ff9c7a',
  astrocde: '#ffa24d',
  crvision: '#c8a7ff',
  scv: '#ffdf6b',
  pv1000: '#8be0c0',
  laseractive: '#ffcf4d',
  laserdisc: '#e3c0ff',
  gx4000: '#ff6a8a',
  vsmile: '#b98cff',
  gamecom: '#a9c4d6',
  megaduck: '#ffd65a',
  supracan: '#d59cff',
  supervision: '#a8d08d',
  gamate: '#c7d3a1',
  gmaster: '#9dd0b8',
  arduboy: '#e6e9ee',
  // Home computers
  apple2: '#7ddc6b',
  apple2gs: '#c58bff',
  macintosh: '#e9dfc8',
  zxspectrum: SPECTRUM,
  zx81: '#ff8080',
  amstradcpc: '#6fe07a',
  bbcmicro: '#ff7a5c',
  archimedes: '#5fd08b',
  atom: '#ffb27a',
  dragon32: '#ff6f61',
  oric: '#ff8b5e',
  moto: '#6fb7ff',
  msx1: '#5f9dff',
  msx2: '#7ab0ff',
  msxturbor: '#ff7d92',
  x1: '#ff5f6d',
  x68000: '#ff9aa8',
  fmtowns: '#b3a5ff',
  pc88: '#7fd4c1',
  pc98: '#ffc86b',
  ti99: '#cfd6de',
  'trs-80': '#b9c4d0',
  dos: '#59d6d6',
  // Pocket computers and phones
  palm: '#8bd48b',
  symbian: '#6fc3ff',
  ngage: '#7fd1ff',
  // Fantasy consoles and the web
  pico8: '#ff77a8',
  tic80: '#73eff7',
  wasm4: '#86c06c',
  flash: '#ff5a4a',
  // The arcade, and its boards
  arcade: ARCADE,
  mame: ARCADE,
  cps1: '#ffcc33',
  cps2: '#4f9dff',
  cps3: '#ff6550',
  stv: '#6fc8ff',
  model2: '#5ec1ff',
  model3: '#ff7b54',
  naomi: '#ffa23a',
  naomi2: '#ffbd5a',
  atomiswave: '#c493ff',
  'type-x': '#59dcc0',
  vpinball: '#ffd447'
}

/** A system's color; undefined for what isn't one (Steam, films, music, apps), which stays white. */
export const systemColor = (id: string | undefined): string | undefined => (id && Object.hasOwn(SYSTEM_COLORS, id) ? SYSTEM_COLORS[id] : undefined)

/** "#b69cff" as "182 156 255", for the CSS's rgb(… / alpha). */
export const channels = (hex: string): string => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ')
