import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Media servers' pictures (posters, album covers, stills), kept on disk (Henry 2026-12-14: list view wasn't snappy).
// Emby made each one to size as it was asked for: 140–270ms a poster on the box, so the case on the right waited
// on every move. A picture's address carries its tag, which changes when the picture does, so a kept copy is
// good for as long as its address is asked for, across restarts too.

export const IMAGE_CACHE = join(homedir(), '.cache', 'steamtv', 'media-images')
/** About 40 KB a poster: some 200 MB at most. The oldest go first. */
const MAX_FILES = 5000

/** A picture's address, cacheable: a server's image with its tag (not a song, a video or a subtitle). */
export const cacheable = (path: string, search: string): boolean => /\/Images\//i.test(path) && /[?&]tag=/i.test(search)

const fileFor = (key: string): string => join(IMAGE_CACHE, createHash('sha1').update(key).digest('hex'))

/** Fetches in flight, so a preload and the case asking at once share one fetch. */
const pending = new Map<string, Promise<{ body: Buffer; type: string } | null>>()

/** The kept copy of a picture, else it fetched (by `get`) and kept; null when the server has none. */
export async function cachedImage(key: string, get: () => Promise<Response>): Promise<{ body: Buffer; type: string } | null> {
  const file = fileFor(key)
  // One ask at a time for a picture, the disk read included, so two at once never fetch it twice.
  let asked = pending.get(key)
  if (!asked) {
    asked = (async () => {
      const kept = await readFile(file).catch(() => null)
      if (kept) return { body: kept, type: typeOf(kept) }
      const reply = await get()
      const type = reply.headers.get('content-type') ?? ''
      if (!reply.ok || !type.startsWith('image/')) return null
      const body = Buffer.from(await reply.arrayBuffer())
      // Written aside and moved into place, so a half-written file is never served.
      void mkdir(IMAGE_CACHE, { recursive: true })
        .then(() => writeFile(`${file}.part`, body))
        .then(() => rename(`${file}.part`, file))
        .catch(() => undefined)
      return { body, type }
    })().finally(() => pending.delete(key))
    pending.set(key, asked)
  }
  return asked
}

/** The type from the first bytes (the server's JPEG, PNG or WebP). */
function typeOf(b: Buffer): string {
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png'
  if (b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp'
  if (b.subarray(0, 3).toString('latin1') === 'GIF') return 'image/gif'
  return 'image/jpeg'
}

/** Pictures fetched ahead, a few at a time (a list's posters as it opens), so the first time down it is quick too. */
let queue: (() => Promise<unknown>)[] = []
let running = 0
const AT_ONCE = 4
export function warm(jobs: (() => Promise<unknown>)[]): void {
  // The newest list first: what's on screen now matters more than one left a moment ago.
  queue = [...jobs, ...queue].slice(0, 600)
  while (running < AT_ONCE && queue.length) next()
}
function next(): void {
  const job = queue.shift()
  if (!job) return
  running++
  void job()
    .catch(() => undefined)
    .finally(() => {
      running--
      next()
    })
}

/** Down to MAX_FILES, the least recently written first (run once, a while after starting). */
export async function pruneImageCache(): Promise<void> {
  const names = await readdir(IMAGE_CACHE).catch(() => [] as string[])
  if (names.length <= MAX_FILES) return
  const dated = await Promise.all(names.map(async (n) => ({ n, t: (await stat(join(IMAGE_CACHE, n)).catch(() => null))?.mtimeMs ?? 0 })))
  dated.sort((a, b) => a.t - b.t)
  for (const { n } of dated.slice(0, dated.length - MAX_FILES)) await unlink(join(IMAGE_CACHE, n)).catch(() => undefined)
}
