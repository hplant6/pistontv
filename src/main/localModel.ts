// A model on your own machine as the assistant (Henry 2026-12-27): Ollama, LM Studio, llama.cpp or anything else that
// speaks OpenAI's chat API, on this box or another computer at home. Nothing said to it leaves the house.
// Here: talking to the server (one reply, streamed, with tools), what it has, and finding one. claude.ts has the
// conversation, assistant.ts the quick asks. Ollama is spoken to in its own API: only there can the room for the
// conversation be set (its default forgets the start of a long one) and a thinking model told to just answer.

import { hostname, networkInterfaces } from 'node:os'
import { connect } from 'node:net'
import type { LocalModel, LocalServerFound } from '../shared/types'

export interface LocalServer {
  /** http://host:port, no path. */
  url: string
  model: string
}

export interface ToolCall {
  id: string
  name: string
  args: Record<string, unknown>
}

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; calls?: ToolCall[] }
  | { role: 'tool'; content: string; call: ToolCall }

export interface ToolSpec {
  name: string
  description: string
  inputSchema: Record<string, unknown>
}

export interface ChatOptions {
  tools?: ToolSpec[]
  /** The answer's words as they arrive. */
  onText?: (text: string) => void
  signal?: AbortSignal
  /** The answer must be JSON. */
  json?: boolean
}

/** Room for the conversation, in tokens: a few thousand titles' worth. One size for everything: Ollama loads a model again when it changes. */
export const CONTEXT = 32_768
/** Little left to chance: at Ollama's usual 0.8, small models skip the tools more often (Qwen 3.5 4B: 51 of 66 requests right, 56 with this). */
const TEMPERATURE = 0.2
/** The most text (characters) sent at once, leaving room for the tools and the answer: past it Ollama drops the beginning without a word. */
export const MOST_TEXT = 80_000
/** Longest wait for the first word: a big model can take a minute to load from disk. */
const FIRST_WORD_MS = 120_000

