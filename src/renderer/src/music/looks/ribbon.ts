import * as THREE from 'three'
import { SPECTRUM_BANDS } from '../levels'
import { FALLBACK } from '../palette'
import { type Look } from '../look'
import { glowLines } from '../glowLines'
import { lively } from './corridor'

// Ribbon (Henry 2026-12-13, round 2; 2027-01-01: to react as Corridor does, in a shape of its own). A round tunnel
// folded like ribbon, the folds winding round it as it goes back to the cover, in the album's own colours. As in
// Corridor, the sound comes in at the far end and travels down the tunnel towards you: each ring is a moment of the
// song and keeps its shape as it comes. The bass drives the folds in deep, the treble ripples the ridges between
// them, so a kick is a tightening that rushes past you.

/** Moments of the sound along the tunnel, the far end's the newest; and the distance between them. */
const ROWS = 44
const STEP = 0.38
const ROWS_PER_SECOND = 10
/** The folds round it, points along each, and lines along the tunnel in each (they wind with the folds). */
const FOLDS = 5
const PER_FOLD = 32
const ALONG = 4
/** How far the folds turn from one moment to the next (radians of the whole tunnel). */
const TWIST = 0.085
const RADIUS = 1.75
/** The folds' depth when it's quiet, and how far the loudest moment drives one in. */
const FOLD = 0.13
const PUSH = 0.66

const GLSL = /*glsl*/ `
uniform sampler2D uHistory;
uniform float uScroll;
uniform float uTurn;
uniform float uKick;
uniform float uEnergy;
uniform vec3 uNear;
uniform vec3 uFar;
uniform vec3 uPeak;
const float ROWS = ${ROWS.toFixed(1)};
const float LONG = ${(ROWS * STEP).toFixed(3)};
// How far a moment is from you: the newest at the far end, coming closer as it ages.
float distanceOf(float row) { return (ROWS - row - uScroll) * ${STEP.toFixed(3)} + 0.2; }
// 0 at the bottom of a fold, 1 on the ridge between two, rounded at both so the line never comes to a point.
float ridgeOf(vec4 p) { return 0.5 + 0.5 * cos(p.y * 6.28318 * ${FOLDS.toFixed(1)}); }
float levelOf(vec4 p) {
  // The bass at the bottom of the folds, the treble on the ridges; averaged, so they bend in swells, not spikes.
  float y = (p.x + 0.5) / ROWS;
  float x = ridgeOf(p) * 0.74 + 0.07;
  float sum = 0.0;
  float all = 0.0;
  for (int i = -4; i <= 4; i++) {
    float w = 1.0 - abs(float(i)) / 5.0;
    sum += texture2D(uHistory, vec2(x + float(i) * 0.03, y)).r * w;
    all += w;
  }
  return sum / all;
}
vec3 place(vec4 p) {
  float d = distanceOf(p.x);
  // Each moment keeps the turn it came in with, so the folds wind down the tunnel.
  float a = p.y * 6.28318 + uTurn - p.x * ${TWIST.toFixed(3)};
  float fold = cos(p.y * 6.28318 * ${FOLDS.toFixed(1)});
  float r = ${RADIUS.toFixed(2)} * (1.0 + ${FOLD.toFixed(2)} * fold) - levelOf(p) * ${PUSH.toFixed(2)} * (0.55 - 0.45 * fold);
  return vec3(cos(a) * r, sin(a) * r * 0.86, -d);
}
vec4 tint(vec4 p) {
  float d = distanceOf(p.x);
  float level = levelOf(p);
  // The rings right by you fade early: big and close, they'd crowd the screen's edges.
  float near = smoothstep(0.7, 3.2, d);
  float far = smoothstep(LONG, LONG * 0.55, d);
  float closeness = clamp(1.0 - d / LONG, 0.0, 1.0);
  vec3 c = mix(uFar, uNear, closeness);
  c = mix(c, uPeak, smoothstep(0.3, 0.8, level));
  float alpha = near * far * (0.26 + level * 0.95 + uEnergy * 0.18 + uKick * 0.25);
  // The lines along the tunnel quieter than the rings.
  if (p.z > 0.5) alpha *= 0.6;
  return vec4(c, alpha);
}
float thick(vec4 p) {
  return clamp(2.5 / distanceOf(p.x), 0.25, 1.7) * (p.z > 0.5 ? 0.7 : 1.0);
}
`

export function makeRibbon(): Look {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(54, 1, 0.05, 60)
  const history = new Uint8Array(SPECTRUM_BANDS * ROWS)
  const texture = new THREE.DataTexture(history, SPECTRUM_BANDS, ROWS, THREE.RedFormat, THREE.UnsignedByteType)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  const uniforms: Record<string, THREE.IUniform> = {
    uHistory: { value: texture },
    uScroll: { value: 0 },
    uTurn: { value: 0 },
    uKick: { value: 0 },
    uEnergy: { value: 0 },
    uFade: { value: 1 },
    uNear: { value: lively(FALLBACK[1]) },
    uFar: { value: lively(FALLBACK[2]) },
    uPeak: { value: lively(FALLBACK[0]) }
  }
  // A ring for every moment, then the lines along the tunnel.
  const round = FOLDS * PER_FOLD
  const lines = glowLines(ROWS + FOLDS * ALONG, round + 1, GLSL, uniforms, 13)
  for (let r = 0; r < ROWS; r++) {
    for (let k = 0; k <= round; k++) lines.set(r, k, r, k / round, 0, 0)
    lines.close(r)
  }
  for (let a = 0; a < FOLDS * ALONG; a++) {
    for (let k = 0; k <= round; k++) lines.set(ROWS + a, k, Math.min(k, ROWS - 1), a / (FOLDS * ALONG), 1, 0)
  }
  lines.changed()
  scene.add(lines.mesh)
  camera.position.set(0, 0, 0)
  camera.lookAt(0, 0, -10)

  let owed = 0
  /** How far round the folds have wound: a step for each moment come in, and a slow turn of the whole tunnel. */
  let turn = 0
  return {
    scene,
    camera,
    update({ kick, energy, spectrum }, dt) {
      uniforms.uKick.value = kick
      uniforms.uEnergy.value = energy
      owed += dt * ROWS_PER_SECOND
      turn += dt * (0.04 + energy * 0.12)
      const rows = Math.min(Math.floor(owed), ROWS)
      if (rows > 0) {
        owed -= rows
        // Each moment one row nearer; the newest goes in at the far end (row 0).
        history.copyWithin(SPECTRUM_BANDS * rows, 0, SPECTRUM_BANDS * (ROWS - rows))
        for (let r = 0; r < rows; r++) history.set(spectrum, r * SPECTRUM_BANDS)
        texture.needsUpdate = true
        turn += rows * TWIST
      }
      turn %= Math.PI * 2
      uniforms.uTurn.value = turn
      uniforms.uScroll.value = owed
    },
    setFade(fade) {
      uniforms.uFade.value = fade
    },
    setPalette([main, second, third]) {
      uniforms.uNear.value = lively(second)
      uniforms.uFar.value = lively(third)
      uniforms.uPeak.value = lively(main)
    },
    resize(aspect, height) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      lines.resize(height * aspect, height)
    },
    dispose() {
      lines.dispose()
      texture.dispose()
    }
  }
}
