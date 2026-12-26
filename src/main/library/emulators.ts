import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { ConsoleTab } from '../../shared/types'
import type { Config } from '../config'
import { romRoot } from './emudeck'

// Where each console tab's emulator is (EmuDeck's places unless set in config), and
// whether it's there: a tab whose emulator isn't installed is left out of the nav.

export const ryujinxPath = (config: Config): string =>
  config.ryujinx ?? join(homedir(), 'Applications', 'publish', 'Ryujinx.sh')

export const rpcs3Path = (config: Config): string => config.rpcs3 ?? join(homedir(), 'Applications', 'rpcs3.AppImage')
export const pcsx2Path = (config: Config): string => config.pcsx2 ?? join(homedir(), 'Applications', 'pcsx2-Qt.AppImage')
export const cemuPath = (config: Config): string => config.cemu ?? join(homedir(), 'Applications', 'Cemu.AppImage')
export const duckstationPath = (config: Config): string => config.duckstation ?? join(homedir(), 'Applications', 'DuckStation.AppImage')

// The Switch 2 emulators there are so far (2026-12), all made from Eden, by their AppImages' names.
const SWITCH2_EMULATORS = /^(eglantine|eden[-_. ]?nx2|lichii).*\.appimage$/i

/** The Switch 2's emulator: set in config, else the first known one's AppImage in `folder`; undefined with none there. */
export function switch2Path(config: Config, folder = join(homedir(), 'Applications')): string | undefined {
  if (config.switch2) return config.switch2
  if (!existsSync(folder)) return undefined
  const name = readdirSync(folder).sort().find((file) => SWITCH2_EMULATORS.test(file))
  return name && join(folder, name)
}

/** PICO-8 itself (Lexaloffle's, for sale): set in config, else in one of the folders ES-DE looks in; undefined where it isn't. */
export function pico8Path(config: Config, home = homedir()): string | undefined {
  if (config.pico8) return config.pico8
  return [['Applications'], ['.local', 'share', 'applications'], ['.local', 'bin'], ['bin']].map((dir) => join(home, ...dir, 'pico-8', 'pico8')).find((path) => existsSync(path))
}

/** ShadPS4 (PS4): set in config, else the AppImage EmuDeck installs (its Qt build, under either name it has used). */
export function shadps4Path(config: Config): string {
  if (config.shadps4) return config.shadps4
  const candidates = ['Shadps4-qt.AppImage', 'shadps4-qt.AppImage', 'Shadps4.AppImage', 'shadps4.AppImage'].map((name) => join(homedir(), 'Applications', name))
  return candidates.find((path) => existsSync(path)) ?? candidates[0]
}

/** Vita3K (PS Vita): set in config, else where EmuDeck unpacks it (~/Applications/Vita3K/Vita3K), else an AppImage. */
export function vita3kPath(config: Config): string {
  if (config.vita3k) return config.vita3k
  const candidates = [join(homedir(), 'Applications', 'Vita3K', 'Vita3K'), join(homedir(), 'Applications', 'Vita3K.AppImage'), join(homedir(), 'Applications', 'Vita3K-x86_64.AppImage')]
  return candidates.find((path) => existsSync(path)) ?? candidates[0]
}

export const xeniaPath = (config: Config): string => config.xenia ?? join(romRoot(config), 'xbox360', 'xenia_canary.exe')

// Same as recents.ts's steamRoot; repeated so this module stays free of the tab modules.
export const steamDir = (config: Config): string =>
  config.steamRoot ?? process.env.STEAMTV_STEAM_ROOT ?? join(homedir(), '.local', 'share', 'Steam')

export const protonPath = (config: Config): string =>
  config.proton ?? join(steamDir(config), 'steamapps', 'common', 'Proton - Experimental', 'proton')

/** Model 2 Emulator's Windows exe: set in config, else the one EmuDeck unpacks into roms/model2 (multi-CPU build first). */
export function model2Path(config: Config): string {
  if (config.model2) return config.model2
  const dir = join(romRoot(config), 'model2')
  const names = ['emulator_multicpu.exe', 'EMULATOR_MULTICPU.EXE', 'emulator.exe', 'EMULATOR.EXE']
  return names.map((name) => join(dir, name)).find((path) => existsSync(path)) ?? join(dir, names[0])
}

