import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { ARCADE_EXTRAS, type ArcadeExtra } from '../../../shared/arcade'
import { TAB_NAME_MAX, tabLabel } from '../../../shared/tabs'
import type { ConsoleTab, CustomTab, CustomTabId, TabSystem } from '../../../shared/types'
import { refreshTabs, useTabArrangement } from '../availableTabs'
import { focus, useTrapClose } from '../input/focus'
import { hookButtons } from '../input/gamepad'
import { HOME_CHANGED_EVENT } from '../screens/Settings'
import { SYSTEM_GROUPS, systemGroup } from '../tabAbout'
import { setTabView } from '../theme'
import { ButtonIcon, useControllerFamily } from './ButtonIcon'
import { ActionRow, OverStage } from './GooglePhotos'
import { OnScreenKeyboard } from './Keyboard'
import { toast } from './Toast'
import { ToggleRow } from './ToggleRow'

// The tabs you make: several systems together in one, as Arcade gathers its boards. Made in
// Settings → Tabs; changed there or from the tab's own Customize. Also there: Arcade's boards as
// tabs of their own, and (Arcade's Customize) what else Arcade gathers.

const games = (n: number): string => `${n.toLocaleString()} ${n === 1 ? 'game' : 'games'}`
/** "Model 2, NAOMI and 3 more". */
export function systemNames(systems: readonly string[]): string {
  const names = systems.map(tabLabel)
  return names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`
}

/** Start (standard index), as on the on-screen keyboard: finished choosing. */
const START = 9

/** The tabs, and the one open, are read again. */
async function tabsChanged(): Promise<void> {
  await refreshTabs()
  window.dispatchEvent(new Event(HOME_CHANGED_EVENT))
}

/**
 * One combined tab: its name, logo and systems. A new one is named first, on the keyboard, and made with
 * Create; one that's there is changed as you go. B closes it (a new one, without making it).
 */
export function CombinedTabDialog({ tab, onClose }: { tab: CustomTab | null; onClose: (deleted?: boolean) => void }) {
  const [draft, setDraft] = useState<Omit<CustomTab, 'id'>>(tab ?? { name: '', systems: [] })
  const [offered, setOffered] = useState<TabSystem[] | null>(null)
  const [naming, setNaming] = useState(!tab)
  const [confirming, setConfirming] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const making = useRef(false)
  /** Saves one at a time, in the order they were made. */
  const saving = useRef<Promise<unknown>>(Promise.resolve())

  useTrapClose(() => onClose(), !naming)

  useEffect(() => {
    window.steamtv.tabs.systems().then(setOffered)
  }, [])

  useEffect(() => {
    if (naming || !offered) return
    // A new one starts on its systems: its name's just been given.
    const first = panel.current?.querySelector<HTMLElement>(tab ? '[data-focusable]' : '[role="switch"][data-system]') ?? panel.current?.querySelector<HTMLElement>('[data-focusable]')
    if (first && !panel.current?.contains(document.activeElement)) focus(first)
  }, [naming, offered, tab])

  useEffect(() => {
    if (!confirming) return
    const timer = setTimeout(() => setConfirming(false), 4000)
    return () => clearTimeout(timer)
  }, [confirming])

  const reveal = (el: HTMLElement): void => {
    const box = list.current
    if (!box) return
    // The first row takes its heading into view with it.
    const top = el.offsetTop - 60
    if (top < box.scrollTop) box.scrollTop = top
    else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight
  }

  const change = (next: Omit<CustomTab, 'id'>): void => {
    if (tab && !next.systems.length) return void toast('A tab needs at least one system')
    // A logo goes with its system.
    const kept = next.logo && !next.systems.includes(next.logo) ? { ...next, logo: undefined } : next
    setDraft(kept)
    if (tab)
      saving.current = saving.current.then(() => window.steamtv.tabs.saveCustom({ ...kept, id: tab.id })).then(tabsChanged, () => toast(`Couldn’t change ${kept.name}`))
  }

  const create = (): void => {
    if (!draft.systems.length) return void toast('Choose at least one system')
    if (making.current) return
    making.current = true
    window.steamtv.tabs.saveCustom(draft).then(
      async (id) => {
        await tabsChanged()
        const { bar, scroll } = await window.steamtv.tabs.get()
        toast(`Made ${draft.name}: it’s in ${scroll || bar.includes(id) ? 'the top bar' : 'More'}`)
        onClose()
      },
      () => {
        making.current = false
        toast(`Couldn’t make ${draft.name}`)
      }
    )
  }

  // Start makes it from anywhere: with every console there, Create's a long way down.
  const createNow = useRef(create)
  createNow.current = create
  useEffect(() => {
    if (tab || naming) return
    return hookButtons((button) => {
      if (button !== START) return false
      createNow.current()
      return true
    })
  }, [tab, naming])
  const family = useControllerFamily()

  const remove = (): void => {
    if (!tab) return
    if (!confirming) return setConfirming(true)
    window.steamtv.tabs.deleteCustom(tab.id).then(async () => {
      setTabView(tab.id, null)
      await tabsChanged()
      toast(`Deleted ${tab.name}`)
      onClose(true)
    })
  }

  if (naming)
    return (
      <OnScreenKeyboard
        title={tab ? `Rename ${tab.name}` : 'New tab'}
        prompt={tab ? undefined : 'What should it be called? Next, choose its systems.'}
        initial={draft.name}
        onDone={(text) => {
          const name = text.replace(/\s+/g, ' ').trim().slice(0, TAB_NAME_MAX).trim()
          if (!name && !draft.name) return onClose()
          if (name && name !== draft.name) change({ ...draft, name })
          setNaming(false)
        }}
        onCancel={() => (draft.name ? setNaming(false) : onClose())}
      />
    )

  const chosen = new Set(draft.systems)
  // The ones chosen stay listed, games or not, so they can be taken out.
  const counts = new Map<ConsoleTab, number>(draft.systems.map((system) => [system, 0]))
  for (const { tab: system, games: count } of offered ?? []) counts.set(system, count)
  const groups = SYSTEM_GROUPS.map((group) => ({ ...group, systems: [...counts.keys()].filter((system) => systemGroup(system) === group.id) })).filter((group) => group.systems.length)
  const logos: (ConsoleTab | undefined)[] = [undefined, ...draft.systems]
  const nextLogo = (): void => change({ ...draft, logo: logos[(logos.indexOf(draft.logo) + 1) % logos.length] })
  const total = draft.systems.reduce((sum, system) => sum + (counts.get(system) ?? 0), 0)

  const action = (label: string, detail: string, onClick: () => void, extra = '') => (
    <button className={`setting-row${extra}`} tabIndex={-1} data-focusable="" data-select-sound="move" onFocus={(e) => reveal(e.currentTarget)} onClick={onClick}>
      <span className="setting-name display">{label}</span>
      <span className="setting-detail">{detail}</span>
    </button>
  )

  return (
    <div className="dialog-backdrop">
      <div className="dialog-panel artwork-panel combined-tab-panel" ref={panel} data-focus-trap="">
        <h2 className="section-label display">{draft.name}</h2>
        <p className="settings-help">
          {draft.systems.length ? `${systemNames(draft.systems)}: ${games(total)}.` : 'Choose the systems to gather. Each gets a list of its own on the tab.'}
        </p>
        <div className="artwork-list" ref={list}>
          {action('Name', draft.name, () => setNaming(true))}
          {draft.systems.length > 0 && action('Logo', draft.logo ? `${tabLabel(draft.logo)}’s` : 'Its name', nextLogo)}
          <ToggleRow
            label="Hide their own tabs"
            detail={draft.hideOwn ? 'They’re only here' : 'Each keeps its own tab too'}
            on={!!draft.hideOwn}
            onToggle={() => change({ ...draft, hideOwn: !draft.hideOwn })}
            onFocus={reveal}
          />
          {/* Above the systems: with every console there, below them is a long way down. */}
          {tab && action(confirming ? 'Press A again to delete' : 'Delete tab', 'The games stay, with their favorites and play time', remove, confirming ? ' danger' : '')}
          {groups.map((group) => (
            <Fragment key={group.id}>
              <h3 className="settings-heading display">{group.name}</h3>
              {group.systems.map((system) => (
                <SystemRow
                  key={system}
                  system={system}
                  count={counts.get(system) ?? 0}
                  on={chosen.has(system)}
                  onToggle={() => change({ ...draft, systems: chosen.has(system) ? draft.systems.filter((s) => s !== system) : [...draft.systems, system] })}
                  onFocus={reveal}
                />
              ))}
            </Fragment>
          ))}
          {offered?.length === 0 && <p className="settings-help">No consoles with games yet. Settings → Library shows where pistonTV looks.</p>}
        </div>
        {!tab && (
          <div className="combined-tab-actions">
            <button className="dialog-button display" tabIndex={-1} data-focusable="" onClick={create}>
              Create {draft.name} <ButtonIcon button={START} family={family} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function SystemRow({ system, count, on, onToggle, onFocus }: { system: ConsoleTab; count: number; on: boolean; onToggle: () => void; onFocus?: (el: HTMLElement) => void }) {
  return <ToggleRow label={tabLabel(system)} detail={count ? games(count) : 'No games now'} on={on} onToggle={onToggle} onFocus={onFocus}  data={{ 'data-system': system }} />
}

/** Settings → Tabs, first: the tabs you made, New tab, and Arcade's boards as tabs. `onChanged`: the lists below follow. */
export function CombinedTabsSettings({ onChanged }: { onChanged: () => void }) {
  const [state, setState] = useState<{ custom: CustomTab[]; split: boolean; boards: boolean } | null>(null)
  const [editing, setEditing] = useState<{ tab: CustomTab | null; from: HTMLElement | null } | null>(null)
  const load = useCallback(
    () => window.steamtv.tabs.get().then(({ custom, arcade }) => setState({ custom, split: arcade.split, boards: arcade.boards })),
    []
  )
  useEffect(() => void load(), [load])

  const open = (tab: CustomTab | null): void => setEditing({ tab, from: document.activeElement as HTMLElement | null })
  const close = (): void => {
    const from = editing?.from
    setEditing(null)
    onChanged()
    void load().then(() => {
      const back = from?.isConnected ? from : document.querySelector<HTMLElement>('[data-focus-memory="settings-tabs-yours"] [data-focusable]')
      if (back) focus(back)
    })
  }
  const split = (): void => {
    if (!state) return
    const on = !state.split
    setState({ ...state, split: on })
    void window.steamtv.tabs.splitArcade(on).then(async () => {
      await tabsChanged()
      onChanged()
      toast(on ? 'Arcade’s boards have tabs of their own' : 'Arcade’s boards are back in the Arcade tab')
    })
  }

  if (!state) return null
  return (
    <div className="settings-group">
      <h3 className="settings-heading display">Combined tabs</h3>
      <p className="settings-help">Make a tab of your own that gathers several systems, as Arcade does: all your Sega consoles, say, or the handhelds. Each system keeps a list of its own on it.</p>
      <div className="setting-list" data-focus-memory="settings-tabs-yours">
        {state.custom.map((tab) => (
          <ActionRow key={tab.id} label={tab.name} detail={systemNames(tab.systems)} onSelect={() => open(tab)} />
        ))}
        <ActionRow label="New tab" detail="Name it, then choose its systems" onSelect={() => open(null)} />
        {state.boards && <ToggleRow label="Split Arcade into its boards" detail="A tab for each with games: Model 2, NAOMI, CPS2…" on={state.split} onToggle={split} />}
      </div>
      {editing && (
        <OverStage>
          <CombinedTabDialog tab={editing.tab} onClose={close} />
        </OverStage>
      )}
    </div>
  )
}

/** A combined tab's Customize → Systems: what it gathers, and its window. */
export function CustomTabPage({ id, onEdit }: { id: CustomTabId; onEdit: () => void }) {
  const tab = useTabArrangement().custom.find((t) => t.id === id)
  return (
    <>
      <p className="settings-help">{tab ? tab.systems.map(tabLabel).join(', ') : ''}</p>
      <ActionRow label="Name, logo and systems" detail="Change them, or delete the tab" onSelect={onEdit} />
    </>
  )
}

/** Arcade's Customize → Systems: the tabs it can gather besides its boards. */
export function ArcadeExtrasPage() {
  const [on, setOn] = useState<ArcadeExtra[] | null>(null)
  const [offered, setOffered] = useState<TabSystem[]>([])
  useEffect(() => {
    void Promise.all([window.steamtv.tabs.arcadeExtras.get(), window.steamtv.tabs.systems()]).then(([extras, systems]) => {
      setOffered(systems)
      setOn(extras)
    })
  }, [])
  if (!on) return null
  const shown = ARCADE_EXTRAS.filter((tab) => on.includes(tab) || offered.some((system) => system.tab === tab))
  return (
    <>
      <p className="settings-help">
        {shown.length ? 'Arcade gathers its boards. It can have these as well; each keeps its own tab too.' : 'Arcade gathers its boards. Neo Geo, LaserDisc, Pinball and Type X games can join them, once you have some.'}
      </p>
      {shown.map((tab) => (
        <SystemRow
          key={tab}
          system={tab}
          count={offered.find((system) => system.tab === tab)?.games ?? 0}
          on={on.includes(tab)}
          onToggle={() => {
            const next = on.includes(tab) ? on.filter((t) => t !== tab) : [...on, tab]
            setOn(next)
            void window.steamtv.tabs.arcadeExtras.set(next).then(tabsChanged)
          }}
        />
      ))}
    </>
  )
}
