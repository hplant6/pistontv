import { useCallback, useEffect, useRef, useState } from 'react'
import { fileSize } from '../../../shared/fileSize'
import type { ScrapedKind, ScrapedStorage, ScrapedWhere, ScraperStatus } from '../../../shared/types'
import { focus, useTrapClose } from '../input/focus'
import { errorText, OverStage } from './GooglePhotos'
import { ITEMS, useScraper } from './ScreenScraperSettings'
import { toast } from './Toast'

// What scraping has put on the drive (Henry 2026-12-29): how much room each kind takes, and deleting the ones you
// don't want, everywhere, for one console, or (a tab's Customize → Scraping) for one tab.

type Kinds = ScrapedStorage['kinds']
const n = (count: number): string => count.toLocaleString('en-US')
const nameOf = (kind: ScrapedKind): string => ITEMS.find((item) => item.id === kind)?.name ?? kind
const bytesOf = (kinds: Kinds): number => kinds.reduce((sum, kind) => sum + kind.bytes, 0)
const filesOf = (kinds: Kinds): number => kinds.reduce((sum, kind) => sum + kind.files, 0)
const removedOf = (kinds: Kinds): number => kinds.reduce((sum, kind) => sum + kind.removed, 0)
const files = (count: number): string => `${n(count)} ${count === 1 ? 'file' : 'files'}`

/** What a kind's row says: its size, or that it was deleted. */
const sizeLine = ({ kind, files: count, bytes, removed }: Kinds[number], shrinking?: ScraperStatus['shrinking']): string =>
  kind === 'fanart' && shrinking ? (shrinking.total ? `Shrinking ${n(shrinking.done)} of ${n(shrinking.total)}` : 'Shrinking…') : (count ? `${files(count)} · ${fileSize(bytes)}` : `${n(removed)} deleted`)

/** Where pistonTV shows each kind, and what's there instead without it (Henry 2026-12-29). */
const USES: Record<ScrapedKind, { used: string; without: string }> = {
  covers: { used: 'The front of each game’s box, and its cover in Cover grid.', without: 'A cover from somewhere else if there is one, or a plain box.' },
  marquees: { used: 'A game’s name on Home’s Shelf, and the lit sign on arcade cabinets.', without: 'The name in plain letters, and the system’s own sign.' },
  screenshots: { used: 'The picture on the TV or handheld beside a game, and behind games on Home if you pick it there or there’s no fanart.', without: 'A picture from somewhere else if there is one.' },
  titlescreens: { used: 'The first picture on the TV when Game art is set to Screenshot, and behind games on Home if you pick it there.', without: 'Just the screenshot.' },
  fanart: { used: 'The wide picture behind games on Home, and on its Shelf.', without: 'A screenshot, or the colors of the box.' },
  physicalmedia: { used: 'The label on the cartridge or disc when Game art is set to Physical media.', without: 'A label of pistonTV’s own.' },
  videos: { used: 'The clip playing on the TV beside a game, and behind games on Home if you pick it there.', without: 'Its screenshot, or the console’s own commercial.' }
}

/** Deleting, or getting again: these kinds, from there. */
interface Asking {
  kinds: Kinds
  where: ScrapedWhere
  /** "SNES"; none for everywhere. */
  place?: string
  /** The tab to go through to get them again. */
  run?: string
}

function useStorage(tab?: string): { storage: ScrapedStorage | null; reload: () => Promise<void> } {
  const [storage, setStorage] = useState<ScrapedStorage | null>(null)
  const latest = useRef(0)
  const reload = useCallback(async () => {
    const mine = ++latest.current
    const next = await window.steamtv.scraper.storage(tab).catch(() => null)
    if (next && mine === latest.current) setStorage(next)
  }, [tab])
  // Measured on opening, and again as a run starts or ends, and once shrinking has.
  const status = useScraper()
  const working = !!status?.working
  const shrinking = !!status?.shrinking
  useEffect(() => {
    // (Not part way through shrinking, with some pictures there twice.)
    if (!shrinking) void reload()
    return () => void latest.current++
  }, [reload, working, shrinking])
  return { storage, reload }
}

