import { scanDiscImages, type DiscGame } from './discs'

export type Gx4000Game = DiscGame

/** Amstrad GX4000 cartridges for Caprice32 (.cpr), loose or zipped. */
export function scanGx4000(root: string, titles: Record<string, string> = {}): Promise<Gx4000Game[]> {
  return scanDiscImages(root, { platform: 'gx4000', images: /\.(cpr|bin|zip|7z)$/i, playlists: false, titles })
}
