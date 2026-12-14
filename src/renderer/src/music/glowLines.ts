import * as THREE from 'three'

// Glowing lines for the visualizer looks (Henry 2026-12-13, round 2: neon tunnels and the like). Bloom glitched on
// the TV, so the glow is drawn into the lines themselves: each line a strip a few pixels wide, a hot white core in a
// tube of its colour fading out to a soft halo, added onto whatever's behind. Cheap, and the same on every machine.
//
// Lines are polylines of a fixed number of points, each point four numbers of the look's own (an index, a place
// along a curve: whatever it likes), turned into a point, a colour and a thickness each frame by GLSL the look gives:
//   vec3 place(vec4 p)   where the point is (world space)
//   vec4 tint(vec4 p)    its colour, and how strongly it shows (alpha)
//   float thick(vec4 p)  how wide, times the lines' width
// So shapes move in the shader, and the CPU only touches the buffers when a shape itself changes (Storm's bolts).
// Each point is widened along the bend at it (a mitre), so the strip runs on unbroken: no gaps or doubled-up
// bright spots where a curve's pieces meet.

const VERTEX = (glsl: string): string => /*glsl*/ `
attribute vec4 aSelf;
attribute vec4 aPrev;
attribute vec4 aNext;
attribute float aSide;
uniform vec2 uHalf;
uniform float uWidth;
varying float vSide;
varying vec4 vTint;
${glsl}
vec4 clipOf(vec4 p) { return projectionMatrix * modelViewMatrix * vec4(place(p), 1.0); }
void main() {
  vec4 c = clipOf(aSelf);
  vec4 cp = clipOf(aPrev);
  vec4 cn = clipOf(aNext);
  vTint = tint(aSelf);
  vSide = aSide;
  // Behind the camera (or nearly): not drawn.
  if (c.w < 0.05) {
    vTint.a = 0.0;
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }
  // On screen, in pixels. A neighbour behind the camera counts as this point (its side of the bend is dropped).
  vec2 s = c.xy / c.w * uHalf;
  vec2 sp = cp.w < 0.05 ? s : cp.xy / cp.w * uHalf;
  vec2 sn = cn.w < 0.05 ? s : cn.xy / cn.w * uHalf;
  vec2 d1 = s - sp;
  vec2 d2 = sn - s;
  float l1 = length(d1);
  float l2 = length(d2);
  vec2 t1 = l1 > 0.0001 ? d1 / l1 : (l2 > 0.0001 ? d2 / l2 : vec2(1.0, 0.0));
  vec2 t2 = l2 > 0.0001 ? d2 / l2 : t1;
  vec2 tangent = normalize(t1 + t2 + vec2(0.00001, 0.0));
  vec2 normal = vec2(-tangent.y, tangent.x);
  // The mitre: longer at a bend so both sides' edges meet, but not past twice the width at a sharp one.
  float stretch = 1.0 / max(dot(normal, vec2(-t1.y, t1.x)), 0.5);
  float w = uWidth * thick(aSelf) * stretch;
  c.xy += normal * aSide * w / uHalf * c.w;
  gl_Position = c;
}
`

const FRAGMENT = /*glsl*/ `
uniform float uFade;
varying float vSide;
varying vec4 vTint;
void main() {
  float s = abs(vSide);
  // A wide soft halo, a brighter tube of the colour, and a thin hot core.
  float halo = exp(-s * s * 3.0);
  float tube = exp(-s * s * 22.0);
  float core = exp(-s * s * 90.0);
  vec3 c = mix(vTint.rgb, vec3(1.0), core * 0.6);
  gl_FragColor = vec4(c, (halo * 0.45 + tube * 0.75 + core * 0.6) * vTint.a * uFade);
}
`

export interface GlowLines {
  mesh: THREE.Mesh
  /** Sets one point of one line (four numbers of the look's own); call changed() after. */
  set(line: number, point: number, a: number, b: number, c: number, d: number): void
  /** Makes a line a loop: its last point the same as its first, the join bent as smoothly as the rest. */
  close(line: number): void
  changed(): void
  /** The canvas's size in CSS pixels. */
  resize(width: number, height: number): void
  dispose(): void
}

/**
 * `lines` polylines of `length` points each, drawn with `glsl` (place, tint and thick, above). `uniforms` are the
 * look's own (uFade among them); uHalf and uWidth are added. `width`: the lines' half-width in CSS pixels at a
 * 720-pixel-tall canvas, halo and all.
 */
export function glowLines(lines: number, length: number, glsl: string, uniforms: Record<string, THREE.IUniform>, width = 6): GlowLines {
  const total = lines * length
  const points = new Float32Array(total * 4)
  // Two vertices a point (one each side), each with the point and its neighbours (the ends their own neighbour).
  const self = new Float32Array(total * 8)
  const prev = new Float32Array(total * 8)
  const next = new Float32Array(total * 8)
  const side = new Float32Array(total * 2)
  const index = new Uint32Array(lines * (length - 1) * 6)
  let n = 0
  for (let l = 0; l < lines; l++) {
    for (let k = 0; k < length; k++) {
      const v = (l * length + k) * 2
      side[v] = -1
      side[v + 1] = 1
      if (k < length - 1) {
        index.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], n)
        n += 6
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  const selfAttr = new THREE.BufferAttribute(self, 4)
  const prevAttr = new THREE.BufferAttribute(prev, 4)
  const nextAttr = new THREE.BufferAttribute(next, 4)
  geometry.setAttribute('aSelf', selfAttr)
  geometry.setAttribute('aPrev', prevAttr)
  geometry.setAttribute('aNext', nextAttr)
  geometry.setAttribute('aSide', new THREE.BufferAttribute(side, 1))
  // three.js wants a position to count the vertices; the shader never reads it.
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 6), 3))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  uniforms.uHalf = { value: new THREE.Vector2(1, 1) }
  uniforms.uWidth = { value: width }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX(glsl),
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  const loops = new Set<number>()
  return {
    mesh,
    set(line, point, a, b, c, d) {
      points.set([a, b, c, d], (line * length + point) * 4)
    },
    close(line) {
      loops.add(line)
    },
    changed() {
      for (let l = 0; l < lines; l++) {
        const loop = loops.has(l)
        for (let k = 0; k < length; k++) {
          const i = l * length + k
          // A loop's ends look past the join (its last point is its first again) to the point beyond.
          const ip = k > 0 ? i - 1 : loop ? l * length + length - 2 : i
          const inx = k < length - 1 ? i + 1 : loop ? l * length + 1 : i
          for (const v of [i * 2, i * 2 + 1]) {
            self.set(points.subarray(i * 4, i * 4 + 4), v * 4)
            prev.set(points.subarray(ip * 4, ip * 4 + 4), v * 4)
            next.set(points.subarray(inx * 4, inx * 4 + 4), v * 4)
          }
        }
      }
      selfAttr.needsUpdate = true
      prevAttr.needsUpdate = true
      nextAttr.needsUpdate = true
    },
    resize(w, h) {
      // In CSS pixels: the shader only uses width over half the size, so the screen's pixel ratio drops out. Wider
      // on a taller canvas, so the looks keep their proportions.
      ;(uniforms.uHalf.value as THREE.Vector2).set(w / 2, h / 2)
      uniforms.uWidth.value = width * (h / 720)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    }
  }
}
