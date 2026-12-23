import { scanDiscImages, type DiscGame } from './discs'

export type Atari2600Game = DiscGame

/** Atari 2600 games for Stella: No-Intro cartridge dumps (.a26, .bin), loose or zipped. */
export function scanAtari2600(root: string, titles: Record<string, string> = {}): Promise<Atari2600Game[]> {
  return scanDiscImages(root, { platform: 'atari2600', images: /\.(a26|bin|zip|7z)$/i, playlists: false, titles })
}
