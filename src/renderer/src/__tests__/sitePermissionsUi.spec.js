import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SitePrompt from '../components/SitePrompt.vue'
import SiteInfo from '../components/SiteInfo.vue'
import SiteList from '../components/settings/SiteList.vue'

let api, before
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  before = window.shellApi
  api = {
    siteAnswer: vi.fn(async () => ({ ok: true, osDenied: [] })),
    siteSources: vi.fn(async () => [
      { id: 'screen:1', kind: 'screen', name: 'Screen 1' },
      { id: 'page:4', kind: 'page', name: 'Docs' }
    ]),
    siteShare: vi.fn(async () => ({ ok: true })),
    siteSet: vi.fn(async () => ({ ok: true })),
    siteStopCapture: vi.fn(),
    siteList: vi.fn(async () => [{ origin: 'https://meet.test', kinds: { microphone: 'allow', camera: 'deny' } }]),
    siteForget: vi.fn(async () => true)
  }
  window.shellApi = { browser: api }
})
afterEach(() => {
  window.shellApi = before
  vi.useRealTimers()
})
const settle = () => vi.setSystemTime(Date.now() + 600)
const state = (extra = {}) => ({ origin: 'https://meet.test', kinds: { microphone: 'ask', camera: 'ask', geolocation: 'ask', notifications: 'ask', 'clipboard-read': 'ask', midi: 'ask' }, once: [], inUse: [], blocked: [], ...extra })

describe('the prompt', () => {
  const show = (prompt) => mount(SitePrompt, { props: { guestId: 7, prompt: { id: 'p', origin: 'https://meet.test', kinds: ['microphone'], screen: false, agent: false, ...prompt } } })

  it('says who wants what, and gives the answer; not to a click as it appears', async () => {
    const w = show()
    expect(w.text()).toContain('meet.test wants to')
    expect(w.text()).toContain('Use your microphone')
    await w.get('[data-test="site-allow"]').trigger('click')
    expect(api.siteAnswer).not.toHaveBeenCalled()
    settle()
    await w.get('[data-test="site-once"]').trigger('click')
    expect(api.siteAnswer).toHaveBeenCalledWith(7, 'p', 'once')
  })

  it('no "this time" for notifications; an agent at work is said; Windows blocking it is said', async () => {
    expect(show({ kinds: ['notifications'] }).find('[data-test="site-once"]').exists()).toBe(false)
    const w = show({ agent: true })
    expect(w.find('[data-test="site-agent"]').exists()).toBe(true)
    api.siteAnswer.mockResolvedValue({ ok: true, osDenied: ['microphone'] })
    settle()
    await w.get('[data-test="site-allow"]').trigger('click')
    await flushPromises()
    expect(w.emitted('notice')[0][0]).toContain('blocks the microphone')
  })

  it('shares the picked source', async () => {
    const w = show({ screen: true, kinds: ['screen'] })
    await flushPromises()
    settle()
    expect(w.get('[data-test="site-share-ok"]').attributes('disabled')).toBeDefined()
    await w.get('[data-tab="page"]').trigger('click')
    await w.get('[data-test="site-source"]').trigger('click')
    await w.get('[data-test="site-audio"]').setValue(true)
    await w.get('[data-test="site-share-ok"]').trigger('click')
    expect(api.siteShare).toHaveBeenCalledWith(7, 'p', 'page:4', true)
  })
})

describe('the address bar', () => {
  it('changes an answer, and proposes to reload', async () => {
    const w = mount(SiteInfo, { props: { guestId: 7, state: state() } })
    await w.get('[data-test="site-info"]').trigger('click')
    expect(w.findAll('.si-row')).toHaveLength(4)
    await w.get('[data-kind="microphone"] [data-value="deny"]').trigger('click')
    expect(api.siteSet).toHaveBeenCalledWith(7, 'microphone', 'deny')
    await flushPromises()
    await w.get('[data-test="site-reload"]').trigger('click')
    expect(w.emitted('reload')).toHaveLength(1)
  })

  it('shows what records and stops it; what is blocked', async () => {
    const w = mount(SiteInfo, { props: { guestId: 7, state: state({ inUse: ['camera', 'microphone'] }) } })
    expect(w.get('[data-test="site-in-use"]').text()).toContain('Camera and microphone on')
    await w.get('[data-test="site-in-use"]').trigger('click')
    await w.get('[data-test="site-stop"]').trigger('click')
    expect(api.siteStopCapture).toHaveBeenCalledWith(7)
    await w.setProps({ state: state({ blocked: ['camera'] }) })
    expect(w.get('[data-test="site-info"]').attributes('title')).toContain('Camera')
    await w.setProps({ state: null })
    expect(w.find('button').exists()).toBe(false)
  })
})

it('settings: the sites answered, and Forget', async () => {
  const w = mount(SiteList)
  await flushPromises()
  expect(w.get('[data-test="settings-site"]').text()).toContain('Microphone: Allow · Camera: Block')
  api.siteList.mockResolvedValue([])
  await w.get('[data-test="settings-site-forget"]').trigger('click')
  await flushPromises()
  expect(api.siteForget).toHaveBeenCalledWith('https://meet.test')
  expect(w.find('[data-test="settings-site"]').exists()).toBe(false)
})
