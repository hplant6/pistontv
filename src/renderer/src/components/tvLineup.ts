// The rest of the televisions (Henry, 2026-12-28): five for each decade, one of them dealt each time a tab opens, so a
// console isn't tied to a set. All built in Blender for pistonTV (~/pistontv-models/decades and wide, SOURCES.md),
// each with its front 0.215 before its origin. The 90s are three for now: the Panasonic CT-20G13W and Pioneer Elite are to come.
import type { Spec } from './tvSet'

export type LineupTv = 'cons' | 'trin' | 'vsph' | 'cube' | 'fami' | 'prof' | 'pye' | 'emer' | 'emert' | 'mxw' | 'xbr2n' | 'aqua' | 'la60' | 'iart' | 'mdtr' | 'wega' | 'pana' | 'insig' | 'aquos' | 'xel' | 'c8000' | 'lgoled' | 'frme' | 'x900' | 'vzio' | 'lgc1' | 'lgr' | 'r95h' | 'tcl6'

const set = (id: string, width: number, height: number, [x, y, w, h, z]: number[], picture: Spec['picture'], tone = 0.55): Spec & { height: number } => ({
  url: `private/tv-${id}.vtm`,
  width,
  height,
  bottom: 0,
  screen: { x, y, w, h, z },
  picture,
  tone
})

/** The silver and white ones, a little brighter than the dark. */
const PALE = 0.75
/** A smoked pane over the tube: half as dark as the real one, so the game stays clear, and without the room's glare. */
const smoked = (pane: string): Pick<Spec, 'fix' | 'reflect'> => ({
  fix: (material) => {
    if (material.name === pane) material.opacity *= 0.5
  },
  reflect: { [pane]: 0.1 }
})

export const LINEUP_SPECS: Record<LineupTv, Spec & { height: number }> = {
  // The 70s.
  // Magnavox's 4656, a 25-inch console of 1975.
  cons: set('cons', 1.0414, 0.7493, [-0.1022, 0.4565, 0.524, 0.394, 0.16], 'surface'),
  // Sony's Trinitron KV-1201 (1972).
  trin: set('trin', 0.44, 0.307, [-0.049, 0.1475, 0.248, 0.186, 0.202], 'surface'),
  // JVC's Videosphere.
  vsph: { ...set('vsph', 0.2539, 0.3091, [0, 0.172, 0.18, 0.135, 0.141], 'surface'), ...smoked('Smoked visor') },
  // Sharp's cube, the 5P-12G, in white.
  // Its tube leans back, straight at the lights: less glare.
  cube: { ...set('cube', 0.2425, 0.26, [-0.02, 0.196, 0.114, 0.0855, 0.1812], 'surface', PALE), ...smoked('Sharp smoked glass'), gloss: 0.5, shine: 0.1 },
  // The 80s.
  // Sharp's C1, the Famicom TV.
  fami: { ...set('fami', 0.3832, 0.377, [0, 0.2335, 0.281, 0.211, 0.161], 'surface'), ...smoked('C1 door glass') },
  // Sony's Profeel KX-1901.
  prof: { ...set('prof', 0.5043, 0.4521, [0, 0.256, 0.39, 0.292, 0.167], 'surface'), ...smoked('Profeel smoked glass') },
  // Pye's Tube Cube, in white.
  pye: { ...set('pye', 0.2498, 0.3065, [0, 0.1365, 0.184, 0.138, 0.178], 'surface', PALE), ...smoked('Pye smoked glass') },
  // Emerson's VCT120, its tape door shut.
  emer: set('emer', 0.282, 0.351, [0, 0.236, 0.203, 0.154, 0.164], 'surface'),
  // The same with a tape in, now and then.
  emert: set('emert', 0.282, 0.351, [0, 0.236, 0.203, 0.154, 0.164], 'surface'),
  // The 90s.
  // Bang & Olufsen's BeoVision MX 7000, in white.
  mxw: { ...set('mxw', 0.65, 0.675, [0, 0.392, 0.528, 0.396, 0.169], 'surface', PALE), ...smoked('MX contrast screen') },
  // Sony's Trinitron XBR2, KV-32XBR100.
  xbr2n: set('xbr2n', 0.828, 0.6326, [0, 0.327, 0.65, 0.488, 0.177], 'surface'),
  // The early 2000s.
  // Sharp's round Aquos, LC-20C1.
  aqua: set('aqua', 0.4766, 0.5574, [0, 0.3666, 0.4013, 0.2988, 0.211], 'fitted', PALE),
  // Panasonic's TX-20LA60P.
  la60: set('la60', 0.498, 0.493, [0, 0.295, 0.408, 0.306, 0.207], 'fitted'),
  // JVC's I'Art, AV-27F803.
  iart: set('iart', 0.7581, 0.5931, [0, 0.3269, 0.547, 0.414, 0.197], 'fitted', PALE),
  // Magnavox's 27MDTR20, its DVD player and VCR built in.
  mdtr: set('mdtr', 0.6754, 0.648, [0, 0.38, 0.548, 0.413, 0.191], 'fitted', PALE),
  // The later 2000s, widescreen.
  // Sony's WEGA KD-34XBR960 (2004).
  wega: set('wega', 0.994, 0.654, [0, 0.344, 0.772, 0.442, 0.193], 'fitted'),
  // Panasonic's TX-76DT30A.
  pana: set('pana', 0.849, 0.558, [0, 0.302, 0.664, 0.376, 0.193], 'fitted', PALE),
  // Insignia's NS-30HTV (2006).
  insig: set('insig', 0.796, 0.5492, [0, 0.2995, 0.666, 0.375, 0.195], 'fitted', PALE),
  // Sharp's Aquos LC-30HV2 (2002).
  aquos: set('aquos', 1.0016, 0.598, [0, 0.3523, 0.6434, 0.362, 0.201], 'fitted', PALE),
  // Sony's XEL-1, the first OLED TV (2007).
  xel: set('xel', 0.287, 0.253, [0, 0.1697, 0.254, 0.1429, 0.2039], 'fitted'),
  // The 2010s.
  // Samsung's UN46C8000 (2010).
  c8000: set('c8000', 1.0908, 0.7238, [0, 0.4, 1.0184, 0.5731, 0.2104], 'fitted', PALE),
  // LG's curved OLED, 55EA980V (2013).
  lgoled: set('lgoled', 1.227, 0.7985, [0, 0.4504, 1.209, 0.68, 0.188], 'fitted'),
  // Samsung's The Frame, in walnut.
  frme: set('frme', 1.2353, 0.7502, [0, 0.3968, 1.2092, 0.6802, 0.2096], 'fitted'),
  // Sony's XBR-65X900A (2013), its speakers at the sides.
  x900: set('x900', 1.6832, 0.9036, [0, 0.478, 1.428, 0.8034, 0.2141], 'fitted'),
  // Vizio's M551d-A2 (2013).
  vzio: set('vzio', 1.2346, 0.7762, [0, 0.4236, 1.2088, 0.68, 0.2132], 'fitted'),
  // The 2020s.
  // LG's C1 OLED (2021).
  lgc1: set('lgc1', 1.449, 0.862, [0, 0.4503, 1.428, 0.8034, 0.2151], 'fitted'),
  // LG's Rollable, the Signature OLED R (2020).
  lgr: set('lgr', 1.592, 1.2763, [0, 0.8606, 1.428, 0.8034, 0.0893], 'fitted'),
  // Samsung's Micro RGB R95H, 75-inch (2026).
  r95h: set('r95h', 1.6588, 1.0192, [0, 0.5503, 1.6492, 0.9278, 0.2142], 'fitted'),
  // TCL's 6-Series 65R635 (2020).
  tcl6: set('tcl6', 1.4452, 0.9068, [0, 0.4999, 1.428, 0.8034, 0.2141], 'fitted')
}

