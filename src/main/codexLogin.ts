import { app } from 'electron'
import { tmpdir } from 'node:os'
import type { ClaudeLoginState } from '../shared/types'
import { toolEnv } from './assistant'
import { CodexAppServer } from './codexAppServer'

// Signing Codex in from a phone (Henry 2026-12-21): its device-code sign-in. Codex gives a page on OpenAI's site and a
// one-time code; the TV shows the page as a QR code with the code beside it, the phone signs in there and types the
// code, and Codex says when it's done. Nothing comes back through pistonTV (unlike Claude's, claudeLogin.ts).

/** OpenAI's code lasts about this long; the TV gives up then. */
const TIMEOUT_MS = 15 * 60_000

type Send = (state: ClaudeLoginState) => void
type Log = (line: string) => void

let login: { server: CodexAppServer; id: string | null; timer: NodeJS.Timeout } | null = null

export function stopCodexLogin(): void {
  const current = login
  login = null
  if (!current) return
  clearTimeout(current.timer)
  if (current.id) void current.server.request('account/login/cancel', { loginId: current.id }).catch(() => undefined)
  setTimeout(() => current.server.close(), 500)
}

export async function startCodexLogin(bin: string, send: Send, log: Log): Promise<void> {
  stopCodexLogin()
  const finish = (state: ClaudeLoginState): void => {
    send(state)
    stopCodexLogin()
  }
  try {
    const server = await CodexAppServer.start(
      bin,
      toolEnv(),
      tmpdir(),
      {
        notify: (method, params) => {
          if (method !== 'account/login/completed' || !login || login.server !== server) return
          if (params.loginId && login.id && params.loginId !== login.id) return
          log(`codex login: ${params.success ? 'signed in' : `failed: ${params.error}`}`)
          finish(params.success ? { phase: 'done' } : { phase: 'failed', message: String(params.error || 'Signing in didn’t work. Try again.') })
        },
        exit: () => {
          if (login?.server === server) finish({ phase: 'failed', message: 'Codex stopped before signing in finished. Try again.' })
        }
      },
      app.getVersion()
    )
    const timer = setTimeout(() => finish({ phase: 'failed', message: 'The sign-in code ran out. Try again.' }), TIMEOUT_MS)
    login = { server, id: null, timer }
    const started = await server.request<{ type: string; loginId?: string; verificationUrl?: string; userCode?: string }>('account/login/start', { type: 'chatgptDeviceCode' })
    if (!login || login.server !== server) return
    if (!started.verificationUrl || !started.userCode) throw new Error('Codex didn’t give a sign-in code')
    login.id = started.loginId ?? null
    log(`codex login: waiting for the code at ${started.verificationUrl}`)
    send({ phase: 'waiting', url: started.verificationUrl, code: started.userCode })
  } catch (err) {
    log(`codex login: ${err}`)
    finish({ phase: 'failed', message: err instanceof Error ? err.message : String(err) })
  }
}
