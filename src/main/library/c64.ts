import { scanDiscImages, type DiscGame } from './discs'

export type C64Game = DiscGame

/**
 * Commodore 64 games for VICE: disks (.d64, .g64…), tapes (.t64, .tap), cartridges (.crt) and programs (.prg), loose or
 * zipped (VICE unpacks those itself), and .m3u disk lists.
 */
export function scanC64(root: string, titles: Record<string, string> = {}): Promise<C64Game[]> {
  return scanDiscImages(root, { platform: 'c64', images: /\.(d64|d71|d81|g64|nib|t64|tap|crt|prg|p00|zip|7z)$/i, playlists: true, titles })
}
