import * as THREE from 'three'
import { SPECTRUM_BANDS, WAVE_SAMPLES, type Levels } from './levels'
import type { Look } from './look'

// Dev only, never imported by the app (Henry 2026-12-13): pictures of a look without touching the screen. Draws it
// into a canvas of its own, off the page, with made-up music (a kick twice a second), and returns the frames asked
// for as PNG data URLs, laid out as Now playing shows them: the canvas spilling past its box, a grey square where
// the cover is. From the devtools (or cdp.mjs): (await import('/src/music/lookShot.ts')).shoot(...)

/** Made-up music at `t` seconds: 120 bpm kicks, a moving bass line, mids and hiss. */
function fake(t: number, levels: Levels, dt: number): void {
  const beatPhase = (t * 2) % 1
  const kick = Math.exp(-beatPhase * 8)
  levels.beat = beatPhase < dt * 2
  if (levels.beat) levels.beats++
  levels.time = t
  levels.kick = kick
  levels.bass = 0.35 + kick * 0.6
  levels.mid = 0.5 + 0.3 * Math.sin(t * 1.3)
  levels.high = 0.4 + 0.3 * Math.sin(t * 2.9)
  levels.energy = 0.55 + 0.25 * Math.sin(t * 0.4)
  levels.hue = Math.sin(t * 0.3) * 0.3
  for (let b = 0; b < SPECTRUM_BANDS; b++) {
    const x = b / SPECTRUM_BANDS
    const v = (x < 0.12 ? levels.bass : 0) + 0.5 * Math.max(0, Math.sin(x * 19 + t * 2.1)) * (1 - x * 0.5) + 0.25 * Math.random() * x
    levels.spectrum[b] = Math.min(255, Math.max(0, v * 255))
  }
  for (let i = 0; i < WAVE_SAMPLES; i++) {
    const s = i / WAVE_SAMPLES
    const v = Math.sin(s * Math.PI * 6 + t * 2) * (0.25 + kick * 0.45) + Math.sin(s * Math.PI * 34 + t * 9) * 0.12
    levels.wave[i] = Math.max(0, Math.min(255, 128 + v * 110))
  }
}

export async function shoot(make: () => Look, { at = [3], palette }: { at?: number[]; palette?: [string, string, string] } = {}): Promise<string[]> {
  // As Now playing: the box 1920 × 680 from 150 px down, the canvas 200 px past it all round.
  const canvas = document.createElement('canvas')
  canvas.width = 2320
  canvas.height = 1080
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setClearColor(0x000000, 0)
  renderer.autoClear = false
  const errors: string[] = []
  renderer.debug.onShaderError = (gl, _program, vs, fs) => {
    errors.push(`${gl.getShaderInfoLog(vs) ?? ''}\n${gl.getShaderInfoLog(fs) ?? ''}`)
  }
  const look = make()
  look.resize(2320 / 1080, 1080)
  if (palette) look.setPalette?.(palette)
  look.setFade(1)
  const levels: Levels = {
    time: 0, bass: 0, mid: 0, high: 0, kick: 0, beat: false, beats: 0, energy: 0, hue: 0,
    spectrum: new Uint8Array(SPECTRUM_BANDS), wave: new Uint8Array(WAVE_SAMPLES).fill(128)
  }
  const shots: string[] = []
  const dt = 1 / 60
  let t = 0
  for (const when of at) {
    while (t < when) {
      fake(t, levels, dt)
      look.update(levels, dt)
      t += dt
    }
    renderer.clear()
    renderer.render(look.scene, look.camera)
    if (errors.length) throw new Error(errors.join('\n'))
    const out = document.createElement('canvas')
    out.width = 1920
    out.height = 1080
    const ctx = out.getContext('2d')!
    ctx.fillStyle = '#08080c'
    ctx.fillRect(0, 0, 1920, 1080)
    ctx.drawImage(canvas, -200, -50)
    ctx.fillStyle = '#3a3a44'
    ctx.fillRect(960 - 220, 490 - 220, 440, 440)
    shots.push(out.toDataURL('image/png'))
  }
  look.dispose()
  renderer.forceContextLoss()
  renderer.dispose()
  return shots
}
