import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { loadModel } from '../background/product/scene'
import { studioLit } from './studioRoom'
import { LINEUP_SPECS, type LineupTv } from './tvLineup'

// The television a game's clip plays on (Henry 2026-12-12): with Game art showing the clip, the stage pulls back
// to a TV with the case stood in front of it; poster only, the big case alone as before. One set per era (Henry):
// the 70s' systems on a Zenith portable, the 80s' on a Hitachi CRT, the 90s' on a Sony PVM monitor, the early 2000s' on a Sony WEGA (Henry
// 2026-12-23), the HD ones on a flat screen. Private models,
// each exported with its screen mapped edge to edge. Since 2026-12-28 each era has several, dealt by turns (tvLineup.ts).

export type TvKind = LineupTv | 'flat' | 'crt70' | 'crt80' | 'crt90' | 'crt00' | 'cabinet' | 'astrocity' | 'naomicab' | 'atomiscab' | 'upright' | 'laserdisccab' | 'vewlix' | 'racecab' | 'guncab' | 'bikecab' | 'fourcab' | 'cocktail' | 'pinball' | 'mvs' | 'gameboy' | 'gameboycolor' | 'gba' | 'nds' | 'n3ds' | 'gamegear' | 'lynx' | 'ngpc' | 'rgrotate' | 'pocketmicro' | 'pokemini' | 'megaduck' | 'supervision' | 'arduboy' | 'gamecom' | 'gamate' | 'gmaster' | 'ngp' | 'wonderswan' | 'wonderswanmono' | 'palm' | 'nokia3650' | 'vmu' | 'pocketstation' | 'macbook' | 'ngage' | 'psp' | 'psvita' | 'switch' | 'switch2' | 'steamdeck' | 'vectrex' | 'amiga' | 'dos' | 'x68000' | 'fmtowns' | 'pc88' | 'pc98' | 'apple2' | 'apple2gs' | 'macintosh' | 'pet' | 'trs80' | 'atarist' | 'x1'

export interface Spec {
  url: string
  /** The model's width, and its feet's height (the floor), in its own units (glTF: y up, the screen facing +z). */
  width: number
  bottom: number
  /** The screen's middle, size and front. */
  screen: { x: number; y: number; w: number; h: number; z: number }
  /** 'plane': the picture on a flat plane over the screen, letterboxed (a flat panel). 'surface': on the screen's
   *  own (curved) glass, filling it (a CRT, 4:3 as its games are). 'quad': inside the screen's own (tilted) four
   *  corners, at the picture's proportions (a wide screen showing a 4:3 or upright game). 'fitted': the same on a
   *  curved glass, following it (its UVs 0..1 across). */
  picture: 'plane' | 'surface' | 'quad' | 'fitted'
  /** The screen's own picture stays lit until there's a clip (a pinball machine's backglass); 'quad' only. */
  idle?: boolean
  /** Its body's brightness under the stage's light (1: as modelled). */
  tone?: number
  /** The screen's material, where it isn't 'Screen' or 'CRT Screen'. */
  screenMaterial?: string
  /** Materials left out (a glass pane over the screen: ours is drawn instead). */
  hide?: string[]
  /** Meshes left out, by name (a pane sharing its material with what's kept). */
  hideMeshes?: string[]
  /** The room's reflection on particular materials (by name), in place of the usual: a glossy black seen at a low
   *  angle mirrors the bright room and reads grey. */
  reflect?: Record<string, number>
  /** Where its middle stands, in its own units, when that isn't the origin: [x, z], moved there. */
  origin?: [number, number]
  /** A model lying on its back (a handheld): stood up by this turn about x; then its width, feet and middle are
   *  measured (width and bottom above are ignored). */
  standUp?: number
  /** The glass's reflection of the room, added over the picture (3 if not said). */
  gloss?: number
  /** How sharply the glass mirrors the lights (1 if not said): less for a satin tube. */
  shine?: number
  /** A sheet of glass over the front, by its material: what it mirrors, this strongly; `dome`: a round visor. */
  sheet?: { material: string; power: number; dome?: boolean }
  /** Two screens (a DS): every screenMaterial mesh shows the clip, their UVs (one atlas tile, the top screen
   *  over the bottom) splitting it: a tall clip top and bottom, a wide one left and right, a one-screen clip on
   *  the top screen alone. */
  dual?: boolean
  /** The other screens' still image, by mesh (the backdrop's own, laid as it lays it: across the mesh's two
   *  longest sides, cropped to the screen's shape; background/product/scene.ts showScreen). */
  stills?: Record<string, { image: string; swapAxes?: boolean; flipX?: boolean; flipY?: boolean }>
  /** Mends a material (its clone) the export got wrong, as the backdrops' own fix for the same model. */
  fix?: (material: THREE.MeshStandardMaterial) => void
  /** Materials' colours (by name), in place of the model's: a shell modelled pure white that should be beige. */
  tint?: Record<string, number>
  /**
   * An arcade cabinet's marquee (Henry 2026-12-13): the lit sign over its screen, where the game's own goes, laid
   * just in front of the model's panel (its middle, size, lean back about x, and how far its ends curve back). With
   * `material`, drawn on the model's own panel instead (the mesh of that material, its UVs 0..1 across), whatever its
   * shape; w and h then only give its proportions. With `own`, the model's own sign stays for a game with no logo.
   */
  marquee?: { x: number; y: number; z: number; w: number; h: number; tilt: number; bow?: number; material?: string; own?: boolean }
}

