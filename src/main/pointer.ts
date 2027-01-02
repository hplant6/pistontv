import { spawn } from 'node:child_process'
import { ownHelper } from './helpers'

// A mouse pointer of pistonTV's own in Gaming Mode, for pop-ups a controller works (popups.ts). It goes in
// through gamescope's input socket (libei, which gamescope itself needs, so it's there), by a small Python
// helper, as Node can't speak it. Keys go the same way. Never Shift+Tab: that opens Steam's menu.

const HELPER = `
import ctypes as C, os, select, sys, time
L = C.CDLL('libei.so.1'); P = C.c_void_p
def fn(name, result, *args):
    f = getattr(L, name); f.restype = result; f.argtypes = list(args); return f
event = fn('ei_get_event', P, P); kind = fn('ei_event_get_type', C.c_int, P); drop = fn('ei_event_unref', P, P)
dispatch = fn('ei_dispatch', None, P); frame = fn('ei_device_frame', None, P, C.c_uint64); now = fn('ei_now', C.c_uint64, P)
move = fn('ei_device_pointer_motion', None, P, C.c_double, C.c_double)
button = fn('ei_device_button_button', None, P, C.c_uint32, C.c_bool); key = fn('ei_device_keyboard_key', None, P, C.c_uint32, C.c_bool)
ei = fn('ei_new_sender', P, P)(None)
fn('ei_configure_name', None, P, C.c_char_p)(ei, b'pistonTV')
if fn('ei_setup_backend_socket', C.c_int, P, C.c_char_p)(ei, sys.argv[1].encode()): sys.exit('no input socket')
device = None
def pump(wait):
    global device
    select.select([fd], [], [], wait)
    dispatch(ei)
    while True:
        e = event(ei)
        if not e: return
        k = kind(e)
        if k == 2: sys.exit('gamescope closed the input socket')
        # 3: a seat, asked for its pointer (1), keyboard (4) and buttons (32). 8: its device is ready.
        if k == 3: L.ei_seat_bind_capabilities(P(fn('ei_event_get_seat', P, P)(e)), C.c_int(1), C.c_int(4), C.c_int(32), P(None))
        if k == 8 and not device:
            device = fn('ei_device_ref', P, P)(fn('ei_event_get_device', P, P)(e))
            fn('ei_device_start_emulating', None, P, C.c_uint32)(device, 1)
        drop(e)
fd = fn('ei_get_fd', C.c_int, P)(ei)
until = time.time() + 3
while not device and time.time() < until: pump(0.05)
if not device: sys.exit('no input device')
def go(x, y): move(device, x, y); frame(device, now(ei))
def tap(press, code):
    for down in (True, False):
        press(device, code, down); frame(device, now(ei)); pump(0); time.sleep(0.05)
while True:
    line = sys.stdin.readline()
    if not line: break
    what, *n = line.split()
    n = [float(v) for v in n]
    if what == 'move': go(*n)
    elif what == 'at':
        # Into the corner, then out: where the pointer is can't be asked.
        go(-20000, -20000); pump(0); time.sleep(0.05); go(*n)
    elif what == 'click': tap(button, 0x110)
    elif what == 'escape': tap(key, 1)
    pump(0)
`

export interface Pointer {
  /** Puts it at a place in the window in front. */
  at: (x: number, y: number) => void
  move: (dx: number, dy: number) => void
  click: () => void
  escape: () => void
  stop: () => void
}

/** Makes a pointer. What's asked of it before it's ready waits for it. */
export function makePointer(log: (line: string) => void): Pointer {
  const socket = `${process.env.XDG_RUNTIME_DIR || `/run/user/${process.getuid?.() ?? 1000}`}/${process.env.GAMESCOPE_WAYLAND_DISPLAY || 'gamescope-0'}-ei`
  const child = spawn('python3', ['-c', HELPER, socket], { stdio: ['pipe', 'ignore', 'pipe'] })
  child.stderr?.on('data', (chunk: Buffer) => log(`pointer: ${chunk.toString().trim()}`))
  child.stdin?.on('error', () => undefined)
  child.on('error', (err) => log(`pointer: ${err.message}`))
  ownHelper(child)
  const say = (line: string): void => void child.stdin?.write(`${line}\n`)
  return {
    at: (x, y) => say(`at ${x} ${y}`),
    move: (dx, dy) => say(`move ${dx.toFixed(2)} ${dy.toFixed(2)}`),
    click: () => say('click'),
    escape: () => say('escape'),
    stop: () => void child.stdin?.end()
  }
}
