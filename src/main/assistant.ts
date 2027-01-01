import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import type { AssistantKind } from '../shared/types'
import { claudeSignedIn } from './claudeLogin'
import { loadConfig } from './config'
import { ownHelper } from './helpers'
import { chat, MOST_TEXT, nearest, serverUrl, type LocalServer } from './localModel'

// Which assistant pistonTV's AI features use (Henry 2026-12-21): Claude (Claude Code) or Codex (OpenAI's Codex CLI),
// picked in the assistant app's settings; unpicked, whichever is installed (Claude when both are). Here: where each
// one's program is, whether it's signed in, and the quick one-off asks voice search and music make of either.
// The conversation (claude.ts) and the translator keep a session of their own.

export const ASSISTANT_NAMES: Record<AssistantKind, string> = { claude: 'Claude', codex: 'Codex', local: 'Local AI' }

/** The quick asks' models: Claude's smallest; Codex's mini, thinking little (an answer within seconds). */
const CLAUDE_QUICK_MODEL = 'haiku'
export const CODEX_QUICK_MODEL = 'gpt-5.4-mini'

const NODE_BIN = join(homedir(), '.local', 'share', 'vaportv-dev', 'node', 'bin')
const CANDIDATES = [join(homedir(), '.local', 'bin', 'claude'), join(homedir(), '.claude', 'local', 'claude')]

export function claudeBin(): string | null {
  for (const file of CANDIDATES) if (existsSync(file)) return file
  for (const dir of (process.env.PATH ?? '').split(delimiter)) if (dir && existsSync(join(dir, 'claude'))) return join(dir, 'claude')
  return null
}

/** The environment commands run in: this machine's, not the AppImage's (its library path and
 *  Electron's variables would leak into whatever Claude builds or runs), with the Node that builds pistonTV. */
export function toolEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = {}
  const appDir = env.APPDIR
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined || /^(APPDIR|APPIMAGE|ARGV0|OWD|CHROME_DESKTOP|GDK_BACKEND)$/.test(key) || key.startsWith('ELECTRON_')) continue
    if (appDir && /^(LD_LIBRARY_PATH|LD_PRELOAD|XDG_DATA_DIRS|GSETTINGS_SCHEMA_DIR|PYTHONPATH|PERLLIB|QT_PLUGIN_PATH)$/.test(key)) {
      // The AppImage puts its own folders in front; keep only the machine's.
      const kept = value.split(':').filter((part) => part && !part.startsWith(appDir))
      if (kept.length) out[key] = kept.join(':')
      continue
    }
    out[key] = value
  }
  const path = (out.PATH ?? '/usr/local/bin:/usr/bin:/bin').split(':').filter((part) => !(appDir && part.startsWith(appDir)))
  out.PATH = [NODE_BIN, join(homedir(), '.local', 'bin'), ...path].join(':')
  return out
}
/** Where Codex's installer puts it (chatgpt.com/codex/install.sh: ~/.local/bin), npm's global folders, then PATH. */
const CODEX_CANDIDATES = [join(homedir(), '.local', 'bin', 'codex'), join(homedir(), '.npm-global', 'bin', 'codex'), join(homedir(), '.codex', 'bin', 'codex')]

/** STEAMTV_CODEX names one to use (the dev build in WSL: Windows' codex.exe). PATH's Windows folders (WSL's /mnt) are passed over: npm's shim there runs Windows' node on a Linux box. */
export function codexBin(): string | null {
  const named = process.env.STEAMTV_CODEX
  if (named && existsSync(named)) return named
  for (const file of CODEX_CANDIDATES) if (existsSync(file)) return file
  for (const dir of (process.env.PATH ?? '').split(delimiter)) if (dir && !dir.startsWith('/mnt/') && existsSync(join(dir, 'codex'))) return join(dir, 'codex')
  return null
}

/** The assistant picked in its settings; unpicked, the one installed (Claude when both, or neither, are). */
export async function assistantKind(): Promise<AssistantKind> {
  return assistantOf(await loadConfig().catch(() => null))
}

/** assistantKind, from a config already read. */
export function assistantOf(config: { assistant?: AssistantKind } | null): AssistantKind {
  const picked = config?.assistant
  if (picked === 'claude' || picked === 'codex' || picked === 'local') return picked
  return !claudeBin() && codexBin() ? 'codex' : 'claude'
}

