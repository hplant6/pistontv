import { scanDiscImages, type DiscGame } from './discs'

export type ColecoVisionGame = DiscGame

/** ColecoVision cartridges for Gearcoleco, else blueMSX: No-Intro dumps (.col), loose or zipped. */
export function scanColecoVision(root: string, titles: Record<string, string> = {}): Promise<ColecoVisionGame[]> {
  return scanDiscImages(root, { platform: 'colecovision', images: /\.(col|cv|bin|rom|zip|7z)$/i, playlists: false, titles })
}
