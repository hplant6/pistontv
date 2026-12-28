// Which disc, floppy, tape or cartridge a game came on (Henry 2026-12-26, Game art: Physical media and Media only): its system's own,
// unless its picture (ES-DE's physicalmedia) shows another: a DOS game's a CD or a floppy. The rest: gameMedia.ts.

export type MediumModel = 'cd' | 'dvd' | 'minidvd' | 'wiiudisc' | 'laserdisc' | 'umd' | 'floppy35' | 'floppy525' | 'floppy3' | 'fdscard' | 'cassette' | CartModel
export type CartModel =
  | 'cart-nes' | 'cart-famicom' | 'cart-snesus' | 'cart-sfc' | 'cart-n64' | 'cart-gb' | 'cart-gbc' | 'cart-gba' | 'cart-virtualboy'
  | 'cart-genesis' | 'cart-genesisea' | 'cart-genesisacc' | 'cart-megadrivejp' | 'cart-sega32x' | 'cart-mastersystem' | 'cart-gamegear' | 'cart-sg1000' | 'cart-mycard'
  | 'cart-hucard' | 'cart-nds' | 'cart-n3ds' | 'cart-switch' | 'cart-psvita' | 'cart-mmc'
  | 'cart-atari2600' | 'cart-atari7800' | 'cart-atari5200' | 'cart-atarixe' | 'cart-lynx' | 'cart-jaguar' | 'cart-neogeo' | 'cart-msx' | 'cart-ngp' | 'cart-wonderswan' | 'cart-colecovision' | 'cart-slab' | 'cart-intellivision' | 'cart-gx4000'
  | 'cart-vectrex' | 'cart-odyssey2' | 'cart-supervision' | 'cart-gamate' | 'cart-megaduck' | 'cart-gamecom' | 'cart-pokemini' | 'cart-supracan' | 'cart-vsmile' | 'cart-scv' | 'cart-pv1000' | 'cart-crvision' | 'cart-channelf' | 'cart-arcadia' | 'cart-astrocade' | 'cart-adam' | 'cart-atari800'
/** A disc's colours (gameMedia.ts's DISCS). */
export type DiscKind = 'cd' | 'ps1' | 'ps2cd' | 'dvd' | 'bluray' | 'gdrom' | 'wiiu' | 'umd'
export interface Medium {
  model: MediumModel
  disc?: DiscKind
}

const CD: Medium = { model: 'cd', disc: 'cd' }
const DVD: Medium = { model: 'dvd', disc: 'dvd' }
const BLU_RAY: Medium = { model: 'dvd', disc: 'bluray' }
const LASER: Medium = { model: 'laserdisc', disc: 'cd' }
const F35: Medium = { model: 'floppy35' }
const F525: Medium = { model: 'floppy525' }
const F3: Medium = { model: 'floppy3' }
const TAPE: Medium = { model: 'cassette' }

/** Each system's, by its games' platform. One that's not here (PICO-8, pinball: no medium) shows its case alone. */
const MEDIA: Record<string, Medium> = {
  psx: { model: 'cd', disc: 'ps1' }, ps2: DVD, ps3: BLU_RAY, ps4: BLU_RAY, psp: { model: 'umd', disc: 'umd' },
  gamecube: { model: 'minidvd', disc: 'dvd' }, wii: DVD, wiiu: { model: 'wiiudisc', disc: 'wiiu' }, xbox: DVD, xbox360: DVD,
  dreamcast: { model: 'cd', disc: 'gdrom' }, saturn: CD, saturnjp: CD, segacd: CD, tgcd: CD, pcenginecd: CD, pcfx: CD, neogeocd: CD,
  '3do': CD, cdimono1: CD, cdtv: CD, amigacd32: CD, fmtowns: CD, atarijaguarcd: CD, laserdisc: LASER, laseractive: LASER,
  amiga: F35, atarist: F35, archimedes: F35, apple2gs: F35, macintosh: F35, dos: F35,
  c64: F525, apple2: F525, vic20: F525, ti99: F525, x68000: F525, pc88: F525, pc98: F525, x1: F525, bbcmicro: F525, 'trs-80': F525,
  amstradcpc: F3, fds: { model: 'fdscard' }, plus4: F525, flash: CD,
  zxspectrum: TAPE, zx81: TAPE, oric: TAPE, atom: TAPE, pet: TAPE, dragon32: TAPE, moto: TAPE,
  // The Apps tab's (Henry 2026-12-28): software, so a floppy with the app's tile on its label.
  app: F35
}
/** A tape computer's disks, for a game that's on one. */
const DISKS: Record<string, Medium> = { zxspectrum: F3, oric: F3, atom: F525, pet: F525, dragon32: F525, moto: F35 }
/** What a game's file says it came on (tapeOrDisk.ts, cdImage.ts). */
export type CameOn = 'cd' | 'tape' | 'disk'

