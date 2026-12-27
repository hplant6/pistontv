import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const home = mkdtempSync(join(tmpdir(), 'gamecheck-'))
vi.mock('node:os', async (real) => ({ ...(await real<typeof import('node:os')>()), homedir: () => home }))
vi.mock('electron', () => ({ app: { getPath: () => home }, net: {}, nativeImage: {} }))
const { endedBadly, howItWent, launches, noteClosing, noteEnd, noteStart, setTroubleListener, tellingLines } = await import('./launchLog')
const { checkGame, fileTrouble, missingFiles } = await import('./gameCheck')
import type { Config } from './config'

const put = (path: string, text = 'x'): string => {
  mkdirSync(join(home, path, '..'), { recursive: true })
  writeFileSync(join(home, path), text)
  return join(home, path)
}
const roms = join(home, 'Emulation', 'roms')
const retro = '.var/app/org.libretro.RetroArch/config/retroarch'
const config = { romRoot: roms, roms, retroarch: ['/bin/true'] } as unknown as Config

describe('how a launch went', () => {
  const trouble = vi.fn()
  beforeEach(() => trouble.mockClear())
  setTroubleListener(trouble)

  it('keeps what a failed one said, and speaks up', async () => {
    const r = await noteStart('snes:A.sfc', ['flatpak', 'run', 'org.libretro.RetroArch'])
    await noteEnd(r, { code: 1, signal: null }, put('out.log', '\x1b[31m[ERROR] Failed to load content\x1b[0m\n'), undefined, () => 2.14)
    expect(trouble).toHaveBeenCalledOnce()
    expect((await launches()).at(-1)).toMatchObject({ id: 'snes:A.sfc', code: 1, seconds: 2.1, said: '[ERROR] Failed to load content\n' })
    expect(howItWent(r)).toBe('just now, in org.libretro.RetroArch: ended by itself after 2.1 seconds (exit code 1) — it gave up as it started')
  })
  it('says nothing of one that was played, or that they closed', async () => {
    await noteEnd(await noteStart('snes:B', ['x']), { code: 1 }, undefined, undefined, () => 900)
    const closed = await noteStart('snes:C', ['x'])
    noteClosing()
    await noteEnd(closed, { code: null, signal: 'SIGTERM' }, undefined, undefined, () => 3)
    expect(trouble).not.toHaveBeenCalled()
    expect(endedBadly({ id: '', at: 0, command: [], seconds: 20, code: 0 })).toBe(false)
    expect(endedBadly({ id: '', at: 0, command: [], seconds: 20, code: null, signal: 'SIGSEGV' })).toBe(true)
  })
  it('picks the telling lines, each complaint once', () => {
    const noise = Array.from({ length: 200 }, (_, i) => `[INFO] frame ${i} drawn`)
    const lines = tellingLines(['[ERROR] Missing BIOS: syscard3.pce', ...noise, '[WARN] could not sync 1', '[WARN] could not sync 2', `opened ${home}/x`, 'bye'].join('\n'))
    expect(lines).toContain('[ERROR] Missing BIOS: syscard3.pce')
    expect(lines.filter((l) => l.includes('could not sync'))).toHaveLength(1)
    expect(lines).toContain('opened ~/x')
    expect(lines.length).toBeLessThan(8)
  })
})

describe('what stops a game', () => {
  it('knows a file that isn’t what it says', async () => {
    expect(await fileTrouble(put('a.zip', ''))).toContain('empty (0 bytes)')
    expect(await fileTrouble(put('b.zip', '<!DOCTYPE html><html>'))).toContain('web page')
    expect(await fileTrouble(put('c.zip', 'Rar!'))).toContain('isn’t really a .zip')
    expect(await fileTrouble(put('d.zip', 'PK\x03\x04'))).toBeNull()
    expect(await fileTrouble(put('e.sfc', 'anything'))).toBeNull()
    expect(await fileTrouble(join(home, 'gone.sfc'))).toContain('isn’t there')
  })
  it('one of each group will do; another’s capitals won’t', async () => {
    put('sys/exec.bin')
    put('sys/macii.rom')
    expect(await missingFiles(join(home, 'sys'), [['exec.bin'], ['grom.bin']])).toEqual([{ want: ['grom.bin'] }])
    expect(await missingFiles(join(home, 'sys'), [['MacII.ROM']])).toEqual([{ want: ['MacII.ROM'], as: 'macii.rom' }])
  })
  it('a Sega CD game short of a track and the BIOS, then with both', async () => {
    put(`${retro}/cores/genesis_plus_gx_libretro.so`)
    put(`${retro}/retroarch.cfg`, `system_directory = "${home}/Emulation/bios"\n`)
    put('Emulation/roms/segacd/Sonic CD (USA)/Sonic CD (USA).cue', 'FILE "Track 1.bin" BINARY\n  TRACK 01 MODE1/2352\nFILE "Track 2.bin" BINARY\n')
    put('Emulation/roms/segacd/Sonic CD (USA)/Track 1.bin')
    const { loadSegaCdGames } = await import('./library/segacdTab')
    const [game] = await loadSegaCdGames(config)
    expect(game).toBeTruthy()
    const texts = (await checkGame(config, game.id, home)).findings.map((f) => `${f.level}: ${f.text}`)
    expect(texts).toEqual([expect.stringContaining('problem: Part of it is missing: Track 2.bin'), expect.stringContaining('problem: The console’s own file (its BIOS) isn’t there: bios_CD_U.bin, bios_CD_E.bin or bios_CD_J.bin, in ~/Emulation/bios')])
    put('Emulation/roms/segacd/Sonic CD (USA)/Track 2.bin')
    put('Emulation/bios/bios_CD_U.bin')
    expect((await checkGame(config, game.id, home)).findings.map((f) => f.level)).toEqual(['fine'])
  })
  it('a file that’s gone, and an emulator that isn’t there', async () => {
    const { findings } = await checkGame(config, 'snes:Nothing.sfc', home)
    expect(findings.map((f) => f.text).join()).toMatch(/isn’t installed.*isn’t where it was/)
  })
  it('a Steam game’s own records', async () => {
    const steam = join(home, 'steam')
    put('steam/steamapps/libraryfolders.vdf', `"libraryfolders"\n{\n"0"\n{\n"path" "${steam}"\n}\n}`)
    put('steam/steamapps/appmanifest_620.acf', '"AppState"\n{\n"appid" "620"\n"name" "Portal 2"\n"StateFlags" "38"\n"installdir" "Portal 2"\n}')
    mkdirSync(join(steam, 'steamapps', 'common', 'Portal 2'), { recursive: true })
    const of = async (id: string) => (await checkGame({ ...config, steamRoot: steam } as Config, id, home)).findings.map((f) => f.text).join()
    expect(await of('steam:620')).toMatch(/files as missing.*update waiting/)
    expect(await of('steam:400')).toMatch(/isn’t installed/)
  })
})
