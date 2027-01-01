import { spawn } from 'node:child_process'
import { createWriteStream, existsSync, readFileSync } from 'node:fs'
import { chmod, mkdir, rename, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { EmuDeckState } from '../shared/types'
import { toolEnv } from './assistant'
import { checkFile } from './checkedDownload'
import { EMUDECK_SETTINGS, parseEmuDeckSettings } from './library/emudeck'

// EmuDeck for people who haven't got it: pistonTV's setup window fetches EmuDeck's own app from its
// GitHub releases and opens it once pistonTV is in place, as EmuDeck's install script does. What it
// then installs, and where the games go, is chosen in EmuDeck's own window.

const LATEST = 'https://api.github.com/repos/EmuDeck/emudeck-electron/releases/latest'
/** Where EmuDeck's own installer puts it, so it's the same copy however it came. */
export const EMUDECK_APP = join(homedir(), 'Applications', 'EmuDeck.AppImage')

interface Asset {
  name: string
  browser_download_url: string
  digest?: string | null
}

/** Whether EmuDeck has been run through (its games folder is there), only fetched, or neither. Read afresh: it may be open beside us. */
export function emuDeckState(settings = EMUDECK_SETTINGS, appImage = EMUDECK_APP): EmuDeckState {
  for (const file of settings) {
    try {
      const { romsPath } = parseEmuDeckSettings(readFileSync(file, 'utf8'))
      if (romsPath && existsSync(romsPath)) return 'ready'
    } catch {
      // Not this one.
    }
  }
  return existsSync(appImage) ? 'downloaded' : 'none'
}

/** The release's app for a PC, with its SHA-256 as GitHub gives it; null if there's none to check it by. */
export function emuDeckAsset(assets: Asset[]): { url: string; sha256: string } | null {
  const asset = assets.find((a) => /\.AppImage$/i.test(a.name) && !/arm64|aarch64/i.test(a.name))
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(asset?.digest ?? '')?.[1]
  return asset && sha256 && asset.browser_download_url.startsWith('https://github.com/EmuDeck/') ? { url: asset.browser_download_url, sha256 } : null
}

/** Downloads the newest EmuDeck, checks it and puts it in ~/Applications. */
export async function downloadEmuDeck(): Promise<void> {
  const headers = { 'User-Agent': 'pistonTV' }
  const release = await fetch(LATEST, { headers, signal: AbortSignal.timeout(15_000) })
  if (!release.ok) throw new Error(`GitHub answered ${release.status}`)
  const asset = emuDeckAsset(((await release.json()) as { assets?: Asset[] }).assets ?? [])
  if (!asset) throw new Error('its newest version couldn’t be checked')
  const part = `${EMUDECK_APP}.part`
  await mkdir(dirname(EMUDECK_APP), { recursive: true })
  try {
    const res = await fetch(asset.url, { headers })
    if (!res.ok || !res.body) throw new Error(`the download failed (${res.status})`)
    await pipeline(Readable.fromWeb(res.body as import('node:stream/web').ReadableStream), createWriteStream(part))
    await checkFile(part, asset.sha256, 'EmuDeck')
    await chmod(part, 0o755)
    await rename(part, EMUDECK_APP)
  } finally {
    await rm(part, { force: true })
  }
}

/** Opens EmuDeck's window; it stays open when pistonTV's setup closes. */
export function openEmuDeck(appImage = EMUDECK_APP): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(appImage, [], { detached: true, stdio: 'ignore', cwd: homedir(), env: toolEnv() })
    child.on('error', reject)
    child.on('spawn', () => {
      child.unref()
      resolve()
    })
  })
}
