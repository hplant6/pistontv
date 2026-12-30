import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { reportContextLost } from '../gpuRecovery'
import type { Product } from '../products'
import { withoutCrowds, withoutSmall } from './holoEdges'
import { borrowConsole } from './scene'
import { shapeFor } from './shape'
import { type Look, type Stand, type StandOptions, startStand } from './stand'

// Consoles as cartoons, for the Toybox theme: the same models as everywhere else (scene.ts) in flat steps of their own
// colors, with ink along their edges and round each part, on a round block in the page's color. The ink round a part is
// found in the finished picture, from how far off each point is: it's as thick at any size, and needs nothing of the model.

const INK = '#2d1b33'
/** How wide the ink is, in px of the stage: along an edge, and round a part. */
const EDGE = 2
const ROUND = 4.2

/** Light in three flat steps. */
const steps = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat)
steps.minFilter = steps.magFilter = THREE.NearestFilter
steps.needsUpdate = true

/** A model's material as a cartoon's: brighter in color, and black lifted enough that ink shows on it. */
const painted = new WeakMap<THREE.Material, THREE.MeshToonMaterial>()
function paint(from: THREE.MeshStandardMaterial): THREE.MeshToonMaterial {
  let toon = painted.get(from)
  if (toon) return toon
  toon = new THREE.MeshToonMaterial({
    name: from.name,
    color: from.color ?? 0xffffff,
    map: from.map ?? null,
    alphaMap: from.alphaMap ?? null,
    emissive: from.emissive ?? 0x000000,
    emissiveMap: from.emissiveMap ?? null,
    emissiveIntensity: from.emissiveIntensity ?? 1,
    gradientMap: steps,
    vertexColors: from.vertexColors,
    side: from.side,
    transparent: from.transparent,
    opacity: from.opacity,
    alphaTest: from.alphaTest,
    depthWrite: from.depthWrite,
    // Back a little, for the ink lines on it; more or less for what the model puts one over another.
    polygonOffset: true,
    polygonOffsetFactor: 1.5 + (from.polygonOffset ? from.polygonOffsetFactor : 0),
    polygonOffsetUnits: 2 + (from.polygonOffset ? from.polygonOffsetUnits : 0)
  })
  toon.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      #ifndef USE_EMISSIVEMAP
        float lum = dot(diffuseColor.rgb, vec3(.3, .59, .11));
        diffuseColor.rgb = max(mix(vec3(lum), diffuseColor.rgb, 1.5), 0.);
        diffuseColor.rgb += vec3(.058, .044, .084) * (1. - smoothstep(0., .1, lum));
      #endif`
    )
  }
  toon.customProgramCacheKey = () => 'toon'
  painted.set(from, toon)
  return toon
}

interface Toon {
  model: THREE.Object3D
  /** All of it as one, for its shadow. */
  body: THREE.BufferGeometry
  lines: LineSegmentsGeometry
  size: THREE.Vector3
  release: () => void
}
const KEEP = 4
/** Faces that turn this much from each other have a line between them (degrees). */
const ANGLE = 34
/** Things smaller than this share of the model have no lines. */
const SMALL = 0.03
/** Lines side by side within this share of it have none either: a tape's fine ribs would be a black bar. */
const CROWD = 0.01
const toons = new Map<string, Promise<Toon>>()

async function toonFor(product: Product): Promise<Toon> {
  const { body, lines: found, size } = await shapeFor(product, ANGLE)
  const lines = new LineSegmentsGeometry()
  const long = Math.max(size.x, size.y, size.z)
  lines.setPositions(withoutCrowds(withoutSmall(found.getAttribute('position').array as Float32Array, long, long * SMALL), long * CROWD))
  const stand = new THREE.Group()
  const { release } = await borrowConsole(stand, product)
  if (product.spinTilt) stand.rotation.x = THREE.MathUtils.degToRad(product.spinTilt)
  stand.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(stand)
  const middle = box.getCenter(new THREE.Vector3())
  stand.position.set(-middle.x, -box.min.y, -middle.z)
  stand.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => paint(m as THREE.MeshStandardMaterial)) : paint(mesh.material as THREE.MeshStandardMaterial)
  })
  const model = new THREE.Group()
  model.add(stand)
  return { model, body, lines, size, release }
}

