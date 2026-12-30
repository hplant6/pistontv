import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { reportContextLost } from '../gpuRecovery'
import type { Product } from '../products'
import { type Shape, shapeFor } from './shape'
import { type Look, type Stand, type StandOptions, startStand } from './stand'

// Consoles as holograms, for the Iron Dude theme: the same models as everywhere else (scene.ts), drawn as their own
// lines over a faint see-through body, on a ringed stand. As with the turning consoles (spin.ts), every view draws with
// one renderer kept for the session and copies its picture onto its own canvas, see-through
// where nothing glows.

/**
 * The picture with its glow, as see-through as it's dark. Not a black one blended in CSS: anything fading round it stops
 * the blend, and its black showed. (The glow goes on after the colours are encoded, so it's taken off for that.)
 */
const seeThrough = (glow: THREE.Texture): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, glow: { value: glow } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform sampler2D tDiffuse, glow;
      varying vec2 at;
      void main() {
        vec3 lit = texture2D(glow, at).rgb;
        vec3 plain = max(texture2D(tDiffuse, at).rgb - lit, 0.);
        vec3 color = clamp(sRGBTransferOETF(vec4(plain, 1.)).rgb + lit, 0., 1.);
        gl_FragColor = vec4(color, max(color.r, max(color.g, color.b)));
      }`,
    depthTest: false,
    depthWrite: false
  })

type Shared = { renderer: THREE.WebGLRenderer; composer: EffectComposer; pass: RenderPass; width: number; height: number }
let shared: Shared | null = null

function sharedRenderer(): Shared {
  if (shared && !shared.renderer.getContext().isContextLost()) return shared
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(1)
  renderer.setClearColor(0x000000, 1)
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
  const pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera())
  composer.addPass(pass)
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.5, 0.16)
  composer.addPass(bloom)
  composer.addPass(new ShaderPass(seeThrough(bloom.renderTargetsHorizontal[0].texture)))
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    shared = null
    shapes.clear()
    reportContextLost('holograms')
  })
  return (shared = { renderer, composer, pass, width: 0, height: 0 })
}

/** Kept for next time: the last few, the most recent last. */
const KEEP = 8
const shapes = new Map<string, Promise<Shape>>()

/** Faces that turn this much from each other have a line between them (degrees). */
const ANGLE = 24

function shapeOf(product: Product): Promise<Shape> {
  const shape = shapes.get(product.model) ?? shapeFor(product, ANGLE)
  shapes.delete(product.model)
  shapes.set(product.model, shape)
  shape.catch(() => shapes.delete(product.model))
  if (shapes.size > KEEP) {
    const [oldest, gone] = shapes.entries().next().value!
    shapes.delete(oldest)
    // Drawn again if a view still has it: three sends it to the GPU anew.
    void gone.then(({ body, lines }) => (body.dispose(), lines.dispose()), () => undefined)
  }
  return shape
}

const BLUE = '#3cc4ff'
const LIGHT = '#8feaff'

/** It builds from the floor up: `rise` is how far, 0 to 1 of `tall`, with a bright line where it's got to. */
const RISE = 'uniform float rise;uniform float tall;varying float up;'
const STAGE = 'up=position.y/tall;'
function materials(): { depth: THREE.ShaderMaterial; body: THREE.ShaderMaterial; lines: THREE.ShaderMaterial; rise: THREE.IUniform<number>; tall: THREE.IUniform<number> } {
  const rise = { value: 0 }
  const tall = { value: 1 }
  const depth = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    colorWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 2,
    uniforms: { rise, tall },
    vertexShader: `${RISE}void main(){${STAGE}gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${RISE}void main(){if(up>rise)discard;gl_FragColor=vec4(0.);}`
  })
  const body = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { rise, tall, color: { value: new THREE.Color(BLUE) } },
    vertexShader: `${RISE}varying vec3 n,v;void main(){${STAGE}vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `${RISE}uniform vec3 color;varying vec3 n,v;void main(){if(up>rise)discard;float f=1.-abs(dot(normalize(n),normalize(v)));float edge=rise<1.?smoothstep(.05,0.,rise-up):0.;gl_FragColor=vec4(color*(.035+.2*pow(f,1.6)+edge*.5),1.);}`
  })
  const lines = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // The brighter of the two, not both: close lines (a maker's name, a grille) would add up to a white blot.
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { rise, tall, color: { value: new THREE.Color(LIGHT) } },
    vertexShader: `${RISE}void main(){${STAGE}gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${RISE}uniform vec3 color;void main(){if(up>rise)discard;gl_FragColor=vec4(color*.85,1.);}`
  })
  return { depth, body, lines, rise, tall }
}

/** The stand: rings on the floor, with a scale round them. */
function pad(): THREE.Group {
  const group = new THREE.Group()
  const glow = (opacity: number): THREE.LineBasicMaterial => new THREE.LineBasicMaterial({ color: LIGHT, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
  const round = (r: number, degrees: number): THREE.Vector3 => new THREE.Vector3(Math.cos((degrees * Math.PI) / 180) * r, 0, Math.sin((degrees * Math.PI) / 180) * r)
  for (const [r, opacity] of [[1, 0.8], [1.015, 0.4], [0.86, 0.25], [1.22, 0.3]])
    group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 240 }, (_, i) => round(r, i * 1.5))), glow(opacity)))
  const marks = Array.from({ length: 120 }, (_, i) => [round(1.05, i * 3), round(i % 10 ? 1.08 : 1.13, i * 3)]).flat()
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(marks), glow(0.45)))
  return group
}

/** A console as a hologram on its stand, on `canvas` (sized by CSS). */
export function startHolo(canvas: HTMLCanvasElement, options: StandOptions): Stand {
  const paint = materials()
  const look: Look<Shape> = {
    slope: 0.17,
    front: 0.3,
    across: 1.41,
    reach: 1,
    riseSeconds: 0.9,
    turns: true,
    stand: pad,
    load: shapeOf,
    put: (turntable, { body, lines, size }) => {
      const depth = new THREE.Mesh(body, paint.depth)
      depth.renderOrder = -1
      turntable.add(depth, new THREE.Mesh(body, paint.body), new THREE.LineSegments(lines, paint.lines))
      paint.tall.value = size.y
    },
    rise: (risen) => void (paint.rise.value = risen),
    draw: (scene, camera, width, height) => {
      const s = sharedRenderer()
      if (s.renderer.getContext().isContextLost()) return null
      if (s.width !== width || s.height !== height) {
        s.width = width
        s.height = height
        s.composer.setSize(width, height)
        s.renderer.setSize(width, height, false)
      }
      s.pass.scene = scene
      s.pass.camera = camera
      s.composer.render()
      return s.renderer.domElement
    }
  }
  return startStand(canvas, look, options)
}
