import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Config } from '../config'
import { discContent, type DiscGame } from './discs'
import { BLUEMSX_CORE, CORES, RETROARCH } from './emulators'

/** RetroArch (Flatpak) with the blueMSX core, full-screen. It wants blueMSX's Machines and Databases folders in RetroArch's system folder. */
export async function blueMsxCommand(config: Config, game: DiscGame): Promise<{ command: string; args: string[] }> {
  const [command, ...args] = config.retroarch ?? RETROARCH
  // A game's disks go in as a list, to swap between; blueMSX can't open zipped ones from a list, so of those the first.
  const zipped = game.discs.some((disc) => /\.(zip|7z)$/i.test(disc))
  return { command, args: [...args, '-L', config.blueMsxCore ?? BLUEMSX_CORE, '-f', zipped ? game.path : await discContent(game)] }
}

/**
 * blueMSX starts every game on an MSX2+ unless told otherwise, where turbo R games don't run. RetroArch keeps a core's
 * options by the games' folder too: this gives roms/msxturbor its own, once; options already there are the player's.
 */
export async function setTurboRMachine(retroarchDir = dirname(CORES)): Promise<void> {
  const file = join(retroarchDir, 'config', 'blueMSX', 'msxturbor.opt')
  if (!existsSync(retroarchDir) || existsSync(file)) return
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, 'bluemsx_msxtype = "MSXturboR"\n')
}
