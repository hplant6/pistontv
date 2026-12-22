import { scanDiscImages, type DiscGame } from './discs'

export type VectrexGame = DiscGame

/** Vectrex games for vecx: No-Intro cartridge dumps (.vec, .bin), loose or zipped. */
export function scanVectrex(root: string, titles: Record<string, string> = {}): Promise<VectrexGame[]> {
  return scanDiscImages(root, { platform: 'vectrex', images: /\.(vec|bin|zip|7z)$/i, playlists: false, titles })
}
