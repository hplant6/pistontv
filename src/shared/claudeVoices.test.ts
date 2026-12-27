import { expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { CLAUDE_VOICES, claudeLook, voiceName } from './claudeVoices'

it('has every English voice once', () => {
  const numbers = CLAUDE_VOICES.flatMap((g) => g.voices.map((v) => v.id)).filter((id) => typeof id === 'number')
  expect(numbers.sort((a, b) => a - b)).toEqual([...Array(28).keys()])
  expect([voiceName(0), voiceName(10), voiceName(11), voiceName(19), voiceName(26)]).toEqual(['Alloy', 'Sky', 'Adam', 'Santa', 'George'])
})
it('falls back to the defaults for what is missing or unknown', () => {
  expect(claudeLook({})).toEqual({ voice: 'robot-bolt', head: true, robot: 'chrome', visual: 'orb' })
  expect(claudeLook({ claudeVoice: 99, claudeHead: false, claudeRobot: 'tin', claudeVisual: 'x' })).toEqual({ voice: 'robot-bolt', head: false, robot: 'chrome', visual: 'orb' })
  expect(claudeLook({ claudeVoice: 3, claudeRobot: 'brass', claudeVisual: 'wave' })).toEqual({ voice: 3, head: true, robot: 'brass', visual: 'wave' })
  // A voice of your own, while it's here.
  expect(claudeLook({ claudeVoice: 'zed' }, [{ id: 'zed', name: 'Zed' }]).voice).toBe('zed')
  expect(claudeLook({ claudeVoice: 'zed' }).voice).toBe('robot-bolt')
})

const { ROBOTS, ESPEAK_ROBOTS, level } = createRequire(import.meta.url)('../../scripts/robot-voice.cjs') as {
  ROBOTS: Record<string, { effect: (s: Float32Array, rate: number) => Float32Array }>
  ESPEAK_ROBOTS: Record<string, unknown>
  level: (s: Float32Array) => Float32Array
}

it('offers every robot there is an effect for', () => {
  expect(CLAUDE_VOICES[0].voices.map((v) => v.id).sort()).toEqual([...Object.keys(ROBOTS), ...Object.keys(ESPEAK_ROBOTS)].sort())
})
it('keeps the timing and stays within bounds, whatever the robot', () => {
  // A second of a buzzing note that comes and goes, as syllables do.
  const voice = Float32Array.from({ length: 24000 }, (_, i) => 0.4 * (((i * 130) / 24000) % 1 - 0.5) * Math.max(0, Math.sin(i / 1500)))
  for (const { effect } of Object.values(ROBOTS)) {
    const out = level(effect(voice, 24000))
    expect(out.length).toBe(voice.length)
    expect(out.every((s) => Number.isFinite(s) && Math.abs(s) <= 0.951)).toBe(true)
    expect(Math.max(...out)).toBeGreaterThan(0.05)
  }
  expect(level(new Float32Array(10)).every((s) => s === 0)).toBe(true)
})
