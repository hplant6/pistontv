import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { coverPalette, FALLBACK } from './palette'
import type { CoverMotion } from '../../../shared/types'
import { musicLevels } from './levels'
import { beatClock } from './groove'
import { VISUALIZER_TURN_EVENT } from './musicEvents'
import { grooveNow, useCalmMusic } from './grooveScore'
import { randomSleeve, useSleeveList, type Sleeve } from './sleeves'

// Now playing's album cover, in the middle of the visualizer: dancing to the music, with a glow
// in the cover's own colour behind it. A new cover fades in over the old one.
//
// Or, calmer (Henry 2026-12-13: the dance gets annoying after a while), not dancing at all:
//  - Record: the LP slides out of the sleeve to the right while it plays and spins at 33⅓, the cover its label;
//    it slides back in and winds down when paused.
//  - Glow: the cover still; the light behind it breathes with how loud the song is, slowly, never on the kick.
//  - Groove: it keeps the song's time (groove.ts): rocking side to side, at one side on each beat, nodding on the beat.
//  - Drift: it floats about slowly on its own clock, paying the music no mind.
//  - Speaker (Henry 2026-12-21): it punches out towards you and back like a speaker cone, on the kicks and with the bass.
//  - Holo: a rainbow foil's shine sweeps across it on the beat, like a holographic trading card, the cover tilting to it.
// Or all of them taking turns, the next for each song; or hidden (just the visualizer).
//
// The cover is a slab 16 px deep, its edges the cover's own outer pixels (as a sleeve's print
// wraps round), shaded, so it has thickness as it turns.
//
// Each album is in a plastic sleeve: one of the overlays in private/sleeves.json (on Henry's
// box; a public build has none, and shows the cover bare), picked at random, and turned a
// random quarter turn, each time a cover comes up: the same album played again comes in a new
// one. Never the same sleeve and turn as the album before.
//
// The dance hears the music as the visualizer does (levels.ts, the same reading each frame), so
// it moves on the kicks the visualizer shows, not after them. On a kick it strikes a new pose:
// leaning a random way (any corner tipped back or forward) and shifted towards it, reached in a
// fraction of a second on springs; with no kicks it still changes pose every few seconds.
// Between poses it keeps drifting, more when it's loud. On every kick it lifts and swells at
// once, and it rolls with the visualizer's colour swing, so the two move together.

/** A smooth random path, -1 to 1: random points one unit apart, eased between. */
function wander(): (t: number) => number {
  const knots = new Map<number, number>()
  const at = (i: number): number => {
    let v = knots.get(i)
    if (v === undefined) {
      v = Math.random() * 2 - 1
      knots.set(i, v)
      knots.delete(i - 4)
    }
    return v
  }
  return (t) => {
    const i = Math.floor(t)
    const f = t - i
    return at(i) + (at(i + 1) - at(i)) * f * f * (3 - 2 * f)
  }
}

/** A spring following a target: quick to get there, with a little overshoot. */
function spring(stiffness = 150, damping = 16): { value: number; target: number; step(dt: number): void } {
  let velocity = 0
  return {
    value: 0,
    target: 0,
    step(dt) {
      // In small steps, so a slow frame can't throw it out of control.
      for (let left = dt; left > 0; left -= 1 / 240) {
        const h = Math.min(left, 1 / 240)
        velocity += (stiffness * (this.target - this.value) - damping * velocity) * h
        this.value += velocity * h
      }
    }
  }
}

/** -1 or 1, at random. */
const side = (): number => (Math.random() < 0.5 ? -1 : 1)
/** A random number from `a` to `b`. */
const between = (a: number, b: number): number => a + Math.random() * (b - a)

/** The cover's pose limits: degrees for turning (left/right), tipping (top/bottom) and rolling; pixels for shifting. */
const POSE = { turn: [8, 22], tip: [6, 17], roll: [0.5, 4.5], x: [14, 52], y: [10, 40] } as const
/** A kick strikes a new pose at most this often (seconds); each kick still lifts it. */
const POSE_EVERY = 0.45
/** With no kicks, a new pose after this long (seconds), give or take a second. */
const POSE_IDLE = 3

