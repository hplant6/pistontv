import { scanDiscImages, type DiscGame } from './discs'

export type Pico8Game = DiscGame

/** PICO-8 games: cartridges as saved pictures (.p8.png, .png) or as text (.p8). */
export function scanPico8(root: string, titles: Record<string, string> = {}): Promise<Pico8Game[]> {
  return scanDiscImages(root, { platform: 'pico8', images: /\.(p8|png)$/i, playlists: false, titles })
}