function Row({ id, name, detail, kind, onClick, onFocus }: { id: string; name: string; detail: string; kind?: ScrapedKind; onClick: () => void; onFocus?: (el: HTMLElement) => void }) {
  return (
    <button id={id} className="setting-row" tabIndex={-1} aria-label={`${name}, ${detail}`} data-focusable="" data-select-sound="move" onClick={onClick} onFocus={(e) => onFocus?.(e.currentTarget)}>
      <span className="setting-name display">
        {kind && <span className={`storage-key ${kind}`} aria-hidden="true" />}
        {name}
      </span>
      <span className="setting-detail">{detail}</span>
    </button>
  )
}

/** Puts the cursor back on a row once its window has closed. */
const back = (id: string): void =>
  void requestAnimationFrame(() => {
    const target = document.getElementById(id)
    if (target) focus(target)
  })

function StorageBar({ kinds }: { kinds: Kinds }) {
  return (
    <div className="storage-bar" aria-hidden="true">
      {kinds.filter((kind) => kind.bytes).map(({ kind, bytes }) => (
        <span key={kind} className={kind} style={{ flexGrow: bytes }} />
      ))}
    </div>
  )
}

/** Settings → Scraping → Storage. */
export function ScrapedStorageSettings() {
  const { storage, reload } = useStorage()
  const shrinking = useScraper()?.shrinking
  const [asking, setAsking] = useState<Asking | null>(null)
  const [browsing, setBrowsing] = useState(false)
  if (!storage?.kinds.length) return null
  const { kinds, consoles, others, free } = storage
  return (
    <div className="settings-group">
      <h3 className="settings-heading display">Storage</h3>
      <p className="settings-help">
        What scraping has put on this drive. Choose a kind to see what it’s for and delete all of it. Your games, ES-DE’s files and any cover you picked yourself are never touched.
      </p>
      <div className="lookups-left storage-total">
        <span className="lookups-left-text">
          <span>
            <strong>{fileSize(bytesOf(kinds))}</strong> scraped
          </span>
          {free !== undefined && <span className="lookups-left-note">{fileSize(free)} free on this drive</span>}
        </span>
        <StorageBar kinds={kinds} />
      </div>
      <div className="setting-list" data-focus-memory="settings-scraped-storage">
        {kinds.map((kind) => (
          <Row key={kind.kind} id={`storage-${kind.kind}`} kind={kind.kind} name={nameOf(kind.kind)} detail={sizeLine(kind, shrinking)} onClick={() => setAsking({ kinds: [kind], where: {} })} />
        ))}
        <Row id="storage-consoles" name="By console" detail={`${n(consoles.length)} ${consoles.length === 1 ? 'console' : 'consoles'}`} onClick={() => setBrowsing(true)} />
      </div>
      {others.length > 0 && <p className="settings-help">pistonTV’s other downloads: {others.map((other) => `${other.label.toLowerCase().replace('steam', 'Steam')}, ${fileSize(other.bytes)}`).join(' · ')}.</p>}
      {browsing && (
        <ConsolesDialog
          consoles={consoles}
          reload={reload}
          onClose={() => {
            setBrowsing(false)
            back('storage-consoles')
          }}
        />
      )}
      {asking && (
        <AskDialog
          {...asking}
          reload={reload}
          onClose={() => {
            setAsking(null)
            back(`storage-${asking.kinds[0].kind}`)
          }}
        />
      )}
    </div>
  )
}

/** One place's kinds, and everything at once. */
function KindRows({ kinds, where, place, run, onAsk, onFocus }: Asking & { onAsk: (asking: Asking) => void; onFocus?: (el: HTMLElement) => void }) {
  const here = kinds.filter((kind) => kind.files)
  const shrinking = useScraper()?.shrinking
  return (
    <>
      {kinds.map((kind) => (
        <Row key={kind.kind} id={`storage-here-${kind.kind}`} kind={kind.kind} name={nameOf(kind.kind)} detail={sizeLine(kind, shrinking)} onFocus={onFocus} onClick={() => onAsk({ kinds: [kind], where, place, run })} />
      ))}
      {here.length > 1 && (
        <Row id="storage-here-all" name="Everything" detail={`${files(filesOf(here))} · ${fileSize(bytesOf(here))}`} onFocus={onFocus} onClick={() => onAsk({ kinds: here, where, place, run })} />
      )}
    </>
  )
}
const askedId = ({ kinds }: Asking): string => (kinds.length > 1 ? 'storage-here-all' : `storage-here-${kinds[0].kind}`)

