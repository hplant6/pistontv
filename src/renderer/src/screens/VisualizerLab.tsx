import { useEffect, useState } from 'react'
import type { CoverMotion, VisualizerLook } from '../../../shared/types'
import { Visualizer } from '../music/Visualizer'
import { FloatingCover } from '../music/FloatingCover'

// Dev only (Henry 2026-12-13, the visualizer rework): Now playing's visualizer and cover with made-up music
// (levels.ts's fakeMusic), so the looks can be seen without a song. Open it with the steamtv:open-screen event,
// detail 'vizlab'; then set window.__vizLab = { look, motion, cover, playing } and fire 'steamtv:vizlab'.

interface Lab {
  look: VisualizerLook
  motion: CoverMotion
  cover?: string
  song?: string
  playing: boolean
}

export function VisualizerLab() {
  const [lab, setLab] = useState<Lab>({ look: 'horizon', motion: 'still', playing: true })
  useEffect(() => {
    const w = window as { __fakeMusic?: boolean; __vizLab?: Partial<Lab> }
    w.__fakeMusic = true
    const read = (): void => setLab((l) => ({ ...l, ...w.__vizLab }))
    read()
    window.addEventListener('steamtv:vizlab', read)
    return () => {
      w.__fakeMusic = false
      window.removeEventListener('steamtv:vizlab', read)
    }
  }, [])
  return (
    <div className="media-player music-playing">
      <div className="music-playing-scrim" aria-hidden="true" />
      <div className="files-viewer music-viewer">
        <div className="music-now-stage">
          <div className="music-now-centre">
            <Visualizer look={lab.look} playing={lab.playing} cover={lab.cover} />
            <FloatingCover cover={lab.cover} song={lab.song} playing={lab.playing} motion={lab.motion} follow={lab.look === 'both'} />
          </div>
        </div>
      </div>
    </div>
  )
}
