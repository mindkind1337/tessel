import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createGithubWatch, WATCH_EVERY_MS, WATCH_IDLE_MS } from '../githubWatch'
import GitHubDialog from '../components/GitHubDialog.vue'

const item = (number, extra = {}) => ({ kind: 'issues', number, title: `Issue ${number}`, url: `https://github.com/o/p/issues/${number}`, author: 'octo', createdAt: `2026-12-${number}`, ...extra })
function setup(store = {}) {
  const storage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) }
  const s = { time: 0, on: true, open: [{ wsId: 'w1', cwd: 'A' }], answers: { A: { ok: true, followed: true, repo: 'o/p', items: [item(11)] } } }
  const read = vi.fn(async (cwd) => s.answers[cwd])
  const announce = vi.fn()
  const watch = createGithubWatch({ projects: () => s.open, read, announce, enabled: () => s.on, storage, now: () => s.time })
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
