import { scanDiscImages, type DiscGame } from './discs'

export type NgpcGame = DiscGame

/** Neo Geo Pocket Color games for Beetle NeoPop (which has the BIOS built in): No-Intro cartridge dumps (.ngc), loose or zipped. */
export function scanNgpc(root: string, titles: Record<string, string> = {}): Promise<NgpcGame[]> {
  return scanDiscImages(root, { platform: 'ngpc', images: /\.(ngpc?|ngc|npc|bin|zip|7z)$/i, playlists: false, titles })
}
