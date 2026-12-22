import { scanDiscImages, type DiscGame } from './discs'

export type ThreeDoGame = DiscGame

/**
 * 3DO games for Opera: .chd, .cue or .iso dumps, or zipped cue/bin (RetroArch unpacks the .bin, which Opera opens
 * without its .cue). Opera can't take disc lists or change discs, so a multi-disc game opens its first disc.
 */
export function scanThreeDo(root: string, titles: Record<string, string> = {}): Promise<ThreeDoGame[]> {
  return scanDiscImages(root, { platform: '3do', images: /\.(chd|cue|iso|zip)$/i, playlists: false, titles })
}
