// A host that did not answer is not asked again for a moment (sshManager.js,
// DOWN_MS): the panes of a project then fail at once with the same words
// instead of each waiting through another round of tries. A real try still
// happens for the user's own test, for a terminal coming back after a lost
// link, and once that moment is over.
import { describe, it, expect } from 'vitest'
import { EventEmitter } from 'events'
import { createSshManager } from '../ssh/sshManager'
import { sshError } from '../ssh/sshConnection'

const spec = { host: 'dev.example', port: 22, username: 'me' }
function setup({ fail = () => sshError('network', { host: 'dev.example', port: 22, detail: 'ETIMEDOUT' }, true), downMs = 20000 } = {}) {
  const t = { clock: 1000, calls: 0, up: false, states: [] }
  const client = () => (t.client = Object.assign(new EventEmitter(), { end() {}, exec() {}, shell() {}, sftp() {} }))
  t.m = createSshManager({
    ask: async () => null,
    connect: async () => {
      t.calls++
      if (t.gate) await t.gate
      if (t.up) return client()
      throw fail()
    },
    retryDelays: [],
    now: () => t.clock,
    downMs,
    downAnswerMs: 5,
    onState: (_h, s) => t.states.push(s.status)
  })
  return t
}
const code = (p) => p.then(() => 'ok', (e) => e.code)

describe('a host that does not answer', () => {
  it('is tried once, then the next asks fail at once with the same error, until the moment is over', async () => {
    const t = setup()
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    expect(t.calls).toBe(1)
    // 15 panes and their steps: no new try.
    for (let i = 0; i < 15; i++) expect(await code(t.m.open('h', spec, 'exec', { command: 'true' }))).toBe('network')
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    expect(t.calls).toBe(1)
    t.clock += 19999
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    expect(t.calls).toBe(1)
    t.clock += 2
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    expect(t.calls).toBe(2)
  })

  it('asks that come while it is being tried share that one try', async () => {
    const t = setup()
    const all = await Promise.all([code(t.m.connectHost('h', spec)), code(t.m.connectHost('h', spec)), code(t.m.open('h', spec, 'shell', {}))])
    expect(all).toEqual(['network', 'network', 'network'])
    expect(t.calls).toBe(1)
  })

  it('the user’s own test and a terminal coming back really try each time', async () => {
    const t = setup()
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    expect(await code(t.m.connectHost('h', spec, { fresh: true }))).toBe('network')
    expect(await code(t.m.open('h', spec, 'shell', { fresh: true }))).toBe('network')
    expect(t.calls).toBe(3)
  })

  it('back up: a real try that works ends it for everyone', async () => {
    const t = setup()
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    t.up = true
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    expect(await code(t.m.connectHost('h', spec, { fresh: true }))).toBe('ok')
    expect(await code(t.m.connectHost('h', spec))).toBe('ok')
    expect(t.calls).toBe(2)
    // That connection gone, still inside the moment: the next ask really tries.
    t.client.emit('close')
    expect(await code(t.m.connectHost('h', spec))).toBe('ok')
    expect(t.calls).toBe(3)
    t.m.closeAll()
  })

  it('the answer from memory says the host’s error again, a moment later', async () => {
    const t = setup()
    await code(t.m.connectHost('h', spec))
    t.states.length = 0
    const p = code(t.m.open('h', spec, 'shell', {}))
    expect(t.states).toEqual([])
    expect(await p).toBe('network')
    expect(t.states).toEqual(['error'])
  })

  it('Disconnect while it is being tried: that failure is not remembered', async () => {
    const t = setup()
    let open
    t.gate = new Promise((r) => (open = r))
    const p = code(t.m.connectHost('h', spec))
    await Promise.resolve()
    t.m.disconnect('h')
    open()
    expect(await p).toBe('network')
    t.gate = null
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    expect(t.calls).toBe(2)
  })

  it('a timeout and a name not found count too; a refused sign-in or a cancel never does', async () => {
    for (const [c, kept] of [['timeout', true], ['dns', true], ['auth-failed', false], ['auth-cancelled', false], ['failed', false]]) {
      const t = setup({ fail: () => sshError(c, { host: 'dev.example', port: 22 }, c === 'timeout') })
      expect(await code(t.m.connectHost('h', spec))).toBe(c)
      expect(await code(t.m.connectHost('h', spec))).toBe(c)
      expect(t.calls).toBe(kept ? 1 : 2)
    }
  })

  it('Disconnect forgets it; another host is not concerned; downMs 0 turns it off', async () => {
    const t = setup()
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    expect(await code(t.m.connectHost('other', { ...spec, host: 'other.example' }))).toBe('network')
    expect(t.calls).toBe(2)
    t.m.disconnect('h')
    expect(await code(t.m.connectHost('h', spec))).toBe('network')
    expect(t.calls).toBe(3)
    const off = setup({ downMs: 0 })
    await code(off.m.connectHost('h', spec))
    await code(off.m.connectHost('h', spec))
    expect(off.calls).toBe(2)
  })
})
