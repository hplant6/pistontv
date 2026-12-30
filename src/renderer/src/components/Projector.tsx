import { useEffect, useRef, useState } from 'react'
import type { IronOptions } from '../../../shared/types'
import { HoloConsole } from './HoloConsole'
import { IronDial } from './IronFrame'

/** What's known of the selected entry, for the Iron Dude theme: its facts by name, and one that's a share of a whole. */
export interface Readout {
  dial?: { value: string; label: string; share: number }
  facts: [label: string, value: string][]
}

/** The picture's room: its middle, its foot, and the most it takes. */
const MIDDLE = 1230
const FOOT = 580
const MOST = { width: 580, height: 410 }
/** Where the console's canvas starts (iron.css). */
const HOLO_TOP = 162
/** How tall a machine may be with a picture over it, and without. */
const UNDER = 0.68
const ALONE = 1.5
/** How long on a picture before its video plays. */
const VIDEO_AFTER_MS = 1400

interface Shown {
  url: string
  width: number
  height: number
  /** A small screenshot, its pixels kept square. */
  small: boolean
}

/**
 * The picture that's shown of the game you're on, sized to fit `most`, and once you've been on it a while the clip to play
 * over it. `alone`: it has none.
 */
export function usePicture({ picture, video, still, most }: { picture: string | null | undefined; video?: string; /** Moving, or put away: no clip. */ still: boolean; most: { width: number; height: number } }): { shown: Shown | null; alone: boolean; playing: string | null; stop: () => void } {
  const [shown, setShown] = useState<Shown | null>(null)
  // As it was until the next is known, so nothing changes size as you go by.
  const [alone, setAlone] = useState(false)
  useEffect(() => {
    if (picture === undefined) return
    setAlone(!picture)
    if (!picture) return setShown(null)
    let live = true
    const image = new Image()
    image.src = picture
    image.decode().then(
      () => {
        if (!live) return
        setAlone(false)
        const { naturalWidth: w, naturalHeight: h } = image
        const fit = Math.min(most.width / w, most.height / h)
        setShown({ url: picture, width: Math.round(w * fit), height: Math.round(h * fit), small: w <= 400 })
      },
      () => {
        if (!live) return
        setShown(null)
        setAlone(true)
      }
    )
    return () => {
      live = false
    }
  }, [picture])

  const [playing, setPlaying] = useState<string | null>(null)
  const clip = !still && shown?.url === picture ? video : undefined
  useEffect(() => {
    setPlaying(null)
    if (!clip) return
    const timer = setTimeout(() => setPlaying(clip), VIDEO_AFTER_MS)
    return () => clearTimeout(timer)
  }, [clip])
  return { shown, alone, playing, stop: () => setPlaying(null) }
}

/**
 * The right of the Iron Dude theme's list: the console as a hologram, throwing up a picture of the game you're on, with
 * what's known of it beside. `picture`: null for none, undefined while that's not known; the last stays until the next is
 * ready, and goes out while you move.
 */
export function Projector({ machine, picture, video, readout, iron, away, hidden }: { machine: string | null; picture: string | null | undefined; video?: string; readout?: Readout; iron: IronOptions; /** Moving. */ away: boolean; /** A panel's out. */ hidden: boolean }) {
  const [top, setTop] = useState<number | null>(null)
  const { shown, alone, playing, stop } = usePicture({ picture, video: iron.picture === 'video' ? video : undefined, still: away || hidden, most: MOST })
  const lit = !!shown && !away && !hidden && shown.url === picture
  const [left, right] = shown ? [MIDDLE - shown.width / 2, MIDDLE + shown.width / 2] : [0, 0]
  const lens = top === null ? null : HOLO_TOP + top + 8
  return (
    <div className={`iron-projector${hidden ? ' hidden' : ''}`} aria-hidden="true">
      {lit && lens !== null && machine && lens > FOOT && (
        <svg className="iron-lines iron-beam" viewBox="0 0 1920 1080">
          <defs>
            <linearGradient id="iron-beam" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#7fe6ff" stopOpacity="0.4" />
              <stop offset="1" stopColor="#7fe6ff" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          <path d={`M${MIDDLE - 90} ${lens}L${left} ${FOOT}H${right}L${MIDDLE + 90} ${lens}Z`} fill="url(#iron-beam)" stroke="none" />
        </svg>
      )}
      <HoloConsole tab={machine} most={ALONE} room={alone ? ALONE : UNDER} held={away} className="iron-holo" onTop={setTop} />
      {shown && (
        <div key={shown.url} className={`iron-picture${lit ? ' lit' : ''}${shown.small ? ' small' : ''}`} style={{ left, top: FOOT - shown.height, width: shown.width, height: shown.height }}>
          <img src={shown.url} alt="" />
          {playing && <Clip url={playing} onEnd={stop} />}
          <i /> <i /> <i /> <i />
        </div>
      )}
      {readout && (readout.dial || readout.facts.length > 0) && (
        <div className={`iron-readout${away ? ' away' : ''}`}>
          {readout.dial && <IronDial {...readout.dial} />}
          <dl>
            {readout.facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  )
}

/** Its gameplay, over its picture once it's playing, without sound. */
export function Clip({ url, onEnd }: { url: string; onEnd: () => void }) {
  const [on, setOn] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  // Let go of at once: a video left to be collected goes on holding its decoder.
  useEffect(() => {
    const el = video.current
    return () => {
      el?.pause()
      el?.removeAttribute('src')
      el?.load()
    }
  }, [])
  return <video ref={video} src={url} className={on ? 'on' : ''} autoPlay muted loop playsInline onPlaying={() => setOn(true)} onError={onEnd} />
}
