import type { ReactNode } from 'react'
import { useInk } from '../theme'
import { InkName } from './InkName'

/** A tab with nothing in it, in the Ink theme: that said as large as a game's name would be, and what to do about it. */
export function InkEmpty({ name, note, children }: { name: string; note: string; children?: ReactNode }) {
  const ink = useInk()
  if (!ink) return null
  return (
    <section className="ink-nothing">
      <h1>
        <InkName name={name} ink={ink} width={1740} height={400} most={ink.signal ? 132 : ink.stripes ? 150 : ink.iron || ink.toy ? 104 : 300} />
      </h1>
      <p>{note}</p>
      {children}
    </section>
  )
}
