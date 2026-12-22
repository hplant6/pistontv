import { scanDiscImages, type DiscGame } from './discs'

export type FamicomGame = DiscGame

/** Famicom games for Mesen: No-Intro cartridge dumps (.nes), loose or zipped, a file per game. */
export function scanFamicom(root: string, titles: Record<string, string> = {}): Promise<FamicomGame[]> {
  return scanDiscImages(root, { platform: 'famicom', images: /\.(nes|unf|unif|zip|7z)$/i, playlists: false, titles })
}

/** Famicom Disk System games for Mesen: a .fds holds every side of a game's disks, loose or zipped. */
export function scanFds(root: string, titles: Record<string, string> = {}): Promise<FamicomGame[]> {
  return scanDiscImages(root, { platform: 'fds', images: /\.(fds|zip|7z)$/i, playlists: false, titles })
}
