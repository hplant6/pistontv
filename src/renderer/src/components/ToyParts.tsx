import { useEffect, useMemo, useState } from 'react'
import type { ToyOptions } from '../../../shared/types'
import type { InkLook } from '../theme'
import { currentScreen } from '../currentScreen'
import { toyColor } from '../toyColor'
import { HoloConsole } from './HoloConsole'
import { fitInk, inkWidthOf, lettersOf, useLettering } from './InkName'
import { Clip, type Readout, usePicture } from './Projector'

// The Toybox theme's pieces (toy.css): the page and its rays, stars and labels, what a list shows of the game you're on,
// and the Cover grid's ribbon.

const RAYS = Array.from({ length: 14 }, (_, i) => {
  const [a, b] = [i + 0.3, i + 0.8].map((n) => (n / 14) * 2 * Math.PI)
  return `M0 0L${(2400 * Math.cos(a)).toFixed(1)} ${(2400 * Math.sin(a)).toFixed(1)}L${(2400 * Math.cos(b)).toFixed(1)} ${(2400 * Math.sin(b)).toFixed(1)}Z`
}).join('')

/** Flat rays from a point, a shade lighter than the page. */
export function ToyRays({ x, y }: { x: number; y: number }) {
  return (
    <svg className="toy-rays" viewBox="0 0 1920 1080" aria-hidden="true">
      <path d={RAYS} style={{ transform: `translate(${x}px, ${y}px)` }} />
    </svg>
  )
}

/** Behind every page, in the tab's color, which it puts on <html> for the rest. */
export function ToyPage({ screen, toy }: { screen: string; toy: ToyOptions }) {
  const color = toyColor(screen, toy)
  useEffect(() => {
    document.documentElement.dataset.toy = color
    return () => void delete document.documentElement.dataset.toy
  }, [color])
  return (
    <div className="stage-ink toy-page">
      <ToyRays x={1310} y={640} />
    </div>
  )
}

const POINTS = Array.from({ length: 28 }, (_, i) => {
  const [a, r] = [(i / 28) * 2 * Math.PI, i % 2 ? 83 : 96]
  return `${(115 + r * Math.cos(a)).toFixed(1)},${(115 + r * Math.sin(a)).toFixed(1)}`
}).join(' ')

/** A star with a rating on it. */
export function ToyStar({ value, className = '' }: { value: string; className?: string }) {
  return (
    <div className={`toy-star ${className}`}>
      <svg viewBox="0 0 230 240" aria-hidden="true">
        <polygon className="toy-star-shadow" points={POINTS} transform="translate(0 10)" />
        <polygon points={POINTS} />
      </svg>
      <span>{value}</span>
    </div>
  )
}

export function ToyLabels({ labels, className = '' }: { labels: string[]; className?: string }) {
  return (
    <ul className={`toy-labels ${className}`}>
      {labels.map((label) => (
        <li key={label}>{label}</li>
      ))}
    </ul>
  )
}

/** The picture's room: its middle, its foot (behind the console) and the most it takes. */
const MIDDLE = 1300
const FOOT = 640
const MOST = { width: 620, height: 470 }
/** How tall a machine may be with a picture behind it, and without. */
const UNDER = 0.56
const ALONE = 1.05
const PLAYERS = /^\d+$/

/** The right of the list: the console on its block, a picture of the game you're on stuck up behind it, its rating on a star and the rest on labels. */
export function ToyShow({ machine, picture, video, readout, facts, favorite, toy, away, hidden }: { machine: string | null; picture: string | null | undefined; video?: string; readout?: Readout; facts: string[]; favorite: boolean; toy: ToyOptions; /** Moving. */ away: boolean; /** A panel's out. */ hidden: boolean }) {
  const { shown, alone, playing, stop } = usePicture({ picture, video: toy.picture === 'video' ? video : undefined, still: away || hidden, most: MOST })
  const lit = !!shown && !away && !hidden && shown.url === picture
  const right = shown && !alone ? MIDDLE + shown.width / 2 : 1610
  const top = shown && !alone ? FOOT - shown.height : 210
  const known = (readout?.facts ?? []).map(([label, value]) => (label === 'Players' ? `${value} ${value === '1' ? 'player' : 'players'}` : label === 'Played for' && !PLAYERS.test(value) ? `${value} played` : `${label} ${value}`))
  const labels = [...(favorite ? ['★ Favorite'] : []), ...facts, ...known]
  const color = toyColor(currentScreen(), toy)
  return (
    <div className={`toy-show${hidden ? ' hidden' : ''}`} aria-hidden="true">
      {shown && (
        <div key={shown.url} className={`toy-picture${lit ? ' lit' : ''}${shown.small ? ' small' : ''}`} style={{ left: MIDDLE - shown.width / 2, top, width: shown.width, height: shown.height }}>
          <img src={shown.url} alt="" />
          {playing && <Clip url={playing} onEnd={stop} />}
        </div>
      )}
      <HoloConsole tab={machine} most={ALONE} room={alone ? ALONE : UNDER} held={away} color={color} className="toy-console" />
      <div className={`toy-known${away ? ' away' : ''}`} style={{ left: Math.min(right + 34, 1640), top: top - 20 }}>
        {readout?.dial && <ToyStar value={readout.dial.value} />}
        <ToyLabels labels={labels} />
      </div>
    </div>
  )
}

const RIBBON = { width: 1300, most: 88, tall: 130 }

/** The Cover grid's name, on a ribbon across the foot of the large cover, with what's known of it under that. */
export function ToyRibbon({ name, ink, facts, rating, favorite }: { name: string; ink: InkLook; facts: string[]; rating?: string; favorite: boolean }) {
  const letters = lettersOf(ink)
  const ready = useLettering(letters)
  const { size, wide } = useMemo(() => {
    const { lines, size } = fitInk(name, RIBBON.width, 96, RIBBON.most, letters)
    return { size: lines.length > 1 ? Math.min(RIBBON.most, RIBBON.width / inkWidthOf(name, letters)) : size, wide: Math.max(420, Math.min(RIBBON.width, inkWidthOf(name, letters) * size) + 130) }
  }, [name, letters, ready])
  const [half, h] = [wide / 2, RIBBON.tall]
  return (
    <div className="toy-ribbon" aria-hidden="true">
      <svg viewBox="-960 -20 1920 220">
        {[-1, 1].map((way) => (
          <path key={way} className="toy-ribbon-end" d={`M${way * (half + 72)} 46L${way * (half - 60)} 32V${h + 26}L${way * (half + 72)} ${h + 38}L${way * (half + 26)} ${46 + h / 2}Z`} />
        ))}
        <path d={`M${-half} 14Q0 -14 ${half} 14V${h + 6}Q0 ${h - 22} ${-half} ${h + 6}Z`} />
      </svg>
      <p style={{ fontSize: size, height: RIBBON.tall }}>{name}</p>
      <ToyLabels labels={[...(favorite ? ['★ Favorite'] : []), ...facts, ...(rating ? [`Rated ${rating}`] : [])]} />
    </div>
  )
}
