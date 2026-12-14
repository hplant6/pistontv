import { describe, expect, it } from 'vitest'
import { storeArtUrls } from './steamStoreArt'

describe('Steam store art', () => {
  it('builds CDN URLs from the store’s file names, hashed folders included', () => {
    const urls = storeArtUrls('1030300', {
      appid: 1030300,
      assets: { asset_url_format: 'steam/apps/1030300/${FILENAME}?t=1', library_capsule: 'ab12/library_600x900.jpg', header: 'cd34/header.jpg', header_2x: 'cd34/header_2x.jpg' }
    })
    expect(urls.portrait).toBe('https://shared.steamstatic.com/store_item_assets/steam/apps/1030300/ab12/library_600x900.jpg?t=1')
    expect(urls.wide).toBe('https://shared.steamstatic.com/store_item_assets/steam/apps/1030300/cd34/header_2x.jpg?t=1')
  })

  it('falls back to the plain header, and tries the CDN’s plain paths for a game the store no longer lists', () => {
    expect(storeArtUrls('220', { assets: { asset_url_format: 'steam/apps/220/${FILENAME}', header: 'header.jpg' } })).toEqual({ portrait: undefined, wide: 'https://shared.steamstatic.com/store_item_assets/steam/apps/220/header.jpg' })
    const plain = { portrait: 'https://shared.steamstatic.com/store_item_assets/steam/apps/43160/library_600x900.jpg', wide: 'https://shared.steamstatic.com/store_item_assets/steam/apps/43160/header.jpg' }
    expect(storeArtUrls('43160', undefined)).toEqual(plain)
    expect(storeArtUrls('43160', { success: 2 })).toEqual(plain)
  })
})
