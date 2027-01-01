import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {} }))
const { emuDeckAsset, emuDeckState } = await import('./getEmudeck')

it('tells EmuDeck set up from only downloaded, and from not there', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ptv-emudeck-'))
  const settings = [join(dir, 'old.sh'), join(dir, 'settings.sh')]
  const appImage = join(dir, 'EmuDeck.AppImage')
  expect(emuDeckState(settings, appImage)).toBe('none')
  writeFileSync(appImage, '')
  expect(emuDeckState(settings, appImage)).toBe('downloaded')
  // Opened but not finished: its settings name a folder that isn't made yet.
  writeFileSync(settings[1], `romsPath="${dir}/Emulation/roms"\n`)
  expect(emuDeckState(settings, appImage)).toBe('downloaded')
  mkdirSync(join(dir, 'Emulation', 'roms'), { recursive: true })
  expect(emuDeckState(settings, appImage)).toBe('ready')
})

it('takes the PC app from EmuDeck’s release, and only with a checksum', () => {
  const digest = `sha256:${'a'.repeat(64)}`
  const asset = (name: string, more = {}) => ({ name, browser_download_url: `https://github.com/EmuDeck/emudeck-electron/releases/download/v2/${name}`, digest, ...more })
  expect(emuDeckAsset([asset('EmuDeck-2-arm64.AppImage'), asset('EmuDeck-2.exe'), asset('EmuDeck-2-x86_64.AppImage')])?.url).toMatch(/x86_64\.AppImage$/)
  expect(emuDeckAsset([asset('EmuDeck-2-arm64.AppImage')])).toBeNull()
  expect(emuDeckAsset([asset('EmuDeck-2.AppImage', { digest: null })])).toBeNull()
  expect(emuDeckAsset([asset('EmuDeck-2.AppImage', { browser_download_url: 'https://example.com/EmuDeck-2.AppImage' })])).toBeNull()
})
