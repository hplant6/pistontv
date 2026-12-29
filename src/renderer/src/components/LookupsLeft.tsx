import type { CSSProperties } from 'react'
import type { ScraperStatus } from '../../../shared/types'

const n = (count: number): string => count.toLocaleString('en-US')
/** With less than this of the day's left, the bar says so in its colour. */
const LOW = 0.1

/**
 * How many of the day's ScreenScraper lookups are left (Henry 2026-12-29): a bar that empties as they're used, in
 * Settings → Scraping. `planned`: the most the next run could take, marked at the bar's end. Nothing until ScreenScraper
 * has said.
 */
export function LookupsLeft({ status, planned = 0 }: { status: ScraperStatus; planned?: number }) {
  if (!status.perDay) return null
  const used = Math.min(status.today ?? 0, status.perDay)
  const left = status.perDay - used
  const share = (count: number): string => `${(count / status.perDay!) * 100}%`
  const taking = Math.min(planned, left)
  const again = status.resetsAt ? new Date(status.resetsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''
  return (
    <div className={`lookups-left${left / status.perDay < LOW ? ' low' : ''}`}>
      <span className="lookups-left-text">
        <span>
          <strong>{n(left)}</strong> of {n(status.perDay)} lookups left today
        </span>
        <span className="lookups-left-note">
          {n(used)} used{again && ` · starts over at ${again}`}
        </span>
      </span>
      <span className="lookups-left-bar" role="progressbar" aria-label="Lookups left today" aria-valuemin={0} aria-valuemax={status.perDay} aria-valuenow={left}>
        <span style={{ width: share(left - taking) }} />
        {taking > 0 && <span className="planned" style={{ width: share(taking) }} />}
      </span>
      {/* Its line's kept when there's none planned, so the page doesn't move as a run starts. */}
      <span className="lookups-left-note">
        {taking === 0 ? '\u00a0' : planned > left ? `The next run could take ${n(planned)}: more than today’s, so the rest would carry on tomorrow` : `The next run could take up to ${n(planned)}, the paler part of the bar`}
      </span>
    </div>
  )
}

/** 83,412 as "83k": rounded down, never more than there are. Under a thousand, all of it. */
export const shortCount = (count: number): string => (count < 1000 ? String(count) : `${Math.floor(count / 1000)}k`)

/** The same on the corner's overlay while it scrapes: a ring that empties, around the count. */
export function LookupsRing({ status }: { status: ScraperStatus }) {
  if (!status.perDay) return null
  const left = Math.max(0, status.perDay - (status.today ?? 0))
  const share = left / status.perDay
  return (
    <span className={`lookups-ring${share < LOW ? ' low' : ''}`} style={{ '--left': `${share * 100}%` } as CSSProperties} role="img" aria-label={`${n(left)} lookups left today`}>
      {shortCount(left)}
    </span>
  )
}
