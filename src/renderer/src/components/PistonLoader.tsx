import { useEffect, useRef } from 'react'
import { ENGINE, enginePose } from '../../../shared/pistonLoader'

// pistonTV's loader, everywhere something's on its way: launching and closing, a video, searching, Piston AI at work
// and the artwork overlay. The logo's piston on a crank (shared/pistonLoader.ts); its colours follow the theme (app.css).

const { box, circle, ring, walls, body, ridges } = ENGINE
const open = (circle.open * Math.PI) / 180
const end = (side: number): string => `${side * circle.radius * Math.sin(open)} ${-circle.radius * Math.cos(open)}`
/** The circle with its opening at the top; it turns with the ring over it. */
const CIRCLE = `M${end(1)}A${circle.radius} ${circle.radius} 0 1 1 ${end(-1)}`

/** `height` in stage pixels; it's half as wide. */
export function PistonLoader({ height, className = '' }: { height: number; className?: string }) {
  const svg = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const part = (name: string): SVGElement => svg.current!.querySelector(`[data-part="${name}"]`)!
    const [wheel, rod, hoop, piston] = ['circle', 'rod', 'ring', 'body'].map(part)
    const lights = [...svg.current!.querySelectorAll<SVGElement>('.piston-loader-ridge')]
    let frame = 0
    const draw = (now: number): void => {
      const pose = enginePose(now)
      wheel.setAttribute('transform', `rotate(${pose.angle})`)
      hoop.setAttribute('transform', `translate(${pose.ring.x} ${pose.ring.y})`)
      piston.setAttribute('transform', `translate(0 ${pose.foot})`)
      for (const [name, value] of Object.entries(pose.rod)) rod.setAttribute(name, String(value))
      lights.forEach((light, i) => light.setAttribute('opacity', String(0.45 + pose.lit[i] * 0.55)))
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
      <g className="piston-loader-frame">
        <path d={`M${-walls.x} ${walls.top}V${walls.bottom}M${walls.x} ${walls.top}V${walls.bottom}`} strokeWidth={walls.line} strokeLinecap="round" />
        <path data-part="circle" d={CIRCLE} strokeWidth={circle.line} />
      </g>
      <line data-part="rod" stroke="currentColor" strokeWidth={ENGINE.rod} />
      <circle data-part="ring" r={ring.radius} stroke="currentColor" strokeWidth={ring.line} />
      <g data-part="body">
        <rect x={-body.width / 2} y={-body.height} width={body.width} height={body.height} fill="currentColor" />
        {ridges.tops.map((top) => (
          <rect key={top} className="piston-loader-ridge" x={-body.width / 2} y={top} width={body.width} height={ridges.height} />
        ))}
      </g>
    </svg>
  )
}
