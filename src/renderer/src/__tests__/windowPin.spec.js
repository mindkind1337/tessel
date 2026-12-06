// The toolbar's pin (App.vue): a saved setting, off by default, applied to the
// window as soon as it is known and whenever it changes; in the toolbar, its
// narrow-window menu and the command palette. Run on App.vue's own code.
import { describe, it, expect, vi } from 'vitest'
import fs from 'fs'
import vm from 'vm'
import { join } from 'path'
import { reactive, watch, nextTick } from 'vue'
import { settings } from '../settings'

const source = fs.readFileSync(join(process.cwd(), 'src/renderer/src/App.vue'), 'utf8')
function slice(from, to) {
  const a = source.indexOf(from)
  const b = source.indexOf(to, a)
  if (a < 0 || b < 0) throw new Error(`App.vue changed: ${from}`)
  return source.slice(a, b)
}

describe("the toolbar's pin", () => {
  it('off by default', () => {
    expect(settings.alwaysOnTop).toBe(false)
  })

  it('a click flips the saved setting, and the window follows it (the saved value at launch too)', async () => {
    const state = reactive({ alwaysOnTop: true })
    const setAlwaysOnTop = vi.fn()
    const ctx = { settings: state, watch, window: { shellApi: { setAlwaysOnTop } } }
    vm.createContext(ctx)
    vm.runInContext(slice('function toggleAlwaysOnTop() {', 'function applyGrid('), ctx)
    // Applied at once: a window saved pinned comes back pinned.
    expect(setAlwaysOnTop).toHaveBeenLastCalledWith(true)
    ctx.toggleAlwaysOnTop()
    await nextTick()
    expect(state.alwaysOnTop).toBe(false)
    expect(setAlwaysOnTop).toHaveBeenLastCalledWith(false)
    ctx.toggleAlwaysOnTop()
    await nextTick()
    expect(setAlwaysOnTop).toHaveBeenLastCalledWith(true)
  })

  it('in the toolbar (pressed when on), in the narrow-window menu and in the command palette', () => {
    const toolbar = slice('data-test="pin-window"', '</button>')
    expect(toolbar).toContain(':aria-pressed="!!settings.alwaysOnTop"')
    expect(toolbar).toContain('@click="toggleAlwaysOnTop"')
    expect(slice('data-test="pin-window-menu"', '</button>')).toContain('menuAction(toggleAlwaysOnTop)')
    expect(source).toMatch(/add\(layout, settings\.alwaysOnTop \? t\('app\.cmd\.unpinWindow'[^\n]*toggleAlwaysOnTop/)
  })
})
