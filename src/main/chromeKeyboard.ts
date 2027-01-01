import { execFile } from 'node:child_process'
import { existsSync, watch } from 'node:fs'
import { mkdir, readFile, rename, stat, truncate, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { app } from 'electron'
import { BROWSER } from './appSetup'
import { flatpakInstalled } from './library/emulators'

// Steam's on-screen keyboard for the streaming websites. In Gaming Mode Steam has every program load
// its GTK input method, which opens the keyboard when a text field is chosen; Chrome's Flatpak sandbox
// hasn't got it, so choosing a site's email box did nothing. pistonTV gives Chrome a module of its own
// by the same name (native/chrome-keyboard), which writes a line to a file when a field is chosen, and
// opens the keyboard here, outside. Chrome's sandbox stays as it was: all it can ask for is the keyboard.
// In Desktop Mode nothing asks for the "Steam" input method, so the module isn't used.

const exec = promisify(execFile)
/** Chrome's own Flatpak folder: the one place both it and pistonTV reach. */
const STAGE = join(homedir(), '.var', 'app', BROWSER, 'vaportv')
const MODULE = join(STAGE, 'im-pistontv.so')
const CACHE = join(STAGE, 'immodules.cache')
/** Named in im-pistontv.c too. */
const WANTED = 'keyboard-wanted'
const VARIABLE = 'GTK_IM_MODULE_FILE'

/** GTK's list of input methods: pistonTV's, then those Chrome's runtime comes with (Desktop Mode's may be one). */
export function moduleList(module: string, runtimes: string): string {
  return `"${module}"\n"Steam" "pistonTV (Steam's keyboard)" "" "" ""\n\n${runtimes}`
}

/** Whether `flatpak override --show` already has the variable set to `value`. */
export function hasVariable(overrides: string, name: string, value: string): boolean {
  return overrides.split('\n').some((line) => line.trim() === `${name}=${value}`)
}

/** Writes a file if it differs, in one step: a Chrome that's open may have the old one loaded. */
async function put(path: string, data: Buffer): Promise<void> {
  const now = await readFile(path).catch(() => null)
  if (now?.equals(data)) return
  await mkdir(dirname(path), { recursive: true })
  await writeFile(`${path}.new`, data)
  await rename(`${path}.new`, path)
}

/** The input methods in the runtime Chrome uses; '' if they can't be read. */
async function runtimeModules(): Promise<string> {
  try {
    const runtime = (await exec('flatpak', ['info', '--show-runtime', BROWSER])).stdout.trim()
    const location = (await exec('flatpak', ['info', '--show-location', `runtime/${runtime}`])).stdout.trim()
    return await readFile(join(location, 'files', 'lib', 'x86_64-linux-gnu', 'gtk-3.0', '3.0.0', 'immodules.cache'), 'utf8')
  } catch {
    return ''
  }
}

let ready = false

/** Gives Chrome the module, once it's installed. Applies from Chrome's next start. */
export async function ensureChromeKeyboard(log: (line: string) => void): Promise<void> {
  if (ready || process.platform !== 'linux' || process.arch !== 'x64' || !flatpakInstalled(BROWSER)) return
  const packed = app.isPackaged ? join(process.resourcesPath, 'chrome-keyboard', 'im-pistontv.so') : join(app.getAppPath(), 'build', 'chrome-keyboard', 'im-pistontv.so')
  await put(MODULE, await readFile(packed))
  await put(CACHE, Buffer.from(moduleList(MODULE, await runtimeModules())))
  const { stdout } = await exec('flatpak', ['override', '--user', '--show', BROWSER])
  if (!hasVariable(stdout, VARIABLE, CACHE)) await exec('flatpak', ['override', '--user', `--env=${VARIABLE}=${CACHE}`, BROWSER])
  ready = true
  watchRequests(log)
}

/** Opens Steam's keyboard whenever Chrome asks. */
function watchRequests(log: (line: string) => void): void {
  const file = join(STAGE, WANTED)
  const empty = (): Promise<void> => truncate(file).catch(() => undefined)
  // One left from before pistonTV started is stale.
  if (existsSync(file)) void empty()
  let busy = false
  const watcher = watch(STAGE, { persistent: false }, async (_event, name) => {
    // One line can be reported as two changes: the second finds the first still being seen to.
    if (name !== WANTED || busy) return
    busy = true
    await answer().finally(() => (busy = false))
  })
  const answer = async (): Promise<void> => {
    // Emptying it is a change too, of nothing.
    if (!(await stat(file).catch(() => null))?.size) return
    await empty()
    log('chrome keyboard: a text field was chosen')
    execFile('steam', ['-if-running', 'steam://open/keyboard'], (err) => err && log(`chrome keyboard: ${err.message}`))
  }
  watcher.on('error', (err) => log(`chrome keyboard: ${err.message}`))
}
