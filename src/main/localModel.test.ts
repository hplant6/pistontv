import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { chat, fit, localError, localModels, neighbours, nearest, runsHere, serverUrl, thinks, unloadModel, withoutThinking, type ChatMessage } from './localModel'

let server: Server | null = null
afterEach(() => new Promise<void>((done) => (server ? server.close(() => done()) : done())).then(() => void (server = null)))

/** A stand-in model server: each path's answer, as it's sent; what it was asked is kept. */
async function serve(answers: Record<string, string | ((body: Record<string, unknown>) => [number, string])>): Promise<{ url: string; asked: Record<string, unknown>[] }> {
  const asked: Record<string, unknown>[] = []
  server = createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) body += chunk
    const json = body ? (JSON.parse(body) as Record<string, unknown>) : {}
    if (body) asked.push(json)
    const answer = answers[request.url!]
    if (answer === undefined) return void response.writeHead(404).end('{}')
    const [status, text] = typeof answer === 'string' ? [200, answer] : answer(json)
    response.writeHead(status)
    // In two pieces, cut anywhere: lines arrive broken.
    response.write(text.slice(0, text.length >> 1))
    setTimeout(() => response.end(text.slice(text.length >> 1)), 5)
  })
  await new Promise<void>((up) => server!.listen(0, '127.0.0.1', up))
  return { url: `http://127.0.0.1:${(server!.address() as AddressInfo).port}`, asked }
}
const hello: ChatMessage[] = [{ role: 'system', content: 'Be brief.' }, { role: 'user', content: 'Hi' }]

describe('which models think first', () => {
  it('lets the small ones think in a conversation, not for a quick ask', () => {
    for (const model of ['gemma4:e4b', 'batiai/gemma4-e4b:q4', 'google/gemma-4-e4b', 'qwen3.5:4b']) {
      expect(thinks(model)).toBe(true)
      expect(thinks(model, true)).toBe(false)
    }
  })
  it('has the others just answer, and gpt-oss think little', () => {
    for (const model of ['gemma4:12b', 'qwen3.5:9b', 'qwen3.5:14b']) expect(thinks(model)).toBe(false)
    expect(thinks('gpt-oss:20b')).toBe('low')
  })
})

const TOOL = { name: 'library', description: 'Looks', inputSchema: { type: 'object' } }

describe('a model on this machine', () => {
  it('is told from one on another computer', () => {
    for (const url of ['http://127.0.0.1:11434', 'http://localhost:11434']) expect(runsHere({ url, model: 'm' })).toBe(true)
    for (const url of ['http://192.168.1.20:11434', 'http://localhost.example:11434']) expect(runsHere({ url, model: 'm' })).toBe(false)
  })
  it('gives its graphics memory back', async () => {
    const { url, asked } = await serve({ '/api/version': '{"version":"1"}', '/api/generate': '{}' })
    await unloadModel({ url, model: 'gemma4:e4b' })
    expect(asked).toEqual([{ model: 'gemma4:e4b', keep_alive: 0 }])
  })
})

describe('serverUrl', () => {
  it('makes an address of what was typed, on Ollama’s port unless told', () => {
    expect(serverUrl('192.168.1.20')).toBe('http://192.168.1.20:11434')
    expect(serverUrl(' my-pc:1234/v1/ ')).toBe('http://my-pc:1234')
    expect(serverUrl('https://models.example')).toBe('https://models.example')
    expect(serverUrl('')).toBeNull()
    expect(serverUrl('not an address')).toBeNull()
  })
})

describe('withoutThinking', () => {
  const run = (...pieces: string[]): string => {
    let out = ''
    const words = withoutThinking((t) => (out += t))
    pieces.forEach(words.add)
    words.end()
    return out
  }
  it('drops the thinking however it’s cut up', () => {
    expect(run('<th', 'ink>hmm', '</thi', 'nk>Yes.')).toBe('Yes.')
    expect(run('2 <', ' 3')).toBe('2 < 3')
  })
})

