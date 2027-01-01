import QRCode from 'qrcode'
import { tabLabel } from '../../../shared/tabs'
import { playQueue } from '../music/player'
import { reloadPlaylists } from '../music/playlists'
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { AppChange, AssistantKind, ClaudeEvent, ClaudeLoginState, ClaudePick, ClaudeStatus, RecentItem, VisualizerPower, VoiceState } from '../../../shared/types'
import { refreshAssistant, setAssistant, useAssistant } from '../assistant'
import { DEFAULT_CONTROLS, type Controls } from '../../../shared/controls'
import { CLAUDE_QUIET_EVENT, CLAUDE_TALK_EVENT, type Direction, focus, focusDefault, OWN_DIRECTION_EVENT, useTrapCloseSlot } from '../input/focus'
import { keepAwake } from '../input/idle'
import { play } from '../input/sounds'
import { claudeLook, type ClaudeLook, type OwnVoice } from '../../../shared/claudeVoices'
import { ButtonIcon, useControllerFamily } from './ButtonIcon'
import { ClaudePicks } from './ClaudePicks'
import { here } from '../here'
import { SETTINGS_CHANGED_EVENT, showsBehind } from '../settingsChanged'
import { ChangeCard } from './ChangeCard'
import { DraftCard, DraftReview, nextInReview, type DraftState, type SaveHow } from './ClaudeDraft'
import { setBackground } from '../music/background'
import { toast } from './Toast'
import { ClaudeSettings, nextSetting } from './ClaudeSettings'
import { errorText } from './GooglePhotos'
import { OnScreenKeyboard } from './Keyboard'
import { PistonLoader } from './PistonLoader'
import { openMedia } from './MediaPoster'
import { startLaunch } from '../launch'
import { useSoundHold } from '../soundHold'
import { useGpuGeneration } from '../background/gpuRecovery'
import { startVoiceStage, type VoiceStage } from '../voice/stage'
import type { HeadMood } from '../voice/head'

// The Claude app (its tile is in Apps): a spoken conversation with Claude Code. It listens,
// Claude answers aloud and in large type, then it listens again, until nothing is said. A
// on the big button (or R3, or a remote's Menu) talks, or talks over a reply; B closes.
// The conversation is kept while pistonTV runs; New chat starts another. While Claude works
// (reading files, running commands) the spinner and a line say what it's doing; anything that
// changes or runs something waits for Allow or Deny here (B denies).
// Down the left is the stage (voice/stage.ts, after Beacon, the phone app): a ring round the talk button that follows your
// voice, and a talking head (or another visualizer: the gear) that comes up in its place while Claude works and speaks. The
// conversation's on the right, or the settings (ClaudeSettings.tsx).

/** AppTile fires this for the Claude tile (detail: the tile, to come back to). */
export const CLAUDE_EVENT = 'steamtv:claude'

/** Fired to open it with something asked already (detail: what, and where the cursor goes back to). */
const CLAUDE_ASK_EVENT = 'steamtv:claude-ask'

/** Opens Claude with this already asked: what was said to voice search was a question. `from`: where the cursor goes back to. */
export function askClaudeApp(text: string, from: HTMLElement | null): void {
  window.dispatchEvent(new CustomEvent(CLAUDE_ASK_EVENT, { detail: { text, from: from?.isConnected ? from : document.body } }))
}

/** Up and down scroll the conversation by this much. */
const SCROLL_PX = 240

interface Message {
  role: 'user' | 'claude'
  text: string
  error?: boolean
  /** Suggestions that came with the reply. */
  picks?: ClaudePick[]
  /** A draft playlist that came with it (its id in `drafts`). */
  draft?: string
  /** Changes to pistonTV offered or made with it. */
  changes?: AppChange[]
}

/** What the conversation is doing: the button and the line under it follow this. */
type Phase = 'checking' | 'setup' | 'idle' | 'listening' | 'hearing' | 'thinking' | 'speaking' | 'approving'

/** A request to approve: what it would do, in words, and the command or file underneath. */
interface Request {
  id: string
  description: string
  detail: string
  /** It's the question about looking through the library. */
  library: boolean
}

/** Questions to start with, on an empty conversation; the last when there's something to watch. */
const STARTERS = ['What should I play?', 'I’ve got half an hour. What’s good?', 'Surprise me with something I’ve never played']
const WATCH_STARTER = 'What should we watch tonight?'

/** Kept while the screen is closed, as the conversation is. */
let saved: Message[] = []

/** How the head holds itself in each phase. */
/** How long a change just made is shown, the conversation out of the way. */
const PEEK_MS = 4500
/** How long after Allow/Deny the talk button ignores presses. */
const ANSWER_GRACE_MS = 1000
/** While Claude's working, a second press within this long stops it. */
const STOP_CONFIRM_MS = 3000
const MOODS: Record<Phase, HeadMood> = { checking: 'resting', setup: 'resting', idle: 'resting', listening: 'listening', hearing: 'listening', thinking: 'working', speaking: 'speaking', approving: 'asking' }
/** The ring's hum while it isn't following a voice. */
const HUM: Partial<Record<Phase, number>> = { hearing: 0.22, thinking: 0.2, approving: 0.1 }
const QUIET = 0.05
/** How long the button keeps its tick after sending, even if Claude's already thinking. */
const SENT_MS = 1100
const CLEARED_MS = 1600

/** Nothing more of it below. */
const atEnd = (log: HTMLElement): boolean => log.scrollHeight - log.clientHeight - log.scrollTop < 8

/** The suggestion or question up or down from the cursor, if it's in sight or nearly; else the conversation scrolls towards it. */
function nextInLog(log: HTMLElement, from: HTMLElement, direction: 'up' | 'down'): HTMLElement | null {
  const all = [...log.querySelectorAll<HTMLElement>('.claude-pick, .claude-starter, .claude-draft-main')]
  // A draft card's buttons are one stop, up and down.
  const at = all.indexOf(from.closest('.claude-draft')?.querySelector<HTMLElement>('.claude-draft-main') ?? from)
  // From the buttons, which are below it all: up only.
  if (at < 0 && direction === 'down') return null
  const next = at < 0 ? all[all.length - 1] : all[at + (direction === 'up' ? -1 : 1)]
  if (!next) return null
  return near(log, next) ? next : null
}

/** In sight, or nearly. */
function near(log: HTMLElement, el: HTMLElement): boolean {
  const box = log.getBoundingClientRect()
  const spot = el.getBoundingClientRect()
  const reach = box.height / 3
  return spot.bottom > box.top - reach && spot.top < box.bottom + reach
}

/** The first of the newest suggestions (or of the questions to start with), if they're in sight. */
function firstInLog(log: HTMLElement): HTMLElement | null {
  const first = [...log.querySelectorAll<HTMLElement>('.claude-picks, .claude-starters, .claude-draft')].pop()?.querySelector<HTMLElement>('[data-focusable]:not(:disabled)')
  return first && near(log, first) ? first : null
}

const SOFT_MISSES = /didn['’]t hear anything|didn['’]t catch that/i

