import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MusicTags } from '../../../shared/types'

// The one music player, against a stand-in audio element and window: background music at the
// start, what you play taking over, background music carrying on where it was afterwards,
// Stop, holds and the volume.

class FakeAudio extends EventTarget {
  paused = true
  currentTime = 0
  duration = 200
  volume = 1
  crossOrigin = ''
  preload = ''
  readyState = 4
  networkState = 1
  error = null
  private attrs = new Map<string, string>()
  get src(): string {
    return this.attrs.get('src') ?? ''
  }
  set src(url: string) {
    this.attrs.set('src', url)
    this.currentTime = 0
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null
  }
  removeAttribute(name: string): void {
    this.attrs.delete(name)
  }
  load(): void {}
  play(): Promise<void> {
    this.paused = false
    this.dispatchEvent(new Event('playing'))
    return Promise.resolve()
  }
  pause(): void {
    if (this.paused) return
    this.paused = true
    this.dispatchEvent(new Event('pause'))
  }
  end(): void {
    this.paused = true
    this.dispatchEvent(new Event('ended'))
  }
}

let element: FakeAudio
let front = true
const frontListeners = new Set<(f: boolean) => void>()
let resolveIntro: () => void = () => {}

vi.mock('../components/Intro', () => ({ introDone: new Promise<void>((r) => (resolveIntro = r)) }))
vi.mock('../front', () => ({
  isFront: () => front,
  onFrontChange: (l: (f: boolean) => void) => (frontListeners.add(l), () => frontListeners.delete(l))
}))
vi.mock('../diagnostics', () => ({ registerDiagnostics: () => () => {} }))
vi.mock('../trail', () => ({ trail: () => {} }))
vi.mock('../soundHold', () => ({ heldFactor: () => 1, SOUND_HOLD_EVENT: 'steamtv:sound-hold' }))
vi.mock('./soundOff', () => ({ isSoundOff: () => false, SOUND_TOGGLED_EVENT: 'steamtv:sound-toggled' }))

const song = (name: string): MusicTags => ({ path: `/music/${name}.flac`, title: name, url: `file:///${name}`, loudness: -16 })
const BACKGROUND = ['bg1', 'bg2', 'bg3']

async function settle(ms = 2000): Promise<void> {
  for (let i = 0; i < 20; i++) await Promise.resolve()
  await vi.advanceTimersByTimeAsync(ms)
}

async function freshPlayer() {
  vi.resetModules()
  const win = new EventTarget() as EventTarget & { steamtv: unknown }
  win.steamtv = {
    getSettings: () => Promise.resolve({ musicLevel: 50 }),
    getMusic: () => Promise.resolve({ music: { files: BACKGROUND.map((n) => `/music/${n}.flac`), shuffle: false } }),
    music: {
      songs: (paths: string[]) => Promise.resolve(paths.map((p) => song(p.replace('/music/', '').replace('.flac', '')))),
      loudness: () => Promise.resolve(null)
    },
    setMusicLevel: vi.fn(() => Promise.resolve()),
    openFile: (p: string) => Promise.resolve(`file://${p}`),
    onResume: () => () => {}
  }
  vi.stubGlobal('window', win)
  vi.stubGlobal(
    'Audio',
    class {
      constructor() {
        element = new FakeAudio()
        return element
      }
    }
  )
  const player = await import('./player')
  player.startMusic()
  await settle()
  resolveIntro()
  await settle()
  return { player, win }
}

