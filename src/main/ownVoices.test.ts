import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { ownVoices } from './ownVoices'

it('finds the voices that are all there, and leaves out the rest', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'own-voices-'))
  const put = async (id: string, files: Record<string, string>): Promise<void> => {
    await mkdir(join(dir, id))
    for (const [name, text] of Object.entries(files)) await writeFile(join(dir, id, name), text)
  }
  const model = { 'model.onnx': 'x', 'tokens.txt': 'x' }
  await put('zed', { ...model, 'voice.json': '{"name":"Zed","hello":"Hi."}' })
  await put('bare', { ...model, 'voice.json': '{}' })
  await put('broken', { ...model, 'voice.json': '{' })
  await put('half', { 'voice.json': '{"name":"Half"}' })
  await put('mybot', { 'voice.json': '{"name":"My bot","robot":{"speaker":3}}' })
  await put('bad name', { ...model, 'voice.json': '{"name":"Bad"}' })
  expect(await ownVoices(dir)).toEqual([{ id: 'bare', name: 'bare', hello: undefined }, { id: 'mybot', name: 'My bot', hello: undefined }, { id: 'zed', name: 'Zed', hello: 'Hi.' }])
  expect(await ownVoices(join(dir, 'nowhere'))).toEqual([])
})
