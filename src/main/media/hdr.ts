import { app } from 'electron'
import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { HdrScreen } from '../../shared/types'

// HDR films in mpv. Gamescope takes an HDR picture only through its own Vulkan layer (an app drawing
// to X11 alone has no way to say "this is HDR"). SteamOS has the layer, but mpv's Flatpak sandbox
// can't use the system's copy, so Flathub's goes in beside it: an extension of the runtime mpv runs on,
// of that runtime's version. With it, mpv asks for an HDR10 picture for an HDR film and an ordinary one
// for the rest. A second, tiny layer of our own (native/hdr-layer) goes in with it: mpv now asks for a
// Vulkan feature gamescope's layer crashes on (2027-01-01), and it hides that one feature.
//
// Dolby Vision films come out as HDR10 or plain HDR: gamescope has no Dolby Vision.

const exec = promisify(execFile)
const LAYER = 'org.freedesktop.Platform.VulkanLayer.gamescope'
const FLATHUB = 'https://dl.flathub.org/repo/flathub.flatpakrepo'

/** What gamescope's properties on the root window say of the screen: no HDR, HDR switched off in SteamOS, or on; unknown outside gamescope. */
export function hdrScreenOf(props: string): HdrScreen {
  const value = (name: string): string | undefined => new RegExp(`^${name}\\(CARDINAL\\) = (\\d+)`, 'm').exec(props)?.[1]
  const supports = value('GAMESCOPE_DISPLAY_SUPPORTS_HDR')
  if (supports === undefined) return 'unknown'
  if (supports === '0') return 'none'
  return value('GAMESCOPE_DISPLAY_HDR_ENABLED') === '1' ? 'on' : 'off'
}

export async function hdrScreen(): Promise<HdrScreen> {
  const names = ['GAMESCOPE_DISPLAY_SUPPORTS_HDR', 'GAMESCOPE_DISPLAY_HDR_ENABLED']
  return exec('xprop', ['-root', ...names], { env: { ...process.env, DISPLAY: ':0' }, timeout: 3000 }).then(
    ({ stdout }) => hdrScreenOf(stdout),
    () => 'unknown'
  )
}

/** The layer as Flatpak names it, for the runtime an app runs on ("org.freedesktop.Platform/x86_64/26.08"); null if it's some other kind. */
export function layerRef(runtime: string): string | null {
  const [name, arch, branch] = runtime.trim().split('/')
  return name === 'org.freedesktop.Platform' && arch && branch ? `${LAYER}/${arch}/${branch}` : null
}

async function layerFor(app: string): Promise<string | null> {
  return exec('flatpak', ['info', '--show-runtime', app]).then(({ stdout }) => layerRef(stdout), () => null)
}

const installed = (ref: string): boolean =>
  [join(homedir(), '.local', 'share', 'flatpak'), '/var/lib/flatpak'].some((dir) => existsSync(join(dir, 'runtime', ref, 'active')))

/** Installs the layer for `app` from Flathub, unless it's there. */
export async function installHdrLayer(app: string): Promise<void> {
  const ref = await layerFor(app)
  if (!ref) throw new Error(`${app} runs on a runtime with no HDR layer`)
  if (installed(ref)) return
  await exec('flatpak', ['remote-add', '--user', '--if-not-exists', 'flathub', FLATHUB])
  await new Promise<void>((resolve, reject) => {
    const child = spawn('flatpak', ['install', '--user', '--noninteractive', '-y', 'flathub', `runtime/${ref}`], { stdio: 'ignore' })
    child.on('error', reject)
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`flatpak exited ${code}`))))
  })
}

/** Flatpak's options (before the app's name) and mpv's, for a picture that can be HDR. */
export function hdrArgs(socket: string, layers: string): { sandbox: string[]; mpv: string[] } {
  return {
    sandbox: [`--filesystem=xdg-run/${socket}`, '--env=ENABLE_GAMESCOPE_WSI=1', `--env=GAMESCOPE_WAYLAND_DISPLAY=${socket}`, '--env=PISTONTV_PLAIN_QUEUES=1', `--env=VK_ADD_IMPLICIT_LAYER_PATH=${layers}`],
    // "auto" never turns it on under X11, where mpv can't ask what the screen shows; gamescope fits the picture to the TV.
    mpv: ['--gpu-api=vulkan', '--gpu-context=x11vk', '--target-colorspace-hint=yes']
  }
}

/** Our layer: the app's resources, or build/ in development. */
const OUR_LAYER = (): string => (app.isPackaged ? join(process.resourcesPath, 'hdr-layer') : join(app.getAppPath(), 'build', 'hdr-layer'))

/**
 * The options for HDR, or null (with why, for the log) where a film should play as before.
 * `folder` is one the player's sandbox can read: our layer is copied there.
 */
export async function hdrReady(player: string, folder: string, log: (line: string) => void): Promise<{ sandbox: string[]; mpv: string[] } | null> {
  const no = (why: string): null => {
    log(`player: no HDR: ${why}`)
    return null
  }
  const screen = await hdrScreen()
  if (screen !== 'on') return no(`screen ${screen}`)
  const ref = await layerFor(player)
  if (!ref) return no('no layer for its runtime')
  if (!installed(ref)) {
    // mpv moved to a newer runtime since: fetched for next time, not waited for.
    void installHdrLayer(player).catch((err) => log(`player: couldn't get the HDR layer: ${err}`))
    return no('its layer is being fetched')
  }
  const socket = process.env.GAMESCOPE_WAYLAND_DISPLAY || 'gamescope-0'
  if (!existsSync(join(process.env.XDG_RUNTIME_DIR || `/run/user/${process.getuid?.() ?? 1000}`, socket))) return no(`no ${socket} socket`)
  const layers = join(folder, 'hdr-layer')
  try {
    await cp(OUR_LAYER(), layers, { recursive: true })
  } catch (err) {
    return no(`couldn't copy its layer: ${err}`)
  }
  return hdrArgs(socket, layers)
}
