import * as THREE from 'three'
import type { Product } from '../products'
import { edgesOf } from './holoEdges'
import { borrowConsole } from './scene'

/** A model as one body and its lines, standing on the floor in the middle (holo.ts, toon.ts). */
export interface Shape {
  body: THREE.BufferGeometry
  lines: THREE.BufferGeometry
  size: THREE.Vector3
}

/** The most of a frame spent finding a model's lines, in ms. */
const SLICE_MS = 5

async function spread<T>(work: Generator<void, T>): Promise<T> {
  for (;;) {
    const until = performance.now() + SLICE_MS
    while (performance.now() < until) {
      const step = work.next()
      if (step.done) return step.value
    }
    await new Promise((done) => setTimeout(done, 0))
  }
}

/** A console as one body and its lines: `angle` is how far two faces turn from each other (degrees) for a line between them. */
export async function shapeFor(product: Product, angle: number): Promise<Shape> {
  const stand = new THREE.Group()
  const { release } = await borrowConsole(stand, product)
  // A handheld stands up, so its screen's seen.
  if (product.spinTilt) stand.rotation.x = THREE.MathUtils.degToRad(product.spinTilt)
  stand.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(stand)
  const size = box.getSize(new THREE.Vector3())
  const middle = box.getCenter(new THREE.Vector3())
  const meshes: THREE.Mesh[] = []
  stand.traverse((o) => void ((o as THREE.Mesh).isMesh && o.visible && meshes.push(o as THREE.Mesh)))
  const total = meshes.reduce((n, m) => n + m.geometry.getAttribute('position').count, 0)
  const corners = meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.getAttribute('position').count), 0)
  const [points, normals, index] = [new Float32Array(total * 3), new Float32Array(total * 3), new Uint32Array(corners)]
  const at = new THREE.Vector3()
  const turn = new THREE.Matrix3()
  let [vertex, corner] = [0, 0]
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute('position')
    const normal = mesh.geometry.getAttribute('normal')
    turn.getNormalMatrix(mesh.matrixWorld)
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)
      points.set([at.x - middle.x, at.y - box.min.y, at.z - middle.z], (vertex + i) * 3)
      if (!normal) continue
      at.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize()
      normals.set([at.x, at.y, at.z], (vertex + i) * 3)
    }
    const own = mesh.geometry.index
    const count = own?.count ?? position.count
    for (let i = 0; i < count; i++) index[corner + i] = vertex + (own ? own.getX(i) : i)
    vertex += position.count
    corner += count
  }
  release()
  const found = await spread(edgesOf(points, index, Math.max(size.x, size.y, size.z), angle))
  const body = new THREE.BufferGeometry()
  body.setAttribute('position', new THREE.BufferAttribute(points, 3))
  body.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  body.setIndex(new THREE.BufferAttribute(index, 1))
  const lines = new THREE.BufferGeometry()
  lines.setAttribute('position', new THREE.BufferAttribute(found, 3))
  return { body, lines, size }
}
