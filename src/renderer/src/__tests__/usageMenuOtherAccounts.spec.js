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
  it("gives each a full row after its provider's, with its own tightest limit, and says which one is the provider's", async () => {
    await open()
    expect(api.providerUsage.others).toHaveBeenCalledExactlyOnceWith({ force: false })
    expect(wrapper.get('[data-test="usage-selected-account"]').text()).toBe('me@a.test')
    expect(rows()).toHaveLength(2)
    expect(rows()[0].text()).toMatch(/Claude Code.*Pro.*Work.*1h.*81%/)
    expect(rows()[0].get('.usage-summary-pct').classes()).toContain('usage-level-bad')
    expect(rows()[0].find('.usage-brand').exists()).toBe(true)
    expect(rows()[1].text()).toMatch(/Claude Code.*Idle.*Not used lately/)
    await wrapper.get('[data-test="usage-refresh"]').trigger('click')
    await flushPromises()
    expect(api.providerUsage.others).toHaveBeenLastCalledWith({ force: true })
  })
  it('shows all their limits in the detailed view', async () => {
    await open()
    await wrapper.get('[data-test="usage-mode-detailed"]').trigger('click')
    expect(rows()[0].findAll('.usage-window')).toHaveLength(2)
    expect(rows()[1].text()).toContain('has not been used lately')
  })
  it('a row opens its own panel, one at a time with the provider; Escape goes back to it', async () => {
    await open()
    const panel = () => wrapper.find('[data-test="usage-account-flyout"]')
    const row = wrapper.get('[data-test="usage-row-claude:work"]')
    await row.trigger('click')
    expect(row.attributes('aria-expanded')).toBe('true')
    expect(panel().text()).toContain('Work')
    expect(panel().findAll('[role="meter"]').map((m) => m.attributes('aria-valuenow'))).toEqual(['12', '81'])
    await wrapper.get('[data-test="usage-row-claude"]').trigger('click')
    expect(panel().exists()).toBe(false)
    expect(wrapper.find('[data-test="usage-provider-flyout"]').exists()).toBe(true)
    await row.trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(panel().exists()).toBe(false)
    expect(document.activeElement).toBe(row.element)
  })
  it('a signed-out account says so and offers to sign in', async () => {
    others[1].status = 'signin'
    await open()
    expect(rows()[1].text()).toContain('Sign in again')
    await wrapper.get('[data-test="usage-row-claude:idle"]').trigger('click')
    const hint = wrapper.get('[data-test="usage-account-hint"]')
    expect(hint.text()).toContain('signed out here')
    await hint.get('button').trigger('click')
    expect(wrapper.emitted('accounts')).toHaveLength(1)
    expect(wrapper.find('[data-test="usage-account-flyout"]').exists()).toBe(false)
  })
  it('the panel closes when its account is no longer listed', async () => {
    await open()
    await wrapper.get('[data-test="usage-row-claude:work"]').trigger('click')
    others = []
    await wrapper.get('[data-test="usage-refresh"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="usage-account-flyout"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="usage-row-claude"]').attributes('aria-expanded')).toBe('false')
  })
  it('an old reading says so, and the selected account is never listed twice', async () => {
    others[0].windows = [{ label: 'Weekly', usedPct: 81, resetsAt: soon() }]
    Object.assign(others[0], { status: 'expired', stale: true })
    others[1].accountId = null
    await open()
    expect(rows()).toHaveLength(1)
    expect(rows()[0].text()).toContain('last seen')
    expect(rows()[0].get('.usage-summary').classes()).toContain('stale')
  })
  it('with one account, the menu is as before', async () => {
    others = []
    await open()
    expect(rows()).toHaveLength(0)
    expect(wrapper.find('[data-test="usage-selected-account"]').exists()).toBe(false)
  })
})
