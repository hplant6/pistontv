import type { MeshStandardMaterial } from 'three'

// Consoles with their own backdrop on their tab: the console itself in neon, the camera
// swinging round it like a product shot (product/scene.ts). The models aren't in the public
// repo: scripts/private-assets.mjs copies them in when they're there, and without one the
// tab shows the usual backdrop.

export interface Product {
  /** The model (glTF binary, encrypted as .vtm by scripts/private-assets.mjs), exported from Blender with the console lying as it should on the floor. */
  model: string
  /** How much nearer the camera comes than for the PS3 (1): a thin console looks smaller at the same width, its front edge further off. */
  zoom?: number
  /** How far above the console the camera looks down at the front of its swing (degrees; default 30): lower shows more of its face. */
  elevation?: number
  /** Moves it this much of the screen's width to the right (negative: left), keeping its perspective. */
  shiftRight?: number
  /** Moves it this much of the screen's height further down (negative: up), keeping its perspective. */
  shiftDown?: number
  /** How bright its white lights are, against the PS3's first look (1). */
  white?: number
  /** Overall brightness, all lights included (1): for a light-coloured console that outshines the black ones. */
  exposure?: number
  /** False to leave out the glow round its brightest light (on by default at High and Medium quality). */
  bloom?: boolean
  /** A picture on its screen (an image laid flat across the model's screen, lit); several, a list. */
  screen?: Screen | Screen[]
  /** A handheld: its screen's material, drawn switched off (HANDHELDS_OFF below). */
  screenOff?: string
  /**
   * The left bar's turning view (spin.ts), for a console that comes out small in it (a tall,
   * thin arcade cabinet): the camera this many degrees above it (default 18), the room left
   * round it (default 1.1), and `tall` to draw it over the empty space above and below its slot.
   * `snug`: as near as its own outline lets it come, not its box's (one with a controller before it).
   */
  spin?: { snug?: boolean; elevation?: number; margin?: number; tall?: boolean; face?: number }
  /** A handheld: in the left bar's turning view (spin.ts), stood up this many degrees so its screen faces the camera, not the ceiling. */
  spinTilt?: number
  /** A record player: its record's label shows the album that's playing (product/playingAlbum.ts). */
  playingAlbum?: boolean
  /** Fixes for what glTF couldn't carry over from Blender, by material. */
  fix?: (material: MeshStandardMaterial) => void
}

/**
 * What goes on a screen. The image (from scripts/private-assets.mjs: they're the
 * makers' own home screens, so not in the repo) covers the parts with `material` (in the node
 * named `node`, if given), mapped flat across their widest two directions and cropped to fit;
 * `flipX`/`flipY` turn it the right way round where the model's axes run the other way. With
 * `modelUv`, the model's own mapping is kept instead (a curved CRT whose screen is mapped
 * properly; its image then fills it, made to the screen's shape).
 */
export interface Screen {
  image: string
  material: string
  node?: string
  flipX?: boolean
  flipY?: boolean
  /** Across the screen is its second-longest side, not its longest (a near-square screen mapped the wrong way round). */
  swapAxes?: boolean
  modelUv?: boolean
}

// The Steam Machine's LED bar, cycling slowly through the hues (Henry 2026-12-12): set as each frame's drawn, so it
// runs wherever the model is (the spinner, the TV scene) with no loop of its own.
const LED_CYCLE_SECONDS = 12

/** A console with its controller before it: longer than it is wide, so shown as near as it fits, in the taller view. */
const WITH_PAD: Product['spin'] = { snug: true, margin: 1.03, tall: true }
function cyclingLed(material: MeshStandardMaterial): void {
  material.color.setScalar(0)
  material.emissiveIntensity = 3
  material.onBeforeRender = () => {
    material.emissive.setHSL(((performance.now() / 1000) % LED_CYCLE_SECONDS) / LED_CYCLE_SECONDS, 1, 0.5)
  }
}

