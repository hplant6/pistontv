import { spawn, type ChildProcess } from 'node:child_process'
import { createInterface } from 'node:readline'
import { ownHelper } from './helpers'

// Talking to Codex (Henry 2026-12-21: Codex as well as Claude): `codex app-server` speaks JSON-RPC, a message a line,
// over its stdin and stdout. pistonTV asks (initialize, thread/start, turn/start…), Codex tells (the reply as it's
// written, tools in use, the turn done) and asks back (may it run this command, edit that file?). The Codex app, the
// translator and signing in each keep one of these. Its protocol: `codex app-server generate-ts`.

export type Params = Record<string, unknown>

export interface AppServerHandlers {
  /** Something Codex tells: the reply so far, a tool in use, the turn done. */
  notify?: (method: string, params: Params) => void
  /** Something Codex asks (an approval): the answer goes back to it. Unhandled, it's refused. */
  request?: (method: string, params: Params) => Promise<unknown>
  /** It stopped: the end of what it wrote to stderr, for the log and errors. */
  exit?: (code: number | null, stderr: string) => void
}

interface Rpc {
  id?: number | string
  method?: string
  params?: Params
  result?: unknown
  error?: { message?: string }
}

export class CodexAppServer {
  private readonly child: ChildProcess
  private next = 0
  private readonly waiting = new Map<number, { resolve: (result: unknown) => void; reject: (err: Error) => void }>()
  private stderr = ''
  private closed = false

  private constructor(bin: string, env: NodeJS.ProcessEnv, cwd: string, private readonly handlers: AppServerHandlers) {
    this.child = spawn(bin, ['app-server'], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] })
    ownHelper(this.child)
    createInterface({ input: this.child.stdout! }).on('line', (line) => this.onLine(line))
    this.child.stderr!.on('data', (chunk: Buffer) => (this.stderr = (this.stderr + chunk.toString()).slice(-4000)))
    this.child.on('error', (err) => this.stop(null, String(err)))
    this.child.on('close', (code) => this.stop(code, this.stderr))
  }

  /** Starts one and says hello (initialize), ready for threads. */
  static async start(bin: string, env: NodeJS.ProcessEnv, cwd: string, handlers: AppServerHandlers, version: string): Promise<CodexAppServer> {
    const server = new CodexAppServer(bin, env, cwd, handlers)
    await server.request('initialize', { clientInfo: { name: 'pistontv', title: 'pistonTV', version }, capabilities: null })
    server.write({ method: 'initialized' })
    return server
  }

  get alive(): boolean {
    return !this.closed
  }

  /** Asks Codex something; its result, or why not. */
  request<T = Params>(method: string, params: Params): Promise<T> {
    if (this.closed) return Promise.reject(new Error('Codex stopped'))
    const id = ++this.next
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as (result: unknown) => void, reject })
      this.write({ id, method, params })
    })
  }

  close(): void {
    if (this.closed) return
    this.child.kill()
  }

  private write(message: Rpc): void {
    if (!this.closed) this.child.stdin?.write(`${JSON.stringify(message)}\n`)
  }

  private onLine(line: string): void {
    let message: Rpc
    try {
      message = JSON.parse(line) as Rpc
    } catch {
      return
    }
    // An answer to ours.
    if (message.id !== undefined && message.method === undefined) {
      const waiting = this.waiting.get(Number(message.id))
      if (!waiting) return
      this.waiting.delete(Number(message.id))
      if (message.error) waiting.reject(new Error(message.error.message ?? 'Codex refused'))
      else waiting.resolve(message.result)
      return
    }
    if (!message.method) return
    // Codex asking: answered when the handler has (an approval waits for the TV).
    if (message.id !== undefined) {
      const id = message.id
      const asked = this.handlers.request?.(message.method, message.params ?? {}) ?? Promise.reject(new Error(`pistonTV doesn't handle ${message.method}`))
      asked.then(
        (result) => this.write({ id, result }),
        (err: unknown) => this.write({ id, error: { message: err instanceof Error ? err.message : String(err) } } as Rpc)
      )
      return
    }
    this.handlers.notify?.(message.method, message.params ?? {})
  }

  private stop(code: number | null, stderr: string): void {
    if (this.closed) return
    this.closed = true
    const why = new Error(stderr.trim().split('\n').pop() || `Codex stopped (exit ${code})`)
    for (const waiting of this.waiting.values()) waiting.reject(why)
    this.waiting.clear()
    this.handlers.exit?.(code, stderr)
  }
}
