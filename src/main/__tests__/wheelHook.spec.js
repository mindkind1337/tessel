// The Ctrl+wheel helper (wheelHook.js): what it starts, what it says back,
// and that it never stays behind.
import { describe, it, expect, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import { createWheelHook, WHEEL_HOOK_SCRIPT } from '../wheelHook'
import { encodedCommand } from '../psHelper'
import { createPinWatch, pinWatchScript } from '../pinWatch'

function fakeSpawn() {
  const children = []
  const spawn = vi.fn((exe, args, opts) => {
    const child = new EventEmitter()
    child.exe = exe
    child.args = args
    child.opts = opts
    child.stdout = new EventEmitter()
    child.stdout.setEncoding = vi.fn()
    child.stderr = new EventEmitter()
    child.stdin = Object.assign(new EventEmitter(), { end: vi.fn() })
    child.kill = vi.fn(() => child.emit('exit', null))
    children.push(child)
    return child
  })
  return { spawn, children }
}

describe('the Ctrl+wheel helper', () => {
  it('starts PowerShell hidden with the hook script, once, on Windows only', () => {
    const { spawn, children } = fakeSpawn()
    const hook = createWheelHook({ spawn, onStep: vi.fn(), platform: 'win32', systemRoot: 'C:\\Windows' })
    expect(hook.start()).toBe(true)
    expect(hook.start()).toBe(true)
    expect(spawn).toHaveBeenCalledTimes(1)
    const [child] = children
    expect(child.exe).toBe('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe')
    expect(child.args.slice(0, 5)).toEqual(['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand'])
    expect(Buffer.from(child.args[5], 'base64').toString('utf16le')).toBe(WHEEL_HOOK_SCRIPT)
    expect(child.opts.windowsHide).toBe(true)
    // Not on another system.
    const other = fakeSpawn()
    expect(createWheelHook({ spawn: other.spawn, onStep: vi.fn(), platform: 'darwin' }).start()).toBe(false)
    expect(other.spawn).not.toHaveBeenCalled()
  })

  it('a notch with Ctrl held is a step (up more, down less), even split across reads; its other words go to the log', () => {
    const { spawn, children } = fakeSpawn()
    const onStep = vi.fn()
    const log = vi.fn()
    createWheelHook({ spawn, onStep, log, platform: 'win32' }).start()
    const out = children[0].stdout
    out.emit('data', 'ready\r\nmo')
    out.emit('data', 're\r\nless\r\n')
    expect(onStep.mock.calls).toEqual([['more'], ['less']])
    expect(log).toHaveBeenCalledWith('info', 'wheel helper: ready')
    out.emit('data', 'failed 5\r\n')
    expect(log).toHaveBeenLastCalledWith('warn', 'wheel helper: failed 5')
    // PowerShell's progress records are not news; a real error is.
    log.mockClear()
    children[0].stderr.emit('data', '#< CLIXML\r\n<Objs Version="1.1.0.1">')
    expect(log).not.toHaveBeenCalled()
    children[0].stderr.emit('data', 'Add-Type : cannot compile')
    expect(log).toHaveBeenCalledWith('warn', 'wheel helper: Add-Type : cannot compile')
  })

  it('stopped: its input closed (it quits by itself on that) and the process ended; it can start again after', () => {
    const { spawn, children } = fakeSpawn()
    const hook = createWheelHook({ spawn, onStep: vi.fn(), platform: 'win32' })
    hook.start()
    hook.stop()
    expect(children[0].stdin.end).toHaveBeenCalled()
    expect(children[0].kill).toHaveBeenCalled()
    expect(hook.running()).toBe(false)
    hook.stop()
    expect(hook.start()).toBe(true)
    expect(spawn).toHaveBeenCalledTimes(2)
  })

  it('its input failing as it closes (the helper just died) is not an uncaught error', () => {
    const { spawn, children } = fakeSpawn()
    createWheelHook({ spawn, onStep: vi.fn(), platform: 'win32' }).start()
    expect(() => children[0].stdin.emit('error', new Error('EPIPE'))).not.toThrow()
  })

  it('a helper that ends or cannot start on its own is forgotten, so the next start makes a new one', () => {
    const { spawn, children } = fakeSpawn()
    const hook = createWheelHook({ spawn, onStep: vi.fn(), log: vi.fn(), platform: 'win32' })
    hook.start()
    children[0].emit('exit', 1)
    expect(hook.running()).toBe(false)
    hook.start()
    children[1].emit('error', new Error('ENOENT'))
    expect(hook.running()).toBe(false)
    const failing = createWheelHook({ spawn: () => { throw new Error('no powershell') }, onStep: vi.fn(), log: vi.fn(), platform: 'win32' })
    expect(failing.start()).toBe(false)
  })

  it('the script: a low-level mouse hook that takes the wheel only with Ctrl held, and quits when its input closes', () => {
    expect(WHEEL_HOOK_SCRIPT).toContain('SetWindowsHookEx(14,')
    expect(WHEEL_HOOK_SCRIPT).toContain('wParam.ToInt32() == 0x020A && (GetAsyncKeyState(0x11) & 0x8000) != 0')
    expect(WHEEL_HOOK_SCRIPT).toContain('return new IntPtr(1);')
    expect(WHEEL_HOOK_SCRIPT).toContain('while (Console.In.ReadLine() != null) { } Environment.Exit(0);')
    expect(encodedCommand('ab')).toBe(Buffer.from('ab', 'utf16le').toString('base64'))
  })
})

describe("the pin's helper", () => {
  it("watches Tessel's window, tells when one lies over it, and is asked for nothing else", () => {
    const { spawn, children } = fakeSpawn()
    const onUnder = vi.fn()
    const pin = createPinWatch({ spawn, windowId: () => '1312528', onUnder, platform: 'win32' })
    expect(pin.ready()).toBe(false)
    pin.start()
    expect(Buffer.from(children[0].args[5], 'base64').toString('utf16le')).toContain('[TesselPin]::Run([IntPtr]::new(1312528), @(')
    children[0].stdout.emit('data', 'ready\r\nunder\r\nother\r\n')
    expect(pin.ready()).toBe(true)
    expect(onUnder).toHaveBeenCalledTimes(1)
    pin.stop()
    expect(pin.ready()).toBe(false)
    children[0].stdout.emit('data', 'under\r\n')
    expect(onUnder).toHaveBeenCalledTimes(1)
  })
  it('only a number goes into its script; the screenshot tool may stay over Tessel', () => {
    expect(() => pinWatchScript('1); calc')).toThrow()
    expect(pinWatchScript('5')).toContain("'SnippingTool'")
  })
})
