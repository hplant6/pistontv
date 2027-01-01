import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'

/** Throws unless the file's SHA-256 is the one known for it: what came isn't what was asked for (damaged, or changed). */
export async function checkFile(path: string, sha256: string, what: string): Promise<void> {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer)
  if (hash.digest('hex') !== sha256) throw new Error(`${what} didn’t download properly, so it wasn’t used. Try again`)
}