function toonOf(product: Product): Promise<Toon> {
  const toon = toons.get(product.model) ?? toonFor(product)
  toons.delete(product.model)
  toons.set(product.model, toon)
  toon.catch(() => toons.delete(product.model))
  if (toons.size > KEEP) {
    const [oldest, gone] = toons.entries().next().value!
    toons.delete(oldest)
    // Drawn again if a view still has it: three sends it to the GPU anew.
    void gone.then(({ body, lines, release }) => (body.dispose(), lines.dispose(), release()), () => undefined)
  }
  return toon
}

/** Ink round each part: where something a step nearer is within reach. As see-through as what's drawn. */
const inked = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { picture: { value: null }, depth: { value: null }, reach: { value: new THREE.Vector2() }, wide: { value: ROUND }, near: { value: 0 }, far: { value: 1 }, ink: { value: new THREE.Color(INK) } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D picture, depth;
      uniform vec2 reach;
      uniform float near, far, wide;
      uniform vec3 ink;
      varying vec2 at;
      float away(vec2 p) { float d = texture2D(depth, p).r; return near * far / (far - d * (far - near)); }
      void main() {
        // A point half on something and half off it is off it, so the ink meets what it's round.
        vec2 px = reach / wide;
        float here = max(away(at), max(max(away(at + vec2(px.x, 0.)), away(at - vec2(px.x, 0.))), max(away(at + vec2(0., px.y)), away(at - vec2(0., px.y)))));
        float hits = 0.;
        for (int i = 0; i < 16; i++) {
          float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 16.);
          vec2 by = vec2(cos(a), sin(a)) * r * reach;
          float step = here - away(at + by);
          // A slope is as much further the other way.
          if (step > .05 && step - (away(at - by) - here) > .05) hits += 1.;
        }
        float k = smoothstep(.5, 4., hits);
        vec4 c = texture2D(picture, at);
        vec3 color = sRGBTransferOETF(vec4(clamp(c.a > 0. ? c.rgb / c.a : c.rgb, 0., 1.), 1.)).rgb;
        color = mix(color, sRGBTransferOETF(vec4(ink, 1.)).rgb, k);
        float a = max(clamp(c.a, 0., 1.), k);
        gl_FragColor = vec4(color * a, a);
      }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending
  })

type Shared = { renderer: THREE.WebGLRenderer; target: THREE.WebGLRenderTarget; quad: FullScreenQuad; ink: THREE.ShaderMaterial; width: number; height: number }
let shared: Shared | null = null

function sharedRenderer(): Shared {
  if (shared && !shared.renderer.getContext().isContextLost()) return shared
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(1)
  renderer.setClearColor(0x000000, 0)
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) })
  const ink = inked()
  ink.uniforms.picture.value = target.texture
  ink.uniforms.depth.value = target.depthTexture
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    shared = null
    toons.clear()
    reportContextLost('cartoon consoles')
  })
  return (shared = { renderer, target, quad: new FullScreenQuad(ink), ink, width: 0, height: 0 })
}

/** The round block a console stands on, in the page's colors: flat, and drawn behind everything. */
function block(top: string, side: string): THREE.Group {
  const group = new THREE.Group()
  const TALL = 0.13
  const flat = (order: number, geometry: THREE.BufferGeometry, color: string): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending }))
    mesh.renderOrder = order
    group.add(mesh)
    return mesh
  }
  const disc = (order: number, y: number, r: number, color: string, inner = 0): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> => {
    const mesh = flat(order, inner ? new THREE.RingGeometry(inner, r, 128) : new THREE.CircleGeometry(r, 128), color)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = y
    return mesh
  }
  // Its shadow on the page is see-through: the page is behind it.
  const shadow = disc(-15, -TALL - 0.03, 1.035, INK).material
  shadow.onBeforeCompile = (shader) => void (shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight * .22, .22);'))
  shadow.customProgramCacheKey = () => 'toon-shadow'
  flat(-14, new THREE.CylinderGeometry(1, 1, TALL, 128, 1, true), side).position.y = -TALL / 2
  disc(-13, 0, 1, top)
  disc(-11, 0, 0.875, side, 0.858)
  return group
}

