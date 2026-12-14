import { startArtJob } from '../artProgress'
import type { Config } from '../config'
import { steamRoot } from './recents'
import { activeUserDir, localSteamArt, steamGames, storeArtKey } from './steam'
import { artPending, saveArtFrom, type ArtKind } from './steamgriddb'

// Covers and banners for Steam games that Steam itself has no art for on this box. Steam keeps
// library art only for games its own library has shown, so a fresh install, a game installed
// from another device or a copied library is often missing most of it. Steam's store has it for
// every game, without a key: IStoreBrowseService lists a batch of apps' image files, then each
// image comes from Steam's CDN. Only app ids are sent.

const KINDS: ArtKind[] = ['portrait', 'wide']
const ITEMS = 'https://api.steampowered.com/IStoreBrowseService/GetItems/v1'
const CDN = 'https://shared.steamstatic.com/store_item_assets/'
/** Apps per store request. */
const BATCH = 40

interface StoreAssets {
  asset_url_format?: string
  library_capsule?: string
  header?: string
  header_2x?: string
}

interface StoreItem {
  appid?: number
  success?: number
  assets?: StoreAssets
}

/**
 * An app's portrait and wide image URLs from the store's answer. A game delisted from the store
 * (no answer) often still has its images at the CDN's plain paths, so those are tried instead.
 */
export function storeArtUrls(appid: string, item: StoreItem | undefined): Partial<Record<ArtKind, string>> {
  const assets = item?.assets
  const format = assets?.asset_url_format
  if (!format) return { portrait: `${CDN}steam/apps/${appid}/library_600x900.jpg`, wide: `${CDN}steam/apps/${appid}/header.jpg` }
  const url = (file?: string): string | undefined => (file ? CDN + format.replace('${FILENAME}', file) : undefined)
  return { portrait: url(assets.library_capsule), wide: url(assets.header_2x ?? assets.header) }
}

async function storeItems(appids: string[]): Promise<Map<string, StoreItem>> {
  const input = { ids: appids.map((appid) => ({ appid: Number(appid) })), context: { language: 'english', country_code: 'US' }, data_request: { include_assets: true } }
  const res = await fetch(`${ITEMS}?input_json=${encodeURIComponent(JSON.stringify(input))}`, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`store answered ${res.status}`)
  const body = (await res.json()) as { response?: { store_items?: StoreItem[] } }
  return new Map((body.response?.store_items ?? []).map((item) => [String(item.appid), item]))
}

let filling = false

/** Fetches store art for installed Steam games missing a cover or banner, then calls `onUpdate`. */
export function fillSteamStoreArt(config: Config, onUpdate: () => void): void {
  if (filling) return
  filling = true
  let job: ReturnType<typeof startArtJob> | null = null
  ;(async () => {
    const root = steamRoot(config)
    const userDir = await activeUserDir(root)
    if (!userDir) return
    const wanted: string[] = []
    for (const game of await steamGames(root, userDir)) {
      const local = await localSteamArt(root, userDir, game.appid)
      if ((!local.portrait || !local.wide) && (await artPending(storeArtKey(game.appid), KINDS))) wanted.push(game.appid)
    }
    if (!wanted.length) return
    job = startArtJob('art:steam', 'Steam games', wanted.length)
    let saved = false
    for (let i = 0; i < wanted.length; i += BATCH) {
      const batch = wanted.slice(i, i + BATCH)
      const items = await storeItems(batch).catch((err: Error) => {
        console.error('steamtv: Steam store art:', err.message)
        return null
      })
      if (!items) break
      await Promise.all(
        batch.map(async (appid) => {
          saved = (await saveArtFrom(storeArtKey(appid), Number(appid), storeArtUrls(appid, items.get(appid)), KINDS)) || saved
          job?.tick()
        })
      )
      if (saved) onUpdate()
    }
  })().finally(() => {
    job?.end()
    filling = false
  })
}
