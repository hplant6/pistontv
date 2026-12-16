import type { ClaudePick } from '../../../shared/types'

// Claude's suggestions in the conversation: one card each, its art, why this one for you, and A starts it.

export function ClaudePicks({ picks, onPick }: { picks: ClaudePick[]; onPick: (item: ClaudePick['item']) => void }) {
  return (
    <div className="claude-picks">
      {picks.map(({ item, reason, about }) => (
        <button key={item.id} className="claude-pick" tabIndex={-1} data-focusable="" aria-label={`${item.media?.kind === 'series' ? 'Open' : 'Play'} ${item.title}. ${reason}`} onClick={() => onPick(item)}>
          <span className="claude-pick-art">
            {item.cover ?? item.box ?? item.wide ? <img src={item.cover ?? item.box ?? item.wide} alt="" /> : <span className="claude-pick-letter display">{item.title.charAt(0)}</span>}
          </span>
          <span className="claude-pick-text">
            <span className="claude-pick-title display">{item.title}</span>
            <span className="claude-pick-reason">{reason}</span>
            <span className="claude-pick-about">{about}</span>
          </span>
          <svg className="claude-pick-play" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5.5v13l10.5-6.5z" />
          </svg>
        </button>
      ))}
    </div>
  )
}
