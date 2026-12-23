import { scanDiscImages, type DiscGame } from './discs'

export type NgageGame = DiscGame

/** N-Gage games for EKA2L1: a game card zipped (.zip, or .ngage), named as the game is on the phone: EKA2L1 opens it by that name, as ES-DE does. (It reads no .rar or .7z.) */
export function scanNgage(root: string, titles: Record<string, string> = {}): Promise<NgageGame[]> {
  return scanDiscImages(root, { platform: 'ngage', images: /\.(ngage|zip)$/i, playlists: false, titles })
}
