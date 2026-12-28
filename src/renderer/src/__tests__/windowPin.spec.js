// The toolbar's pin (App.vue): a saved setting, off by default, applied to the
// window as soon as it is known and whenever it changes; always in the toolbar
// (never in a narrow window's menu) and in the command palette. Run on App.vue's
// own code.
import { describe, it, expect, vi } from 'vitest'
import fs from 'fs'
import vm from 'vm'
import { join } from 'path'
import { reactive, ref, watch, computed, nextTick } from 'vue'
import { settings, loadSettings } from '../settings'
import { createClickThrough } from '../clickThrough'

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

  function load(state, { glassActive = false, frames = null } = {}) {
    const setAlwaysOnTop = vi.fn()
    const setWindowOpacity = vi.fn()
    const setWindowGlass = vi.fn()
    const glass = reactive({ active: glassActive, alpha: 1 })
    const paintGlass = vi.fn()
    const applyGlassAlpha = vi.fn()
    const setClickThrough = vi.fn()
    const setClickThroughKeys = vi.fn()
    // Click-through's keys from the main process, and the window's listeners.
    const keys = { send: null, off: vi.fn() }
    const onPinOpacityKey = vi.fn((cb) => ((keys.send = cb), keys.off))
    const listeners = {}
    const mounted = []
    const openMenu = ref(null)
    const dialog = ref(false)
    const ctx = {
      settings: state,
      watch,
      computed,
      ref,
      onBeforeUnmount: () => {},
      onMounted: (fn) => mounted.push(fn),
      createClickThrough: (deps) => createClickThrough({ ...deps, win: window }),
      dialogOpen: () => dialog.value,
      openMenu,
      document,
      glass,
      paintGlass,
      applyGlassAlpha,
      // Animation frames run by hand when given; none: shown at once.
      ...(frames ? { requestAnimationFrame: (fn) => (frames.push(fn), frames.length), cancelAnimationFrame: () => {} } : {}),
      window: {
        shellApi: { setAlwaysOnTop, setWindowOpacity, setWindowGlass, setClickThrough, setClickThroughKeys, onPinOpacityKey },
        addEventListener: (name, fn, opts) => (listeners[name] = { fn, opts }),
        removeEventListener: (name) => delete listeners[name]
      }
    }
    vm.createContext(ctx)
    vm.runInContext(slice('function toggleAlwaysOnTop() {', 'function applyGrid('), ctx)
    for (const fn of mounted) fn()
    return { ctx, setAlwaysOnTop, setWindowOpacity, setWindowGlass, setClickThrough, setClickThroughKeys, keys, listeners, openMenu, dialog, glass, paintGlass, applyGlassAlpha }
  }

  it('a click flips the saved setting, and the window follows it (the saved value at launch too)', async () => {
    const state = reactive({ alwaysOnTop: true, pinOpacity: 1 })
    const { ctx, setAlwaysOnTop } = load(state)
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

  it('pinned, the slider makes the whole window see-through; unpinned, it is opaque again', async () => {
    const state = reactive({ alwaysOnTop: true, pinOpacity: 0.6 })
    const { ctx, setWindowOpacity } = load(state)
    // A window saved pinned at 60% comes back at 60%.
    expect(setWindowOpacity).toHaveBeenLastCalledWith(0.6)
    expect(vm.runInContext('pinOpacityPercent.value', ctx)).toBe(60)
    ctx.setPinOpacity('35')
    await nextTick()
    expect(state.pinOpacity).toBe(0.35)
    expect(setWindowOpacity).toHaveBeenLastCalledWith(0.35)
    // Never below 20% nor above 100%; nonsense is ignored.
    ctx.setPinOpacity(5)
    expect(state.pinOpacity).toBe(0.2)
    ctx.setPinOpacity(250)
    expect(state.pinOpacity).toBe(1)
    ctx.setPinOpacity('x')
    expect(state.pinOpacity).toBe(1)
    ctx.setPinOpacity(45)
    await nextTick()
    // Unpinned: opaque, the slider's value kept for the next pin.
    state.alwaysOnTop = false
    await nextTick()
    expect(setWindowOpacity).toHaveBeenLastCalledWith(1)
    expect(state.pinOpacity).toBe(0.45)
    state.alwaysOnTop = true
    await nextTick()
    expect(setWindowOpacity).toHaveBeenLastCalledWith(0.45)
  })

  it('a window made see-through: the slider fades the backgrounds only, the window itself stays opaque', async () => {
    const state = reactive({ alwaysOnTop: true, pinOpacity: 0.5, theme: 'classic', glassWindow: true })
    const { ctx, setWindowOpacity, glass, paintGlass, applyGlassAlpha } = load(state, { glassActive: true })
    expect(glass.alpha).toBe(0.5)
    expect(paintGlass).toHaveBeenCalled()
    expect(applyGlassAlpha).toHaveBeenCalled()
    expect(setWindowOpacity).toHaveBeenLastCalledWith(1)
    ctx.setPinOpacity(30)
    await nextTick()
    expect(glass.alpha).toBe(0.3)
    expect(setWindowOpacity).toHaveBeenLastCalledWith(1)
    // Another theme: painted again; unpinned: backgrounds whole again.
    paintGlass.mockClear()
    state.theme = 'warp'
    await nextTick()
    expect(paintGlass).toHaveBeenCalledTimes(1)
    state.alwaysOnTop = false
    await nextTick()
    expect(glass.alpha).toBe(1)
  })

  it('the whole window: a change of opacity glides there in a few frames, no jump; a new target meanwhile is followed', async () => {
    const frames = []
    const run = () => frames.splice(0).forEach((fn) => fn())
    const state = reactive({ alwaysOnTop: true, pinOpacity: 0.2, theme: 'classic', glassWindow: false })
    const { ctx, setWindowOpacity } = load(state, { frames })
    // At launch: shown at once.
    expect(setWindowOpacity).toHaveBeenLastCalledWith(0.2)
    ctx.setPinOpacity(60)
    await nextTick()
    const seen = []
    for (let i = 0; i < 40 && frames.length; i++) {
      run()
      seen.push(setWindowOpacity.mock.calls.at(-1)[0])
    }
    // Every frame a bit closer, never past it, and there in well under 20 frames.
    expect(seen.length).toBeGreaterThan(3)
    expect(seen.length).toBeLessThan(20)
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1])
    expect(seen.at(-1)).toBe(0.6)
    expect(seen.every((a) => a <= 0.6)).toBe(true)
    // A new target halfway: one glide, toward the new value.
    ctx.setPinOpacity(20)
    await nextTick()
    run()
    ctx.setPinOpacity(100)
    await nextTick()
    for (let i = 0; i < 40 && frames.length; i++) run()
    expect(setWindowOpacity).toHaveBeenLastCalledWith(1)
    expect(frames).toHaveLength(0)
  })

  it('a see-through window: one change a frame at most, the latest asked (the browser glides it); never a frame per step of a glide', async () => {
    const frames = []
    const run = () => frames.splice(0).forEach((fn) => fn())
    const state = reactive({ alwaysOnTop: true, pinOpacity: 0.2, theme: 'classic', glassWindow: true })
    const { ctx, glass, applyGlassAlpha } = load(state, { glassActive: true, frames })
    expect(glass.alpha).toBe(0.2)
    applyGlassAlpha.mockClear()
    // Three notches before the next frame: one change, to the last value.
    ctx.setPinOpacity(30)
    await nextTick()
    ctx.setPinOpacity(40)
    await nextTick()
    ctx.setPinOpacity(50)
    await nextTick()
    expect(frames).toHaveLength(1)
    run()
    expect(glass.alpha).toBe(0.5)
    expect(applyGlassAlpha).toHaveBeenCalledTimes(1)
    expect(frames).toHaveLength(0)
  })

  it('the first pin has the window made see-through from the next start, so its top bar never fades', async () => {
    const state = reactive({ alwaysOnTop: false, pinOpacity: 1, theme: 'classic', glassWindow: false })
    const { setWindowGlass } = load(state)
    expect(setWindowGlass).not.toHaveBeenCalled()
    state.alwaysOnTop = true
    await nextTick()
    expect(setWindowGlass).toHaveBeenLastCalledWith(true)
    // Unpinned: kept, so the next pin is right at once.
    state.alwaysOnTop = false
    await nextTick()
    expect(state.glassWindow).toBe(true)
    expect(setWindowGlass).toHaveBeenCalledTimes(1)
    expect(settings.glassWindow).toBe(false) // off by default
  })

  it('click-through: off the top bar clicks go underneath, on it Tessel takes them; unpinning ends it', async () => {
    document.body.innerHTML = '<div class="toolbar"><button id="toggle">arrow</button></div><div class="pane"><div id="term">PS C:\\&gt;</div></div>'
    const move = (id) => document.getElementById(id).dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    const state = reactive({ alwaysOnTop: true, pinOpacity: 1, theme: 'classic', glassWindow: false })
    const { ctx, setClickThrough, openMenu } = load(state)
    ctx.toggleClickThrough()
    await nextTick()
    move('term')
    expect(setClickThrough).toHaveBeenLastCalledWith(true)
    move('toggle')
    expect(setClickThrough).toHaveBeenLastCalledWith(false)
    // Once per change, not at every move.
    setClickThrough.mockClear()
    move('toggle')
    expect(setClickThrough).not.toHaveBeenCalled()
    // A toolbar menu open and in use: everything stays clickable.
    vi.spyOn(document, 'hasFocus').mockReturnValue(true)
    openMenu.value = 'more'
    move('term')
    expect(setClickThrough).not.toHaveBeenCalled()
    openMenu.value = null
    move('term')
    expect(setClickThrough).toHaveBeenLastCalledWith(true)
    // Unpinned: off, clicks are Tessel's again, moves no longer change anything.
    state.alwaysOnTop = false
    await nextTick()
    await nextTick()
    expect(vm.runInContext('clickThrough.value', ctx)).toBe(false)
    expect(setClickThrough).toHaveBeenLastCalledWith(false)
    setClickThrough.mockClear()
    move('term')
    expect(setClickThrough).not.toHaveBeenCalled()
  })

  it('click-through turns its keys on and off with it (Ctrl+-, Ctrl++, Ctrl+0 work from the window underneath)', async () => {
    const state = reactive({ alwaysOnTop: true, pinOpacity: 1, theme: 'classic', glassWindow: false })
    const { ctx, setClickThroughKeys } = load(state)
    ctx.toggleClickThrough()
    await nextTick()
    expect(setClickThroughKeys).toHaveBeenLastCalledWith(true)
    ctx.toggleClickThrough()
    await nextTick()
    expect(setClickThroughKeys).toHaveBeenLastCalledWith(false)
    // Unpinned while on: given back too.
    ctx.toggleClickThrough()
    await nextTick()
    state.alwaysOnTop = false
    await nextTick()
    await nextTick()
    expect(setClickThroughKeys).toHaveBeenLastCalledWith(false)
  })

  it('those keys step the opacity by 10%: less, more, Ctrl+0 back to opaque; never under 20%; unpinned, nothing', () => {
    const state = reactive({ alwaysOnTop: true, pinOpacity: 0.5, theme: 'classic', glassWindow: false })
    const { keys } = load(state)
    keys.send('less')
    expect(state.pinOpacity).toBe(0.4)
    keys.send('more')
    keys.send('more')
    expect(state.pinOpacity).toBe(0.6)
    keys.send('reset')
    expect(state.pinOpacity).toBe(1)
    state.pinOpacity = 0.2
    keys.send('less')
    expect(state.pinOpacity).toBe(0.2)
    state.alwaysOnTop = false
    keys.send('more')
    expect(state.pinOpacity).toBe(0.2)
  })

  it('pinned, Ctrl+wheel sets the opacity (up, more visible) before a terminal scrolls; a plain wheel, or one already taken, is left alone', () => {
    const state = reactive({ alwaysOnTop: true, pinOpacity: 0.5, theme: 'classic', glassWindow: false })
    const { listeners } = load(state)
    const wheel = listeners.wheel
    expect(wheel.opts).toEqual({ capture: true, passive: false })
    const event = (over) => ({ ctrlKey: true, altKey: false, metaKey: false, deltaY: -100, defaultPrevented: false, preventDefault: vi.fn(), stopPropagation: vi.fn(), ...over })
    const up = event()
    wheel.fn(up)
    expect(state.pinOpacity).toBe(0.6)
    expect(up.preventDefault).toHaveBeenCalled()
    expect(up.stopPropagation).toHaveBeenCalled()
    wheel.fn(event({ deltaY: 100 }))
    expect(state.pinOpacity).toBe(0.5)
    const plain = event({ ctrlKey: false })
    wheel.fn(plain)
    wheel.fn(event({ defaultPrevented: true }))
    // The chat in use sets its text size with it.
    const chat = document.createElement('div')
    chat.dataset.ctrlWheel = 'own'
    const inChat = event({ target: chat.appendChild(document.createElement('p')) })
    wheel.fn(inChat)
    expect(inChat.preventDefault).not.toHaveBeenCalled()
    expect(state.pinOpacity).toBe(0.5)
    expect(plain.preventDefault).not.toHaveBeenCalled()
    state.alwaysOnTop = false
    wheel.fn(event())
    expect(state.pinOpacity).toBe(0.5)
  })

  // The pin group: the pin, and while pinned its slider and click-through.
  const group = () => slice('data-test="pin-group"', '<!-- Live Share:')

  it('the pin group is always in the bar: never one of the buttons a narrow window moves into its menu', () => {
    const open = source.slice(source.lastIndexOf('<div', source.indexOf('data-test="pin-group"')), source.indexOf('data-test="pin-group"'))
    expect(open).toContain('class="tb-pin"')
    expect(group()).not.toContain('tb-secondary')
    // No copy in the narrow window's menu any more.
    expect(source).not.toContain('pin-window-menu')
    expect(source).not.toContain('pin-opacity-menu')
    expect(source).not.toContain('click-through-menu')
    // It shrinks instead: a shorter slider, its percent in the tooltip at the narrowest.
    const css = fs.readFileSync(join(process.cwd(), 'src/renderer/src/style.css'), 'utf8')
    expect(css).toMatch(/\.toolbar\.tb-tight-2 \.tb-opacity input\[type='range'\] \{\s+width: 44px;/)
    expect(css).toMatch(/\.toolbar\.tb-tight-2 \.tb-opacity-value \{\s+display: none;/)
  })

  it('the click-through toggle shows only while pinned, beside the slider', () => {
    const g = group()
    const pinned = g.slice(g.indexOf('<template v-if="settings.alwaysOnTop">'))
    expect(pinned).toContain('data-test="click-through"')
    expect(slice('data-test="click-through"', '</button>')).toContain('@click="toggleClickThrough"')
  })

  it('opaque by default; a saved opacity outside 20%..100% is not taken', () => {
    expect(settings.pinOpacity).toBe(1)
    loadSettings({ pinOpacity: 0.1 })
    expect(settings.pinOpacity).toBe(1)
    loadSettings({ pinOpacity: '0.5' })
    expect(settings.pinOpacity).toBe(1)
    loadSettings({ pinOpacity: 0.55 })
    expect(settings.pinOpacity).toBe(0.55)
    loadSettings({ pinOpacity: 1 })
  })

  it('the slider shows only while pinned, right after the pin', () => {
    const g = group()
    const pinned = g.slice(g.indexOf('<template v-if="settings.alwaysOnTop">'))
    expect(pinned).toContain('data-test="pin-opacity"')
    const bar = slice('data-test="pin-opacity"', '</label>')
    expect(bar).toMatch(/type="range"\s+min="20"\s+max="100"/)
    expect(bar).toContain('@input="setPinOpacity($event.target.value)"')
  })

  it('in the toolbar (pressed when on) and in the command palette', () => {
    const toolbar = slice('data-test="pin-window"', '</button>')
    expect(toolbar).toContain(':aria-pressed="!!settings.alwaysOnTop"')
    expect(toolbar).toContain('@click="toggleAlwaysOnTop"')
    expect(source).toMatch(/add\(layout, settings\.alwaysOnTop \? t\('app\.cmd\.unpinWindow'[^\n]*toggleAlwaysOnTop/)
  })
})
