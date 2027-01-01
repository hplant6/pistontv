import { useCallback, useState } from 'react'
import { MusicSources } from '../music/MusicSources'
import { Emulators, FolderPicker, GamesFolder, useConsoleStatus } from './ConsoleSetup'
import { OverStage } from './GooglePhotos'
import { HdrSettings } from './HdrSettings'
import { EmbyJellyfin, VideoSources } from './VideoSources'

/**
 * Settings → Library (Henry 2026-12-29): where your games, videos and music come from, in one place. The Video and
 * Music tabs' own Customize → Sources show the same for theirs. The consoles found go last: there can be over a hundred.
 */
export function LibrarySettings() {
  const consoles = useConsoleStatus()
  const [picking, setPicking] = useState(false)
  const close = useCallback(() => {
    setPicking(false)
    document.querySelector<HTMLElement>('#consoles-folder')?.focus()
  }, [])
  return (
    <>
      <GamesFolder status={consoles} onChoose={() => setPicking(true)} panels />
      <VideoSources inSettings />
      <MusicSources inSettings />
      <EmbyJellyfin />
      <HdrSettings />
      <Emulators status={consoles} panels />
      {picking && (
        <OverStage>
          <FolderPicker onClose={close} />
        </OverStage>
      )}
    </>
  )
}
