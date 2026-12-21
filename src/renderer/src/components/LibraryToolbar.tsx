import { useState } from 'react'
import { voiceSearch } from '../input/focus'
import { SEARCH_EVENT } from './SearchScreen'
import { SortMenu } from './SideBar'

// A tab's toolbar, above its sections: on the left voice search (as R3: on the Music tab it searches
// music) then Search, a round field that opens the search screen with its keyboard up (Henry 2026-12-21); on the right Sort (how
// every list but Recents is ordered) and Genre or Show. Each of those a drop-down, as the left bar's Sort was.

export interface ToolbarMenu {
  id: string
  label: string
  value: string
  options: { id: string; name: string }[]
  onPick: (id: string) => void
}

export function LibraryToolbar({ menus }: { menus: ToolbarMenu[] }) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="library-toolbar">
      <div className="library-toolbar-search">
        <button className="side-bar-sort-button library-toolbar-mic" tabIndex={-1} data-focusable="" data-select-sound="move" aria-label="Voice search" onClick={voiceSearch}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
          </svg>
        </button>
        <button
          className="side-bar-sort-button library-toolbar-find display"
          tabIndex={-1}
          data-focusable=""
          data-select-sound="move"
          onClick={(event) => window.dispatchEvent(new CustomEvent(SEARCH_EVENT, { detail: { from: event.currentTarget, typing: true } }))}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5L21 21" />
          </svg>
          Search
        </button>
      </div>
      {menus.map((m) => {
        const id = `library-toolbar-${m.id}`
        return (
          <div className="side-bar-sort library-toolbar-menu" key={m.id}>
            <button
              id={id}
              className={`side-bar-sort-button display${open === m.id ? ' open' : ''}${m.id !== 'sort' && m.value !== m.options[0]?.id ? ' on' : ''}`}
              tabIndex={-1}
              data-focusable=""
              data-select-sound="move"
              aria-haspopup="menu"
              aria-expanded={open === m.id}
              onClick={() => setOpen(m.id)}
            >
              <span className="side-bar-sort-label">
                {m.label}: {m.options.find((o) => o.id === m.value)?.name}
              </span>
              <span className="side-bar-sort-arrow" aria-hidden="true" />
            </button>
            {open === m.id && (
              <SortMenu
                sort={m.value}
                sorts={m.options}
                buttonId={id}
                onPick={(next) => {
                  setOpen(null)
                  if (next !== m.value) m.onPick(next)
                }}
                onClose={() => setOpen(null)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
