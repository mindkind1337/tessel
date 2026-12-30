// @vitest-environment node
// The see-through window can be snapped by Windows (snapFrame.js): the helper
// that gives it its frame back, and that only that window gets it.
import { describe, it, expect, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import { join } from 'node:path'
import { createSnapFrame, snapFrameScript } from '../snapFrame'

function start(options = {}) {
  const child = new EventEmitter()
  child.stdout = Object.assign(new EventEmitter(), { setEncoding: vi.fn() })
  child.stderr = new EventEmitter()
  child.stdin = Object.assign(new EventEmitter(), { end: vi.fn() })
  child.kill = vi.fn()
  const spawn = vi.fn(() => child)
  const log = vi.fn()
  const snap = createSnapFrame({ spawn, windowId: () => '853450', size: { width: 1280, height: 800 }, log, platform: 'win32', ...options })
  const started = snap.start()
  return { child, spawn, log, snap, started }
}

describe("the see-through window's snap frame", () => {
  it('asks for the frame of the window it was given, with its own size, and says how it went', () => {
    const { child, spawn, log, snap } = start()
    const script = Buffer.from(spawn.mock.calls[0][1].at(-1), 'base64').toString('utf16le')
    expect(script).toContain('[TesselSnap]::Give([IntPtr]::new(853450), 1280, 800)')
    child.stdout.emit('data', 'framed\r\n')
    expect(log).toHaveBeenLastCalledWith('info', 'snap helper: the see-through window can be snapped')
    child.stdout.emit('data', 'refused\r\n')
    expect(log).toHaveBeenLastCalledWith('warn', 'snap helper: refused')
    // It ends by itself: a window made again later gets its frame too.
    child.emit('exit', 0)
    expect(snap.running()).toBe(false)
    snap.start()
    expect(spawn).toHaveBeenCalledTimes(2)
  })

  it('only on Windows', () => {
    const { spawn, started } = start({ platform: 'linux' })
    expect(started).toBe(false)
    expect(spawn).not.toHaveBeenCalled()
  })

  it('both the sizing frame and the caption, without moving, raising or activating the window', () => {
    const script = snapFrameScript('Give', '5')
    expect(script).toContain('FRAME = 0x00C40000')
    expect(script).toContain('SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0037)')
    // Its drawing is off before it is there, or the window is no longer see-through.
    expect(script.indexOf('DwmSetWindowAttribute(h, 2, ref never, 4)')).toBeGreaterThan(0)
    expect(script.indexOf('DwmSetWindowAttribute(h, 2, ref never, 4)')).toBeLessThan(script.indexOf('Style(h, before | FRAME)'))
    expect(script).toContain('Style(h, before); return "undone: the frame showed"')
    // Maximizing raises a window: only the one in use is.
    expect(script).toContain('if (!IsZoomed(h) && GetForegroundWindow() == h && Own(')
  })

  // Electron's restore button only sizes a transparent window: nothing happens
  // to one Windows maximized itself.
  it('restored by its button while Windows holds it maximized: Windows is asked; not when it comes back from the taskbar', () => {
    const { spawn, snap } = start()
    const win = Object.assign(new EventEmitter(), { maximized: true, isMaximized: () => win.maximized, isDestroyed: () => false })
    snap.follow(win)
    const asked = () => spawn.mock.calls.length - 1
    win.emit('minimize')
    win.emit('restore')
    expect(asked()).toBe(0)
    win.emit('restore')
    expect(asked()).toBe(1)
    expect(Buffer.from(spawn.mock.calls[1][1].at(-1), 'base64').toString('utf16le')).toContain('[TesselSnap]::Restore([IntPtr]::new(853450), 1280, 800)')
    // Back to its size: nothing to ask.
    win.maximized = false
    win.emit('restore')
    expect(asked()).toBe(1)
  })

  it('only its two orders and numbers go into its script', () => {
    expect(() => snapFrameScript('Give(0); calc', '5')).toThrow()
    expect(() => snapFrameScript('Give', '1); calc')).toThrow()
    expect(() => snapFrameScript('Give', '5', { width: '1); calc', height: 800 })).toThrow()
    expect(() => snapFrameScript('Give', '5', { width: 1280, height: 0 })).toThrow()
  })

  it('the window asks for it once maximized, and only when it is see-through', () => {
    const source = fs.readFileSync(join(process.cwd(), 'src/main/index.js'), 'utf8')
    const create = source.slice(source.indexOf('function createWindow() {'), source.indexOf("mainWindow.on('closed'"))
    expect(create).toMatch(/mainWindow\.maximize\(\)\s+\/\/[^\n]*\s+if \(windowGlass\) \{\s+snapFrame\.start\(\)\s+snapFrame\.follow\(mainWindow\)\s+\}/)
    expect(create.match(/snapFrame/g)).toHaveLength(2)
  })
})
