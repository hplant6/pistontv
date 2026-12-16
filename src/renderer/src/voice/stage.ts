import * as THREE from 'three'
import type { SpokenLine } from '../../../shared/types'
import { compileScene } from '../background/compileScene'
import { markReleased } from '../background/gpuRecovery'
import { pacer } from '../background/pace'
import { makeRing } from '../music/Visualizer'
import { makeHead, type Head, type HeadMood } from './head'
import { mouthFor } from './lipSync'
import { ringListener } from './ringLevels'

// The Claude app's stage, on one canvas down the left of the screen: the music visualizer's Ring round the talk button,
// following your voice, and the talking head, which slides up from below in its place while Claude works and speaks.

export interface VoiceStage {
  /** What the head is doing, and whether it's up (else the ring is). */
  mood(mood: HeadMood, headUp: boolean): void
  /** How loud the ring is: the mic's level, 0 to 1 (or a steady hum while it works). */
  ring(level: number): void
  /** A sentence has begun (null: speaking's stopped). */
  say(line: SpokenLine | null): void
  dispose(): void
}

/** The middle of the ring and the head, this far above the canvas's middle (design pixels); ClaudeApp's CSS puts the talk button there. */
const LIFT = 60
/** The head's height on screen, in design pixels, and in metres with the camera's distance to its face. */
const HEAD_PIXELS = 570
const HEAD_METRES = 0.279
const HEAD_DISTANCE = 0.653
/** How far below its place the head waits. */
const BELOW = 760
/** The ring, this much smaller than round an album cover. */
const RING_SCALE = 0.84

/**
 * Starts drawing into `host`. `slow`: half the pixels, 30 frames a second. `calm`: the system asks for less motion.
 * `onHead`: the head has loaded (never, in a build without it: the ring stays).
 */
export function startVoiceStage(host: HTMLElement, { slow, calm, onHead }: { slow: boolean; calm: boolean; onHead: () => void }): VoiceStage {
  const canvas = document.createElement('canvas')
  host.appendChild(canvas)
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.autoClear = false
  const ring = makeRing()
  const listen = ringListener()
  let head: Head | null = null
  let stopped = false
  let mood: HeadMood = 'resting'
  let up = false
  let ringLevel = 0
  let ringFade = 0
  /** Where the head is, 0 (below) to 1 (up), and its speed. */
  let rise = 0
  let riseSpeed = 0
  let mouth: ReturnType<typeof mouthFor> | null = null
  let width = 0
  let height = 0

  const fit = (): void => {
    width = host.clientWidth
    height = host.clientHeight
    if (!width || !height) return
    // The stage is drawn at 1080p and scaled to the screen: the canvas has the screen's own pixels.
    const scale = host.getBoundingClientRect().height / height
    renderer.setPixelRatio(slow ? 0.6 : Math.min(2, window.devicePixelRatio * scale))
    renderer.setSize(width, height, false)
    ring.resize(width / height, height / RING_SCALE)
    ring.camera.setViewOffset(width, height, 0, LIFT, width, height)
  }
  fit()
  const observer = new ResizeObserver(fit)
  observer.observe(host)

  const due = pacer(slow ? 30 : Infinity)
  let frame = 0
  let last = performance.now()
  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick)
    if (!due(now) || !width) return
    const dt = Math.min((now - last) / 1000, 0.1)
    last = now
    const showHead = up && head !== null
    ringFade += ((showHead ? 0 : 1) - ringFade) * (1 - Math.exp(-dt * 7))
    // A spring with a touch of give, like Beacon's: in small steps, so a slow frame can't throw it.
    for (let left = dt; left > 0; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120)
      riseSpeed += (((showHead ? 1 : 0) - rise) * 130 - riseSpeed * 19.6) * step
      rise += riseSpeed * step
    }
    if (calm) rise = showHead ? 1 : 0

    renderer.clear()
    ring.setFade(ringFade)
    // Without the head, the ring follows Claude's voice too.
    const saying = mouth?.(Date.now()) ?? null
    const loud = Math.max(ringLevel, (saying?.level ?? 0) * 0.7)
    ring.update(listen(loud, calm ? dt * 0.3 : dt), calm ? dt * 0.3 : dt)
    if (ringFade > 0.004) renderer.render(ring.scene, ring.camera)
    if (head && rise > 0.004) {
      head.update(mood, saying, dt)
      const { camera } = head
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((HEAD_METRES * height) / HEAD_PIXELS / 2 / HEAD_DISTANCE))
      camera.aspect = width / height
      camera.setViewOffset(width, height, 0, LIFT - (1 - rise) * BELOW, width, height)
      renderer.render(head.scene, camera)
    }
  }
  void compileScene(renderer, ring.scene, ring.camera, () => stopped).then(() => {
    if (stopped) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
    void makeHead(renderer, calm).then(
      async (made) => {
        if (stopped) return made.dispose()
        await compileScene(renderer, made.scene, made.camera, () => stopped)
        if (stopped) return made.dispose()
        head = made
        onHead()
      },
      // No such file: not in this build.
      (err) => /: 404$|Failed to fetch/.test(String(err)) || console.error('steamtv: the talking head:', err)
    )
  })

  return {
    mood(next, headUp) {
      mood = next
      up = headUp
    },
    ring(level) {
      ringLevel = level
    },
    say(line) {
      mouth = line && mouthFor(line)
    },
    dispose() {
      stopped = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      ring.dispose()
      head?.dispose()
      markReleased(canvas)
      renderer.forceContextLoss()
      renderer.dispose()
      canvas.remove()
    }
  }
}