export function ClaudeApp() {
  const { off } = useAssistant()
  const [from, setFrom] = useState<HTMLElement | null>(null)
  const [question, setQuestion] = useState<string | null>(null)
  useEffect(() => {
    // Switched off: nothing opens it (a keyboard's F6 among them).
    if (off) return
    const onOpen = (event: Event): void => {
      setQuestion(null)
      setFrom((event as CustomEvent<HTMLElement>).detail)
    }
    const onAsk = (event: Event): void => {
      const { text, from } = (event as CustomEvent<{ text: string; from: HTMLElement }>).detail
      setQuestion(text)
      setFrom(from)
    }
    window.addEventListener(CLAUDE_EVENT, onOpen)
    window.addEventListener(CLAUDE_ASK_EVENT, onAsk)
    return () => {
      window.removeEventListener(CLAUDE_EVENT, onOpen)
      window.removeEventListener(CLAUDE_ASK_EVENT, onAsk)
    }
  }, [off])
  const close = useCallback(() => {
    setFrom((tile) => {
      // (Gone with its tab, hidden meanwhile: the screen's own place for it.)
      if (tile) requestAnimationFrame(() => (tile.isConnected && tile !== document.body ? focus(tile) : focusDefault()))
      return null
    })
  }, [])
  return from ? <Conversation onClose={close} question={question} /> : null
}

const OTHER_NAMES: Record<AssistantKind, string> = { claude: 'Claude', codex: 'Codex', local: 'Local AI' }

/** Not installed: what to say, for Claude Code or Codex. */
function notInstalled(status: Pick<ClaudeStatus, 'assistant'>): string {
  if (status.assistant === 'local') return 'Local AI is a model running on this box. There’s no account, and nothing you say leaves your home. Choose a model and pistonTV installs it.'
  return status.assistant === 'codex'
    ? 'Codex isn’t installed on this box. Install it from Desktop Mode or over SSH (curl -fsSL https://chatgpt.com/codex/install.sh | sh), sign in once, then open this again.'
    : 'Claude Code isn’t installed on this box. Install it from Desktop Mode or over SSH, sign in once, then open this again.'
}

