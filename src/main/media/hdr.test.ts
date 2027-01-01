import { expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {} }))
const { hdrArgs, hdrScreenOf, layerRef } = await import('./hdr')

it("reads the screen's HDR from gamescope's properties", () => {
  const props = (supports: number, on: number): string => `GAMESCOPE_DISPLAY_SUPPORTS_HDR(CARDINAL) = ${supports}\nGAMESCOPE_DISPLAY_HDR_ENABLED(CARDINAL) = ${on}\n`
  expect(hdrScreenOf(props(1, 1))).toBe('on')
  expect(hdrScreenOf(props(1, 0))).toBe('off')
  expect(hdrScreenOf(props(0, 0))).toBe('none')
  expect(hdrScreenOf('GAMESCOPE_DISPLAY_SUPPORTS_HDR:  not found.\nGAMESCOPE_DISPLAY_HDR_ENABLED:  not found.\n')).toBe('unknown')
})

it("picks the layer of the runtime's own version", () => {
  expect(layerRef('org.freedesktop.Platform/x86_64/26.08\n')).toBe('org.freedesktop.Platform.VulkanLayer.gamescope/x86_64/26.08')
  expect(layerRef('org.kde.Platform/x86_64/6.9')).toBe(null)
  expect(layerRef('')).toBe(null)
})

it("lets mpv's sandbox reach gamescope", () => {
  expect(hdrArgs('gamescope-0', '/layers').sandbox).toEqual(['--filesystem=xdg-run/gamescope-0', '--env=ENABLE_GAMESCOPE_WSI=1', '--env=GAMESCOPE_WAYLAND_DISPLAY=gamescope-0', '--env=PISTONTV_PLAIN_QUEUES=1', '--env=VK_ADD_IMPLICIT_LAYER_PATH=/layers'])
})
