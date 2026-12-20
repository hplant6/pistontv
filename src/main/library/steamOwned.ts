import { readFile, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'

// Every Steam game this account owns, installed or not, from three files Steam keeps on the box
// (no Web API key, nothing sent anywhere):
//   appcache/packageinfo.vdf   the licences ("packages") the account holds, and the apps in each
//   appcache/appinfo.vdf       each app's name, type (game, DLC, tool...) and store genres
//   userdata/<id>/config/licensecache   when each licence was got: the purchase date
// The licence cache is scrambled with Source's random stream seeded by the account id; under
// that it's Steam's licence list message (package id, time created...).

export interface OwnedGame {
  appid: string
  title: string
  /** Free to play: Steam's store files it under that genre. (Not "got for nothing": giveaways are licensed like free apps.) */
  free: boolean
  /** When it was got (unix seconds; 0 when the licence cache doesn't say). */
  acquired: number
}

type Kv = { [key: string]: Kv | string | number | bigint }

/** Binary KV (Valve's binary VDF): keys inline, or as indices into a string table (appinfo v29). */
function readKv(b: Buffer, at: number, names?: string[]): [Kv, number] {
  const out: Kv = {}
  let i = at
  for (;;) {
    const type = b[i++]
    if (type === 8 || type === undefined) return [out, i]
    let key: string
    if (names) {
      key = names[b.readUInt32LE(i)] ?? ''
      i += 4
    } else {
      const end = b.indexOf(0, i)
      key = b.toString('utf8', i, end)
      i = end + 1
    }
    if (type === 0) [out[key], i] = readKv(b, i, names)
    else if (type === 1) {
      const end = b.indexOf(0, i)
      out[key] = b.toString('utf8', i, end)
      i = end + 1
    } else if (type === 2) {
      out[key] = b.readInt32LE(i)
      i += 4
    } else if (type === 3) {
      out[key] = b.readFloatLE(i)
      i += 4
    } else if (type === 7) {
      out[key] = b.readBigUInt64LE(i)
      i += 8
    } else throw new Error(`binary VDF: type ${type}`)
  }
}

const child = (kv: Kv | undefined, key: string): Kv | undefined => {
  const v = kv?.[key]
  return typeof v === 'object' && typeof v !== 'bigint' ? v : undefined
}

export interface Package {
  appids: number[]
  /** Steam's billing type: 0 and 12 cost nothing (no-cost, free on demand). */
  billing: number
}

/** packageinfo.vdf: every licence's apps and billing type, by package id. */
export function parsePackageInfo(b: Buffer): Map<number, Package> {
  const magic = b.readUInt32LE(0)
  // 0x06565528 adds a PICS token to each entry's header; 0x06565527 hasn't one.
  const header = magic === 0x06565528 ? 32 : magic === 0x06565527 ? 24 : -1
  const packages = new Map<number, Package>()
  if (header < 0) return packages
  let i = 8
  while (i + 4 <= b.length) {
    const id = b.readUInt32LE(i)
    if (id === 0xffffffff) break
    const [kv, next] = readKv(b, i + 4 + header)
    i = next
    const body = Object.values(kv)[0]
    const pkg = typeof body === 'object' && typeof body !== 'bigint' ? body : undefined
    packages.set(id, {
      appids: Object.values(child(pkg, 'appids') ?? {}).filter((v): v is number => typeof v === 'number'),
      billing: typeof pkg?.billingtype === 'number' ? pkg.billingtype : -1
    })
  }
  return packages
}

export interface AppInfo {
  name: string
  type: string
  genres: number[]
}

/** appinfo.vdf (v28, or v29 with its string table): the name, type and genres of each app. */
export function parseAppInfo(b: Buffer): Map<number, AppInfo> {
  const magic = b.readUInt32LE(0)
  const apps = new Map<number, AppInfo>()
  if (magic !== 0x07564428 && magic !== 0x07564429) return apps
  let names: string[] | undefined
  let end = b.length
  let i = 8
  if (magic === 0x07564429) {
    const table = Number(b.readBigUInt64LE(8))
    end = table
    const count = b.readUInt32LE(table)
    names = []
    let j = table + 4
    for (let n = 0; n < count; n++) {
      const stop = b.indexOf(0, j)
      names.push(b.toString('utf8', j, stop))
      j = stop + 1
    }
    i = 16
  }
  while (i + 8 <= end) {
    const appid = b.readUInt32LE(i)
    if (appid === 0) break
    const size = b.readUInt32LE(i + 4)
    const start = i + 8
    // State, last updated, PICS token, text SHA-1, change number, binary SHA-1: 60 bytes.
    try {
      const [kv] = readKv(b, start + 60, names)
      const common = child(child(kv, 'appinfo') ?? kv, 'common')
      if (common && typeof common.name === 'string') {
        apps.set(appid, {
          name: common.name,
          type: String(common.type ?? '').toLowerCase(),
          genres: Object.values(child(common, 'genres') ?? {}).map(Number)
        })
      }
    } catch {
      // One app Steam wrote in a shape this doesn't know: skip it.
    }
    i = start + size
  }
  return apps
}

/** Source's CUniformRandomStream (vstdlib/random.cpp), which scrambles the licence cache. */
class UniformRandomStream {
  private idum: number
  private iy = 0
  private iv = new Array<number>(32).fill(0)
  constructor(seed: number) {
    this.idum = seed < 0 ? seed : -seed
  }
  private next(): number {
    const IA = 16807
    const IM = 2147483647
    const IQ = 127773
    const IR = 2836
    const NDIV = 1 + Math.floor((IM - 1) / 32)
    const step = (): void => {
      const k = Math.floor(this.idum / IQ)
      this.idum = IA * (this.idum - k * IQ) - IR * k
      if (this.idum < 0) this.idum += IM
    }
    if (this.idum <= 0 || !this.iy) {
      this.idum = -this.idum < 1 ? 1 : -this.idum
      for (let j = 32 + 7; j >= 0; j--) {
        step()
        if (j < 32) this.iv[j] = this.idum
      }
      this.iy = this.iv[0]
    }
    step()
    let j = Math.floor(this.iy / NDIV)
    if (j >= 32 || j < 0) j = (j % 32) & 0x7fffffff
    this.iy = this.iv[j]
    this.iv[j] = this.idum
    return this.iy
  }
  int(low: number, high: number): number {
    const span = high - low + 1
    const MAX = 0x7fffffff
    const acceptable = MAX - ((MAX + 1) % span)
    let n: number
    do n = this.next()
    while (n > acceptable)
    return low + (n % span)
  }
}

/** Scrambles or unscrambles (the same XOR) a licence cache for this account id. */
export function scrambleLicenses(data: Buffer, accountId: number): Buffer {
  const random = new UniformRandomStream(accountId)
  return Buffer.from(data.map((byte) => byte ^ random.int(32, 126)))
}

function varint(b: Buffer, at: number): [number, number] {
  let value = 0
  let shift = 0
  let i = at
  for (;;) {
    const byte = b[i++]
    if (byte === undefined) throw new Error('protobuf: cut short')
    value += (byte & 0x7f) * 2 ** shift
    shift += 7
    if (byte < 0x80) return [value, i]
  }
}

/** Protobuf fields as (number, value): varints and fixed32s as numbers, length-delimited as buffers. */
function fields(b: Buffer): [number, number | Buffer][] {
  const out: [number, number | Buffer][] = []
  let i = 0
  while (i < b.length) {
    const [key, next] = varint(b, i)
    i = next
    const field = Math.floor(key / 8)
    const wire = key & 7
    if (wire === 0) {
      const [v, n] = varint(b, i)
      out.push([field, v])
      i = n
    } else if (wire === 5) {
      out.push([field, b.readUInt32LE(i)])
      i += 4
    } else if (wire === 1) {
      out.push([field, Number(b.readBigUInt64LE(i))])
      i += 8
    } else if (wire === 2) {
      const [len, n] = varint(b, i)
      out.push([field, b.subarray(n, n + len)])
      i = n + len
    } else throw new Error(`protobuf: wire type ${wire}`)
  }
  return out
}

/** The licence cache, unscrambled: when each package was got (unix seconds), by package id. */
export function parseLicenseCache(scrambled: Buffer, accountId: number): Map<number, number> {
  const got = new Map<number, number>()
  // The last four bytes are a checksum.
  const plain = scrambleLicenses(scrambled.subarray(0, Math.max(0, scrambled.length - 4)), accountId)
  try {
    for (const [field, value] of fields(plain)) {
      if (field !== 2 || !Buffer.isBuffer(value)) continue
      const license = new Map(fields(value))
      const pkg = license.get(1)
      const created = license.get(2)
      if (typeof pkg === 'number') got.set(pkg, typeof created === 'number' ? created : 0)
    }
  } catch {
    // Not a list this can read (a Steam that changed its format): no dates, then.
  }
  return got
}

/** Steam's store genre "Free to Play". */
const FREE_TO_PLAY = 37

/** Owned games from the three files' contents. Dates come from the licence cache where it has them. */
export function ownedFrom(packages: Map<number, Package>, apps: Map<number, AppInfo>, licenses: Map<number, number>): OwnedGame[] {
  const by = new Map<number, number>()
  for (const [id, pkg] of packages) {
    // The licence cache lists the packages the account holds; packageinfo also has some it only
    // knows of. With a licence cache, only those in it count.
    if (licenses.size && !licenses.has(id)) continue
    const when = licenses.get(id) ?? 0
    for (const appid of pkg.appids) {
      // The earliest licence for it: when it came into the library.
      const was = by.get(appid)
      by.set(appid, was === undefined ? when : was && when ? Math.min(was, when) : was || when)
    }
  }
  const games: OwnedGame[] = []
  for (const [appid, acquired] of by) {
    const app = apps.get(appid)
    if (!app || app.type !== 'game') continue
    games.push({ appid: String(appid), title: app.name, free: app.genres.includes(FREE_TO_PLAY), acquired })
  }
  return games
}

let cached: { key: string; games: OwnedGame[] } | null = null

/** Every game this Steam user owns (installed or not). Read again only when Steam rewrites a file. */
export async function ownedGames(steamRoot: string, userDir: string): Promise<OwnedGame[]> {
  const files = [join(steamRoot, 'appcache', 'packageinfo.vdf'), join(steamRoot, 'appcache', 'appinfo.vdf'), join(userDir, 'config', 'licensecache')]
  const times = await Promise.all(files.map((f) => stat(f).then((s) => s.mtimeMs, () => 0)))
  if (!times[0] || !times[1]) return []
  const key = files.map((f, i) => `${f}@${times[i]}`).join('|')
  if (cached?.key === key) return cached.games
  const [packages, apps, licenses] = await Promise.all([
    readFile(files[0]).then(parsePackageInfo),
    readFile(files[1]).then(parseAppInfo),
    readFile(files[2]).then(
      (b) => parseLicenseCache(b, Number(basename(userDir))),
      () => new Map<number, number>()
    )
  ])
  const games = ownedFrom(packages, apps, licenses)
  cached = { key, games }
  return games
}
