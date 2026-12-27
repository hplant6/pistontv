import * as THREE from 'three'
import type { SpokenLine } from '../../../shared/types'
import { compileScene } from '../background/compileScene'
import { markReleased } from '../background/gpuRecovery'
import { pacer } from '../background/pace'
import type { ClaudeRobot, ClaudeVisual } from '../../../shared/claudeVoices'
import type { Look } from '../music/look'
import { makeScope } from '../music/looks/scope'
import { makeOrb, makeRing, makeWave } from '../music/Visualizer'
import { makeHead, type Head, type HeadMood } from './head'
import { mouthFor } from './lipSync'
import { ringListener } from './ringLevels'

// The Claude app's stage, on one canvas down the left of the screen: the music visualizer's Ring round the talk button,
// following your voice, and the talking head, which slides up from below in its place while Claude works and speaks. With the
// head off (or not in this build), another of the visualizer's looks takes its place, moving with Claude's voice.

export interface VoiceStage {
  /** What Claude is doing, and whether the head (or what stands in for it) is up, else the ring is. */
  mood(mood: HeadMood, faceUp: boolean): void
  /** How loud the ring is: the mic's level, 0 to 1 (or a steady hum while it works). */
  ring(level: number): void
  /** One big pulse of the ring: what you said is sent. */
  flare(): void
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
/** What can stand in for the head, its size and how far above the middle it sits: clear of the talk button, which moves down under it. */
const VISUALS: Record<ClaudeVisual, { make: (slow: boolean) => Look; scale: number; lift: number }> = {
  orb: { make: makeOrb, scale: 0.62, lift: LIFT },
  wave: { make: makeWave, scale: 0.8, lift: LIFT + 110 },
  scope: { make: makeScope, scale: 0.64, lift: LIFT }
}
/** How it moves while Claude thinks, with nothing said. */
const THINKING = 0.16

/**
 * Starts drawing into `host`. `slow`: half the pixels, 30 frames a second. `calm`: the system asks for less motion.
 * `head`: which robot head, if any (and this build has it); else `visual` shows Claude instead. `onFace`: whichever it is has loaded (and is it the head?).
 */
export function startVoiceStage(host: HTMLElement, { slow, calm, head: wantHead, visual, onFace }: { slow: boolean; calm: boolean; head: ClaudeRobot | null; visual: ClaudeVisual; onFace: (head: boolean) => void }): VoiceStage {
  const canvas = document.createElement('canvas')
  host.appendChild(canvas)
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.autoClear = false
  const ring = makeRing()
  const listen = ringListener()
  let head: Head | null = null
  let standIn: Look | null = null
  const hear = ringListener()
  let stopped = false
  let mood: HeadMood = 'resting'
  let up = false
  let ringLevel = 0
  let ringFade = 0
  let flare = 0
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
    if (standIn) {
      standIn.resize(width / height, height / VISUALS[visual].scale)
      standIn.camera.setViewOffset(width, height, 0, VISUALS[visual].lift, width, height)
    }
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
    const showHead = up && (head !== null || standIn !== null)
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
    // Until there's something to show Claude, the ring follows its voice too.
    const saying = mouth?.(Date.now()) ?? null
    flare *= Math.exp(-dt * 3)
    const loud = Math.max(ringLevel, (saying?.level ?? 0) * 0.7, flare)
    ring.update(listen(loud, calm ? dt * 0.3 : dt), calm ? dt * 0.3 : dt)
    if (ringFade > 0.004) renderer.render(ring.scene, ring.camera)
    if (standIn && rise > 0.004) {
      standIn.setFade(Math.min(1, rise))
      const voice = saying?.level ?? (mood === 'speaking' ? 0.04 : THINKING)
      standIn.update(hear(voice, calm ? dt * 0.3 : dt), calm ? dt * 0.3 : dt)
      renderer.render(standIn.scene, standIn.camera)
    }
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
    const useVisual = async (): Promise<void> => {
      const made = VISUALS[visual].make(slow)
      await compileScene(renderer, made.scene, made.camera, () => stopped)
      if (stopped) return made.dispose()
      standIn = made
      fit()
      onFace(false)
    }
    if (!wantHead) return void useVisual()
    void makeHead(renderer, wantHead, calm).then(
      async (made) => {
        if (stopped) return made.dispose()
        await compileScene(renderer, made.scene, made.camera, () => stopped)
        if (stopped) return made.dispose()
        head = made
        onFace(true)
      },
      // No such file: not in this build.
      (err) => {
        if (!/: 404$|Failed to fetch/.test(String(err))) console.error('steamtv: the talking head:', err)
        if (!stopped) void useVisual()
      }
    )
  })

  return {
    mood(next, faceUp) {
      mood = next
      up = faceUp
    },
    ring(level) {
      ringLevel = level
    },
    flare() {
      flare = calm ? 0.4 : 1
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
      standIn?.dispose()
      markReleased(canvas)
      renderer.forceContextLoss()
      renderer.dispose()
      canvas.remove()
    }
  }
}