/** Piston AI is switched off (Settings → General): hidden everywhere, and every ask below answers as if nothing were installed. */
export async function assistantOff(): Promise<boolean> {
  return (await loadConfig().catch(() => null))?.assistantOff === true
}

/** The model at home that's been chosen, and where it is. */
export async function localServer(): Promise<LocalServer | null> {
  const picked = (await loadConfig().catch(() => null))?.localModel
  const url = typeof picked?.url === 'string' ? serverUrl(picked.url) : null
  return url && typeof picked?.model === 'string' && picked.model ? { url, model: picked.model } : null
}

/** The program to run; a local model has none (it's asked over the network). */
export function assistantBin(kind: AssistantKind): string | null {
  return kind === 'local' ? null : kind === 'codex' ? codexBin() : claudeBin()
}

/** Whether Codex has a sign-in (`codex login status`: 0 when it has; from its own files, no network). */
export function codexSignedIn(bin: string): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(bin, ['login', 'status'], { stdio: 'ignore', env: toolEnv() })
    ownHelper(child)
    child.on('error', () => resolve(false))
    child.on('close', (code) => resolve(code === 0))
  })
}

export function assistantSignedIn(kind: AssistantKind, bin: string): Promise<boolean> {
  return kind === 'codex' ? codexSignedIn(bin) : claudeSignedIn(bin)
}

/** Whether the assistant picked is installed (a local model: chosen) and signed in (a local model needs none). */
export async function assistantState(): Promise<{ assistant: AssistantKind; installed: boolean; signedIn: boolean }> {
  const assistant = await assistantKind()
  if (await assistantOff()) return { assistant, installed: false, signedIn: false }
  if (assistant === 'local') {
    const installed = (await localServer()) !== null
    return { assistant, installed, signedIn: installed }
  }
  const bin = assistantBin(assistant)
  return { assistant, installed: bin !== null, signedIn: bin !== null && (await assistantSignedIn(assistant, bin)) }
}

/** Whether the assistant picked is here to ask (installed: signed in or not is found out by asking). */
export async function assistantReady(): Promise<boolean> {
  if (await assistantOff()) return false
  const kind = await assistantKind()
  return kind === 'local' ? (await localServer()) !== null : assistantBin(kind) !== null
}

/**
 * A one-off ask of the assistant picked: its instructions (a file, kept the same from ask to ask so Claude's prompt
 * cache holds) and the request. Its answer's text; null without one installed, or if it fails or takes too long.
 */
export async function askOnce(instructionsFile: string, request: string, timeoutMs: number): Promise<string | null> {
  if (await assistantOff()) return null
  const kind = await assistantKind()
  if (kind === 'local') return askLocal(instructionsFile, request, timeoutMs)
  const bin = assistantBin(kind)
  if (!bin) return null
  // Codex starts slower than `claude -p` (and its mini still thinks a little): it gets twice as long.
  return kind === 'codex' ? askCodex(bin, instructionsFile, request, timeoutMs * 2) : askClaude(bin, instructionsFile, request, timeoutMs)
}

/** `claude -p` with no tools, none of this machine's settings, nothing saved: JSON out, its result the answer. */
function askClaude(bin: string, instructionsFile: string, request: string, timeoutMs: number): Promise<string | null> {
  const args = ['-p', '--model', CLAUDE_QUICK_MODEL, '--tools', '', '--setting-sources', '', '--no-session-persistence', '--disable-slash-commands', '--system-prompt-file', instructionsFile, '--output-format', 'json', request]
  return run(bin, args, null, timeoutMs, async (out) => {
    const reply = JSON.parse(out) as { is_error?: boolean; result?: string }
    return reply.is_error || typeof reply.result !== 'string' ? null : reply.result
  })
}

const TERMS = `A spoken request about someone's own games, films or music arrives from speech recognition, so expect misheard words. Their collection is too long to show you, so first name what to look for in it.
Reply with JSON only: {"terms": [up to 40 strings]}
- The exact titles they may mean, most likely first: what they said, what it was probably misheard from, and for a description, a kind or a mood, every well-known title (or for music, artist and album) that fits.
- Then single words likely to be in the names or their notes: a series, a character, a genre, a console.`

