// Settings > Accessories: the pin's settings, and which buttons the top bar
// shows (App.vue's own code decides, run here).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { mount } from '@vue/test-utils'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import SettingsDialog from '../components/SettingsDialog.vue'
import { settings, loadSettings, resetSettings, TOOLBAR_ITEMS } from '../settings'

const app = fs.readFileSync(path.join(__dirname, '..', 'App.vue'), 'utf8').replace(/\r\n/g, '\n')
function slice(from, to) {
  const a = app.indexOf(from)
  const b = app.indexOf(to, a)
  if (a < 0 || b < 0) throw new Error(`App.vue changed: ${from}`)
  return app.slice(a, b)
}

describe('Settings > Accessories', { timeout: 30_000 }, () => {
  let wrapper, previousApi
  beforeEach(() => {
    resetSettings()
    previousApi = window.shellApi
    window.shellApi = {}
    wrapper = mount(SettingsDialog, { attachTo: document.body, props: { section: 'accessories' } })
  })
  afterEach(() => {
    wrapper.unmount()
    resetSettings()
    window.shellApi = previousApi
  })
  const page = () => wrapper.get('#set-accessories')

  it('the pin, its opacity, its step and its keys are set there', async () => {
    expect(page().element.hidden).toBe(false)
    await page().get('[data-setting="alwaysOnTop"]').setValue(true)
    expect(settings.alwaysOnTop).toBe(true)
    await page().get('#settings-pin-opacity').setValue('45')
    expect(settings.pinOpacity).toBe(0.45)
    await page().get('[data-test="pin-step-20"]').trigger('click')
    expect(settings.pinOpacityStep).toBe(20)
    await page().get('[data-setting="clickThroughKeys"]').setValue(false)
    expect(settings.clickThroughKeys).toBe(false)
  })

  it('the transparent window is set there, and no longer in General; it says a restart is needed', async () => {
    expect(wrapper.get('#set-general').find('[data-test="glass-window"]').exists()).toBe(false)
    expect(page().find('[data-test="glass-restart"]').exists()).toBe(false)
    await page().get('[data-test="glass-window"] input').setValue(true)
    expect(settings.glassWindow).toBe(true)
    expect(page().find('[data-test="glass-restart"]').exists()).toBe(true)
  })

  it('one switch per button of the top bar, each with a name; Show all brings them back', async () => {
    const switches = page().findAll('[data-toolbar-item]')
    expect(switches.map((s) => s.attributes('data-toolbar-item'))).toEqual(TOOLBAR_ITEMS)
    for (const s of switches) expect(s.element.closest('label').textContent.trim()).not.toBe('')
    const all = page().get('[data-test="toolbar-show-all"]')
    expect(all.element.disabled).toBe(true)
    await page().get('[data-toolbar-item="issues"]').setValue(false)
    await page().get('[data-toolbar-item="floating"]').setValue(false)
    expect(settings.toolbarHidden).toEqual(['issues', 'floating'])
    await page().get('[data-toolbar-item="issues"]').setValue(true)
    expect(settings.toolbarHidden).toEqual(['floating'])
    await all.trigger('click')
    expect(settings.toolbarHidden).toEqual([])
  })

  it('saved values that make no sense are not taken', () => {
    loadSettings({ toolbarHidden: ['issues', 'settings', 7, 'issues'], pinOpacityStep: 3, clickThroughKeys: 'no' })
    expect(settings.toolbarHidden).toEqual(['issues'])
    expect(settings.pinOpacityStep).toBe(10)
    expect(settings.clickThroughKeys).toBe(true)
  })
})

describe('the top bar follows them', () => {
  function bar(hidden = [], over = {}) {
    const ctx = { settings: reactive({ toolbarHidden: hidden, alwaysOnTop: false, ...over }), computed, broadcast: ref(false), clickThrough: ref(false) }
    vm.createContext(ctx)
    vm.runInContext(slice('const barShows = ', 'const updateLabel'), ctx)
    return { ctx, shows: (id) => vm.runInContext(`barShows('${id}')`, ctx), pin: () => vm.runInContext('barShowsPin.value', ctx) }
  }

  it('every button that can be hidden asks before it shows', () => {
    const template = app.slice(app.indexOf('class="toolbar"'), app.indexOf('class="broadcast-banner"'))
    for (const id of TOOLBAR_ITEMS) expect(template, id).toMatch(new RegExp(`v-(else-)?if="barShows\\('${id}'\\)"`))
  })

  it('a hidden button is gone, but broadcast and click-through stay while they are on (to turn them off)', () => {
    const { ctx, shows } = bar(['issues', 'broadcast', 'clickThrough'])
    expect(shows('issues')).toBe(false)
    expect(shows('layout')).toBe(true)
    expect(shows('broadcast')).toBe(false)
    ctx.broadcast.value = true
    ctx.clickThrough.value = true
    expect(shows('broadcast')).toBe(true)
    expect(shows('clickThrough')).toBe(true)
  })

  it('the pin hidden: its group stays only while pinned with something left in it', () => {
    expect(bar(['pin']).pin()).toBe(false)
    expect(bar(['pin'], { alwaysOnTop: true }).pin()).toBe(true)
    expect(bar(['pin', 'opacity', 'clickThrough'], { alwaysOnTop: true }).pin()).toBe(false)
  })

  it("click-through's keys: only while it is on, and never with the setting off", async () => {
    const setClickThroughKeys = vi.fn()
    const state = reactive({ alwaysOnTop: true, clickThroughKeys: false })
    const ctx = { settings: state, ref, watch, computed, document, openMenu: ref(null), createClickThrough: () => ({ set() {}, refresh() {} }), dialogOpen: () => false, onMounted: () => {}, onBeforeUnmount: () => {}, window: { shellApi: { setClickThroughKeys } } }
    vm.createContext(ctx)
    vm.runInContext(slice('const clickThrough = ref(false)', 'function applyGrid('), ctx)
    ctx.toggleClickThrough()
    await nextTick()
    expect(setClickThroughKeys).toHaveBeenLastCalledWith(false)
    // Turned on in Settings meanwhile: at once.
    state.clickThroughKeys = true
    await nextTick()
    expect(setClickThroughKeys).toHaveBeenLastCalledWith(true)
    ctx.toggleClickThrough()
    await nextTick()
    expect(setClickThroughKeys).toHaveBeenLastCalledWith(false)
  })

  it('the opacity step is the one chosen', () => {
    const state = reactive({ alwaysOnTop: true, pinOpacity: 0.6, pinOpacityStep: 20 })
    const ctx = { settings: state, computed }
    vm.createContext(ctx)
    vm.runInContext(slice('const pinOpacityPercent = computed', '// Pinned: Ctrl+wheel anywhere'), ctx)
    ctx.stepPinOpacity('less')
    expect(state.pinOpacity).toBe(0.4)
    ctx.stepPinOpacity('more')
    expect(state.pinOpacity).toBe(0.6)
  })
})
