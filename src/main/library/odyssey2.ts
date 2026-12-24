import { scanDiscImages, type DiscGame } from './discs'

export type Odyssey2Game = DiscGame

/** Odyssey 2 cartridges for O2EM: No-Intro dumps (.bin), loose or zipped. */
export function scanOdyssey2(root: string, titles: Record<string, string> = {}): Promise<Odyssey2Game[]> {
  return scanDiscImages(root, { platform: 'odyssey2', images: /\.(bin|zip|7z)$/i, playlists: false, titles })
}