/** A tab's Customize → Scraping: what its games take. */
export function StorageRows({ tab, label }: { tab: string; label: string }) {
  const { storage, reload } = useStorage(tab)
  const [asking, setAsking] = useState<Asking | null>(null)
  if (!storage?.kinds.length) return null
  return (
    <>
      <h3 className="settings-heading display">Storage</h3>
      <p className="settings-help">These games’ pictures and clips take {fileSize(bytesOf(storage.kinds))}. Choose a kind to delete it for this tab.</p>
      <div className="setting-list" data-focus-memory="tab-scraped-storage">
        <KindRows kinds={storage.kinds} where={{ tab }} place={label} run={tab} onAsk={setAsking} />
      </div>
      {asking && (
        <AskDialog
          {...asking}
          reload={reload}
          onClose={() => {
            setAsking(null)
            back(askedId(asking))
          }}
        />
      )}
    </>
  )
}

/** The consoles, biggest first; choosing one shows its kinds. B goes back a step. */
function ConsolesDialog({ consoles, reload, onClose }: { consoles: ScrapedStorage['consoles']; reload: () => Promise<void>; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null)
  const [id, setId] = useState<string | null>(null)
  const [asking, setAsking] = useState<Asking | null>(null)
  const console = consoles.find((c) => c.id === id)
  useTrapClose(() => {
    if (!console) return onClose()
    setId(null)
    back(`storage-console-${console.id}`)
  })
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
    const first = list.current?.querySelector<HTMLElement>('[data-focusable]')
    if (first) focus(first)
  }, [id])
  // Keep the row the cursor's on in view, scrolling only the list.
  const reveal = (el: HTMLElement): void => {
    const box = list.current
    if (!box) return
    if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop
    else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight
  }
  return (
    <OverStage>
      <div className="dialog-backdrop">
        <div className="dialog-panel folder-picker" data-focus-trap="">
          <h2 className="section-label display">{console ? console.label : 'Storage by console'}</h2>
          <div className="folder-list" ref={list}>
            {console ? (
              <KindRows kinds={console.kinds} where={{ platforms: console.platforms }} place={console.label} run={console.id} onAsk={setAsking} onFocus={reveal} />
            ) : (
              consoles.map((c) => (
                <Row key={c.id} id={`storage-console-${c.id}`} name={c.label} detail={filesOf(c.kinds) ? `${files(filesOf(c.kinds))} · ${fileSize(bytesOf(c.kinds))}` : `${n(removedOf(c.kinds))} deleted`} onFocus={reveal} onClick={() => setId(c.id)} />
              ))
            )}
          </div>
        </div>
      </div>
      {asking && (
        <AskDialog
          {...asking}
          reload={reload}
          onClose={() => {
            setAsking(null)
            back(askedId(asking))
          }}
        />
      )}
    </OverStage>
  )
}

