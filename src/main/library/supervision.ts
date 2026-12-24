import { scanDiscImages, type DiscGame } from './discs'

export type SupervisionGame = DiscGame

/** Watara Supervision cartridges for Potator: No-Intro dumps (.sv), loose or zipped. */
export function scanSupervision(root: string, titles: Record<string, string> = {}): Promise<SupervisionGame[]> {
  return scanDiscImages(root, { platform: 'supervision', images: /\.(sv|bin|zip|7z)$/i, playlists: false, titles })
}
