import { type ChildProcess, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import type { TvPatch, TvStatus } from '../../shared/types'
import { loadConfig, saveConfig } from '../config'
import { ownHelper } from '../helpers'
import { onSteamOS } from '../power'
import { findTvs, tvAt } from './find'
import { hideBox, showBox } from './follow'
import { type FoundTv, homeAddress, type TvConfig, TvError, type TvLink } from './link'
import { rokuLink } from './roku'
import { ASSIGNABLE_BUTTONS } from '../../shared/controls'
import { finishSonyPairing, sonyLink, startSonyPairing } from './sony'
import { volumeHold } from './volumeHold'

// Settings → Controls: the TV comes on, on this box's input, when a controller does, and goes off
// when the box sleeps. Only a controller (or its Home button) turns it on, never just the box
// waking: boxes wake in the night by themselves, and for updates.

type Log = (line: string) => void

let log: Log = () => {}
let found: FoundTv[] = []
let pairing: { tv: FoundTv; clientId: string } | null = null
/** What it's doing now, so that a second press doesn't start another. */
let showing: Promise<void> | null = null
/** Goes up as the box sleeps: anything turning the TV on then stops. */
let sleeps = 0
/** No controller has been touched since the box woke (or pistonTV started). */
let untouched = true

const reason = (err: unknown): string => (err instanceof Error ? err.message : String(err))

function linkTo(tv: TvConfig): TvLink {
  if (tv.brand === 'roku') return rokuLink(tv.ip, tv.mac)
  if (!tv.sony) throw new TvError('Pair with the TV again in Settings → Controls.')
  return sonyLink(tv.ip, tv.mac, tv.sony, (sony) => patchTv({ sony }))
}

const patchTv = (patch: Partial<TvConfig>): Promise<void> => saveConfig((config) => (config.tv ? { tv: { ...config.tv, ...patch } } : {}))

/** The TV's new address, if the router gave it another: found again by its id. */
async function findAgain(tv: TvConfig): Promise<TvConfig | null> {
  const now = (await findTvs()).find((f) => f.id === tv.id)
  if (!now || now.ip === tv.ip) return null
  log(`tv: ${tv.name} moved to another address`)
  await patchTv({ ip: now.ip })
  return { ...tv, ip: now.ip }
}

/** Brings the TV to this box. */
function show(why: string, takeOver: boolean): void {
  if (showing) return
  const at = sleeps
  showing = (async () => {
    const { tv } = await loadConfig()
    if (!tv?.turnOn) return
    const cancelled = (): boolean => sleeps !== at
    const go = (to: TvConfig): Promise<string> => showBox(linkTo(to), { input: to.input, takeOver, cancelled })
    let result = await go(tv)
    if (result === 'no answer') {
      const moved = await findAgain(tv)
      if (moved && !cancelled()) result = await go(moved)
    }
    if (result !== 'already') log(`tv: ${why}: ${result}`)
  })()
    .catch((err) => log(`tv: ${why}: ${reason(err)}`))
    .finally(() => (showing = null))
}

/** A controller was switched on. */
export const controllerOn = (name: string): void => {
  untouched = false
  show(`${name} came on`, false)
}

/** A button on a controller: Home brings the TV here; any, first since the box woke, is someone wanting it on. */
export function controllerButton(home: boolean): void {
  if (home) show('Home pressed', true)
  else if (untouched) show('first button since waking', false)
  untouched = false
}

/** Turns the TV off if it's showing this box. */
export async function turnTvOff(): Promise<void> {
  sleeps++
  const { tv } = await loadConfig()
  if (!tv?.turnOff) return
  try {
    if (await hideBox(linkTo(tv), tv.input)) log('tv: turned off')
  } catch (err) {
    log(`tv: turning it off: ${reason(err)}`)
  }
}

/** Sleep waits for this process, so there's time to turn the TV off first (a few seconds at most: systemd's limit). */
let hold: ChildProcess | null = null
/** Under systemd's own limit for a delay, 5 seconds. */
const HOLD_MS = 4000

function holdSleep(): void {
  if (hold || !onSteamOS()) return
  // It runs until its input closes, so it goes with pistonTV whatever happens to pistonTV.
  const child = spawn('systemd-inhibit', ['--what=sleep', '--who=pistonTV', '--why=Turning the TV off', '--mode=delay', 'cat'], {
    stdio: ['pipe', 'ignore', 'ignore']
  })
  child.on('error', (err) => log(`tv: holding sleep: ${err.message}`))
  child.on('exit', () => {
    if (hold === child) hold = null
  })
  child.stdin?.on('error', () => undefined)
  ownHelper(child)
  hold = child
}

function letSleep(): void {
  hold?.stdin?.end()
  hold = null
}

async function holdIfWanted(): Promise<void> {
  if ((await loadConfig()).tv?.turnOff) holdSleep()
  else letSleep()
}

/** After the TV's settings change, and at the start. */
async function settle(): Promise<void> {
  volumeButton = (await loadConfig()).tv?.volumeButton ?? null
  await holdIfWanted()
}

/** Standard-mapping Select (View, Share, −). */
const SELECT = 8
let volumeButton: number | null = null
let stepping = false

/** The TV's volume, from the controller: a step still on its way isn't queued behind. */
async function stepVolume(direction: 1 | -1): Promise<void> {
  if (stepping) return
  stepping = true
  try {
    const { tv } = await loadConfig()
    if (tv) await linkTo(tv).stepVolume(direction)
  } catch (err) {
    log(`tv: volume: ${reason(err)}`)
  } finally {
    stepping = false
  }
}

export const tvVolume = volumeHold(
  () => volumeButton,
  (direction) => void stepVolume(direction)
)

export function goingToSleep(): void {
  const timer = setTimeout(letSleep, HOLD_MS)
  turnTvOff().finally(() => {
    clearTimeout(timer)
    letSleep()
  })
}

export function awake(): void {
  untouched = true
  holdIfWanted().catch(() => undefined)
}

export function startTv(logger: Log): void {
  log = logger
  settle().catch(() => undefined)
}

// Settings → Controls.

export async function tvStatus(): Promise<TvStatus> {
  const { tv } = await loadConfig()
  if (!tv) return { tv: null }
  // Not the sign-in: the page has no use for it.
  return { tv: { name: tv.name, ip: tv.ip, input: tv.input, turnOn: tv.turnOn, turnOff: tv.turnOff, volumeButton: tv.volumeButton } }
}

export async function searchTvs(): Promise<FoundTv[]> {
  found = await findTvs()
  return found
}

export async function checkTv(address: string): Promise<FoundTv> {
  const ip = homeAddress(address)
  if (!ip) throw new TvError('Type the TV’s address on your network, e.g. 192.168.1.50')
  const tv = await tvAt(ip)
  if (!tv) throw new TvError(`No Sony or Roku TV answered at ${ip}. Is it on?`)
  found = [...found.filter((f) => f.id !== tv.id), tv]
  return tv
}

/** Starts setting up a found TV: true if it's now showing a PIN to type. */
export async function addTv(id: string): Promise<boolean> {
  const tv = found.find((f) => f.id === id)
  if (!tv) throw new TvError('That TV has gone. Search again.')
  if (tv.brand === 'sony') {
    const clientId = `pistonTV:${randomUUID()}`
    await startSonyPairing(tv.ip, clientId)
    pairing = { tv, clientId }
    return true
  }
  await keep({ ...tv, input: 1, turnOn: true, turnOff: true, volumeButton: SELECT })
  return false
}

export async function finishTv(pin: string): Promise<void> {
  if (!pairing) throw new TvError('Choose the TV again.')
  const { tv, clientId } = pairing
  const sony = await finishSonyPairing(tv.ip, clientId, pin.trim())
  pairing = null
  await keep({ ...tv, input: 1, turnOn: true, turnOff: true, volumeButton: SELECT, sony })
}

/** Saves a TV. It's most likely showing this box right now, which says which input that is. */
async function keep(tv: TvConfig): Promise<void> {
  await saveConfig({ tv })
  const input = await linkTo(tv)
    .input()
    .catch(() => null)
  if (input) await patchTv({ input })
  log(`tv: set up ${tv.name}, input ${input ?? 'not known: HDMI 1 until chosen'}`)
  await settle()
}

export async function setTv(patch: TvPatch): Promise<void> {
  const clean: Partial<TvConfig> = {}
  if (typeof patch.turnOn === 'boolean') clean.turnOn = patch.turnOn
  if (typeof patch.turnOff === 'boolean') clean.turnOff = patch.turnOff
  if (Number.isInteger(patch.input) && patch.input! >= 1 && patch.input! <= 4) clean.input = patch.input
  if (patch.volumeButton === null || (Number.isInteger(patch.volumeButton) && ASSIGNABLE_BUTTONS.includes(patch.volumeButton!))) clean.volumeButton = patch.volumeButton
  await patchTv(clean)
  await settle()
}

export async function forgetTv(): Promise<void> {
  await saveConfig({ tv: undefined })
  await settle()
}

/** Try it: off, a pause, then on again and back to this box, saying what went wrong if it did. */
export async function testTv(): Promise<void> {
  const { tv } = await loadConfig()
  if (!tv) throw new TvError('Set up a TV first.')
  const link = linkTo(tv)
  if ((await link.isOn()) === null) throw new TvError(`${tv.name} isn’t answering`)
  await link.turnOff()
  await new Promise((resolve) => setTimeout(resolve, 8000))
  const result = await showBox(link, { input: tv.input, takeOver: true })
  log(`tv: test: ${result}`)
  if (result === 'no answer') throw new TvError('The TV went off but didn’t come back on. Turn on Remote start (or Fast TV start) in its settings.')
  if (result === 'not switched') throw new TvError(`The TV came on but didn’t switch to HDMI ${tv.input}`)
}
