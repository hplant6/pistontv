import { closeSync, mkdirSync, openSync, readdirSync, rmSync, statSync, truncateSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

// How each game pistonTV runs itself went (Henry 2026-12-27): when it started, how long it ran, how it ended and the
// last of what its emulator said. For "why won't this game start?": before this an emulator that gave up after two
// seconds left nothing behind. Kept on the box, the last few only.

export interface LaunchRecord {
  id: string
  /** Unix ms. */
  at: number
  /** The program and what it was given. */
  command: string[]
  /** It never ran: why. */
  error?: string
  /** Once it's over: how long it ran, and how it ended. */
  seconds?: number
  code?: number | null
  signal?: string | null
  /** Closed from pistonTV (Select + Start), so however it ended was asked for. */
  closed?: boolean
  /** The last of what it printed. */
  said?: string
}

const DIR = join(homedir(), '.cache', 'steamtv')
const FILE = join(DIR, 'launches.json')
const OUTPUT = join(DIR, 'launch-output')
const KEPT = 30
/** What it says is written to a file, not a pipe: an emulator outlives a pistonTV that restarts, and a pipe would go with it. */
const OUTPUT_MAX = 4 * 1024 * 1024
const SAID_MAX = 6000

let records: LaunchRecord[] | null = null
const running = new Set<LaunchRecord>()

export async function launches(): Promise<LaunchRecord[]> {
  records ??= await readFile(FILE, 'utf8').then((t) => JSON.parse(t) as LaunchRecord[], () => [])
  return records
}
let writing: Promise<unknown> = Promise.resolve()
function save(): Promise<unknown> {
  return (writing = writing.then(async () => {
    await mkdir(DIR, { recursive: true })
    // Owner-only, as the log: it has the names of games in it.
    await writeFile(FILE, JSON.stringify(records), { mode: 0o600 })
  }).catch((err) => console.error('steamtv: launches:', err)))
}

/** A place for what a program says: hand `fd` to it, then close it here. Null when there's none to be had (a full drive). */
export function outputFile(): { fd: number; path: string } | null {
  try {
    mkdirSync(OUTPUT, { recursive: true })
    // Left by a pistonTV that closed first; one still being written to just loses its name.
    if (!running.size) for (const old of readdirSync(OUTPUT)) rmSync(join(OUTPUT, old), { force: true })
    const path = join(OUTPUT, `${Date.now()}.log`)
    return { fd: openSync(path, 'a', 0o600), path }
  } catch {
    return null
  }
}
export const closeOutput = (output: { fd: number } | null): void => void (output && closeSync(output.fd))

const alive = (group: number): boolean => {
  try {
    process.kill(-group, 0)
    return true
  } catch {
    return false
  }
}

export async function noteStart(id: string, command: string[]): Promise<LaunchRecord> {
  const all = await launches()
  const record: LaunchRecord = { id, at: Date.now(), command }
  records = [...all, record].slice(-KEPT)
  running.add(record)
  void save()
  return record
}

/** Emulators that say a great deal don't fill the drive. */
export function watchOutput(path: string | undefined): () => void {
  if (!path) return () => {}
  const timer = setInterval(() => {
    try {
      if (statSync(path).size > OUTPUT_MAX) truncateSync(path, 0)
    } catch {
      clearInterval(timer)
    }
  }, 10_000)
  return () => clearInterval(timer)
}

/** It's over (or never began). A program that leaves another running in its place isn't over until that is. */
export async function noteEnd(record: LaunchRecord, end: Partial<LaunchRecord>, output?: string, group?: number, seconds?: () => number): Promise<void> {
  // (Only one that ended well: one that failed has nothing to hand over to.)
  while (group && end.code === 0 && alive(group)) await new Promise((r) => setTimeout(r, 2000))
  Object.assign(record, end, seconds && { seconds: Math.round(seconds() * 10) / 10 })
  running.delete(record)
  if (output) {
    const text = await readFile(output, 'utf8').catch(() => '')
    if (text) record.said = plainText(text).slice(-SAID_MAX)
    await rm(output, { force: true }).catch(() => {})
  }
  await save()
  if (endedBadly(record)) onTrouble(record)
}

/** Select + Start: what's running is being closed because they asked. */
export function noteClosing(): void {
  for (const record of running) record.closed = true
}

/** Gave up by itself as it started: not one that was played, or closed. */
export function endedBadly(r: LaunchRecord): boolean {
  if (r.error) return true
  if (r.closed || r.seconds === undefined) return false
  return r.seconds < 8 || (r.seconds < 25 && (!!r.signal || !!r.code))
}

let onTrouble: (record: LaunchRecord) => void = () => {}
export const setTroubleListener = (listener: typeof onTrouble): void => void (onTrouble = listener)

/** Without colours and other terminal codes. */
// eslint-disable-next-line no-control-regex
export const plainText = (text: string): string => text.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/[^\x09\x0a\x20-\uffff]/g, '')

const TELLING = /error|fail|fatal|missing|not found|no such|cannot|can'?t|could ?n[o']t|unable|unsupported|invalid|corrupt|bios|firmware|\bkeys?\b|denied|segfault|segmentation|abort|vulkan|crash|unhandled/i

/** The lines worth reading: what went wrong, then the last few, each once. */
export function tellingLines(text: string, most = 24): string[] {
  const lines = plainText(text).split('\n').map((l) => l.trim().split(homedir()).join('~').slice(0, 240)).filter(Boolean)
  // The same complaint every frame, but for its numbers, is one.
  const seen = new Set<string>()
  const once = lines.filter((l) => {
    const key = l.replace(/[0-9a-f]*\d[0-9a-f]*/gi, '#')
    return !seen.has(key) && seen.add(key)
  })
  const last = new Set(once.slice(-6))
  return once.filter((l) => last.has(l) || TELLING.test(l)).slice(-most)
}

/** "today 14:02: closed by itself after 2.1 seconds (exit code 1)" */
export function howItWent(r: LaunchRecord, now = Date.now()): string {
  const minutes = Math.round((now - r.at) / 60_000)
  const when = minutes < 1 ? 'just now' : minutes < 90 ? `${minutes} minutes ago` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} hours ago` : `${Math.round(minutes / 1440)} days ago`
  const with_ = basename(r.command[0]) === 'flatpak' ? r.command[2] : basename(r.command[0] ?? '')
  const how = r.error
    ? `didn't run: ${r.error}`
    : r.seconds === undefined
      ? 'no end recorded (still running, or pistonTV closed first)'
      : `${r.closed ? 'closed by them' : 'ended by itself'} after ${r.seconds} seconds${r.signal ? ` (stopped by ${r.signal})` : r.code ? ` (exit code ${r.code})` : ''}`
  return `${when}, in ${with_}: ${how}${endedBadly(r) ? ' — it gave up as it started' : ''}`
}
