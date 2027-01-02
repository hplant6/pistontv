import * as THREE from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const player = vi.hoisted(() => ({ cover: undefined as string | undefined, playing: false, background: false }))
vi.mock('../../music/player', () => ({
  current: () => (player.cover ? { path: 'song', title: 'Song', cover: player.cover } : null),
  playerState: () => ({ playing: player.playing, background: player.background })
}))
import { LABEL, platter, showPlayingAlbum, squareCrop } from './playingAlbum'

/** Covers asked for, each answered by hand. */
let asked: { url: string; loaded: () => THREE.Texture; failed: () => void }[] = []

function recordPlayer() {
  const model = new THREE.Group()
  const print = (name: string): THREE.MeshStandardMaterial => {
    const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture() })
    material.name = name
    model.add(new THREE.Mesh(new THREE.BufferGeometry(), material))
    return material
  }
  const made = { model, label: print(LABEL), plinth: print('Gloss black') }
  showPlayingAlbum(model)
  return made
}
const draw = (...materials: THREE.Material[]): void => materials.forEach((m) => (m.onBeforeRender as () => void)())

beforeEach(() => {
  asked = []
  player.cover = undefined
  player.playing = false
  player.background = false
  vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation((url, onLoad, _progress, onError) => {
    const texture = new THREE.Texture({ width: 600, height: 600 } as HTMLImageElement)
    asked.push({ url, loaded: () => (onLoad?.(texture as never), texture), failed: () => onError?.(new Error('gone')) })
    return texture as never
  })
})

describe('the playing album on the record player', () => {
  it('goes on the label and nothing else', () => {
    const { label, plinth } = recordPlayer()
    const own = plinth.map
    player.cover = 'art://one'
    draw(label, plinth)
    expect(asked.map((a) => a.url)).toEqual(['art://one'])
    const onLabel = asked[0].loaded()
    expect(label.map).toBe(onLabel)
    expect(label.emissiveMap).toBe(onLabel)
    expect(plinth.map).toBe(own)
  })

  it('goes back to the plain print when nothing plays', () => {
    const { label } = recordPlayer()
    const plain = label.map
    player.cover = 'art://one'
    draw(label)
    asked[0].loaded()
    player.cover = undefined
    draw(label)
    expect(label.map).toBe(plain)
  })

  it("keeps its plain print over background music, and goes back to it after an album", () => {
    const { label } = recordPlayer()
    const plain = label.map
    player.cover = 'art://ambient'
    player.background = true
    draw(label)
    expect(asked).toEqual([])
    player.cover = 'art://album'
    player.background = false
    draw(label)
    const album = asked[0].loaded()
    expect(label.map).toBe(album)
    player.cover = 'art://ambient'
    player.background = true
    draw(label)
    expect(label.map).toBe(plain)
  })

  it('ignores a cover that arrives after the song has changed', () => {
    const { label } = recordPlayer()
    player.cover = 'art://one'
    draw(label)
    player.cover = 'art://two'
    draw(label)
    const two = asked[1].loaded()
    asked[0].loaded()
    expect(label.map).toBe(two)
  })

  it("shows the plain print when the cover can't be had", () => {
    const { label } = recordPlayer()
    const plain = label.map
    player.cover = 'art://one'
    draw(label)
    asked[0].loaded()
    player.cover = 'art://gone'
    draw(label)
    asked[1].failed()
    expect(label.map).toBe(plain)
  })
})

describe('platter', () => {
  const run = (at: { turn: number; speed: number }, playing: boolean, seconds: number) => {
    let turned = 0
    for (let i = 0; i < seconds * 30; i++) {
      const next = platter(at, playing, 1 / 30)
      turned += (next.turn - at.turn + Math.PI * 2) % (Math.PI * 2)
      at = next
    }
    return { at, turns: turned / (Math.PI * 2) }
  }
  it('turns at 33⅓ while playing', () => {
    expect(run({ turn: 0, speed: 1 }, true, 60).turns).toBeCloseTo(100 / 3, 1)
  })
  it('winds down to a stop', () => {
    const { at } = run({ turn: 1, speed: 1 }, false, 5)
    expect(at.speed).toBe(0)
    expect(platter(at, false, 1).turn).toBe(at.turn)
  })
})

it('shows the middle of a cover that is not square', () => {
  expect(squareCrop(800, 600)).toEqual([0.75, 1])
  expect(squareCrop(600, 800)).toEqual([1, 0.75])
})