function Conversation({ onClose, question }: { onClose: () => void; question: string | null }) {
  /** Out of the way, showing a change just made to the screen behind. */
  const [peeking, setPeeking] = useState(false)
  const peekTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(peekTimer.current), [])
  /** Claude or Codex (Henry 2026-12-21): its name in what's shown. */
  const { assistant, name, engine } = useAssistant()
  const [available, setAvailable] = useState<Record<AssistantKind, boolean>>({ claude: true, codex: false, local: false })
  /** The model at home that's been chosen, and typing its computer's address. */
  const [localModel, setLocalModel] = useState<ClaudeStatus['local']>(null)
  const [address, setAddress] = useState<{ done: (typed: string | null) => void } | null>(null)
  const needsModel = useRef(false)
  needsModel.current = assistant === 'local' && !localModel
  const others = (Object.keys(OTHER_NAMES) as AssistantKind[]).filter((kind) => kind !== assistant && available[kind])
  /** What to ask as it opens, from voice search; null once it's asked. */
  const toAsk = useRef(question)
  const takeQuestion = (): string | null => {
    const asked = toAsk.current
    toAsk.current = null
    return asked
  }
  // Music well down, a film paused, while it's open.
  useSoundHold()
  const root = useRef<HTMLDivElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const talkButton = useRef<HTMLButtonElement>(null)
  const [messages, setMessagesState] = useState<Message[]>(saved)
  const [phase, setPhaseState] = useState<Phase>('checking')
  const [note, setNote] = useState<string | null>(null)
  const [setupText, setSetupText] = useState('')
  /** Signing in from a phone: where it's at, and the QR code for its page. */
  const [login, setLogin] = useState<ClaudeLoginState | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [controls, setControls] = useState<Controls>(DEFAULT_CONTROLS)
  // Its hints follow buttons it's just changed.
  useEffect(() => {
    const load = (): void => void window.steamtv.getSettings().then((s) => setControls(s.controls))
    window.addEventListener(SETTINGS_CHANGED_EVENT, load)
    return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, load)
  }, [])
  /** What Claude is doing between words (a tool in use), and a request waiting for Allow or Deny. */
  const [working, setWorking] = useState<string | null>(null)
  /** Whether it's speaking now (the stop button's for that). */
  const [isSpeaking, setIsSpeaking] = useState(false)
  /** Speak replies (the speaker button), as saved; off, they're only written. */
  const [speakOn, setSpeakOn] = useState(true)
  /** The microphone's actually recording (it takes a moment to start): talk now. */
  const [micReady, setMicReadyState] = useState(false)
  const micReadyRef = useRef(false)
  const setMicReady = (ready: boolean): void => {
    micReadyRef.current = ready
    setMicReadyState(ready)
  }
  /** It's recording and has heard speech: the button sends. Before that, a press just keeps it listening. */
  const [heardSpeech, setHeardSpeechState] = useState(false)
  const heardSpeechRef = useRef(false)
  const setHeardSpeech = (heard: boolean): void => {
    if (heardSpeechRef.current === heard) return
    heardSpeechRef.current = heard
    setHeardSpeechState(heard)
  }
  const [request, setRequestState] = useState<Request | null>(null)
  const requestRef = useRef<Request | null>(null)
  const allowButton = useRef<HTMLButtonElement>(null)
  const family = useControllerFamily()
  // The stage: the ring and the head. `stageOn` is null until Settings says how well this box draws.
  const stageHost = useRef<HTMLDivElement>(null)
  const stage = useRef<VoiceStage | null>(null)
  const [stageOn, setStageOn] = useState<VisualizerPower | null>(null)
  /** What shows Claude has loaded: the head, or its stand-in. */
  const [faceReady, setFaceReady] = useState(false)
  /** This build has the robot head (known once it's loaded, or hasn't). */
  const [hasHead, setHasHead] = useState(true)
  const [look, setLook] = useState<ClaudeLook>(() => claudeLook({}))
  const [ownVoices, setOwnVoices] = useState<OwnVoice[]>([])
  const [lookKnown, setLookKnown] = useState(false)
  const [library, setLibrary] = useState(false)
  const [canWatch, setCanWatch] = useState(false)
  useEffect(() => {
    Promise.all([window.steamtv.media.accounts(), window.steamtv.media.localFolders()]).then(([accounts, folders]) => setCanWatch(accounts.length + folders.length > 0), () => {})
  }, [])
  const [settingsOpen, setSettingsOpenState] = useState(false)
  const settingsRef = useRef(false)
  /** What was said was just cleared: said for a moment under the button. */
  const [cleared, setCleared] = useState(0)
  useEffect(() => {
    if (!cleared) return
    const timer = setTimeout(() => setCleared(0), CLEARED_MS)
    return () => clearTimeout(timer)
  }, [cleared])
  const gpu = useGpuGeneration()
  // Read by the IPC listeners, which are set up once.
  const phaseRef = useRef<Phase>('checking')
  /** Draft playlists in this conversation, by id; the one being reviewed; the one a swap's running for. */
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({})
  const draftsRef = useRef(drafts)
  draftsRef.current = drafts
  const [reviewing, setReviewing] = useState<string | null>(null)
  const reviewingRef = useRef<string | null>(null)
  reviewingRef.current = reviewing
  const swappingRef = useRef<string | null>(null)
  /** When Allow or Deny was pressed: a second press of the same button (a remote that sends twice) mustn't land on the talk button. */
  const answeredAt = useRef(0)
  /** While Claude works, one press only asks; a second within STOP_CONFIRM_MS stops it (Henry 2026-12-19: one stray press lost a reply). */
  const stopAskedAt = useRef(0)
  /** The talk button's press flash, so every press shows, even one that only carries on listening. */
  const [pressed, setPressed] = useState(0)
  const replyDone = useRef(true)
  const speaking = useRef(false)

  const setPhase = (next: Phase): void => {
    phaseRef.current = next
    setPhaseState(next)
  }
  const setRequest = (next: Request | null): void => {
    requestRef.current = next
    setRequestState(next)
  }
  const setMessages = (update: (m: Message[]) => Message[]): void =>
    setMessagesState((m) => {
      saved = update(m)
      return saved
    })

  /** No microphone (most TVs have none): you type to Claude, and it doesn't listen after a reply. */
  const [noMic, setNoMicState] = useState(false)
  const noMicRef = useRef(false)
  const setNoMic = (none: boolean): void => {
    noMicRef.current = none
    setNoMicState(none)
  }
  /** Sent just now: counts up (a new one restarts the burst), and back to 0 when the tick's had its time. */
  const [sent, setSent] = useState(0)
  useEffect(() => {
    if (!sent) return
    const timer = setTimeout(() => setSent(0), SENT_MS)
    return () => clearTimeout(timer)
  }, [sent])
  /** What you said or typed is on its way: a chime, a burst from the button and a pulse of the ring. */
  const showSent = useCallback((): void => {
    play('sent')
    stage.current?.flare()
    setSent((n) => n + 1)
  }, [])
  /** The mic's stopped with something said (your press, or its ten minutes are up): sent, as far as you're concerned. Once. */
  const takeIn = useCallback((): void => {
    if (phaseRef.current === 'hearing') return
    showSent()
    setPhase('hearing')
  }, [showSent])

  /** The last thing sent was typed: after the reply it waits for you, rather than listening. */
  const typedLast = useRef(false)
  /** pistonTV's keyboard is up, to type to Claude. */
  const [typing, setTyping] = useState(false)

  const listen = useCallback((): void => {
    // Not while the settings are up: it listens when they close.
    if (noMicRef.current || settingsRef.current) {
      setPhase('idle')
      return
    }
    setNote(null)
    setMicReady(false)
    setHeardSpeech(false)
    talkButton.current?.style.setProperty('--level', '0')
    setPhase('listening')
    window.steamtv.startVoice('conversation')
  }, [])

  /** A reply ends once it's all written and all said: then it's the user's turn again. */
  const afterReply = useCallback((): void => {
    if (!replyDone.current || speaking.current) return
    if (phaseRef.current !== 'thinking' && phaseRef.current !== 'speaking') return
    if (typedLast.current) setPhase('idle')
    else listen()
  }, [listen])

  /** Sends what was typed, as what was heard is sent. */
  const sendTyped = useCallback((text: string, listenAfter = false): void => {
    if (!text.trim()) return
    typedLast.current = !listenAfter
    setNote(null)
    replyDone.current = false
    setMessages((m) => [...m, { role: 'user', text: text.trim() }, { role: 'claude', text: '' }])
    setPhase('thinking')
    showSent()
    window.steamtv.claude.send(text.trim(), here()).catch((err: unknown) => {
      replyDone.current = true
      setMessages((m) => [...m.slice(0, -1), { role: 'claude', text: errorText(err), error: true }])
      setPhase('idle')
    })
  }, [showSent])

  /** A question picked rather than said: sent as it is, and it listens after the reply as it does for one spoken. */
  const ask = (text: string): void => {
    if (phaseRef.current !== 'idle' && phaseRef.current !== 'listening') return
    window.steamtv.stopVoice()
    setMicReady(false)
    setHeardSpeech(false)
    sendTyped(text, true)
    if (talkButton.current) focus(talkButton.current)
  }

  /** One of Claude's suggestions, or what it was asked to start: the conversation closes and it opens. */
  const open = useCallback((item: RecentItem): void => {
    onClose()
    // Once the screen's gone and the cursor's back, so the player has it from there.
    const media = item.media
    if (media) setTimeout(() => openMedia(media), 50)
    else startLaunch('recent', item.id, item.title, `Can't launch ${item.title}`)
  }, [onClose])

  /** Type instead of talking: listening stops while the keyboard's up. */
  const openKeyboard = useCallback((): void => {
    const now = phaseRef.current
    if (now === 'checking' || now === 'setup' || now === 'approving' || now === 'thinking' || now === 'speaking' || now === 'hearing') return
    window.steamtv.stopVoice()
    setMicReady(false)
    setPhase('idle')
    setTyping(true)
  }, [])

  /** Forget what's been said so far, and listen on. */
  const clear = useCallback((): void => {
    if (phaseRef.current !== 'listening' || !heardSpeechRef.current) return
    window.steamtv.clearVoice()
    play('cleared')
    setHeardSpeech(false)
    talkButton.current?.style.setProperty('--level', '0')
    stage.current?.ring(QUIET)
    setCleared((n) => n + 1)
  }, [])

  /** The stop button and X: while you're talking, clear what you've said; else no more speaking for this reply. It's still written out, and when it's done it listens as usual. */
  const quiet = useCallback((): void => {
    if (phaseRef.current === 'listening') return clear()
    if (!speaking.current) return
    window.steamtv.claude.quiet()
    if (phaseRef.current === 'speaking') setPhase('thinking')
  }, [clear])

  /** The gear: the settings in the conversation's place. A reply carries on; listening waits until they close. */
  const openSettings = (): void => {
    if (phaseRef.current === 'listening') {
      window.steamtv.stopVoice()
      setPhase('idle')
    }
    // From “choose a model”: nothing's being set up any more.
    if (phaseRef.current === 'setup') setPhase('idle')
    settingsRef.current = true
    setSettingsOpenState(true)
  }
  const closeSettings = useCallback((): void => {
    settingsRef.current = false
    setSettingsOpenState(false)
    // Local AI, and still no model chosen: it can't talk yet.
    if (needsModel.current) {
      setSetupText(notInstalled({ assistant: 'local' }))
      return setPhase('setup')
    }
    // Whatever a new voice was saying.
    if (phaseRef.current === 'idle') {
      window.steamtv.claude.quiet()
      if (!typedLast.current) listen()
    }
    requestAnimationFrame(() => talkButton.current && focus(talkButton.current))
  }, [listen])
  const changeLook = (changes: Partial<ClaudeLook>): void => {
    setLook((l) => ({ ...l, ...changes }))
    void window.steamtv.claude.setLook(changes)
  }
  /** Claude or Codex for everything: a new conversation with the one picked, signing in first if it needs to. */
  const changeAssistant = (next: AssistantKind): void => {
    if (next === assistant) return
    play('move')
    void setAssistant(next).then(async () => {
      newChat()
      const status = await window.steamtv.claude.status()
      setAvailable(status.available)
      setLocalModel(status.local)
      // A model at home is chosen right there, in the settings.
      if (next === 'local' && settingsRef.current) return
      if (!status.installed) {
        settingsRef.current = false
        setSettingsOpenState(false)
        setSetupText(notInstalled(status))
        return setPhase('setup')
      }
      setSetupText('')
      if (!status.signedIn) {
        settingsRef.current = false
        setSettingsOpenState(false)
        signIn()
      }
    })
  }
  const pickLocal = (url: string, model: string): void => {
    play('move')
    setLocalModel({ url, model })
    setAvailable((a) => ({ ...a, local: true }))
    setSetupText('')
    void window.steamtv.claude.localPick(url, model)
  }
  const typeAddress = (): Promise<string | null> =>
    new Promise((resolve) => {
      const from = document.activeElement as HTMLElement
      setAddress({
        done: (typed) => {
          setAddress(null)
          resolve(typed)
          requestAnimationFrame(() => focus(from))
        }
      })
    })
  const changeLibrary = (on: boolean): void => {
    play('move')
    setLibrary(on)
    void window.steamtv.claude.setLibrary(on)
  }
  useEffect(() => {
    if (!settingsOpen) return
    const first = root.current?.querySelector<HTMLElement>('.claude-settings [data-focusable]')
    if (first) focus(first)
  }, [settingsOpen])

  /** Speak replies on or off; off also stops what's being said now. */
  const toggleSpeak = (): void => {
    const on = !speakOn
    setSpeakOn(on)
    void window.steamtv.claude.setSpeak(on)
  }

  /** The big button, R3 and a remote's Menu: talk, send what's been said, or talk over the reply. */
  const talk = useCallback((): void => {
    const now = phaseRef.current
    if (now === 'checking' || now === 'setup' || now === 'hearing' || now === 'approving' || settingsRef.current) return
    // The press that answered Allow/Deny, or its echo: not a press of this button.
    if (Date.now() - answeredAt.current < ANSWER_GRACE_MS) return
    setPressed((n) => n + 1)
    // Working on it: the first press only asks, so a stray one doesn't throw the reply away.
    if (now === 'thinking' && Date.now() - stopAskedAt.current > STOP_CONFIRM_MS) {
      stopAskedAt.current = Date.now()
      play('move')
      setNote('Still working on it · press again to stop')
      return
    }
    // No microphone: the big button types.
    if (noMicRef.current && (now === 'idle' || now === 'listening')) return openKeyboard()
    // A press that sends has the sent chime instead.
    if (now !== 'listening' || !micReadyRef.current || !heardSpeechRef.current) play('talk')
    if (now === 'listening') {
      // Pressed to talk while it's already listening (it listens by itself after a reply, and the
      // mic takes a moment to start): it carries on listening, rather than stopping or sending nothing.
      if (!micReadyRef.current) return
      // Send: no waiting for the pause that ends it. (Before any speech, the voice side waits on.)
      window.steamtv.finishVoice()
      if (heardSpeechRef.current) takeIn()
      return
    }
    if (now === 'thinking' || now === 'speaking') {
      // Stopped before a word of the reply: say so, rather than leave the question unanswered.
      if (now === 'thinking') setNote('Stopped · ask again whenever you like')
      stopAskedAt.current = 0
      window.steamtv.claude.interrupt()
      setWorking(null)
      replyDone.current = true
      speaking.current = false
      setMessages((m) => (m.length && m[m.length - 1].role === 'claude' && !m[m.length - 1].text && !m[m.length - 1].picks && !m[m.length - 1].changes ? m.slice(0, -1) : m))
    }
    if (noMicRef.current) return setPhase('idle')
    typedLast.current = false
    listen()
  }, [listen, openKeyboard, takeIn])

  /** Not signed in: show the QR code to sign in from a phone. */
  const signIn = useCallback((): void => {
    window.steamtv.stopVoice()
    setSetupText('')
    setPhase('setup')
    setLogin(null)
    setQr(null)
    window.steamtv.claude.signIn()
  }, [])

  /** Allow or Deny: Claude carries on (or hears no), and the cursor goes back to the talk button. */
  const answer = useCallback((allow: boolean): void => {
    const asked = requestRef.current
    if (!asked) return
    play('move')
    window.steamtv.claude.answer(asked.id, allow)
    answeredAt.current = Date.now()
    if (allow && asked.library) setLibrary(true)
    setRequest(null)
    setWorking(allow ? asked.description : null)
    setPhase('thinking')
    requestAnimationFrame(() => talkButton.current && focus(talkButton.current))
  }, [])

  /** The places kept, in order. */
  const keptOf = (d: DraftState): number[] => d.keep.map((k, i) => (k ? i : -1)).filter((i) => i >= 0)

  /** Play (or Shuffle) a music draft, saved or not; Start a game or film draft's first. */
  const playDraft = (id: string, shuffle: boolean): void => {
    const d = draftsRef.current[id]
    if (!d) return
    const kept = keptOf(d)
    if (d.draft.kind === 'music') {
      const songs = kept.map((i) => d.draft.songs![i])
      playQueue(shuffle ? [...songs].sort(() => Math.random() - 0.5) : songs, 0)
      toast(`Playing ${d.saved ?? d.draft.name}`)
    } else if (kept.length) open(d.draft.items![kept[0]])
  }

  const openReview = (id: string): void => {
    // The mic stops while reviewing (a preview mustn't be heard as you talking); the talk button starts it again.
    window.steamtv.stopVoice()
    if (phaseRef.current === 'listening') setPhase('idle')
    setReviewing(id)
    requestAnimationFrame(() => {
      const first = root.current?.querySelector<HTMLElement>('.claude-review [data-focusable]')
      if (first) focus(first)
    })
  }

  const closeReview = (): void => {
    const id = reviewingRef.current
    setReviewing(null)
    requestAnimationFrame(() => {
      const card = [...(root.current?.querySelectorAll<HTMLElement>('.claude-draft') ?? [])].pop()
      const to = card?.querySelector<HTMLElement>('[data-focusable]:not(:disabled)') ?? talkButton.current
      if (to) focus(to)
    })
    return void id
  }

  const saveDraft = async (id: string, how: SaveHow): Promise<void> => {
    const d = draftsRef.current[id]
    if (!d || d.saved) return
    try {
      const { name, kind, playlist } = await window.steamtv.claude.saveDraft(id, keptOf(d), how.places)
      const where = kind === 'music' ? 'on the Music tab' : how.places?.length && how.places[0] !== 'home' ? `on the ${tabLabel(how.places[0])} tab` : 'to Home'
      setDrafts((all) => ({ ...all, [id]: { ...all[id], saved: name, where } }))
      if (reviewingRef.current === id) closeReview()
      // Background music: it plays behind pistonTV from now on (setBackground says so, with its own sound).
      if (how.background) await setBackground(`playlist:${playlist}`, name)
      else {
        play('favorite')
        toast(`Saved ${name} ${where}`)
      }
      if (how.play) playDraft(id, false)
    } catch (err) {
      toast(err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : 'Couldn’t save it')
    }
  }

  const discardDraft = (id: string): void => {
    void window.steamtv.claude.discardDraft(id)
    closeReview()
    setDrafts((all) => {
      const rest = { ...all }
      delete rest[id]
      return rest
    })
    setMessages((m) => m.map((msg) => (msg.draft === id ? { ...msg, draft: undefined } : msg)).filter((msg) => msg.role === 'user' || msg.text || msg.picks || msg.draft || msg.changes))
    toast('Draft discarded')
  }

  const toggleInDraft = (id: string, i: number): void =>
    setDrafts((all) => (all[id] ? { ...all, [id]: { ...all[id], keep: all[id].keep.map((k, j) => (j === i ? !k : k)) } } : all))

  const swapInDraft = (id: string, i: number): void => {
    if (swappingRef.current) return toast('Still finding another for the last one')
    swappingRef.current = id
    setDrafts((all) => (all[id] ? { ...all, [id]: { ...all[id], swapping: i } } : all))
    window.steamtv.claude.swapInDraft(id, i).then((ok) => {
      if (ok) return
      swappingRef.current = null
      setDrafts((all) => (all[id] ? { ...all, [id]: { ...all[id], swapping: null } } : all))
      toast(`${name}’s still answering · try again in a moment`)
    })
  }

  const newChat = (): void => {
    setDrafts({})
    setReviewing(null)
    swappingRef.current = null
    window.steamtv.stopVoice()
    window.steamtv.claude.reset()
    setWorking(null)
    setRequest(null)
    replyDone.current = true
    speaking.current = false
    setMessages(() => [])
    setNote(null)
    setPhase('idle')
    if (talkButton.current) focus(talkButton.current)
  }

  // Open: speak replies, hold the screensaver (the music goes well down: useSoundHold), then start listening.
  useEffect(() => {
    window.steamtv.claude.setOpen(true)
    let gone = false
    const holder = {}
    keepAwake(holder, true)
    window.steamtv.getSettings().then((s) => {
      setControls(s.controls)
      setStageOn(s.musicVisualizerPower ?? 'fast')
    })
    void refreshAssistant()
    window.steamtv.claude.status().then((status) => {
      if (gone) return
      setSpeakOn(status.speak)
      setLook(status.look)
      setLibrary(status.library === true)
      setOwnVoices(status.ownVoices)
      setLookKnown(true)
      setNoMic(!status.mic)
      setAvailable(status.available)
      setLocalModel(status.local)
      if (!status.installed) {
        setSetupText(notInstalled(status))
        return setPhase('setup')
      }
      if (!status.signedIn) return signIn()
      if (!status.speech) setNote('Speech isn’t in this build: replies are shown, not spoken.')
      const asked = takeQuestion()
      if (asked) {
        // Over whatever it was still answering.
        if (status.busy) window.steamtv.claude.interrupt()
        return sendTyped(asked, true)
      }
      replyDone.current = !status.busy
      if (status.busy) setPhase('thinking')
      else listen()
    })
    return () => {
      window.steamtv.stopVoice()
      window.steamtv.claude.cancelSignIn()
      window.steamtv.claude.setOpen(false)
      gone = true
      keepAwake(holder, false)
    }
  }, [listen, signIn, sendTyped])

  useEffect(() => {
    if (talkButton.current) focus(talkButton.current)
  }, [])

  // The stage, at the visualizer's setting (Settings → Performance; None: just the button), and not while signing in.
  const staged = phase !== 'setup'
  useEffect(() => {
    if (!staged || !lookKnown || !stageOn || stageOn === 'off' || !stageHost.current) return
    let made: ReturnType<typeof startVoiceStage>
    try {
      made = startVoiceStage(stageHost.current, {
        slow: stageOn === 'slow',
        calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
        head: look.head ? look.robot : null,
        visual: look.visual,
        onFace: (head) => {
          setFaceReady(true)
          if (look.head) setHasHead(head)
        }
      })
    } catch (err) {
      // No WebGL (the graphics driver's gone): just the button.
      console.error('steamtv: claude stage:', err)
      return
    }
    stage.current = made
    return () => {
      stage.current = null
      setFaceReady(false)
      made.dispose()
    }
  }, [staged, stageOn, gpu, lookKnown, look.head, look.robot, look.visual])
  // With the settings up it shows too, live, to see what's being chosen.
  const headUp = faceReady && (settingsOpen || phase === 'thinking' || phase === 'speaking' || phase === 'approving')
  useEffect(() => {
    stage.current?.mood(isSpeaking ? 'speaking' : MOODS[phase], headUp)
    stage.current?.ring(HUM[phase] ?? QUIET)
  }, [phase, headUp, isSpeaking, staged, stageOn, gpu])

  useEffect(() => {
    const offVoice = window.steamtv.onVoice((state: VoiceState, purpose) => {
      if (purpose !== 'conversation') return
      if (state.phase === 'preparing') setNote('Getting speech recognition ready (first time only)…')
      else if (state.phase === 'listening') setMicReady(true)
      else if (state.phase === 'thinking') takeIn()
      else if (state.phase === 'heard') {
        typedLast.current = false
        setNote(null)
        replyDone.current = false
        setMessages((m) => [...m, { role: 'user', text: state.text }, { role: 'claude', text: '' }])
        setPhase('thinking')
        window.steamtv.claude.send(state.text, here()).catch((err: unknown) => {
          replyDone.current = true
          setMessages((m) => [...m.slice(0, -1), { role: 'claude', text: errorText(err), error: true }])
          setPhase('idle')
        })
      } else if (state.phase === 'error') {
        // A picked question stopped the mic and is being answered: nothing to say about that.
        if (phaseRef.current !== 'listening' && phaseRef.current !== 'hearing' && phaseRef.current !== 'idle') return
        setPhase('idle')
        // Unplugged since it opened: type from here on.
        if (/no microphone/i.test(state.message)) {
          setNoMic(true)
          setNote('No microphone: press the button to type instead.')
        } else if (!SOFT_MISSES.test(state.message)) setNote(state.message)
      }
    })
    // The button's ring follows the mic's level: plainly recording, and hearing you.
    const offLevel = window.steamtv.onVoiceLevel((level, speech) => {
      if (phaseRef.current !== 'listening') return
      talkButton.current?.style.setProperty('--level', level.toFixed(3))
      stage.current?.ring(Math.max(QUIET, level * 0.8))
      setHeardSpeech(speech)
    })
    const offEvent = window.steamtv.claude.onEvent((event: ClaudeEvent) => {
      // A swap asked for from Review runs unseen: its words and workings stay out of the conversation.
      if (swappingRef.current && (event.type === 'delta' || event.type === 'tool' || event.type === 'done' || event.type === 'error')) {
        if (event.type === 'done' || event.type === 'error') {
          const id = swappingRef.current
          swappingRef.current = null
          setDrafts((all) => {
            const d = all[id]
            if (!d || d.swapping === null) return all
            // Finished without swapping: say so, and the place is as it was.
            toast('Couldn’t find another for that one')
            return { ...all, [id]: { ...d, swapping: null } }
          })
        }
        return
      }
      if (event.type === 'delta') {
        setNote(null)
        setWorking(null)
        setMessages((m) => {
          const last = m[m.length - 1]
          return last?.role === 'claude' ? [...m.slice(0, -1), { ...last, text: last.text + event.text }] : [...m, { role: 'claude', text: event.text }]
        })
      } else if (event.type === 'picks') {
        setWorking(null)
        setMessages((m) => {
          const last = m[m.length - 1]
          return last?.role === 'claude' ? [...m.slice(0, -1), { ...last, picks: event.picks }] : [...m, { role: 'claude', text: '', picks: event.picks }]
        })
      } else if (event.type === 'start') {
        open(event.item)
      } else if (event.type === 'playMusic') {
        // Songs Claude was asked to play: the music player takes them (shuffled, if asked).
        const songs = event.shuffle ? [...event.songs].sort(() => Math.random() - 0.5) : event.songs
        playQueue(songs, 0)
      } else if (event.type === 'musicPlaylists') {
        void reloadPlaylists()
      } else if (event.type === 'change') {
        const { change } = event
        // It shows at once, and the conversation steps aside a moment to let it be seen.
        if (change.state !== 'offered' && showsBehind(change)) {
          setPeeking(true)
          clearTimeout(peekTimer.current)
          peekTimer.current = setTimeout(() => setPeeking(false), PEEK_MS)
        }
        setMessages((m) => {
          if (m.some((msg) => msg.changes?.some((c) => c.id === change.id)))
            return m.map((msg) => (msg.changes ? { ...msg, changes: msg.changes.map((c) => (c.id === change.id ? change : c)) } : msg))
          // Undone, from before this conversation: it has no card here.
          if (change.state === 'undone') return m
          const last = m[m.length - 1]
          return last?.role === 'claude' ? [...m.slice(0, -1), { ...last, changes: [...(last.changes ?? []), change] }] : [...m, { role: 'claude', text: '', changes: [change] }]
        })
      } else if (event.type === 'draft') {
        const d = event.draft
        setDrafts((all) => ({ ...all, [d.id]: { draft: d, keep: Array(d.kind === 'music' ? (d.songs?.length ?? 0) : (d.items?.length ?? 0)).fill(true), swapping: null } }))
        setMessages((m) => {
          const last = m[m.length - 1]
          return last?.role === 'claude' && !last.draft ? [...m.slice(0, -1), { ...last, draft: d.id }] : [...m, { role: 'claude', text: '', draft: d.id }]
        })
      } else if (event.type === 'draftSlot') {
        setDrafts((all) => {
          const d = all[event.id]
          if (!d) return all
          const draft = { ...d.draft }
          if (event.song && draft.songs) draft.songs = draft.songs.map((s, i) => (i === event.index ? event.song! : s))
          if (event.item && draft.items) draft.items = draft.items.map((s, i) => (i === event.index ? event.item! : s))
          return { ...all, [event.id]: { ...d, draft, swapping: null, keep: d.keep.map((k, i) => (i === event.index ? true : k)) } }
        })
        play('move')
      } else if (event.type === 'tool') {
        setWorking((now) => event.detail ?? now ?? 'Working')
      } else if (event.type === 'permission') {
        // Nothing changes until it's answered: stop listening, put the cursor on Allow (out of the settings).
        settingsRef.current = false
        setSettingsOpenState(false)
        window.steamtv.stopVoice()
        setWorking(null)
        setRequest({ id: event.id, description: event.description, detail: event.detail, library: event.tool === 'library' })
        setPhase('approving')
      } else if (event.type === 'permissionDone') {
        if (requestRef.current?.id === event.id) {
          setRequest(null)
          if (phaseRef.current === 'approving') setPhase('thinking')
        }
      } else if (event.type === 'done') {
        setNote(null)
        setWorking(null)
        replyDone.current = true
        afterReply()
      } else if (event.type === 'error') {
        replyDone.current = true
        setNote(null)
        setWorking(null)
        setRequest(null)
        setMessages((m) => {
          const last = m[m.length - 1]
          const rest = last?.role === 'claude' && !last.text && !last.picks ? m.slice(0, -1) : m
          return event.signIn ? rest : [...rest, { role: 'claude', text: event.message, error: true }]
        })
        if (event.signIn) signIn()
        else setPhase('idle')
      } else if (event.type === 'speechError') {
        setNote(event.message)
      }
    })
    const offSpeaking = window.steamtv.claude.onSpeaking((on) => {
      speaking.current = on
      setIsSpeaking(on)
      if (!on) stage.current?.say(null)
      if (on && phaseRef.current === 'thinking' && !requestRef.current) setPhase('speaking')
      if (!on) afterReply()
    })
    const offSaying = window.steamtv.claude.onSaying((line) => stage.current?.say(line))
    const offLogin = window.steamtv.claude.onLogin((state) => {
      setLogin(state)
      if (state.phase === 'waiting')
        QRCode.toDataURL(state.url, { margin: 1, width: 360, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
          .then(setQr)
          .catch(() => setQr(null))
      if (state.phase === 'done') {
        setLogin(null)
        setQr(null)
        setNote('Signed in.')
        const asked = takeQuestion()
        if (asked) sendTyped(asked, true)
        else listen()
      }
    })
    const offTalk = window.steamtv.claude.onTalk(talk)
    window.addEventListener(CLAUDE_TALK_EVENT, talk)
    window.addEventListener(CLAUDE_QUIET_EVENT, quiet)
    return () => {
      window.removeEventListener(CLAUDE_QUIET_EVENT, quiet)
      offVoice()
      offLevel()
      offEvent()
      offSpeaking()
      offSaying()
      offTalk()
      offLogin()
      window.removeEventListener(CLAUDE_TALK_EVENT, talk)
    }
  }, [afterReply, talk, quiet, signIn, listen, takeIn, open, sendTyped])

  // B closes; up and down scroll the conversation, left and right move between the buttons.
  const closeSlot = useTrapCloseSlot()
  useEffect(() => {
    const onBack = (): void => (requestRef.current ? answer(false) : reviewingRef.current ? closeReview() : settingsRef.current ? closeSettings() : onClose())
    const onDirection = (event: Event): void => {
      const direction = (event as CustomEvent<Direction>).detail
      const review = root.current?.querySelector<HTMLElement>('.claude-review')
      if (review) {
        const next = nextInReview(review, document.activeElement as HTMLElement, direction)
        if (next) {
          play('move')
          focus(next)
          next.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        }
        return
      }
      const panel = root.current?.querySelector<HTMLElement>('.claude-settings')
      if (panel) {
        const next = nextSetting(panel, document.activeElement as HTMLElement, direction)
        if (next) {
          play('move')
          focus(next)
        }
        return
      }
      const from = document.activeElement as HTMLElement
      const go = (to: HTMLElement | null | undefined): boolean => {
        if (!to) return false
        play('move')
        focus(to)
        to.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        return true
      }
      // Along a draft card's buttons; left off the first, back to the talk button.
      const draftCard = from.closest<HTMLElement>('.claude-draft')
      if (draftCard && (direction === 'left' || direction === 'right')) {
        const buttons = [...draftCard.querySelectorAll<HTMLElement>('[data-focusable]')].filter((b) => !(b as HTMLButtonElement).disabled)
        const next = buttons[buttons.indexOf(from) + (direction === 'right' ? 1 : -1)]
        if (next) return void go(next)
        if (direction === 'left') return void go(talkButton.current)
        return
      }
      const inLog = !!from.closest('.claude-pick, .claude-starter, .claude-draft')
      const onTalk = from === talkButton.current
      if (log.current && !requestRef.current) {
        // The suggestions are beside the talk button: anything but left goes to the first of them.
        if (onTalk && direction !== 'left' && go(firstInLog(log.current))) return
        if (inLog && direction === 'left') return void go(talkButton.current)
        if (inLog && direction === 'right') return
        if ((direction === 'up' || direction === 'down') && !onTalk) {
          if (go(nextInLog(log.current, from, direction))) return
          // Down from the last, with nothing more to read: the buttons under it.
          if (inLog && direction === 'down' && atEnd(log.current)) return void go(root.current?.querySelector<HTMLElement>('.claude-options [data-focusable]') ?? talkButton.current)
        }
      }
      if (direction === 'up' || direction === 'down') {
        log.current?.scrollBy({ top: direction === 'up' ? -SCROLL_PX : SCROLL_PX, behavior: 'smooth' })
        return
      }
      const buttons = [...(root.current?.querySelectorAll<HTMLElement>('.claude-controls [data-focusable], .claude-approve [data-focusable]') ?? [])]
      const at = buttons.indexOf(document.activeElement as HTMLElement)
      const next = buttons[at + (direction === 'right' ? 1 : -1)]
      if (next) {
        play('move')
        focus(next)
      }
    }
    closeSlot.current = onBack
    window.addEventListener(OWN_DIRECTION_EVENT, onDirection)
    return () => {
      closeSlot.current = null
      window.removeEventListener(OWN_DIRECTION_EVENT, onDirection)
    }
  }, [onClose, answer, closeSettings])

  // A question: the cursor on Allow, once it's there.
  useEffect(() => {
    if (request && allowButton.current) focus(allowButton.current)
  }, [request])

  // A failed sign-in: the cursor on Try again.
  useEffect(() => {
    const retry = login?.phase === 'failed' && root.current?.querySelector<HTMLElement>('.claude-new')
    if (retry) focus(retry)
  }, [login])

  // The newest words stay in view as they arrive.
  useLayoutEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages, working, request, phase === 'hearing'])

  /** Something's been said that isn't sent yet. */
  const clearable = phase === 'listening' && heardSpeech
  /** The button's tick: from sending until it's had its time. */
  const ticked = phase === 'hearing' || (sent > 0 && phase === 'thinking')
  const status: Record<Phase, string> = {
    checking: 'Starting…',
    setup: 'Not set up',
    idle: 'Press to talk',
    listening: 'Listening · talk now',
    hearing: 'Sent',
    thinking: 'Thinking…',
    speaking: 'Speaking · press to talk over it',
    approving: 'Needs your OK'
  }

  return (
    <div className={`claude-app${staged ? ' staged' : ' signing-in'}${headUp ? ' head-up' : ''}${settingsOpen ? ' settings-open' : ''}${reviewing ? ' reviewing' : ''}${peeking && !request ? ' peeking' : ''}`} ref={root} data-focus-trap="" data-own-directions="">
      <div className="settings-scrim" aria-hidden="true" />
      {staged && <div className="claude-stage" ref={stageHost} aria-hidden="true" />}
      <h2 className="claude-title display">{name}</h2>
      <p className="claude-engine">{assistant !== 'local' ? `Using ${engine}` : localModel ? `${engine} · ${localModel.model}` : engine}</p>

      {reviewing && drafts[reviewing] && (
        <DraftReview
          state={drafts[reviewing]}
          busy={phase === 'thinking' || phase === 'speaking'}
          onToggle={(i) => toggleInDraft(reviewing, i)}
          onSwap={(i) => swapInDraft(reviewing, i)}
          onSave={(how) => void saveDraft(reviewing, how)}
          onDiscard={() => discardDraft(reviewing)}
        />
      )}
      {settingsOpen && (
        <ClaudeSettings
          look={look}
          ownVoices={ownVoices}
          hasHead={hasHead}
          onChange={changeLook}
          library={library}
          onLibrary={changeLibrary}
          assistant={assistant}
          name={name}
          available={available}
          onAssistant={changeAssistant}
          local={localModel}
          onLocal={pickLocal}
          onTypeAddress={typeAddress}
        />
      )}
      <div className="claude-log" ref={log} hidden={settingsOpen}>
        {phase === 'setup' && setupText ? (
          <p className="claude-empty">{setupText}</p>
        ) : phase === 'setup' ? (
          <div className="claude-signin">
            <div className="claude-qr">{qr && login?.phase !== 'failed' ? <img src={qr} alt="" /> : <span className="claude-dots" />}</div>
            <div className="claude-signin-text">
              <h3 className="display">Sign in to {engine}</h3>
              {login?.phase === 'failed' ? (
                <p>{login.message}</p>
              ) : login?.phase === 'checking' ? (
                <p>Checking the code…</p>
              ) : (
                <>
                  {login?.phase === 'waiting' && login.message && <p className="claude-signin-warn">{login.message}</p>}
                  <SignInSteps assistant={assistant} login={login} />
                </>
              )}
            </div>
          </div>
        ) : messages.length === 0 && phase !== 'hearing' ? (
          <div className="claude-starters">
            <p className="claude-empty">{noMic ? `Type a question with the button below${speakOn ? ': answers are short and spoken aloud.' : '.'}` : speakOn ? 'Ask anything. Answers are short and spoken aloud.' : 'Ask anything. Answers are short and only written; the speaker button turns speaking back on.'}</p>
            {[...STARTERS, ...(canWatch ? [WATCH_STARTER] : [])].map((question) => (
              <button key={question} className="claude-starter" tabIndex={-1} data-focusable="" data-select-sound="none" onClick={() => ask(question)}>
                {question}
              </button>
            ))}
          </div>
        ) : (
          messages.map((m, i) =>
            m.role === 'user' ? (
              <p key={i} className="claude-user">
                {m.text}
              </p>
            ) : (
              <Fragment key={i}>
                {(m.text || (!working && !request && !m.picks && !m.draft && !m.changes)) && (
                  <p className={`claude-reply${m.error ? ' error' : ''}`}>{m.text || <span className="claude-dots" aria-label="Thinking" />}</p>
                )}
                {m.picks && <ClaudePicks picks={m.picks} onPick={open} />}
                {m.changes?.map((c) => <ChangeCard key={c.id} change={c} />)}
                {m.draft && drafts[m.draft] && (
                  <DraftCard state={drafts[m.draft]} onPlay={(shuffle) => playDraft(m.draft!, shuffle)} onReview={() => openReview(m.draft!)} onSave={() => void saveDraft(m.draft!, {})} />
                )}
              </Fragment>
            )
          )
        )}
        {phase === 'hearing' && (
          // Your message, there at once; its words come when they've been worked out.
          <p className="claude-user claude-user-coming">
            <span className="claude-dots" aria-label="Working out what you said" />
          </p>
        )}
        {working && !request && phase !== 'setup' && (
          <div className="claude-working" aria-live="polite">
            <span className="claude-working-spin" aria-hidden="true">
              <PistonLoader height={84} />
            </span>
            <span className="claude-working-text">{working}…</span>
          </div>
        )}
        {request && (
          <div className="claude-approve">
            <p className="claude-approve-label">{name} wants to</p>
            <p className="claude-approve-what display">{request.description}</p>
            {request.detail && <p className={`claude-approve-detail${request.library ? ' words' : ''}`}>{request.detail}</p>}
            <div className="claude-approve-buttons">
              <button ref={allowButton} className="claude-approve-btn allow display" tabIndex={-1} data-focusable="" onClick={() => answer(true)}>
                Allow
              </button>
              <button className="claude-approve-btn display" tabIndex={-1} data-focusable="" onClick={() => answer(false)}>
                Deny
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="claude-controls">
        <button
          ref={talkButton}
          className={`claude-talk phase-${phase}${phase === 'listening' && !micReady ? ' mic-starting' : ''}${phase === 'listening' && heardSpeech ? ' heard-speech' : ''}${ticked ? ' just-sent' : ''}${pressed % 2 ? ' pressed-a' : pressed ? ' pressed-b' : ''}`}
          tabIndex={-1}
          data-focusable={request ? undefined : ''}
          // talk() plays Henry's voice-click itself, for R3 and a remote's Menu too.
          data-select-sound="none"
          aria-label={status[phase]}
          onClick={talk}
        >
          {sent > 0 && <span key={sent} className="claude-burst" aria-hidden="true" />}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {ticked ? (
              <path d="M5 12.5 10 17.5 19.5 7" />
            ) : phase === 'listening' && heardSpeech ? (
              // Send: an arrow up.
              <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
            ) : noMic && phase === 'idle' ? (
              // No microphone: a keyboard.
              <path d="M3 7h18v10H3zM6.5 10h1M10 10h1M13.5 10h1M17 10h.5M6.5 13.5h1M9 13.5h6M17 13.5h.5" />
            ) : (
              <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
            )}
          </svg>
        </button>
        <p className="claude-status display" aria-live="polite">
          {noMic && phase === 'idle' ? 'Press to type' : phase === 'setup' && !setupText ? 'Waiting for your phone' : phase === 'listening' && !micReady ? 'Starting the mic… wait a moment' : phase === 'listening' && heardSpeech ? 'Hearing you · press to send' : cleared && phase === 'listening' && micReady ? 'Cleared · start again' : ticked ? 'Sent' : settingsOpen ? 'Settings' : status[phase]}
        </p>
        {note && <p className="claude-note">{note}</p>}
        {phase !== 'setup' && !request && !settingsOpen && (
          <div className="claude-options">
            {/* Speak replies, on or off (kept): a speaker, struck through when off. */}
            <button
              className={`claude-stop claude-speak${speakOn ? '' : ' off'}`}
              tabIndex={-1}
              role="switch"
              aria-checked={speakOn}
              data-focusable=""
              data-select-sound="move"
              aria-label={speakOn ? 'Speak replies: on' : 'Speak replies: off'}
              title={speakOn ? 'Speak replies: on' : 'Speak replies: off'}
              onClick={toggleSpeak}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path className="claude-speak-body" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
                {speakOn ? (
                  <path className="claude-speak-waves" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
                ) : (
                  <path className="claude-speak-waves" d="M16 9.5l5 5M21 9.5l-5 5" />
                )}
              </svg>
            </button>
            {/* X: while you're talking, clear what you've said (a cross); else stop speaking (a square), dimmed while nothing's being said. */}
            <button
              className={`claude-stop${isSpeaking || clearable ? '' : ' idle'}${clearable ? ' claude-clear' : ''}`}
              tabIndex={-1}
              data-focusable=""
              data-select-sound={clearable ? 'none' : 'move'}
              aria-label={clearable ? 'Clear what you said' : 'Stop speaking'}
              title={clearable ? 'Clear what you said' : 'Stop speaking'}
              onClick={quiet}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {clearable ? <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /> : <rect x="6" y="6" width="12" height="12" rx="1.5" />}
              </svg>
            </button>
            {/* The voice, and what shows Claude. */}
            <button className="claude-stop claude-gear" tabIndex={-1} data-focusable="" data-select-sound="move" aria-label={`${name} settings`} title="Settings" onClick={openSettings}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
                <circle cx="16" cy="7" r="2.6" />
                <circle cx="8" cy="17" r="2.6" />
              </svg>
            </button>
          </div>
        )}
        <div className="claude-side">
          {phase === 'setup' ? (
            <>
              {login?.phase === 'failed' && (
                <button className="claude-new display" tabIndex={-1} data-focusable="" onClick={signIn}>
                  Try again
                </button>
              )}
              {/* Not signing in to this one after all (no account for it): the other, if it's installed. */}
              {assistant === 'local' && (
                <button className="claude-new display" tabIndex={-1} data-focusable="" onClick={openSettings}>
                  Choose a model
                </button>
              )}
              {others.map((other) => (
                <button key={other} className="claude-new display" tabIndex={-1} data-focusable="" onClick={() => changeAssistant(other)}>
                  Use {OTHER_NAMES[other]} instead
                </button>
              ))}
            </>
          ) : (
            !settingsOpen &&
            !request && (
              <>
                {/* Type instead (the big button types already when there's no microphone). */}
                {!noMic && (
                  <button className="claude-new display" tabIndex={-1} data-focusable="" onClick={openKeyboard}>
                    Type
                  </button>
                )}
                <button className="claude-new display" tabIndex={-1} data-focusable="" onClick={newChat}>
                  New chat
                </button>
              </>
            )
          )}
        </div>
      </div>
      {address && (
        <OnScreenKeyboard
          title="Computer’s address"
          prompt="Its name or number on your network, such as 192.168.1.20. Add :1234 for LM Studio"
          initial={localModel?.url.replace(/^http:\/\//, '') ?? ''}
          onDone={(text) => address.done(text)}
          onCancel={() => address.done(null)}
        />
      )}
      {typing && (
        <OnScreenKeyboard
          title={name}
          prompt={`Ask ${name} anything`}
          onDone={(text) => {
            setTyping(false)
            sendTyped(text)
            requestAnimationFrame(() => talkButton.current && focus(talkButton.current))
          }}
          onCancel={() => {
            setTyping(false)
            requestAnimationFrame(() => talkButton.current && focus(talkButton.current))
          }}
        />
      )}

      <div className="claude-hints">
        {phase !== 'setup' && (
          <span className="files-hint">
            <ButtonIcon button={controls.select} family={family} /> {request || settingsOpen ? 'Choose' : phase === 'listening' && heardSpeech ? 'Send' : phase === 'listening' ? 'Listening' : noMic ? 'Type' : 'Talk'}
          </span>
        )}
        {clearable && (
          <span className="files-hint">
            <ButtonIcon button={controls.playlist} family={family} /> Clear
          </span>
        )}
        {isSpeaking && (
          <span className="files-hint">
            <ButtonIcon button={controls.playlist} family={family} /> Stop speaking
          </span>
        )}
        <span className="files-hint">
          <ButtonIcon button={controls.back} family={family} /> {request ? 'Deny' : settingsOpen ? 'Done' : 'Close'}
        </span>
      </div>
    </div>
  )
}

/**
 * How to sign in from a phone. Claude: pistonTV's page (the QR code), Claude's sign-in, and its code pasted back on
 * the phone. Codex (Henry 2026-12-21): OpenAI's page (the QR code) and the code shown here typed in there.
 */
export function SignInSteps({ assistant, login }: { assistant: AssistantKind; login: ClaudeLoginState | null }) {
  const waiting = login?.phase === 'waiting' ? login : null
  if (assistant === 'codex')
    return (
      <>
        <ol>
          <li>Scan the code with your phone.</li>
          <li>Sign in with your ChatGPT account.</li>
          <li>Type in this code when it asks:</li>
        </ol>
        {waiting?.code && <p className="claude-signin-code">{waiting.code}</p>}
        {waiting && <p className="claude-signin-url">{waiting.url}</p>}
      </>
    )
  return (
    <>
      <ol>
        <li>Scan the code with your phone (on the same Wi-Fi as this TV).</li>
        <li>Sign in with your Claude account and copy the code it shows.</li>
        <li>Paste it on your phone and tap Finish.</li>
      </ol>
      {waiting && <p className="claude-signin-url">{waiting.url}</p>}
    </>
  )
}
