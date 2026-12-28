import { describe, it, expect, vi } from 'vitest'
import { createLiveTalk } from '../liveTalk'

const ok = (body) => ({ ok: true, json: async () => body })
const flush = () => new Promise((r) => setTimeout(r, 5))

// A listening program that answers /heard with the given news, then waits.
function program(news = [], { there = true } = {}) {
  const calls = []
  const fetchImpl = vi.fn(async (url, opts = {}) => {
    const path = url.replace('http://127.0.0.1:48100', '')
    calls.push(opts.body ? `${path} ${opts.body}` : path)
    if (!there) throw new TypeError('Failed to fetch')
    if (path === '/') return ok({ ears: { n: 7 } })
    if (path === '/listen') return ok({ ok: true })
    const next = news.shift()
    if (!next) return new Promise(() => {})
    if (next instanceof Error) throw next
    return ok(next)
  })
  return { fetchImpl, calls }
}
function talk(p, over = {}) {
  const deliver = vi.fn()
  const failed = vi.fn()
  return { deliver, failed, ...createLiveTalk({ deliver, failed, exists: () => true, fetchImpl: p.fetchImpl, pause: async () => {}, ...over }) }
}

describe('live talk', () => {
  it('sends what is heard to the pane, once, and follows the state', async () => {
    const p = program([
      { on: true, ready: true, talking: false, seen: '110', said: [] },
      { on: true, ready: true, talking: true, seen: '111', said: [{ n: 8, text: 'Allo Claude' }] }
    ])
    const t = talk(p)
    expect(await t.toggle('p1')).toBe(true)
    await flush()
    expect(t.deliver.mock.calls).toEqual([['p1', 'Allo Claude']])
    expect(t.live).toMatchObject({ paneId: 'p1', state: 'hearing' })
    expect(p.calls.filter((c) => c.startsWith('/heard'))).toEqual(['/heard?after=7&seen=&wait=15', '/heard?after=7&seen=110&wait=15', '/heard?after=8&seen=111&wait=15'])
  })
  it('a second click stops the listening', async () => {
    const p = program([{ on: true, ready: true, seen: '110' }])
    const t = talk(p)
    await t.toggle('p1')
    await flush()
    await t.toggle('p1')
    expect(t.live).toMatchObject({ paneId: null, state: 'off' })
    expect(p.calls.at(-1)).toBe('/listen {"on":false}')
  })
  it('says when the program is not there, and stays off', async () => {
    const t = talk(program([], { there: false }))
    expect(await t.toggle('p1')).toBe(false)
    expect(t.live.state).toBe('off')
  })
  it('moved to another pane while the program is gone: off everywhere, not left on for the first', async () => {
    const p = program()
    let there = true
    const t = talk({ fetchImpl: (url, o) => (there ? p.fetchImpl(url, o) : Promise.reject(new TypeError('Failed to fetch'))) })
    await t.toggle('p1')
    expect(t.live.paneId).toBe('p1')
    there = false
    expect(await t.toggle('p2')).toBe(false)
    expect(t.live).toMatchObject({ paneId: null, state: 'off' })
  })
  it('a program that answers at once each time is asked a few times a second at most; only words are sent', async () => {
    const p = program([{ on: true, ready: true, said: [{ n: 8, text: { x: 1 } }, { n: 9, text: '  ' }] }])
    const pause = vi.fn(() => new Promise(() => {}))
    const t = talk(p, { pause })
    await t.toggle('p1')
    await flush()
    expect(pause).toHaveBeenCalledWith(200)
    expect(p.calls.filter((c) => c.startsWith('/heard'))).toHaveLength(1)
    expect(t.deliver).not.toHaveBeenCalled()
  })
  it('stops when its pane is gone: nothing is sent anywhere', async () => {
    const p = program([{ on: true, ready: true, seen: '110', said: [{ n: 8, text: 'perdu' }] }])
    const t = talk(p, { exists: () => false })
    await t.toggle('p1')
    await flush()
    expect(t.deliver).not.toHaveBeenCalled()
    expect(t.live.state).toBe('off')
  })
  it('goes on for the same pane after a reload, only while the program still listens', async () => {
    const store = {}
    vi.stubGlobal('sessionStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] })
    await talk(program()).toggle('p1')
    const on = program()
    const off = program()
    const listening = (p, is) => (url, o) => (url.endsWith('48100/') ? ok({ ears: { n: 1, on: is } }) : p.fetchImpl(url, o))
    const t = talk({ fetchImpl: listening(on, true) })
    await t.resume()
    expect(t.live.paneId).toBe('p1')
    const u = talk({ fetchImpl: listening(off, false) })
    await u.resume()
    expect(u.live.paneId).toBe(null)
    vi.unstubAllGlobals()
  })
  it('a replaced window part sends nothing more', async () => {
    let answer
    const p = program()
    const t = talk({ fetchImpl: (url, o) => (url.includes('/heard') ? new Promise((res) => (answer = res)) : p.fetchImpl(url, o)) })
    await t.toggle('p1')
    t.leave()
    answer(ok({ on: true, ready: true, seen: '110', said: [{ n: 8, text: 'une fois' }] }))
    await flush()
    expect(t.deliver).not.toHaveBeenCalled()
    expect(p.calls).not.toContain('/listen {"on":false}')
  })
  it('keeps trying a little, then says it stopped', async () => {
    const p = program([new Error('x'), new Error('x'), new Error('x'), new Error('x')])
    const t = talk(p)
    await t.toggle('p1')
    await flush()
    expect(t.failed).toHaveBeenCalledOnce()
    expect(t.live.state).toBe('off')
  })
})
