import { readdir } from 'node:fs/promises'
import { basename } from 'node:path'
import { cleanNoIntroTitle, scanDiscImages, type DiscGame } from './discs'

export type GameAndWatchGame = DiscGame

const GAMES = /\.(mgw|zip|7z)$/i

/** Which one it is, from its first brackets: "(Nintendo, Multi Screen)" → "Multi Screen", "(Coleco)" → "Coleco". */
function kind(file: string): string | undefined {
  return /\(([^)]*)\)/.exec(basename(file))?.[1].split(',').pop()?.trim()
}

/**
 * Titles for games that share their name with another: "Donkey Kong Jr." is a Table Top, a Panorama Screen and
 * Coleco's own, all different games, so each says which.
 */
export function sharedTitles(files: string[]): Record<string, string> {
  const byTitle = new Map<string, string[]>()
  for (const file of files) {
    const title = cleanNoIntroTitle(basename(file))
    byTitle.set(title, [...(byTitle.get(title) ?? []), file])
  }
  const titles: Record<string, string> = {}
  for (const [title, same] of byTitle) {
    if (new Set(same.map(kind)).size < 2) continue
    for (const file of same) {
      const which = kind(file)
      if (which) titles[file] = `${title} (${which})`
    }
  }
  return titles
}

/** Game & Watch and other LCD games for RetroArch's GW core: its simulations (.mgw), loose or zipped. */
export async function scanGameAndWatch(root: string, titles: Record<string, string> = {}): Promise<GameAndWatchGame[]> {
  const files = (await readdir(root).catch(() => [])).filter((file) => GAMES.test(file))
  return scanDiscImages(root, { platform: 'gameandwatch', images: GAMES, playlists: false, titles: { ...sharedTitles(files), ...titles } })
}
