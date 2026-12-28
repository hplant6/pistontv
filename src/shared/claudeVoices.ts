// The Claude app's voices and looks: what its settings offer, and what's kept of them.

export interface ClaudeVoice {
  /** Kokoro's speaker number, or a robot's name in scripts/robot-voice.cjs. */
  id: number | string
  name: string
  detail?: string
}

/** Robots (eSpeak NG's own, or Kokoro's voices with our own effects), then its English voices, numbered in its own order (its other languages' come after these). */
export const CLAUDE_VOICES: { name: string; voices: ClaudeVoice[] }[] = [
  { name: 'TV robot voices', voices: [{ id: 'robot-bolt', name: 'Bolt', detail: 'Old-school, low and steady' }, { id: 'robot-cyborg', name: 'Cyborg', detail: 'Almost human, a little metallic' }, { id: 'robot-trio', name: 'Trio', detail: 'Three voices in a chord' }, { id: 'robot-aria', name: 'Aria', detail: 'Calm, and sings to you' }, { id: 'robot-baron', name: 'Baron', detail: 'A huge, echoing villain' }, { id: 'robot-dot', name: 'Dot', detail: 'Low and buzzy, word by word' }, { id: 'robot-diesel', name: 'Diesel', detail: 'Gravel and engine noise' }, { id: 'robot-sprocket', name: 'Sprocket', detail: 'Tiny, bright and bouncy' }] },
  { name: 'British men', voices: [{ id: 26, name: 'George' }, { id: 24, name: 'Daniel' }, { id: 25, name: 'Fable' }, { id: 27, name: 'Lewis' }] },
  { name: 'British women', voices: [{ id: 20, name: 'Alice' }, { id: 21, name: 'Emma' }, { id: 22, name: 'Isabella' }, { id: 23, name: 'Lily' }] },
  { name: 'American men', voices: ['Adam', 'Echo', 'Eric', 'Fenrir', 'Liam', 'Michael', 'Onyx', 'Puck', 'Santa'].map((name, i) => ({ id: 11 + i, name })) },
  { name: 'American women', voices: ['Alloy', 'Aoede', 'Bella', 'Heart', 'Jessica', 'Kore', 'Nicole', 'Nova', 'River', 'Sarah', 'Sky'].map((name, i) => ({ id: i, name })) }
]

/** A voice put on this machine (main/ownVoices.ts): its folder's name, what it's called, and what it says when picked. */
export interface OwnVoice {
  id: string
  name: string
  hello?: string
}

/** Bolt, the old-school robot (Henry 2026-12-20: his favourite, close to the iPhone's Eddy; the robots are the voice pistonTV ships with). */
export const DEFAULT_VOICE = 'robot-bolt'

/** What shows Claude thinking and speaking when it isn't the robot head (or that's not in this build): one of the music visualizers. */
export type ClaudeVisual = 'orb' | 'wave' | 'scope'
export const CLAUDE_VISUALS: { id: ClaudeVisual; name: string; detail: string }[] = [
  { id: 'orb', name: 'Orb', detail: 'A ball of light that swells' },
  { id: 'wave', name: 'Wave', detail: 'Ribbons that ripple across' },
  { id: 'scope', name: 'Scope', detail: 'The voice drawn as a line' }
]

/** The robots that can show Claude: Piston, the PTV-1226, two studio cameras on a turntable; a home robot of the 1980s under a smoked dome; Robo Pal, a battery robot with stoplights for eyes; and B.U.D.D.Y., white with a big blue visor. */
export type ClaudeRobot = 'chrome' | 'dome' | 'pal' | 'blue'
export const CLAUDE_ROBOTS: { id: ClaudeRobot; name: string; detail: string }[] = [
  { id: 'chrome', name: 'Piston', detail: 'Two cameras for eyes' },
  { id: 'dome', name: 'Dome robot', detail: 'Red eyes under a smoked dome' },
  { id: 'pal', name: 'Robo Pal', detail: 'Stoplight eyes and gold ears' },
  { id: 'blue', name: 'B.U.D.D.Y.', detail: 'Ringed lamps behind a blue visor' }
]

/** The Claude app's own settings. */
export interface ClaudeLook {
  /** Kokoro's speaker number, or the id of a robot or a voice of your own. */
  voice: number | string
  /** The robot head, when this build has it. */
  head: boolean
  robot: ClaudeRobot
  visual: ClaudeVisual
}

/** The settings as kept, with anything missing or unknown at its default; `own`: the voices of your own here. */
export function claudeLook(kept: { claudeVoice?: unknown; claudeHead?: unknown; claudeRobot?: unknown; claudeVisual?: unknown }, own: OwnVoice[] = []): ClaudeLook {
  return {
    voice: CLAUDE_VOICES.some((g) => g.voices.some((v) => v.id === kept.claudeVoice)) || own.some((v) => v.id === kept.claudeVoice) ? (kept.claudeVoice as number | string) : DEFAULT_VOICE,
    head: kept.claudeHead !== false,
    robot: CLAUDE_ROBOTS.find((r) => r.id === kept.claudeRobot)?.id ?? 'chrome',
    visual: CLAUDE_VISUALS.find((v) => v.id === kept.claudeVisual)?.id ?? 'orb'
  }
}

export const voiceName = (id: number | string): string => CLAUDE_VOICES.flatMap((g) => g.voices).find((v) => v.id === id)?.name ?? 'George'

export const isRobot = (id: number | string): boolean => typeof id === 'string' && id.startsWith('robot-')
