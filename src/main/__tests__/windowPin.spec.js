// @vitest-environment node
// The toolbar's pin keeps Tessel's window above every other window
// (window:setAlwaysOnTop), and bringing the window to the front for the tessel
// command (cliFocusWindow) leaves a pinned window pinned. Run on index.js's own
// code.
import { describe, it, expect, vi } from 'vitest'
import fs from 'fs'
import vm from 'vm'
import { join } from 'path'

const source = fs.readFileSync(join(process.cwd(), 'src/main/index.js'), 'utf8')
function slice(from, to) {
  const a = source.indexOf(from)
  const b = source.indexOf(to, a)
  if (a < 0 || b < 0) throw new Error(`index.js changed: ${from}`)
  return source.slice(a, b)
}

function load({ pinned = false } = {}) {
  let onTop = pinned
  const calls = []
  const sent = []
  const webContents = { send: (channel, value) => sent.push([channel, value]) }
  const mainWindow = {
    webContents,
    isDestroyed: () => false,
    isMinimized: () => false,
    restore: vi.fn(),
    show: vi.fn(),
    focus: vi.fn(() => calls.push('focus')),
    isAlwaysOnTop: () => onTop,
    setAlwaysOnTop: vi.fn((on) => {
      onTop = on
      calls.push(on)
    }),
    opacity: 1,
    setOpacity: vi.fn((v) => (mainWindow.opacity = v)),
    getOpacity: () => mainWindow.opacity,
    setIgnoreMouseEvents: vi.fn(),
    isVisible: () => true,
    focused: false,
    isFocused: () => mainWindow.focused,
    moveTop: vi.fn()
  }
  const handlers = {}
  const saved = {}
  // The pin guard's interval, run by hand.
  const timers = { ticks: [], cleared: 0 }
  // The system-wide keys: one held by another app is refused.
  const shortcuts = new Map()
  const wheel = { start: vi.fn(), stop: vi.fn() }
  const watch = { isReady: false, start: vi.fn(), stop: vi.fn(), ready: () => watch.isReady }
  const globalShortcut = {
    refused: new Set(),
    register: vi.fn((accelerator, fn) => (globalShortcut.refused.has(accelerator) ? false : (shortcuts.set(accelerator, fn), true))),
    unregister: vi.fn((accelerator) => shortcuts.delete(accelerator))
  }
  // Tessel's other windows, and the one of its windows that has the focus.
  const own = { all: [mainWindow], focused: null }
  const ctx = {
    BrowserWindow: { getAllWindows: () => own.all, getFocusedWindow: () => own.focused },
    setInterval: (fn) => (timers.ticks.push(fn), { unref() {} }),
    clearInterval: () => timers.cleared++,
    globalShortcut,
    // The Ctrl+wheel helper (wheelHook.js has its own spec).
    createWheelHook: () => wheel,
    // The helper that sees a window over Tessel (pinWatch.js has its own spec).
    createPinWatch: (deps) => ((watch.deps = deps), watch),
    // The see-through window's snap frame (snapFrame.js has its own spec).
    createSnapFrame: () => ({ start: vi.fn(), follow: vi.fn() }),
    spawn: vi.fn(),
    log: { warn: vi.fn(), info: vi.fn() },
    mainWindow,
    ipcMain: { handle: (name, fn) => (handlers[name] = fn) },
    fromMainWindow: (event) => event.sender === webContents,
    CliError: Error,
    t: (k, en) => en,
    // The see-through window's saved choice (window-glass.json).
    fs: { writeFileSync: (file, text) => (saved[file] = text) },
    glassFile: () => 'window-glass.json',
    glassAsked: () => (saved['window-glass.json'] ? JSON.parse(saved['window-glass.json']).on === true : false),
    windowGlass: false,
    WINDOW_SIZE: { width: 1280, height: 800 }
  }
  vm.createContext(ctx)
  vm.runInContext(slice('function cliFocusWindow() {', 'const cliHandlers = {'), ctx)
  return { ctx, mainWindow, handlers, calls, onTop: () => onTop, webContents, timers, shortcuts, globalShortcut, sent, wheel, own, watch }
}

