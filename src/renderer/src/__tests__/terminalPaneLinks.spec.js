// A click on a link a program wrote with a text of its own (OSC 8).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

const fx = vi.hoisted(() => ({ term: null }))
vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    constructor(options) {
      this.options = { ...options }
      this.rows = 24
      this.cols = 80
      this.modes = { mouseTrackingMode: 'none' }
      this.parser = { registerOscHandler() {}, registerCsiHandler() {} }
      this.buffer = { active: { baseY: 0, viewportY: 0, cursorY: 0, cursorX: 0, length: 1, getLine: () => null } }
      fx.term = this
      for (const m of ['loadAddon', 'registerLinkProvider', 'onScroll', 'onWriteParsed', 'onData', 'onResize', 'onSelectionChange', 'onBell', 'attachCustomKeyEventHandler', 'clearSelection', 'focus', 'dispose', 'scrollToBottom']) this[m] = () => {}
    }
    write(_d, cb) {
      cb && cb()
    }
    open(host) {
      this.element = document.createElement('div')
      this.textarea = document.createElement('textarea')
      this.element.append(this.textarea)
      host.append(this.element)
    }
    getSelection() {
      return ''
    }
    hasSelection() {
      return false
    }
  }
}))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    proposeDimensions() {
      return { cols: 80, rows: 24 }
    }
    fit() {}
  }
}))
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }))
vi.mock('@xterm/addon-search', () => ({
  SearchAddon: class {
    onDidChangeResults() {}
  }
}))
vi.mock('@xterm/addon-webgl', () => ({ WebglAddon: class {} }))
import TerminalPane from '../components/TerminalPane.vue'

describe('a link with a text of its own, clicked in a terminal', () => {
  let wrapper, ctx, previousApi
  const click = async (uri, event = {}) => {
    fx.term.options.linkHandler.activate(event, uri)
    await flushPromises()
  }
  const pane = (node = {}) => {
    wrapper = mount(TerminalPane, {
      props: { node: { id: 'p1', kind: 'shell', type: 'leaf', title: 'x', shellId: 'pwsh', ...node } },
      global: { provide: { panelCtx: ctx } },
      attachTo: document.body
    })
  }
  beforeEach(() => {
    previousApi = window.shellApi
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
    window.shellApi = {
      resizePty: vi.fn(),
      writePty: vi.fn(),
      onData: () => () => {},
      onExit: () => () => {},
      openFile: vi.fn(),
      resolveFiles: vi.fn(async ({ paths }) => Object.fromEntries(paths.map((p) => [p, p.includes('gone') ? null : { path: p, kind: 'file' }])))
    }
    ctx = {
      activeId: ref('elsewhere'),
      broadcast: ref(false),
      maximizedId: ref(null),
      highlightId: ref(null),
      voiceName: ref('English'),
      voiceLabel: ref(''),
      voiceLanguages: ref([]),
      teamById: () => null,
      trackOf: () => null,
      setActive: vi.fn(),
      routeInput: vi.fn(),
      toast: vi.fn(),
      openTarget: vi.fn()
    }
  })
  afterEach(() => {
    wrapper?.unmount()
    window.shellApi = previousApi
    vi.unstubAllGlobals()
  })

  it('a file: link opens the file in Tessel, never in its own program', async () => {
    pane()
    await click('file:///C:/work/page.html', { shiftKey: true })
    expect(ctx.openTarget).toHaveBeenCalledWith(expect.objectContaining({ path: 'C:/work/page.html' }), expect.anything())
    expect(window.shellApi.openFile).not.toHaveBeenCalled()
  })
  it('says so when the file is not there; a network share is never looked up', async () => {
    pane()
    await click('file:///C:/work/gone.html')
    expect(ctx.toast).toHaveBeenCalledTimes(1)
    window.shellApi.resolveFiles.mockClear()
    await click('file://evil.example/share/a.html')
    expect(window.shellApi.resolveFiles).not.toHaveBeenCalled()
    expect(ctx.openTarget).not.toHaveBeenCalled()
  })
  it("on an SSH host: the host's file, and a plain click though tmux holds the mouse", async () => {
    pane({ remoteHostId: 'ssh-h1', remotePath: '/srv' })
    fx.term.modes.mouseTrackingMode = 'drag'
    await click('file:///srv/page.html')
    expect(ctx.openTarget.mock.calls[0][0].path).toBe('ssh://ssh-h1/srv/page.html')
    await click('https://example.com/x')
    expect(ctx.openTarget.mock.calls[1][0]).toBe('https://example.com/x')
  })
  it('here, a program that took the mouse keeps the plain click', async () => {
    pane()
    fx.term.modes.mouseTrackingMode = 'drag'
    await click('https://example.com/x')
    expect(ctx.openTarget).not.toHaveBeenCalled()
    await click('javascript:alert(1)', { shiftKey: true })
    expect(ctx.openTarget).not.toHaveBeenCalled()
  })
})
