import { scanDiscImages, type DiscGame } from './discs'

export type MegaDuckGame = DiscGame

/** Mega Duck cartridges for SameDuck: No-Intro dumps (.bin), loose or zipped. */
export function scanMegaDuck(root: string, titles: Record<string, string> = {}): Promise<MegaDuckGame[]> {
  return scanDiscImages(root, { platform: 'megaduck', images: /\.(duck|bin|zip|7z)$/i, playlists: false, titles })
}
