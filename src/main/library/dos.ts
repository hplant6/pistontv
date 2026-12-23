import { scanDiscImages, type DiscGame } from './discs'

export type DosGame = DiscGame

/**
 * DOS games for DOSBox Pure: a game's folder zipped (.zip, or .dosz), CD and floppy images (.cue, .iso, .chd, .img, .ima,
 * .vhd), DOSBox's own .conf, and .m3u disk lists. Not loose .exe files: a game's folder has several (its setup too).
 */
export function scanDos(root: string, titles: Record<string, string> = {}): Promise<DosGame[]> {
  return scanDiscImages(root, { platform: 'dos', images: /\.(zip|dosz|cue|iso|chd|img|ima|vhd|conf)$/i, playlists: true, titles })
}