describe('pinning the window above the others', () => {
  it('the pin sets it on top, and unpinning takes it off; only for the main window', () => {
    const { handlers, webContents, onTop, mainWindow } = load()
    const set = handlers['window:setAlwaysOnTop']
    expect(set({ sender: webContents }, true)).toBe(true)
    expect(onTop()).toBe(true)
    expect(set({ sender: webContents }, false)).toBe(false)
    expect(onTop()).toBe(false)
    // Anything but true unpins; another page cannot pin the window.
    set({ sender: webContents }, true)
    expect(set({ sender: webContents }, 'yes')).toBe(false)
    expect(set({ sender: {} }, true)).toBe(false)
    expect(mainWindow.setAlwaysOnTop).toHaveBeenLastCalledWith(false)
  })

  it('the see-through slider sets the whole window, never below 20%; anything else puts it back opaque', () => {
    const { handlers, webContents, mainWindow } = load({ pinned: true })
    const set = handlers['window:setOpacity']
    expect(set({ sender: webContents }, 0.6)).toBe(0.6)
    expect(set({ sender: webContents }, 0.05)).toBe(0.2)
    expect(set({ sender: webContents }, 3)).toBe(1)
    set({ sender: webContents }, 0.5)
    expect(set({ sender: webContents }, 'half')).toBe(1)
    expect(set({ sender: webContents }, NaN)).toBe(1)
    // Another page cannot change it.
    set({ sender: webContents }, 0.4)
    expect(set({ sender: {} }, 1)).toBe(1)
    expect(mainWindow.opacity).toBe(0.4)
  })

  it('the transparent window is saved for the next start; the window as it is now is said too', () => {
    const { handlers, webContents } = load()
    const set = handlers['window:setGlass']
    expect(set({ sender: webContents }, true)).toEqual({ active: false, asked: true })
    expect(set({ sender: webContents }, 'yes')).toEqual({ active: false, asked: false })
    // Another page cannot ask for it.
    expect(set({ sender: {} }, true)).toEqual({ active: false, asked: false })
  })

  it('a window made see-through: created transparent, its title bar strip clear, the page told', () => {
    const create = slice('function createWindow() {', 'webviewTag: true')
    expect(create).toContain('windowGlass = glassAsked()')
    expect(create).toContain("backgroundColor: windowGlass ? '#00000000' : '#101216'")
    expect(create).toContain('...(windowGlass ? { transparent: true } : {})')
    expect(create).toContain("color: windowGlass ? '#00000000' : '#101216'")
    expect(create).toContain("...(windowGlass ? ['--tessel-glass'] : [])")
    expect(slice("ipcMain.on('window:theme'", 'height: 39 })')).toContain("...(windowGlass ? { color: '#00000000' } : {})")
  })

  it('click-through: clicks pass to the window underneath while the moves still reach the page; only for the main window', () => {
    const { handlers, webContents, mainWindow } = load({ pinned: true })
    const set = handlers['window:setClickThrough']
    expect(set({ sender: webContents }, true)).toBe(true)
    expect(mainWindow.setIgnoreMouseEvents).toHaveBeenLastCalledWith(true, { forward: true })
    expect(set({ sender: webContents }, 'yes')).toBe(false)
    expect(mainWindow.setIgnoreMouseEvents).toHaveBeenLastCalledWith(false, { forward: true })
    mainWindow.setIgnoreMouseEvents.mockClear()
    expect(set({ sender: {} }, true)).toBe(false)
    expect(mainWindow.setIgnoreMouseEvents).not.toHaveBeenCalled()
  })

  it('a page loading again or gone never leaves the window unclickable', () => {
    const create = slice('function createWindow() {', "mainWindow.on('closed'")
    // The page itself only, not a frame in it (an HTML preview).
    expect(create).not.toContain("on('did-start-loading'")
    expect(create).toMatch(/on\('render-process-gone', \(\) => \{\s+if \(!win\.isDestroyed\(\)\) win\.setIgnoreMouseEvents\(false\)/)
    // Click-through's keys are given back to the system too.
    expect(create).toMatch(/on\('did-start-navigation', \(details\) => \{\s+if \(!details \|\| !details\.isMainFrame \|\| details\.isSameDocument\) return\s+if \(!win\.isDestroyed\(\)\) win\.setIgnoreMouseEvents\(false\)\s+setClickThroughKeys\(false\)/)
    expect(create).toMatch(/on\('render-process-gone', \(\) => \{\s+if \(!win\.isDestroyed\(\)\) win\.setIgnoreMouseEvents\(false\)\s+setClickThroughKeys\(false\)/)
    expect(slice("mainWindow.on('closed', () => {", 'mainWindow = null')).toContain('setClickThroughKeys(false)')
  })

  it("click-through keys: Ctrl+- / Ctrl++ / Ctrl+0 are the system's while the mode is on, and tell the page; given back when it goes off", () => {
    const { handlers, webContents, shortcuts, globalShortcut, sent, wheel } = load({ pinned: true })
    globalShortcut.refused.add('CommandOrControl+numadd')
    const taken = handlers['window:setClickThroughKeys']({ sender: webContents }, true)
    // Ctrl+wheel from any window comes with them.
    expect(wheel.start).toHaveBeenCalled()
    // One held by another app is left out, the others are taken.
    expect(taken).toEqual(['CommandOrControl+-', 'CommandOrControl+numsub', 'CommandOrControl+=', 'CommandOrControl+Plus', 'CommandOrControl+0', 'CommandOrControl+num0'])
    // Never Esc: the program in front, and Tessel's own search, need it.
    expect(shortcuts.has('Escape')).toBe(false)
    shortcuts.get('CommandOrControl+-')()
    shortcuts.get('CommandOrControl+Plus')()
    shortcuts.get('CommandOrControl+0')()
    expect(sent).toEqual([
      ['window:pinOpacityKey', 'less'],
      ['window:pinOpacityKey', 'more'],
      ['window:pinOpacityKey', 'reset']
    ])
    // Turned on again: nothing taken twice.
    handlers['window:setClickThroughKeys']({ sender: webContents }, true)
    expect(shortcuts.size).toBe(6)
    // Off: every key given back.
    expect(handlers['window:setClickThroughKeys']({ sender: webContents }, false)).toEqual([])
    expect(shortcuts.size).toBe(0)
    expect(wheel.stop).toHaveBeenCalled()
    // Only the main window asks.
    expect(handlers['window:setClickThroughKeys']({ sender: {} }, true)).toEqual([])
    expect(shortcuts.size).toBe(0)
  })

  it('pinned, Tessel takes its place on top again when a window pushes it down (Alt+Tab to a game), without taking the focus', () => {
    const { handlers, webContents, mainWindow, timers } = load()
    handlers['window:setAlwaysOnTop']({ sender: webContents }, true)
    // The highest level Windows has for a window kept on top.
    expect(mainWindow.setAlwaysOnTop).toHaveBeenLastCalledWith(true, 'screen-saver')
    expect(timers.ticks).toHaveLength(1)
    const tick = timers.ticks[0]
    const raised = () => mainWindow.setAlwaysOnTop.mock.calls.length
    const pinnedAt = raised()
    // Another window in front: back on top (the level set again), never
    // activated, never moved or resized.
    tick()
    expect(raised()).toBe(pinnedAt + 2)
    expect(mainWindow.setAlwaysOnTop).toHaveBeenLastCalledWith(true, 'screen-saver')
    expect(mainWindow.focus).not.toHaveBeenCalled()
    expect(mainWindow.moveTop).not.toHaveBeenCalled()
    // Tessel in front itself, or minimized: left as it is.
    mainWindow.focused = true
    tick()
    mainWindow.focused = false
    mainWindow.isMinimized = () => true
    tick()
    expect(raised()).toBe(pinnedAt + 2)
    mainWindow.isMinimized = () => false
    // Unpinned: the guard stops, and a tick left over does nothing.
    handlers['window:setAlwaysOnTop']({ sender: webContents }, false)
    const unpinnedAt = raised()
    expect(timers.cleared).toBeGreaterThan(0)
    tick()
    expect(raised()).toBe(unpinnedAt)
  })

  it('with its helper, Tessel moves back on top only when a window lies over it: not over the screenshot tool or a menu', () => {
    const { handlers, webContents, mainWindow, timers, watch } = load()
    handlers['window:setAlwaysOnTop']({ sender: webContents }, true)
    expect(watch.start).toHaveBeenCalled()
    watch.isReady = true
    const raised = mainWindow.setAlwaysOnTop.mock.calls.length
    timers.ticks[0]()
    expect(mainWindow.setAlwaysOnTop.mock.calls.length).toBe(raised)
    watch.deps.onUnder()
    // Off then on: the same level again changed nothing.
    expect(mainWindow.setAlwaysOnTop.mock.calls.slice(raised)).toEqual([[false], [true, 'screen-saver']])
    handlers['window:setAlwaysOnTop']({ sender: webContents }, false)
    expect(watch.stop).toHaveBeenCalled()
  })

  it("a PDF's own window is pinned with Tessel, and Tessel is never put over the one in use", () => {
    const { handlers, webContents, mainWindow, timers, own } = load()
    const pdf = { isDestroyed: () => false, getParentWindow: () => null, setAlwaysOnTop: vi.fn() }
    const dialog = { isDestroyed: () => false, getParentWindow: () => mainWindow, setAlwaysOnTop: vi.fn() }
    own.all.push(pdf, dialog)
    handlers['window:setAlwaysOnTop']({ sender: webContents }, true)
    expect(pdf.setAlwaysOnTop).toHaveBeenLastCalledWith(true, 'screen-saver')
    expect(dialog.setAlwaysOnTop).not.toHaveBeenCalled()
    const raised = mainWindow.setAlwaysOnTop.mock.calls.length
    own.focused = pdf
    timers.ticks[0]()
    expect(mainWindow.setAlwaysOnTop.mock.calls.length).toBe(raised)
    own.focused = null
    timers.ticks[0]()
    expect(mainWindow.setAlwaysOnTop.mock.calls.length).toBe(raised + 2)
    handlers['window:setAlwaysOnTop']({ sender: webContents }, false)
    expect(pdf.setAlwaysOnTop).toHaveBeenLastCalledWith(false)
  })

  it('losing the focus while pinned brings it back on top a moment later; closing the window stops the guard', () => {
    const create = slice('function createWindow() {', "mainWindow.on('closed', () => {")
    expect(create).toContain("mainWindow.on('blur', () => setTimeout(pinGuardTick, 150))")
    expect(slice("mainWindow.on('closed', () => {", 'mainWindow = null')).toContain('guardPin(false)')
  })

  it('bringing the window to the front (tessel command) keeps a pinned window pinned', () => {
    const pinned = load({ pinned: true })
    pinned.ctx.cliFocusWindow()
    expect(pinned.calls).toEqual([true, 'focus'])
    expect(pinned.onTop()).toBe(true)
    // Not pinned: on top for a moment only, as before.
    const free = load()
    free.ctx.cliFocusWindow()
    expect(free.calls).toEqual([true, 'focus', false])
    expect(free.onTop()).toBe(false)
  })
})
