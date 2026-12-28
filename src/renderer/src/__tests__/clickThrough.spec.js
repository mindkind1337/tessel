// Click-through (clickThrough.js): with the toggle on, a click goes to the
// window underneath Tessel, except on the top bar, its menus and dialogs, and
// while a toolbar menu is open.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createClickThrough, passesClicks } from '../clickThrough'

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
    expect(passesClicks({ on: true, target: pane, open: false })).toBe(true)
  })

  it('the top bar, its menus and a dialog keep their clicks (so it can be turned off)', () => {
    expect(passesClicks({ on: true, target: bar, open: false })).toBe(false)
    expect(passesClicks({ on: true, target: button, open: false })).toBe(false)
    expect(passesClicks({ on: true, target: menu, open: false })).toBe(false)
    expect(passesClicks({ on: true, target: dialog, open: false })).toBe(false)
  })

  it('a toolbar menu open, or the toggle off: Tessel takes every click', () => {
    expect(passesClicks({ on: true, target: pane, open: true })).toBe(false)
    expect(passesClicks({ on: false, target: pane, open: false })).toBe(false)
    expect(passesClicks({ on: true, target: null, open: false })).toBe(true)
  })
})

describe('createClickThrough', () => {
  let setPass, isOpen, focused, clicks, at
  const sheet = () => document.querySelector('.click-through-sheet')
  // The pointer over `el`: the sheet gets the move when it takes the pointer.
  const move = (el, over = {}) => {
    at = el
    const covered = sheet() && sheet().style.pointerEvents !== 'none' && !el.closest('.toolbar')
    ;(covered ? sheet() : el).dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 5, clientY: 60, ...over }))
  }
  const el = (id) => document.getElementById(id)
  beforeEach(() => {
    document.body.innerHTML = '<div class="toolbar"><button id="bar">x</button></div><div class="osb-list" role="listbox"><p id="side"></p></div><button id="close">x</button><div role="dialog"><button id="ok">OK</button></div>'
    setPass = vi.fn()
    isOpen = false
    focused = true
    vi.spyOn(document, 'hasFocus').mockImplementation(() => focused)
    document.elementsFromPoint = () => [sheet(), at].filter(Boolean)
    clicks = createClickThrough({ setPass, open: () => isOpen })
    clicks.set(true)
  })
  afterEach(() => {
    clicks.set(false)
    delete document.elementsFromPoint
    vi.restoreAllMocks()
  })

  it('a clear sheet covers what is under the bar, so nothing there lights up; gone with the mode', () => {
    expect(sheet()).not.toBeNull()
    move(el('close'))
    expect(setPass).toHaveBeenLastCalledWith(true)
    expect(sheet().style.pointerEvents).toBe('auto')
    clicks.set(false)
    expect(sheet()).toBeNull()
    expect(setPass).toHaveBeenLastCalledWith(false)
  })
  it('the sidebar is a list always on screen, not a menu: clicks pass through it', () => {
    move(el('side'))
    expect(setPass).toHaveBeenLastCalledWith(true)
  })
  it('from the bar straight onto a browser page: the sheet is there to tell of the move', () => {
    move(el('close'))
    move(el('bar'))
    expect(setPass).toHaveBeenLastCalledWith(false)
    expect(sheet().style.pointerEvents).toBe('auto')
  })
  it('the search open: Tessel takes every click, one beside it closes it; then they pass again', () => {
    move(el('close'))
    isOpen = true
    clicks.refresh() // the pointer still
    expect(setPass).toHaveBeenLastCalledWith(false)
    expect(sheet().style.pointerEvents).toBe('none')
    move(el('close'))
    expect(setPass).toHaveBeenLastCalledWith(false)
    isOpen = false
    clicks.refresh()
    expect(setPass).toHaveBeenLastCalledWith(true)
  })
  it('a dialog open while a game has the keyboard takes clicks on itself only', () => {
    isOpen = true
    focused = false
    move(el('close'))
    expect(setPass).toHaveBeenLastCalledWith(true)
    move(el('ok'))
    expect(setPass).toHaveBeenLastCalledWith(false)
    expect(sheet().style.pointerEvents).toBe('none')
    move(el('close'))
    expect(setPass).toHaveBeenLastCalledWith(true)
  })
  it('the slider dragged off the bar keeps its button until it is released', () => {
    move(el('bar'))
    move(el('close'), { buttons: 1 })
    expect(setPass).not.toHaveBeenCalled()
    move(el('close'))
    expect(setPass).toHaveBeenLastCalledWith(true)
  })
})
