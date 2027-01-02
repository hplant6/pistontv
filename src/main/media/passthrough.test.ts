import { afterEach, beforeEach, expect, test, vi } from 'vitest'
vi.mock('electron', () => ({ app: { getPath: () => '/tmp' }, powerMonitor: { on: () => undefined } }))
const { codecsOf, passthroughReady, passthroughWatch, clearPassthroughLeftovers } = await import('./passthrough')

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const TV = { index: 5, name: 'hdmi', properties: { 'iec958.codecs': '["PCM","DTS","AC3","EAC3"]' } }
const stream = (index: number, binary: string, sink = 5): object => ({ index, sink, properties: { 'application.process.binary': binary, 'object.id': String(index + 100) } })

/** A stand-in for pactl and pw-metadata. */
function box(streams: ReturnType<typeof stream>[], sink: object = TV) {
  const said: string[] = []
  const run = async (command: string, args: string[]): Promise<string> => {
    const line = [command, ...args].join(' ')
    if (line.endsWith('list sinks')) return JSON.stringify([{ index: 9, name: 'usb' }, sink])
    if (line.endsWith('get-default-sink')) return 'hdmi\n'
    if (line.endsWith('list sink-inputs')) return JSON.stringify(streams)
    if (line.endsWith('list modules short')) return '12\tmodule-x\t\n40\tmodule-null-sink\tsink_name=pistontv_aside\n'
    said.push(line)
    if (args[0] === 'move-sink-input') (streams.find((s) => (s as { index: number }).index === Number(args[1])) as { sink: number }).sink = 77
    return args[0] === 'load-module' ? '40\n' : ''
  }
  return { run, said }
}

test('only formats the TV or receiver takes are passed through', async () => {
  expect(codecsOf(TV)).toEqual(['AC3', 'EAC3', 'DTS'])
  expect(codecsOf({ ...TV, properties: { 'iec958.codecs': '["PCM","DTS-HD","TrueHD"]' } })).toEqual(['TrueHD', 'DTS-HD'])
  expect((await passthroughReady(() => undefined, box([]).run))?.codecs).toBe('ac3,eac3,dts')
  expect(await passthroughReady(() => undefined, box([], { ...TV, properties: { 'iec958.codecs': '["PCM"]' } }).run)).toBeNull()
  expect(await passthroughReady(() => undefined, async () => Promise.reject(new Error('no pactl')))).toBeNull()
})

test("the silent stream and pistonTV's own step aside, and go back after", async () => {
  const { run, said } = box([stream(1, 'sd_dummy'), stream(2, 'vaportv'), stream(3, 'mpv'), stream(4, 'steamwebhelper', 9)])
  const ready = (await passthroughReady(() => undefined, run))!
  expect(await ready.clear()).toBe(true)
  expect(said.filter((line) => line.includes('move-sink-input'))).toEqual(['pactl move-sink-input 1 pistontv_aside', 'pactl move-sink-input 2 pistontv_aside'])
  await ready.restore()
  expect(said).toContain('pw-metadata -d 101 target.object')
  expect(said.at(-1)).toBe('pactl unload-module 40')
  // Nothing moves once it's over.
  expect(await ready.clear()).toBe(false)
})

test("another program's sound isn't taken away: the output just isn't free yet", async () => {
  const ready = (await passthroughReady(() => undefined, box([stream(1, 'sd_dummy'), stream(4, 'steamwebhelper')]).run))!
  expect(await ready.clear()).toBe(false)
})

test('what a crash left behind is cleared away', async () => {
  const { run, said } = box([])
  await clearPassthroughLeftovers(run)
  expect(said).toEqual(['pactl unload-module 40'])
})

test('a film changes over once the output is free, and goes back to decoded sound if it stands still', async () => {
  let free = false
  let at: number | null = 0
  let moving = true
  const set: string[] = []
  const passing = vi.fn()
  const watch = passthroughWatch(
    { codecs: 'dts', clear: async () => free },
    { set: (codecs) => set.push(codecs), position: () => (at === null ? null : moving ? (at += 0.5) : at), onPassing: passing, log: () => undefined },
    false
  )
  await vi.advanceTimersByTimeAsync(6000)
  expect(set).toEqual([])
  free = true
  await vi.advanceTimersByTimeAsync(3000)
  expect(set).toEqual(['dts'])
  expect(passing).toHaveBeenCalledOnce()
  // Paused for a long while is not standing still.
  const kept = at
  at = null
  await vi.advanceTimersByTimeAsync(20_000)
  at = kept
  await vi.advanceTimersByTimeAsync(5000)
  expect(set).toEqual(['dts'])
  moving = false
  await vi.advanceTimersByTimeAsync(6000)
  expect(set).toEqual(['dts', ''])
  // For good, this film.
  moving = true
  await vi.advanceTimersByTimeAsync(20_000)
  expect(set).toHaveLength(2)
  watch.stop()
})
