import { type FoundTv, REQUEST_MS, type SonyAuth, TvError, type TvLink, wake } from './link'

// Sony BRAVIA TVs, through the control Sony builds in (the BRAVIA REST API, pro-bravia.sony.net).
// Pairing: the TV shows a PIN, which gives a cookie good for two weeks; the PIN gets the next one.

type Reply = { result?: unknown[]; error?: [number, string] }

async function post(ip: string, service: string, method: string, params: unknown[], headers: Record<string, string> = {}): Promise<Response> {
  return fetch(`http://${ip}/sony/${service}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ method, id: 1, params, version: '1.0' }),
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_MS)
  })
}

/** Calls that need no pairing. */
async function ask(ip: string, method: string): Promise<Reply> {
  return (await (await post(ip, 'system', method, [])).json()) as Reply
}

/** The Sony TV at an address, or null if there isn't one. */
export async function identifySony(ip: string): Promise<FoundTv | null> {
  try {
    const info = (await ask(ip, 'getInterfaceInformation')).result?.[0] as { productCategory?: string; modelName?: string } | undefined
    if (info?.productCategory !== 'tv') return null
    const functions = ((await ask(ip, 'getSystemSupportedFunction')).result?.[0] ?? []) as { option: string; value: string }[]
    const mac = functions.find((f) => f.option === 'WOL')?.value ?? ''
    return { brand: 'sony', id: mac || `sony-${info.modelName}`, name: `Sony ${info.modelName ?? 'TV'}`, ip, mac }
  } catch {
    return null
  }
}

const register = (ip: string, clientId: string, headers: Record<string, string> = {}): Promise<Response> =>
  post(
    ip,
    'accessControl',
    'actRegister',
    [{ clientid: clientId, nickname: 'pistonTV', level: 'private' }, [{ value: 'yes', function: 'WOL' }]],
    headers
  )

export function cookieFrom(setCookie: string[]): string | null {
  for (const line of setCookie) {
    const auth = /(?:^|;\s*)(auth=[^;]+)/.exec(line)
    if (auth) return auth[1]
  }
  return null
}

/** Has the TV show its PIN. */
export async function startSonyPairing(ip: string, clientId: string): Promise<void> {
  const reply = await register(ip, clientId)
  // 401 is the usual answer: "now showing a PIN".
  if (reply.status === 401 || reply.ok) return
  throw new TvError('The TV wouldn’t start pairing. Turn it on, and check Remote device settings in its network settings.')
}

/** The sign-in a PIN gives. */
export async function finishSonyPairing(ip: string, clientId: string, pin: string): Promise<SonyAuth> {
  const reply = await register(ip, clientId, { Authorization: `Basic ${Buffer.from(`:${pin}`).toString('base64')}` })
  const cookie = reply.ok ? cookieFrom(reply.headers.getSetCookie()) : null
  if (!cookie) throw new TvError('The TV didn’t accept that PIN')
  return { clientId, pin, cookie }
}

/** The HDMI port in one of Sony's input addresses: a device's own (HDMI-CEC) name for it counts too. */
export function sonyPort(uri: string | undefined): number | null {
  const port = /^extInput:(?:hdmi|cec)\?(?:.*&)?port=(\d+)/.exec(uri ?? '')
  return port ? Number(port[1]) : null
}

/** `renewed` keeps the new sign-in when the old one runs out. */
export function sonyLink(ip: string, mac: string, auth: SonyAuth, renewed: (auth: SonyAuth) => Promise<void>): TvLink {
  let current = auth
  const call = async (service: string, method: string, params: unknown[]): Promise<Reply> => {
    let reply = await post(ip, service, method, params, { Cookie: current.cookie })
    let body = (await reply.json().catch(() => ({}))) as Reply
    const refused = (): boolean => [401, 403].includes(reply.status) || [401, 403].includes(body.error?.[0] ?? 0)
    if (refused()) {
      current = await finishSonyPairing(ip, current.clientId, current.pin).catch((err) => {
        throw err instanceof TvError ? new TvError('The TV no longer knows pistonTV. Pair with it again in Settings → TV.') : err
      })
      await renewed(current)
      reply = await post(ip, service, method, params, { Cookie: current.cookie })
      body = (await reply.json().catch(() => ({}))) as Reply
      if (refused()) throw new TvError('The TV refused. Pair with it again in Settings → TV.')
    }
    return body
  }
  const must = async (service: string, method: string, params: unknown[]): Promise<void> => {
    const { error } = await call(service, method, params)
    if (error) throw new Error(`${method}: ${error[1]} (${error[0]})`)
  }
  return {
    isOn: async () => {
      try {
        const state = (await ask(ip, 'getPowerStatus')).result?.[0] as { status?: string } | undefined
        return state?.status ? state.status === 'active' : null
      } catch {
        return null
      }
    },
    turnOn: async () => {
      await wake(mac)
      await must('system', 'setPowerStatus', [{ status: true }])
    },
    turnOff: () => must('system', 'setPowerStatus', [{ status: false }]),
    input: async () => {
      // An app or the home screen on the TV is an error here ("Illegal State"): not an input.
      const playing = (await call('avContent', 'getPlayingContentInfo', [])).result?.[0] as { uri?: string } | undefined
      return sonyPort(playing?.uri)
    },
    setInput: (port) => must('avContent', 'setPlayContent', [{ uri: `extInput:hdmi?port=${port}` }])
  }
}
