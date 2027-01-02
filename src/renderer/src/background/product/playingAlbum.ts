import * as THREE from 'three'
import { current, playerState } from '../../music/player'

// The Music tab's record player shows what's playing (Henry 2026-12-24): the album's cover is the record's label, turning
// at 33⅓ while the song plays and winding down when it's paused. With nothing playing, only
// background music (nobody picked that album) or a song without a cover, it goes back to its own plain print.
//
// Only the label's print turns: a black record looks the same all the way round, and its shine stays where the light is.
// Looked up as each frame's drawn, so it runs wherever the model is, with nothing to stop when it's let go of.

/** The model's material that takes the cover. */
export const LABEL = 'Record label'

/** The rig's lights are magenta and cyan, which dyed the covers: they're lit partly by themselves, and matt, so they keep their own colours. */
const OWN_LIGHT = 0.6
const RIG_LIGHT = 0.3

const TURNS_A_SECOND = 100 / 3 / 60
/** How quickly the platter gets up to speed, and runs down (seconds to most of the way). */
const SPIN_UP_S = 0.5

/** The record's turn after `step` more seconds, eased towards playing or stopped. `turn` is in radians, clockwise from above. */
export function platter(at: { turn: number; speed: number }, playing: boolean, step: number): { turn: number; speed: number } {
  const speed = at.speed + ((playing ? 1 : 0) - at.speed) * (1 - Math.exp(-step / SPIN_UP_S))
  return { turn: (at.turn + speed * step * TURNS_A_SECOND * Math.PI * 2) % (Math.PI * 2), speed: speed < 0.002 && !playing ? 0 : speed }
}

/** How much of a cover `width` by `height` shows on a square: its middle, as CSS's cover. */
export function squareCrop(width: number, height: number): [number, number] {
  return width > height ? [height / width, 1] : [1, width / height]
}

/** Keeps the label showing the playing album's cover, and turning with it. */
function follow(material: THREE.MeshStandardMaterial): void {
  const plain = material.map
  if (!plain) return
  plain.center.set(0.5, 0.5)
  material.color.setScalar(RIG_LIGHT)
  material.roughness = 1
  material.emissive.setScalar(1)
  material.emissiveIntensity = OWN_LIGHT
  material.emissiveMap = plain
  let wanted: string | undefined
  let at = { turn: 0, speed: 0 }
  let last = performance.now()

  const show = (print: THREE.Texture): void => {
    const old = material.map
    material.map = material.emissiveMap = print
    if (old && old !== plain && old !== print) old.dispose()
  }
  const load = (cover: string): void => {
    new THREE.TextureLoader().setCrossOrigin('anonymous').load(
      cover,
      (print) => {
        // Another song came on while it loaded.
        if (cover !== wanted) return print.dispose()
        print.flipY = plain.flipY
        print.colorSpace = plain.colorSpace
        print.channel = plain.channel
        print.anisotropy = 4
        print.center.set(0.5, 0.5)
        print.repeat.set(...squareCrop(print.image.width, print.image.height))
        // Whoever lets go of the model lets go of the print it's showing: the plain one goes with it (and comes back if it's shown again).
        print.addEventListener('dispose', () => plain.dispose())
        show(print)
      },
      undefined,
      () => cover === wanted && show(plain)
    )
  }

  material.onBeforeRender = () => {
    const cover = playerState().background ? undefined : current()?.cover
    if (cover !== wanted) {
      wanted = cover
      if (cover) load(cover)
      else show(plain)
    }
    const now = performance.now()
    // Not a leap after it's been out of sight.
    const step = Math.min((now - last) / 1000, 0.1)
    last = now
    at = platter(at, playerState().playing, step)
    if (material.map) material.map.rotation = at.turn
  }
}

/** Has a loaded record player show the album that's playing. */
export function showPlayingAlbum(model: THREE.Object3D): void {
  const done = new Set<THREE.Material>()
  model.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    for (const material of [m.material].flat()) {
      if (done.has(material) || material.name !== LABEL) continue
      done.add(material)
      follow(material as THREE.MeshStandardMaterial)
    }
  })
}
