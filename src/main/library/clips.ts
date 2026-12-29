import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { mediaDir } from './esde'
import { screenScraperFolder } from './screenscraperStore'
import { STEAM_TRAILERS } from './steamTrailers'

const CLIP = /\.(mp4|mkv|webm)$/i
const list = (folder: string): Promise<string[]> => readdir(folder).catch(() => [])
const someIn = async (folder: string): Promise<boolean> => (await list(folder)).some((name) => CLIP.test(name))

/** Whether any game has a clip of its own: scraped, by pistonTV or ES-DE, or a Steam trailer. Home offers Video only then. */
export async function hasClips(trailers = STEAM_TRAILERS): Promise<boolean> {
  if (await someIn(trailers)) return true
  for (const root of [join(screenScraperFolder(), 'media'), await mediaDir()]) {
    const found = await Promise.all((await list(root)).map((system) => someIn(join(root, system, 'videos'))))
    if (found.includes(true)) return true
  }
  return false
}