/** What someone typed or found, as http://host:port; null when it isn't an address. */
export function serverUrl(typed: string): string | null {
  let text = typed.trim().replace(/\/+$/, '').replace(/\/(v1|api)$/, '')
  if (!text) return null
  if (!/^https?:\/\//i.test(text)) text = `http://${text}`
  try {
    const url = new URL(text)
    if (!url.hostname || url.username || url.password) return null
    // No port given: Ollama's.
    if (!url.port && url.protocol === 'http:' && !/:\d+$/.test(text)) url.port = '11434'
    return url.origin
  } catch {
    return null
  }
}

/** Takes a model's thinking out of its answer as it streams: servers without an off switch write it as <think>…</think>. */
export function withoutThinking(onText: (text: string) => void): { add: (text: string) => void; end: () => void } {
  let held = ''
  let thinking = false
  const partial = (text: string, tag: string): number => {
    for (let n = Math.min(tag.length - 1, text.length); n > 0; n--) if (tag.startsWith(text.slice(-n))) return n
    return 0
  }
  const work = (final: boolean): void => {
    for (;;) {
      const tag = thinking ? '</think>' : '<think>'
      const at = held.indexOf(tag)
      if (at >= 0) {
        if (!thinking && at) onText(held.slice(0, at))
        held = held.slice(at + tag.length)
        thinking = !thinking
        continue
      }
      // The start of a tag, perhaps: wait for the rest of it.
      const keep = final ? 0 : partial(held, tag)
      const out = held.slice(0, held.length - keep)
      held = held.slice(held.length - keep)
      if (out && !thinking) onText(out)
      return
    }
  }
  return { add: (text) => ((held += text), work(false)), end: () => work(true) }
}

/** Markdown's marks, which small models write however they're asked not to: they'd be read out. */
export const plain = (text: string): string => text.replace(/[*`#]+/g, '')

async function* lines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder()
  let rest = ''
  for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) {
    rest += decoder.decode(chunk, { stream: true })
    const parts = rest.split('\n')
    rest = parts.pop()!
    for (const line of parts) if (line.trim()) yield line.trim()
  }
  if (rest.trim()) yield rest.trim()
}

const asArgs = (args: unknown): Record<string, unknown> => {
  if (typeof args === 'string') {
    try {
      args = JSON.parse(args || '{}')
    } catch {
      return {}
    }
  }
  return args && typeof args === 'object' && !Array.isArray(args) ? (args as Record<string, unknown>) : {}
}

/** Which servers are Ollama, found out once each. */
const ollamas = new Map<string, boolean>()
async function isOllama(url: string): Promise<boolean> {
  const known = ollamas.get(url)
  if (known !== undefined) return known
  const response = await fetch(`${url}/api/version`, { signal: AbortSignal.timeout(4000) })
  const is = response.ok && typeof ((await response.json().catch(() => ({}))) as { version?: unknown }).version === 'string'
  ollamas.set(url, is)
  return is
}

/**
 * How much Ollama lets a model think first. Most just answer, which is quicker. gpt-oss can't stop, only think little.
 * Gemma 4 E4B says it's done things it hasn't unless it thinks (24 of 66 requests right without, 59 with: 2026-12-27);
 * Qwen 3.5 4B gains a little too (61, 63). Not for the quick asks (JSON), which it gets right without and which have only seconds.
 */
export const thinks = (model: string, json = false): boolean | 'low' => (/gpt-oss/.test(model) ? 'low' : /gemma-?4\S*e4b|qwen-?3\.5\S*\b4b/i.test(model) && !json)

/** One reply to the messages so far: its words (also handed over as they come) and the tools it wants used. */
export async function chat(server: LocalServer, messages: ChatMessage[], options: ChatOptions = {}): Promise<{ text: string; calls: ToolCall[] }> {
  // Nothing at all: Gemma 4 E4B now and then (1 in 8) puts its tool call in its thinking, where it's lost. Asked again
  // it does the same; without the thinking, it doesn't.
  const answer = await chatOnce(server, messages, options)
  return answer.text.trim() || answer.calls.length || options.signal?.aborted ? answer : chatOnce(server, messages, options, true)
}

async function chatOnce(server: LocalServer, messages: ChatMessage[], options: ChatOptions, justAnswer = false): Promise<{ text: string; calls: ToolCall[] }> {
  const ollama = await isOllama(server.url)
  const waiting = new AbortController()
  const timer = setTimeout(() => waiting.abort(new Error('The model took too long to start answering')), FIRST_WORD_MS)
  const signal = options.signal ? AbortSignal.any([options.signal, waiting.signal]) : waiting.signal
  let text = ''
  const calls: ToolCall[] = []
  const words = withoutThinking((piece) => {
    const clean = options.json ? piece : plain(piece)
    if (!clean) return
    text += clean
    options.onText?.(clean)
  })
  const tools = options.tools?.map(({ name, description, inputSchema }) => ({ type: 'function', function: { name, description, parameters: inputSchema } }))
  try {
    const response = await fetch(`${server.url}${ollama ? '/api/chat' : '/v1/chat/completions'}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal,
      body: JSON.stringify(
        ollama
          ? {
              model: server.model,
              messages: messages.map((m) =>
                m.role === 'tool' ? { role: 'tool', content: m.content, tool_name: m.call.name } : m.role === 'assistant' ? { role: m.role, content: m.content, ...(m.calls?.length && { tool_calls: m.calls.map((c) => ({ function: { name: c.name, arguments: c.args } })) }) } : m
              ),
              stream: true,
              think: thinks(server.model, options.json || justAnswer),
              keep_alive: '15m',
              options: { num_ctx: CONTEXT, temperature: TEMPERATURE },
              ...(tools?.length && { tools }),
              ...(options.json && { format: 'json' })
            }
          : {
              model: server.model,
              messages: messages.map((m) =>
                m.role === 'tool' ? { role: 'tool', content: m.content, tool_call_id: m.call.id } : m.role === 'assistant' ? { role: m.role, content: m.content, ...(m.calls?.length && { tool_calls: m.calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } })) }) } : m
              ),
              stream: true,
              ...(tools?.length && { tools })
            }
      )
    })
    // This model can't use tools: it can still talk.
    if (response.status === 400 && options.tools?.length) {
      const why = errorIn(await response.text().catch(() => ''))
      if (/tool/i.test(why)) return await chatOnce(server, messages, { ...options, tools: undefined }, justAnswer)
      throw new Error(why || 'The model’s server answered 400')
    }
    if (!response.ok || !response.body) throw new Error(errorIn(await response.text().catch(() => '')) || `The model’s server answered ${response.status}`)
    const parts = new Map<number, { id: string; name: string; args: string }>()
    for await (const line of lines(response.body)) {
      const data = ollama ? line : line.startsWith('data:') ? line.slice(5).trim() : ''
      if (!data || data === '[DONE]') continue
      const event = JSON.parse(data) as {
        error?: unknown
        message?: { content?: string; tool_calls?: { function: { name: string; arguments: unknown } }[] }
        choices?: { delta?: { content?: string | null; tool_calls?: { index?: number; id?: string; function?: { name?: string; arguments?: string } }[] } }[]
      }
      if (event.error) throw new Error(errorIn(data) || 'The model stopped')
      clearTimeout(timer)
      const delta = event.choices?.[0]?.delta
      const content = ollama ? event.message?.content : delta?.content
      if (content) words.add(content)
      for (const c of event.message?.tool_calls ?? []) calls.push({ id: `call-${calls.length}`, name: c.function.name, args: asArgs(c.function.arguments) })
      for (const c of delta?.tool_calls ?? []) {
        const at = parts.get(c.index ?? 0) ?? { id: c.id ?? `call-${c.index ?? 0}`, name: '', args: '' }
        at.name += c.function?.name ?? ''
        at.args += c.function?.arguments ?? ''
        parts.set(c.index ?? 0, at)
      }
    }
    words.end()
    for (const p of parts.values()) calls.push({ id: p.id, name: p.name, args: asArgs(p.args) })
    return { text, calls }
  } catch (err) {
    throw waiting.signal.aborted && !options.signal?.aborted ? waiting.signal.reason : err
  } finally {
    clearTimeout(timer)
  }
}

