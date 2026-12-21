import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CodexAppServer, type Params } from './codexAppServer'

// A stand-in for `codex app-server`: answers initialize and thread/start, and for turn/start asks an approval,
// streams a reply in two pieces and ends the turn, so the client's whole round trip runs without Codex.
const FAKE = `#!${process.execPath}
const rl = require('readline').createInterface({ input: process.stdin })
const out = (m) => process.stdout.write(JSON.stringify(m) + '\\n')
let turn = null
rl.on('line', (line) => {
  const m = JSON.parse(line)
  if (m.method === 'initialize') out({ id: m.id, result: { userAgent: 'fake' } })
  else if (m.method === 'initialized') {}
  else if (m.method === 'thread/start') out({ id: m.id, result: { thread: { id: 't1' } } })
  else if (m.method === 'turn/start') {
    turn = m.id
    out({ id: m.id, result: { turn: { id: 'u1' } } })
    out({ id: 'ask-1', method: 'item/commandExecution/requestApproval', params: { threadId: 't1', command: 'ls' } })
  } else if (m.id === 'ask-1') {
    out({ method: 'item/agentMessage/delta', params: { threadId: 't1', turnId: 'u1', delta: 'Hello ' } })
    out({ method: 'item/agentMessage/delta', params: { threadId: 't1', turnId: 'u1', delta: m.result.decision } })
    out({ method: 'turn/completed', params: { threadId: 't1', turn: { id: 'u1', status: 'completed' } } })
  } else if (m.method === 'broken') out({ id: m.id, error: { message: 'no such method' } })
  else if (m.method === 'quit') { process.stderr.write('bye\\n'); process.exit(3) }
})
`

let dir = ''
let bin = ''
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'fake-codex-'))
  bin = join(dir, 'codex')
  await writeFile(bin, FAKE)
  await chmod(bin, 0o755)
})
afterAll(() => rm(dir, { recursive: true, force: true }))

describe('CodexAppServer', () => {
  it('says hello, starts a thread, answers what Codex asks and hears the reply', async () => {
    const told: [string, Params][] = []
    const asked: string[] = []
    let done!: () => void
    const completed = new Promise<void>((resolve) => (done = resolve))
    const server = await CodexAppServer.start(
      bin,
      process.env,
      dir,
      {
        notify: (method, params) => {
          told.push([method, params])
          if (method === 'turn/completed') done()
        },
        request: async (method) => {
          asked.push(method)
          return { decision: 'accept' }
        }
      },
      '1.0.0'
    )
    const thread = await server.request<{ thread: { id: string } }>('thread/start', {})
    expect(thread.thread.id).toBe('t1')
    await server.request('turn/start', { threadId: 't1', input: [] })
    await completed
    expect(asked).toEqual(['item/commandExecution/requestApproval'])
    expect(told.filter(([m]) => m === 'item/agentMessage/delta').map(([, p]) => p.delta).join('')).toBe('Hello accept')
    server.close()
  })

  it('turns an error reply into a rejection, and its stopping into exit with stderr', async () => {
    let exited!: (value: [number | null, string]) => void
    const exit = new Promise<[number | null, string]>((resolve) => (exited = resolve))
    const server = await CodexAppServer.start(bin, process.env, dir, { exit: (code, stderr) => exited([code, stderr]) }, '1.0.0')
    await expect(server.request('broken', {})).rejects.toThrow('no such method')
    const pending = server.request('quit', {})
    const [code, stderr] = await exit
    expect(code).toBe(3)
    expect(stderr).toContain('bye')
    await expect(pending).rejects.toThrow()
    expect(server.alive).toBe(false)
    await expect(server.request('thread/start', {})).rejects.toThrow('Codex stopped')
  })
})
