import { scanDiscImages, type DiscGame } from './discs'

export type AmigaCd32Game = DiscGame

/**
 * Amiga CD32 games for PUAE: .chd, .cue, .iso, .ccd, .mds or .nrg dumps, or zipped ones (PUAE unpacks those itself),
 * and .m3u disc lists.
 */
export function scanAmigaCd32(root: string, titles: Record<string, string> = {}): Promise<AmigaCd32Game[]> {
  return scanDiscImages(root, { platform: 'amigacd32', images: /\.(chd|cue|iso|ccd|mds|nrg|zip|7z)$/i, playlists: true, titles })
}
