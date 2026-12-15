import * as THREE from 'three'

interface Program {
  isReady(): boolean
  getUniforms(): unknown
}

/**
 * Compiles `scene`'s shaders and resolves once they're all ready to draw, as three's
 * `renderer.compileAsync` does, but stops checking once `stopped()` says the scene's been
 * torn down. three's own goes on checking on a timer after its renderer is disposed, and
 * then throws ("reading 'isReady'": the More screen's tiles, passed over quickly).
 * `target`: the scene it's going into, for its lights.
 */
export function compileScene(renderer: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera, stopped: () => boolean, target: THREE.Scene | null = null): Promise<void> {
  const materials = renderer.compile(scene, camera, target) as unknown as Set<THREE.Material>
  const programs = new Set<Program>()
  const programOf = (material: THREE.Material): Program | undefined => (renderer.properties.get(material) as { currentProgram?: Program }).currentProgram
  for (const material of materials) {
    const program = programOf(material)
    if (program) programs.add(program)
  }
  return new Promise<void>((resolve) => {
    const check = (): void => {
      if (stopped()) return
      for (const material of materials) {
        const program = programOf(material)
        if (!program || program.isReady()) materials.delete(material)
      }
      if (materials.size === 0) resolve()
      else setTimeout(check, 10)
    }
    check()
  }).then(async () => {
    // Each finished off in a frame of its own: where the driver can't build them alongside (WSL's), this is where it's
    // waited for, and all of a console's in one go froze the page for a second.
    for (const program of programs) {
      if (stopped()) return
      const started = performance.now()
      program.getUniforms()
      if (performance.now() - started > 2) await new Promise((next) => requestAnimationFrame(next))
    }
  })
}

/**
 * Puts `object`'s pictures on the GPU, one a frame: all in the frame that first draws it, they froze the page (a
 * console's are a fifth of a second and more).
 */
export async function uploadTextures(renderer: THREE.WebGLRenderer, object: THREE.Object3D, stopped: () => boolean): Promise<void> {
  const textures = new Set<THREE.Texture>()
  object.traverse((o) => {
    for (const material of [(o as THREE.Mesh).material ?? []].flat())
      for (const value of Object.values(material)) if (value instanceof THREE.Texture && !value.isRenderTargetTexture && value.image) textures.add(value)
  })
  for (const texture of textures) {
    if (stopped()) return
    renderer.initTexture(texture)
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
}