export const model2Installed = (config: Config): boolean => existsSync(model2Path(config)) && existsSync(protonPath(config))

export const DOLPHIN = ['flatpak', 'run', 'org.DolphinEmu.dolphin-emu']
export const XEMU = ['flatpak', 'run', 'app.xemu.xemu']
export const RETROARCH = ['flatpak', 'run', 'org.libretro.RetroArch']
export const SUPERMODEL = ['flatpak', 'run', 'com.supermodel3.Supermodel']
export const MELONDS = ['flatpak', 'run', 'net.kuribo64.melonDS']
export const ARES = ['flatpak', 'run', 'dev.ares.ares']
export const PPSSPP = ['flatpak', 'run', 'org.ppsspp.PPSSPP']
export const RUFFLE = ['flatpak', 'run', 'rs.ruffle.Ruffle']
export const CORES = join(homedir(), '.var', 'app', 'org.libretro.RetroArch', 'config', 'retroarch', 'cores')
export const FLYCAST_CORE = join(CORES, 'flycast_libretro.so')
export const MUPEN64_CORE = join(CORES, 'mupen64plus_next_libretro.so')
export const KRONOS_CORE = join(CORES, 'kronos_libretro.so')
export const MESEN_CORE = join(CORES, 'mesen_libretro.so')
export const SNES9X_CORE = join(CORES, 'snes9x_libretro.so')
export const GENESIS_PLUS_GX_CORE = join(CORES, 'genesis_plus_gx_libretro.so')
export const NEOCD_CORE = join(CORES, 'neocd_libretro.so')
export const PCFX_CORE = join(CORES, 'mednafen_pcfx_libretro.so')
export const OPERA_CORE = join(CORES, 'opera_libretro.so')
export const PUAE_CORE = join(CORES, 'puae_libretro.so')
export const VECX_CORE = join(CORES, 'vecx_libretro.so')
export const VICE_CORE = join(CORES, 'vice_x64sc_libretro.so')
export const DOSBOX_CORE = join(CORES, 'dosbox_pure_libretro.so')
export const PICODRIVE_CORE = join(CORES, 'picodrive_libretro.so')
/** RetroArch cores for the Atari Lynx tab, best first (Handy is EmuDeck's; Beetle Lynx too). */
export const LYNX_CORES = ['handy', 'mednafen_lynx'].map((core) => join(CORES, `${core}_libretro.so`))

/** The Lynx tab's core: set in config, else the first of LYNX_CORES installed. */
export function lynxCoreFile(config: Config): string {
  return config.lynxCore ?? LYNX_CORES.find((file) => existsSync(file)) ?? LYNX_CORES[0]
}

/** RetroArch cores for the TurboGrafx-16 tab, best first (Beetle PCE, else Beetle PCE Fast). */
export const PCE_CORES = ['mednafen_pce', 'mednafen_pce_fast'].map((core) => join(CORES, `${core}_libretro.so`))

/** The TurboGrafx-16 tab's core: set in config, else the first of PCE_CORES installed. */
export function pceCoreFile(config: Config): string {
  return config.pceCore ?? PCE_CORES.find((file) => existsSync(file)) ?? PCE_CORES[0]
}

export const SGX_CORE = join(CORES, 'mednafen_supergrafx_libretro.so')

/** The SuperGrafx tab's core: Beetle SuperGrafx, else Beetle PCE, which plays them too (the fast one doesn't). */
export function sgxCoreFile(config: Config): string {
  return config.sgxCore ?? [SGX_CORE, PCE_CORES[0]].find((file) => existsSync(file)) ?? SGX_CORE
}

export const VIRTUALJAGUAR_CORE = join(CORES, 'virtualjaguar_libretro.so')

/** BigPEmu (Atari Jaguar), if installed: set in config, else where EmuDeck unpacks its Linux build. */
export function jaguarEmulator(config: Config): string | undefined {
  if (config.bigpemu) return config.bigpemu
  return ['bigpemu', 'BigPEmu'].map((name) => join(homedir(), 'Applications', 'BigPEmu', name)).find((path) => existsSync(path))
}

/** The first of `names` in one of `folders` under ~/Applications, else the first of all. */
const application = (folders: string[], names: string[]): string => {
  const candidates = folders.flatMap((folder) => names.map((name) => join(homedir(), 'Applications', folder, name)))
  return candidates.find((path) => existsSync(path)) ?? candidates[0]
}