const SPECS: Record<TvKind, Spec> = {
  ...LINEUP_SPECS,
  flat: {
    // Sony's BRAVIA XR A80L, 55-inch, built in Blender from measurements of photos and Sony's sizes (2026-12-23).
    url: 'private/tv-flat.vtm',
    width: 1.227,
    bottom: 0,
    screen: { x: 0, y: 0.3891, w: 1.2096, h: 0.6804, z: 0.0247 },
    picture: 'plane',
    // As the CRTs: toned down to sit in the stage's light (Henry).
    tone: 0.5
  },
  crt70: {
    // Zenith's 12-inch AC/DC portable of 1977 in bright orange (Henry), built in Blender from measurements of a photo (2026-12-24).
    url: 'private/tv-crt70.vtm',
    width: 0.468,
    bottom: 0,
    screen: { x: -0.079, y: 0.19, w: 0.2436, h: 0.186, z: 0.12 },
    picture: 'surface',
    // Toned down to sit in the stage's light, as the others.
    tone: 0.6
  },
  crt80: {
    // Hitachi's CT1937, a 19-inch set of 1983 in a walnut cabinet, built in Blender from measurements of photos (2026-12-23).
    url: 'private/tv-crt80.vtm',
    width: 0.63,
    bottom: 0,
    screen: { x: -0.063, y: 0.2591, w: 0.4117, h: 0.3034, z: 0.204 },
    picture: 'surface',
    // Toned down to sit in the stage's light, as the others.
    tone: 0.5
  },
  crt00: {
    // Sony's KV-27FV310, a 27-inch FD Trinitron WEGA of 2003, built in Blender from measurements of photos and its
    // published size (2026-12-23).
    url: 'private/tv-crt00.vtm',
    width: 0.784,
    bottom: 0,
    screen: { x: 0, y: 0.331, w: 0.553, h: 0.416, z: 0.195 },
    // Its flat glass: a widescreen clip (some of the Xbox's) letterboxed, as the real set shows it.
    picture: 'quad',
    // Its silver toned down to sit in the stage's light, as the others.
    tone: 0.6
  },
  crt90: {
    // Sony's PVM-1354Q, built in Blender from measurements of photos and Sony's instructions (2026-12-23).
    url: 'private/tv-crt90.vtm',
    width: 0.346,
    bottom: 0,
    screen: { x: 0, y: 0.1985, w: 0.271, h: 0.199, z: 0.207 },
    picture: 'surface',
    // As the Hitachi: too bright under the stage's key light (Henry).
    tone: 0.5
  },
  cabinet: {
    // The Taito Egret 29, built in Blender from reference pictures (2026-12-23): the arcade games from 1990 on, and the
    // Arcade tab's own model (background/products.ts). The game's logo is on the card in the sign holder on its header.
    url: 'private/egret29.vtm',
    width: 0.748,
    bottom: 0,
    screen: { x: 0, y: 0.937, w: 0.518, h: 0.388, z: 0.02 },
    picture: 'surface',
    screenMaterial: 'Egret Screen',
    // No white glare off its panels from the stage's key light.
    shine: 0.02,
    tone: 0.8,
    marquee: { x: 0, y: 1.766, z: 0.084, w: 0.454, h: 0.266, tilt: 0, material: 'EG marquee' }
  },
  astrocity: {
    // The Sega New Astro City, built in Blender from reference photos (2026-12-23): the Sega and Capcom boards' games.
    url: 'private/astrocity.vtm',
    width: 0.7495,
    bottom: 0,
    screen: { x: 0, y: 0.992, w: 0.562, h: 0.424, z: 0.004 },
    picture: 'surface',
    screenMaterial: 'Astro Screen',
    // Its glossy black surround: black, not a grey mirror of the room.
    reflect: { 'AC bezel': 0.12 },
    // White plastic, bright under the stage's key light.
    tone: 0.8,
    // The lit card between its speakers, leaning back.
    marquee: { x: 0, y: 1.3332, z: -0.2248, w: 0.27, h: 0.102, tilt: -0.759 }
  },
  naomicab: {
    // Sega's Naomi Universal Cabinet, built in Blender from reference photos (2026-12-23): the NAOMI boards' games.
    url: 'private/naomicab.vtm',
    width: 0.746,
    bottom: 0,
    screen: { x: 0, y: 1.336, w: 0.546, h: 0.41, z: 0.035 },
    picture: 'surface',
    screenMaterial: 'Naomi Screen',
    reflect: { 'NM bezel': 0.12 },
    // As the Astro City.
    tone: 0.8,
    // The lit sign on top, wider at its foot: the model's own panel.
    marquee: { x: 0, y: 1.892, z: 0, w: 0.56, h: 0.226, tilt: 0, material: 'NM marquee' }
  },
  atomiscab: {
    // Sammy's Atomiswave upright, built in Blender from reference photos (2026-12-23): the Atomiswave board's games.
    url: 'private/atomiscab.vtm',
    width: 0.762,
    bottom: 0,
    screen: { x: 0, y: 1.337, w: 0.512, h: 0.394, z: 0.06 },
    picture: 'surface',
    screenMaterial: 'Atomiswave Screen',
    reflect: { 'AW bezel': 0.12, 'AW panel': 0.1 },
    // The lit sign on top, its lower corners cut away: the model's own panel.
    marquee: { x: 0, y: 1.836, z: 0, w: 0.714, h: 0.174, tilt: 0, material: 'AW marquee' }
  },
  mvs: {
    // SNK's Neo Geo MVS four-slot, built in Blender from reference photos (2026-12-23): the Neo Geo games in the arcade folders. The game's
    // logo is on the card under the NEO·GEO on its lit sign.
    url: 'private/neogeomvs.vtm',
    width: 0.661,
    bottom: 0,
    screen: { x: 0, y: 1.19, w: 0.5, h: 0.375, z: 0.02 },
    picture: 'surface',
    screenMaterial: 'MVS Screen',
    shine: 0.02,
    tone: 0.8,
    marquee: { x: 0, y: 1.66, z: 0.241, w: 0.546, h: 0.149, tilt: 0, material: 'NG marquee' }
  },
  upright: {
    // MAME's older games (before 1990) on a classic wood-sided upright (Henry): our own design, built in Blender (2026-12-23).
    url: 'private/uprightcab.vtm',
    width: 0.681,
    bottom: 0,
    screen: { x: 0, y: 1.153, w: 0.508, h: 0.386, z: 0.02 },
    picture: 'surface',
    screenMaterial: 'Upright Screen',
    // Its glass leans just so that the key light glares straight off it.
    shine: 0.02,
    // The control panel and the card round the tube: shiny black, not a grey mirror of the room.
    reflect: { 'UP panel': 0.12, 'UP bezel': 0.12, 'UP bezel wall': 0.12 },
    tone: 0.9,
    // The lit sign, on the model's own panel.
    marquee: { x: 0, y: 1.624, z: 0, w: 0.628, h: 0.196, tilt: 0, material: 'UP marquee' }
  },
  vewlix: {
    // Taito's Vewlix L of 2008, built in Blender from measurements of a photo (2026-12-25): the Type X's games.
    url: 'private/vewlix.vtm',
    width: 0.7995,
    bottom: 0,
    screen: { x: 0, y: 1.0058, w: 0.698, h: 0.393, z: -0.206 },
    // A flat wide panel: a 4:3 or upright game at its own shape.
    picture: 'quad',
    screenMaterial: 'Vewlix Screen',
    // As the Astro City.
    tone: 0.8,
    reflect: { 'VW panel': 0.12, 'VW satin': 0.12, 'VW bezel': 0.12, 'VW black': 0.2 },
    // The lit card over the screen: the model's own panel.
    marquee: { x: 0, y: 1.3018, z: 0, w: 0.703, h: 0.1418, tilt: 0, material: 'VW marquee', own: true }
  },
  laserdisccab: {
    // The arcade's LaserDisc games: the upright again, LASERDISC on its own sign (Henry, 2026-12-25).
    url: 'private/laserdisccab.vtm',
    width: 0.681,
    bottom: 0,
    screen: { x: 0, y: 1.153, w: 0.508, h: 0.386, z: 0.02 },
    picture: 'surface',
    screenMaterial: 'Upright Screen',
    // Its glass leans just so that the key light glares straight off it.
    shine: 0.02,
    // The control panel and the card round the tube: shiny black, not a grey mirror of the room.
    reflect: { 'UP panel': 0.12, 'UP bezel': 0.12, 'UP bezel wall': 0.12 },
    tone: 0.9,
    // The lit sign, on the model's own panel.
    marquee: { x: 0, y: 1.624, z: 0, w: 0.628, h: 0.196, tilt: 0, material: 'UP marquee' }
  },
  racecab: {
    // The arcade's driving games on a sit-down racer: one seat of Sega's 1994 Daytona USA twin, traced from the side
    // view and sizes in Sega's manuals and from photos, its name and artwork our own (Henry 2026-12-26). The coin tower
    // on its left puts the screen right of its middle.
    url: 'private/racecab.vtm',
    width: 0.936,
    bottom: 0,
    screen: { x: 0.038, y: 1.256, w: 0.552, h: 0.414, z: -0.303 },
    picture: 'surface',
    screenMaterial: 'RC Screen',
    // As the upright's.
    shine: 0.02,
    reflect: { 'RC bezel': 0.12, 'RC bezel wall': 0.12 },
    tone: 0.9,
    marquee: { x: 0.038, y: 1.727, z: 0, w: 0.842, h: 0.258, tilt: 0, material: 'RC marquee' }
  },
  guncab: {
    // The arcade's light gun games on a twin with a screen, a gun and a pedal each: the shape and sizes of Namco's 1997
    // Time Crisis II, from its manual's drawings and photos, its name and artwork our own (Henry 2026-12-26). The clip
    // plays on both screens (one material, each with its own UVs 0..1).
    url: 'private/guncab.vtm',
    width: 1.507,
    bottom: 0,
    screen: { x: 0, y: 1.245, w: 0.536, h: 0.402, z: -0.22 },
    picture: 'surface',
    screenMaterial: 'GC Screen',
    // As the upright's.
    shine: 0.02,
    reflect: { 'GC bezel wall': 0.12 },
    tone: 0.9,
    marquee: { x: 0, y: 1.935, z: 0, w: 1.432, h: 0.292, tilt: 0, material: 'GC marquee' }
  },
  bikecab: {
    // The arcade's motorcycle games on a twin with a bike and a screen each: the shape and sizes of Sega's 1995 Manx TT
    // Twin, from its manual's drawings and photos, its name and livery our own (Henry 2026-12-28). The clip plays on both
    // screens (one material, each with its own UVs 0..1).
    url: 'private/bikecab.vtm',
    width: 1.971,
    bottom: 0,
    screen: { x: 0, y: 1.087, w: 0.552, h: 0.414, z: -0.496 },
    picture: 'surface',
    screenMaterial: 'BK Screen',
    // As the upright's.
    shine: 0.02,
    reflect: { 'BK bezel wall': 0.12 },
    tone: 0.9,
    marquee: { x: 0, y: 1.797, z: 0, w: 1.746, h: 0.394, tilt: 0, material: 'BK marquee' }
  },
  fourcab: {
    // The arcade's games for four at once, on the wide upright Konami made for them (Turtles, The Simpsons, X-Men): from
    // photos, a color for each player, the artwork our own; its ARCADE sign stays lit for a game with no logo (Henry 2026-12-26).
    url: 'private/fourcab.vtm',
    width: 0.92,
    bottom: 0,
    screen: { x: 0, y: 1.149, w: 0.496, h: 0.372, z: -0.011 },
    picture: 'surface',
    screenMaterial: 'FC Screen',
    // As the upright's.
    shine: 0.02,
    reflect: { 'FC inside': 0.12, 'FC bezel': 0.12 },
    tone: 0.9,
    marquee: { x: 0, y: 1.652, z: 0, w: 0.676, h: 0.182, tilt: 0, material: 'FC marquee', own: true }
  },
  cocktail: {
    // The early arcade's sit-down table, its screen lying under glass between two players: Midway's of 1980 (Pac-Man,
    // Galaga), from photos and measured plans, the artwork our own (Henry 2026-12-26). Seen from above (BoxStage's
    // LOOK_DOWN). Its screen's UVs are a tall picture's, as these games' are.
    url: 'private/cocktail.vtm',
    width: 0.567,
    bottom: 0,
    screen: { x: 0, y: 0.728, w: 0.282, h: 0.376, z: 0 },
    picture: 'surface',
    screenMaterial: 'CK Screen',
    shine: 0.02,
    reflect: { 'CK top': 0.15, 'CK bezel': 0.12, 'CK black': 0.2 },
    tone: 0.9
  },
  pinball: {
    // A pinball machine with a monitor in it (Henry 2026-12-25): the body of 1999's Revenge From Mars, artwork our own,
    // built in Blender, measured from photos. The clip plays where the real one's picture stands, at the back of the
    // playfield under the head; a table without one (most of them) has the machine's own picture there.
    url: 'private/pinball.vtm',
    width: 0.65,
    bottom: 0,
    screen: { x: 0, y: 1.128, w: 0.48, h: 0.3, z: -0.39 },
    picture: 'quad',
    screenMaterial: 'Pinball Screen',
    idle: true,
    gloss: 0.03,
    tone: 0.9
  },
  gameboy: {
    // The handhelds show their own screen, not a TV (Henry): the backdrops' Game Boy (background/products.ts),
    // modelled lying on its back; stood up.
    url: 'private/gameboy.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    // Its LCD, sunk in the bezel: the UVs are the visible picture's.
    screenMaterial: 'GB Screen',
    gloss: 1,
    // Standing straight up on the floor (Henry).
    standUp: Math.PI / 2,
    tone: 0.8
  },
  gameboycolor: {
    // The backdrops' Game Boy Color (background/products.ts), modelled standing, as the PSP. Its LCD's UVs are the picture's.
    url: 'private/gameboycolor.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    // See-through: what's behind its shell shows, so it needs more light.
    tone: 1.25
  },
  gamegear: {
    // The backdrops' Game Gear (background/products.ts), modelled standing, as the PSP. Its LCD's UVs are the picture's.
    url: 'private/gamegear.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    // Darker black plastic (Henry), as the DS's.
    tone: 0.5
  },
  psp: {
    // The backdrops' PSP (background/products.ts), modelled standing (standUp 0, so it's still measured). Its LCD's
    // UVs are the picture's.
    url: 'private/psp.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  switch: {
    // The backdrops' Switch (background/products.ts), Joy-Cons on, modelled standing, as the Vita. Its LCD's UVs are
    // the picture's.
    url: 'private/switch.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1
  },
  switch2: {
    // The backdrops' Switch 2 (background/products.ts), Joy-Con 2 on, modelled standing, as the Vita. Its LCD's UVs are
    // the picture's.
    url: 'private/switch2.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1
  },
  steamdeck: {
    // Steam's games on a Steam Deck (Henry 2026-12-13): the Deck itself, as the Switch on its tab, not the TV and
    // Steam Machine. The backdrops' Deck (background/products.ts), modelled standing. Its LCD's UVs are the picture's.
    url: 'private/steamdeck.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.7
  },
  psvita: {
    // The backdrops' Vita (background/products.ts), modelled standing, as the PSP. Its LCD's UVs are the picture's.
    url: 'private/psvita.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1
  },
  lynx: {
    // The backdrops' Lynx (background/products.ts), modelled standing, as the Vita. Its LCD's UVs are the picture's.
    url: 'private/lynx.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1
  },
  ngpc: {
    // The backdrops' Neo Geo Pocket Color (background/products.ts), modelled standing (standUp 0, so it's still
    // measured). Its LCD's UVs are the picture's.
    url: 'private/ngpc.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  ngp: {
    // The backdrops' Neo Geo Pocket (background/products.ts), modelled standing (standUp 0, so it's still
    // measured). Its LCD's UVs are the picture's.
    url: 'private/ngp.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  wonderswan: {
    // The backdrops' WonderSwan Color (background/products.ts), modelled standing (standUp 0, so it's still
    // measured). Its LCD's UVs are the picture's.
    url: 'private/wonderswancolor.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  wonderswanmono: {
    // The first WonderSwan (1999), in black and white, for its own games. As the Color.
    url: 'private/wonderswan.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  palm: {
    // The backdrops' Palm V, its screen as square as Palm OS's pictures are.
    url: 'private/palmv.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  vmu: {
    // The backdrops' Dreamcast memory card, standing up, its cap off. Its LCD's UVs are the picture's.
    url: 'private/vmu.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  pocketstation: {
    // The backdrops' PocketStation, standing up. Its LCD's UVs are the picture's.
    url: 'private/pocketstation.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  nokia3650: {
    // The backdrops' Nokia 3650 (2003), for Symbian's games. Its LCD's UVs are the picture's.
    url: 'private/nokia3650.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  macbook: {
    // The backdrops' MacBook, in white (2006), for Flash's games: a wide screen, on which most of them leave bars.
    url: 'private/macbook.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'quad',
    screenMaterial: 'LCD',
    standUp: 0,
    // Its bars black, not a grey mirror of the room.
    gloss: 0.03,
    tone: 0.72
  },
  rgrotate: {
    // The backdrops' RG Rotate (background/products.ts), PICO-8's and WASM-4's, modelled standing (standUp 0, so it's
    // still measured). Its LCD's UVs are the picture's, a square one as theirs is.
    url: 'private/pico8.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  pocketmicro: {
    // The backdrops' Pocket Micro (background/products.ts), TIC-80's, modelled standing (standUp 0, so it's still
    // measured). Its screen is 3:2 and TIC-80's pictures are a little wider (240 x 136), so clips keep their own shape.
    url: 'private/pocketmicro.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'quad',
    screenMaterial: 'LCD',
    standUp: 0,
    // Its bars black, as the MacBook's.
    gloss: 0.06,
    tone: 0.8
  },
  pokemini: {
    // The backdrops' Pokémon Mini (background/products.ts), modelled standing (standUp 0, so it's still measured). Its
    // LCD's UVs are the picture's.
    url: 'private/pokemini.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    // See-through, as the Game Boy Color.
    tone: 1.25
  },
  megaduck: {
    // The backdrops' Mega Duck (background/products.ts), modelled standing (standUp 0, so it's still measured). Its LCD's UVs are the
    // picture's.
    url: 'private/megaduck.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 1.2
  },
  supervision: {
    // The backdrops' Watara Supervision, bent a little as it can be, modelled standing (standUp 0, so it's still measured). Its LCD's UVs are the
    // picture's.
    url: 'private/supervision.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 1.05
  },
  arduboy: {
    // The backdrops' Arduboy (background/products.ts), modelled standing (standUp 0, so it's still measured). Its LCD's
    // UVs are the picture's, 128 by 64 as its clips are.
    url: 'private/arduboy.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    // See-through, but its board is white already.
    tone: 1
  },
  gamecom: {
    // The backdrops' Game.com (background/products.ts), modelled standing (standUp 0, so it's still measured). Its LCD's
    // UVs are the picture's, 200 by 160 as its games are.
    url: 'private/gamecom.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 1.2
  },
  gamate: {
    // The backdrops' Gamate (background/products.ts), modelled standing (standUp 0, so it's still measured). Its LCD's UVs are
    // the picture's.
    url: 'private/gamate.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 1.05
  },
  gmaster: {
    // The backdrops' Game Master (background/products.ts), modelled standing (standUp 0, so it's still measured). Its LCD's UVs are
    // the picture's.
    url: 'private/gmaster.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 1.05
  },
  ngage: {
    // The backdrops' N-Gage (background/products.ts), modelled standing (standUp 0, so it's still
    // measured). Its LCD's UVs are the picture's, a tall one (176 by 208).
    url: 'private/ngage.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  n3ds: {
    // The backdrops' 3DS (background/products.ts), open on its base. Its clips are the top screen's alone (400x240):
    // that screen shows it, the bottom one stays dark.
    url: 'private/3ds.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    // Its bottom screen: the backdrop's touch-screen image (Henry), as the backdrop maps it (products.ts).
    stills: { LCD_Bottom_Screen: { image: 'private/screen-3ds-bottom.jpg', flipY: true } },
    standUp: 0,
    gloss: 1,
    // Not as dark as the black DS (0.5): that turned its aqua to teal.
    tone: 0.8
  },
  nds: {
    // The backdrops' DS Lite (background/products.ts), open on its base; its clip across both screens.
    url: 'private/nds.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    dual: true,
    // Darker (Henry): colours and the room's reflection, which greyed the black, both down.
    tone: 0.5
  },
  gba: {
    // The backdrops' Game Boy Advance (background/products.ts), modelled standing, as the PSP. Its LCD's UVs are the picture's.
    url: 'private/gba.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'LCD',
    standUp: 0,
    gloss: 1,
    tone: 0.8
  },
  vectrex: {
    // The backdrops' Vectrex (background/products.ts): a console with its own upright tube, so it's its own TV. Its
    // clips (4:5, the game's colour overlay in them) fill the glass, whose UVs are the visible picture's.
    // standUp 0: it stands already, but is measured.
    url: 'private/vectrex.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'VTX Screen',
    standUp: 0,
    gloss: 1,
    // Black, as the real one: the stage's light greyed it.
    tone: 0.5
  },
  amiga: {
    // The backdrops' Amiga 1000 with its own monitor, a Commodore 1081, on top (Henry 2026-12-22, not on the TV). The
    // glass's UVs are the visible picture's.
    url: 'private/amiga1000.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'Amiga Screen',
    standUp: 0,
    gloss: 1,
    // Its nearly flat glass caught the key light square on.
    shine: 0.02,
    tone: 0.5
  },
  dos: {
    // The backdrops' 486 with its own SVGA monitor. The glass's UVs are the visible picture's.
    url: 'private/dospc.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'PC Screen',
    standUp: 0,
    gloss: 1,
    // Its nearly flat glass caught the key light square on.
    shine: 0.02,
    tone: 0.72
  },
  x68000: {
    // The backdrops' X68000 with its own monitor, a CZ-600D. The glass's UVs are the visible picture's.
    url: 'private/x68000.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'X68 Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  fmtowns: {
    // The backdrops' FM Towns with its own monitor. The glass's UVs are the visible picture's.
    url: 'private/fmtowns.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'Towns Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  pc88: {
    // The backdrops' PC-8801mkII SR with its own monitor. The glass's UVs are the visible picture's.
    url: 'private/pc88.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'PC88 Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  pc98: {
    // The backdrops' PC-9801VM with its own monitor. The glass's UVs are the visible picture's.
    url: 'private/pc98.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'PC98 Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  apple2: {
    // The backdrops' Apple II with its Monitor II. The glass's UVs are the visible picture's.
    url: 'private/apple2.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'Apple Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  pet: {
    // The backdrops' Commodore PET, its own screen. The glass's UVs are the visible picture's.
    url: 'private/pet.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'PET Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  trs80: {
    // The backdrops' TRS-80 with its Video Display. The glass's UVs are the visible picture's.
    url: 'private/trs80.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'TRS80 Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  apple2gs: {
    // The backdrops' Apple IIGS with its own monitor. The glass's UVs are the visible picture's.
    url: 'private/apple2gs.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'IIGS Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  macintosh: {
    // The backdrops' Macintosh, its own screen. The glass's UVs are the visible picture's.
    url: 'private/macintosh.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'Macintosh Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  atarist: {
    // The backdrops' Atari ST with its own monitor. The glass's UVs are the visible picture's.
    url: 'private/atarist.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'Atari Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's.
    shine: 0.02,
    tone: 0.72
  },
  x1: {
    // The backdrops' Sharp X1 with its own TV, a CZ-800D. The glass's UVs are the visible picture's.
    url: 'private/x1.vtm',
    width: 0,
    bottom: 0,
    screen: { x: 0, y: 0, w: 0, h: 0, z: 0 },
    picture: 'surface',
    screenMaterial: 'X1 Screen',
    standUp: 0,
    gloss: 1,
    // As the PC's; its rose red lit a little more.
    shine: 0.02,
    tone: 1
  }
}

/** Which TV a system's clip plays on (none: no TV scene; the handhelds keep their board). */
const ERA: Record<string, TvKind> = {
  // The 70s (Henry 2026-12-24).
  channelf: 'crt70', atari2600: 'crt70', odyssey2: 'crt70', intellivision: 'crt70',
  // The 80s.
  nes: 'crt80', famicom: 'crt80', fds: 'crt80', 'sg-1000': 'crt80', mastersystem: 'crt80', atari5200: 'crt80', pv1000: 'crt80', supergrafx: 'crt80', supracan: 'crt90', arcadia: 'crt80', laseractive: 'crt90', scv: 'crt80', cdtv: 'crt90', archimedes: 'crt90', bbcmicro: 'crt80', atom: 'crt80', amstradcpc: 'crt80', crvision: 'crt80', ti99: 'crt80', zx81: 'crt80', moto: 'crt80', dragon32: 'crt80', adam: 'crt80', plus4: 'crt80', oric: 'crt80', vsmile: 'crt00', astrocde: 'crt70', atarijaguarcd: 'crt90', atari7800: 'crt80', colecovision: 'crt80', gameandwatch: 'crt80', gx4000: 'crt80', c64: 'c1701', vic20: 'crt80', zxspectrum: 'crt80', atari800: 'crt80', atarixe: 'crt80', msx: 'crt80', msx1: 'crt80', msx2: 'crt80', tg16: 'crt80',
  // The CD add-on with the console it plugged into (Henry's TG16 tab holds both).
  tgcd: 'crt80', pcengine: 'crt80', pcenginecd: 'crt80',
  genesis: 'crt80', megadrive: 'crt80', megadrivejp: 'crt80',
  // The 90s.
  snes: 'crt90', sfc: 'crt90', neogeo: 'crt90', segacd: 'crt90', neogeocd: 'crt90', pcfx: 'crt90', '3do': 'crt90', amigacd32: 'crt90', cdimono1: 'crt90', msxturbor: 'crt90', sega32x: 'crt90', jaguar: 'crt90', virtualboy: 'crt90', atarijaguar: 'crt90',
  saturn: 'crt90', saturnjp: 'crt90', psx: 'crt90', n64: 'crt90', dreamcast: 'crt90',
  // The Arcade tab's games (each carries its board; MAME's are 'arcade'): on an arcade cabinet (Henry): the Model 2 and 3
  // and Capcom's boards on the Astro City, NAOMI's and Atomiswave's each on its own, the rest on the Egret (Henry 2026-12-23).
  arcade: 'cabinet', cps: 'astrocity', model2: 'astrocity', model3: 'astrocity', stv: 'astrocity', naomi: 'naomicab', naomi2: 'naomicab',
  atomiswave: 'atomiscab',
  // Neo Geo games in the MAME folders (RecentItem.cabinet); the Neo Geo tab's stay on the TV, with the AES (Henry 2026-12-23).
  mvs: 'mvs',
  // Driving games, of every board (RecentItem.cabinet).
  racing: 'racecab',
  // Light gun games, likewise.
  shooting: 'guncab',
  // And motorcycle games.
  riding: 'bikecab',
  // And games for four at once.
  party: 'fourcab',
  // And the ones played sitting down at a table.
  table: 'cocktail',
  // The early 2000s, 4:3 (Henry 2026-12-23).
  ps2: 'crt00', gamecube: 'crt00', xbox: 'crt00',
  // Widescreen, each on its own decade's (Henry 2026-12-28); the Wii too, its clips mostly widescreen (Henry 2026-12-23).
  wii: 'wega', ps3: 'wega', xbox360: 'wega',
  wiiu: 'c8000', ps4: 'c8000', xboxone: 'c8000',
  ps5: 'flat', steam: 'flat',
  // Its own screen, built in.
  vectrex: 'vectrex',
  // Its own monitor.
  amiga: 'amiga',
  dos: 'dos',
  x68000: 'x68000',
  fmtowns: 'fmtowns',
  pc88: 'pc88',
  pc98: 'pc98',
  apple2: 'apple2',
  apple2gs: 'apple2gs',
  macintosh: 'macintosh',
  atarist: 'atarist',
  x1: 'x1',
  // The handhelds: themselves.
  gb: 'gameboy',
  gbc: 'gameboycolor',
  gba: 'gba',
  nds: 'nds',
  n3ds: 'n3ds',
  gamegear: 'gamegear',
  lynx: 'lynx',
  ngpc: 'ngpc',
  ngp: 'ngp',
  wonderswancolor: 'wonderswan',
  // The first one's games, on the Color's tab.
  wonderswan: 'wonderswanmono',
  palm: 'palm',
  symbian: 'nokia3650',
  vmu: 'vmu',
  pocketstation: 'pocketstation',
  flash: 'macbook',
  ngage: 'ngage',
  pico8: 'rgrotate',
  wasm4: 'rgrotate',
  tic80: 'pocketmicro',
  pokemini: 'pokemini',
  megaduck: 'megaduck',
  supervision: 'supervision',
  arduboy: 'arduboy',
  gamecom: 'gamecom',
  gamate: 'gamate',
  gmaster: 'gmaster',
  laserdisc: 'laserdisccab',
  'type-x': 'vewlix',
  vpinball: 'pinball',
  pet: 'pet',
  'trs-80': 'trs80',
  psp: 'psp',
  psvita: 'psvita',
  // A handheld too (Henry 2026-12-12), not on the flat TV.
  switch: 'switch',
  switch2: 'switch2'
}

/** A system's TV; MAME's ('arcade') by its year: before 1990 (or unknown), the upright; after, the Egret. */
export function tvFor(platform: string, year?: number): TvKind | null {
  if (platform === 'arcade') return year && year >= 1990 ? 'cabinet' : 'upright'
  // On a Steam Deck, Steam's games play on the Deck (Henry 2026-12-13: only there; elsewhere the TV and Machine).
  if (platform === 'steam' && typeof window !== 'undefined' && window.steamtv?.isSteamDeck) return 'steamdeck'
  return ERA[platform] ?? null
}

/** The handhelds: their screens fade up from off with a game's first picture (Henry, 2026-12-25). */
export const HANDHELD_TVS = new Set<TvKind>(['gameboy', 'gameboycolor', 'gba', 'nds', 'n3ds', 'gamegear', 'lynx', 'ngpc', 'ngp', 'wonderswan', 'wonderswanmono', 'palm', 'nokia3650', 'vmu', 'pocketstation', 'ngage', 'rgrotate', 'pocketmicro', 'pokemini', 'megaduck', 'supervision', 'arduboy', 'gamecom', 'gamate', 'gmaster', 'psp', 'psvita', 'switch', 'switch2', 'steamdeck'])

export interface TvSet {
  kind: TvKind
  object: THREE.Group
  /** What the picture's drawn on: a plane over the screen, or the screen itself. */
  picture: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  /** How bright its screens are: 0 off, 1 the picture as it is. */
  light: (k: number) => void
  /** Sized to a picture's proportions (a plane only; a CRT's fills its glass). */
  fit: (aspect: number) => void
  /** The screen's proportions, where a picture's shown at its own (bars round it); null: it fills the glass. */
  screenAspect: number | null
  width: number
  bottom: number
  /** Its screen has a picture of its own, seen while the clip's (`picture`) is hidden. */
  idle: boolean
  /** An arcade cabinet's lit sign: its map is the game's marquee (marquee.ts), its proportions `marqueeAspect`. */
  marquee: THREE.MeshBasicMaterial | null
  marqueeAspect: number
  /** The sign the model came with, for a game with no logo (`own`). */
  ownSign: THREE.Texture | null
  /** What to dispose with it (its own materials and the plane; the model's geometry is shared). */
  dispose: () => void
}

/** A CRT's glare, in the picture's UVs (v up): a soft bright spot high on the left, a faint diagonal sweep. */
function glareTexture(): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const spot = ctx.createRadialGradient(size * 0.24, size * 0.2, 0, size * 0.24, size * 0.2, size * 0.42)
  spot.addColorStop(0, 'rgba(255,255,255,0.32)')
  spot.addColorStop(0.35, 'rgba(255,255,255,0.1)')
  spot.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = spot
  ctx.fillRect(0, 0, size, size)
  const sweep = ctx.createLinearGradient(0, 0, size, size)
  sweep.addColorStop(0.28, 'rgba(255,255,255,0)')
  sweep.addColorStop(0.38, 'rgba(255,255,255,0.07)')
  sweep.addColorStop(0.46, 'rgba(255,255,255,0)')
  ctx.fillStyle = sweep
  ctx.fillRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Squares across and up a fitted picture: enough to follow a curved panel or tube. */
const FITTED_GRID = 32
/** The point on a glass at a picture's (u across, v up), by the triangle of its UVs (glTF's, v down) it falls in. */
function onGlass(geometry: THREE.BufferGeometry): (u: number, v: number, to: THREE.Vector3) => void {
  const pos = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  const index = geometry.index
  const count = index ? index.count : pos.count
  const corner = (i: number): number => (index ? index.getX(i) : i)
  const point = new THREE.Vector3()
  return (u, up, to) => {
    const v = 1 - up
    let best = -Infinity
    for (let i = 0; i < count; i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)]
      const [ax, ay, bx, by, cx, cy] = [uv.getX(a), uv.getY(a), uv.getX(b), uv.getY(b), uv.getX(c), uv.getY(c)]
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
      if (Math.abs(area) < 1e-9) continue
      const kb = ((u - ax) * (cy - ay) - (cx - ax) * (v - ay)) / area
      const kc = ((bx - ax) * (v - ay) - (u - ax) * (by - ay)) / area
      const ka = 1 - kb - kc
      // The one it's in, or nearest to being in (an edge, rounded).
      const inside = Math.min(ka, kb, kc)
      if (inside <= best) continue
      best = inside
      to.set(0, 0, 0)
      for (const [n, k] of [[a, ka], [b, kb], [c, kc]]) to.addScaledVector(point.fromBufferAttribute(pos, n), k)
      if (inside >= 0) return
    }
  }
}

const templates = new Map<TvKind, Promise<THREE.Group | null>>()

/** A TV model, loaded once (null if it isn't in this build). */
export function loadTv(kind: TvKind): Promise<THREE.Group | null> {
  if (!templates.has(kind))
    templates.set(
      kind,
      (async () => (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await loadModel(SPECS[kind].url), '')).scene)().catch(
        (err) => {
          console.warn(`tv model ${kind}:`, err)
          return null
        }
      )
    )
  return templates.get(kind)!
}

/**
 * What a flat sheet of glass in front of a set mirrors: a big soft window, its edge a clean diagonal across the whole sheet
 * (Henry's photo of his Profeel). Drawn over the smoked pane and added on: a see-through material's own reflections fade
 * with it, so an 18% pane showed none. The same shader is in the website's catalog (~/pistontv-catalog/src/stage.js).
 */
export function sheetGlass(geometry: THREE.BufferGeometry, power: number, dome = false): THREE.ShaderMaterial {
  geometry.computeBoundingBox()
  const box = geometry.boundingBox!
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5).max(new THREE.Vector3(1e-6, 1e-6, 1e-6))
  return new THREE.ShaderMaterial({
  uniforms: { mid: { value: box.getCenter(new THREE.Vector3()) }, half_: { value: half }, power: { value: power }, dome: { value: dome ? 1 : 0 } },
  vertexShader: `
    uniform vec3 mid, half_;
    varying vec3 vAt, vWorld, vNormal_;
    void main() {
      vAt = (position - mid) / half_;
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      vNormal_ = mat3(modelMatrix) * normal;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: `
    uniform float power, dome;
    varying vec3 vAt, vWorld, vNormal_;
    void main() {
      vec3 eye = normalize(cameraPosition - vWorld), n = normalize(vNormal_);
      float facing = dot(eye, n);
      if (facing <= 0.0) discard;
      vec3 r = reflect(-eye, n);
      // The windows stand near, so they slide across the sheet as well as with the view.
      float s = atan(r.x, r.z) + 0.24 * vAt.x + 0.75 * (asin(clamp(r.y, -1.0, 1.0)) + 0.2 * vAt.y);
      float t = fract(s / 1.15 + 0.62);
      float wide = smoothstep(0.0, 0.022, t) * (1.0 - smoothstep(0.3, 0.58, t));
      float thin = smoothstep(0.9, 0.91, t) * (1.0 - smoothstep(0.945, 0.955, t));
      float light = 0.1 + wide + 0.18 * thin;
      if (dome > 0.5) {
        // A round visor mirrors the whole room: tall windows about it, small and bent, over a floor darker than the walls.
        float e = asin(clamp(r.y, -1.0, 1.0)), a = (fract((atan(r.x, r.z) + 1.15) / 2.0944) - 0.5) * 2.0944;
        float pane = smoothstep(0.34, 0.31, abs(a)) * smoothstep(0.22, 0.25, e) * smoothstep(0.98, 0.95, e);
        light = 0.06 + 0.1 * smoothstep(-0.25, 0.35, e) + pane * mix(0.65, 1.0, smoothstep(0.2, 1.0, e));
      }
      float fresnel = 0.045 + 0.955 * pow(1.0 - facing, 5.0);
      gl_FragColor = vec4(vec3(0.96, 0.98, 1.0) * fresnel * power * light, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2
  })
}

/** A TV to put in a scene: the model in the studio's light, the room's reflections on its glass, and its picture. */
export function makeTv(kind: TvKind, model: THREE.Group, envMap: THREE.Texture | null, studio: THREE.Texture | null): TvSet {
  const spec = SPECS[kind]
  const object = new THREE.Group()
  const tv = model.clone(true)
  const own: THREE.Material[] = []
  const ownGeometry: THREE.BufferGeometry[] = []
  const ownTextures: THREE.Texture[] = []
  let surface: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null
  let quadScreen: THREE.Mesh | null = null
  // A DS's screens: each's own copy of its geometry, its UVs as the clip's (x across, y up; the top screen y 0.5..1).
  const screens: { mesh: THREE.Mesh; geometry: THREE.BufferGeometry; raw: Float32Array; top: boolean }[] = []
  // The picture the stage sets is a stand-in (never drawn): its texture is the board's, cropped to a DS clip's top
  // half; the screens draw an uncropped copy of it (a clone shares the video or image).
  const dualMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 })
  const screenMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 })
  // The other screens' stills (a 3DS's bottom one): lit with the picture, off without one.
  const stillScreens: THREE.MeshBasicMaterial[] = []
  let lit = 0
  let dualSource: THREE.Texture | null = null
  // Added once the walk is done, so it doesn't walk them too.
  const sheets: [THREE.Mesh, THREE.Mesh][] = []
  tv.updateMatrixWorld(true)
  tv.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const material = mesh.material as THREE.MeshStandardMaterial
    if (spec.hide?.includes(material.name) || spec.hideMeshes?.includes(mesh.name)) {
      mesh.visible = false
      return
    }
    // A screen: a still's mesh, or by its material's name.
    const still = spec.stills?.[mesh.name]
    const isScreen = spec.screenMaterial
      ? material.name === spec.screenMaterial
      : /^(Screen|CRT Screen)$/.test(material.name)
    if (still || isScreen) {
      if (still) {
        const geometry = mesh.geometry.clone()
        geometry.computeBoundingBox()
        const box = geometry.boundingBox!
        const size = box.getSize(new THREE.Vector3())
        const [long, second] = ([0, 1, 2] as const).slice().sort((a, b) => size.getComponent(b) - size.getComponent(a))
        const [u, v] = still.swapAxes ? [second, long] : [long, second]
        const position = geometry.getAttribute('position')
        const uv = new Float32Array(position.count * 2)
        for (let i = 0; i < position.count; i++) {
          const x = (position.getComponent(i, u) - box.min.getComponent(u)) / size.getComponent(u)
          const y = (position.getComponent(i, v) - box.min.getComponent(v)) / size.getComponent(v)
          uv[i * 2] = still.flipX ? 1 - x : x
          uv[i * 2 + 1] = still.flipY ? 1 - y : y
        }
        geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
        mesh.geometry = geometry
        ownGeometry.push(geometry)
        // Lit a little less than full, as a screen's light; black until its image is in.
        const basic = new THREE.MeshBasicMaterial({ color: 0x000000 })
        own.push(basic)
        stillScreens.push(basic)
        mesh.material = basic
        void new THREE.TextureLoader().loadAsync(still.image).then((map) => {
          map.colorSpace = THREE.SRGBColorSpace
          map.anisotropy = 4
          // Cropped to the screen's shape, centred (as the backdrop's).
          const screenAspect = size.getComponent(u) / size.getComponent(v)
          const imageAspect = map.image.width / map.image.height
          if (imageAspect > screenAspect) {
            map.repeat.set(screenAspect / imageAspect, 1)
            map.offset.set((1 - map.repeat.x) / 2, 0)
          } else {
            map.repeat.set(1, imageAspect / screenAspect)
            map.offset.set(0, (1 - map.repeat.y) / 2)
          }
          ownTextures.push(map)
          basic.map = map
          basic.color.setScalar(0.85 * lit)
          basic.needsUpdate = true
        })
        return
      }
      if (spec.dual) {
        const geometry = mesh.geometry.clone()
        const uv = geometry.getAttribute('uv') as THREE.BufferAttribute
        let u0 = Infinity
        for (let i = 0; i < uv.count; i++) u0 = Math.min(u0, uv.getX(i))
        const tile = Math.floor(u0 + 1e-3)
        const raw = new Float32Array(uv.count * 2)
        let up = 0
        for (let i = 0; i < uv.count; i++) {
          raw[i * 2] = uv.getX(i) - tile
          raw[i * 2 + 1] = 1 - uv.getY(i)
          up += raw[i * 2 + 1]
        }
        geometry.setAttribute('uv', new THREE.BufferAttribute(raw.slice(), 2))
        mesh.geometry = geometry
        mesh.material = screenMaterial
        ownGeometry.push(geometry)
        screens.push({ mesh, geometry, raw, top: up / uv.count > 0.5 })
        return
      }
      if (spec.picture === 'surface') {
        const basic = new THREE.MeshBasicMaterial({ color: 0x000000 })
        mesh.material = basic
        // Its UVs are glTF's (v down); a clip's texture is the other way up (flipY): flipped on a copy.
        const geometry = mesh.geometry.clone()
        const uv = geometry.getAttribute('uv') as THREE.BufferAttribute
        const flipped = new Float32Array(uv.count * 2)
        for (let i = 0; i < uv.count; i++) {
          flipped[i * 2] = uv.getX(i)
          flipped[i * 2 + 1] = 1 - uv.getY(i)
        }
        geometry.setAttribute('uv', new THREE.BufferAttribute(flipped, 2))
        mesh.geometry = geometry
        ownGeometry.push(geometry)
        // The glass's gloss over the picture (Henry): the room's reflection and the key light's highlight, added on
        // (black otherwise), so the picture shows through as it is; offset so it never fights the picture's depth.
        const glass = new THREE.MeshPhysicalMaterial({
          color: 0x000000,
          roughness: 0.06,
          metalness: 0,
          specularIntensity: spec.shine ?? 1,
          clearcoat: spec.shine ?? 1,
          clearcoatRoughness: 0.04,
          envMap,
          envMapIntensity: spec.gloss ?? 3,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        })
        const gloss = new THREE.Mesh(geometry, glass)
        gloss.renderOrder = 1
        mesh.add(gloss)
        own.push(glass)
        // And the glare a curved tube's glass always has: a soft highlight high on the left, a faint sweep across.
        const glareMap = glareTexture()
        const glareMaterial = new THREE.MeshBasicMaterial({
          map: glareMap,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4
        })
        const glare = new THREE.Mesh(geometry, glareMaterial)
        glare.renderOrder = 2
        mesh.add(glare)
        own.push(glareMaterial)
        ownTextures.push(glareMap)
        surface = mesh as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
        own.push(basic)
      } else if (spec.idle) {
        // Lit from behind, as its own picture is.
        mesh.material = new THREE.MeshBasicMaterial({ map: material.emissiveMap ?? material.map })
        own.push(mesh.material)
        quadScreen = mesh
      } else {
        mesh.material = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.12, metalness: 0, envMap, envMapIntensity: spec.picture === 'quad' ? (spec.gloss ?? 0.4) : 0.4 })
        own.push(mesh.material)
        if (spec.picture === 'quad' || spec.picture === 'fitted') quadScreen = mesh
      }
    } else if (material.isMeshStandardMaterial) {
      const lit = material.clone()
      const tint = spec.tint?.[material.name]
      if (tint !== undefined) lit.color.set(tint)
      spec.fix?.(lit)
      // A part kept from reflecting (a black bezel), as much less as it was of the plain room.
      const reflect = spec.reflect?.[material.name]
      studioLit(lit, studio, spec.tone, reflect === undefined ? undefined : reflect * 2)
      mesh.material = lit
      own.push(lit)
      if (spec.sheet?.material === material.name) {
        const mirror = sheetGlass(mesh.geometry, spec.sheet.power, spec.sheet.dome)
        const sheet = new THREE.Mesh(mesh.geometry, mirror)
        sheet.renderOrder = 3
        sheets.push([mesh, sheet])
        own.push(mirror)
      }
    }
  })
  for (const [pane, sheet] of sheets) pane.add(sheet)
  let marquee: THREE.MeshBasicMaterial | null = null
  let ownSign: THREE.Texture | null = null
  if (spec.marquee) {
    const m = spec.marquee
    let panel: THREE.Mesh | null = null
    if (m.material) {
      tv.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (mesh.isMesh && (mesh.material as THREE.Material).name === m.material) panel = mesh
      })
    }
    const signPanel = panel as THREE.Mesh | null
    const geometry = signPanel ? signPanel.geometry.clone() : new THREE.PlaneGeometry(m.w, m.h, 16, 1)
    if (m.bow) {
      const p = geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < p.count; i++) p.setZ(i, -m.bow * (p.getX(i) / (m.w / 2)) ** 2)
      geometry.computeVertexNormals()
    }
    ownGeometry.push(geometry)
    marquee = new THREE.MeshBasicMaterial({ color: 0x000000 })
    own.push(marquee)
    if (signPanel) {
      const printed = (signPanel.material as THREE.MeshStandardMaterial).emissiveMap
      if (m.own && printed) {
        // Its own picture is the glTF's way up, on UVs flipped below.
        ownSign = printed.clone()
        ownSign.repeat.set(1, -1)
        ownSign.offset.set(0, 1)
        ownTextures.push(ownSign)
      }
      // glTF's UVs run down, a canvas texture's up: flipped.
      const uv = geometry.getAttribute('uv') as THREE.BufferAttribute
      const flipped = new Float32Array(uv.count * 2)
      for (let i = 0; i < uv.count; i++) {
        flipped[i * 2] = uv.getX(i)
        flipped[i * 2 + 1] = 1 - uv.getY(i)
      }
      geometry.setAttribute('uv', new THREE.BufferAttribute(flipped, 2))
      signPanel.geometry = geometry
      signPanel.material = marquee
    } else {
      const sign = new THREE.Mesh(geometry, marquee)
      sign.position.set(m.x, m.y, m.z)
      sign.rotation.x = m.tilt
      tv.add(sign)
    }
  }
  if (spec.origin) tv.position.set(-spec.origin[0], 0, -spec.origin[1])
  object.add(tv)
  let width = spec.width
  let bottom = spec.bottom
  if (spec.standUp !== undefined) {
    tv.rotation.x = spec.standUp
    tv.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(tv)
    const middle = bounds.getCenter(new THREE.Vector3())
    tv.position.x -= middle.x
    tv.position.z -= middle.z
    width = bounds.max.x - bounds.min.x
    bottom = bounds.min.y
  }
  const s = spec.screen
  let picture = surface as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null
  let plane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null
  // A quad: the picture's four corners found inside the screen's (bilinear), so it lies on the tilted glass.
  let fitQuad: ((aspect: number) => void) | null = null
  let quadAspect = 1
  if (screens.length) {
    own.push(dualMaterial, screenMaterial)
    const standIn = new THREE.BufferGeometry()
    ownGeometry.push(standIn)
    picture = new THREE.Mesh(standIn, dualMaterial)
  }
  if (!picture && quadScreen && spec.picture === 'fitted') {
    const glass = quadScreen as THREE.Mesh
    const geometry = new THREE.PlaneGeometry(1, 1, FITTED_GRID, FITTED_GRID)
    ownGeometry.push(geometry)
    const material = new THREE.MeshBasicMaterial({ color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    own.push(material)
    picture = new THREE.Mesh(geometry, material)
    glass.add(picture)
    quadAspect = s.w / s.h
    const at = onGlass(glass.geometry)
    fitQuad = (aspect) => {
      const w = Math.min(1, aspect / quadAspect)
      const h = Math.min(1, quadAspect / aspect)
      const p = geometry.getAttribute('position') as THREE.BufferAttribute
      const uv = geometry.getAttribute('uv') as THREE.BufferAttribute
      const point = new THREE.Vector3()
      for (let i = 0; i < p.count; i++) {
        at(0.5 + (uv.getX(i) - 0.5) * w, 0.5 + (uv.getY(i) - 0.5) * h, point)
        p.setXYZ(i, point.x, point.y, point.z)
      }
      p.needsUpdate = true
      geometry.computeBoundingSphere()
    }
  }
  if (!picture && quadScreen) {
    const screenMesh = quadScreen as THREE.Mesh
    const pos = screenMesh.geometry.getAttribute('position') as THREE.BufferAttribute
    const points: THREE.Vector3[] = []
    for (let i = 0; i < pos.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(pos, i))
    const mid = points.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(points.length)
    // The outermost point each way: a screen can have others within it (the MacBook's), in any order.
    const corner = (right: boolean, top: boolean): THREE.Vector3 => {
      const reach = (p: THREE.Vector3): number => (right ? p.x - mid.x : mid.x - p.x) + (top ? p.y - mid.y : mid.y - p.y)
      return points.reduce((best, p) => (reach(p) > reach(best) ? p : best), mid).clone()
    }
    const [tl, tr, bl, br] = [corner(false, true), corner(true, true), corner(false, false), corner(true, false)]
    const geometry = new THREE.PlaneGeometry(1, 1)
    ownGeometry.push(geometry)
    const material = new THREE.MeshBasicMaterial({ color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    own.push(material)
    const quad = new THREE.Mesh(geometry, material)
    screenMesh.add(quad)
    picture = quad
    const at = (u: number, v: number): THREE.Vector3 =>
      new THREE.Vector3().lerpVectors(bl, br, u).lerp(new THREE.Vector3().lerpVectors(tl, tr, u), v)
    const across = tl.distanceTo(tr)
    const up = bl.distanceTo(tl)
    quadAspect = across / up
    fitQuad = (aspect) => {
      const screen = across / up
      const w = aspect >= screen ? 1 : aspect / screen
      const h = aspect >= screen ? screen / aspect : 1
      const [u0, u1, v0, v1] = [(1 - w) / 2, (1 + w) / 2, (1 - h) / 2, (1 + h) / 2]
      // PlaneGeometry's order: top left, top right, bottom left, bottom right.
      const p = geometry.getAttribute('position') as THREE.BufferAttribute
      ;[at(u0, v1), at(u1, v1), at(u0, v0), at(u1, v0)].forEach((c, i) => p.setXYZ(i, c.x, c.y, c.z))
      p.needsUpdate = true
      geometry.computeBoundingSphere()
    }
  }
  if (!picture) {
    plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x000000 }))
    plane.position.set(s.x, s.y, s.z + 0.002)
    object.add(plane)
    picture = plane
  }
  const fit = (aspect: number): void => {
    if (screens.length) {
      // Where each screen's part of the clip is, then through the texture's own crop (a DS clip's board shows
      // only its top half, by repeat and offset): uv = (where - offset) / repeat.
      if (dualMaterial.map !== dualSource) {
        dualSource = dualMaterial.map
        screenMaterial.map?.dispose()
        const copy = dualSource ? dualSource.clone() : null
        if (copy) {
          copy.repeat.set(1, 1)
          copy.offset.set(0, 0)
        }
        screenMaterial.map = copy
        screenMaterial.color.set(copy ? 0xffffff : 0x000000)
        screenMaterial.needsUpdate = true
      }
      const [rx, ry, ox, oy] = [1, 1, 0, 0]
      const layout = aspect < 1 ? 'stacked' : aspect >= 1.45 ? 'side' : 'one'
      for (const { mesh, geometry, raw, top } of screens) {
        mesh.visible = layout !== 'one' || top
        const uv = geometry.getAttribute('uv') as THREE.BufferAttribute
        for (let i = 0; i < uv.count; i++) {
          // Within its own screen, 0..1, y up (the bottom screen's tile is upside down to the top's, as the
          // backdrop's flipY for it says).
          const x = raw[i * 2]
          const inY = top ? (raw[i * 2 + 1] - 0.5) * 2 : 1 - raw[i * 2 + 1] * 2
          const [u, v] =
            layout === 'side' ? [(top ? 0 : 0.5) + x * 0.5, inY] : layout === 'one' ? [x, inY] : [x, top ? 0.5 + inY * 0.5 : inY * 0.5]
          uv.setXY(i, (u - ox) / rx, (v - oy) / ry)
        }
        uv.needsUpdate = true
      }
      return
    }
    if (fitQuad) return fitQuad(aspect)
    if (!plane) return
    // Letterboxed or pillarboxed inside the screen, as a TV shows a picture not its own shape.
    const screen = s.w / s.h
    plane.scale.set(aspect >= screen ? s.w : s.h * aspect, aspect >= screen ? s.w / aspect : s.h, 1)
  }
  fit(16 / 9)
  const dispose = (): void => {
    for (const m of own) m.dispose()
    for (const g of ownGeometry) g.dispose()
    for (const t of ownTextures) t.dispose()
    screenMaterial.map?.dispose()
    marquee?.map?.dispose()
    if (plane) {
      plane.geometry.dispose()
      plane.material.dispose()
    }
  }
  const light = (k: number): void => {
    lit = k
    picture.material.color.setScalar(k)
    for (const m of stillScreens) m.color.setScalar(m.map ? 0.85 * k : 0)
  }
  return { kind, object, picture, light, idle: !!spec.idle, fit, screenAspect: fitQuad ? quadAspect : plane ? s.w / s.h : null, width, bottom, marquee, marqueeAspect: spec.marquee ? spec.marquee.w / spec.marquee.h : 1, ownSign, dispose }
}
