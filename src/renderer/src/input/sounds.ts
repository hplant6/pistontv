import barUrl from '../assets/sounds/bar.wav'
import clearedUrl from '../assets/sounds/cleared.wav'
import favoriteUrl from '../assets/sounds/favorite.wav'
import launchUrl from '../assets/sounds/launch.wav'
import moveUrl from '../assets/sounds/move.wav'
import sentUrl from '../assets/sounds/sent.wav'
import tabUrl from '../assets/sounds/tab.wav'
import talkUrl from '../assets/sounds/voice-click.wav'

/** bar: the cursor moving along the top bar. tab: L1/R1 to the previous or next tab. talk: the Claude app's talk button (Henry's voice-click). sent: what you said is on its way. cleared: it's been forgotten. */
export type Sound = 'move' | 'bar' | 'tab' | 'launch' | 'favorite' | 'talk' | 'sent' | 'cleared'

const URLS: Record<Sound, string> = { move: moveUrl, bar: barUrl, tab: tabUrl, launch: launchUrl, favorite: favoriteUrl, talk: talkUrl, sent: sentUrl, cleared: clearedUrl }

// Web Audio rather than <audio>: decoded buffers start without the element's
// latency, which matters for a sound on every focus move.
const context = new AudioContext()
const buffers = new Map<Sound, AudioBuffer>()
const playing = new Map<Sound, AudioBufferSourceNode>()

for (const [name, url] of Object.entries(URLS) as [Sound, string][]) {
  fetch(url)
    .then((response) => response.arrayBuffer())
    .then((data) => context.decodeAudioData(data))
    .then((buffer) => buffers.set(name, buffer))
    .catch((err) => console.error(`steamtv: couldn't load ${name} sound:`, err))
}

export function play(name: Sound): void {
  const buffer = buffers.get(name)
  // The launch and talk sounds in the input log, to tell which one a press made (the cursor's and the tabs' are too frequent to log).
  if (name !== 'move' && name !== 'bar' && name !== 'tab') window.steamtv.logInput(`sound: ${name}${buffer ? '' : ' (not loaded)'}`)
  if (!buffer) return
  // Over Now playing or a film the music or the film is the point: no jingle on liking a song, a film (or saving a
  // playlist) breaking into it (Henry 2026-12-19). The heart and the message still say it happened.
  if (name === 'favorite' && document.querySelector('.media-player')) return
  if (context.state === 'suspended') context.resume()
  // Restart rather than layer, so holding a direction doesn't pile sounds up.
  playing.get(name)?.stop()
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  source.onended = () => {
    if (playing.get(name) === source) playing.delete(name)
  }
  source.start()
  playing.set(name, source)
}
