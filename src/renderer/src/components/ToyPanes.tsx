import type { ToyOptions } from '../../../shared/types'
import { toyWindowColor } from '../toyColor'
import { currentScreen } from '../currentScreen'
import { HoloConsole } from './HoloConsole'
import { type PanesProps, useGameKnown } from './IronPanes'
import { ToyLabels, ToyRays, ToyStar } from './ToyParts'

/** A game's window in the Toybox theme: a page of its own color, its choices as toy blocks on the left and its console on the right, with its story in a bubble. */
export function ToyPanes({ id, toy, panel, title, cover, facts, heading, error, children, footer, play }: PanesProps & { toy: ToyOptions }) {
  const { d, system, known, about, story } = useGameKnown(id, facts)
  const color = toyWindowColor(currentScreen(), toy)
  return (
    <div className="dialog-backdrop toy-window" data-toy={color}>
      <ToyRays x={1100} y={560} />
      <div className="toy-panes" ref={panel} data-focus-trap="">
        <h2>{title ?? 'Game'}</h2>
        <div className="toy-side">
          {play && (
            <button className="toy-play" tabIndex={-1} data-focusable="" onClick={play}>
              <svg viewBox="0 0 52 60" aria-hidden="true">
                <path d="M8 8L46 30L8 52Z" />
              </svg>
              Play
            </button>
          )}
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
        <HoloConsole tab={system} most={0.9} color={color} className="toy-window-console" />
        {cover && <img className="toy-window-cover" src={cover} alt="" />}
        <div className="toy-window-known">
          {typeof d?.rating === 'number' && d.rating > 0 && <ToyStar value={`${Math.round(d.rating * 100)}%`} className="other" />}
          <ToyLabels labels={[...known.map(String), ...about.filter(([, value]) => value !== 'Unplayed' && value !== 'Never').map(([label, value]) => `${label}: ${value}`)]} />
        </div>
        {story && (
          <div className="toy-story">
            <p>{story}</p>
          </div>
        )}
      </div>
    </div>
  )
}
