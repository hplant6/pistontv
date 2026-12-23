import { scanDiscImages, type DiscGame } from './discs'

export type AmigaGame = DiscGame

/**
 * Amiga games for PUAE: floppies (.adf, .adz, .ipf, .dms, .fdi), hard disks (.hdf, .hdz) and WHDLoad installs (.lha), loose
 * or zipped (PUAE unpacks those itself), and .m3u disk lists.
 */
export function scanAmiga(root: string, titles: Record<string, string> = {}): Promise<AmigaGame[]> {
  return scanDiscImages(root, { platform: 'amiga', images: /\.(adf|adz|ipf|dms|fdi|hdf|hdz|lha|zip|7z)$/i, playlists: true, titles })
}
