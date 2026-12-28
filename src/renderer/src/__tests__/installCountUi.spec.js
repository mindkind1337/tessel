import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { readFileSync } from 'fs'
import { join } from 'path'
import SettingsUpdates from '../components/settings/SettingsUpdates.vue'
import { SETTINGS_SHELL } from '../components/settings/settingsShell'

const global = { provide: { [SETTINGS_SHELL]: { shown: () => true, emit: () => {}, go: () => {}, refreshSearch: () => {} } } }

const app = readFileSync(join(__dirname, '..', 'App.vue'), 'utf8').replace(/\r\n/g, '\n')

function notice(state) {
  const start = app.indexOf('async function tellInstallCount()')
  const source = app.slice(start, app.indexOf('\n}\n', start) + 2)
  const api = { view: vi.fn(async () => state), told: vi.fn(), set: vi.fn() }
  const showToast = vi.fn()
  const run = new Function('window', 'showToast', 't', `${source}; return tellInstallCount`)({ shellApi: { installCount: api } }, showToast, (_k, text) => text)
  return { run, api, showToast }
}

describe('counting installations, in the window', () => {
  afterEach(() => {
    delete window.shellApi
  })

  it('tells once, before anything is sent, with a way to turn it off', async () => {
    expect(app).toMatch(/\n {2}initUpdates\(\)\n {2}tellInstallCount\(\)/)
    const { run, api, showToast } = notice({ available: true, on: true, told: false })
    await run()
    expect(showToast).toHaveBeenCalledTimes(1)
    expect(api.told).toHaveBeenCalledTimes(1)
    showToast.mock.calls[0][1].actions[0].run()
    expect(api.set).toHaveBeenCalledWith(false)
    for (const state of [{ available: false, on: true, told: false }, { available: true, on: false, told: false }, { available: true, on: true, told: true }]) {
      const other = notice(state)
      await other.run()
      expect(other.showToast).not.toHaveBeenCalled()
      expect(other.api.told).not.toHaveBeenCalled()
    }
  })

  it('is a switch of About & updates, in the installed app only', async () => {
    const set = vi.fn(async (on) => ({ available: true, on, told: true }))
    window.shellApi = { installCount: { view: async () => ({ available: true, on: true, told: true }), set } }
    const shown = mount(SettingsUpdates, { global })
    await flushPromises()
    await shown.get('[data-test="install-count"] input').setValue(false)
    expect(set).toHaveBeenCalledWith(false)
    shown.unmount()
    window.shellApi = { installCount: { view: async () => ({ available: false, on: true, told: false }) } }
    const dev = mount(SettingsUpdates, { global })
    await flushPromises()
    expect(dev.find('[data-test="install-count"]').exists()).toBe(false)
  })
})