beforeEach(() => {
  vi.useFakeTimers()
  front = true
  frontListeners.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the one music player', () => {
  it('plays background music from the start, at the level', async () => {
    const { player } = await freshPlayer()
    const s = player.playerState()
    expect(s.background).toBe(true)
    expect(player.current()?.title).toBe('bg1')
    expect(element.paused).toBe(false)
    expect(s.level).toBe(50)
    // Level 50 (gain 0.5) × an evened-out song (1) × faded in (1).
    expect(element.volume).toBeCloseTo(0.5, 2)
  })

  it('what you play takes over, and background music carries on where it was after it ends', async () => {
    const { player } = await freshPlayer()
    element.currentTime = 42
    player.playQueue([song('a1'), song('a2')])
    await settle()
    expect(player.playerState().background).toBe(false)
    expect(player.current()?.title).toBe('a1')
    expect(element.paused).toBe(false)
    expect(element.volume).toBeCloseTo(0.5, 2)

    element.end()
    await settle()
    expect(player.current()?.title).toBe('a2')
    element.end()
    await settle()
    const s = player.playerState()
    expect(s.background).toBe(true)
    expect(player.current()?.title).toBe('bg1')
    expect(element.currentTime).toBe(42)
    expect(element.paused).toBe(false)
  })

  it('what you play is what shows at once, while background music is still fading out', async () => {
    const { player } = await freshPlayer()
    const shown: (string | undefined)[] = []
    player.subscribe(() => shown.push(player.current()?.title))
    player.playQueue([song('a1'), song('a2')], 1)
    expect(player.current()?.title).toBe('a2')
    expect(player.playerState().background).toBe(false)
    await settle()
    expect(new Set(shown)).toEqual(new Set(['a2']))
    expect(element.src).toBe('file:///a2')
    expect(element.paused).toBe(false)
  })

  it('held while the song before is fading out, what you picked still plays once let go', async () => {
    const { player, win } = await freshPlayer()
    player.playQueue([song('a1')])
    win.dispatchEvent(new CustomEvent('steamtv:music-hold', { detail: true }))
    await settle()
    expect(element.paused).toBe(true)
    win.dispatchEvent(new CustomEvent('steamtv:music-hold', { detail: false }))
    await settle()
    expect(player.current()?.title).toBe('a1')
    expect(element.src).toBe('file:///a1')
    expect(element.paused).toBe(false)
  })

  it('Stop over what you play goes back to background music; over background music it pauses until played', async () => {
    const { player } = await freshPlayer()
    player.playQueue([song('a1')])
    await settle()
    player.stopMusic()
    await settle()
    expect(player.playerState().background).toBe(true)
    expect(element.paused).toBe(false)

    player.stopMusic()
    await settle(5000)
    expect(element.paused).toBe(true)
    // The watch doesn't start it again.
    await settle(10_000)
    expect(element.paused).toBe(true)
    player.toggle()
    await settle()
    expect(element.paused).toBe(false)
  })

  it('fades out behind a game and back in on return', async () => {
    const { player } = await freshPlayer()
    front = false
    for (const l of frontListeners) l(false)
    await settle()
    expect(element.paused).toBe(true)
    front = true
    for (const l of frontListeners) l(true)
    await settle()
    expect(element.paused).toBe(false)
    expect(player.playerState().playing).toBe(true)
  })

  it('a hold pauses whatever plays until let go; its own hold on the ambience does not', async () => {
    const { player, win } = await freshPlayer()
    player.playQueue([song('a1')])
    await settle()
    // Playing a queue held the ambience, and the player itself carries on.
    expect(element.paused).toBe(false)
    win.dispatchEvent(new CustomEvent('steamtv:music-hold', { detail: true }))
    await settle()
    expect(element.paused).toBe(true)
    win.dispatchEvent(new CustomEvent('steamtv:music-hold', { detail: false }))
    await settle()
    expect(element.paused).toBe(false)
  })

  it('background music goes round; Next at the end of what you play does not leave it', async () => {
    const { player } = await freshPlayer()
    await player.next()
    await settle()
    await player.next()
    await settle()
    expect(player.current()?.title).toBe('bg3')
    await player.next()
    await settle()
    expect(player.current()?.title).toBe('bg1')
  })

  it('a manual Next names the new song at once', async () => {
    const { player } = await freshPlayer()
    void player.next()
    expect(player.current()?.title).toBe('bg2')
  })

  describe('Play next', () => {
    const upNext = (player: Awaited<ReturnType<typeof freshPlayer>>['player']): string[] => {
      const s = player.playerState()
      return s.order.slice(s.at + 1).map((i) => s.queue[i].title)
    }

    it('lines songs up after the one playing, in the order they were picked, before the rest', async () => {
      const { player } = await freshPlayer()
      player.playQueue([song('a1'), song('a2'), song('a3')])
      await settle()
      expect(player.playNext([song('x')])).toBe(1)
      player.playNext([song('y'), song('z')])
      expect(player.current()?.title).toBe('a1')
      expect(upNext(player)).toEqual(['x', 'y', 'z', 'a2', 'a3'])
      element.end()
      await settle()
      expect(player.current()?.title).toBe('x')
      // Lined up while x plays: after y and z, which are still to come.
      player.playNext([song('w')])
      expect(upNext(player)).toEqual(['y', 'z', 'w', 'a2', 'a3'])
    })

    it('moves a song already coming up rather than adding it twice, and leaves the one playing alone', async () => {
      const { player } = await freshPlayer()
      player.playQueue([song('a1'), song('a2'), song('a3')])
      await settle()
      expect(player.playNext([song('a1')])).toBe(0)
      player.playNext([song('a3')])
      expect(upNext(player)).toEqual(['a3', 'a2'])
      expect(player.playerState().queue).toHaveLength(3)
    })

    it('over background music: the song on carries on, these follow, then background music goes on', async () => {
      const { player } = await freshPlayer()
      element.currentTime = 30
      player.playNext([song('x')])
      await settle()
      expect(player.playerState().background).toBe(false)
      expect(player.current()?.title).toBe('bg1')
      // Not started again.
      expect(element.currentTime).toBe(30)
      expect(upNext(player)).toEqual(['x'])
      element.end()
      await settle()
      expect(player.current()?.title).toBe('x')
      element.end()
      await settle()
      expect(player.playerState().background).toBe(true)
      expect(player.current()?.title).toBe('bg2')
      expect(element.currentTime).toBe(0)
    })

    const album = (name: string, count: number): MusicTags[] => Array.from({ length: count }, (_, i) => ({ ...song(`${name}${i + 1}`), album: name }))

    it('an album waits for the one that’s on to finish, and albums play in the order they were picked', async () => {
      const { player } = await freshPlayer()
      player.playQueue(album('a', 3))
      await settle()
      expect(player.playNext(album('x', 2), true)).toBe(2)
      player.playNext(album('y', 2), true)
      expect(upNext(player)).toEqual(['a2', 'a3', 'x1', 'x2', 'y1', 'y2'])
      const heard: string[] = []
      for (let i = 0; i < 6; i++) {
        element.end()
        await settle()
        heard.push(player.current()!.title)
      }
      expect(heard).toEqual(['a2', 'a3', 'x1', 'x2', 'y1', 'y2'])
    })

    it('a song still goes straight after the one playing, and the album it’s in stays one album', async () => {
      const { player } = await freshPlayer()
      player.playQueue(album('a', 3))
      await settle()
      player.playNext(album('x', 3), true)
      player.playNext([song('s')])
      expect(upNext(player)).toEqual(['s', 'a2', 'a3', 'x1', 'x2', 'x3'])
      // In the middle of x: a song cuts in, and y still waits for all of x.
      player.playAt(4)
      await settle()
      expect(player.current()?.title).toBe('x1')
      player.playNext([song('t')])
      player.next()
      await settle()
      expect(player.current()?.title).toBe('t')
      player.playNext(album('y', 1), true)
      expect(upNext(player)).toEqual(['x2', 'x3', 'y1'])
    })

    it('an album goes straight after the song on in a mixed list', async () => {
      const { player } = await freshPlayer()
      player.playQueue([{ ...song('p1'), album: 'one' }, { ...song('p2'), album: 'two' }, song('p3')])
      await settle()
      player.playNext(album('x', 2), true)
      expect(upNext(player)).toEqual(['x1', 'x2', 'p2', 'p3'])
    })

    it('leaves the album that’s on alone', async () => {
      const { player } = await freshPlayer()
      player.playQueue(album('a', 3), 1)
      await settle()
      expect(player.playNext(album('a', 3), true)).toBe(0)
      expect(upNext(player)).toEqual(['a3'])
      player.playNext(album('x', 2), true)
      player.playAt(3)
      await settle()
      expect(player.current()?.title).toBe('x1')
      expect(player.playNext(album('x', 2), true)).toBe(0)
      expect(upNext(player)).toEqual(['x2'])
    })

    it('plays over one song on repeat', async () => {
      const { player } = await freshPlayer()
      player.playQueue(album('a', 1))
      await settle()
      player.cycleRepeat()
      player.cycleRepeat()
      expect(player.playerState().repeat).toBe('one')
      player.playNext(album('x', 1), true)
      element.end()
      await settle()
      expect(player.current()?.title).toBe('x1')
    })

    it('an album over background music follows the song on, then background music goes on', async () => {
      const { player } = await freshPlayer()
      player.playNext(album('x', 2), true)
      expect(upNext(player)).toEqual(['x1', 'x2'])
      for (let i = 0; i < 3; i++) {
        element.end()
        await settle()
      }
      expect(player.playerState().background).toBe(true)
      expect(player.current()?.title).toBe('bg2')
    })

    it('says what’s lined up, until it plays or is taken out', async () => {
      const { player } = await freshPlayer()
      player.playQueue(album('a', 2))
      await settle()
      player.playNext(album('x', 2), true)
      player.playNext([song('s')])
      expect([...player.linedUp().songs]).toEqual(['/music/s.flac'])
      expect([...player.linedUp().all]).toEqual(['/music/s.flac', '/music/x1.flac', '/music/x2.flac'])
      player.dropSong('/music/s.flac')
      expect(player.linedUp().songs.size).toBe(0)
      player.playAt(2)
      await settle()
      expect(player.current()?.title).toBe('x1')
      expect(player.linedUp().all.size).toBe(0)
    })

    it('shuffle finishes the album that’s on before the ones lined up', async () => {
      const { player } = await freshPlayer()
      player.playQueue(album('a', 4))
      await settle()
      player.playNext(album('x', 2), true)
      player.toggleShuffle()
      expect(upNext(player).slice(0, 3).sort()).toEqual(['a2', 'a3', 'a4'])
      expect(upNext(player).slice(3)).toEqual(['x1', 'x2'])
      player.toggleShuffle()
      expect(upNext(player)).toEqual(['a2', 'a3', 'a4', 'x1', 'x2'])
    })

    it('keeps lined-up songs next when shuffle is turned on or off', async () => {
      const { player } = await freshPlayer()
      player.playQueue([song('a1'), song('a2'), song('a3'), song('a4')])
      await settle()
      player.playNext([song('x'), song('y')])
      player.toggleShuffle()
      expect(player.current()?.title).toBe('a1')
      expect(upNext(player).slice(0, 2)).toEqual(['x', 'y'])
      player.toggleShuffle()
      expect(upNext(player)).toEqual(['x', 'y', 'a2', 'a3', 'a4'])
    })

    it('a song taken out before the lined-up ones keeps the next pick after them', async () => {
      const { player } = await freshPlayer()
      player.playQueue([song('a1'), song('a2')])
      await settle()
      player.playNext([song('x'), song('y')])
      player.dropSong('/music/x.flac')
      player.playNext([song('z')])
      expect(upNext(player)).toEqual(['y', 'z', 'a2'])
    })
  })

  it('the volume is heard at once and saved when it settles', async () => {
    const { player, win } = await freshPlayer()
    player.setMusicLevel(100)
    expect(element.volume).toBe(1)
    player.setMusicLevel(30)
    expect(element.volume).toBeCloseTo(0.18, 2)
    await settle(1000)
    const steamtv = (win as unknown as { steamtv: { setMusicLevel: ReturnType<typeof vi.fn> } }).steamtv
    expect(steamtv.setMusicLevel).toHaveBeenCalledTimes(1)
    expect(steamtv.setMusicLevel).toHaveBeenCalledWith(30)
  })
})
