import { useEffect, useRef, useState } from 'react'
import { useSpinningConsoles } from '../background/ConsoleSpin'
import { useGpuGeneration } from '../background/gpuRecovery'
import type { Stand } from '../background/product/stand'
import { PRODUCTS } from '../background/products'
import { useInk } from '../theme'

/** A tab's console on its stand: a hologram (product/holo.ts; the Iron Dude theme), or a cartoon in Toybox (toon.ts), in `color` so it's made again when the page's changes. `className` sizes it. */
export function HoloConsole({ tab, most = 0.68, room = most, held = false, fine, className, color, onTop }: { tab: string | null | undefined; /** How tall it may be, against its stand's 1.84 across. */ most?: number; /** How tall just now, if that's less. */ room?: number; /** Still, for now. */ held?: boolean; /** Times larger to draw it than it's shown (stand.ts). */ fine?: number; className: string; color?: string; onTop?: (y: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [holo, setHolo] = useState<Stand | null>(null)
  const on = useSpinningConsoles()
  const gpuGeneration = useGpuGeneration()
  const toon = !!useInk()?.toy
  const heard = useRef(onTop)
  heard.current = onTop
  useEffect(() => {
    if (!on) return
    let gone = false
    let made: Stand | null = null
    const fail = (err: unknown): void => console.error('steamtv: hologram unavailable:', err)
    ;(toon ? import('../background/product/toon').then((m) => m.startToon) : import('../background/product/holo').then((m) => m.startHolo))
      .then((start) => {
        if (gone || !canvas.current) return
        made = start(canvas.current, { most, fine, onTop: (y) => heard.current?.(y), onError: fail })
        setHolo(made)
      })
      .catch(fail)
    return () => {
      gone = true
      made?.stop()
      setHolo(null)
    }
  }, [on, gpuGeneration, most, fine, toon, color])
  useEffect(() => holo?.room(room), [holo, room])
  useEffect(() => holo?.hold(held), [holo, held])
  useEffect(() => holo?.show((tab && PRODUCTS[tab]) || null), [holo, tab])
  if (on === false) return null
  return <canvas key={gpuGeneration} ref={canvas} className={`${toon ? 'toon' : 'holo'} ${className}`} aria-hidden="true" />
}
