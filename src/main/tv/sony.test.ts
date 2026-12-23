import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SonyAuth } from './link'
import { finishSonyPairing, sonyLink, startSonyPairing } from './sony'

/** A pretend BRAVIA: asks for its PIN, gives a cookie, and refuses any but the latest one. */
function bravia() {
  let cookie = 'auth=none'
  let given = 0
  let knows = true
  let port = 2
  const pressed: string[] = []
  vi.stubGlobal('fetch', async (url: string, init: { headers: Record<string, string>; body: string }) => {
    if (url.endsWith('/sony/ircc')) {
      if (init.headers.Cookie !== cookie) return new Response('', { status: 403 })
      pressed.push(/<IRCCCode>(.*)<\/IRCCCode>/.exec(init.body)?.[1] ?? '')
      return new Response('<ok/>')
    }
    const { method, params } = JSON.parse(init.body)
    const json = (body: unknown, status = 200, headers = {}): Response => new Response(JSON.stringify(body), { status, headers })
    if (method === 'actRegister') {
      expect(url).toBe('http://192.168.1.50/sony/accessControl')
      if (!knows || init.headers.Authorization !== `Basic ${btoa(':1234')}`) return json({ error: [401, 'Unauthorized'] }, 401)
      cookie = `auth=c${++given}`
      return json({ result: [] }, 200, { 'Set-Cookie': `${cookie}; Path=/sony/; Max-Age=1209600` })
    }
    if (init.headers.Cookie !== cookie) return json({ error: [403, 'Forbidden'] }, 403)
    if (method === 'getPlayingContentInfo') return port ? json({ result: [{ uri: `extInput:hdmi?port=${port}` }] }) : json({ error: [7, 'Illegal State'] })
    if (method === 'setPlayContent') port = Number(params[0].uri.at(-1))
    return json({ result: [] })
  })
  return { pressed, expire: () => (cookie = 'auth=expired'), forget: () => ((cookie = 'auth=x'), (knows = false)), app: () => (port = 0) }
}

afterEach(() => vi.unstubAllGlobals())

describe('a Sony TV', () => {
  const ip = '192.168.1.50'
  it('pairs with its PIN, and says when the PIN is wrong', async () => {
    bravia()
    await startSonyPairing(ip, 'id')
    await expect(finishSonyPairing(ip, 'id', '9999')).rejects.toThrow('didn’t accept that PIN')
    expect(await finishSonyPairing(ip, 'id', '1234')).toEqual({ clientId: 'id', pin: '1234', cookie: 'auth=c1' })
  })
  it('signs in again by itself when the sign-in runs out, and keeps the new one', async () => {
    const tv = bravia()
    const kept: SonyAuth[] = []
    const link = sonyLink(ip, '', await finishSonyPairing(ip, 'id', '1234'), async (auth) => void kept.push(auth))
    expect(await link.input()).toBe(2)
    tv.expire()
    await link.setInput(4)
    expect(await link.input()).toBe(4)
    expect(kept.map((k) => k.cookie)).toEqual(['auth=c2'])
    tv.app()
    expect(await link.input()).toBe(null)
  })
  it('turns the volume with its remote’s own buttons, signing in again if need be', async () => {
    const tv = bravia()
    const link = sonyLink(ip, '', await finishSonyPairing(ip, 'id', '1234'), async () => undefined)
    await link.stepVolume(1)
    tv.expire()
    await link.stepVolume(-1)
    expect(tv.pressed).toEqual(['AAAAAQAAAAEAAAASAw==', 'AAAAAQAAAAEAAAATAw=='])
  })
  it('asks to be paired again when the TV has forgotten it', async () => {
    const tv = bravia()
    const link = sonyLink(ip, '', await finishSonyPairing(ip, 'id', '1234'), async () => undefined)
    tv.forget()
    await expect(link.input()).rejects.toThrow('Pair with it again')
  })
})
