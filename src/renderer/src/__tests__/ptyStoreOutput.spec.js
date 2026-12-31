import { describe, it, expect, vi, beforeEach } from 'vitest'

let onData
beforeEach(() => {
  vi.resetModules()
  onData = []
  window.shellApi = { onData: vi.fn((cb) => (onData.push(cb), () => onData.splice(onData.indexOf(cb), 1))) }
})

describe("a pane's live output", () => {
  it('one listener on the bridge for all the panes; each hears its own, kept in its history too', async () => {
    const { startCapture, onPaneOutput, getBuffer } = await import('../ptyStore')
    startCapture()
    const a = vi.fn()
    const b = vi.fn()
    const stop = onPaneOutput('a', a)
    onPaneOutput('b', b)
    expect(window.shellApi.onData).toHaveBeenCalledTimes(1)
    onData[0]({ id: 'a', data: 'one' })
    expect(a.mock.calls).toEqual([['one']])
    expect(b).not.toHaveBeenCalled()
    stop()
    onData[0]({ id: 'a', data: 'two' })
    expect(a).toHaveBeenCalledTimes(1)
    expect(getBuffer('a')).toBe('onetwo')
  })
  it('works before the capture starts', async () => {
    const { onPaneOutput } = await import('../ptyStore')
    const a = vi.fn()
    onPaneOutput('a', a)
    onData[0]({ id: 'b', data: 'x' })
    onData[0]({ id: 'a', data: 'y' })
    expect(a.mock.calls).toEqual([['y']])
  })
})
