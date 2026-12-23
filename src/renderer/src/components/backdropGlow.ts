import type { TunnelColors } from '../background/StarTunnelBackground'
import type { SceneState } from '../background/timeOfDay'
import type { BackdropStyle, DiamondColor, DotWaveColor, HexFieldColor } from '../../../shared/types'

/** A backdrop's own light on what stands in front of it: up from its floor, and round the edges from behind. */
export interface Glow {
  floor: number
  edge: number
}

/** The colours picked for the backdrops that offer some. */
export interface GlowColors {
  dotWave: DotWaveColor
  hexField: HexFieldColor
  diamond: DiamondColor
  tunnel: TunnelColors
  /** The Sea's moment of the day (sceneAt). */
  sea?: Pick<SceneState, 'scene' | 'blend'>
}

// Each backdrop's main colour, in its own palette's terms. Your own pictures: plain white, which suits any.
const ORANGE = 0xee960d
const MAIN: Record<Exclude<BackdropStyle, 'studio' | 'sea' | 'dotwave' | 'hexfield' | 'diamond' | 'tunnel'>, number> = {
  cityrain: 0x8a78d0,
  aurora: 0x3fd0a0,
  drift: 0xa860d8,
  waves: 0x4a78e0,
  custom: 0xffffff
}
const DOT_WAVE: Record<DotWaveColor, number> = { grey: 0xb4bac6, orange: ORANGE, cyan: 0x2bb0ff, violet: 0x9a4bff }
const HEX_FIELD: Record<HexFieldColor, number> = { vaportv: ORANGE, ocean: 0x2fb6ff, violet: 0xa77bff, emerald: 0x3fe0a0, graphite: 0xb4bac6 }
const DIAMOND: Record<DiamondColor, number> = { pistontv: ORANGE, white: 0xffffff, ice: 0x7fc8ff, violet: 0xa060ff, holo: 0xb08cff }
const TUNNEL: Record<TunnelColors, number> = { nebula: 0x6a50c8, starlight: 0xffffff, ice: 0x7fe7ff, ember: 0xff9a1f }

// The Sea's light at each of its palettes (seaShader.ts), and the pair each scene goes between.
const SEA = { predawn: 0xb285a3, dawn: 0xf59a4a, day: 0x7fb4e0, dusk: 0xf0602c, night: 0x5a78c0 }
const SEA_SCENES: Record<number, [number, number]> = { 0: [SEA.dawn, SEA.day], 1: [SEA.day, SEA.dusk], 4: [SEA.night, SEA.predawn], 5: [SEA.predawn, SEA.dawn], 6: [SEA.dusk, SEA.night] }

function seaLight({ scene, blend }: Pick<SceneState, 'scene' | 'blend'>): number {
  const [from, to] = SEA_SCENES[scene] ?? [SEA.day, SEA.day]
  // The afternoon turns late, as its sky does. In twelfths, so the scenes aren't relit every minute.
  const t = scene === 1 ? blend ** 5 : blend
  return mix(from, to, Math.round(t * 12) / 12)
}

const mix = (a: number, b: number, t: number): number =>
  [16, 8, 0].reduce((out, shift) => out | (Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift), 0)

/** The light of a backdrop in the colours picked for it. */
export function glowOf(style: BackdropStyle, colors: GlowColors): Glow {
  // The Studio's amber floor, as its set has it.
  if (style === 'studio') return { floor: 0x9a6a3c, edge: 0xffcf96 }
  const main =
    style === 'sea' ? seaLight(colors.sea ?? { scene: 1, blend: 0 }) : style === 'dotwave' ? DOT_WAVE[colors.dotWave] : style === 'hexfield' ? HEX_FIELD[colors.hexField] : style === 'diamond' ? DIAMOND[colors.diamond] : style === 'tunnel' ? TUNNEL[colors.tunnel] : MAIN[style]
  // A tint, not a gel: its colour half greyed for the floor's bounce, half whitened for the edges.
  return { floor: mix(main, 0x4c4c50, 0.55), edge: mix(main ?? 0xffffff, 0xffffff, 0.5) }
}

let now: Glow = { floor: 0x9a6a3c, edge: 0xffcf96 }
const watching = new Set<() => void>()

/** App: the backdrop showing changed. */
export function setGlow(next: Glow): void {
  if (next.floor === now.floor && next.edge === now.edge) return
  now = next
  for (const tell of watching) tell()
}

export const currentGlow = (): Glow => now

/** Told when it changes; returns how to stop. */
export function watchGlow(tell: () => void): () => void {
  watching.add(tell)
  return () => void watching.delete(tell)
}
