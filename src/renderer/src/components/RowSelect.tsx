import { useEffect, useRef, useState, type ReactNode } from 'react'
import { focus, useTrapClose } from '../input/focus'
import { OverStage } from './GooglePhotos'
import { SortMenu } from './SideBar'

/** About how tall one choice in the menu is, to tell whether it fits below its button. */
const OPTION_ROOM = 64

interface MenuPlace {
  top: number
  left: number
  width: number
  height: number
  up: boolean
}

/** A drop-down's button, and the menu hanging from it: `menu` draws it, given how to close it. */
function RowMenu({ id, label, current, rows, menu }: { id: string; label: string; current: string; /** How many choices it has. */ rows: number; menu: (close: () => void) => ReactNode }) {
  const button = useRef<HTMLButtonElement>(null)
  const [place, setPlace] = useState<MenuPlace | null>(null)

  const open = (): void => {
    const stage = document.querySelector<HTMLElement>('.stage')
    const el = button.current
    if (!stage || !el) return
    const s = stage.getBoundingClientRect()
    const b = el.getBoundingClientRect()
    // The app's laid out at 1080p and scaled to fit the TV: measured rects back to the stage's own pixels.
    const scale = s.width / stage.offsetWidth || 1
    setPlace({
      top: (b.top - s.top) / scale,
      left: (b.left - s.left) / scale,
      width: b.width / scale,
      height: b.height / scale,
      up: b.bottom + (rows * OPTION_ROOM + 60) * scale > window.innerHeight
    })
  }

  return (
    <>
      <button
        ref={button}
        id={id}
        className={`row-select${place ? ' open' : ''}`}
        tabIndex={-1}
        aria-haspopup="menu"
        aria-expanded={!!place}
        aria-label={`${label}: ${current}`}
        data-focusable=""
        data-select-sound="move"
        onClick={open}
      >
        <span className="row-select-text">
          {label}: {current}
        </span>
        <span className="side-bar-sort-arrow" aria-hidden="true" />
      </button>
      {place && (
        <OverStage>
          <div className={`customize-menu-anchor row-select-anchor${place.up ? ' up' : ''}`} style={{ top: place.top, left: place.left, width: place.width, height: place.height }}>
            {menu(() => setPlace(null))}
          </div>
        </OverStage>
      )}
    </>
  )
}

/**
 * A drop-down at the end of a settings row: its name and the current choice; A opens the choices
 * hanging from it (drawn over the stage, so a scrolling pane can't cut it off), and picking one
 * closes it. B closes it with nothing changed. A row's own options go in one of these, beside the
 * row's main choice (Settings → Theme: a backdrop's time of day, its colours).
 */
export function RowSelect<T extends string>({
  id,
  label,
  value,
  options,
  onPick
}: {
  /** Unique on the page: the cursor comes back to it when the menu closes. */
  id: string
  label: string
  value: T
  options: { id: T; name: string }[]
  onPick: (value: T) => void
}) {
  return (
    <RowMenu
      id={id}
      label={label}
      current={options.find((o) => o.id === value)?.name ?? value}
      rows={options.length}
      menu={(close) => (
        <SortMenu
          sort={value}
          sorts={options}
          buttonId={id}
          onPick={(next) => {
            close()
            if (next !== value) onPick(next as T)
          }}
          onClose={close}
        />
      )}
    />
  )
}

/**
 * A drop-down of things to mix (Settings → Screensaver: the slideshow's pictures): A ticks or unticks each, and the menu
 * stays open until B. The button says which: All, None, the only one, or how many.
 */
export function RowChecks<T extends string>({
  id,
  label,
  on,
  options,
  onToggle
}: {
  id: string
  label: string
  on: Record<T, boolean>
  options: { id: T; name: string }[]
  onToggle: (option: T) => void
}) {
  const ticked = options.filter((o) => on[o.id])
  const current = ticked.length === options.length ? 'All' : ticked.length === 0 ? 'None' : ticked.length === 1 ? ticked[0].name : `${ticked.length} of ${options.length}`
  return <RowMenu id={id} label={label} current={current} rows={options.length} menu={(close) => <ChecksMenu buttonId={id} on={on} options={options} onToggle={onToggle} onClose={close} />} />
}

function ChecksMenu<T extends string>({ buttonId, on, options, onToggle, onClose }: { buttonId: string; on: Record<T, boolean>; options: { id: T; name: string }[]; onToggle: (option: T) => void; onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const first = menu.current?.querySelector<HTMLElement>('[data-focusable]')
    if (first) focus(first)
  }, [])
  useTrapClose(() => {
    onClose()
    const button = document.getElementById(buttonId)
    if (button) focus(button)
  })
  return (
    <div className="side-bar-sort-menu" role="menu" ref={menu} data-focus-trap="">
      {options.map((o) => (
        <button
          key={o.id}
          className="side-bar-sort-option row-check display"
          role="menuitemcheckbox"
          aria-checked={on[o.id]}
          tabIndex={-1}
          data-focusable=""
          data-select-sound="move"
          onClick={() => onToggle(o.id)}
        >
          <span className="row-check-box" aria-hidden="true" />
          {o.name}
        </button>
      ))}
    </div>
  )
}
