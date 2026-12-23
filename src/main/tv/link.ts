import { createSocket } from 'node:dgram'
import { isIPv4 } from 'node:net'

// What pistonTV needs of a TV, whatever its brand: each brand's file (sony.ts, roku.ts) makes one of these.

/** How to reach and sign in to the TV, as config.json keeps it. */
export interface TvConfig {
  brand: TvBrand
  /** The same TV whatever address the router gives it (its network card's own address). */
  id: string
  name: string
  ip: string
  /** For waking it over the network. */
  mac: string
  /** The HDMI input this box is on (1 to 4). */
  input: number
  /** Turn the TV on, on this box's input, when a controller comes on. */
  turnOn: boolean
  /** Turn it off when the box goes to sleep, if it's showing this box. */
  turnOff: boolean
  /** The controller button (standard-mapping number) that makes the D-pad its volume, or null for none. */
  volumeButton: number | null
  /** Sony: what pairing gave. */
  sony?: SonyAuth
}

export type TvBrand = 'sony' | 'roku'

export interface SonyAuth {
  clientId: string
  pin: string
  cookie: string
}

/** A TV found on the network, not set up yet. */
export type FoundTv = Pick<TvConfig, 'brand' | 'id' | 'name' | 'ip' | 'mac'>

export interface TvLink {
  /** On (true), in standby (false), or not answering (null). */
  isOn(): Promise<boolean | null>
  /** Asks it to turn on; it may take a while, and may need asking again. */
  turnOn(): Promise<void>
  turnOff(): Promise<void>
  /** The HDMI input on screen, or null for anything else (an app, live TV, its home screen). */
  input(): Promise<number | null>
  setInput(port: number): Promise<void>
  /** One step up (1) or down (-1), as its remote does it: a sound system on the TV follows. */
  stepVolume(direction: 1 | -1): Promise<void>
}

/** A failure worth showing as it is. */
export class TvError extends Error {}

export const REQUEST_MS = 3000

/** Only an address on the home network: nothing about the TV goes anywhere else. */
export function homeAddress(text: string): string | null {
  const ip = text.trim()
  if (!isIPv4(ip)) return null
  const [a, b] = ip.split('.').map(Number)
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) ? ip : null
}

/** The Wake-on-LAN packet for a network card, or null if that isn't a card's address. */
export function magicPacket(mac: string): Buffer | null {
  const hex = mac.replace(/[^0-9a-f]/gi, '')
  if (hex.length !== 12) return null
  return Buffer.concat([Buffer.alloc(6, 0xff), ...Array.from({ length: 16 }, () => Buffer.from(hex, 'hex'))])
}

/** Sends the Wake-on-LAN packet to everything on the network. Never fails: the TV may be reachable without it. */
export function wake(mac: string): Promise<void> {
  const packet = magicPacket(mac)
  if (!packet) return Promise.resolve()
  return new Promise((resolve) => {
    const socket = createSocket('udp4')
    const done = (): void => {
      try {
        socket.close()
      } catch {
        // Already closed.
      }
      resolve()
    }
    socket.on('error', done)
    socket.bind(() => {
      socket.setBroadcast(true)
      socket.send(packet, 9, '255.255.255.255', done)
    })
  })
}
