// Click-through (clickThrough.js): with the toggle on, a click goes to the
// window underneath Tessel, except on the top bar, its menus and dialogs, and
// while a toolbar menu is open.
import { describe, it, expect, beforeEach } from 'vitest'
import { passesClicks } from '../clickThrough'

describe('passesClicks', () => {
  let bar, button, menu, pane, dialog
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="toolbar"><button id="pin">pin</button></div>
      <div class="toolbar-menu" role="menu"><button id="item">item</button></div>
      <div class="pane"><div id="term">terminal</div></div>
      <div role="dialog"><button id="ok">OK</button></div>`
    bar = document.querySelector('.toolbar')
    button = document.getElementById('pin')
    menu = document.getElementById('item')
    pane = document.getElementById('term')
    dialog = document.getElementById('ok')
  })

  it('on: a click on a pane goes to the window underneath', () => {
    expect(passesClicks({ on: true, target: pane, menuOpen: false })).toBe(true)
  })

  it('the top bar, its menus and a dialog keep their clicks (so it can be turned off)', () => {
    expect(passesClicks({ on: true, target: bar, menuOpen: false })).toBe(false)
    expect(passesClicks({ on: true, target: button, menuOpen: false })).toBe(false)
    expect(passesClicks({ on: true, target: menu, menuOpen: false })).toBe(false)
    expect(passesClicks({ on: true, target: dialog, menuOpen: false })).toBe(false)
  })

  it('a toolbar menu open, or the toggle off: Tessel takes every click', () => {
    expect(passesClicks({ on: true, target: pane, menuOpen: true })).toBe(false)
    expect(passesClicks({ on: false, target: pane, menuOpen: false })).toBe(false)
    expect(passesClicks({ on: true, target: null, menuOpen: false })).toBe(true)
  })
})
