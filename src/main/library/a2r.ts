// Applesauce's flux recordings (.a2r) of 3.5" disks, as an ordinary 800K disk image. No emulator opens a flux recording,
// and it's how the Apple IIGS games of the usual sets come. Every sector is read back from the recording by its checksum.

const NIBBLES = [
  0x96, 0x97, 0x9a, 0x9b, 0x9d, 0x9e, 0x9f, 0xa6, 0xa7, 0xab, 0xac, 0xad, 0xae, 0xaf, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb9, 0xba, 0xbb, 0xbc, 0xbd, 0xbe, 0xbf, 0xcb, 0xcd, 0xce, 0xcf, 0xd3,
  0xd6, 0xd7, 0xd9, 0xda, 0xdb, 0xdc, 0xdd, 0xde, 0xdf, 0xe5, 0xe6, 0xe7, 0xe9, 0xea, 0xeb, 0xec, 0xed, 0xee, 0xef, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf9, 0xfa, 0xfb, 0xfc, 0xfd, 0xfe, 0xff
]
const VALUE = new Int16Array(256).fill(-1)
NIBBLES.forEach((nibble, value) => (VALUE[nibble] = value))

const TRACKS = 80
/** The outer tracks hold more: 12 sectors, down to 8. */
const sectorsOn = (track: number): number => 12 - (track >> 4)
const SECTORS = 1600
/** Some games' disks have a bad sector or two on purpose; many more, and it's no ordinary disk. */
const MOST_MISSING = 8
/** A bit's length on a 3.5" disk, in ns. */
const CELL = 2000

interface Stream {
  /** Track × 2 + side */
  location: number
  /** ns per count */
  tick: number
  flux: Buffer
}

function streams(file: Buffer): Stream[] {
  const out: Stream[] = []
  for (let at = 8; at + 8 <= file.length; ) {
    const kind = file.toString('latin1', at, at + 4)
    const chunk = file.subarray(at + 8, at + 8 + file.readUInt32LE(at + 4))
    at += 8 + file.readUInt32LE(at + 4)
    // INFO: a version, 32 letters of the creator, then the disk's size (1 = 5.25").
    if (kind === 'INFO' && chunk[33] === 1) return []
    if (kind === 'STRM') {
      for (let p = 0; p + 10 <= chunk.length && chunk[p] !== 0xff; ) {
        const length = chunk.readUInt32LE(p + 2)
        out.push({ location: chunk[p], tick: 125, flux: chunk.subarray(p + 10, p + 10 + length) })
        p += 10 + length
      }
    } else if (kind === 'RWCP') {
      const tick = chunk.readUInt32LE(1) / 1000
      for (let p = 16; p + 9 <= chunk.length && chunk[p] === 0x43; ) {
        const location = chunk.readUInt16LE(p + 2)
        p += 5 + 4 * chunk[p + 4]
        const length = chunk.readUInt32LE(p)
        out.push({ location, tick, flux: chunk.subarray(p + 4, p + 4 + length) })
        p += 4 + length
      }
    }
  }
  return out
}

/** The bytes the drive would have read: each flux change is a 1, each empty cell a 0, and a byte starts with a 1. */
function nibbles({ flux, tick }: Stream): Uint8Array {
  const out = new Uint8Array(flux.length * 2)
  let n = 0
  let time = 0
  let byte = 0
  const bit = (value: number): void => {
    byte = (byte << 1) | value
    if (byte & 0x80) {
      out[n++] = byte
      byte = 0
    }
  }
  for (const count of flux) {
    time += count
    if (count === 255) continue
    const cells = Math.min(12, Math.max(1, Math.round((time * tick) / CELL)))
    time = 0
    for (let i = 1; i < cells && n < out.length; i++) bit(0)
    if (n < out.length) bit(1)
  }
  return out.subarray(0, n)
}

/** A sector's 512 bytes from the 703 values after its mark, or nothing when its checksum is off. */
function decode(v: Int16Array): Buffer | undefined {
  // 12 tag bytes come first.
  const out = Buffer.alloc(524)
  let [a, b, c, n, i] = [0, 0, 0, 0, 0]
  for (;;) {
    c = (c & 0xff) << 1
    if (c & 0x100) c++
    const top = v[i]
    let byte = (((top & 0x30) << 2) | v[i + 1]) ^ (c & 0xff)
    a += byte + (c >> 8)
    out[n++] = byte
    let carry = a >> 8
    a &= 0xff
    byte = (((top & 0x0c) << 4) | v[i + 2]) ^ a
    b += byte + carry
    out[n++] = byte
    carry = b >> 8
    b &= 0xff
    if (n === 524) break
    byte = (((top & 0x03) << 6) | v[i + 3]) ^ b
    c = (c & 0xff) + byte + carry
    out[n++] = byte
    i += 4
  }
  i += 3
  const sum = [((v[i] & 0x30) << 2) | v[i + 1], ((v[i] & 0x0c) << 4) | v[i + 2], ((v[i] & 0x03) << 6) | v[i + 3]]
  return sum[0] === a && sum[1] === b && sum[2] === (c & 0xff) ? out.subarray(12) : undefined
}

/** Reads a track's sectors into `found` (by track, side and sector). */
function readSectors(track: Uint8Array, location: number, found: Map<number, Buffer>): void {
  let sector = -1
  for (let p = 0; p + 10 < track.length; p++) {
    if (track[p] !== 0xd5 || track[p + 1] !== 0xaa) continue
    if (track[p + 2] === 0x96) {
      const [t, s, side, format, sum] = Array.from(track.subarray(p + 3, p + 8), (nibble) => VALUE[nibble])
      const ok = Math.min(t, s, side, format, sum) >= 0 && (t ^ s ^ side ^ format) === sum
      sector = ok && ((t | ((side & 0x1f) << 6)) << 1) + ((side >> 5) & 1) === location ? s : -1
    } else if (track[p + 2] === 0xad && sector >= 0 && p + 4 + 703 <= track.length) {
      const values = Int16Array.from(track.subarray(p + 4, p + 4 + 703), (nibble) => VALUE[nibble])
      const data = values.includes(-1) ? undefined : decode(values)
      if (data && !found.has(location * 16 + sector)) found.set(location * 16 + sector, data)
      sector = -1
    }
  }
}

/** The recorded disk's 800K image, blocks in order; nothing when it isn't an ordinary 3.5" disk. */
export function a2rImage(file: Buffer): Buffer | undefined {
  if (!/^A2R[23]/.test(file.toString('latin1', 0, 4))) return undefined
  const found = new Map<number, Buffer>()
  const wanted = (location: number): number[] => Array.from({ length: sectorsOn(location >> 1) }, (_, s) => location * 16 + s)
  for (const stream of streams(file)) {
    if (stream.location >= TRACKS * 2 || wanted(stream.location).every((key) => found.has(key))) continue
    readSectors(nibbles(stream), stream.location, found)
  }
  const keys = Array.from({ length: TRACKS * 2 }, (_, location) => wanted(location)).flat()
  const missing = keys.filter((key) => !found.has(key)).length
  if (missing > MOST_MISSING) return undefined
  if (missing) console.log(`steamtv: ${missing} of ${SECTORS} sectors unreadable, left empty`)
  return Buffer.concat(keys.map((key) => found.get(key) ?? Buffer.alloc(512)))
}
