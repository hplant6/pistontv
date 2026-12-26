import { open } from 'node:fs/promises'

/** No CD holds more than this (an 80-minute one, its raw sectors); a PlayStation 2 DVD game nearly always does. */
const CD_MAX = 870 * 1024 * 1024
const DATA_CD_MAX = 737 * 1024 * 1024

/**
 * Whether a disc image is a CD's rather than a DVD's: a CHD says so itself (its unit is a raw CD sector), a CSO says how
 * big it is unpacked, anything else goes by its size.
 */
export async function isCdImage(path: string): Promise<boolean> {
  const file = await open(path, 'r').catch(() => null)
  if (!file) return false
  try {
    const { size } = await file.stat()
    // An empty stand-in, a folder: can't say.
    if (size < 1024) return false
    const head = Buffer.alloc(64)
    await file.read(head, 0, 64, 0)
    if (head.toString('latin1', 0, 8) === 'MComprHD') return head.readUInt32BE(12) === 5 && head.readUInt32BE(60) === 2448
    if (head.toString('latin1', 0, 4) === 'CISO') return Number(head.readBigUInt64LE(8)) <= DATA_CD_MAX
    if (/\.(iso|zso)$/i.test(path)) return /\.iso$/i.test(path) && size <= DATA_CD_MAX
    return /\.(bin|img|cue)$/i.test(path) && size <= CD_MAX
  } catch {
    return false
  } finally {
    await file.close()
  }
}
