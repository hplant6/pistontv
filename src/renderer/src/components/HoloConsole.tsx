import { useEffect, useRef, useState } from 'react'
import { useSpinningConsoles } from '../background/ConsoleSpin'
import { useGpuGeneration } from '../background/gpuRecovery'
import type { Holo } from '../background/product/holo'
import { PRODUCTS } from '../background/products'

/** A tab's console as a hologram on its stand (product/holo.ts; the Iron Dude theme). `className` sizes it. */
export function HoloConsole({ tab, most = 0.68, room = most, held = false, className, onTop }: { tab: string | null | undefined; /** How tall it may be, against its stand's 1.84 across. */ most?: number; /** How tall just now, if that's less. */ room?: number; /** Still, for now. */ held?: boolean; className: string; onTop?: (y: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [holo, setHolo] = useState<Holo | null>(null)
  const on = useSpinningConsoles()
  const gpuGeneration = useGpuGeneration()
  const heard = useRef(onTop)
  heard.current = onTop
  useEffect(() => {
    if (!on) return
    let gone = false
    let made: Holo | null = null
    const fail = (err: unknown): void => console.error('steamtv: hologram unavailable:', err)
    import('../background/product/holo')
      .then(({ startHolo }) => {
        if (gone || !canvas.current) return
        made = startHolo(canvas.current, { most, onTop: (y) => heard.current?.(y), onError: fail })
        setHolo(made)
      })
      .catch(fail)
    return () => {
      gone = true
      made?.stop()
      setHolo(null)
    }
  }, [on, gpuGeneration, most])
  useEffect(() => holo?.room(room), [holo, room])
  useEffect(() => holo?.hold(held), [holo, held])
  useEffect(() => holo?.show((tab && PRODUCTS[tab]) || null), [holo, tab])
  if (on === false) return null
  return <canvas key={gpuGeneration} ref={canvas} className={`holo ${className}`} aria-hidden="true" />
}