/** The cartridges and cards a system's games came on, its own first, and each one's picture's shape (width / height): the Super NES's was another shape in America, Electronic Arts and Accolade made their own for the Genesis. */
type Shapes = Partial<Record<CartModel, number | number[]>>
const GENESIS: Shapes = { 'cart-genesis': 1.49, 'cart-genesisea': 1.075, 'cart-genesisacc': 1.096, 'cart-megadrivejp': 1.49 }
const MSX: Shapes = { 'cart-msx': 1.557 }
const CARTS: Record<string, Shapes> = {
  nes: { 'cart-nes': 0.887 }, famicom: { 'cart-famicom': 1.536 }, n64: { 'cart-n64': 1.565 }, virtualboy: { 'cart-virtualboy': 1.031 },
  snes: { 'cart-snesus': 1.557, 'cart-sfc': 1.452 }, sfc: { 'cart-sfc': 1.452, 'cart-snesus': 1.557 },
  gb: { 'cart-gb': 0.877, 'cart-gbc': 0.857 }, gbc: { 'cart-gbc': 0.857, 'cart-gb': 0.877 }, gba: { 'cart-gba': 1.704 },
  genesis: GENESIS, megadrive: GENESIS, megadrivejp: { 'cart-megadrivejp': 1.49, ...GENESIS }, sega32x: { 'cart-sega32x': 1.506 },
  mastersystem: { 'cart-mastersystem': 1.552 }, gamegear: { 'cart-gamegear': 0.987 }, 'sg-1000': { 'cart-sg1000': 0.867, 'cart-mycard': 0.624 },
  pcengine: { 'cart-hucard': 0.633 }, tg16: { 'cart-hucard': 0.633 }, supergrafx: { 'cart-hucard': 0.633 }, nds: { 'cart-nds': 0.914 }, n3ds: { 'cart-n3ds': 0.997 },
  switch: { 'cart-switch': 0.668 }, switch2: { 'cart-switch': 0.668 }, psvita: { 'cart-psvita': 0.715 }, ngage: { 'cart-mmc': 0.753 }, palm: { 'cart-mmc': 0.753 },
  atari2600: { 'cart-atari2600': 0.822 }, atari5200: { 'cart-atari5200': 1.087 }, atari7800: { 'cart-atari7800': 0.829 }, atarixe: { 'cart-atarixe': 0.808 },
  lynx: { 'cart-lynx': 0.96 }, jaguar: { 'cart-jaguar': 1.242 }, neogeo: { 'cart-neogeo': 1.385 }, ngp: { 'cart-ngp': 1.119 }, ngpc: { 'cart-ngp': 1.119 },
  msx1: MSX, msx2: MSX, msxturbor: MSX, wonderswan: { 'cart-wonderswan': 1.67 }, wonderswancolor: { 'cart-wonderswan': 1.67 },
  // Activision's, Parker's, Atarisoft's and Bit's own shells: their whole face as scanned.
  colecovision: { 'cart-colecovision': [0.825, 0.837], 'cart-slab': [0.798, 0.807, 0.816, 0.821, 0.853] },
  intellivision: { 'cart-intellivision': 0.808 }, gx4000: { 'cart-gx4000': 0.97 },
  // The Game Master's shell is the Supervision's.
  vectrex: { 'cart-vectrex': 1.031 }, odyssey2: { 'cart-odyssey2': 0.646 }, supervision: { 'cart-supervision': 1.161 }, gmaster: { 'cart-supervision': 1.161 },
  gamate: { 'cart-gamate': 0.632 }, megaduck: { 'cart-megaduck': 0.85 }, gamecom: { 'cart-gamecom': 1.035 }, pokemini: { 'cart-pokemini': 1.04 }, supracan: { 'cart-supracan': 1.429 },
  vsmile: { 'cart-vsmile': 1.016 }, scv: { 'cart-scv': 1.059 }, pv1000: { 'cart-pv1000': 1.57 }, crvision: { 'cart-crvision': 0.82 }, channelf: { 'cart-channelf': 0.726 },
  arcadia: { 'cart-arcadia': 0.971 }, astrocde: { 'cart-astrocade': 1.57 }, adam: { 'cart-adam': 0.883 }, atari800: { 'cart-atari800': 0.819, 'cart-atarixe': 0.808 }
}
/** The disks of a computer whose games were mostly cartridges. */
const CART_DISKS: Record<string, Medium> = { msx1: F35, msx2: F35, msxturbor: F35, atarixe: F525, atari800: F525, adam: F525, gx4000: F3 }

