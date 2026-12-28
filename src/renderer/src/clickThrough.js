// The pinned window's click-through (the toolbar's toggle): clicks go to the
// window underneath Tessel, except on its top bar and the menus and dialogs it
// opens, so it can always be turned off from there. The window keeps receiving
// the pointer's moves while clicks pass through (main: setIgnoreMouseEvents
// with forward), and App.vue asks this, as the pointer moves, whether the
// window takes the clicks where the pointer is.

// Where Tessel keeps its clicks: the top bar, its menus and popovers, dialogs.
export const CLICKABLE = '.toolbar, .toolbar-menu, .orca-menu, .notif-menu, [role="menu"], [role="dialog"]'

// -> true when a click at the pointer must go to the window underneath.
export function passesClicks({ on, target, menuOpen }) {
  if (!on || menuOpen) return false
  return !(target && typeof target.closest === 'function' && target.closest(CLICKABLE))
}
