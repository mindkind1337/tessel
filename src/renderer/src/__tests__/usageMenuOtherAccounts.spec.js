import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { settings } from '../settings'
import UsageMenu from '../components/UsageMenu.vue'

describe('usage menu: every signed-in account', () => {
  let wrapper, api, state, previousApi, others
  const soon = () => Date.now() + 90 * 60_000
  beforeEach(() => {
    settings.hiddenUsageProviders = []
    previousApi = window.shellApi
    state = {
      ok: true,
      providers: [{ provider: 'claude', selectedId: null, system: { label: 'System default', email: 'me@a.test', status: 'ready' }, accounts: [{ id: 'work', label: 'Work', status: 'ready' }] }]
    }
    others = [
      { provider: 'claude', accountId: 'work', label: 'Work', email: 'work@a.test', plan: 'Pro', status: 'ok', stale: false, observedAt: Date.now(), windows: [{ label: '5-hour', usedPct: 12, resetsAt: soon() }, { label: 'Weekly', usedPct: 81, resetsAt: soon() }] },
      { provider: 'claude', accountId: 'idle', label: 'Idle', email: null, plan: null, status: 'expired', stale: false, observedAt: null, windows: [] }
    ]
    api = {
      listAgents: vi.fn(async () => [{ id: 'claude', available: true }]),
      getUsage: vi.fn(async () => ({ agents: [{ id: 'claude', windows: [{ label: '5h', usedPct: 20, resetsAt: soon() }] }] })),
      accounts: { list: vi.fn(async () => structuredClone(state)), select: vi.fn() },
      providerUsage: { others: vi.fn(async () => ({ ok: true, accounts: others })) }
    }
    window.shellApi = api
  })
  afterEach(() => {
    wrapper?.unmount()
    window.shellApi = previousApi
  })
  const rows = () => wrapper.findAll('[data-test="usage-other-account"]')
  async function open() {
    wrapper = mount(UsageMenu, { attachTo: document.body })
    await flushPromises()
    expect(api.providerUsage.others).not.toHaveBeenCalled()
    await wrapper.get('[data-test="usage-button"]').trigger('click')
    await flushPromises()
  }
  it("shows each under its provider with its own tightest limit, and says which one is the provider's", async () => {
    await open()
    expect(api.providerUsage.others).toHaveBeenCalledExactlyOnceWith({ force: false })
    expect(wrapper.get('[data-test="usage-selected-account"]').text()).toBe('me@a.test')
    expect(rows()).toHaveLength(2)
    expect(rows()[0].text()).toMatch(/Work.*Pro.*1h.*81%/)
    expect(rows()[0].get('.uoa-pct').classes()).toContain('bad')
    expect(rows()[1].text()).toMatch(/Idle.*Not used lately/)
    await wrapper.get('[data-test="usage-refresh"]').trigger('click')
    await flushPromises()
    expect(api.providerUsage.others).toHaveBeenLastCalledWith({ force: true })
  })
  it('shows all their limits in the detailed view and in the provider panel', async () => {
    await open()
    await wrapper.get('[data-test="usage-mode-detailed"]').trigger('click')
    expect(rows()[0].findAll('[role="meter"]')).toHaveLength(2)
    await wrapper.get('[data-test="usage-row-claude"]').trigger('click')
    const panel = wrapper.get('[data-test="usage-flyout-others"]')
    expect(panel.text()).toContain('Other accounts')
    expect(panel.findAll('[role="meter"]').map((m) => m.attributes('aria-valuenow'))).toEqual(['12', '81'])
  })
  it('an old reading says so, and the selected account is never listed twice', async () => {
    others[0].windows = [{ label: 'Weekly', usedPct: 81, resetsAt: soon() }]
    Object.assign(others[0], { status: 'expired', stale: true })
    others[1].accountId = null
    await open()
    expect(rows()).toHaveLength(1)
    expect(rows()[0].text()).toContain('last seen')
    expect(rows()[0].get('.uoa-pct').classes()).toContain('old')
  })
  it('with one account, the menu is as before', async () => {
    others = []
    await open()
    expect(rows()).toHaveLength(0)
    expect(wrapper.find('[data-test="usage-selected-account"]').exists()).toBe(false)
  })
})