/**
 * Henry's Steam Machine (steammachine.blend), its faceplate woodgrain (his wood.png, laid across at export) for
 * pistonTV's own. For Steam on a desktop, the Steam Deck on a Deck.
 */
const STEAM_DECK: Product = {
  model: 'private/steamdeck.vtm',
  // A Steam Deck (the LCD one), built in Blender from photos, as the 3DO, standing up: long and thin, so it looks
  // small at the others' distance.
  zoom: 1.1,
  shiftDown: 0.05,
  screenOff: 'LCD'
}

export const STEAM_MACHINE: Product = {
  model: 'private/steam-machine.vtm',
  // A cube: framed by its footprint like the low consoles, it stood several times too tall for the screen and ran
  // off its top-left corner. Further off, and looked at less steeply, as the GameCube is.
  zoom: 0.8,
  elevation: 22,
  spin: WITH_PAD,
  fix: (material) => {
    // Its black plastics were procedural (noise into colour ramps), which glTF can't carry: it exported them white.
    if (/^(bodyplastic|backplastic|valveplastic)/.test(material.name)) {
      material.color.setScalar(0.018)
      material.roughness = 0.5
      material.metalness = 0
    }
    if (material.name === 'led bar') cyclingLed(material)
  }
}

const PRODUCT_LIST: Partial<Record<string, Product>> = {
  apps: {
    // The Sony PVM the 90s consoles play on (Henry, 2026-12-13: the website's retro CRT had vaporTV's logo on it),
    // pistonTV's logo on its screen (private/screen-apps-pistontv.jpg, from its full-colour logo). Its curved
    // glass is mapped for a picture, so the image fills it.
    model: 'private/tv-crt90.vtm',
    bloom: false,
    screen: { image: 'private/screen-apps-pistontv.jpg', material: 'CRT Screen', modelUv: true }
  },
  // The Video tab's bar turns a pile of VHS tapes.
  media: {
    // A pile of blank VHS tapes, their 1980s brands and labels our own. Built in Blender (2026-12-24).
    // It sits low, so in closer and lifted a little. Bloom blurs the sleeves' bright art.
    model: 'private/vhs-pile.vtm',
    zoom: 1.12,
    shiftDown: -0.04,
    bloom: false,
    // White sleeves, which the bar's lights washed out; and a wide, low pile, so little room round it.
    exposure: 0.72,
    spin: { margin: 1, elevation: 24 }
  },
  music: {
    // A Rega Planar 3 in gloss black, a record on and no dust cover (Henry: so the album's what you look at), built in Blender from Rega's photos (2026-12-24).
    // The album that's playing is the record's label, so it's seen from well above.
    model: 'private/planar3.vtm',
    playingAlbum: true,
    bloom: false,
    spin: { margin: 1, elevation: 34, tall: true }
  },
  // On a Steam Deck, the Deck; anywhere else, the Steam Machine (Henry 2026-12-12).
  steam: typeof window !== 'undefined' && window.steamtv?.isSteamDeck ? STEAM_DECK : STEAM_MACHINE,
  ps3: {
    // The original with the chrome trim (CECHA01), not the Slim. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/ps3.vtm',
    spin: WITH_PAD,
    zoom: 0.88
  },
  psvita: {
    // The first Vita (PCH-1101), built in Blender from public-domain photos, as the 3DO (2026-12-22), standing up.
    model: 'private/psvita.vtm'
  },
  ps4: {
    // The launch PS4 (CUH-1000), built in Blender from public-domain photos, as the 3DO (2026-12-22).
    model: 'private/ps4.vtm',
    spin: WITH_PAD
  },
  switch: {
    // The first Switch with its blue and red Joy-Cons on, built in Blender from public-domain photos, as the 3DO
    // (2026-12-22), standing up.
    model: 'private/switch.vtm',
    zoom: 1.25
  },
  wiiu: {
    // The black 32 GB one. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/wiiu.vtm',
    spin: WITH_PAD,
    zoom: 1.1,
    elevation: 15,
    shiftRight: 0.05
  },
  wii: {
    // In its stand, on the clear foot. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/wii.vtm',
    spin: WITH_PAD,
    zoom: 0.92,
    elevation: 15,
    shiftRight: 0.05,
    // White plastic, dimmed as the NES's.
    white: 0.35,
    exposure: 0.75
  },
  snes: {
    // The US model. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/snes.vtm',
    spin: WITH_PAD,
    zoom: 1,
    shiftRight: -0.02,
    // Grey plastic, lit like the PlayStation.
    white: 0.35,
    exposure: 0.9
  },
  nes: {
    model: 'private/nes.vtm',
    spin: WITH_PAD,
    zoom: 1,
    // Lighter plastic than the SNES's, so a little less exposure.
    white: 0.35,
    exposure: 0.75
  },
  // Both built in Blender from reference photos, as the 3DO (2026-12-22); the Disk System with the Famicom and its RAM adapter on top.
  famicom: {
    model: 'private/famicom.vtm',
    white: 0.35,
    exposure: 0.85
  },
  fds: {
    model: 'private/fds.vtm',
    white: 0.35,
    exposure: 0.85
  },
  // The Genesis (model 1) and its Mega Drive twins, one shell in each region's colors, and the Genesis on a Sega CD
  // (model 1) and under a 32X: built in Blender from reference photos (2026-12-23).
  genesis: { model: 'private/genesis.vtm', spin: WITH_PAD },
  megadrive: { model: 'private/megadrive.vtm', spin: WITH_PAD },
  megadrivejp: { model: 'private/megadrivejp.vtm', spin: WITH_PAD },
  // No 32X model: it sat on top of a Genesis anyway.
  // The Genesis with a 32X in its cartridge slot: the 32X (an AI-generated mesh, decimated at export) added to
  // the Genesis glb under its Empty.005, so the Genesis keeps its glb patches. Its framing and fixes too.
  // The Genesis on a Sega CD (Model 1): the Sega CD (AI-generated, decimated at export) added under the Genesis
  // glb's Empty.005 the same way as the 32X (glb-addon.mjs), darkened from Tripo's grey to black.
  jaguar: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/jaguar.vtm',
    spin: WITH_PAD
  },
  mastersystem: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-22).
    model: 'private/mastersystem.vtm',
    spin: WITH_PAD
  },
  tg16: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/tg16.vtm',
    spin: WITH_PAD
  },
  pcengine: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22). White plastic, dimmed as the NES's.
    model: 'private/pcengine.vtm',
    spin: WITH_PAD,
    zoom: 0.88,
    white: 0.35,
    exposure: 0.75
  },
  turboduo: {
    // No tab of its own: beside TurboGrafx-CD games in the TV scene (BoxStage's SCENE_CONSOLES).
    // The NEC TurboDuo, built in Blender from reference photos (2026-12-22), as the 3DO.
    model: 'private/turboduo.vtm',
    spin: WITH_PAD
  },
  segacd: { model: 'private/segacd.vtm', spin: WITH_PAD, zoom: 0.85 },
  sega32x: { model: 'private/sega32x.vtm', spin: WITH_PAD, zoom: 0.88 },
  arcade: {
    // The Taito Egret 29, built in Blender from reference pictures (2026-12-23), the Taito logo on its CRT (4:3).
    model: 'private/egret29.vtm',
    screen: { image: 'private/screen-arcade.jpg', material: 'Egret Screen', modelUv: true },
    // Tall and thin, so its height sets its size: seen more face-on, closer, in a taller view.
    spin: { elevation: 6, margin: 1.03, tall: true }
  },
  neogeo: {
    // The Neo Geo AES, built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/neogeo.vtm',
    spin: WITH_PAD
  },
  pcfx: {
    // The PC-FX tower, standing on its end. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/pcfx.vtm',
    spin: WITH_PAD,
    zoom: 0.9,
    // White plastic, as the Dreamcast's.
    white: 0.45
  },
  '3do': {
    // The Panasonic FZ-1, built in Blender from reference photos (2026-12-22): its measurements solved from them, its logos traced as geometry.
    model: 'private/3do.vtm',
    spin: WITH_PAD
  },
  amigacd32: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/amigacd32.vtm',
    spin: WITH_PAD
  },
  vectrex: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22). Its tube shows the list's clip (components/tvSet.ts).
    model: 'private/vectrex.vtm',
    spin: WITH_PAD,
    // Tall, its controller well before it: further off, so both are whole.
    zoom: 0.63,
    elevation: 24
  },
  amiga: {
    // The Amiga 1000 with its Commodore 1081 monitor, keyboard and mouse. Built in Blender, measured from photos (2026-12-22).
    model: 'private/amiga1000.vtm'
  },
  dos: {
    // A 486 mini tower of about 1993 with a 14-inch SVGA monitor, keyboard and mouse: our own design, no real make (2026-12-23).
    model: 'private/dospc.vtm'
  },
  x68000: {
    // Sharp's first X68000 in black (1987) with its CZ-600D monitor, keyboard and trackball mouse. Built in Blender, measured from photos (2026-12-23).
    model: 'private/x68000.vtm'
  },
  fmtowns: {
    // Fujitsu's FM Towns (1989): the grey tower, its monitor, thumb-shift keyboard and mouse. Built in Blender, measured from photos (2026-12-23).
    model: 'private/fmtowns.vtm'
  },
  pc88: {
    // NEC's PC-8801mkII SR (1985) under its PC-KD851 monitor, the keyboard in front. Built in Blender, measured from photos (2026-12-23).
    model: 'private/pc88.vtm'
  },
  pc98: {
    // NEC's PC-9801VM (1985), the same way.
    model: 'private/pc98.vtm'
  },
  apple2: {
    // Apple's first II (1977) with a Disk II drive beside it and the Monitor II on top. Built in Blender, measured from photos (2026-12-24).
    model: 'private/apple2.vtm'
  },
  zxspectrum: {
    // Sinclair's rubber-keyed ZX Spectrum 48K (1982), the same way.
    model: 'private/zxspectrum.vtm'
  },
  apple2gs: {
    // Apple's IIGS (1986) with its AppleColor RGB monitor, 3.5" drive, keyboard and mouse. Built in Blender, measured from photos (2026-12-24).
    model: 'private/apple2gs.vtm'
  },
  macintosh: {
    // The first Macintosh, the 128K (1984), with its keyboard and mouse, the same way.
    model: 'private/macintosh.vtm'
  },
  atarist: {
    // Atari's 1040STF (1986) with its SC1224 color monitor and mouse. Built in Blender, measured from photos (2026-12-24).
    model: 'private/atarist.vtm'
  },
  x1: {
    // Sharp's X1 (CZ-800C, 1982) in rose red, its CZ-800D TV on top and keyboard in front. Built in Blender, measured from photos (2026-12-23).
    model: 'private/x1.vtm'
  },
  atari800: {
    // Built in Blender, measured from photos (2026-12-23).
    model: 'private/atari800.vtm'
  },
  c64: {
    // The first, "breadbin" one. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/c64.vtm'
  },
  sfc: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22). Light grey plastic, lit like the SNES.
    model: 'private/sfc.vtm',
    spin: WITH_PAD,
    white: 0.35,
    exposure: 0.85
  },
  'sg-1000': {
    // Built in Blender from reference photos, as the 3DO (2026-12-22). White plastic, dimmed as the NES's.
    model: 'private/sg1000.vtm',
    spin: WITH_PAD,
    white: 0.35,
    exposure: 0.75
  },
  neogeocd: {
    // The top-loading Neo Geo CD, built in Blender from reference photos, as the 3DO (2026-12-23).
    model: 'private/neogeocd.vtm',
    spin: WITH_PAD
  },
  n64: {
    model: 'private/n64.vtm',
    spin: WITH_PAD
  },
  xbox: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22), like the N64 above and the NES.
    model: 'private/xbox.vtm',
    spin: WITH_PAD,
    zoom: 0.85
  },
  xbox360: {
    // The white Pro with its hard drive. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/xbox360.vtm',
    spin: WITH_PAD,
    zoom: 0.82,
    elevation: 15,
    // White plastic: the white lights at full strength wash it out.
    white: 0.45
  },
  gamecube: {
    // The indigo one. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/gamecube.vtm',
    spin: WITH_PAD,
    zoom: 1,
    elevation: 22,
    white: 0.7
  },
  psp: {
    // The PSP-1000, built in Blender from public-domain photos, as the 3DO (2026-12-22), standing up.
    model: 'private/psp.vtm'
  },
  gb: {
    // The DMG-01, built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/gameboy.vtm',
    spinTilt: 45,
    // Light grey plastic, like the NES.
    white: 0.35,
    exposure: 0.75
  },
  lynx: {
    // The first Lynx (PAG-0201), built in Blender from public-domain photos, as the 3DO (2026-12-22), standing up.
    model: 'private/lynx.vtm'
  },
  ngage: {
    // Built in Blender from public-domain photos (2026-12-23): the original one of 2003, standing up.
    model: 'private/ngage.vtm'
  },
  cdimono1: {
    // Built in Blender from public-domain photos (2026-12-23): the CDI 220 (its extension slot closed, the door over its front sockets open for the pad).
    model: 'private/cdimono1.vtm',
    spin: WITH_PAD
  },
  msx1: {
    // Built in Blender from measurements of collectors' photos (2026-12-23): Yamaha's CX5MII/128 music computer.
    model: 'private/msx1.vtm'
  },
  msx2: {
    // As the MSX1's: Sony's HB-F1XD, with its red floppy corner.
    model: 'private/msx2.vtm'
  },
  msxturbor: {
    // As the MSX1's: Panasonic's FS-A1ST, the first turbo R.
    model: 'private/msxturbor.vtm'
  },
  colecovision: {
    // Built in Blender from public-domain photos (2026-12-23): with its two controllers in their wells.
    model: 'private/colecovision.vtm'
  },
  intellivision: {
    // Built in Blender from public-domain photos (2026-12-23): the first one, woodgrain and gold, its controllers in their wells.
    model: 'private/intellivision.vtm'
  },
  odyssey2: {
    // Built in Blender from public-domain photos (2026-12-23): Magnavox's, in silver.
    model: 'private/odyssey2.vtm',
    spin: WITH_PAD
  },
  gameandwatch: {
    // Built in Blender from measurements of collectors' photos (2026-12-23): the orange Donkey Kong (DK-52), open, its
    // own picture on both screens.
    model: 'private/gameandwatch.vtm'
  },
  pokemini: {
    // As the Game & Watch's: the blue one (MIN-001), see-through, standing up, a picture of our own on its screen.
    model: 'private/pokemini.vtm'
  },
  megaduck: {
    // Built in Blender from public-domain photos (2026-12-23), standing up, a duck of our own on its screen.
    model: 'private/megaduck.vtm'
  },
  supervision: {
    // As the Mega Duck: Watara's, with the bending neck, a game in its back.
    model: 'private/supervision.vtm'
  },
  arduboy: {
    // The credit-card Arduboy (2015), see-through. Built in Blender, measured from photos (2026-12-24), standing up.
    model: 'private/arduboy.vtm'
  },
  gamecom: {
    // Tiger's first Game.com (1997), its stylus in its slot. Built in Blender, measured from photos (2026-12-24), standing up.
    model: 'private/gamecom.vtm'
  },
  gamate: {
    // Bit Corporation's Gamate (1990), a brick game of our own on its screen. Built in Blender (2026-12-24), measured from a photo, standing up.
    model: 'private/gamate.vtm'
  },
  gmaster: {
    // Hartung's Game Master (1990), as the Gamate. Built in Blender (2026-12-24), measured from a photo, standing up.
    model: 'private/gmaster.vtm'
  },
  laserdisc: {
    // The arcade's LaserDisc games: the wood-sided upright, as MAME's older games with LASERDISC on its sign (Henry, 2026-12-25).
    model: 'private/laserdisccab.vtm',
    // Tall, as the arcade's.
    spin: { elevation: 6, margin: 1.03, tall: true }
  },
  'type-x': {
    // Taito's Vewlix L (2008) with TAITO Type X on its sign. Built in Blender, measured from a photo (2026-12-25).
    model: 'private/vewlix.vtm',
    // Tall, as the arcade's.
    spin: { elevation: 6, margin: 1.03, tall: true }
  },
  vpinball: {
    // A Pinball 2000 machine, the body of 1999's Revenge From Mars, with artwork of our own. Built in Blender (2026-12-25).
    model: 'private/pinball.vtm',
    // From higher up, into its playfield.
    spin: { elevation: 18, margin: 1.03, tall: true }
  },
  pet: {
    // Commodore's PET 2001 (1977), its tape deck and small keys. Built in Blender, measured from photos (2026-12-24).
    model: 'private/pet.vtm'
  },
  'trs-80': {
    // Tandy's TRS-80 Model I (1977) with its Video Display. Built in Blender, measured from photos (2026-12-24).
    model: 'private/trs80.vtm'
  },
  bbcmicro: {
    // Acorn's BBC Micro Model B (1981), all in its keyboard. Built in Blender, measured from photos (2026-12-24).
    model: 'private/bbcmicro.vtm'
  },
  astrocde: {
    // Bally's Computer System, the Astrocade (1978), with its two hand grips. Built in Blender, measured from photos (2026-12-24).
    model: 'private/astrocade.vtm'
  },
  atom: {
    // Acorn's Atom (1980), all in its keyboard under a ribbed lid. Built in Blender, measured from photos (2026-12-24).
    model: 'private/atom.vtm'
  },
  palm: {
    // The Palm V (1999), its stylus in its rail. Built in Blender, measured from photos (2026-12-24), standing up.
    model: 'private/palmv.vtm'
  },
  amstradcpc: {
    // The Amstrad CPC 464 (1984), its tape deck built in. Built in Blender, measured from photos (2026-12-24).
    model: 'private/cpc464.vtm'
  },
  flash: {
    // Apple's first MacBook, in white (2006), for the web's Flash games. Built in Blender, measured from photos (2026-12-24).
    model: 'private/macbook.vtm'
  },
  symbian: {
    // Nokia's 3650 (2003), its keys in a ring. Built in Blender, measured from photos (2026-12-24), standing up.
    model: 'private/nokia3650.vtm'
  },
  crvision: {
    // VTech's CreatiVision (1981), its two controllers docked as its keyboard. Built in Blender, measured from photos (2026-12-24).
    model: 'private/creativision.vtm'
  },
  vsmile: {
    // VTech's V.Smile (2004), in orange and purple. Built in Blender, measured from photos (2026-12-24).
    model: 'private/vsmile.vtm',
    spin: WITH_PAD
  },
  ti99: {
    // The Texas Instruments TI-99/4A (1981), in brushed metal. Built in Blender, measured from photos (2026-12-24).
    model: 'private/ti994a.vtm'
  },
  vmu: {
    // Sega's Visual Memory Unit (1998), the Dreamcast's memory card. Built in Blender, measured from photos (2026-12-24), standing up.
    model: 'private/vmu.vtm'
  },
  atarixe: {
    // The Atari XE Video Game System (1987), its keyboard plugged in. Built in Blender, measured from photos (2026-12-24).
    model: 'private/xegs.vtm',
    spin: WITH_PAD
  },
  zx81: {
    // The Sinclair ZX81 (1981). Built in Blender, measured from photos (2026-12-24).
    model: 'private/zx81.vtm'
  },
  moto: {
    // Thomson's MO5 (1984), the French schools' computer. Built in Blender, measured from photos (2026-12-24).
    model: 'private/mo5.vtm'
  },
  dragon32: {
    // The Welsh Dragon 32 (1982). Built in Blender, measured from photos (2026-12-24).
    model: 'private/dragon32.vtm'
  },
  pocketstation: {
    // Sony's PocketStation (1999), the PlayStation's memory card with a screen. Built in Blender, measured from photos (2026-12-24).
    model: 'private/pocketstation.vtm'
  },
  adam: {
    // The Coleco Adam (1983), its memory console and keyboard. Built in Blender, measured from photos (2026-12-24).
    model: 'private/adam.vtm'
  },
  plus4: {
    // The Commodore Plus/4 (1984). Built in Blender, measured from photos (2026-12-24).
    model: 'private/plus4.vtm'
  },
  oric: {
    // The Oric Atmos (1984). Built in Blender, measured from photos (2026-12-24).
    model: 'private/oricatmos.vtm'
  },
  vic20: {
    // The Commodore 64's case in its first colours: built from ours, its keys and badges measured from photos (2026-12-24).
    model: 'private/vic20.vtm'
  },
  atari5200: {
    // The first, four-port model with its controller plugged in. Built in Blender, measured from photos (2026-12-24).
    model: 'private/atari5200.vtm'
  },
  pv1000: {
    // Casio's PV-1000 (1983) with its TJ-1 joystick plugged in. Built in Blender, measured from photos (2026-12-24).
    model: 'private/pv1000.vtm'
  },
  supracan: {
    // Funtech's Super A'Can (Taiwan, 1995) with its pad plugged in. Built in Blender, measured from photos (2026-12-24).
    model: 'private/supracan.vtm'
  },
  channelf: {
    // Fairchild's Channel F (1976) with its two hand controllers. Built in Blender, measured from photos (2026-12-24).
    model: 'private/channelf.vtm'
  },
  arcadia: {
    // Emerson's Arcadia 2001 (1982) with its keypad controllers. Built in Blender, measured from photos (2026-12-24).
    model: 'private/arcadia.vtm'
  },
  laseractive: {
    // Pioneer's LaserActive CLD-A100 (1993) with its Mega LD pack in. Built in Blender, measured from photos (2026-12-24).
    model: 'private/laseractive.vtm',
    spin: WITH_PAD
  },
  scv: {
    // Epoch's Super Cassette Vision (1984) with its two wired controllers. Built in Blender, measured from photos (2026-12-24).
    model: 'private/scv.vtm'
  },
  cdtv: {
    // Commodore's CDTV (1991) with its remote before it. Built in Blender, measured from photos (2026-12-24).
    model: 'private/cdtv.vtm'
  },
  archimedes: {
    // Acorn's Archimedes, as the A3000 (1989), all in its keyboard. Built in Blender, measured from photos (2026-12-24).
    model: 'private/archimedes.vtm'
  },
  atarijaguarcd: {
    // Atari's Jaguar with its CD drive on top (1995). Built in Blender, measured from photos (2026-12-24).
    model: 'private/atarijaguarcd.vtm',
    spin: WITH_PAD
  },
  supergrafx: {
    // The PC Engine SuperGrafx (1989) with its PI-PD6 pad plugged in. Built in Blender, measured from photos (2026-12-24).
    model: 'private/supergrafx.vtm'
  },
  atari7800: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/atari7800.vtm',
    spin: WITH_PAD
  },
  atari2600: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-22): the woodgrain four-switch model.
    model: 'private/atari2600.vtm',
    spin: WITH_PAD
  },
  virtualboy: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-22), on its stand.
    model: 'private/virtualboy.vtm'
  },
  ngp: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-23): the Carbon Black one, standing up.
    model: 'private/ngp.vtm'
  },
  wonderswancolor: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-23): the see-through blue one, standing up.
    model: 'private/wonderswancolor.vtm'
  },
  pico8: {
    // Neither is a real console: they play on an Anbernic RG Rotate, whose screen is square as their pictures are (Henry
    // 2026-12-23). Built in Blender from measurements of the maker's pictures, screen swivelled up.
    model: 'private/pico8.vtm'
  },
  wasm4: {
    // The PICO-8 tab's.
    model: 'private/pico8.vtm'
  },
  tic80: {
    // Not a real console either: an AYANEO Pocket Micro, red and gold (Henry 2026-12-25), whose 3:2 screen is close to
    // its pictures' shape. Built in Blender from measurements of the maker's pictures.
    model: 'private/pocketmicro.vtm'
  },
  gx4000: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-23).
    model: 'private/gx4000.vtm',
    spin: WITH_PAD
  },
  switch2: {
    // Built in Blender, measured from photos (2026-12-23), its Joy-Con 2 on, standing up.
    model: 'private/switch2.vtm'
  },
  ngpc: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-22): the Platinum Blue one, standing up.
    model: 'private/ngpc.vtm'
  },
  gamegear: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-22), standing up.
    model: 'private/gamegear.vtm'
  },
  n3ds: {
    // An Aqua Blue Nintendo 3DS, opened, on its base: built in Blender from public-domain photos, as the 3DO (2026-12-22).
    model: 'private/3ds.vtm'
  },
  nds: {
    // A black Nintendo DS Lite, opened, on its base: built in Blender from public-domain photos, as the 3DO (2026-12-22).
    model: 'private/nds.vtm'
  },
  gba: {
    // The first Game Boy Advance (AGB-001, Indigo), built in Blender from public-domain photos, as the 3DO (2026-12-22), standing up.
    model: 'private/gba.vtm'
  },
  gbc: {
    // The see-through Atomic Purple one, built in Blender from public-domain photos, as the 3DO (2026-12-22), standing up.
    model: 'private/gameboycolor.vtm'
  },
  saturn: {
    // The first US one (MK-80000), black. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/saturn.vtm',
    spin: WITH_PAD,
    zoom: 1.1,
    exposure: 1.2
  },
  saturnjp: {
    // Japan's grey one (HST-3210), with its blue buttons: the same shell, from photos of its own.
    model: 'private/saturnjp.vtm',
    spin: WITH_PAD,
    zoom: 1.1,
    white: 0.45
  },
  ps2: {
    // The first, thick one (SCPH-30001). Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/ps2.vtm',
    spin: WITH_PAD,
    zoom: 0.95,
    // Black plastic: a little more light, for the fins.
    exposure: 1.35
  },
  psx: {
    // The first, full-size one. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/psx.vtm',
    spin: WITH_PAD,
    zoom: 0.93,
    white: 0.35,
    exposure: 1.05
  },
  dreamcast: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/dreamcast.vtm',
    spin: WITH_PAD,
    zoom: 1.1,
    // White plastic: the white lights at full strength wash it out.
    white: 0.45
  }
}

/** Tabs with a backdrop of their own that isn't a console: Apps' TV, Video's VHS tapes, Music's turntable (Henry 2026-12-08). */
export const NOT_CONSOLES = new Set(['apps', 'media', 'music'])

// Every handheld is switched off until a game's picture fades up on it (Henry, 2026-12-25): a home screen or a pale LCD
// changing to the game's colours looked strange. The TV scene's start black too (tvSet.ts).
const HANDHELDS_OFF = ['psvita', 'switch', 'switch2', 'psp', 'lynx', 'ngage', 'pokemini', 'megaduck', 'supervision', 'arduboy', 'gamecom', 'gamate', 'gmaster', 'palm', 'symbian', 'vmu', 'pocketstation', 'ngp', 'ngpc', 'wonderswancolor', 'pico8', 'wasm4', 'tic80', 'gamegear', 'n3ds', 'nds', 'gba', 'gbc']
for (const id of HANDHELDS_OFF) PRODUCT_LIST[id]!.screenOff = 'LCD'
PRODUCT_LIST.gb!.screenOff = 'GB Screen'

export const PRODUCTS: Partial<Record<string, Product>> = PRODUCT_LIST
