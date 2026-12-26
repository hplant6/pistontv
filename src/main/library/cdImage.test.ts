import { mkdtemp, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { isCdImage } from './cdImage'

it('tells a PlayStation 2 game’s CD from a DVD', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'steamtv-cd-'))
  const make = async (name: string, head: Buffer, size: number): Promise<string> => {
    const path = join(dir, name)
    await writeFile(path, head)
    await truncate(path, size)
    return path
  }
  const chd = (unit: number): Buffer => {
    const head = Buffer.alloc(64)
    head.write('MComprHD', 'latin1')
    head.writeUInt32BE(5, 12)
    head.writeUInt32BE(unit, 60)
    return head
  }
  expect(await isCdImage(await make('cd.iso', Buffer.alloc(8), 600 * 1024 ** 2))).toBe(true)
  expect(await isCdImage(await make('dvd.iso', Buffer.alloc(8), 2 * 1024 ** 3))).toBe(false)
  expect(await isCdImage(await make('cd.chd', chd(2448), 4096))).toBe(true)
  expect(await isCdImage(await make('dvd.chd', chd(2048), 4096))).toBe(false)
  expect(await isCdImage(await make('empty.iso', Buffer.alloc(0), 0))).toBe(false)
  expect(await isCdImage(join(dir, 'none.iso'))).toBe(false)
})
