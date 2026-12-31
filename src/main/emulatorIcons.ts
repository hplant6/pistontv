import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { copyFile, lstat, mkdir, mkdtemp, open, readlink, rm, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, normalize } from 'node:path'
import type { Config } from './config'
import { artUrl } from './library/art'
import { duckstationPath, n3dsEmulator, pcsx2Path, rpcs3Path, shadps4Path } from './library/emulators'
import { ART_CACHE } from './library/steamgriddb'

// Emulator icons for the card footers, for the emulators whose icons don't ship with pistonTV
// (most are GPL, which pistonTV's own licence can't carry; DuckStation's is non-commercial). Each
// is taken from the user's own install instead: the Flatpak's exported icon, else the one inside
// the AppImage, else EmuDeck's copy, and kept in the art cache. Platforms whose emulator has a
// bundled icon (fixtures/home.json platformLogos) keep that one.

const ICON_CACHE = join(ART_CACHE, 'emulator-icons')

interface IconSource {
  /** The platforms whose games this emulator opens (their cards show its icon). */
  platforms: string[]
  flatpak?: string
  appImage?: (config: Config) => string
  /** EmuDeck's icon files for it, under ~/.config/EmuDeck/backend. */
  emudeck?: string[]
}

const SOURCES: Record<string, IconSource> = {
  ryujinx: {
    platforms: ['switch'],
    emudeck: ['icons/Ryujinx.png', 'configs/steam-input/Icons/EmuDeck_Ryujinx.png']
  },
  pcsx2: {
    platforms: ['ps2'],
    appImage: pcsx2Path,
    emudeck: ['icons/pcsx2-Qt.png', 'configs/steam-input/Icons/EmuDeck_PCSX2.png']
  },
  ppsspp: {
    platforms: ['psp'],
    flatpak: 'org.ppsspp.PPSSPP',
    emudeck: ['icons/PPSSPP.png', 'configs/steam-input/Icons/EmuDeck_PPSSPP.png']
  },
  rpcs3: {
    platforms: ['ps3'],
    appImage: rpcs3Path,
    emudeck: ['configs/steam-input/Icons/EmuDeck_RPCS3.png']
  },
  xemu: {
    platforms: ['xbox'],
    flatpak: 'app.xemu.xemu',
    emudeck: ['icons/Xemu-Emu.png', 'configs/steam-input/Icons/EmuDeck_xemu.png']
  },
  xenia: {
    platforms: ['xbox360'],
    emudeck: ['icons/Xenia.png', 'configs/steam-input/Icons/EmuDeck_xenia.png']
  },
  dolphin: {
    platforms: ['gamecube', 'wii'],
    flatpak: 'org.DolphinEmu.dolphin-emu',
    emudeck: ['icons/Dolphin.png', 'configs/steam-input/Icons/EmuDeck_Dolphin.png']
  },
  duckstation: {
    platforms: ['psx'],
    flatpak: 'org.duckstation.DuckStation',
    appImage: duckstationPath,
    emudeck: ['icons/DuckStation.png', 'configs/steam-input/Icons/EmuDeck_DuckStation.png']
  },
  melonds: {
    platforms: ['nds'],
    flatpak: 'net.kuribo64.melonDS',
    emudeck: ['icons/melonDS.png', 'configs/steam-input/Icons/EmuDeck_melonDS.png']
  },
  ares: {
    platforms: ['laseractive'],
    flatpak: 'dev.ares.ares',
    emudeck: ['icons/ares.png', 'configs/steam-input/Icons/EmuDeck_ares.png']
  },
  azahar: {
    platforms: ['n3ds'],
    flatpak: 'org.azahar_emu.Azahar',
    appImage: (config) => n3dsEmulator(config)[0],
    emudeck: ['icons/Azahar.png', 'icons/Lime3DS.png', 'configs/steam-input/Icons/EmuDeck_Azahar.png']
  },
  shadps4: {
    platforms: ['ps4'],
    appImage: shadps4Path,
    emudeck: ['icons/ShadPS4.png', 'icons/shadPS4.png', 'configs/steam-input/Icons/EmuDeck_ShadPS4.png']
  }
}

const FLATPAK_ICONS = ['/var/lib/flatpak/exports/share/icons/hicolor', join(homedir(), '.local', 'share', 'flatpak', 'exports', 'share', 'icons', 'hicolor')]
const SIZES = ['512x512', '256x256', '128x128', '64x64']

const isFile = (path: string): Promise<boolean> => stat(path).then((s) => s.isFile(), () => false)

async function flatpakIcon(appId: string): Promise<string | null> {
  for (const root of FLATPAK_ICONS)
    for (const size of SIZES) {
      const path = join(root, size, 'apps', `${appId}.png`)
      if (await isFile(path)) return path
    }
  return null
}

/** A PNG by its first bytes: some AppImages' icon is an SVG (RPCS3's), which wouldn't show from a .png file. */
export async function isPng(path: string): Promise<boolean> {
  const file = await open(path)
  try {
    const { buffer } = await file.read(Buffer.alloc(8), 0, 8, 0)
    return buffer.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  } finally {
    await file.close()
  }
}

/** Pulls `inner` out of the AppImage into `dir` (squashfs-root/…); it runs the AppImage only to extract, never the app. */
function extract(appImage: string, dir: string, inner: string): Promise<void> {
  return new Promise((resolve) => execFile(appImage, ['--appimage-extract', inner], { cwd: dir, timeout: 30_000 }, () => resolve()))
}

/** The AppImage's own icon: .DirIcon, following its links (each extracted in turn) to the image itself. */
async function appImageIcon(appImage: string, into: string): Promise<boolean> {
  if (!(await isFile(appImage))) return false
  const dir = await mkdtemp(join(ICON_CACHE, '.extract-'))
  try {
    let inner = '.DirIcon'
    for (let hop = 0; hop < 4; hop++) {
      await extract(appImage, dir, inner)
      const path = join(dir, 'squashfs-root', inner)
      const info = await lstat(path).catch(() => null)
      if (!info) return false
      if (info.isFile()) {
        if (!(await isPng(path))) return false
        await copyFile(path, into)
        return true
      }
      if (!info.isSymbolicLink()) return false
      // A link inside the image: extract what it points at next (never outside the image).
      const target = normalize(join(dirname(inner), await readlink(path)))
      if (target.startsWith('..') || target.startsWith('/')) return false
      inner = target
    }
    return false
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function findIcon(config: Config, id: string, source: IconSource): Promise<string | null> {
  const cached = join(ICON_CACHE, `${id}.png`)
  if (await isFile(cached)) return cached
  await mkdir(ICON_CACHE, { recursive: true })
  const fromFlatpak = source.flatpak ? await flatpakIcon(source.flatpak) : null
  if (fromFlatpak) {
    await copyFile(fromFlatpak, cached)
    return cached
  }
  if (source.appImage && (await appImageIcon(source.appImage(config), cached))) return cached
  for (const file of source.emudeck ?? []) {
    const path = join(homedir(), '.config', 'EmuDeck', 'backend', file)
    if (existsSync(path)) {
      await copyFile(path, cached)
      return cached
    }
  }
  return null
}

/** Footer icons, by platform, for the emulators that are installed but have no icon bundled. */
export async function emulatorIcons(config: Config): Promise<Record<string, string>> {
  const found: Record<string, string> = {}
  for (const [id, source] of Object.entries(SOURCES)) {
    const icon = await findIcon(config, id, source).catch(() => null)
    if (icon) for (const platform of source.platforms) found[platform] = artUrl(icon)
  }
  return found
}
