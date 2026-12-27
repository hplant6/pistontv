import type { HeadMood } from './head'

// Where Piston's head points on its turntable. Its best side is its side, but it talks to you: speaking, it faces you
// (a few degrees off, one side then the other), with a short turn aside now and then as a sentence begins, and back.

/** How far its head turns, in radians, and how many seconds it stays before going over to the other side. */
export const TURNS: Record<HeadMood, { turn: number; stay: [number, number] }> = {
  resting: { turn: 0.42, stay: [9, 15] },
  // With you: nearly face on.
  listening: { turn: 0.2, stay: [60, 90] },
  // Thinking, its eyes are screens (terminalEyes.ts): towards you, to be read.
  working: { turn: 0.13, stay: [7, 11] },
  speaking: { turn: 0.09, stay: [5, 8] },
  asking: { turn: 0.26, stay: [60, 90] }
}
/** Speaking, the turn aside: how far, how long it's held, and the least time between two. */
const ASIDE = { turn: 0.36, hold: [0.5, 0.9] as [number, number], every: 7 }

const between = (a: number, b: number): number => a + Math.random() * (b - a)

export class Turning {
  side = 1
  private mood: HeadMood = 'resting'
  private turned = 0
  private turnAt = 6
  private asideAt = 0
  private asideUntil = 0

  /** Where to point now, in radians from you; `sentence`: a new one has just begun. */
  goal(mood: HeadMood, t: number, sentence: boolean): number {
    if (mood !== this.mood) {
      this.mood = mood
      this.turned = t
      this.turnAt = t + between(...TURNS[mood].stay)
      this.asideUntil = 0
      // It begins facing you.
      this.asideAt = t
    }
    if (mood === 'speaking' && sentence && t - this.asideAt > ASIDE.every) {
      this.side = -this.side
      this.asideAt = this.turned = t
      this.asideUntil = t + between(...ASIDE.hold)
      this.turnAt = t + between(...TURNS[mood].stay)
    } else if (t >= this.turnAt || (sentence && t - this.turned > 2.2)) {
      this.side = -this.side
      this.turned = t
      this.turnAt = t + between(...TURNS[mood].stay)
    }
    return this.side * (t < this.asideUntil ? ASIDE.turn : TURNS[mood].turn)
  }
}
