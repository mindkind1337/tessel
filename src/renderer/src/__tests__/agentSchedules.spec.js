import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const row = (id, extra = {}) => ({ id, primary: 'Ada', projectName: 'shop', children: { agent: 'claude', sessionId: `s-${id}` }, ...extra })
let wrapper
beforeEach(() => vi.resetModules())
afterEach(() => wrapper && wrapper.unmount())
async function show(rows, lists) {
  const agentSchedules = vi.fn(async (q) => lists[q.sessionId] ?? [])
  window.shellApi = { agentSchedules }
  const { default: AgentSchedules } = await import('../components/AgentSchedules.vue')
  wrapper = mount(AgentSchedules, { props: { rows } })
  await flushPromises()
  return agentSchedules
}

describe("the Dashboard's scheduled tasks", () => {
  it('each with its rhythm, its agent and when; the soonest first; a click goes to the pane', async () => {
    const now = Date.now()
    await show([row('a'), row('b')], {
      's-a': [{ id: '1', kind: 'cron', cron: '*/30 * * * *', recurring: true, text: 'Check the deploy', nextAt: now + 20 * 60000 }],
      's-b': [
        { id: '2', kind: 'cron', cron: '23 */6 * * *', recurring: true, text: 'Sweep', nextAt: null },
        { id: 'wakeup', kind: 'timer', recurring: false, text: 'watching CI', nextAt: now + 5 * 60000 }
      ]
    })
    const cards = wrapper.findAll('[data-test="adb-scheduled-task"]')
    expect(cards.map((c) => c.find('.adb-card-title').text())).toEqual(['watching CI', 'Check the deploy', 'Sweep'])
    expect(cards[1].text()).toContain('Every 30 minutes · Ada · shop')
    expect(cards[1].find('[data-test="adb-scheduled-when"]').text()).toMatch(/20 min/)
    expect(cards[2].text()).toContain('Every 6 hours')
    await cards[0].trigger('click')
    expect(wrapper.emitted('focus-pane')).toEqual([['b']])
  })
  it('nothing when there is none; panes asleep, shared by a host or of other agents are not asked', async () => {
    const ask = await show([row('a'), row('z', { sleeping: true }), row('h', { liveShare: true }), row('c', { children: { agent: 'codex', sessionId: 's' } })], {})
    expect(wrapper.find('[data-test="adb-scheduled"]').exists()).toBe(false)
    expect(ask).toHaveBeenCalledTimes(1)
  })
})
