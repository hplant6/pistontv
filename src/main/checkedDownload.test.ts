import { createHash } from 'node:crypto'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { checkFile } from './checkedDownload'

it('takes a download that is what it should be, and no other', async () => {
  const file = join(await mkdtemp(join(tmpdir(), 'ptv-check-')), 'voice')
  await writeFile(file, 'the voice')
  const sum = createHash('sha256').update('the voice').digest('hex')
  await expect(checkFile(file, sum, 'The voice')).resolves.toBeUndefined()
  await writeFile(file, 'the voice, changed')
  await expect(checkFile(file, sum, 'The voice')).rejects.toThrow('The voice didn’t download properly')
})