/** Each era's sets, by the one that stands for it in tvFor (and whose place on the stage they share). */
export const LINEUPS = {
  // The 70s.
  crt70: ['crt70', 'cons', 'trin', 'vsph', 'cube'],
  // The 80s.
  crt80: ['crt80', 'fami', 'prof', 'pye', 'emer'],
  // The 90s.
  crt90: ['crt90', 'mxw', 'xbr2n'],
  // The early 2000s.
  crt00: ['crt00', 'aqua', 'la60', 'iart', 'mdtr'],
  // The later 2000s, widescreen.
  wega: ['wega', 'pana', 'insig', 'aquos', 'xel'],
  // The 2010s.
  c8000: ['c8000', 'lgoled', 'frme', 'x900', 'vzio'],
  // The 2020s.
  flat: ['flat', 'lgc1', 'lgr', 'r95h', 'tcl6']
} as const

type Era = keyof typeof LINEUPS
export const isEra = (kind: string): kind is Era => kind in LINEUPS

const ERA_OF = new Map<string, Era>([['emert', 'crt80'], ...Object.entries(LINEUPS).flatMap(([era, sets]) => sets.map((s): [string, Era] => [s, era as Era]))])
/** The kind whose place on the stage a set takes: its era's, or its own. */
export const eraOf = <K extends string>(kind: K): Exclude<K, LineupTv> | Era => (ERA_OF.get(kind) ?? kind) as Exclude<K, LineupTv> | Era

const decks = new Map<Era, string[]>()
const last = new Map<Era, string>()
/** The next of an era's sets: all of them once, shuffled, before any comes again, and never one twice running. */
export function dealTv(era: Era, random: () => number = Math.random): (typeof LINEUPS)[Era][number] | 'emert' {
  let deck = decks.get(era)
  if (!deck?.length) {
    deck = [...LINEUPS[era]]
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    // Dealt from the end.
    if (deck[deck.length - 1] === last.get(era)) deck.unshift(deck.pop()!)
    decks.set(era, deck)
  }
  const dealt = deck.pop() as (typeof LINEUPS)[Era][number]
  last.set(era, dealt)
  // The Emerson has a tape sticking out half the time (Henry).
  return dealt === 'emer' && random() < 0.5 ? 'emert' : dealt
}
