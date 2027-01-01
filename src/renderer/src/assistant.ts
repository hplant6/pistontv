import { useSyncExternalStore } from 'react'
import { AI_NAME, type AssistantKind } from '../../shared/types'

// Which assistant pistonTV's AI features use, Claude, Codex (Henry 2026-12-21) or a model at home, for the
// names on screen: Piston AI's own, and what it runs on. Asked of the main process once, and
// again when it's changed in the assistant's settings.

export interface AssistantInfo {
  assistant: AssistantKind
  /** What it's called on screen, whichever it runs on. */
  name: string
  /** What it runs on: "Claude", "Codex", "Local AI". */
  engine: string
  /** Piston AI is switched off (Settings → General): nothing on screen offers it or names it. */
  off: boolean
}

/** The program on the box, and whose it is: for "Claude Code isn't installed", "goes to Anthropic". */
export const assistantProgram = (assistant: AssistantKind): string => (assistant === 'local' ? 'A local model' : assistant === 'codex' ? 'Codex' : 'Claude Code')
export const assistantCompany = (assistant: AssistantKind): string => (assistant === 'local' ? 'the computer at home that runs your model' : assistant === 'codex' ? 'OpenAI' : 'Anthropic')

let current: AssistantInfo = { assistant: 'claude', name: AI_NAME, engine: 'Claude', off: false }
const listeners = new Set<() => void>()

/** Asks again (after a change in settings), and tells everything showing the name. */
export async function refreshAssistant(): Promise<AssistantInfo> {
  const next = { ...(await window.steamtv.claude.assistant().catch(() => current)), name: AI_NAME }
  if (next.assistant !== current.assistant || next.engine !== current.engine || next.off !== current.off) {
    current = next
    for (const listener of listeners) listener()
  }
  return current
}

/** Picks Claude, Codex or a local model for everything, then shows its name everywhere. */
export async function setAssistant(assistant: AssistantKind): Promise<void> {
  await window.steamtv.claude.setAssistant(assistant)
  await refreshAssistant()
}

/** Switches Piston AI off or back on, then hides or shows it everywhere. */
export async function setAssistantOff(off: boolean): Promise<void> {
  await window.steamtv.claude.setOff(off)
  await refreshAssistant()
}

/** The assistant now, for code outside React. */
export const assistantNow = (): AssistantInfo => current

/** The assistant in use and its name; the component shows the new one when it changes. */
export function useAssistant(): AssistantInfo {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current
  )
}

void refreshAssistant()
