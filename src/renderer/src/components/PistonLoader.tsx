import { useEffect, useId, useRef } from 'react'
import { ENGINE, enginePose } from '../../../shared/pistonLoader'

// pistonTV's loader, everywhere something's on its way: launching and closing, a video, searching, Piston AI at work
// and the artwork overlay. The logo's piston on a crank (shared/pistonLoader.ts); its colours follow the theme (app.css).

const { box, circle, ring, walls, body, ridges, strength } = ENGINE

/** `height` in stage pixels; it's half as wide. */
export function PistonLoader({ height, className = '' }: { height: number; className?: string }) {
  const svg = useRef<SVGSVGElement>(null)
  const id = `engine${useId().replace(/\W/g, '')}`

  useEffect(() => {
    const part = (name: string): SVGElement => svg.current!.querySelector(`[data-part="${name}"]`)!
    const [rod, hoop, hole, foot, stripes] = ['rod', 'ring', 'hole', 'body', 'ridges'].map(part)
    const lights = [...svg.current!.querySelectorAll<SVGElement>('.piston-loader-ridge')]
    let frame = 0
    const draw = (now: number): void => {
      const pose = enginePose(now)
      for (const moving of [hoop, hole]) moving.setAttribute('transform', `translate(${pose.ring.x} ${pose.ring.y})`)
      for (const moving of [foot, stripes]) moving.setAttribute('transform', `translate(0 ${pose.foot})`)
      for (const [name, value] of Object.entries(pose.rod)) rod.setAttribute(name, String(value))
      lights.forEach((light, i) => light.setAttribute('opacity', String(strength.unlit + pose.lit[i] * (1 - strength.unlit))))
    }
    // Asked for less movement: the engine, stopped partway round.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return draw(120)
    const tick = (now: number): void => {
      draw(now)
      frame = requestAnimationFrame(tick)
    }
    tick(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <svg ref={svg} className={`piston-loader ${className}`} height={height} width={(height * box.width) / box.height} viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} fill="none" aria-hidden="true">
      {/* Everything but where the piston is, and its ring's hole: it's see-through, and the circle mustn't show behind it. */}
      <mask id={`${id}-clear`} maskUnits="userSpaceOnUse" x={box.x} y={box.y} width={box.width} height={box.height}>
        <rect x={box.x} y={box.y} width={box.width} height={box.height} fill="white" />
        <use href={`#${id}`} color="black" />
        <circle data-part="hole" r={ring.radius} fill="black" />
      </mask>
      <g stroke="currentColor" opacity={strength.frame}>
        <path d={`M${-walls.x} ${walls.top}V${walls.bottom}M${walls.x} ${walls.top}V${walls.bottom}`} strokeWidth={walls.line} strokeLinecap="round" />
        <g mask={`url(#${id}-clear)`}>
          <circle r={circle.radius} strokeWidth={circle.line} />
        </g>
      </g>
      {/* Faded as one, so its parts don't show where they overlap. */}
      <g opacity={strength.piston}>
        <g id={id}>
          <line data-part="rod" stroke="currentColor" strokeWidth={ENGINE.rod} />
          <circle data-part="ring" r={ring.radius} stroke="currentColor" strokeWidth={ring.line} />
          <rect data-part="body" x={-body.width / 2} y={-body.height} width={body.width} height={body.height} fill="currentColor" />
        </g>
      </g>
      <g data-part="ridges">
        {ridges.tops.map((top) => (
          <rect key={top} className="piston-loader-ridge" x={-body.width / 2} y={top} width={body.width} height={ridges.height} />
        ))}
      </g>
    </svg>
  )
}
