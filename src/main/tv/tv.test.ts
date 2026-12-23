import { describe, expect, it } from 'vitest'
import { hideBox, showBox } from './follow'
import { homeAddress, magicPacket, type TvLink } from './link'
import { rokuPort, rokuTv } from './roku'
import { cookieFrom, sonyPort } from './sony'

/** A pretend TV with its own clock. `deafFor`: ignores "on" that long; `silentFor`: doesn't answer at all. */
function pretend(start: { on: boolean; input: number | null; deafFor?: number; silentFor?: number; missesSwitches?: number }) {
  let clock = 0
  let { on, input } = start
  let misses = start.missesSwitches ?? 0
  const calls: string[] = []
  const link: TvLink = {
    isOn: async () => (clock < (start.silentFor ?? 0) ? null : on),
    turnOn: async () => {
      calls.push('on')
      if (clock >= (start.deafFor ?? 0)) on = true
    },
    turnOff: async () => {
      calls.push('off')
      on = false
    },
    input: async () => input,
    setInput: async (port) => {
      calls.push(`input ${port}`)
      if (misses-- <= 0) input = port
    },
    stepVolume: async () => undefined
  }
  const time = { now: () => clock, sleep: async (ms: number) => void (clock += ms) }
  return { link, calls, time, state: () => ({ on, input }) }
}

describe('bringing the TV to this box', () => {
  it('turns on a TV that is off, and switches it', async () => {
    const tv = pretend({ on: false, input: 2 })
    expect(await showBox(tv.link, { input: 1, takeOver: false, ...tv.time })).toBe('switched')
    expect(tv.state()).toEqual({ on: true, input: 1 })
  })
  it('does nothing when this box is already on screen', async () => {
    const tv = pretend({ on: true, input: 1 })
    expect(await showBox(tv.link, { input: 1, takeOver: true, ...tv.time })).toBe('already')
    expect(tv.calls).toEqual([])
  })
  it('leaves a TV showing something else, unless Home was pressed', async () => {
    for (const input of [2, null]) {
      const tv = pretend({ on: true, input })
      expect(await showBox(tv.link, { input: 1, takeOver: false, ...tv.time })).toBe('left')
      expect(tv.calls).toEqual([])
      expect(await showBox(tv.link, { input: 1, takeOver: true, ...tv.time })).toBe('switched')
    }
  })
  it('does not take a TV over because the box’s own network was slow to wake', async () => {
    const tv = pretend({ on: true, input: 2, silentFor: 3000 })
    expect(await showBox(tv.link, { input: 1, takeOver: false, ...tv.time })).toBe('left')
    expect(tv.calls).toEqual([])
  })
  it('asks again when the TV misses the first commands', async () => {
    const tv = pretend({ on: false, input: 2, deafFor: 7000, missesSwitches: 2 })
    expect(await showBox(tv.link, { input: 1, takeOver: false, ...tv.time })).toBe('switched')
    expect(tv.calls.filter((c) => c === 'on').length).toBeGreaterThan(1)
    expect(tv.calls.filter((c) => c === 'input 1').length).toBe(3)
  })
  it('gives up on a TV that never answers', async () => {
    const tv = pretend({ on: false, input: null, silentFor: Infinity, deafFor: Infinity })
    expect(await showBox(tv.link, { input: 1, takeOver: false, ...tv.time })).toBe('no answer')
  })
  it('stops when the box goes to sleep', async () => {
    const tv = pretend({ on: false, input: 1, deafFor: Infinity })
    expect(await showBox(tv.link, { input: 1, takeOver: false, cancelled: () => tv.time.now() > 5000, ...tv.time })).toBe('cancelled')
  })
})

describe('turning the TV off', () => {
  it('only when it shows this box', async () => {
    const here = pretend({ on: true, input: 1 })
    expect(await hideBox(here.link, 1)).toBe(true)
    expect(here.state().on).toBe(false)
    for (const other of [pretend({ on: true, input: 2 }), pretend({ on: true, input: null }), pretend({ on: false, input: 1 })]) {
      expect(await hideBox(other.link, 1)).toBe(false)
      expect(other.calls).toEqual([])
    }
  })
})

describe('what the TVs say', () => {
  it('reads Sony inputs, by port or by the device on it', () => {
    expect(sonyPort('extInput:hdmi?port=4')).toBe(4)
    expect(sonyPort('extInput:cec?type=player&port=2&logicalAddr=b')).toBe(2)
    expect(sonyPort('extInput:component?port=1')).toBe(null)
    expect(sonyPort(undefined)).toBe(null)
  })
  it('finds the sign-in among Sony’s cookies', () => {
    expect(cookieFrom(['auth=abc123; Path=/sony/; Max-Age=1209600'])).toBe('auth=abc123')
    expect(cookieFrom([])).toBe(null)
  })
  it('knows a Roku TV from a Roku stick', () => {
    const xml = '<device-info><serial-number>X1</serial-number><is-tv>true</is-tv><network-type>wifi</network-type><wifi-mac>aa:bb:cc:dd:ee:ff</wifi-mac><friendly-device-name>Den</friendly-device-name></device-info>'
    expect(rokuTv(xml, '192.168.1.9')).toEqual({ brand: 'roku', id: 'X1', name: 'Den', ip: '192.168.1.9', mac: 'aa:bb:cc:dd:ee:ff' })
    expect(rokuTv(xml.replace('true', 'false'), '192.168.1.9')).toBe(null)
    expect(rokuPort('<active-app><app id="tvinput.hdmi3" type="tvin">HDMI 3</app></active-app>')).toBe(3)
    expect(rokuPort('<active-app><app id="12">Netflix</app></active-app>')).toBe(null)
  })
  it('keeps to the home network', () => {
    expect(homeAddress(' 192.168.1.50 ')).toBe('192.168.1.50')
    for (const bad of ['8.8.8.8', 'tv.example.com', '192.168.1.50:80', '172.32.0.1']) expect(homeAddress(bad)).toBe(null)
  })
  it('makes a wake packet', () => {
    expect(magicPacket('AA:BB:CC:DD:EE:FF')?.length).toBe(102)
    expect(magicPacket('')).toBe(null)
  })
})
