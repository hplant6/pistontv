import { type FoundTv, REQUEST_MS, TvError, type TvLink, wake } from './link'

// TVs with Roku built in (TCL, Hisense, Roku's own and others), through Roku's External Control
// Protocol (developer.roku.com). No pairing, but Settings → System → Advanced system settings →
// Control by mobile apps on the TV has to allow it.

async function get(ip: string, path: string): Promise<string> {
  const reply = await fetch(`http://${ip}:8060/${path}`, { redirect: 'error', signal: AbortSignal.timeout(REQUEST_MS) })
  if (!reply.ok) throw new Error(`${path}: ${reply.status}`)
  return reply.text()
}

/** Roku's replies are flat XML. */
export function field(xml: string, name: string): string {
  return new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)?.[1].trim() ?? ''
}

export function rokuTv(xml: string, ip: string): FoundTv | null {
  // A Roku stick or box has no inputs to switch.
  if (field(xml, 'is-tv') !== 'true') return null
  // It answers from whichever it's connected by.
  const mac = field(xml, 'network-type') === 'ethernet' ? field(xml, 'ethernet-mac') : field(xml, 'wifi-mac')
  const name = field(xml, 'friendly-device-name') || field(xml, 'model-name') || 'Roku TV'
  return { brand: 'roku', id: field(xml, 'serial-number') || mac, name, ip, mac }
}

export async function identifyRoku(ip: string): Promise<FoundTv | null> {
  try {
    return rokuTv(await get(ip, 'query/device-info'), ip)
  } catch {
    return null
  }
}

/** The HDMI input among Roku's "apps": its inputs are tvinput.hdmi1 and so on. */
export function rokuPort(xml: string): number | null {
  const port = /<app\b[^>]*\bid="tvinput\.hdmi(\d+)"/.exec(xml)
  return port ? Number(port[1]) : null
}

export function rokuLink(ip: string, mac: string): TvLink {
  const press = async (key: string): Promise<void> => {
    const reply = await fetch(`http://${ip}:8060/keypress/${key}`, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(REQUEST_MS) })
    if (reply.status === 401 || reply.status === 403)
      throw new TvError('The TV isn’t letting pistonTV control it. On the TV: Settings → System → Advanced system settings → Control by mobile apps → Enabled.')
    if (!reply.ok) throw new Error(`${key}: ${reply.status}`)
  }
  return {
    isOn: async () => {
      try {
        const mode = field(await get(ip, 'query/device-info'), 'power-mode')
        return mode ? mode === 'PowerOn' : null
      } catch {
        return null
      }
    },
    turnOn: async () => {
      await wake(mac)
      await press('PowerOn')
    },
    turnOff: () => press('PowerOff'),
    input: async () => rokuPort(await get(ip, 'query/active-app')),
    setInput: (port) => press(`InputHDMI${port}`),
    stepVolume: (direction) => press(direction > 0 ? 'VolumeUp' : 'VolumeDown')
  }
}
