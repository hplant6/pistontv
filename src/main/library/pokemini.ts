import { scanDiscImages, type DiscGame } from './discs'

export type PokeMiniGame = DiscGame

/** Pokémon Mini cartridges for PokeMini: No-Intro dumps (.min), loose or zipped. */
export function scanPokeMini(root: string, titles: Record<string, string> = {}): Promise<PokeMiniGame[]> {
  return scanDiscImages(root, { platform: 'pokemini', images: /\.(min|zip|7z)$/i, playlists: false, titles })
}