/** How far each kind of movement goes. */
const MOTION_SCALE: Record<CoverMotion, number> = {
  lots: 1,
  groove: 0,
  pulse: 0,
  record: 0,
  glow: 0,
  drift: 0,
  speaker: 0,
  holo: 0,
  still: 0,
  cycle: 0,
  hidden: 0
}
/** 'All, taking turns': the next of these as the visualizer's All changes look (else for each new song). */
const CYCLE: CoverMotion[] = ['record', 'groove', 'holo', 'pulse', 'speaker', 'drift', 'glow', 'lots']
/** All's turns for calm music (a harp, a piano, strings): no dancing, no rocking, no punching (Henry 2026-12-19). */
const CALM_CYCLE: CoverMotion[] = ['record', 'pulse', 'holo', 'drift', 'glow']
/**
 * Dance and Groove by how much the song grooves (grooveScore.ts): their size at no groove at all (a gentle sway, never
 * still) and at full groove; and how quickly the cover follows a change of song (seconds).
 */
const DRIVE = { least: 0.15, follow: 1.5 }
/** How long the cover takes to ease from one motion into the next when All changes mid-song (the visualizer's cross-fade). */
const HANDOVER_MS = 700

/** Record: how far the cover moves left and the record comes out right (pixels), and its speed (33⅓ rpm, in turns a second). */
const RECORD = { cover: -95, record: 205, turns: 100 / 3 / 60 }
/** Groove: how far it rocks (degrees round, degrees turned, pixels across) and nods (pixels down, degrees tipped), at full swing. */
const GROOVE = { roll: 3.2, turn: 9, x: 16, nod: 9, tip: 4 }
/**
 * Pulse (Henry 2026-12-19): it grows with the song, slowly (smallest in a quiet stretch, largest when it's loud,
 * following over `follow` seconds), and throbs on each beat: up by `throb` in `attack` seconds, back over `release`.
 */
const PULSE = { quiet: 0.93, loud: 1.1, follow: 1.4, throb: 0.055, attack: 0.05, release: 0.22 }

/** Speaker: how far it comes out (pixels towards you) for the bass and for a kick; a stiff spring, a little rebound. */
const SPEAKER = { bass: 26, kick: 64, stiffness: 700, damping: 19 }
/** Holo: a sweep of the shine across it takes this long (seconds); calm music gets one every `calm` seconds instead of on the beat. */
const HOLO = { sweep: 0.75, every: 0.5, calm: 4, tilt: 7 }

/** The calm treatments' glow: following how loud it is over this long (seconds), never the kick. */
const CALM_GLOW = 0.9

