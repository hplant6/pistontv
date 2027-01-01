import { realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

// What Piston AI has to ask about on the TV before Claude Code does it, whatever Claude Code's own
// safety check thinks (security audit 2027-01-01). A web page can hold text written to trick an
// assistant; one that could read any file and open any address unasked could be talked into sending
// out something private, like the keys in pistonTV's settings. So opening a page asks, as does
// reading outside pistonTV's code and log. Commands can hide what they do, so for those this is only
// a first look for the obvious (private folders, sending things out): the safety check is the rest.

/** The real place `path` leads to, links followed as far as it exists. */
function real(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    const up = dirname(path)
    return up === path ? path : join(real(up), basename(path))
  }
}

function inside(path: string, folder: string): boolean {
  const way = relative(real(folder), real(path))
  return way === '' || (way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way))
}

const fromHome = (path: string, cwd: string): string => (path === '~' || path.startsWith('~/') ? join(homedir(), path.slice(1)) : resolve(cwd, path))

/** Folders and files that hold keys, sign-ins or what's been typed and browsed. */
const PRIVATE = /(^|[\s/'"=])\.config\b|\.ssh\b|\.gnupg\b|\.claude\b|\.codex\b|\.netrc|\.git-credentials|\.pki\b|\.mozilla\b|\.var\/app|\.local\/share|_history\b|\/etc\/(shadow|NetworkManager)|\/proc\/\S*environ|\bprintenv\b/
/** Programs that send or fetch over the network. */
const SENDS = /(^|[\s;&|()`'"/])(curl|wget|nc|ncat|netcat|socat|ssh|scp|sftp|rsync|rclone|ftp|telnet)(?=$|[\s;&|()`'"])|\/dev\/(tcp|udp)\/|\bgit(\s+-\S+(\s+[^-\s]\S*)?)*\s+(push|remote|fetch|pull|clone)\b/

/**
 * Whether the TV has to be asked before Claude Code uses `tool`. `own` are the places it may read
 * freely; `cwd`, where it's running.
 */
export function mustAsk(tool: string, input: Record<string, unknown>, cwd: string, own: string[]): boolean {
  const text = (key: string): string => (typeof input[key] === 'string' ? (input[key] as string) : '')
  const mine = (path: string): boolean => own.some((folder) => inside(fromHome(path, cwd), folder))
  switch (tool) {
    case 'WebFetch':
      return true
    case 'Read':
      return !mine(text('file_path'))
    case 'Glob':
    case 'Grep': {
      if (!mine(text('path') || cwd)) return true
      // Glob's pattern (and Grep's filter) can lead out of the folder by itself.
      const pattern = text(tool === 'Glob' ? 'pattern' : 'glob')
      return /^[/~]/.test(pattern) || pattern.split(/[/{},]/).includes('..')
    }
    case 'Bash':
      return PRIVATE.test(text('command')) || SENDS.test(text('command'))
    default:
      return false
  }
}
