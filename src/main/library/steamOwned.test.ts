import { describe, expect, it } from 'vitest'
import { ownedFrom, parseAppInfo, parseLicenseCache, parsePackageInfo, scrambleLicenses } from './steamOwned'
import { firstInstall } from './steam'
import { NEW_DAYS, newGames, notInstalledGames } from './steamTab'
import { parseTextVdf } from './vdf'
import type { SteamGame } from './steam'

// Binary KV writers, the shapes Steam writes.
const cstr = (s: string): Buffer => Buffer.concat([Buffer.from(s, 'utf8'), Buffer.from([0])])
type Node = { [k: string]: Node | string | number }
function kv(node: Node, key: (k: string) => Buffer = cstr): Buffer {
  const parts: Buffer[] = []
  for (const [k, v] of Object.entries(node)) {
    if (typeof v === 'object') parts.push(Buffer.from([0]), key(k), kv(v, key))
    else if (typeof v === 'string') parts.push(Buffer.from([1]), key(k), cstr(v))
    else {
      const n = Buffer.alloc(4)
      n.writeInt32LE(v)
      parts.push(Buffer.from([2]), key(k), n)
    }
  }
  return Buffer.concat([...parts, Buffer.from([8])])
}
const u32 = (n: number): Buffer => {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(n)
  return b
}

function packageInfo(packages: Record<number, { appids: number[]; billing: number }>): Buffer {
  const parts = [u32(0x06565528), u32(1)]
  for (const [id, p] of Object.entries(packages)) {
    const appids: Node = {}
    p.appids.forEach((a, i) => (appids[String(i)] = a))
    parts.push(u32(Number(id)), Buffer.alloc(20 + 4 + 8), kv({ [id]: { packageid: Number(id), billingtype: p.billing, appids } }))
  }
  parts.push(u32(0xffffffff))
  return Buffer.concat(parts)
}

function appInfo(apps: Record<number, { name: string; type: string; genres?: number[] }>): Buffer {
  const names: string[] = []
  const key = (k: string): Buffer => {
    if (!names.includes(k)) names.push(k)
    return u32(names.indexOf(k))
  }
  const entries: Buffer[] = []
  for (const [id, a] of Object.entries(apps)) {
    const genres: Node = {}
    ;(a.genres ?? []).forEach((g, i) => (genres[String(i)] = String(g)))
    const body = Buffer.concat([Buffer.alloc(60), kv({ appinfo: { appid: Number(id), common: { name: a.name, type: a.type, genres } } }, key)])
    entries.push(u32(Number(id)), u32(body.length), body)
  }
  entries.push(u32(0))
  const head = Buffer.alloc(16)
  head.writeUInt32LE(0x07564429, 0)
  head.writeUInt32LE(1, 4)
  const content = Buffer.concat(entries)
  head.writeBigUInt64LE(BigInt(16 + content.length), 8)
  const table = Buffer.concat([u32(names.length), ...names.map(cstr)])
  return Buffer.concat([head, content, table])
}

const varint = (n: number): Buffer => {
  const out: number[] = []
  do {
    let byte = n % 128
    n = Math.floor(n / 128)
    if (n) byte |= 0x80
    out.push(byte)
  } while (n)
  return Buffer.from(out)
}
function licenseCache(licenses: [number, number][], account: number): Buffer {
  const list = Buffer.concat([
    Buffer.from([0x08, 0x01]),
    ...licenses.map(([pkg, when]) => {
      const body = Buffer.concat([Buffer.from([0x08]), varint(pkg), Buffer.from([0x15]), u32(when)])
      return Buffer.concat([Buffer.from([0x12]), varint(body.length), body])
    })
  ])
  return Buffer.concat([scrambleLicenses(list, account), Buffer.alloc(4)])
}

