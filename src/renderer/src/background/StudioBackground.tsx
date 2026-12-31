import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ConsoleBackdropQuality, StudioColor } from '../../../shared/types'
import type { Product } from './products'
import type { Placement } from './studio/scene'

/**
 * One model in the amber studio (studio/scene.ts): a console in the Console Studio screensaver, or the Studio backdrop's arcade stick (studio/scene.ts): loads out of
 * sight until `show`, then fades in as the camera starts coming down onto it. onReady once its
 * first frame is drawn; onUnavailable if it can't run (no model in this build, no WebGL).
 */
export function StudioBackground({
  product,
  tab,
  side,
  placement = 'mark',
  color = 'orange',
  quality,
  show,
  onReady,
  onUnavailable,
  fadeMs
}: {
  product: Product
  tab: string
  side: 1 | -1
  placement?: Placement
  color?: StudioColor
  quality: ConsoleBackdropQuality
  show: boolean
  onReady: () => void
  onUnavailable: () => void
  fadeMs: number
}) {
  const holder = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const callbacks = useRef({ onReady, onUnavailable })
  useLayoutEffect(() => {
    callbacks.current = { onReady, onUnavailable }
  })
  // When it began to show, drawn: the camera's descent counts from there (not from the first
  // console's `show`, which comes before it has loaded).
  const shownAt = useRef<number | null>(null)
  useEffect(() => {
    if (show && ready && shownAt.current === null) shownAt.current = performance.now()
  }, [show, ready])

  const scene = useRef<{ stop: () => void; setColor: (color: StudioColor) => void } | null>(null)
  const colorNow = useRef(color)
  useEffect(() => {
    colorNow.current = color
    scene.current?.setColor(color)
  }, [color])

  useEffect(() => {
    let cancelled = false
    const fail = (err: unknown): void => {
      console.error(`steamtv: studio ${product.model} unavailable:`, err)
      callbacks.current.onUnavailable()
    }
    // A new canvas each start: a stopped scene lets its WebGL context go (forceContextLoss), and
    // one started on the same canvas (a setting changed, a hot reload) would get that lost context.
    const canvas = document.createElement('canvas')
    canvas.className = 'studio-canvas'
    holder.current?.appendChild(canvas)
    import('./studio/scene')
      .then(({ startStudio }) => {
        if (cancelled) return
        scene.current = startStudio(canvas, product, tab, quality, () => shownAt.current, side, placement, colorNow.current, () => {
          setReady(true)
          callbacks.current.onReady()
        }, fail)
      })
      .catch(fail)
    return () => {
      cancelled = true
      scene.current?.stop()
      scene.current = null
      canvas.remove()
    }
  }, [product, tab, quality, side, placement])

  return <div className="stage-canvas" ref={holder} style={{ opacity: ready && show ? 1 : 0, transition: `opacity ${fadeMs}ms ease-in-out` }} />
}
