import type { CoverMotion, VisualizerLook, VisualizerPower } from './types'

// Now playing's choices, as Settings → Music and the player's own settings (the gear) show them.

export const VISUALIZERS: { id: VisualizerLook; name: string; detail: string }[] = [
  { id: 'both', name: 'All', detail: 'Each of them in turn, changing over on a beat' },
  { id: 'orb', name: 'Orb', detail: 'A neon globe that breaks apart and swells with the music' },
  { id: 'wave', name: 'Wave', detail: 'A glowing ridge of the sound, bass in the middle, rolling back' },
  { id: 'ring', name: 'Ring', detail: 'A tilted ring of light, its band rising and falling with the sound' },
  { id: 'horizon', name: 'Horizon', detail: 'A neon landscape of the sound rolling towards you under a setting sun' },
  { id: 'scope', name: 'Scope', detail: 'The sound wave on an amber oscilloscope, rippling out round the cover' },
  { id: 'nebula', name: 'Nebula', detail: 'A slowly turning galaxy in the album’s own colours, sparkling with the sound' },
  { id: 'corridor', name: 'Corridor', detail: 'A grid tunnel in the album’s colours, its walls an equalizer coming towards you' },
  { id: 'ribbon', name: 'Ribbon', detail: 'A twisting tunnel of folds in the album’s colours, the bass driving them in as the song comes towards you' },
  { id: 'lightspeed', name: 'Lightspeed', detail: 'Streaks of light rushing past; the song drops and you jump' },
  { id: 'storm', name: 'Storm', detail: 'Dark clouds behind the cover, and lightning on the kicks' },
  { id: 'off', name: 'None', detail: 'Just the cover and the song' }
]

export const VISUALIZER_POWERS: { id: VisualizerPower; name: string; detail: string }[] = [
  { id: 'fast', name: 'Fast machine', detail: 'All of it: full detail, every frame' },
  { id: 'slow', name: 'Slow machine', detail: 'Lighter: half the resolution, 30 frames a second' },
  { id: 'off', name: 'Off', detail: 'No visualizer, just the cover' }
]

export const COVER_MOTIONS: { id: CoverMotion; name: string; detail: string }[] = [
  { id: 'cycle', name: 'All', detail: 'Taking turns, changing with the background; calm music, only the calm ones' },
  { id: 'lots', name: 'Dance', detail: 'It dances, striking a new pose on the beat; calm music, a gentle sway' },
  { id: 'groove', name: 'Groove', detail: 'It rocks side to side in time, nodding on each beat; calm music, barely' },
  { id: 'pulse', name: 'Pulse', detail: 'It grows as the song gets louder and throbs on every beat' },
  { id: 'record', name: 'Record', detail: 'The record slides out of its sleeve and spins' },
  { id: 'holo', name: 'Holo', detail: 'A rainbow foil shine sweeps across it on the beat, like a trading card' },
  { id: 'speaker', name: 'Speaker', detail: 'It punches out and back like a speaker cone, with the bass and the kicks' },
  { id: 'glow', name: 'Glow', detail: 'It stays still; a light in its own colours breathes behind it' },
  { id: 'drift', name: 'Drift', detail: 'It floats slowly, paying the beat no mind' },
  { id: 'still', name: 'None', detail: 'It stays still' },
  { id: 'hidden', name: 'Hidden', detail: 'No album: just the background' }
]
