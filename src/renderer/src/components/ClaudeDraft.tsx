import { useEffect, useRef, useState } from 'react'
import type { ClaudeDraft, LayoutTab, MusicTags, PlaylistPlace, RecentItem } from '../../../shared/types'
import { gameTab, TAB_LIST } from '../../../shared/tabs'
import { playerState, toggle } from '../music/player'

// A playlist Claude made, as a draft (Henry 2026-12-19): a card in the conversation to play it at
// once, and Review, a list to keep or drop each one, hear a bit of a song, or have Claude swap one
// for another. Only Save keeps it (music on the Music tab, games and films as a row on Home).

export interface DraftState {
  draft: ClaudeDraft
  /** Kept, by place (all to start with). */
  keep: boolean[]
  /** The place Claude's finding another for. */
  swapping: number | null
  /** Saved under this name, and where ("on the Music tab", "to Home"). */
  saved?: string
  where?: string
}

/** How long a preview plays, and where in the song it starts. */
const PREVIEW_S = 20
const PREVIEW_FROM = 0.3

/** How Save saves: then plays it, makes it the background music (music); or where it shows (games and films: Home or tabs). */
export interface SaveHow {
  play?: boolean
  background?: boolean
  places?: PlaylistPlace[]
}

/** The tabs a game or film draft's kept items belong on (Steam's, a console's, Video's), most first. */
export function draftTabs(s: DraftState): { id: LayoutTab; label: string }[] {
  const counts = new Map<LayoutTab, number>()
  s.draft.items?.forEach((item, i) => {
    if (!s.keep[i]) return
    const tab = item.media ? ('media' as LayoutTab) : gameTab(item.id)
    if (tab) counts.set(tab, (counts.get(tab) ?? 0) + 1)
  })
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([id]) => ({ id, label: TAB_LIST.find((t) => t.id === id)?.label ?? id }))
}

export const draftLength = (d: ClaudeDraft): number => (d.kind === 'music' ? (d.songs?.length ?? 0) : (d.items?.length ?? 0))
const keptCount = (s: DraftState): number => s.keep.filter(Boolean).length
const noun = (s: DraftState, n: number): string => (s.draft.kind === 'music' ? (n === 1 ? 'song' : 'songs') : n === 1 ? 'item' : 'items')

function coverOf(s: DraftState, i: number): string | undefined {
  if (s.draft.kind === 'music') return s.draft.songs?.[i]?.cover
  const item = s.draft.items?.[i]
  return item?.cover ?? item?.box ?? item?.wide
}

/** The card in the conversation. */
export function DraftCard({ state, onPlay, onReview, onSave }: { state: DraftState; onPlay: (shuffle: boolean) => void; onReview: () => void; onSave: () => void }) {
  const music = state.draft.kind === 'music'
  const n = keptCount(state)
  const covers = [...Array(draftLength(state.draft)).keys()].filter((i) => state.keep[i]).map((i) => coverOf(state, i)).filter((c): c is string => !!c)
  const unique = [...new Set(covers)].slice(0, 4)
  return (
    <div className={`claude-draft${state.saved ? ' saved' : ''}`}>
      <div className="claude-draft-head">
        <span className="claude-draft-covers" aria-hidden="true">
          {unique.length ? unique.map((c) => <img key={c} src={c} alt="" />) : <span className="claude-draft-letter display">{state.draft.name.charAt(0)}</span>}
        </span>
        <span className="claude-draft-text">
          <span className="claude-draft-name display">{state.saved ?? state.draft.name}</span>
          <span className="claude-draft-about">
            {state.saved ? `Saved ${state.where ?? (music ? 'on the Music tab' : 'to Home')}` : 'Draft · not saved'} · {n} {noun(state, n)}
          </span>
        </span>
      </div>
      <div className="claude-draft-buttons">
        <button className="claude-draft-btn claude-draft-main" tabIndex={-1} data-focusable="" disabled={!n} onClick={() => onPlay(false)}>
          {music ? 'Play' : 'Start'}
        </button>
        {music && (
          <button className="claude-draft-btn" tabIndex={-1} data-focusable="" disabled={!n} onClick={() => onPlay(true)}>
            Shuffle
          </button>
        )}
        {!state.saved && (
          <>
            <button className="claude-draft-btn" tabIndex={-1} data-focusable="" onClick={onReview}>
              Review
            </button>
            <button className="claude-draft-btn" tabIndex={-1} data-focusable="" disabled={!n} onClick={onSave}>
              Save
            </button>
          </>
        )}
      </div>
    </div>
  )
}

