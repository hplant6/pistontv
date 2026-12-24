import type { Config } from '../config'
import { discContent, type DiscGame } from './discs'
import { GEARTOWNS_CORE, RETROARCH } from './emulators'

/**
 * RetroArch (Flatpak) with the Geartowns core, full-screen. It wants the FM Towns' four ROMs (FMT_SYS, FMT_DOS, FMT_FNT
 * and FMT_DIC.ROM, or MAME's fmtowns.zip) in RetroArch's system/geartowns folder.
 */
export async function geartownsCommand(config: Config, game: DiscGame): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  return { command, args: [...args, '-L', config.geartownsCore ?? GEARTOWNS_CORE, '-f', await discContent(game)] }
}