/**
 * A model at home can't hold a big collection, as Claude and Codex can: for one, the numbers of the lines worth
 * showing it, once it's said what to look for. Null when they can all be shown (or it isn't a model at home).
 */
export async function shortlist(lines: string[], request: string, timeoutMs: number): Promise<number[] | null> {
  if ((await assistantKind()) !== 'local' || lines.reduce((n, l) => n + l.length + 6, 0) < MOST_TEXT * 0.6) return null
  const server = await localServer()
  if (!server) return null
  const reply = await chat(server, [{ role: 'system', content: TERMS }, { role: 'user', content: request }], { json: true, signal: AbortSignal.timeout(timeoutMs) }).catch(() => null)
  let terms: string[] = []
  try {
    const named = (JSON.parse(reply?.text ?? '') as { terms?: unknown }).terms
    if (Array.isArray(named)) terms = named.map(String)
  } catch {
    // Said nothing useful: what was heard has to do.
  }
  return nearest(lines, [request, ...terms])
}

/** The model at home. A list too long for its room isn't asked about at all: it would only see the end of it. Every quick ask wants JSON back. */
async function askLocal(instructionsFile: string, request: string, timeoutMs: number): Promise<string | null> {
  const server = await localServer()
  const instructions = await readFile(instructionsFile, 'utf8').catch(() => null)
  if (!server || instructions === null || instructions.length + request.length > MOST_TEXT) return null
  const messages = [{ role: 'system' as const, content: instructions }, { role: 'user' as const, content: request }]
  return chat(server, messages, { json: true, signal: AbortSignal.timeout(timeoutMs) }).then((r) => r.text || null, () => null)
}

/**
 * `codex exec`, nothing saved and none of this machine's Codex settings, unable to change anything, no web: the
 * instructions then the request on stdin (instructions can be long, longer than a command line's argument may be),
 * its last message (written to a file) the answer.
 */
async function askCodex(bin: string, instructionsFile: string, request: string, timeoutMs: number): Promise<string | null> {
  const instructions = await readFile(instructionsFile, 'utf8').catch(() => null)
  if (instructions === null) return null
  const dir = await mkdtemp(join(tmpdir(), 'pistontv-codex-'))
  const answer = join(dir, 'answer.txt')
  const args = [
    'exec',
    '--ephemeral',
    '--skip-git-repo-check',
    '--ignore-user-config',
    '--sandbox',
    'read-only',
    '--cd',
    dir,
    '--model',
    CODEX_QUICK_MODEL,
    '-c',
    'model_reasoning_effort="low"',
    '-c',
    'web_search="disabled"',
    '--output-last-message',
    answer,
    '-'
  ]
  const prompt = `${instructions.trimEnd()}\n\n---\n\nThe request (answer it straight from the above; don't run any commands):\n${request}\n`
  try {
    return await run(bin, args, prompt, timeoutMs, async () => {
      const text = (await readFile(answer, 'utf8')).trim()
      return text || null
    })
  } finally {
    void rm(dir, { recursive: true, force: true })
  }
}

/** Runs it, `input` on stdin; `read` makes the answer of what it wrote (null when it fails, errs or runs out of time). */
function run(bin: string, args: string[], input: string | null, timeoutMs: number, read: (out: string) => Promise<string | null>): Promise<string | null> {
  return new Promise((resolve) => {
    const child = spawn(bin, args, { cwd: tmpdir(), stdio: [input === null ? 'ignore' : 'pipe', 'pipe', 'ignore'], env: toolEnv() })
    ownHelper(child)
    let out = ''
    let done = false
    const finish = (answer: string | null): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve(answer)
    }
    const timer = setTimeout(() => {
      child.kill()
      finish(null)
    }, timeoutMs)
    child.stdout!.on('data', (chunk: Buffer) => (out += chunk))
    child.on('error', () => finish(null))
    child.on('close', (code) => {
      if (done) return
      if (code !== 0 && input !== null) return finish(null)
      read(out).then(finish, () => finish(null))
    })
    if (input !== null) child.stdin!.end(input)
  })
}