/** Hypseus Singe (the arcade's LaserDisc games): set in config, else its Linux build unpacked in ~/Applications/hypseus-singe. */
export const hypseusPath = (config: Config): string => config.hypseus ?? application(['hypseus-singe', ''], ['hypseus.bin', 'Hypseus_Singe-x86_64.AppImage'])

/** Visual Pinball: set in config, else its Linux build unpacked in ~/Applications/VPinballX. */
export const vpinballPath = (config: Config): string => config.vpinball ?? application(['VPinballX'], ['VPinballX_BGFX', 'VPinballX_GL'])

/** RetroArch cores for the CD-i tab, best first. */
export const CDI_CORES = ['same_cdi', 'cdi2015'].map((core) => join(CORES, `${core}_libretro.so`))

/** The CD-i tab's core: set in config, else the first of CDI_CORES installed. */
export function cdiCoreFile(config: Config): string {
  return config.cdiCore ?? CDI_CORES.find((file) => existsSync(file)) ?? CDI_CORES[0]
}

export const BLUEMSX_CORE = join(CORES, 'bluemsx_libretro.so')
export const PX68K_CORE = join(CORES, 'px68k_libretro.so')
export const GEARTOWNS_CORE = join(CORES, 'geartowns_libretro.so')
export const QUASI88_CORE = join(CORES, 'quasi88_libretro.so')
export const NP2KAI_CORE = join(CORES, 'np2kai_libretro.so')
export const APPLEWIN_CORE = join(CORES, 'applewin_libretro.so')
export const FUSE_CORE = join(CORES, 'fuse_libretro.so')
export const MINIVMAC_CORE = join(CORES, 'minivmac_libretro.so')
export const HATARI_CORE = join(CORES, 'hatari_libretro.so')
export const ARDUOUS_CORE = join(CORES, 'arduous_libretro.so')
export const ARDENS_CORE = join(CORES, 'ardens_libretro.so')
export const XVIC_CORE = join(CORES, 'vice_xvic_libretro.so')
export const XPLUS4_CORE = join(CORES, 'vice_xplus4_libretro.so')
export const XPET_CORE = join(CORES, 'vice_xpet_libretro.so')
export const B2_CORE = join(CORES, 'b2_libretro.so')
export const MU_CORE = join(CORES, 'mu_libretro.so')
export const JOLLYCV_CORE = join(CORES, 'jollycv_libretro.so')
export const VEMULATOR_CORE = join(CORES, 'vemulator_libretro.so')
export const EIGHTYONE_CORE = join(CORES, '81_libretro.so')
export const THEODORE_CORE = join(CORES, 'theodore_libretro.so')
export const A5200_CORE = join(CORES, 'a5200_libretro.so')
export const FREECHAF_CORE = join(CORES, 'freechaf_libretro.so')
export const TIC80_CORE = join(CORES, 'tic80_libretro.so')
export const X1_CORE = join(CORES, 'x1_libretro.so')
export const ATARI800_CORE = join(CORES, 'atari800_libretro.so')

export const FREEINTV_CORE = join(CORES, 'freeintv_libretro.so')
export const O2EM_CORE = join(CORES, 'o2em_libretro.so')
export const GW_CORE = join(CORES, 'gw_libretro.so')
export const POKEMINI_CORE = join(CORES, 'pokemini_libretro.so')
export const SAMEDUCK_CORE = join(CORES, 'sameduck_libretro.so')
export const POTATOR_CORE = join(CORES, 'potator_libretro.so')

/** RetroArch cores for the ColecoVision tab, best first. */
export const COLECO_CORES = ['gearcoleco', 'bluemsx'].map((core) => join(CORES, `${core}_libretro.so`))

/** The ColecoVision tab's core: set in config, else the first of COLECO_CORES installed. */
export function colecoCoreFile(config: Config): string {
  return config.colecoCore ?? COLECO_CORES.find((file) => existsSync(file)) ?? COLECO_CORES[0]
}

