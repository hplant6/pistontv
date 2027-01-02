import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ensurePlexController, PLEX_MAP } from './plexController'

const scratch = async (): Promise<string> => join(await mkdtemp(join(tmpdir(), 'plex-')), 'inputmaps')

describe("Plex's controller map", () => {
  it("matches Steam's pad, and leaves the pads Plex has maps for to those", () => {
    const matcher = new RegExp(`^(?:${PLEX_MAP.idmatcher})$`)
    expect('Microsoft X-Box 360 pad 0').toMatch(matcher)
    expect('Microsoft X-Box 360 pad').toMatch(matcher)
    expect('Xbox One S Controller').not.toMatch(matcher)
    expect('Microsoft Xbox Series S|X Controller').not.toMatch(matcher)
  })

  it('is added before Plex has ever run, and not written over after', async () => {
    const dir = await scratch()
    await ensurePlexController(dir)
    const file = join(dir, 'pistontv-controller.json')
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual(PLEX_MAP)
    await writeFile(file, 'changed by hand')
    await ensurePlexController(dir)
    expect(await readFile(file, 'utf8')).toBe('changed by hand')
  })

  it("stays out of the way of someone's own map", async () => {
    const own = await scratch()
    await mkdir(own, { recursive: true })
    await writeFile(join(own, 'mine.json'), '{"idmatcher": "Microsoft X-Box 360 pad.*"}')
    await ensurePlexController(own)
    expect(await readdir(own)).toEqual(['mine.json'])
  })
})