/** One place's words: a song's title and artist, a game's or film's title and what it is. */
function rowText(s: DraftState, i: number): { title: string; about: string } {
  if (s.draft.kind === 'music') {
    const song = s.draft.songs?.[i] as MusicTags
    return { title: song.title, about: [song.artist, song.album].filter(Boolean).join(' · ') }
  }
  const item = s.draft.items?.[i] as RecentItem
  const kind = item.media ? (item.media.kind === 'series' ? 'Show' : 'Film') : item.platform ? `${item.platform.length <= 4 ? item.platform.toUpperCase() : item.platform.charAt(0).toUpperCase() + item.platform.slice(1)} game` : 'Game'
  return { title: item.title, about: [kind, item.year].filter(Boolean).join(' · ') }
}

/** Review: every place with keep/drop, Preview (songs) and Swap, and Save at the bottom. */
export function DraftReview({
  state,
  busy,
  onToggle,
  onSwap,
  onSave,
  onDiscard
}: {
  state: DraftState
  /** Claude's answering: Swap waits. */
  busy: boolean
  onToggle: (i: number) => void
  onSwap: (i: number) => void
  onSave: (how: SaveHow) => void
  onDiscard: () => void
}) {
  const music = state.draft.kind === 'music'
  const n = keptCount(state)
  const [previewing, setPreviewing] = useState<number | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const resumeAfter = useRef(false)
  const stopTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const stopPreview = (): void => {
    clearTimeout(stopTimer.current)
    audio.current?.pause()
    audio.current = null
    setPreviewing(null)
    // The music that was playing before the preview carries on.
    if (resumeAfter.current) {
      resumeAfter.current = false
      toggle()
    }
  }

  const preview = async (i: number): Promise<void> => {
    if (previewing === i) return stopPreview()
    stopPreview()
    const song = state.draft.songs?.[i]
    if (!song) return
    if (playerState().playing) {
      resumeAfter.current = true
      toggle()
    }
    setPreviewing(i)
    const url = song.url ?? (await window.steamtv.openFile(song.path))
    const el = new Audio(url)
    audio.current = el
    el.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(el.duration) && el.duration > PREVIEW_S * 2) el.currentTime = el.duration * PREVIEW_FROM
    })
    el.addEventListener('ended', stopPreview)
    void el.play().catch(stopPreview)
    stopTimer.current = setTimeout(stopPreview, PREVIEW_S * 1000)
  }

  // Closing Review (or the app) stops a preview.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => stopPreview(), [])

  return (
    <div className="claude-review" role="dialog" aria-label={`Review ${state.draft.name}`}>
      <div className="claude-review-head">
        <h2 className="claude-review-name display">{state.draft.name}</h2>
        <p className="claude-review-about">
          Draft · {n} of {draftLength(state.draft)} kept · A keeps or drops one · right for {music ? 'Preview and ' : ''}Swap
        </p>
      </div>
      <div className="claude-review-list">
        {[...Array(draftLength(state.draft)).keys()].map((i) => {
          const { title, about } = rowText(state, i)
          const cover = coverOf(state, i)
          const kept = state.keep[i]
          const swapping = state.swapping === i
          return (
            <div key={i} className={`claude-review-row${kept ? '' : ' dropped'}${swapping ? ' swapping' : ''}`} data-review-row={i}>
              <button className="claude-review-item" tabIndex={-1} data-focusable="" data-col="0" role="checkbox" aria-checked={kept} onClick={() => onToggle(i)}>
                <span className="claude-review-check" aria-hidden="true">
                  {kept && (
                    <svg viewBox="0 0 24 24">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  )}
                </span>
                <span className="claude-review-art">{cover ? <img src={cover} alt="" /> : <span className="display">{title.charAt(0)}</span>}</span>
                <span className="claude-review-text">
                  <span className="claude-review-title">{swapping ? 'Finding another…' : title}</span>
                  <span className="claude-review-sub">{swapping ? `In place of ${title}` : about}</span>
                </span>
                {/* The small ring the artwork toast uses: it fits the row. */}
                {swapping && <span className="art-progress-icon claude-review-spin" aria-hidden="true" />}
              </button>
              {music && (
                <button className={`claude-review-side${previewing === i ? ' on' : ''}`} tabIndex={-1} data-focusable="" data-col="1" aria-label={previewing === i ? 'Stop the preview' : `Preview ${title}`} onClick={() => void preview(i)}>
                  {previewing === i ? 'Stop' : 'Preview'}
                </button>
              )}
              <button
                className="claude-review-side"
                tabIndex={-1}
                data-focusable=""
                data-col="2"
                aria-label={`Swap ${title} for another`}
                disabled={swapping || (busy && state.swapping === null)}
                onClick={() => {
                  if (previewing === i) stopPreview()
                  onSwap(i)
                }}
              >
                Swap
              </button>
            </div>
          )
        })}
      </div>
      <div className="claude-review-foot" data-review-row="foot">
        {music ? (
          <>
            <button className="claude-review-btn primary" tabIndex={-1} data-focusable="" data-col="0" disabled={!n} onClick={() => (stopPreview(), onSave({ play: true }))}>
              Save &amp; play
            </button>
            <button className="claude-review-btn" tabIndex={-1} data-focusable="" data-col="1" disabled={!n} onClick={() => (stopPreview(), onSave({ background: true }))}>
              Save as background music
            </button>
            <button className="claude-review-btn" tabIndex={-1} data-focusable="" data-col="2" disabled={!n} onClick={() => (stopPreview(), onSave({}))}>
              Save
            </button>
          </>
        ) : (
          <>
            <button className="claude-review-btn primary" tabIndex={-1} data-focusable="" data-col="0" disabled={!n} onClick={() => onSave({ places: ['home'] })}>
              Save to Home
            </button>
            {draftTabs(state).map((tab, k) => (
              <button key={tab.id} className="claude-review-btn" tabIndex={-1} data-focusable="" data-col={String(1 + k)} disabled={!n} onClick={() => onSave({ places: [tab.id] })}>
                Save to {tab.label}
              </button>
            ))}
          </>
        )}
        <button className="claude-review-btn" tabIndex={-1} data-focusable="" data-col="4" onClick={() => (stopPreview(), onDiscard())}>
          Discard
        </button>
      </div>
    </div>
  )
}

