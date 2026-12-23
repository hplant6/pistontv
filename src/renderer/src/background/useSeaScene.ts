import { useEffect, useState } from 'react'
import { DEFAULT_SUN_TIMES } from '../../../shared/sun'
import { WEATHER_CHANGED_EVENT } from '../components/LocationDialog'
import { BACKDROP_CHANGED_EVENT } from './SeaBackground'
import { heldMinutes, minutesOfDay, pinnedMinutes, sceneAt, type SceneState } from './timeOfDay'

const REFRESH = 5 * 60 * 1000

/** The Sea's moment of the day, as SeaBackground draws it, looked at every few minutes while `on`. */
export function useSeaScene(on: boolean): SceneState | undefined {
  const [scene, setScene] = useState<SceneState>()
  useEffect(() => {
    if (!on) return
    let gone = false
    const look = (): void => {
      void Promise.all([window.steamtv.getSunTimes(), window.steamtv.getBackdrop()]).then(([times, { time }]) => {
        const sun = times ?? DEFAULT_SUN_TIMES
        if (!gone) setScene(sceneAt(pinnedMinutes() ?? heldMinutes(time, sun) ?? minutesOfDay(new Date()), sun))
      })
    }
    look()
    const timer = setInterval(look, REFRESH)
    window.addEventListener(BACKDROP_CHANGED_EVENT, look)
    window.addEventListener(WEATHER_CHANGED_EVENT, look)
    return () => {
      gone = true
      clearInterval(timer)
      window.removeEventListener(BACKDROP_CHANGED_EVENT, look)
      window.removeEventListener(WEATHER_CHANGED_EVENT, look)
    }
  }, [on])
  return scene
}
