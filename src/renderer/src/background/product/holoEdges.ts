// A model's lines, for its hologram (holo.ts; the Iron Dude theme): where two faces meet at an angle, or a face ends.

/** Corners closer than this, as a share of the model's size, are the same one: models keep a copy of a corner for each face's shading. */
const SAME = 2e-5
/** Work done between pauses, in triangles. */
const SLICE = 6000

/**
 * The lines of a model, as pairs of points (x, y, z, x, y, z…). `points`: three numbers a corner; `index`: three corners
 * a triangle; `angle`: how far two faces turn from each other (degrees) for a line between them. It yields as it goes, so
 * a big model needn't hold a frame up.
 */
export function* edgesOf(points: Float32Array, index: Uint32Array, size: number, angle: number): Generator<void, Float32Array> {
  const grid = size * SAME || 1
  const count = points.length / 3
  // Each corner's first copy.
  const seen = new Map<number, number>()
  const same = new Uint32Array(count)
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => Math.round(points[i * 3 + k] / grid) + 65536)
    const key = x + y * 131072 + z * 17179869184
    const first = seen.get(key)
    if (first === undefined) seen.set(key, i)
    same[i] = first ?? i
    if (i % SLICE === SLICE - 1) yield
  }
  const least = Math.cos((angle * Math.PI) / 180)
  const faces = index.length / 3
  const normals = new Float32Array(index.length)
  // An edge's first face, until its second's found; -1 once it's settled.
  const waiting = new Map<number, number>()
  const lines: number[] = []
  const draw = (a: number, b: number): void => {
    lines.push(points[a * 3], points[a * 3 + 1], points[a * 3 + 2], points[b * 3], points[b * 3 + 1], points[b * 3 + 2])
  }
  for (let f = 0; f < faces; f++) {
    if (f % SLICE === SLICE - 1) yield
    const [a, b, c] = [same[index[f * 3]], same[index[f * 3 + 1]], same[index[f * 3 + 2]]]
    if (a === b || b === c || c === a) continue
    const [ux, uy, uz] = [points[b * 3] - points[a * 3], points[b * 3 + 1] - points[a * 3 + 1], points[b * 3 + 2] - points[a * 3 + 2]]
    const [vx, vy, vz] = [points[c * 3] - points[a * 3], points[c * 3 + 1] - points[a * 3 + 1], points[c * 3 + 2] - points[a * 3 + 2]]
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const long = Math.hypot(nx, ny, nz)
    if (!long) continue
    normals.set([nx / long, ny / long, nz / long], f * 3)
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      const key = Math.min(from, to) * count + Math.max(from, to)
      const other = waiting.get(key)
      if (other === undefined) {
        waiting.set(key, f)
        continue
      }
      if (other < 0) continue
      waiting.set(key, -1)
      const turned = normals[f * 3] * normals[other * 3] + normals[f * 3 + 1] * normals[other * 3 + 1] + normals[f * 3 + 2] * normals[other * 3 + 2]
      if (turned < least) draw(from, to)
    }
  }
  // Edges with one face: where a surface ends.
  let n = 0
  for (const [key, face] of waiting) {
    if (++n % SLICE === 0) yield
    if (face >= 0) draw(Math.floor(key / count), key % count)
  }
  return new Float32Array(lines)
}