describe('chat', () => {
  it('asks once more, without thinking, when nothing comes back', async () => {
    let times = 0
    const nothing = '{"message":{"content":""},"done":true}\n'
    const { url, asked } = await serve({ '/api/version': '{"version":"1"}', '/api/chat': () => [200, ++times === 2 ? '{"message":{"content":"Done."},"done":true}\n' : nothing] })
    expect((await chat({ url, model: 'gemma4:e4b' }, [{ role: 'user', content: 'Undo that' }])).text).toBe('Done.')
    expect(asked.map((a) => a.think)).toEqual([true, false])
    expect((await chat({ url, model: 'gemma4:e4b' }, [{ role: 'user', content: 'Undo that' }])).text).toBe('')
    expect(times).toBe(4)
  })
  it('talks to Ollama its own way: words, tools, room for the conversation', async () => {
    const { url, asked } = await serve({
      '/api/version': '{"version":"0.40.0"}',
      '/api/chat': '{"message":{"content":"**Look"}}\n{"message":{"content":"ing**","tool_calls":[{"function":{"name":"library","arguments":{"text":"Hades"}}}]}}\n{"done":true}\n'
    })
    let said = ''
    const answer = await chat({ url, model: 'm' }, hello, { tools: [TOOL], onText: (t) => (said += t) })
    expect(said).toBe('Looking')
    expect(answer).toEqual({ text: 'Looking', calls: [{ id: 'call-0', name: 'library', args: { text: 'Hades' } }] })
    expect(asked[0]).toMatchObject({ think: false, options: { num_ctx: 32768 }, tools: [{ function: { name: 'library' } }] })
  })

  it('talks to anything else by the usual API, a tool’s arguments arriving in pieces', async () => {
    const piece = (delta: object): string => `data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`
    const { url, asked } = await serve({
      '/v1/chat/completions':
        piece({ content: 'One moment.' }) + piece({ tool_calls: [{ index: 0, id: 'x1', function: { name: 'start', arguments: '{"num' } }] }) + piece({ tool_calls: [{ index: 0, function: { arguments: 'ber":4}' } }] }) + 'data: [DONE]\n\n'
    })
    const call = { id: 'x0', name: 'library', args: {} }
    const answer = await chat({ url, model: 'm' }, [...hello, { role: 'assistant', content: '', calls: [call] }, { role: 'tool', content: '4 | Hades', call }])
    expect(answer).toEqual({ text: 'One moment.', calls: [{ id: 'x1', name: 'start', args: { number: 4 } }] })
    expect((asked[0].messages as object[])[3]).toEqual({ role: 'tool', content: '4 | Hades', tool_call_id: 'x0' })
  })

  it('a model that can’t use tools still talks', async () => {
    const { url } = await serve({
      '/api/version': '{"version":"0.40.0"}',
      '/api/chat': (body) => (body.tools ? [400, '{"error":"m does not support tools"}'] : [200, '{"message":{"content":"Hello."}}\n'])
    })
    expect((await chat({ url, model: 'm' }, hello, { tools: [TOOL] })).text).toBe('Hello.')
  })

  it('says why it failed', async () => {
    const { url } = await serve({ '/api/version': '{"version":"0.40.0"}', '/api/chat': () => [404, '{"error":"model \\"m\\" not found"}'] })
    await expect(chat({ url, model: 'm' }, hello)).rejects.toThrow('not found')
  })
})

describe('localModels', () => {
  it('lists what can talk, and what can use tools', async () => {
    const { url } = await serve({
      '/api/version': '{"version":"0.40.0"}',
      '/api/tags': '{"models":[{"name":"a","size":8,"capabilities":["completion","tools"]},{"name":"b","capabilities":["completion"]},{"name":"v","capabilities":["embedding"]}]}'
    })
    expect(await localModels(url)).toEqual([{ name: 'a', size: 8, tools: true }, { name: 'b', size: undefined, tools: false }])
  })
})

describe('fit', () => {
  it('drops the oldest turns whole, keeping the instructions and the turn under way', () => {
    const call = { id: '1', name: 'library', args: {} }
    const all: ChatMessage[] = [{ role: 'system', content: 'S' }, { role: 'user', content: 'old' }, { role: 'assistant', content: '', calls: [call] }, { role: 'tool', content: 'x'.repeat(100), call }, { role: 'user', content: 'new' }]
    expect(fit(all, 50)).toEqual([all[0], all[4]])
    expect(fit(all, 5000)).toEqual(all)
    expect(fit([all[0], { role: 'user', content: 'y'.repeat(99) }], 50)).toHaveLength(2)
  })
})

describe('nearest', () => {
  it('finds the lines the terms are about, whole titles first', () => {
    const lines = ['The Legend of Zelda (NES)', 'Sonic the Hedgehog 2 (Genesis)', 'Sonic Spinball (Genesis)', 'Pokémon Red (Game Boy)', 'The Sims (PC)']
    expect(nearest(lines, ['Sonic the Hedgehog'])[0]).toBe(1)
    expect(nearest(lines, ['Sonic the Hedgehog'])).toContain(2)
    expect(nearest(lines, ['pokemon red'])[0]).toBe(3)
    expect(nearest(lines, ['tetris'])).toEqual([])
    expect(nearest(lines, ['sonic'], 1)).toHaveLength(1)
  })
})

describe('neighbours', () => {
  it('is the home network, not this machine or a private tunnel', () => {
    const at = (address: string) => [{ address, family: 'IPv4', internal: false }] as never
    const all = neighbours({ wlan0: at('192.168.1.41'), tailscale0: at('100.66.1.2'), eth9: at('8.8.8.8') })
    expect(all).toHaveLength(253)
    expect(all).not.toContain('192.168.1.41')
  })
})

describe('localError', () => {
  it('says what to do', () => {
    const at = { url: 'http://192.168.1.20:11434', model: 'gemma4:12b' }
    expect(localError('fetch failed', at)).toContain('Nothing answers at 192.168.1.20:11434')
    expect(localError('model "gemma4:12b" not found', at)).toContain('Choose another')
  })
})
