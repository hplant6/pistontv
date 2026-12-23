import { scanDiscImages, type DiscGame } from './discs'

export type NgpGame = DiscGame

/** Neo Geo Pocket games (the black-and-white ones) for Beetle NeoPop, as the Color's: No-Intro cartridge dumps (.ngp), loose or zipped. */
export function scanNgp(root: string, titles: Record<string, string> = {}): Promise<NgpGame[]> {
  return scanDiscImages(root, { platform: 'ngp', images: /\.(ngp|ngc|bin|zip|7z)$/i, playlists: false, titles })
}
