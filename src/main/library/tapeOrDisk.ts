import { zipNames } from './palm'

const TAPE = /\.(ddp|tzx|tap|cas|k7|t64|cdt|uef|wav|csw|p|p81|o)$/i
const DISK = /\.(d64|d71|d80|d81|d82|g64|nib|dsk|atr|xfd|atx|ssd|dsd|adf|st|msa|d88|2d|fdi|trd|scl|do|po|woz|img)$/i

/** What a home computer's game came on, from its file's kind (or what's inside its zip); undefined where that doesn't say (a .prg, a .crt). */
export async function tapeOrDisk(path: string): Promise<'tape' | 'disk' | undefined> {
  const names = /\.zip$/i.test(path) ? ((await zipNames(path).catch(() => undefined)) ?? []) : [path]
  if (names.some((name) => TAPE.test(name))) return 'tape'
  return names.some((name) => DISK.test(name)) ? 'disk' : undefined
}
