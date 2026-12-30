import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TAB_LIST } from '../../../shared/tabs'
import type { SignalOptions, SpotlightDetails } from '../../../shared/types'
import { PRODUCTS } from '../background/products'
import type { Fact } from './GameDialog'
import { LetterConsole } from './LetterConsole'
import { DotCover } from './SignalArt'
import { synopsisOf } from './spotlightParts'

function Pane({ name, area, on, children }: { name: string; area: string; on?: boolean; children?: ReactNode }) {
  return (
    <section className={`signal-pane${on ? ' on' : ''}`} style={{ gridArea: area }}>
      <h3>{name}</h3>
      {children}
    </section>
  )
}

/** A game's window in the Signal theme: the whole screen in panes, its settings in the one with the cursor and what's known of it in the rest. */
export function SignalPanes({ id, signal, panel, title, cover, facts, heading, error, children, footer }: { id: string; signal: SignalOptions; panel: RefObject<HTMLDivElement | null>; title?: string; cover?: string; facts?: Fact[]; heading: string; error?: string | null; children?: ReactNode; footer?: ReactNode }) {
  const [d, setDetails] = useState<SpotlightDetails | null>(null)
  const [broken, setBroken] = useState<string[]>([])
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
  const picture = d && [d.screenshot, d.titlescreen, d.backdrop, cover].find((url) => url && !broken.includes(url))
  const story = synopsisOf(d?.description, 330)
  const known = [d?.year, d?.genre, d?.developer, d?.players && `${d.players} player${d.players === '1' ? '' : 's'}`].filter(Boolean)
  return (
    <div className="dialog-backdrop signal-panes-page">
      <div className="signal-panes" ref={panel} data-focus-trap="">
        <Pane name={heading} area="settings" on>
          {error && <p className="dialog-message">{error}</p>}
          {children && (
            <div className="game-settings" onFocus={(e) => e.target.scrollIntoView({ block: 'nearest' })}>
              {children}
            </div>
          )}
          {footer && <div className="game-footer">{footer}</div>}
        </Pane>
        <Pane name="Screen" area="screen">
          {picture ? <DotCover url={picture} width={664} height={498} own={signal.art === 'color'} near={1.6} onBroken={() => setBroken((was) => [...was, picture])} /> : d && <p className="signal-pane-none">No picture yet</p>}
        </Pane>
        <Pane name="Console" area="console">
          {PRODUCTS[system] && <LetterConsole tab={system} cols={74} rows={48} size={8} />}
          <p className="signal-pane-foot">{consoleName ?? 'Steam'}</p>
        </Pane>
        <Pane name="About" area="about">
          <h2>{title ?? 'Game'}</h2>
          {known.length > 0 && <p className="signal-pane-known">{known.map((k) => String(k).replaceAll(' ', '\u00a0')).join('  ')}</p>}
          <Story text={story ?? (d ? 'Nothing is known about it yet.' : '')} />
        </Pane>
        <Pane name="Played" area="played">
          <dl>
            {facts?.map(([, label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Pane>
      </div>
    </div>
  )
}

/** A line of the story's height (signal.css). */
const STORY_LINE = 30

/** What the game's about, ending in … at the last whole line there's room for under its name and facts. */
function Story({ text }: { text: string }) {
  const room = useRef<HTMLDivElement>(null)
  const [lines, setLines] = useState(5)
  useLayoutEffect(() => {
    const el = room.current
    if (!el) return
    const fit = (): void => setLines(Math.max(1, Math.floor(el.clientHeight / STORY_LINE)))
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return (
    <div className="signal-pane-story" ref={room}>
      <p style={{ WebkitLineClamp: lines }}>{text}</p>
    </div>
  )
}
