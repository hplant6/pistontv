import { expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {} }))
const { boxSystemOf } = await import('./power')

it('knows SteamOS and Bazzite, and nothing else', () => {
  expect(boxSystemOf('NAME="SteamOS"\nID=steamos\nID_LIKE=arch\n')).toBe('steamos')
  // As build_files/image-info.sh in Bazzite writes it.
  expect(boxSystemOf('NAME="Bazzite"\nRELEASE_TYPE=stable\nID=bazzite\nID_LIKE="fedora"\nVERSION_ID=43\n')).toBe('bazzite')
  expect(boxSystemOf('ID="bazzite"\n')).toBe('bazzite')
  expect(boxSystemOf('NAME="Ubuntu"\nID=ubuntu\nID_LIKE=debian\n')).toBe(null)
  // ID alone counts, not what it's like or its variant.
  expect(boxSystemOf('ID=fedora\nVARIANT_ID=bazzite\nID_LIKE="steamos"\n')).toBe(null)
  expect(boxSystemOf('')).toBe(null)
})