/** `follow`: the visualizer is on All, so the cover's All changes when it does rather than with each song. */
export function FloatingCover({ cover, song, playing, motion: chosen = 'cycle', follow = false }: { cover?: string; song?: string; playing: boolean; motion?: CoverMotion; follow?: boolean }) {
  // Taking turns, starting at a random one: the next one each time the visualizer changes look, or for each song.
  const [turn, setTurn] = useState(() => Math.floor(Math.random() * CYCLE.length))
  const firstSong = useRef(true)
  useEffect(() => {
    if (firstSong.current) firstSong.current = false
    else if (!follow) setTurn((t) => t + 1)
  }, [song])
  // Changing motion mid-song: eased into the next one, not jumped (there's no cover change to hide it).
  const [handingOver, setHandingOver] = useState(false)
  const handOver = useRef(0)
  const easeOver = (): void => {
    setHandingOver(true)
    window.clearTimeout(handOver.current)
    handOver.current = window.setTimeout(() => setHandingOver(false), HANDOVER_MS)
  }
  useEffect(() => () => window.clearTimeout(handOver.current), [])
  useEffect(() => {
    if (!follow || chosen !== 'cycle') return
    const next = (): void => {
      setTurn((t) => t + 1)
      easeOver()
    }
    window.addEventListener(VISUALIZER_TURN_EVENT, next)
    return () => window.removeEventListener(VISUALIZER_TURN_EVENT, next)
  }, [follow, chosen])
  // Calm music: All keeps to the calm motions; a song found to be calm a moment in leaves a dance at once.
  const calm = useCalmMusic()
  const firstCalm = useRef(true)
  useEffect(() => {
    if (firstCalm.current) firstCalm.current = false
    else if (chosen === 'cycle') easeOver()
  }, [calm])
  const turns = calm ? CALM_CYCLE : CYCLE
  const motion: CoverMotion = chosen === 'cycle' ? turns[turn % turns.length] : chosen
  const box = useRef<HTMLDivElement>(null)
  const glow = useRef<HTMLDivElement>(null)
  const record = useRef<HTMLDivElement>(null)
  const disc = useRef<HTMLDivElement>(null)
  const holo = useRef<HTMLSpanElement>(null)
  const [colour, setColour] = useState(FALLBACK[0])
  const sleeveNames = useSleeveList()
  // Each cover's sleeve while it's on screen (and fading out): picked as it comes up, forgotten
  // once it's gone, so it gets a new one when it comes back.
  const sleeveOf = useRef(new Map<string, Sleeve | null>())
  const lastSleeve = useRef<Sleeve | null>(null)
  // The cover showing, and the one before it fading out.
  const [shown, setShown] = useState<{ now?: string; was?: string }>({ now: cover })

  useEffect(() => {
    let live = true
    void coverPalette(cover).then((p) => live && setColour(p[0]))
    setShown((s) => {
      if (s.now === cover) return s
      // Covers no longer showing let go of their sleeves.
      for (const url of [...sleeveOf.current.keys()]) if (url !== cover && url !== s.now) sleeveOf.current.delete(url)
      return { now: cover, was: s.now }
    })
    return () => {
      live = false
    }
  }, [cover])

  // The float and the beat: written straight to the style each frame, not through React.
  const playingRef = useRef(playing)
  playingRef.current = playing
  const motionRef = useRef(motion)
  motionRef.current = motion
  useEffect(() => {
    const drift = { x: wander(), y: wander(), turn: wander(), tip: wander(), roll: wander() }
    const pose = { x: spring(), y: spring(), turn: spring(), tip: spring(), roll: spring() }
    let seenBeats = 0
    // The quick parts of the dance (the bass's swell, a kick's lift, the colour swing's roll),
    // eased rather than followed frame by frame: they read the music's every flicker, and drawn
    // raw they made the cover chatter. The kick comes in over ~60 ms rather than at once.
    let bassEased = 0
    let kickEased = 0
    let hueEased = 0
    let sincePose = 0
    let idleFor = POSE_IDLE
    let frame = 0
    let last = performance.now()
    let t = 0
    // The calm treatments: the glow following the loudness slowly; the record's slide (0 in, 1 out) and turn.
    let calm = 0
    let slide = 0
    let spin = 0
    let spinSpeed = 0
    let slow = 0
    // Groove: the song's beat, and how big the swing is (following the loudness, easing to nothing when paused).
    const clock = beatClock()
    let swing = 0
    // Pulse: how big it's grown with the song, and the beat's throb (target and eased).
    let grown = 1
    let throbTo = 0
    let throb = 0
    // Speaker: the cone's push.
    const cone = spring(SPEAKER.stiffness, SPEAKER.damping)
    // Holo: how far through a sweep (null between), the time since the last, and the tilt that goes with it.
    let sweepAt: number | null = null
    let sinceSweep = 0
    // How much the song grooves, eased: Dance and Groove are as big as this (DRIVE.least at none).
    let drive = grooveNow()
    const strike = (energy: number): void => {
      const amp = 0.55 + energy * 0.6
      const turn = side()
      const tip = side()
      pose.turn.target = turn * between(...POSE.turn) * amp
      pose.tip.target = tip * between(...POSE.tip) * amp
      pose.roll.target = side() * between(...POSE.roll) * amp
      // Shifted the way it leans, mostly: a turned-away edge goes further that way.
      pose.x.target = (Math.random() < 0.8 ? turn : -turn) * between(...POSE.x) * amp
      pose.y.target = (Math.random() < 0.8 ? -tip : tip) * between(...POSE.y) * amp
      sincePose = 0
      idleFor = POSE_IDLE + between(-1, 1)
    }
    const tick = (now: number): void => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const playing = playingRef.current
      const levels = musicLevels(now, playing)
      const { bass, kick, energy, hue } = levels
      const ease = (was: number, to: number, seconds: number): number => was + (to - was) * (1 - Math.exp(-dt / seconds))
      bassEased = ease(bassEased, bass, 0.12)
      kickEased = ease(kickEased, kick, kick > kickEased ? 0.06 : 0.18)
      hueEased = ease(hueEased, hue, 0.15)
      // Paused: the drift slows to a near stop where it is, and it keeps its pose.
      t += dt * (playing ? 0.6 + energy * 0.8 : 0.1)
      drive = ease(drive, grooveNow(), DRIVE.follow)
      const danceSize = DRIVE.least + (1 - DRIVE.least) * drive
      if (playing) {
        sincePose += dt
        const kicked = levels.beats !== seenBeats
        // Calm music doesn't strike poses on the "kicks" (a harp's plucks): only now and then, slowly, and smaller.
        const onKicks = drive >= 0.4
        if ((onKicks && kicked && sincePose >= POSE_EVERY) || sincePose >= idleFor * (onKicks ? 1 : 1.8)) strike(energy * danceSize)
      }
      const beatNow = playing && levels.beats !== seenBeats
      clock.step(playing ? dt : 0, beatNow)
      // Pulse's throb: struck on the beat, then let go.
      if (beatNow) throbTo = 1
      throb = ease(throb, throbTo, throbTo > throb ? PULSE.attack : PULSE.release)
      if (throb > 0.9 * throbTo) throbTo = 0
      seenBeats = levels.beats
      for (const s of Object.values(pose)) s.step(dt)
      const motion = motionRef.current
      const m = MOTION_SCALE[motion] * (motion === 'lots' ? danceSize : 1)
      calm = ease(calm, playing ? levels.energy : 0, CALM_GLOW)
      // The record: out while it plays (slid out over a second or so), turning up to speed and winding down when paused.
      slide = ease(slide, motion === 'record' && playing ? 1 : 0, 0.45)
      spinSpeed = ease(spinSpeed, motion === 'record' && playing ? RECORD.turns : 0, playing ? 0.5 : 0.9)
      spin = (spin + spinSpeed * dt) % 1
      const s = slide * slide * (3 - 2 * slide)
      if (record.current) {
        record.current.style.transform = `translateX(${(s * RECORD.record).toFixed(2)}px)`
        record.current.style.visibility = slide > 0.002 || motion === 'record' ? 'visible' : 'hidden'
      }
      if (disc.current) disc.current.style.transform = `rotate(${(spin * 360).toFixed(2)}deg)`
      cone.target = motion === 'speaker' && playing ? (bassEased * SPEAKER.bass + kickEased * SPEAKER.kick) / SPEAKER.kick : 0
      cone.step(dt)
      // Holo: a sweep on the beat (not too often), or every few seconds for calm music.
      sinceSweep += dt
      if (motion === 'holo' && playing && sweepAt === null && ((beatNow && drive >= 0.4 && sinceSweep >= HOLO.every) || sinceSweep >= HOLO.calm)) {
        sweepAt = 0
        sinceSweep = 0
      }
      if (sweepAt !== null) {
        sweepAt += dt / HOLO.sweep
        if (sweepAt >= 1) sweepAt = null
      }
      if (holo.current) {
        // The shine's band crosses from off its left to off its right; the foil's colours brighter as it passes.
        const at = sweepAt ?? 0
        const eased = at * at * (3 - 2 * at)
        holo.current.style.backgroundPosition = `${(120 - eased * 140).toFixed(1)}% 0, 0 0`
        holo.current.style.opacity = (0.22 + Math.sin(Math.PI * at) * 0.6).toFixed(3)
      }
      if (box.current && motion === 'record') box.current.style.transform = `translateX(${(s * RECORD.cover).toFixed(2)}px)`
      else if (box.current && motion === 'holo') {
        // Holo: tipped a little towards the shine as it crosses, as a card turned in the light.
        const at = sweepAt ?? 0
        box.current.style.transform = `rotateY(${(Math.sin(Math.PI * at) * HOLO.tilt).toFixed(2)}deg)`
      } else if (box.current && motion === 'speaker') {
        // Speaker: out towards you with the bass and further on a kick, back with a little rebound; never through the screen.
        box.current.style.transform = `translateZ(${(Math.max(-0.15, cone.value) * SPEAKER.kick).toFixed(2)}px)`
      } else if (box.current && motion === 'groove') {
        // Groove: side to side across two beats, at one side on each beat, with a nod down on every beat. Smooth and
        // regular, its size the song's loudness (slowly followed), never thrown about by a single kick.
        swing = ease(swing, playing ? (0.45 + levels.energy * 0.55) * danceSize : 0, playing ? 0.8 : 0.5)
        const p = clock.beats
        const side = Math.cos(Math.PI * p)
        // The nod: down over the first eighth of the beat (eased, no jump), then back up through the rest of it.
        const f = p - Math.floor(p)
        const nod = (f < 0.12 ? Math.sin((Math.PI / 2) * (f / 0.12)) : Math.exp(-(f - 0.12) * 5)) * swing
        box.current.style.transform = `translate(${(side * GROOVE.x * swing).toFixed(2)}px, ${(nod * GROOVE.nod).toFixed(2)}px) rotateY(${(-side * GROOVE.turn * swing).toFixed(2)}deg) rotateX(${(-nod * GROOVE.tip).toFixed(2)}deg) rotateZ(${(side * GROOVE.roll * swing).toFixed(2)}deg)`
      } else if (box.current && motion === 'pulse') {
        // Pulse: bigger as it gets louder (slowly), a throb on each beat; back to its own size when paused.
        grown = ease(grown, playing ? PULSE.quiet + (PULSE.loud - PULSE.quiet) * levels.energy : 1, playing ? PULSE.follow : 0.6)
        box.current.style.transform = `scale(${(grown + throb * PULSE.throb).toFixed(4)})`
      } else if (box.current && motion === 'drift') {
        // Drift: the wander alone, on its own slow clock (not the music's), and a little larger than the dance's.
        slow += dt * (playing ? 0.12 : 0.03)
        box.current.style.transform = `translate(${(drift.x(slow) * 18).toFixed(2)}px, ${(drift.y(slow * 1.1) * 12).toFixed(2)}px) rotateY(${(drift.turn(slow * 0.9) * 9).toFixed(2)}deg) rotateX(${(drift.tip(slow) * 6).toFixed(2)}deg) rotateZ(${(drift.roll(slow * 0.8) * 1.2).toFixed(2)}deg)`
      } else if (box.current && m === 0) box.current.style.transform = 'none'
      else if (box.current) {
        const sway = 0.5 + energy * 0.8
        const x = pose.x.value + drift.x(t * 0.5) * 10 * sway
        // On a kick it lifts, falling back as the kick fades.
        const y = pose.y.value + drift.y(t * 0.55) * 8 * sway - kickEased * 9
        const turn = pose.turn.value + drift.turn(t * 0.45) * 5 * sway
        const tip = pose.tip.value + drift.tip(t * 0.5) * 4 * sway
        // Rolling with the visualizer's colour swing, which is thrown one way then the other on the kicks.
        const roll = pose.roll.value + drift.roll(t * 0.4) * 1.5 * sway + hueEased * 4
        const size = 1 + bassEased * 0.02 + kickEased * 0.03
        box.current.style.transform = `translate(${(x * m).toFixed(2)}px, ${(y * m).toFixed(2)}px) rotateY(${(turn * m).toFixed(2)}deg) rotateX(${(tip * m).toFixed(2)}deg) rotateZ(${(roll * m).toFixed(2)}deg) scale(${(1 + (size - 1) * m).toFixed(4)})`
      }
      if (glow.current) {
        if (motion === 'lots') {
          glow.current.style.opacity = (0.35 + (bassEased * 0.35 + kickEased * 0.3) * danceSize).toFixed(3)
          glow.current.style.transform = ''
        } else {
          // Calm: it breathes with how loud the song is, slowly, and swells further on Glow.
          glow.current.style.opacity = (motion === 'glow' ? 0.5 + calm * 0.5 : 0.3 + calm * 0.3).toFixed(3)
          // Glow: well out past the cover's edges, so it reads as a light behind it.
          glow.current.style.transform = `scale(${(motion === 'glow' ? 1.4 + calm * 0.35 : 1 + calm * 0.14).toFixed(4)})`
        }
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  // The cover and its sleeve, fading in and out together.
  const art = (url: string | undefined, className: string) => {
    if (!url)
      return (
        <span key="none" className={`${className} music-cover-none display`} aria-hidden="true">
          ♪
        </span>
      )
    if (sleeveNames.length && !sleeveOf.current.get(url)) {
      const picked = randomSleeve(sleeveNames, lastSleeve.current)
      sleeveOf.current.set(url, picked)
      lastSleeve.current = picked
    }
    const sleeve = sleeveOf.current.get(url) ?? null
    return (
      <span key={url} className={`${className} music-cover-wrapped`}>
        <img className="music-cover-image" src={url} alt="" />
        {sleeve && <img className="music-cover-sleeve" src={sleeve.url} alt="" style={{ transform: `rotate(${sleeve.turn}deg)` }} />}
      </span>
    )
  }

  if (motion === 'hidden') return null
  return (
    <div className={`music-cover-stage ${motion}${handingOver ? ' handing-over' : ''}`}>
      <div ref={glow} className="music-cover-glow" style={{ background: colour }} aria-hidden="true" />
      {/* Record: the LP in the sleeve, behind the cover, its label the cover. */}
      <div ref={record} className="music-record" aria-hidden="true">
        <div ref={disc} className="music-record-disc">
          {shown.now && <img className="music-record-label" src={shown.now} alt="" />}
        </div>
        <div className="music-record-sheen" />
      </div>
      <div ref={box} className="music-cover-float">
        {shown.now && (
          <span key={shown.now} className="music-cover-edges" aria-hidden="true" style={{ '--cover-image': `url("${shown.now}")` } as CSSProperties}>
            <span className="music-cover-edge top" />
            <span className="music-cover-edge right" />
            <span className="music-cover-edge bottom" />
            <span className="music-cover-edge left" />
          </span>
        )}
        {shown.was !== undefined && shown.was !== shown.now && art(shown.was, 'music-cover-art was')}
        {art(shown.now, 'music-cover-art now')}
        {motion === 'holo' && <span ref={holo} className="music-cover-holo" aria-hidden="true" />}
      </div>
    </div>
  )
}
