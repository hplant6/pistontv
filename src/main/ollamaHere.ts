// Ollama on this box, for Local AI (Henry 2026-12-28: nearly everyone will run their model here): installed from the couch, into the
// home folder, with no password and nothing of SteamOS's touched, so its updates leave it be. It answers this machine only.
// An Ollama that's here already is used as it is. Ours is one version, tried on SteamOS, checked against the sum below.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { access, mkdir, readdir, readFile, rename, rm, statfs } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as WebReadableStream } from 'node:stream/web'
import { TESTED_MODELS } from '../shared/localModels'
import type { LocalSetup } from '../shared/types'
import { toolEnv } from './assistant'

export const HERE_URL = 'http://127.0.0.1:11434'
const VERSION = '0.40.26'
const ARCHIVE = `https://github.com/ollama/ollama/releases/download/v${VERSION}/ollama-linux-amd64.tar.zst`
const SHA256 = 'af4d3fd9162092b20626fcf1c28903d45fffe4b32a58a10343121467122a802d'
const ARCHIVE_BYTES = 1757318934
const DIR = join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'pistontv-ollama')
const BIN = join(DIR, 'app', 'bin', 'ollama')
const UNIT = 'pistontv-ollama'
/** Left free on the disk, whatever's downloaded. */
const SPARE_BYTES = 5e9

const exists = (path: string): Promise<boolean> => access(path).then(() => true, () => false)

function run(command: string, args: string[], signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: toolEnv(), stdio: ['ignore', 'pipe', 'pipe'], signal })
    let out = ''
    let err = ''
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(err.trim().split('\n').pop() || `${command} stopped (${code})`))))
  })
}

/** The graphics card's memory in bytes, the biggest card's; null when it can't be told. */
export async function graphicsMemory(drm = '/sys/class/drm'): Promise<number | null> {
  const cards = (await readdir(drm).catch(() => [] as string[])).filter((c) => /^card\d+$/.test(c))
  const amd = await Promise.all(cards.map((c) => readFile(join(drm, c, 'device', 'mem_info_vram_total'), 'utf8').then(Number, () => 0)))
  const nvidia = (await run('nvidia-smi', ['--query-gpu=memory.total', '--format=csv,noheader,nounits']).catch(() => '')).split('\n').map((mb) => (Number(mb) || 0) * 2 ** 20)
  return Math.max(0, ...amd, ...nvidia) || null
}

const answers = (): Promise<boolean> => fetch(`${HERE_URL}/api/version`, { signal: AbortSignal.timeout(1500) }).then((r) => r.ok, () => false)

