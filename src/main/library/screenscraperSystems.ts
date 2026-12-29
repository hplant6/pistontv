// ScreenScraper's number for each of pistonTV's consoles (its systemesListe, 2026-12-28). A console that isn't here
// (Flash, Symbian, the VMU, the PocketStation, the LaserActive and the TRS-80) isn't on ScreenScraper under its own
// name, so its games aren't asked for.

const SYSTEM: Record<string, number> = {
  switch2: 296, switch: 225, wiiu: 18, wii: 16, gamecube: 13, n64: 14, snes: 4, sfc: 4, nes: 3, famicom: 3, fds: 106, virtualboy: 11,
  gb: 9, gbc: 10, gba: 12, nds: 15, n3ds: 17, pokemini: 211, gameandwatch: 52,
  psx: 57, ps2: 58, ps3: 59, ps4: 60, psp: 61, psvita: 62,
  xbox: 32, xbox360: 33,
  genesis: 1, megadrive: 1, megadrivejp: 1, sega32x: 19, segacd: 20, saturn: 22, saturnjp: 22, dreamcast: 23, mastersystem: 2, gamegear: 21, 'sg-1000': 109,
  tg16: 31, pcengine: 31, tgcd: 114, pcenginecd: 114, supergrafx: 105, pcfx: 72,
  neogeocd: 70, ngp: 25, ngpc: 82, wonderswan: 45, wonderswancolor: 46,
  atari2600: 26, atari5200: 40, atari7800: 41, jaguar: 27, atarijaguarcd: 171, lynx: 28, atari800: 43, atarixe: 43, atarist: 42,
  amiga: 64, amigacd32: 130, cdtv: 129, c64: 66, vic20: 73, plus4: 99, pet: 240,
  msx: 113, msx1: 113, msx2: 116, msxturbor: 118, x68000: 79, x1: 220, fmtowns: 253, pc88: 221, pc98: 208,
  apple2: 86, apple2gs: 217, macintosh: 146, dos: 135, zxspectrum: 76, zx81: 77, amstradcpc: 65, gx4000: 87, bbcmicro: 37, atom: 36, archimedes: 84,
  oric: 131, moto: 141, dragon32: 91, ti99: 205, adam: 89,
  '3do': 29, cdimono1: 133, vectrex: 102, colecovision: 48, intellivision: 115, odyssey2: 104, channelf: 80, arcadia: 94, astrocde: 44, crvision: 241,
  vsmile: 120, pv1000: 74, scv: 67, supracan: 100, megaduck: 90, supervision: 207, gamate: 266, gmaster: 103, gamecom: 121, ngage: 30, palm: 219,
  arduboy: 263, pico8: 234, tic80: 222, wasm4: 262,
  laserdisc: 49, vpinball: 198, 'type-x': 112
}

/** Every arcade board's sets are found under MAME, whatever board they're for. */
const ARCADE = 75

export function screenScraperSystem(game: { id: string; platform: string }): number | undefined {
  return game.id.startsWith('arcade:') ? ARCADE : SYSTEM[game.platform]
}

const JAPANESE = new Set(['famicom', 'fds', 'sfc', 'megadrivejp', 'saturnjp', 'pcengine', 'pcenginecd', 'supergrafx', 'pcfx', 'x68000', 'x1', 'fmtowns', 'pc88', 'pc98', 'msxturbor', 'pv1000', 'scv', 'sg-1000', 'wonderswan', 'wonderswancolor'])
const EUROPEAN = new Set(['megadrive', 'gx4000', 'amstradcpc', 'zxspectrum', 'zx81', 'bbcmicro', 'atom', 'archimedes', 'oric', 'moto', 'dragon32', 'amigacd32'])

const TAGS: [RegExp, string][] = [
  [/\((?:[^)]*, )?USA\b/, 'us'],
  [/\((?:[^)]*, )?World\b/, 'wor'],
  [/\((?:[^)]*, )?Europe\b/, 'eu'],
  [/\((?:[^)]*, )?Japan\b/, 'jp']
]

/** ScreenScraper's regions, best first: the file's own ("(Japan)"), the matched dump's, then its console's home. */
export function regionOrder(platform: string, file: string, matched: string[] = []): string[] {
  const tagged = TAGS.find(([tag]) => tag.test(file))?.[1]
  const home = JAPANESE.has(platform) ? ['jp', 'wor', 'us', 'eu'] : EUROPEAN.has(platform) ? ['eu', 'uk', 'wor', 'us', 'ss', 'jp'] : ['us', 'wor', 'eu', 'ss', 'jp']
  return [...new Set([...(tagged ? [tagged] : []), ...matched, ...home, 'ss'])]
}