/** The cursor's next stop in Review: up and down by row (keeping to its column where it can), left and right along one. */
export function nextInReview(panel: HTMLElement, from: HTMLElement, direction: 'up' | 'down' | 'left' | 'right'): HTMLElement | null {
  const rows = [...panel.querySelectorAll<HTMLElement>('[data-review-row]')]
  const row = from.closest<HTMLElement>('[data-review-row]')
  const at = row ? rows.indexOf(row) : -1
  const usable = (r: HTMLElement): HTMLElement[] => [...r.querySelectorAll<HTMLElement>('[data-focusable]')].filter((b) => !(b as HTMLButtonElement).disabled)
  if (at < 0) return usable(rows[0] ?? panel)[0] ?? null
  if (direction === 'left' || direction === 'right') {
    const here = usable(rows[at])
    return here[here.indexOf(from) + (direction === 'right' ? 1 : -1)] ?? null
  }
  const col = Number(from.dataset.col ?? 0)
  for (let r = at + (direction === 'down' ? 1 : -1); r >= 0 && r < rows.length; r += direction === 'down' ? 1 : -1) {
    const there = usable(rows[r])
    if (!there.length) continue
    // The same column, or the nearest one before it (a row's first button from the foot).
    return there.filter((b) => Number(b.dataset.col ?? 0) <= col).pop() ?? there[0]
  }
  return null
}