let starting: Promise<boolean> | null = null
/** Ollama running on this box, started when it's ours and isn't; false when there's none. */
export function ensureOllama(): Promise<boolean> {
  return (starting ??= start().finally(() => (starting = null)))
}
async function start(): Promise<boolean> {
  if (await answers()) return true
  if (!(await exists(BIN))) return false
  // On its own rather than as our child: it outlives an update's restart, and sleep. (One failed earlier may still hold the name.)
  await run('systemctl', ['--user', 'reset-failed', `${UNIT}.service`]).catch(() => {})
  await run('systemd-run', ['--user', '--quiet', '--collect', `--unit=${UNIT}`, '-E', 'OLLAMA_HOST=127.0.0.1:11434', '-E', `OLLAMA_MODELS=${join(DIR, 'models')}`, '-E', 'OLLAMA_VULKAN=1', BIN, 'serve']).catch(() => {})
  for (let i = 0; i < 40; i++) {
    if (await answers()) return true
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return false
}

async function installed(): Promise<string[]> {
  const body = (await (await fetch(`${HERE_URL}/api/tags`, { signal: AbortSignal.timeout(4000) })).json()) as { models?: { name: string }[] }
  return (body.models ?? []).map((m) => m.name)
}

let busy: LocalSetup['busy'] = null
let stop: AbortController | null = null
let failed: string | null = null

/** How it stands: the card, the room, what's here, and what's being fetched. */
export async function localSetup(): Promise<LocalSetup> {
  // (Started if it's ours and asleep: it's what knows which models are here.)
  const here = await ensureOllama()
  const [vram, disk, models] = await Promise.all([memory(), statfs(homedir()).catch(() => null), here ? installed().catch(() => []) : []])
  return { possible: process.platform === 'linux' && process.arch === 'x64', url: HERE_URL, ollama: here || (await exists(BIN)), vram, free: disk ? disk.bavail * disk.bsize : null, models, busy, failed }
}
let card: Promise<number | null> | null = null
const memory = (): Promise<number | null> => (card ??= graphicsMemory())

/** Fetches a tested model, and Ollama first when there's none here. Resolves true once the model's ready to use. */
export async function installModel(name: string): Promise<boolean> {
  const model = TESTED_MODELS.find((m) => m.name === name && m.offer)
  if (!model || busy) return false
  const mine = new AbortController()
  stop = mine
  failed = null
  busy = { model: name, step: 'ollama', done: 0, total: 0 }
  try {
    const haveOllama = await ensureOllama()
    const disk = await statfs(homedir())
    // (The archive goes once it's unpacked, but for a while both are there.)
    const wanted = model.size + SPARE_BYTES + (haveOllama ? 0 : ARCHIVE_BYTES * 2)
    if (disk.bavail * disk.bsize < wanted) throw new Error(`Not enough room: it needs ${Math.ceil(wanted / 1e9)} GB free`)
    if (!haveOllama) {
      await installOllama(mine.signal)
      if (!(await ensureOllama())) throw new Error('Ollama was installed, but didn’t start')
    }
    mine.signal.throwIfAborted()
    busy = { model: name, step: 'model', done: 0, total: model.size }
    await pull(name, mine.signal)
    return true
  } catch (err) {
    failed = mine.signal.aborted ? null : err instanceof Error ? err.message : String(err)
    return false
  } finally {
    busy = null
    stop = null
  }
}

/** Stops what's being fetched. What's arrived of a model is kept, so it carries on from there next time. */
export const cancelInstall = (): void => stop?.abort()

async function installOllama(signal: AbortSignal): Promise<void> {
  const archive = join(DIR, 'ollama.tar.zst')
  const fresh = join(DIR, 'app.new')
  await mkdir(DIR, { recursive: true })
  await rm(fresh, { recursive: true, force: true })
  try {
    const response = await fetch(ARCHIVE, { headers: { 'User-Agent': 'pistonTV' }, signal })
    if (!response.ok || !response.body) throw new Error(`Ollama’s download failed (${response.status})`)
    const hash = createHash('sha256')
    let done = 0
    const count = new Transform({
      transform(chunk: Buffer, _encoding, next) {
        hash.update(chunk)
        done += chunk.length
        busy = { ...busy!, done, total: ARCHIVE_BYTES }
        next(null, chunk)
      }
    })
    await pipeline(Readable.fromWeb(response.body as WebReadableStream<Uint8Array>), count, createWriteStream(archive), { signal })
    if (hash.digest('hex') !== SHA256) throw new Error('Ollama’s download arrived damaged. Try again')
    await mkdir(fresh, { recursive: true })
    // Nearly all of it is for NVIDIA cards.
    const nvidia = await exists('/dev/nvidiactl')
    await run('tar', ['--zstd', '-xf', archive, '-C', fresh, ...(nvidia ? [] : ['--exclude=lib/ollama/cuda_*'])], signal)
    await rm(join(DIR, 'app'), { recursive: true, force: true })
    await rename(fresh, join(DIR, 'app'))
  } finally {
    await rm(archive, { force: true })
    await rm(fresh, { recursive: true, force: true })
  }
}

async function pull(model: string, signal: AbortSignal): Promise<void> {
  const response = await fetch(`${HERE_URL}/api/pull`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model }), signal })
  if (!response.ok || !response.body) throw new Error(`Ollama answered ${response.status}`)
  // One line per bit of news: each part of the model by its digest, with how much of it has come.
  const parts = new Map<string, number>()
  let rest = ''
  let finished = false
  const read = (line: string): void => {
    if (!line.trim()) return
    const news = JSON.parse(line) as { status?: string; digest?: string; completed?: number; error?: string }
    if (news.error) throw new Error(news.error)
    if (news.status === 'success') finished = true
    if (!news.digest) return
    parts.set(news.digest, news.completed ?? 0)
    busy = { ...busy!, done: Math.min(busy!.total, [...parts.values()].reduce((a, b) => a + b, 0)) }
  }
  const decoder = new TextDecoder()
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n')
    rest = lines.pop()!
    lines.forEach(read)
  }
  read(rest)
  if (!finished) throw new Error('The download was cut short. Try again: it carries on from there')
}

/** Deletes one of the tested models from this box. */
export async function removeModel(name: string): Promise<void> {
  if (busy || !TESTED_MODELS.some((m) => m.name === name)) return
  const response = await fetch(`${HERE_URL}/api/delete`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: name }), signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`Ollama answered ${response.status}`)
}
