import { readFile } from 'node:fs/promises'
import { inflateSync } from 'node:zlib'
import type { Config } from '../config'
import type { DiscGame } from './discs'
import { eka2l1Path } from './emulators'

// Symbian phones' games, in EKA2L1. They come as installers (.sis): each is put on the emulated phone, then started by
// its program's number.

/** The first three numbers of every Symbian file: the kind of file, then what kind of that, then its own. */
const APP = 0x100039ce
const OLD_SIS = 0x10000419
const NEW_SIS = 0x10201a7a

/**
 * The number (UID) of the program in an installer, read from the program itself: the installer's own often differs.
 * Only the old kind (Symbian 6 to 8, S60's first two editions) can be looked into; the newer one is taken at its word.
 */
export function sisProgram(sis: Buffer): number | undefined {
  try {
    if (sis.readUInt32LE(0) === NEW_SIS) return sis.readUInt32LE(8)
    if (sis.readUInt32LE(8) !== OLD_SIS) return undefined
    const languages = sis.readUInt16LE(18)
    const count = sis.readUInt16LE(20)
    const packed = !(sis.readUInt16LE(36) & 8)
    let at = sis.readUInt32LE(52)
    for (let i = 0; i < count; i++) {
      // 0: a file; 1: one for each language. Past anything else (a condition), the list can't be followed.
      const kind = sis.readUInt32LE(at)
      if (kind > 1) break
      const versions = kind ? languages : 1
      const name = sis.toString('utf16le', sis.readUInt32LE(at + 24), sis.readUInt32LE(at + 24) + sis.readUInt32LE(at + 20))
      if (/\.app$/i.test(name)) {
        const size = sis.readUInt32LE(at + 28)
        const start = sis.readUInt32LE(at + 28 + 4 * versions)
        const file = sis.subarray(start, start + size)
        const program = packed ? inflateSync(file) : file
        // Not one written in the phone's own BASIC (OPL), which wants OPL on the phone first.
        if (program.readUInt32LE(4) === APP) return program.readUInt32LE(8)
      }
      at += 36 + 12 * versions
    }
    return sis.readUInt32LE(0)
  } catch {
    return undefined
  }
}

/**
 * EKA2L1, full-screen, on the phone last chosen in it (or `symbianDevice`, by its code: N-Gage games switch it to the
 * N-Gage). It looks at what's installed only when it's asked for a program, so both go in one command; installing
 * again changes nothing. One whose program can't be told opens EKA2L1 with it installed.
 */
export async function symbianCommand(config: Config, game: DiscGame): Promise<{ command: string; args: string[] }> {
  const program = sisProgram(await readFile(game.path).catch(() => Buffer.alloc(0)))
  const device = config.symbianDevice ? ['--device', config.symbianDevice] : []
  const run = program ? ['--run', `0x${program.toString(16).toUpperCase().padStart(8, '0')}`] : []
  return { command: eka2l1Path(config), args: ['--fullscreen', ...device, '--install', game.path, ...run] }
}