function cartFor(platform: string, picture: PictureShape | null, cameOn?: CameOn): { medium: Medium; usePicture: boolean } {
  const all = Object.entries(CARTS[platform]).flatMap(([model, aspects]) => [aspects].flat().map((aspect): [CartModel, number] => [model as CartModel, aspect]))
  // The Japanese Mega Drive's is as wide and tall as the others', but narrower at its foot.
  const near = picture ? all.filter(([model]) => !(model === 'cart-genesis' && picture.footed) && !(model === 'cart-megadrivejp' && !picture.footed)).map(([model, aspect]) => ({ model, off: Math.abs(picture.aspect - aspect) })).sort((a, b) => a.off - b.off)[0] : undefined
  // A disc: a Jaguar CD's. As wide as it's tall, too: a Super A'Can cartridge's corners are clear as well.
  if (picture?.round && Math.abs(picture.aspect - 1) <= 0.025) return { medium: CD, usePicture: true }
  if (near && near.off <= 0.016) return { medium: { model: near.model }, usePicture: true }
  // On something else: an MSX or Atari XE game's floppy or tape.
  const disk = CART_DISKS[platform]
  if (disk && picture) {
    const other = ([[1.608, TAPE], [0.957, F35], [0.995, F525], [0.8, F3]] as [number, Medium][]).find(([aspect]) => Math.abs(picture.aspect - aspect) <= 0.016)
    if (other) return { medium: other[1], usePicture: true }
  }
  return { medium: disk && cameOn === 'tape' ? TAPE : disk && cameOn === 'disk' ? disk : { model: all[0][0] }, usePicture: false }
}

export const hasMedium = (platform: string): boolean => platform in MEDIA || platform in CARTS

/** What a picture looks like: its shape without its clear margin, and whether its corners are clear (a disc's are). */
export interface PictureShape {
  aspect: number
  round: boolean
  /** Narrower at its foot than above it (a Japanese Mega Drive cartridge). */
  footed?: boolean
}

/**
 * The medium for a game, and whether its picture shows that one (a cassette's, a cartridge's or a download card's
 * doesn't: the system's own then, with a label of ours). `cameOn`: what its file says, for a game with no picture that does.
 */
export function mediumFor(platform: string, picture: PictureShape | null, cameOn?: CameOn): { medium: Medium; usePicture: boolean } | null {
  if (platform in CARTS) return cartFor(platform, picture, cameOn)
  const own = MEDIA[platform]
  if (!own) return null
  const medium: Medium = platform === 'ps2' && cameOn === 'cd' ? { model: 'cd', disc: 'ps2cd' } : cameOn === 'tape' && !own.disc ? TAPE : cameOn === 'disk' ? (DISKS[platform] ?? own) : own
  if (!picture) return { medium, usePicture: false }
  const near = (a: number, by = 0.025): boolean => Math.abs(picture.aspect - a) <= by
  if (medium.model === 'umd') return { medium, usePicture: near(1.005) }
  if (medium.model === 'fdscard') return { medium, usePicture: near(0.848) }
  if (picture.round && near(1)) return { medium: medium.disc ? medium : CD, usePicture: medium.model !== 'laserdisc' }
  if (medium.disc) return near(0.957, 0.015) ? { medium: F35, usePicture: true } : { medium, usePicture: near(1) && medium.model !== 'laserdisc' }
  if (near(1.608, 0.02)) return { medium: TAPE, usePicture: true }
  if (medium.model === 'floppy3' && near(0.8)) return { medium, usePicture: true }
  if (near(0.957, 0.015)) return { medium: F35, usePicture: true }
  if (near(0.995, 0.015)) return { medium: F525, usePicture: true }
  return { medium, usePicture: false }
}
