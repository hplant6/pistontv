import { scanDiscImages, type DiscGame } from './discs'

export type IntellivisionGame = DiscGame

/** Intellivision cartridges for FreeIntv: No-Intro dumps (.int), loose or zipped. */
export function scanIntellivision(root: string, titles: Record<string, string> = {}): Promise<IntellivisionGame[]> {
  return scanDiscImages(root, { platform: 'intellivision', images: /\.(int|itv|bin|rom|zip|7z)$/i, playlists: false, titles })
}
