import { type ReactNode, type RefObject, useEffect, useState } from 'react'
import { TAB_LIST } from '../../../shared/tabs'
import type { SpotlightDetails } from '../../../shared/types'
import type { Fact } from './GameDialog'
import { HoloConsole } from './HoloConsole'
import { IronDial } from './IronFrame'
import { synopsisOf } from './spotlightParts'

export interface PanesProps {
  id: string
  panel: RefObject<HTMLDivElement | null>
  title?: string
  cover?: string
  facts?: Fact[]
  heading: string
  error?: string | null
  children?: ReactNode
  footer?: ReactNode
  /** Starts the game, from its first page (Toybox has a button for it). */
  play?: () => void
}

/** What a game's window says of it, once that's known. */
export function useGameKnown(id: string, facts?: Fact[]): { d: SpotlightDetails | null; system: string; consoleName?: string; known: (string | number | undefined)[]; about: [string, string][]; story?: string } {
  const [d, setDetails] = useState<SpotlightDetails | null>(null)
  useEffect(() => {
    let live = true
    window.steamtv.spotlight(id).then(
      (found) => live && setDetails(found),
      () => live && setDetails({})
    )
    return () => {
      live = false
    }
  }, [id])
  const system = id.split(':')[0]
  const consoleName = TAB_LIST.find((t) => t.id === system)?.label
  const known = [d?.year, d?.genre, d?.developer].filter(Boolean)
  const about: [string, string][] = [...(facts ?? []).map(([, label, value]): [string, string] => [label, value]), ...(d?.players ? [['Players', d.players.replace(/\s*-\s*/, '–')] as [string, string]] : [])]
  const story = synopsisOf(d?.description, 420)
  return { d, system, consoleName, known, about, story }
}

/** A game's window in the Iron Dude theme: the whole screen, its settings on the left and its console on the right, with what's known of it round that. */
export function IronPanes({ id, panel, title, cover, facts, heading, error, children, footer }: PanesProps) {
  const { d, system, consoleName, known, about, story } = useGameKnown(id, facts)
  return (
    <div className="dialog-backdrop iron-window">
      <div className="iron-panes" ref={panel} data-focus-trap="">
        <div className="iron-side">
          <h2>{title ?? 'Game'}</h2>
          <p className="iron-known">{known.join('  ·  ')}</p>
          {error && <p className="dialog-message">{error}</p>}
          {children && (
            <>
              <h3>{heading}</h3>
              <div className="game-settings" onFocus={(e) => e.target.scrollIntoView({ block: 'nearest' })}>
                {children}
              </div>
            </>
          )}
          {footer && <div className="game-footer">{footer}</div>}
        </div>
        <HoloConsole tab={system} most={0.95} className="iron-window-holo" />
        {cover && <img className="iron-window-cover" src={cover} alt="" />}
        <div className="iron-window-facts">
          {typeof d?.rating === 'number' && d.rating > 0 && <IronDial value={`${Math.round(d.rating * 100)}%`} label="rating" share={d.rating} />}
          <dl>
            {about.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="iron-story">
          <h3>{consoleName ?? 'Steam'}</h3>
          <p>{story ?? (d ? 'Nothing is known about it yet.' : '')}</p>
        </div>
      </div>
    </div>
  )
}
