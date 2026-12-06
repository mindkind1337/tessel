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
  const webContents = {}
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
    })
  }
  const handlers = {}
  const ctx = {
    mainWindow,
    ipcMain: { handle: (name, fn) => (handlers[name] = fn) },
    fromMainWindow: (event) => event.sender === webContents,
    CliError: Error,
    t: (k, en) => en
  }
  vm.createContext(ctx)
  vm.runInContext(slice('function cliFocusWindow() {', 'const cliHandlers = {'), ctx)
  return { ctx, mainWindow, handlers, calls, onTop: () => onTop, webContents }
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
