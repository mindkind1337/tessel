import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createGithubWatch, WATCH_ASKED_MS, WATCH_EVERY_MS, WATCH_IDLE_MS, WATCH_SIGNED_OUT_MS } from '../githubWatch'
import GitHubDialog from '../components/GitHubDialog.vue'

const item = (number, extra = {}) => ({ kind: 'issues', number, title: `Issue ${number}`, url: `https://github.com/o/p/issues/${number}`, author: 'octo', createdAt: `2026-12-${number}`, ...extra })
function setup(store = {}, account = null) {
  const storage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) }
  const s = { time: 0, on: true, open: [{ wsId: 'w1', cwd: 'A' }], answers: { A: { ok: true, followed: true, repo: 'o/p', items: [item(11)] } } }
  const read = vi.fn(async (cwd) => s.answers[cwd])
  const announce = vi.fn()
  const watch = createGithubWatch({ projects: () => s.open, read, account, announce, enabled: () => s.on, storage, now: () => s.time })
  return { s, read, announce, watch, store }
}
const numbers = (watch) => watch.state.fresh.map((i) => i.number)

describe('new issues and pull requests', () => {
  it('counts until looked at, announces once, even after a restart', async () => {
    const { s, read, announce, watch, store } = setup()
    await watch.check()
    expect(numbers(watch)).toEqual([11])
    expect(announce).toHaveBeenCalledTimes(1)
    await watch.check()
    expect(read).toHaveBeenCalledTimes(1)
    s.time = WATCH_EVERY_MS
    s.answers.A.items = [item(11), item(12)]
    await watch.check()
    expect(numbers(watch)).toEqual([12, 11])
    expect(announce.mock.calls[1][1].map((i) => i.number)).toEqual([12])
    watch.seen(item(12).url)
    expect(numbers(watch)).toEqual([11])
    const again = setup(store)
    await again.watch.check()
    expect(numbers(again.watch)).toEqual([11])
    expect(again.announce).not.toHaveBeenCalled()
  })
  it('one repository open twice counts once; a closed issue or project leaves; a failure keeps what was known', async () => {
    const { s, watch, announce } = setup()
    s.open.push({ wsId: 'w2', cwd: 'B' })
    s.answers.B = s.answers.A
    await watch.check()
    expect(numbers(watch)).toEqual([11])
    expect(announce).toHaveBeenCalledTimes(1)
    s.time += WATCH_EVERY_MS
    s.answers = { A: { ok: false }, B: { ok: false } }
    await watch.check()
    expect(numbers(watch)).toEqual([11])
    s.open = []
    await watch.check()
    expect(numbers(watch)).toEqual([])
  })
  it('opening the menu reads at once, not twice in a row, and says a failure', async () => {
    const { s, read, watch } = setup()
    s.answers.A.items = []
    await watch.check()
    expect(watch.state).toMatchObject({ followed: true, failed: false, checking: false })
    s.answers.A = { ...s.answers.A, items: [item(12)] }
    await watch.check(true)
    expect(read).toHaveBeenCalledTimes(1)
    s.time = WATCH_ASKED_MS
    const asked = watch.check(true)
    expect(watch.state.checking).toBe(true)
    await asked
    expect(watch.state.checking).toBe(false)
    expect(numbers(watch)).toEqual([12])
    s.time *= 2
    s.answers.A = { ok: false }
    await watch.check(true)
    expect(watch.state).toMatchObject({ followed: true, failed: true })
    expect(numbers(watch)).toEqual([12])
  })
  it("the whole account: closed projects too, said by repository, an open project's own copy first", async () => {
    let answer = { ok: true, followed: true, login: 'me', items: [item(11, { repo: 'o/p' }), item(20, { repo: 'o/far', url: 'https://github.com/o/far/issues/20' })] }
    const { s, watch, announce } = setup({}, async () => answer)
    await watch.check()
    expect(watch.state.login).toBe('me')
    expect(numbers(watch)).toEqual([20, 11])
    expect(announce.mock.calls.map(([repo, items]) => [repo, items.length])).toEqual([['o/p', 1], ['o/far', 1]])
    expect(watch.find(item(11).url).wsId).toBe('w1')
    expect(watch.state.fresh.map((i) => i.wsId)).toEqual([null, 'w1'])
    s.time = WATCH_EVERY_MS
    answer = { ok: true, followed: false, signedOut: true }
    await watch.check()
    expect(watch.state).toMatchObject({ signedOut: true, login: '' })
    s.time += WATCH_SIGNED_OUT_MS
    answer = { ok: true, followed: true, login: 'me', items: [] }
    await watch.check()
    expect(watch.state).toMatchObject({ signedOut: false, login: 'me' })
  })
  it('a repository not followed is asked rarely; off, nothing is read', async () => {
    const { s, read, watch } = setup()
    s.answers.A = { ok: true, followed: false }
    await watch.check()
    s.time = WATCH_IDLE_MS - 1
    await watch.check()
    expect(read).toHaveBeenCalledTimes(1)
    s.time = WATCH_IDLE_MS
    s.on = false
    await watch.check()
    expect(read).toHaveBeenCalledTimes(1)
  })
})

describe('the dialog opened on an item', () => {
  let wrapper
  const before = window.shellApi
  afterEach(() => {
    wrapper?.unmount()
    window.shellApi = before
  })
  it('shows it at once and says it was looked at', async () => {
    const detail = vi.fn(async () => ({ ok: true, item: { ...item(11), body: 'Hello', comments: [], labels: [], files: [], checks: [] } }))
    window.shellApi = { github: { status: async () => ({ ok: true, available: true, authenticated: true, repo: { nameWithOwner: 'o/p', defaultBranch: 'main' } }), list: async () => ({ ok: true, items: [] }), detail } }
    wrapper = mount(GitHubDialog, { props: { cwd: 'A', initialItem: { kind: 'issues', number: 11, title: 'Issue 11' } } })
    await flushPromises()
    expect(detail).toHaveBeenCalledWith({ cwd: 'A', kind: 'issues', number: 11 })
    expect(wrapper.text()).toContain('Issue 11')
    expect(wrapper.emitted('viewed')).toEqual([[item(11).url]])
  })
})
