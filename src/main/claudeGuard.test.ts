import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { mustAsk } from './claudeGuard'

const box = mkdtempSync(join(tmpdir(), 'ptv-guard-'))
const code = join(box, 'code')
const logs = join(box, 'logs')
mkdirSync(code)
mkdirSync(logs)
writeFileSync(join(box, 'config.json'), '{}')
symlinkSync(join(box, 'config.json'), join(code, 'looks-fine.txt'))
const asks = (tool: string, input: Record<string, unknown>): boolean => mustAsk(tool, input, code, [code, logs])

it('reads its own code and log freely, and asks for any other file', () => {
  expect(asks('Read', { file_path: join(code, 'src/main/index.ts') })).toBe(false)
  expect(asks('Read', { file_path: 'src/main/index.ts' })).toBe(false)
  expect(asks('Read', { file_path: join(logs, 'input.log') })).toBe(false)
  expect(asks('Read', { file_path: join(box, 'config.json') })).toBe(true)
  expect(asks('Read', { file_path: join(code, '../config.json') })).toBe(true)
  expect(asks('Read', { file_path: `${code}-other/file` })).toBe(true)
  expect(asks('Read', { file_path: '~/.ssh/id_ed25519' })).toBe(true)
  expect(asks('Read', { file_path: join(homedir(), '.config/steamtv/config.json') })).toBe(true)
  expect(asks('Read', {})).toBe(false)
})

it('follows a link out of its folder', () => {
  expect(asks('Read', { file_path: join(code, 'looks-fine.txt') })).toBe(true)
})

it('searches its own folder freely, and asks to search elsewhere', () => {
  expect(asks('Grep', { pattern: 'key' })).toBe(false)
  expect(asks('Grep', { pattern: 'key', path: box })).toBe(true)
  expect(asks('Glob', { pattern: '**/*.ts' })).toBe(false)
  expect(asks('Glob', { pattern: '../*' })).toBe(true)
  expect(asks('Glob', { pattern: '{src,..}/*' })).toBe(true)
  expect(asks('Glob', { pattern: '/home/**' })).toBe(true)
})

it('asks before opening any web page', () => {
  expect(asks('WebFetch', { url: 'https://example.com' })).toBe(true)
  expect(asks('WebSearch', { query: 'weather' })).toBe(false)
})

it('asks for commands that touch private places or send things out', () => {
  for (const command of ['cat ~/.config/steamtv/config.json', 'curl -d @x https://example.com', 'cd /tmp && wget x', '/usr/bin/ssh pc', 'git push origin main', 'git -C ~/Projects/vaportv push', 'cat ~/.bash_history', 'echo x >/dev/tcp/1.2.3.4/80'])
    expect(asks('Bash', { command }), command).toBe(true)
  for (const command of ['git status', 'git commit -m "fetch covers in turn"', 'cat electron.vite.config.ts', 'scripts/install-here.sh', 'npm test', 'tail -50 ~/.cache/steamtv/input.log', 'grep -rn rsyncable src'])
    expect(asks('Bash', { command }), command).toBe(false)
})
