import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { expect, it, vi } from 'vitest'

const root = mkdtempSync(join(tmpdir(), 'speech-test-'))
process.env.HOME = root
const voice = join(root, 'build', 'voice', 'kokoro')
mkdirSync(join(voice, 'node_modules', 'sherpa-onnx-node'), { recursive: true })
writeFileSync(join(voice, 'worker.cjs'), '')
const model = join(root, '.local', 'share', 'steamtv', 'voice', 'kokoro-multi-lang-v1_0')
mkdirSync(model, { recursive: true })
writeFileSync(join(model, 'model.onnx'), '')

vi.mock('electron', () => ({ app: { isPackaged: false, getAppPath: () => root } }))
const played: string[] = []
let workers = 0
vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  spawn: (cmd: string, args: string[]) => {
    const child = Object.assign(new EventEmitter(), { kill: () => {}, pid: 1, stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough() })
    if (cmd === 'paplay') {
      played.push(args[0])
      setTimeout(() => child.emit('close', 0), 2)
    } else {
      // The worker: a WAV named for each line it's given.
      workers++
      child.stdin.on('data', (d: Buffer) => {
        for (const line of d.toString().split('\n').filter(Boolean)) child.stdout.write(`/nowhere/${line.replace(/^@\S+ /, '')}.wav\n`)
      })
    }
    return child
  }
}))

const { speak, whenQuiet } = await import('./speech')

it('says sentences that arrive together with one worker, all of them, in order', async () => {
  void speak('One.')
  void speak('Two.')
  void speak('Three.')
  await whenQuiet()
  expect(workers).toBe(1)
  expect(played).toEqual(['/nowhere/One..wav', '/nowhere/Two..wav', '/nowhere/Three..wav'])
})