/** EKA2L1 (N-Gage): set in config, else its AppImage in ~/Applications, under any of its names; EKA2L1's own name if none is there. */
export function eka2l1Path(config: Config): string {
  if (config.eka2l1) return config.eka2l1
  const candidates = ['EKA2L1-Linux-x86_64.AppImage', 'EKA2L1-x86_64.AppImage', 'EKA2L1.AppImage', 'eka2l1.AppImage'].map((name) => join(homedir(), 'Applications', name))
  return candidates.find((path) => existsSync(path)) ?? candidates[0]
}

export const PROSYSTEM_CORE = join(CORES, 'prosystem_libretro.so')
export const RETRO8_CORE = join(CORES, 'retro8_libretro.so')
export const WASM4_CORE = join(CORES, 'wasm4_libretro.so')
export const STELLA_CORE = join(CORES, 'stella_libretro.so')
export const BEETLE_VB_CORE = join(CORES, 'mednafen_vb_libretro.so')
export const BEETLE_NGP_CORE = join(CORES, 'mednafen_ngp_libretro.so')
export const BEETLE_WSWAN_CORE = join(CORES, 'mednafen_wswan_libretro.so')
export const CAP32_CORE = join(CORES, 'cap32_libretro.so')
export const MGBA_CORE = join(CORES, 'mgba_libretro.so')
/** RetroArch cores for the Game Boy tab, best first (EmuDeck installs Gambatte; SameBoy and mGBA run both models too). */
export const GAMEBOY_CORES = ['gambatte', 'sameboy', 'mgba'].map((core) => join(CORES, `${core}_libretro.so`))

/** The Game Boy tab's core: set in config, else the first of GAMEBOY_CORES installed. */
export function gameBoyCoreFile(config: Config): string {
  return config.gameboyCore ?? GAMEBOY_CORES.find((file) => existsSync(file)) ?? GAMEBOY_CORES[0]
}

/** The RetroArch cores the Arcade tab uses by default, by board family. */
export type ArcadeCore = 'flycast' | 'fbneo' | 'mame'

/** A RetroArch core's file, by its name (`mame2003_plus` → cores/mame2003_plus_libretro.so). */
export function arcadeCoreFile(config: Config, core: string): string {
  const configured = config.arcadeCores?.[core as ArcadeCore] ?? (core === 'flycast' ? config.flycastCore : undefined)
  return configured ?? join(CORES, `${core}_libretro.so`)
}

/** A Flatpak app installed for this user or system-wide. */
export function flatpakInstalled(id: string): boolean {
  return [join(homedir(), '.local', 'share', 'flatpak', 'app', id), join('/var/lib/flatpak/app', id)].some((dir) => existsSync(dir))
}

export const supermodelInstalled = (config: Config): boolean => canRun(config.supermodel ?? SUPERMODEL)

/**
 * The 3DS emulator: set in config, else Azahar as EmuDeck installs it (an AppImage in ~/Applications), else
 * the Lime3DS or Citra it replaced, AppImage or Flatpak; Azahar's AppImage path if none is found.
 */
export function n3dsEmulator(config: Config): string[] {
  if (config.azahar) return config.azahar
  const apps = ['azahar.AppImage', 'Azahar.AppImage', 'azahar-qt.AppImage', 'lime3ds.AppImage', 'lime3ds-gui.AppImage', 'citra-qt.AppImage'].map((name) => join(homedir(), 'Applications', name))
  const appImage = apps.find((path) => existsSync(path))
  if (appImage) return [appImage]
  const flatpak = ['org.azahar_emu.Azahar', 'io.github.lime3ds.Lime3DS', 'org.citra_emu.citra'].find((id) => flatpakInstalled(id))
  return flatpak ? ['flatpak', 'run', flatpak] : [apps[0]]
}

/** Whether a command would start: a `flatpak run <id>` needs the app installed; a path needs to exist. */
function canRun(command: string[]): boolean {
  if (command[0] === 'flatpak') {
    const id = command[command.indexOf('run') + 1]
    return !!id && flatpakInstalled(id)
  }
  // A bare name is looked up on PATH at launch; trust it.
  return !command[0].includes('/') || existsSync(command[0])
}