/** A server's own words for what went wrong. */
function errorIn(body: string): string {
  try {
    const { error } = JSON.parse(body) as { error?: string | { message?: string } }
    return typeof error === 'string' ? error : (error?.message ?? '')
  } catch {
    return ''
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** The models a server has that can hold a conversation; throws when it doesn't answer. */
export async function localModels(url: string): Promise<LocalModel[]> {
  // Asked afresh: the address may have another program on it by now.
  ollamas.delete(url)
  const ollama = await isOllama(url)
  const response = await fetch(`${url}${ollama ? '/api/tags' : '/v1/models'}`, { signal: AbortSignal.timeout(6000) })
  if (!response.ok) throw new Error(`It answered ${response.status}`)
  const body = (await response.json()) as { models?: { name: string; size?: number; capabilities?: string[] }[]; data?: { id: string }[] }
  const all: (LocalModel & { talks: boolean })[] = ollama
    ? (body.models ?? []).map((m) => ({ name: m.name, size: m.size, tools: m.capabilities?.includes('tools'), talks: m.capabilities?.includes('completion') ?? true }))
    : (body.data ?? []).map((m) => ({ name: m.id, talks: true }))
  return all.filter((m) => m.talks && typeof m.name === 'string' && !/embed/i.test(m.name)).map(({ talks: _, ...m }) => m)
}

/** Loads the model, so the first answer doesn't wait for it (Ollama only: the others load theirs themselves). */
export async function warmModel(server: LocalServer): Promise<void> {
  if (!(await isOllama(server.url))) return
  await fetch(`${server.url}/api/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: server.model, keep_alive: '15m', options: { num_ctx: CONTEXT } }),
    signal: AbortSignal.timeout(FIRST_WORD_MS)
  })
}

/** Whether the model runs on this machine, sharing its graphics memory with the games. */
export const runsHere = (server: LocalServer): boolean => /^(localhost|127\.[\d.]+|\[::1\])$/.test(new URL(server.url).hostname)

/** Gives a model's graphics memory back (Ollama only): a game's about to want it. It loads again when it's next asked something. */
export async function unloadModel(server: LocalServer): Promise<void> {
  if (!(await isOllama(server.url))) return
  await fetch(`${server.url}/api/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: server.model, keep_alive: 0 }),
    signal: AbortSignal.timeout(5000)
  })
}

/** Ollama, LM Studio, llama.cpp. */
const PORTS = [11434, 1234, 8080]

function answers(host: string, port: number, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port })
    const done = (yes: boolean): void => {
      socket.destroy()
      resolve(yes)
    }
    socket.setTimeout(ms, () => done(false))
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
  })
}

/** The home network's addresses beside this machine's: the last number, 1 to 254. */
export function neighbours(addresses = networkInterfaces()): string[] {
  const out = new Set<string>()
  for (const [name, list] of Object.entries(addresses)) {
    if (/^(docker|br-|veth|virbr|tailscale|lo|podman)/.test(name)) continue
    for (const a of list ?? [])
      if (a.family === 'IPv4' && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address)) {
        const net = a.address.slice(0, a.address.lastIndexOf('.'))
        for (let i = 1; i < 255; i++) if (`${net}.${i}` !== a.address) out.add(`${net}.${i}`)
      }
  }
  return [...out]
}

