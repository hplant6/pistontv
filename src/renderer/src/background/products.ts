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
  /** A handheld's screen showing its home screen (an image laid flat across the model's screen, lit); a DS's two, a list. */
  screen?: Screen | Screen[]
  /**
   * The left bar's turning view (spin.ts), for a console that comes out small in it (a tall,
   * thin arcade cabinet): the camera this many degrees above it (default 18), the room left
   * round it (default 1.1), and `tall` to draw it over the empty space above and below its slot.
   */
  spin?: { elevation?: number; margin?: number; tall?: boolean; face?: number }
  /** A handheld: in the left bar's turning view (spin.ts), stood up this many degrees so its screen faces the camera, not the ceiling. */
  spinTilt?: number
  /** Fixes for what glTF couldn't carry over from Blender, by material. */
  fix?: (material: MeshStandardMaterial) => void
}

/**
 * What goes on a handheld's screen. The image (from scripts/private-assets.mjs: they're the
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
  // A Steam Deck: long and thin, so it looks small at the others' distance, and flat, so it sits high.
  zoom: 1.1,
  shiftDown: 0.05,
  spinTilt: 45,
  screen: { image: 'private/screen-steamdeck.jpg', material: 'M_Screen', flipX: true }
}

export const STEAM_MACHINE: Product = {
  model: 'private/steam-machine.vtm',
  // A cube: framed by its footprint like the low consoles, it stood several times too tall for the screen and ran
  // off its top-left corner. Further off, and looked at less steeply, as the GameCube is.
  zoom: 0.5,
  elevation: 22,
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

const GENESIS: Product = {
  model: 'private/genesis.vtm',
  zoom: 0.85,
  // The shell's fine plastic grain was scaled down in Blender, which glTF drops: at full size it reads as dents.
  fix: (material) => {
    if (material.name === 'Shell.001') material.normalMap = null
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
    // A pile of VHS tapes: it sits low, so in closer and lifted a little. Bloom blurs the sleeves' bright art.
    model: 'private/apps.vtm',
    zoom: 1.12,
    shiftDown: -0.04,
    bloom: false
  },
  // The Music tab (to come): Henry's vinyl turntable, its record on the platter. Not tuned yet:
  // two mirror-bright white metals (Material.004, .011) may need darkening for the floor's reflection.
  music: {
    model: 'private/music.vtm',
    // The dust cover (Material.018) is clear plastic in Blender, but came out solid and hid the
    // record: smoked and see-through.
    fix: (material) => {
      if (material.name === 'Material.018') {
        material.transparent = true
        material.opacity = 0.18
        material.depthWrite = false
        material.color.setRGB(0.55, 0.6, 0.6)
      }
    }
  },
  // On a Steam Deck, the Deck; anywhere else, the Steam Machine (Henry 2026-12-12).
  steam: typeof window !== 'undefined' && window.steamtv?.isSteamDeck ? STEAM_DECK : STEAM_MACHINE,
  ps3: {
    model: 'private/ps3-slim.vtm',
    white: 0.9,
    // The PS logo's colour ran through a ColorRamp.
    fix: (material) => {
      if (material.name === 'ps_icon') material.color.setScalar(0.8)
    }
  },
  psvita: {
    // One textured mesh (its screen is in the texture), exported lying on its back like the PSP.
    model: 'private/psvita.vtm',
    spinTilt: 45
  },
  ps4: {
    // The launch PS4, simplified at export from a 1.7M-triangle body (glb-simplify.mjs, error 0.0005).
    model: 'private/ps4.vtm',
    // The lid's piano-black third mixes a tiled logo image over near-black in Blender; glTF kept only the
    // image, so it came out white. Plain gloss black instead (the material's name has a trailing space).
    fix: (material) => {
      if (material.name.trim() !== 'glossy plastic') return
      material.map = null
      material.color.setScalar(0.01)
      material.roughness = 0.08
    }
  },
  switch: {
    model: 'private/switch.vtm',
    zoom: 1.25,
    white: 0.6,
    spinTilt: 45,
    // The display's material is on the Joy-Cons too (their rail strips); only the console's own.
    screen: { image: 'private/screen-switch.jpg', material: 'ns_display', node: 'ns_main_body', flipY: true },
    // The button labels' bump came out as a normal map, which shades them wrong.
    fix: (material) => {
      if (material.name.startsWith('ns_alpha_')) material.normalMap = null
    }
  },
  wiiu: {
    model: 'private/wiiu.vtm',
    zoom: 0.88,
    elevation: 15,
    shiftRight: 0.05,
    // Its top panel's normal map is a coarse pattern its mirror finish turns into blocks.
    // A blue light strip by its disc slot, exported glowing at 6×, turned the whole black console a pale glowing
    // blue (even at 0.6 it tinted all of it). The real one has no such light: off.
    fix: (material) => {
      if (material.name === 'Material.015' || material.name === 'Material.002') material.normalMap = null
      if (material.name === 'Material.016') material.emissiveIntensity = 0
    }
  },
  wii: {
    // In its stand, on the clear foot. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/wii.vtm',
    zoom: 0.88,
    elevation: 15,
    shiftRight: 0.05,
    // White plastic, dimmed as the NES's.
    white: 0.35,
    exposure: 0.75
  },
  snes: {
    // The US model. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/snes.vtm',
    zoom: 0.88,
    shiftRight: -0.02,
    // Grey plastic, lit like the PlayStation.
    white: 0.35,
    exposure: 0.9
  },
  nes: {
    model: 'private/nes.vtm',
    zoom: 0.78,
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
  genesis: GENESIS,
  // No 32X model: it sat on top of a Genesis anyway.
  // The Genesis with a 32X in its cartridge slot: the 32X (an AI-generated mesh, decimated at export) added to
  // the Genesis glb under its Empty.005, so the Genesis keeps its glb patches. Its framing and fixes too.
  // The Genesis on a Sega CD (Model 1): the Sega CD (AI-generated, decimated at export) added under the Genesis
  // glb's Empty.005 the same way as the 32X (glb-addon.mjs), darkened from Tripo's grey to black.
  jaguar: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/jaguar.vtm'
  },
  mastersystem: {
    model: 'private/mastersystem.vtm'
  },
  tg16: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/tg16.vtm'
  },
  pcengine: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22). White plastic, dimmed as the NES's.
    model: 'private/pcengine.vtm',
    white: 0.35,
    exposure: 0.75
  },
  turboduo: {
    // No tab of its own: beside TurboGrafx-CD games in the TV scene (BoxStage's SCENE_CONSOLES).
    // The NEC TurboDuo, built in Blender from reference photos (2026-12-22), as the 3DO.
    model: 'private/turboduo.vtm'
  },
  segacd: {
    ...GENESIS,
    model: 'private/segacd.vtm',
    fix: (material) => {
      GENESIS.fix?.(material)
      if (material.name.startsWith('tripo_mat')) material.color.setScalar(0.35)
    }
  },
  sega32x: {
    ...GENESIS,
    model: 'private/sega32x.vtm',
    fix: (material) => {
      GENESIS.fix?.(material)
      // Tripo textured the 32X mid-grey; darkened to the Genesis's black plastic, keeping its texture's detail.
      if (material.name.startsWith('tripo_mat')) material.color.setScalar(0.3)
    }
  },
  arcade: {
    // A Taito Egret 29 cabinet (the stool left out), the Taito logo on its CRT (1.12:1).
    model: 'private/arcade.vtm',
    screen: { image: 'private/screen-arcade.jpg', material: 'Egret29_Screen.001', modelUv: true },
    // Tall and thin, so its height sets its size: seen more face-on, closer, in a taller view.
    spin: { elevation: 6, margin: 1.03, tall: true }
  },
  neogeo: {
    // The Neo Geo AES, built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/neogeo.vtm'
  },
  pcfx: {
    // The PC-FX tower, standing on its end. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/pcfx.vtm',
    // White plastic, as the Dreamcast's.
    white: 0.45
  },
  '3do': {
    // The Panasonic FZ-1, built in Blender from reference photos (2026-12-22): its measurements solved from them, its logos traced as geometry.
    model: 'private/3do.vtm'
  },
  amigacd32: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/amigacd32.vtm'
  },
  vectrex: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22). Its tube shows the list's clip (components/tvSet.ts).
    model: 'private/vectrex.vtm'
  },
  c64: {
    // The first, "breadbin" one. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/c64.vtm'
  },
  sfc: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22). Light grey plastic, lit like the SNES.
    model: 'private/sfc.vtm',
    white: 0.35,
    exposure: 0.85
  },
  'sg-1000': {
    // Built in Blender from reference photos, as the 3DO (2026-12-22). White plastic, dimmed as the NES's.
    model: 'private/sg1000.vtm',
    white: 0.35,
    exposure: 0.75
  },
  neogeocd: {
    // The top-loading Neo Geo CD (Tripo, mended in Blender 2026-12-13: Henry's logo and POWER print, the extra button off).
    model: 'private/neogeocd.vtm'
  },
  n64: {
    model: 'private/n64.vtm'
  },
  xbox: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22), like the N64 above and the NES.
    model: 'private/xbox.vtm',
    zoom: 0.85
  },
  xbox360: {
    model: 'private/xbox360.vtm',
    zoom: 0.82,
    elevation: 15
  },
  gamecube: {
    // The indigo one. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/gamecube.vtm',
    zoom: 0.62,
    elevation: 22,
    white: 0.7
  },
  psp: {
    model: 'private/psp.vtm',
    spinTilt: 45,
    screen: { image: 'private/screen-psp.jpg', material: 'Screen', flipY: true },
    // Its roughness maps are fingerprints and smudges, which read as haze on the screen and blotches on the
    // shell: one even gloss instead (the body keeps its metalness map, which glTF packs in the same texture).
    fix: (material) => {
      if (material.name !== 'Screen' && material.name !== 'Body') return
      material.roughnessMap = null
      material.roughness = material.name === 'Screen' ? 0.05 : 0.3
    }
  },
  gb: {
    // The DMG-01, built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/gameboy.vtm',
    spinTilt: 45,
    // Light grey plastic, like the NES.
    white: 0.35,
    exposure: 0.75,
    // The boot screen on the LCD.
    screen: { image: 'private/screen-gameboy.jpg', material: 'GB Screen', flipY: true }
  },
  lynx: {
    // "Atari Lynx Mk1" by Prix Studios (CC BY 4.0, see NOTICE.md). Laid on its back at conversion (it was modelled standing).
    model: 'private/lynx.vtm',
    spinTilt: 45,
    // Every part shares one material: the screen is the Screen_geo node's.
    screen: { image: 'private/screen-lynx.jpg', material: 'AtariLynx_mat', node: 'Screen_geo_AtariLynx_mat_0' }
  },
  atari7800: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/atari7800.vtm'
  },
  atari2600: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-22): the woodgrain four-switch model.
    model: 'private/atari2600.vtm'
  },
  virtualboy: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-22), on its stand.
    model: 'private/virtualboy.vtm'
  },
  ngpc: {
    // Built in Blender from public-domain photos, as the 3DO (2026-12-22): the Platinum Blue one, standing up.
    model: 'private/ngpc.vtm'
  },
  gamegear: {
    // Modelled standing up, laid on its back at conversion. Its LCD is painted into the shell's texture: a
    // screen panel (GG_LCD) was added over it for the export only, and the glass pane over it left out.
    model: 'private/gamegear.vtm',
    spinTilt: 45,
    screen: { image: 'private/screen-gamegear.jpg', material: 'GG_LCD' }
  },
  n3ds: {
    // A Nintendo 3DS, opened: on its base with its screens up, so no tilt. Turned to face the camera at export;
    // its screens' Glass (Blender glass, opaque white in glTF) dropped from the glb (glb-drop.cjs).
    model: 'private/3ds.vtm',
    screen: [
      { image: 'private/screen-3ds-top.jpg', material: 'Screen', node: 'Top_Screen', flipX: true, flipY: true },
      { image: 'private/screen-3ds-bottom.jpg', material: 'Screen', node: 'Bottom_Screen', swapAxes: true, flipX: true }
    ]
  },
  nds: {
    // A Nintendo DS Lite, opened (posed by its rig): it sits on its base with its screens up, so no tilt.
    model: 'private/nds.vtm',
    // Both LCDs share one material: each is its own node's (Blender's object names, as three.js spells them).
    screen: [
      { image: 'private/screen-nds-top.jpg', material: 'Screen.002', node: 'LCD_Top_Screen' },
      { image: 'private/screen-nds-bottom.jpg', material: 'Screen.002', node: 'LCD_Bottom_Screen', flipY: true }
    ],
    // A black DS Lite, but its plastics are Blender node groups glTF can't carry: the textured ones came out
    // as their bare (white) albedo, and the lid's dark-navy glitter as a white mirror. Their colours back.
    fix: (material) => {
      if (/^(Black (Rough|Shiny) Plastic TEXTURE|Dark Grey Plastic)/.test(material.name)) material.color.setScalar(material.name.startsWith('Dark') ? 0.06 : 0.02)
      if (material.name.startsWith('Glittery Plastic')) {
        material.color.setRGB(0.01, 0.01, 0.05)
        material.metalness = 0.3
        material.roughness = 0.25
      }
    }
  },
  gba: {
    // A Game Boy Advance SP, opened: it sits on its base with its screen already up, so no tilt.
    model: 'private/gba.vtm',
    screen: { image: 'private/screen-gba.jpg', material: 'Screen' }
  },
  gbc: {
    model: 'private/gameboycolor.vtm',
    spinTilt: 45,
    // The boot screen; the screen's glass is a separate dark part (M_Screen) inside its printed border (M_Border).
    screen: { image: 'private/screen-gameboycolor.jpg', material: 'M_Screen', flipY: true }
  },
  saturn: {
    // The first US one (MK-80000), black. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/saturn.vtm',
    zoom: 0.85,
    exposure: 1.2
  },
  saturnjp: {
    // Japan's grey one (HST-3210), with its blue buttons: the same shell, from photos of its own.
    model: 'private/saturnjp.vtm',
    zoom: 0.85,
    white: 0.45
  },
  ps2: {
    // The first, thick one (SCPH-30001). Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/ps2.vtm',
    zoom: 0.95,
    // Black plastic: a little more light, for the fins.
    exposure: 1.35
  },
  psx: {
    // The first, full-size one. Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/psx.vtm',
    zoom: 0.93,
    white: 0.35,
    exposure: 1.05
  },
  dreamcast: {
    // Built in Blender from reference photos, as the 3DO (2026-12-22).
    model: 'private/dreamcast.vtm',
    zoom: 0.72,
    // White plastic: the white lights at full strength wash it out.
    white: 0.45
  }
}

/** Tabs with a backdrop of their own that isn't a console: Apps' TV, Video's VHS tapes, Music's turntable (Henry 2026-12-08). */
export const NOT_CONSOLES = new Set(['apps', 'media', 'music'])

/** The consoles sold under another name elsewhere turn as their Western twins do, until they have models of their own. */
export const PRODUCTS: Partial<Record<string, Product>> = {
  ...PRODUCT_LIST,
  megadrive: PRODUCT_LIST.genesis,
  megadrivejp: PRODUCT_LIST.genesis
}