const SUN = new THREE.Vector3(-2.5, 4, 3)
/** A console's shadow on its block: all of it laid flat, away from the light, and no further than the block's edge. */
const cast = (color: THREE.Color): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    uniforms: { color: { value: color }, sun: { value: SUN } },
    vertexShader: 'uniform vec3 sun;varying vec2 on;void main(){vec4 p=modelMatrix*vec4(position,1.);p.xyz-=sun*(max(p.y,0.)/sun.y);on=p.xz;gl_Position=projectionMatrix*viewMatrix*vec4(p.x,0.,p.z,1.);}',
    fragmentShader: 'uniform vec3 color;varying vec2 on;void main(){if(length(on)>.92)discard;gl_FragColor=vec4(color,1.);}'
  })

/** Comes up with a bounce: past its size, then back to it. */
const bounce = (t: number): number => (t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2)

/** A console as a cartoon on its block, on `canvas` (sized by CSS, colored by its --toy-stand and --toy-stand-side). */
export function startToon(canvas: HTMLCanvasElement, options: StandOptions): Stand {
  const style = getComputedStyle(canvas)
  const ink = new LineMaterial({ color: INK, linewidth: EDGE, depthWrite: false })
  const top = style.getPropertyValue('--toy-stand').trim() || '#f0525a'
  const side = style.getPropertyValue('--toy-stand-side').trim() || '#b93246'
  const shade = cast(new THREE.Color(top).lerp(new THREE.Color(side), 0.55))
  // A little one's lines are thinner too.
  const pixels = Math.min(1, (canvas.getBoundingClientRect().width / canvas.clientWidth || 1) * window.devicePixelRatio) * (options.fine ? options.fine * 0.7 : 1)
  const look: Look<Toon> = {
    slope: 0.25,
    front: 0.42,
    across: 1.02,
    reach: 0.78,
    riseSeconds: 0.45,
    turns: false,
    stand: () => block(top, side),
    load: toonOf,
    put: (turntable, { model, body, lines }) => {
      // A view's own copy: two can show the same console.
      const under = new THREE.Mesh(body, shade)
      under.renderOrder = -12
      under.frustumCulled = false
      // Over all of the model: they leave no depth for its parts to go behind.
      const edges = new LineSegments2(lines, ink)
      edges.renderOrder = 1
      turntable.add(model.clone(), edges, under)
    },
    rise: (risen) => Math.max(0, bounce(Math.min(1, risen))),
    draw: (scene, camera, width, height) => {
      const s = sharedRenderer()
      if (s.renderer.getContext().isContextLost()) return null
      if (s.width !== width || s.height !== height) {
        s.width = width
        s.height = height
        s.target.setSize(width, height)
        s.renderer.setSize(width, height, false)
      }
      ink.linewidth = EDGE * pixels
      ink.resolution.set(width, height)
      const { uniforms } = s.ink
      uniforms.reach.value.set((ROUND * pixels) / width, (ROUND * pixels) / height)
      uniforms.wide.value = ROUND * pixels
      uniforms.near.value = camera.near
      uniforms.far.value = camera.far
      if (!scene.userData.lit) {
        scene.userData.lit = true
        const sun = new THREE.DirectionalLight('#fff4dd', 2.6)
        sun.position.copy(SUN)
        scene.add(new THREE.HemisphereLight('#ffffff', '#b9a7d6', 1.5), sun)
      }
      s.renderer.setRenderTarget(s.target)
      s.renderer.render(scene, camera)
      s.renderer.setRenderTarget(null)
      s.quad.render(s.renderer)
      return s.renderer.domElement
    }
  }
  return startStand(canvas, look, options)
}
