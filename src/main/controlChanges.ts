import { ASSIGNABLE_BUTTONS, assignButton, buttonName, comboHolder, CONTROL_ACTIONS, CONTROL_COMBOS, DEFAULT_COMBOS, DEFAULT_CONTROLS, resolveCombos, resolveControls, type Combos, type ControlAction, type ControlCombo, type Controls } from '../shared/controls'
import type { ControllerFamily } from '../shared/controllers'
import { ChangeError, type Proposal } from './appChanges'
import type { Config } from './config'

// Which controller button does what, changed by asking. As Settings → Controller does it: a button that's taken is
// swapped, so nothing is ever left without one. A wrong one could leave them stuck, so it's on trial: put back by
// itself unless it's kept (appChanges.ts).

export interface ControlRequest {
  title?: unknown
  /** Action → button. */
  buttons?: unknown
  /** Two-button press → its two buttons. */
  pairs?: unknown
  /** All back as they came. */
  reset?: unknown
}

const plain = (s: string): string => s.toLowerCase().replace(/button$/, '').replace(/[^\p{L}\p{N}−+-]/gu, '')
/** Other words for them. */
const SPOKEN: Record<string, number> = { lb: 4, rb: 5, lt: 6, rt: 7, lefttrigger: 6, righttrigger: 7, leftbumper: 4, rightbumper: 5, leftshoulder: 4, rightshoulder: 5, view: 8, back: 8, minus: 8, menu: 9, plus: 9, leftstick: 10, rightstick: 11, leftstickclick: 10, rightstickclick: 11 }

/** The button they mean: as their own controller marks it first, then as others do. */
export function buttonFor(asked: unknown, family: ControllerFamily = 'xbox'): number {
  const wanted = plain(String(asked))
  for (const f of [family, 'xbox', 'ps5', 'ps4', 'ps3', 'switch'] as ControllerFamily[]) {
    const at = ASSIGNABLE_BUTTONS.find((b) => plain(buttonName(b, f)) === wanted)
    if (at !== undefined) return at
  }
  if (wanted in SPOKEN) return SPOKEN[wanted]
  throw new ChangeError(`${String(asked)} isn’t a button that can be set. These can: ${ASSIGNABLE_BUTTONS.map((b) => buttonName(b, family)).join(', ')}.`)
}

const entries = (value: unknown): [string, unknown][] => (value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : [])

export function changeControls(config: Config, request: ControlRequest, family?: ControllerFamily): { controls: Controls; combos: Combos } {
  let controls = request.reset === true ? { ...DEFAULT_CONTROLS } : resolveControls(config.controls)
  let combos = request.reset === true ? { ...DEFAULT_COMBOS } : resolveCombos(config.combos)
  for (const [action, button] of entries(request.buttons)) {
    if (!CONTROL_ACTIONS.some((a) => a.id === action)) throw new ChangeError(`There’s no action called ${action}. There are: ${CONTROL_ACTIONS.map((a) => a.id).join(', ')}.`)
    controls = assignButton(controls, action as ControlAction, buttonFor(button, family))
  }
  for (const [combo, asked] of entries(request.pairs)) {
    if (!CONTROL_COMBOS.some((c) => c.id === combo)) throw new ChangeError(`There’s no two-button press called ${combo}. There are: ${CONTROL_COMBOS.map((c) => c.id).join(', ')}.`)
    const pair = (Array.isArray(asked) ? asked : []).map((b) => buttonFor(b, family))
    if (pair.length !== 2 || pair[0] === pair[1]) throw new ChangeError(`${combo} takes two different buttons.`)
    const id = combo as ControlCombo
    const holder = comboHolder(combos, id, pair as [number, number])
    combos = { ...combos, ...(holder && { [holder]: combos[id] }), [id]: pair as [number, number] }
  }
  return { controls, combos }
}

export function proposeControls(config: Config, request: ControlRequest, family?: ControllerFamily): Proposal & { small: true } {
  const was = { controls: resolveControls(config.controls), combos: resolveCombos(config.combos) }
  const next = changeControls(config, request, family)
  const pair = (p: [number, number]): string => p.map((b) => buttonName(b, family)).join(' + ')
  const lines = [
    ...CONTROL_ACTIONS.filter(({ id }) => was.controls[id] !== next.controls[id]).map(({ id, name }) => `${name}: ${buttonName(was.controls[id], family)} → ${buttonName(next.controls[id], family)}`),
    ...CONTROL_COMBOS.filter(({ id }) => pair(was.combos[id]) !== pair(next.combos[id])).map(({ id, name }) => `${name}: ${pair(was.combos[id])} → ${pair(next.combos[id])}`)
  ]
  if (!lines.length) throw new ChangeError('Nothing would change: the buttons are like that already.')
  return {
    card: { title: String(request.title ?? '').replace(/["“”]/g, '').trim().slice(0, 60) || 'Your buttons', lines },
    patch: (at) => changeControls(at, request, family),
    small: true,
    trial: true
  }
}

export function describeControls(config: Config, family?: ControllerFamily): string {
  const controls = resolveControls(config.controls)
  const combos = resolveCombos(config.combos)
  return [
    'action | what it does | button',
    ...CONTROL_ACTIONS.map((a) => [a.id, a.detail ? `${a.name}: ${a.detail}` : a.name, buttonName(controls[a.id], family)].join(' | ')),
    'Two buttons pressed together:',
    ...CONTROL_COMBOS.map((c) => [c.id, `${c.name}: ${c.detail}`, combos[c.id].map((b) => buttonName(b, family)).join(' + ')].join(' | ')),
    'Every button has one action, so giving it another swaps the two. The D-pad and sticks always move. Holding a button, or giving an action that isn’t here, can’t be done.'
  ].join('\n')
}
