import { scanDiscImages, type DiscGame } from './discs'

export type Wasm4Game = DiscGame

/** WASM-4 games: cartridges (.wasm), loose or zipped. */
export function scanWasm4(root: string, titles: Record<string, string> = {}): Promise<Wasm4Game[]> {
  return scanDiscImages(root, { platform: 'wasm4', images: /\.(wasm|zip|7z)$/i, playlists: false, titles })
}
