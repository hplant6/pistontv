import * as THREE from 'three'
import type { Glow } from './backdropGlow'

/**
 * A photo studio to reflect: dark, with big soft white lights (over the front left, overhead), and behind, strips in the
 * backdrop's own light, which catch a dark model's edges. What gives plastic its long, smooth highlights.
 */
export function studioRoom(glow: Glow): THREE.Scene {
  const scene = new THREE.Scene()
  const geometry = new THREE.PlaneGeometry(1, 1)
  const panel = (color: number, power: number, at: [number, number, number], w: number, h: number): void => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    mesh.position.set(...at)
    mesh.scale.set(w, h, 1)
    mesh.lookAt(0, 0, 0)
    scene.add(mesh)
  }
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x18191b, side: THREE.BackSide })))
  panel(0xffffff, 9, [-6, 5, 5], 6, 5)
  panel(0xffffff, 7, [0.5, 8, -1], 7, 4)
  panel(glow.edge, 10, [7, 3.5, -5], 2.4, 7)
  panel(glow.edge, 9, [-7, 4, -5], 2, 6)
  panel(glow.floor, 1.2, [0, -7, 2], 14, 12)
  return scene
}

/** Plastic polished like a mirror (the white MacBook's case): marked so by its material's name in Blender. */
export const isGlossy = (material: THREE.Material): boolean => /glossy/i.test(material.name)

/**
 * What glossy plastic mirrors on top of its room: tall soft windows all round, leaning, from above eye level to well below the
 * floor's edge. A lid leaning back mirrors what's low behind it, where a studio has nothing, and looked like painted card.
 */
export function addWindows(room: THREE.Scene, power = 9): THREE.Scene {
  const geometry = new THREE.PlaneGeometry(1, 1)
  const white = new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide })
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.35) * Math.PI) / 3
    const mesh = new THREE.Mesh(geometry, white)
    mesh.position.set(Math.sin(a) * 5, -4.2, Math.cos(a) * 5)
    mesh.lookAt(0, 0, 0)
    mesh.rotateZ(0.42)
    mesh.scale.set(i % 2 ? 0.22 : 0.75, 9, 1)
    room.add(mesh)
  }
  return room
}

/**
 * Lights a model's material from the studio (its environment). Shiny plastic mirrors the big soft lights as it is; plastic
 * made dull in Blender (its specular level) needs them stronger to show at all. Their light adds to its own colour, so
 * some of that goes; `tone` is the model's own darkening on top.
 */
export function studioLit(material: THREE.MeshStandardMaterial, studio: THREE.Texture | null, tone = 1, reflect?: number): void {
  const shine = (material as THREE.MeshPhysicalMaterial).specularIntensity ?? 1
  const strength = THREE.MathUtils.clamp(1 / Math.max(shine, 0.01), 0.9, 2.2)
  material.envMap = studio
  // The print on a console's top is seen at a slant: without this its lettering blurs away.
  if (material.map) material.map.anisotropy = 8
  material.envMapIntensity = reflect ?? strength
  material.color.multiplyScalar(tone * THREE.MathUtils.mapLinear(strength, 0.9, 2.2, 0.62, 0.48))
  shadeAll(material)
}

/** A model's baked soft shadows (its occlusion map) only dim a scene's ambient light in three.js; this dims the lamps' too, most of the way. */
export function shadeAll(material: THREE.MeshStandardMaterial): void {
  if (!material.aoMap) return
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      #ifdef USE_AOMAP
        reflectedLight.directDiffuse *= mix(1.0, ambientOcclusion, 0.8);
        reflectedLight.directSpecular *= mix(1.0, ambientOcclusion, 0.8);
      #endif`
    )
  }
  material.customProgramCacheKey = () => 'shadeAll'
}
