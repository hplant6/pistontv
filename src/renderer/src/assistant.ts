import { useSyncExternalStore } from 'react'
import type { AssistantKind } from '../../shared/types'

// Which assistant pistonTV's AI features use, Claude, Codex (Henry 2026-12-21) or a model at home, and its name for the screen: the
// Claude app's tile, title and words, voice search's and music's mentions of it. Asked of the main process once, and
// again when it's changed in the assistant's settings.

export interface AssistantInfo {
  assistant: AssistantKind
  name: string
}

/** The program on the box, and whose it is: for "Claude Code isn't installed", "goes to Anthropic". */
export const assistantProgram = (assistant: AssistantKind): string => (assistant === 'local' ? 'A local model' : assistant === 'codex' ? 'Codex' : 'Claude Code')
export const assistantCompany = (assistant: AssistantKind): string => (assistant === 'local' ? 'the computer at home that runs your model' : assistant === 'codex' ? 'OpenAI' : 'Anthropic')

let current: AssistantInfo = { assistant: 'claude', name: 'Claude' }
const listeners = new Set<() => void>()

/** Asks again (after a change in settings), and tells everything showing the name. */
export async function refreshAssistant(): Promise<AssistantInfo> {
  const next = await window.steamtv.claude.assistant().catch(() => current)
  if (next.assistant !== current.assistant || next.name !== current.name) {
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
