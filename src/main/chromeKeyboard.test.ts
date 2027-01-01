import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {}, screen: {} }))
const { hasVariable, moduleList } = await import('./chromeKeyboard')

describe("Chrome's on-screen keyboard", () => {
  it("lists pistonTV's input method as Steam's, and keeps the runtime's own", () => {
    const list = moduleList('/x/im-pistontv.so', '"/usr/lib/im-ibus.so"\n"ibus" "IBus" "" "" ""\n')
    expect(list.split('\n').slice(0, 2)).toEqual(['"/x/im-pistontv.so"', expect.stringMatching(/^"Steam" ("[^"]*" ?){4}$/)])
    expect(list).toContain('\n\n"/usr/lib/im-ibus.so"\n"ibus"')
  })

  it('knows when the override is in place already', () => {
    const shown = '[Context]\nfilesystems=/run/udev:ro;\n\n[Environment]\nGTK_IM_MODULE_FILE=/x/immodules.cache\n'
    expect(hasVariable(shown, 'GTK_IM_MODULE_FILE', '/x/immodules.cache')).toBe(true)
    expect(hasVariable(shown, 'GTK_IM_MODULE_FILE', '/y/immodules.cache')).toBe(false)
    expect(hasVariable('', 'GTK_IM_MODULE_FILE', '/x/immodules.cache')).toBe(false)
  })
})