/** Whether the emulator a console tab launches is installed (Steam's tab: whether Steam is). */
export function emulatorInstalled(config: Config, tab: ConsoleTab): boolean {
  switch (tab) {
    case 'switch':
      return existsSync(ryujinxPath(config))
    case 'ps3':
      return existsSync(rpcs3Path(config))
    case 'ps2':
      return existsSync(pcsx2Path(config))
    case 'ps4':
      return existsSync(shadps4Path(config))
    case 'psvita':
      return existsSync(vita3kPath(config))
    case 'psx':
      return existsSync(duckstationPath(config))
    case 'psp':
      return canRun(config.ppsspp ?? PPSSPP)
    case 'xbox':
      return canRun(config.xemu ?? XEMU)
    case 'xbox360':
      return existsSync(xeniaPath(config)) && existsSync(protonPath(config))
    case 'gamecube':
    case 'wii':
      return canRun(config.dolphin ?? DOLPHIN)
    case 'wiiu':
      return existsSync(cemuPath(config))
    case 'dreamcast':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.flycastCore ?? FLYCAST_CORE)
    case 'n64':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.mupen64Core ?? MUPEN64_CORE)
    case 'saturn':
    case 'saturnjp':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.kronosCore ?? KRONOS_CORE)
    case 'nes':
    case 'famicom':
    case 'fds':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.mesenCore ?? MESEN_CORE)
    case 'snes':
    case 'sfc':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.snes9xCore ?? SNES9X_CORE)
    case 'genesis':
    case 'megadrive':
    case 'megadrivejp':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.genesisPlusGxCore ?? GENESIS_PLUS_GX_CORE)
    case 'sega32x':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.picodriveCore ?? PICODRIVE_CORE)
    case 'tg16':
    case 'pcengine':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(pceCoreFile(config))
    case 'supergrafx':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(sgxCoreFile(config))
    case 'sg-1000':
    case 'mastersystem':
    case 'segacd':
    case 'gamegear':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.genesisPlusGxCore ?? GENESIS_PLUS_GX_CORE)
    case 'n3ds':
      return canRun(n3dsEmulator(config))
    case 'jaguar':
      return !!jaguarEmulator(config) || (canRun(config.retroarch ?? RETROARCH) && existsSync(config.virtualJaguarCore ?? VIRTUALJAGUAR_CORE))
    case 'ngage':
      return existsSync(eka2l1Path(config))
    case 'cdimono1':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(cdiCoreFile(config))
    case 'msx1':
    case 'msx2':
    case 'msxturbor':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.blueMsxCore ?? BLUEMSX_CORE)
    case 'x68000':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.px68kCore ?? PX68K_CORE)
    case 'fmtowns':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.geartownsCore ?? GEARTOWNS_CORE)
    case 'pc88':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.quasi88Core ?? QUASI88_CORE)
    case 'pc98':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.np2kaiCore ?? NP2KAI_CORE)
    case 'apple2':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.appleWinCore ?? APPLEWIN_CORE)
    case 'zxspectrum':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.fuseCore ?? FUSE_CORE)
    case 'apple2gs':
    case 'gamecom':
    case 'pv1000':
    case 'supracan':
    case 'arcadia':
    case 'scv':
    case 'archimedes':
    case 'gamate':
    case 'gmaster':
    case 'trs-80':
    case 'astrocde':
    case 'vsmile':
    case 'ti99':
    case 'dragon32':
    case 'pocketstation':
    case 'adam':
    case 'oric':
    case 'atom':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(arcadeCoreFile(config, 'mame'))
    case 'macintosh':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.miniVmacCore ?? MINIVMAC_CORE)
    case 'atarist':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.hatariCore ?? HATARI_CORE)
    case 'arduboy':
      return canRun(config.retroarch ?? RETROARCH) && (existsSync(config.arduousCore ?? ARDUOUS_CORE) || existsSync(config.ardensCore ?? ARDENS_CORE))
    case 'plus4':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.xplus4Core ?? XPLUS4_CORE)
    case 'vic20':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.xvicCore ?? XVIC_CORE)
    case 'pet':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.xpetCore ?? XPET_CORE)
    case 'bbcmicro':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.b2Core ?? B2_CORE)
    case 'flash':
      return canRun(config.ruffle ?? RUFFLE)
    case 'symbian':
      return existsSync(eka2l1Path(config))
    case 'crvision':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.jollyCvCore ?? JOLLYCV_CORE)
    case 'vmu':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.vemulatorCore ?? VEMULATOR_CORE)
    case 'zx81':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.eightyOneCore ?? EIGHTYONE_CORE)
    case 'moto':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.theodoreCore ?? THEODORE_CORE)
    case 'palm':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.muCore ?? MU_CORE)
    case 'atari5200':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.a5200Core ?? A5200_CORE)
    case 'tic80':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.tic80Core ?? TIC80_CORE)
    case 'atarijaguarcd':
      return !!jaguarEmulator(config)
    case 'laserdisc':
      return existsSync(hypseusPath(config))
    case 'vpinball':
      return existsSync(vpinballPath(config))
    case 'type-x':
      return existsSync(protonPath(config))
    case 'channelf':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.freeChafCore ?? FREECHAF_CORE)
    case 'laseractive':
      return canRun(config.ares ?? ARES)
    case 'x1':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.x1Core ?? X1_CORE)
    case 'atari800':
    case 'atarixe':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.atari800Core ?? ATARI800_CORE)
    case 'intellivision':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.intellivisionCore ?? FREEINTV_CORE)
    case 'odyssey2':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.odyssey2Core ?? O2EM_CORE)
    case 'gameandwatch':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.gameandwatchCore ?? GW_CORE)
    case 'pokemini':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.pokeminiCore ?? POKEMINI_CORE)
    case 'megaduck':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.megaduckCore ?? SAMEDUCK_CORE)
    case 'supervision':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.supervisionCore ?? POTATOR_CORE)
    case 'colecovision':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(colecoCoreFile(config))
    case 'atari7800':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.prosystemCore ?? PROSYSTEM_CORE)
    case 'pico8':
      return !!pico8Path(config) || (canRun(config.retroarch ?? RETROARCH) && existsSync(config.retro8Core ?? RETRO8_CORE))
    case 'wasm4':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.wasm4Core ?? WASM4_CORE)
    case 'atari2600':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.stellaCore ?? STELLA_CORE)
    case 'virtualboy':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.beetleVbCore ?? BEETLE_VB_CORE)
    case 'wonderswancolor':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.beetleWswanCore ?? BEETLE_WSWAN_CORE)
    case 'gx4000':
    case 'amstradcpc':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.cap32Core ?? CAP32_CORE)
    case 'switch2':
      return existsSync(switch2Path(config) ?? '')
    case 'ngp':
    case 'ngpc':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.beetleNgpCore ?? BEETLE_NGP_CORE)
    case 'nds':
      return canRun(config.melonds ?? MELONDS)
    case 'lynx':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(lynxCoreFile(config))
    case 'gba':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.mgbaCore ?? MGBA_CORE)
    case 'gb':
    case 'gbc':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(gameBoyCoreFile(config))
    case 'pcfx':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.pcfxCore ?? PCFX_CORE)
    case '3do':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.operaCore ?? OPERA_CORE)
    case 'amiga':
    case 'amigacd32':
    case 'cdtv':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.puaeCore ?? PUAE_CORE)
    case 'vectrex':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.vecxCore ?? VECX_CORE)
    case 'c64':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.viceCore ?? VICE_CORE)
    case 'dos':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.dosboxCore ?? DOSBOX_CORE)
    case 'neogeocd':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(config.neocdCore ?? NEOCD_CORE)
    case 'neogeo':
      return canRun(config.retroarch ?? RETROARCH) && (['fbneo', 'mame'] as const).some((core) => existsSync(arcadeCoreFile(config, core)))
    case 'model2':
      return model2Installed(config)
    case 'model3':
      return supermodelInstalled(config)
    case 'atomiswave':
    case 'naomi':
    case 'naomi2':
      return canRun(config.retroarch ?? RETROARCH) && (['flycast', 'mame'] as const).some((core) => existsSync(arcadeCoreFile(config, core)))
    case 'stv':
      return canRun(config.retroarch ?? RETROARCH) && existsSync(arcadeCoreFile(config, 'mame'))
    case 'cps1':
    case 'cps2':
    case 'cps3':
    case 'mame':
      return canRun(config.retroarch ?? RETROARCH) && (['fbneo', 'mame'] as const).some((core) => existsSync(arcadeCoreFile(config, core)))
    case 'arcade':
      return (
        (canRun(config.retroarch ?? RETROARCH) && (['flycast', 'fbneo', 'mame'] as const).some((core) => existsSync(arcadeCoreFile(config, core)))) ||
        model2Installed(config) ||
        supermodelInstalled(config)
      )
  }
}
