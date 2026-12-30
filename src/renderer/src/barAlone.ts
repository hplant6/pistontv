import { useTabArrangement } from './availableTabs'
import { useStrip } from './tabStrip'
import { useInk } from './theme'

/**
 * Whether the top bar is its tabs alone, with no Settings or power button: in Ink, once the bar scrolls (Henry
 * 2026-12-29). Settings has its own button on the controller; power's choices are in Settings → General then.
 */
export function useBarAlone(): boolean {
  const ink = useInk()
  const { scroll } = useTabArrangement()
  const strip = useStrip()
  return !!ink && scroll && strip.layout !== null
}
