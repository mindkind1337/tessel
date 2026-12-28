import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SettingsDialog from '../components/SettingsDialog.vue'
import { resetSettings } from '../settings'

// Mounting the whole settings dialog is CPU work (no timer or real time in
// these cases); on a fully loaded machine it can pass the default 5 s.
describe('Settings modal accessibility', { timeout: 30_000 }, () => {
  let wrapper, host, opener, terminal, alreadyInert, previousApi

  beforeEach(() => {
    resetSettings()
    previousApi = window.shellApi
    window.shellApi = {}
    host = document.createElement('div')
    host.innerHTML =
      '<button>Settings</button><textarea></textarea><div inert="existing"><button>Hidden</button></div><div class="modal-host"></div>'
    document.body.append(host)
    opener = host.querySelector('button')
    terminal = host.querySelector('textarea')
    alreadyInert = host.querySelector('[inert]')
    opener.focus()
    wrapper = mount(SettingsDialog, { attachTo: host.querySelector('.modal-host') })
  }, 30_000)

  afterEach(() => {
    wrapper?.unmount()
    host.remove()
    resetSettings()
    window.shellApi = previousApi
  })

  it('wraps Tab and Shift+Tab within the modal, including from its initial focus', async () => {
    const dialog = wrapper.get('[role="dialog"]')
    const first = wrapper.get('.set-back')
    // The last button of the page shown (other pages are hidden; Accessories has a foot row too).
    const last = wrapper.findAll('.set-page:not([hidden]) .set-foot button').at(-1)
    expect(document.activeElement).toBe(dialog.element)
    expect(dialog.attributes('aria-modal')).toBe('true')
    await dialog.trigger('keydown', { key: 'Tab' })
    expect(document.activeElement).toBe(first.element)
    await first.trigger('keydown', { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last.element)
    await last.trigger('keydown', { key: 'Tab' })
    expect(document.activeElement).toBe(first.element)
    dialog.element.focus()
    await dialog.trigger('keydown', { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last.element)
  })

  it('blocks background focus and restores the opener and existing inert state on close', () => {
    expect(terminal.hasAttribute('inert')).toBe(true)
    terminal.focus() // jsdom permits this; the focus guard must still contain it.
    expect(document.activeElement).toBe(wrapper.get('[role="dialog"]').element)
    wrapper.unmount()
    wrapper = null
    expect(document.activeElement).toBe(opener)
    expect(terminal.hasAttribute('inert')).toBe(false)
    expect(alreadyInert.getAttribute('inert')).toBe('existing')
    terminal.focus()
    expect(document.activeElement).toBe(terminal)
  })

  it('names every select and number input and exposes the selected cursor', async () => {
    for (const control of wrapper.findAll('[role="combobox"], input[type="number"]')) {
      expect(control.element.labels.length).toBeGreaterThan(0)
      expect(control.element.labels[0].textContent.trim()).not.toBe('')
    }
    const cursors = wrapper.findAll('[aria-labelledby="settings-cursor-label"] button')
    expect(cursors.map((c) => c.attributes('aria-pressed'))).toEqual(['true', 'false', 'false'])
    await cursors[1].trigger('click')
    expect(cursors.map((c) => c.attributes('aria-pressed'))).toEqual(['false', 'true', 'false'])
  })

  it('keeps Escape and "Back to app" available to close Settings', async () => {
    await wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    await wrapper.get('.set-back').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
