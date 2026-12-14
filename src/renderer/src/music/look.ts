import type * as THREE from 'three'
import type { Levels } from './levels'

// What every visualizer look is (Visualizer.tsx draws them; Orb, Wave and Ring there, the others in their own files).

export interface Look {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  update(levels: Levels, dt: number): void
  /** How strongly it shows, 0 to 1 (changing looks: fading and settling in). */
  setFade(fade: number): void
  /** The canvas's shape, and its height in CSS pixels (the shapes keep one size on screen however big the canvas). */
  resize(aspect: number, height: number): void
  /** The cover's three liveliest colours, for a look drawn in them (Nebula); the others keep their own. */
  setPalette?(colours: [string, string, string]): void
  dispose(): void
}

/** The canvas height (CSS pixels) the looks' distances were tuned at. */
export const SIZED_FOR = 720

/** Turns a colour round the colour wheel by `a` radians, keeping its brightness. */
export const HUE_SHIFT = /*glsl*/ `
vec3 hueShift(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}
`