describe('owned Steam games, from Steam’s own files', () => {
  const packages = packageInfo({ 10: { appids: [100, 101], billing: 10 }, 11: { appids: [200], billing: 10 }, 12: { appids: [300], billing: 0 }, 13: { appids: [400], billing: 10 } })
  const apps = appInfo({
    100: { name: 'Mewgenics', type: 'Game' },
    101: { name: 'Mewgenics Soundtrack', type: 'Music' },
    200: { name: 'Wanderburg', type: 'game' },
    300: { name: 'Dota 2', type: 'game', genres: [1, 37] },
    400: { name: 'Known, not held', type: 'game' }
  })

  it('reads packages, apps and the licence dates', () => {
    expect(parsePackageInfo(packages).get(10)).toEqual({ appids: [100, 101], billing: 10 })
    expect(parseAppInfo(apps).get(300)).toEqual({ name: 'Dota 2', type: 'game', genres: [1, 37] })
    const dates = parseLicenseCache(licenseCache([[10, 1_766_000_000], [11, 1_700_000_000], [12, 1_600_000_000]], 19236920), 19236920)
    expect([...dates]).toEqual([[10, 1_766_000_000], [11, 1_700_000_000], [12, 1_600_000_000]])
    // The wrong account's key: nothing readable, not a crash.
    expect(parseLicenseCache(licenseCache([[10, 1]], 19236920), 5).size).toBeLessThan(2)
  })

  it('games only, held licences only, free-to-play from Steam’s genre', () => {
    const owned = ownedFrom(parsePackageInfo(packages), parseAppInfo(apps), new Map([[10, 1_766_000_000], [11, 1_700_000_000], [12, 1_600_000_000]]))
    expect(owned.map((g) => [g.title, g.free, g.acquired]).sort()).toEqual([
      ['Dota 2', true, 1_600_000_000],
      ['Mewgenics', false, 1_766_000_000],
      ['Wanderburg', false, 1_700_000_000]
    ])
  })

  it('a first download shows how far it is; an installed game (updating or not) doesn’t', () => {
    const acf = (flags: number) => parseTextVdf(`"AppState" { "StateFlags" "${flags}" "BytesDownloaded" "250" "BytesToDownload" "1000" }`)
    expect(firstInstall(acf(1026))).toBe(0.25)
    expect(firstInstall(acf(4))).toBeUndefined()
    expect(firstInstall(acf(1030))).toBeUndefined()
  })
})

describe('New in your library and Not installed', () => {
  const day = 86400
  const now = 1_766_500_000 * 1000
  const owned = [
    { appid: '1', title: 'Bought today', free: false, acquired: now / 1000 - 60 },
    { appid: '2', title: 'Bought, installed, played', free: false, acquired: now / 1000 - 2 * day },
    { appid: '3', title: 'Claimed free game', free: true, acquired: now / 1000 - 3 * day },
    { appid: '4', title: 'Old purchase', free: false, acquired: now / 1000 - (NEW_DAYS + 1) * day },
    { appid: '5', title: 'Bought, installed, not played yet', free: false, acquired: now / 1000 - 5 * day }
  ]
  const installed = new Map<string, SteamGame>([
    ['2', { appid: '2', title: 'Bought, installed, played', lastPlayed: now / 1000 - day, playtime: 30 }],
    ['5', { appid: '5', title: 'Bought, installed, not played yet', lastPlayed: 0, playtime: 0 }]
  ])

  it('New: the last two weeks’ games, newest first, leaving once played; free ones by the switch', () => {
    expect(newGames(owned, installed, true, now).map((g) => g.appid)).toEqual(['1', '3', '5'])
    expect(newGames(owned, installed, false, now).map((g) => g.appid)).toEqual(['1', '5'])
  })

  it('Not installed: what’s not on the box, newest first; free ones by the switch', () => {
    expect(notInstalledGames(owned, installed, true).map((g) => g.appid)).toEqual(['1', '3', '4'])
    expect(notInstalledGames(owned, installed, false).map((g) => g.appid)).toEqual(['1', '4'])
  })
})