/** Asks before deleting, saying what goes; or, for what's been deleted, offers it back. */
function AskDialog({ kinds, where, place, run, reload, onClose }: Asking & { reload: () => Promise<void>; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const status = useScraper()
  const [busy, setBusy] = useState(false)
  const here = kinds.filter((kind) => kind.files)
  const gone = removedOf(kinds)
  const what = kinds.length > 1 ? 'everything scraped' : nameOf(kinds[0].kind).toLowerCase()
  const ids = kinds.map((kind) => kind.kind)
  // For one place, only while its kind is still being scraped: getting it back would switch it on for every console.
  const off = !!place && !!status && ids.some((kind) => !status.items.includes(kind))
  const again = gone > 0 && kinds.length === 1 && !!status?.user && !off
  // Fanart that can be made smaller instead; or is being.
  const shrinking = kinds.length === 1 && kinds[0].kind === 'fanart' && !!status?.shrinking
  const shrink = kinds.length === 1 && !shrinking ? kinds[0].shrink : undefined
  const forPlace = place ? ` for ${place}` : ''
  useTrapClose(onClose, !busy)
  // The safe one first.
  useEffect(() => {
    const first = panel.current?.querySelector<HTMLElement>('[data-first]')
    if (first) focus(first)
  }, [])
  const act = (doing: Promise<unknown>, done: string): void => {
    setBusy(true)
    void doing
      .then(() => toast(done), (err: unknown) => toast(errorText(err)))
      .then(reload)
      .finally(onClose)
  }
  // It takes a minute or so: the window closes, and the row says how far it's got.
  const shrinkNow = (): void => {
    void window.steamtv.scraper
      .shrink(where)
      .then(
        (done) => toast(done.files ? `${n(done.files)} ${done.files === 1 ? 'picture' : 'pictures'} shrunk. ${fileSize(done.bytes)} freed` : 'None could be made smaller'),
        () => toast('Shrinking stopped early. Every picture is still there')
      )
      .then(reload)
    onClose()
  }
  const button = (label: string, onClick: () => void, first = false) => (
    <button className="dialog-button display" tabIndex={-1} data-focusable="" {...(first && { 'data-first': '' })} onClick={() => !busy && onClick()}>
      {label}
    </button>
  )
  const line = (name: string, text: string) => (
    <div>
      <dt>{name}</dt>
      <dd>{text}</dd>
    </div>
  )
  return (
    <OverStage>
      <div className="dialog-backdrop">
        <div className="dialog-panel storage-ask" ref={panel} data-focus-trap="">
          <h2 className="section-label display">{here.length && !shrinking ? `${shrink ? 'Shrink or delete' : 'Delete'} ${what}${forPlace}?` : `${nameOf(kinds[0].kind)}${forPlace}`}</h2>
          <dl className="storage-uses">
            {kinds.length === 1 && line('Used for', USES[kinds[0].kind].used)}
            {shrinking && line('Now', 'It’s being shrunk. Every picture stays.')}
            {shrink && line('Shrink', `Frees about ${fileSize(shrink.bytes)}. Every picture stays, as big and sharp on the TV: ${n(shrink.files)} large ${shrink.files === 1 ? 'file is' : 'files are'} saved as ${shrink.files === 1 ? 'a JPEG' : 'JPEGs'}.`)}
            {shrink && line('Delete', `Frees ${fileSize(bytesOf(here))}. Games show a screenshot instead, or the colors of the box.`)}
            {!shrink && !shrinking && kinds.length === 1 && line('Without it', USES[kinds[0].kind].without)}
            {!shrink && !shrinking && here.length > 0 && line('Frees up', `${fileSize(bytesOf(here))}, from ${files(filesOf(here))}.`)}
            {here.length > 0 && kinds.length > 1 && line('What stays', 'Stories, facts and ratings.')}
            {here.length > 0 && !shrinking && line(shrink ? 'If deleted' : 'After that', place ? 'It isn’t fetched again unless you ask for it here.' : 'It’s switched off in What to scrape too, so it doesn’t come back.')}
            {gone > 0 && kinds.length === 1 && line('Deleted', `${files(gone)}${here.length ? ' already' : ''}.`)}
            {gone > 0 &&
              kinds.length === 1 &&
              line(
                'To get back',
                !status?.user
                  ? 'Sign in to ScreenScraper first.'
                  : off
                    ? `Switch on ${nameOf(kinds[0].kind)} in Settings → Scraping first.`
                    : `Up to ${n(gone * 2)} lookups. It starts scraping${place ? ` ${place}` : ''}, with anything else that’s missing.`
              )}
          </dl>
          <div className="storage-ask-buttons">
            {button(busy ? 'One moment…' : here.length && !shrinking ? 'Keep' : 'Close', onClose, true)}
            {again && button('Get these again', () => act(window.steamtv.scraper.getAgain(ids, where, run), 'Getting them again'))}
            {shrink && button('Shrink', shrinkNow)}
            {here.length > 0 && !shrinking && button('Delete', () => act(window.steamtv.scraper.remove(ids, where), `Deleted. ${fileSize(bytesOf(here))} freed`))}
          </div>
        </div>
      </div>
    </OverStage>
  )
}