/** Model servers on this machine and the home network: a knock on each address's usual ports, then asked what it has. */
export async function findServers(): Promise<LocalServerFound[]> {
  const doors = [...PORTS.map((port) => ({ host: '127.0.0.1', port })), ...neighbours().flatMap((host) => PORTS.map((port) => ({ host, port })))]
  const open: typeof doors = []
  // A hundred at a time: all at once is more than some routers like.
  let next = 0
  const knock = async (): Promise<void> => {
    while (next < doors.length) {
      const door = doors[next++]
      if (await answers(door.host, door.port, 700)) open.push(door)
    }
  }
  await Promise.race([Promise.all(Array.from({ length: 100 }, knock)), sleep(12_000)])
  const found = await Promise.all(
    open.map(async ({ host, port }): Promise<LocalServerFound | null> => {
      const url = `http://${host}:${port}`
      // Port 8080 is anybody's: only something with models to offer counts.
      const models = await localModels(url).catch(() => [])
      return models.length ? { url, name: host === '127.0.0.1' ? hostname() : host, here: host === '127.0.0.1', models } : null
    })
  )
  return found.filter((f) => f !== null).sort((a, b) => Number(b.here) - Number(a.here) || a.url.localeCompare(b.url))
}

/** Its errors in words that say what to do. */
export function localError(why: string, server: LocalServer | null): string {
  const host = server ? new URL(server.url).host : ''
  if (/too long to start/.test(why)) return 'The model took too long to answer. It may be too big for the computer it’s on: try a smaller one.'
  if (/fetch failed|ECONN|EHOST|ENET|ENOTFOUND|terminated|timeout|timed out/i.test(why)) return `Nothing answers at ${host}. Check that computer is awake and its model program is running.`
  if (/not found|no such model/i.test(why)) return `${server?.model ?? 'That model'} isn’t on ${host} any more. Choose another in the settings.`
  if (/memory|resource/i.test(why)) return 'That model needs more memory than its computer has free. Try a smaller one.'
  return why.length > 200 ? `${why.slice(0, 200)}…` : why
}

/** The conversation kept within the model's room: the oldest turns go first, never the instructions or the turn under way. */
export function fit(messages: ChatMessage[], most = MOST_TEXT): ChatMessage[] {
  const size = (m: ChatMessage): number => m.content.length + (m.role === 'assistant' && m.calls ? JSON.stringify(m.calls).length : 0)
  const [system, ...rest] = messages
  let total = messages.reduce((n, m) => n + size(m), 0)
  let from = 0
  while (total > most) {
    const next = rest.findIndex((m, i) => i > from && m.role === 'user')
    if (next < 0) break
    for (; from < next; from++) total -= size(rest[from])
  }
  return [system, ...rest.slice(from)]
}

/** Lines a quick ask gives a model at home, at most: read in a second or two. */
export const MOST_LINES = 500

const wordsOf = (text: string): string[] => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

/** The lines nearest to any of the terms, best first, by number: whole terms count most, and rare words more than common ones. */
export function nearest(lines: string[], terms: string[], most = MOST_LINES): number[] {
  const split = lines.map((line) => new Set(wordsOf(line)))
  const flat = lines.map((line) => ` ${wordsOf(line).join(' ')} `)
  const seen = new Map<string, number>()
  for (const words of split) for (const w of words) seen.set(w, (seen.get(w) ?? 0) + 1)
  const worth = (w: string): number => Math.log(1 + lines.length / (seen.get(w) ?? lines.length))
  const asked = terms.map(wordsOf).filter((words) => words.length)
  return lines
    .map((_, i) => {
      let best = 0
      for (const words of asked) {
        const full = words.reduce((n, w) => n + worth(w), 0)
        const got = words.reduce((n, w) => n + (split[i].has(w) ? worth(w) : 0), 0)
        best = Math.max(best, (got * got) / (full || 1) + (flat[i].includes(` ${words.join(' ')} `) ? full : 0))
      }
      return { i, best }
    })
    .filter((l) => l.best > 0)
    .sort((a, b) => b.best - a.best || a.i - b.i)
    .slice(0, most)
    .map((l) => l.i)
}
