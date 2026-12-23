import { scanDiscImages, type DiscGame } from './discs'

export type WonderSwanGame = DiscGame

/** WonderSwan and WonderSwan Color games for Beetle Cygne: No-Intro cartridge dumps (.ws, .wsc), loose or zipped. */
export function scanWonderSwan(root: string, titles: Record<string, string> = {}, platform: 'wonderswan' | 'wonderswancolor' = 'wonderswancolor'): Promise<WonderSwanGame[]> {
  return scanDiscImages(root, { platform, images: /\.(wsc?|bin|zip|7z)$/i, playlists: false, titles })
}
