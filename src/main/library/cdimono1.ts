import { scanDiscImages, type DiscGame } from './discs'

export type CdIGame = DiscGame

/** Philips CD-i discs for SAME CDi: .chd, .cue or .iso. */
export function scanCdI(root: string, titles: Record<string, string> = {}): Promise<CdIGame[]> {
  return scanDiscImages(root, { platform: 'cdimono1', images: /\.(chd|cue|iso)$/i, playlists: false, titles })
}
