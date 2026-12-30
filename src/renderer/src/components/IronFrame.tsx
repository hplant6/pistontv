import { arc, marks } from './ironShape'

/** The edge of the visor, on every page of the Iron Dude theme: behind everything, over near black. */
const TOP = arc(960, -12492, 12600, 86.8, 93.2)
const TOP_MARKS = marks(960, -12492, 12606, 86.8, 93.2, 0.075, 7)
const FOOT = arc(960, 4400, 3372, 254.5, 285.5)

export function IronFrame() {
  return (
    <div className="stage-ink">
      <svg className="iron-lines" viewBox="0 0 1920 1080" aria-hidden="true">
        <path d={TOP} opacity="0.45" />
        <path d={TOP_MARKS} opacity="0.22" strokeWidth="1" />
        <path className="iron-foot" d={FOOT} opacity="0.35" />
      </svg>
    </div>
  )
}

const SCALE = { x: -560, y: 540, r: 690 }
const SCALE_LINE = arc(SCALE.x, SCALE.y, SCALE.r, -36, 36)
const SCALE_MARKS = marks(SCALE.x, SCALE.y, SCALE.r - 22, -36, 36, 0.75, 12)

/** Beside the list's names: how far down the list you are, on a scale as curved as they are. */
export function IronScale({ at, count }: { at: number; count: number }) {
  const angle = count > 1 ? -31 + (at / (count - 1)) * 62 : 0
  return (
    <svg className="iron-lines iron-scale" viewBox="0 0 1920 1080" aria-hidden="true">
      <path d={SCALE_LINE} opacity="0.55" />
      <path d={SCALE_MARKS} opacity="0.4" />
      <g className="iron-place" style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${SCALE.x}px ${SCALE.y}px` }}>
        <path d={arc(SCALE.x, SCALE.y, SCALE.r - 11, -1.6, 1.6)} strokeWidth="11" />
      </g>
    </svg>
  )
}

/** A dial: a share of a whole, as an arc round what it says. */
export function IronDial({ value, label, share }: { value: string; label: string; share: number }) {
  return (
    <div className="iron-dial">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <path d={arc(100, 100, 74, -90, 270)} opacity="0.3" strokeWidth="2" />
        <path d={marks(100, 100, 84, 0, 354, 6, 7)} opacity="0.4" />
        {share > 0 && <path className="iron-dial-share" d={arc(100, 100, 74, -90, -90 + Math.min(1, share) * 360)} strokeWidth="7" pathLength={1} />}
      </svg>
      <p>
        <strong>{value}</strong>
        {label}
      </p>
    </div>
  )
}
