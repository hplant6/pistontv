import { scanDiscImages, type DiscGame } from './discs'

export type VirtualBoyGame = DiscGame

/** Virtual Boy games for Beetle VB: No-Intro cartridge dumps (.vb), loose or zipped. */
export function scanVirtualBoy(root: string, titles: Record<string, string> = {}): Promise<VirtualBoyGame[]> {
  return scanDiscImages(root, { platform: 'virtualboy', images: /\.(vb|vboy|bin|zip|7z)$/i, playlists: false, titles })
}
