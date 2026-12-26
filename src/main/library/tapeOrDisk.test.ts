import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { tapeOrDisk } from './tapeOrDisk'

/** A zip's end is all that's read: its list of names. */
function zipOf(name: string): Buffer {
  const entry = Buffer.alloc(46 + name.length)
  entry.writeUInt32LE(0x02014b50, 0)
  entry.writeUInt16LE(name.length, 28)
  entry.write(name, 46, 'latin1')
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(1, 8)
  end.writeUInt16LE(1, 10)
  end.writeUInt32LE(entry.length, 12)
  return Buffer.concat([entry, end])
}

it('tells a tape from a disk by a game’s file, or the one in its zip', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'steamtv-tape-'))
  const zipped = async (name: string): Promise<string> => {
    const path = join(dir, `${name}.zip`)
    await writeFile(path, zipOf(name))
    return path
  }
  expect(await tapeOrDisk('/roms/zxspectrum/Jetpac.tzx')).toBe('tape')
  expect(await tapeOrDisk('/roms/c64/Thrust.D64')).toBe('disk')
  expect(await tapeOrDisk('/roms/adam/Dragon.ddp')).toBe('tape')
  expect(await tapeOrDisk('/roms/c64/Thrust.prg')).toBeUndefined()
  expect(await tapeOrDisk(await zipped('Thrust (Europe).tap'))).toBe('tape')
  expect(await tapeOrDisk(await zipped('Thrust (Europe).d64'))).toBe('disk')
  expect(await tapeOrDisk(join(dir, 'none.zip'))).toBeUndefined()
})
