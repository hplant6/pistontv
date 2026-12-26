// Which disc or floppy a game came on (Henry 2026-12-26, Game art: Physical media and Media only): its system's own,
// unless its picture (ES-DE's physicalmedia) shows another: a DOS game's a CD or a floppy. The rest: gameMedia.ts.

export type MediumModel = 'cd' | 'dvd' | 'minidvd' | 'wiiudisc' | 'laserdisc' | 'umd' | 'floppy35' | 'floppy525' | 'floppy3' | 'fdscard'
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

/** Each system's, by its games' platform. One that's not here (the cartridge systems, for now) shows its case alone. */
const MEDIA: Record<string, Medium> = {
  psx: { model: 'cd', disc: 'ps1' }, ps2: DVD, ps3: BLU_RAY, ps4: BLU_RAY, psp: { model: 'umd', disc: 'umd' },
  gamecube: { model: 'minidvd', disc: 'dvd' }, wii: DVD, wiiu: { model: 'wiiudisc', disc: 'wiiu' }, xbox: DVD, xbox360: DVD,
  dreamcast: { model: 'cd', disc: 'gdrom' }, saturn: CD, saturnjp: CD, segacd: CD, tgcd: CD, pcenginecd: CD, pcfx: CD, neogeocd: CD,
  '3do': CD, cdimono1: CD, cdtv: CD, amigacd32: CD, fmtowns: CD, atarijaguarcd: CD, laserdisc: LASER, laseractive: LASER,
  amiga: F35, atarist: F35, archimedes: F35, apple2gs: F35, macintosh: F35, dos: F35,
  c64: F525, apple2: F525, atari800: F525, x68000: F525, pc88: F525, pc98: F525, x1: F525, bbcmicro: F525, 'trs-80': F525,
  amstradcpc: { model: 'floppy3' }, fds: { model: 'fdscard' }
}

export const hasMedium = (platform: string): boolean => platform in MEDIA

/** What a picture looks like: its shape without its clear margin, and whether its corners are clear (a disc's are). */
export interface PictureShape {
  aspect: number
  round: boolean
}

/**
 * The medium for a game, and whether its picture shows that one (a cassette's, a cartridge's or a download card's
 * doesn't: the system's own then, with a label of ours). `cd`: a PlayStation 2 game on a CD, a blue one.
 */
export function mediumFor(platform: string, picture: PictureShape | null, cd = false): { medium: Medium; usePicture: boolean } | null {
  const own = MEDIA[platform]
  if (!own) return null
  const medium: Medium = platform === 'ps2' && cd ? { model: 'cd', disc: 'ps2cd' } : own
  if (!picture) return { medium, usePicture: false }
  const near = (a: number, by = 0.025): boolean => Math.abs(picture.aspect - a) <= by
  if (medium.model === 'umd') return { medium, usePicture: near(1.005) }
  if (medium.model === 'fdscard') return { medium, usePicture: near(0.848) }
  if (picture.round && near(1)) return { medium: medium.disc ? medium : CD, usePicture: medium.model !== 'laserdisc' }
  if (medium.disc) return near(0.957, 0.015) ? { medium: F35, usePicture: true } : { medium, usePicture: near(1) && medium.model !== 'laserdisc' }
  if (medium.model === 'floppy3' && near(0.8)) return { medium, usePicture: true }
  if (near(0.957, 0.015)) return { medium: F35, usePicture: true }
  if (near(0.995, 0.015)) return { medium: F525, usePicture: true }
  return { medium, usePicture: false }
}
