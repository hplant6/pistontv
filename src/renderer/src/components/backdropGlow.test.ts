import { expect, it, vi } from 'vitest'
import { heldMinutes, sceneAt } from '../background/timeOfDay'
import { currentGlow, glowOf, setGlow, watchGlow, type GlowColors } from './backdropGlow'

const colors: GlowColors = { dotWave: 'grey', hexField: 'emerald', diamond: 'white', studio: 'orange', drift: 'dusk', tunnel: 'ice' }

it("takes a backdrop's light from the colours picked for it", () => {
  const green = glowOf('hexfield', colors)
  const violet = glowOf('hexfield', { ...colors, hexField: 'violet' })
  expect((green.edge >> 8) & 255).toBeGreaterThan(green.edge >> 16)
  expect(violet.edge & 255).toBeGreaterThan((violet.edge >> 8) & 255)
  // Your own pictures, and white light: no tint.
  expect(glowOf('custom', colors).edge).toBe(0xffffff)
  expect(glowOf('diamond', colors).edge).toBe(0xffffff)
})

it("lights models in the Studio's own color", () => {
  expect(glowOf('studio', colors)).toEqual({ floor: 0x9a6a3c, edge: 0xffcf96 })
  const blue = glowOf('studio', { ...colors, studio: 'blue' }).floor
  expect(blue & 255).toBeGreaterThan(blue >> 16)
})

it("follows the Sea's time of day", () => {
  const sun = { sunrise: 420, sunset: 1020 }
  const at = (time: 'day' | 'sunset' | 'night') => glowOf('sea', { ...colors, sea: sceneAt(heldMinutes(time, sun)!, sun) }).edge
  const red = (c: number) => c >> 16
  const blue = (c: number) => c & 255
  expect(blue(at('day'))).toBeGreaterThan(red(at('day')))
  expect(red(at('sunset'))).toBeGreaterThan(blue(at('sunset')))
  expect(blue(at('night'))).toBeGreaterThan(red(at('night')))
})

it('tells the scenes only when it changes, and not once they stop', () => {
  const tell = vi.fn()
  const stop = watchGlow(tell)
  setGlow({ floor: 1, edge: 2 })
  setGlow({ floor: 1, edge: 2 })
  expect(tell).toHaveBeenCalledTimes(1)
  expect(currentGlow()).toEqual({ floor: 1, edge: 2 })
  stop()
  setGlow({ floor: 3, edge: 4 })
  expect(tell).toHaveBeenCalledTimes(1)
})

it("lights models in Gradient Drift's colors", () => {
  expect(glowOf('drift', { ...colors, drift: 'tide' }).edge & 255).toBeGreaterThan(glowOf('drift', { ...colors, drift: 'ember' }).edge & 255)
})
