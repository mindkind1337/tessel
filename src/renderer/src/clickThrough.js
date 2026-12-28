// The pinned window's click-through (the toolbar's toggle): clicks go to the
// window underneath Tessel, except on its top bar and the menus and dialogs it
// opens, so it can always be turned off from there. The window keeps receiving
// the pointer's moves while clicks pass through (main: setIgnoreMouseEvents
// with forward), and this says, as the pointer moves, whether the window takes
// the clicks where the pointer is.

// Where Tessel keeps its clicks: the top bar, its menus and popovers, dialogs,
// the notes with a button.
export const CLICKABLE = '.toolbar, .toolbar-menu, .orca-menu, .notif-menu, .toast, [role="menu"], [role="listbox"]:not(.osb-list):not(.open-editors-list), [role="dialog"], [role="alertdialog"]'

const inside = (target, selector) => !!(target && typeof target.closest === 'function' && target.closest(selector))

// -> true when a click at the pointer must go to the window underneath.
// open: a menu or a dialog of Tessel's is open and in use: it takes every
// click, one beside it too (that is how it is closed).
export function passesClicks({ on, target, open }) {
  if (!on || open) return false
  return !inside(target, CLICKABLE)
}

// setPass(bool): the window lets clicks through, or takes them. open(): a menu
// or a dialog is open. -> { set(on), refresh() }.
export function createClickThrough({ setPass, open = () => false, doc = document, win = window }) {
  let on = false
  let pass = false
  let last = null // where the pointer was, in the page
  // A clear sheet over everything under the top bar while clicks pass: what is
  // under it does not light up as if it could be clicked, and the pointer's
  // moves over a browser page reach this page (they went to that page's own,
  // so clicks after the top bar were still Tessel's there).
  let sheet = null

  // What is at that point, the sheet aside.
  function under(x, y) {
    if (typeof doc.elementsFromPoint !== 'function') return null
    return doc.elementsFromPoint(x, y).find((el) => el !== sheet) || null
  }
  function say(next) {
    if (next === pass) return
    pass = next
    setPass(next)
  }
  function judge(target) {
    // One in use: with another program in front, only the dialog itself takes
    // clicks (one that opens by itself never takes a game's).
    const busy = !!open() && doc.hasFocus()
    const passes = passesClicks({ on, target, open: busy })
    if (sheet) {
      const bar = !busy && inside(target, '.toolbar')
      sheet.style.pointerEvents = passes || bar ? 'auto' : 'none'
    }
    say(passes)
  }
  function onMove(e) {
    last = { x: e.clientX, y: e.clientY }
    // A button held (the slider dragged off the bar): its release is Tessel's.
    if (e.buttons) return
    judge(e.target === sheet ? under(e.clientX, e.clientY) : e.target)
  }
  // Something opened or closed, or the window got or lost the keyboard, with
  // the pointer still.
  function refresh() {
    if (!on) return
    judge(last ? under(last.x, last.y) : doc.querySelector('.toolbar'))
  }
  function set(next) {
    if (!!next === on) return
    on = !!next
    if (on) {
      last = null
      sheet = doc.createElement('div')
      sheet.className = 'click-through-sheet'
      sheet.setAttribute('aria-hidden', 'true')
      const bar = doc.querySelector('.toolbar')
      sheet.style.top = `${Math.max(0, Math.round(bar ? bar.getBoundingClientRect().bottom : 0))}px`
      doc.body.appendChild(sheet)
      doc.addEventListener('mousemove', onMove, true)
      win.addEventListener('focus', refresh)
      win.addEventListener('blur', refresh)
      return
    }
    doc.removeEventListener('mousemove', onMove, true)
    win.removeEventListener('focus', refresh)
    win.removeEventListener('blur', refresh)
    if (sheet) sheet.remove()
    sheet = null
    say(false)
  }
  return { set, refresh }
}
