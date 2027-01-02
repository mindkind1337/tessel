// The built-in browser's pages (main process). The window shows each page in
// a <webview> (BrowserPane.vue); everything that decides what such a page
// may do is here, never in the window. After Orca's browser guest policies
// (MIT, Copyright (c) 2026 Lovecast Inc.: src/main/window/main-window-
// webview-security.ts, src/main/browser/browser-manager-guest-navigation-
// policy.ts, browser-manager-guest-popup-policy.ts, browser-session-
// partition-policies.ts, browser-grab-screenshot.ts).
//
// - A page is attached only in Tessel's window, only in the browser's own
//   session (BROWSER_PARTITION: its cookies and storage apart from Tessel's),
//   only on an http(s) page or the blank page, and always with: no preload
//   (the page never sees Tessel's shellApi), sandbox, context isolation, no
//   Node, web security on.
// - It only goes to http(s) pages (a link, a redirect); a new window opens in
//   the same pane instead (the window is told); downloads use Save As in
//   that session; writing to the clipboard and full screen are granted;
//   camera, microphone, location, notifications, screen sharing: the user is
//   asked, per site (sitePermissions.js), in the main session only; the rest
//   is refused, the window says so. A page's
//   full screen (a video's button) covers Tessel's window, not the screen:
//   only right after the user's click in the page (Chromium's rule), and
//   Escape always ends it (the page cannot keep it).
// - A new window only right after the user clicked or typed in the page (an
//   ad frame opening one on its own is refused).
// - Design Mode (pick an element, a screenshot) runs a script in the page
//   (browserPicker.js); what comes back is untrusted and checked again here.
// - A browser's everyday input: its keys (find, zoom, history, reload, stop),
//   Ctrl+wheel zoom, the mouse's back/forward buttons and a right-click menu
//   are handled here and told to the window; a middle-click or Ctrl+click on
//   a link opens it in a new pane (the same popup rule); a window.open with
//   a size (a sign-in popup) is a window of its own, with its opener. After Orca's
//   src/main/browser/browser-guest-context-menu.ts and
//   browser-guest-wheel-zoom.ts (MIT, Copyright (c) 2026 Lovecast Inc.).
import fs from 'fs'
import { join, relative } from 'path'
import crypto from 'crypto'
import { allowedBrowserUrl, BLANK_URL } from '../shared/browserUrl'
import { pickerScript, clampPickPayload } from './browserPicker'
import { t } from './i18n'
import { isViewPartition, guardViewSession } from './liveShareView'
import { createBrowserDownloads } from './browserDownloads'
import { kindsOf } from './sitePermissions'

export const BROWSER_PARTITION = 'persist:tessel-browser'
// A second session for agent-driven pages, used only when the user turns on
// "Agents use a separate browser session" (Settings > Browser): its cookies
// (and the logins imported into the main session) stay apart from the agents'.
export const BROWSER_PARTITION_AGENT = 'persist:tessel-browser-agent'
// Pages a Live Share guest opens (a new window from its click in a page the
// host lets it use): a session kept in memory only, with none of the host's
// logins or cookies, gone when Tessel quits; hardened like the others.
export const BROWSER_PARTITION_GUEST = 'tessel-browser-guest'
// Every partition a browser page may use (nothing else attaches), and a
// Live Share guest's view of the host's pages (liveShareView.js: in memory,
// one per session, its requests to the guest's own network refused).
export const BROWSER_PARTITIONS = new Set([BROWSER_PARTITION, BROWSER_PARTITION_AGENT, BROWSER_PARTITION_GUEST])
export const isBrowserPartition = (p) => BROWSER_PARTITIONS.has(p) || isViewPartition(p)
// A picked element's screenshot, a page's: at most this big (PNG).
const MAX_SCREENSHOT_BYTES = 8 * 1024 * 1024
// A screenshot the page never gives.
const CAPTURE_TIMEOUT_MS = 4000
// Waiting for a click on the page.
const PICK_TIMEOUT_MS = 10 * 60 * 1000
// The permissions a page gets without asking: writing to the clipboard (a "Copy"
// button) and full screen (a video's button: the page covers Tessel's
// window; the window itself stays as it is, disableHtmlFullscreenWindowResize
// on both the page and the window).
const GRANTED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen'])
// Refused without a word: a page reads the motion sensors for no reason of the
// user's (a sign-in page's bot check), nothing is lost, nothing to decide.
const QUIET_PERMISSIONS = new Set(['sensors'])
// A new window counts only this soon after the user's own click or key in
// the page (a popup blocker's rule); later, or with none, it is refused.
const POPUP_GESTURE_MS = 1500
// window.open with a size (width= or height= among its features): a window
// of its own, as a browser opens one, in the page's session and with
// window.opener live. A sign-in flow opens such a window and waits for it to
// post its result to the opener and close itself (Google's, GitHub's,
// Microsoft's); opened in the pane instead, the opener was gone with the
// page, nothing came back and the flow ended on a blank callback page
// (xfree.com's Google sign-in, 2026-11-07). A window.open without a size and
// a link's new tab stay in the pane, as before. Its size is what the page
// asked, within these bounds, centred on Tessel's window.
const POPUP_SIZE = /(?:^|[\s,;])(?:inner)?(?:width|height)\s*=/i
const POPUP_DEFAULT = { width: 600, height: 700 }
const POPUP_MIN = 300
const POPUP_MAX = { width: 1400, height: 1000 }
// Electron makes the window from the page's whole features string (every
// key=value of it, "alwaysOnTop=yes", "frame=no", "kiosk=yes", "show=no"…)
// under what is overridden: a plain, framed, closable window, never on top,
// full screen, invisible or see-through, whatever the page asked.
export const POPUP_WINDOW = Object.freeze({
  show: true,
  frame: true,
  fullscreen: false,
  fullscreenable: false,
  kiosk: false,
  simpleFullscreen: false,
  alwaysOnTop: false,
  transparent: false,
  opacity: 1,
  skipTaskbar: false,
  focusable: true,
  resizable: true,
  movable: true,
  minimizable: true,
  maximizable: false,
  closable: true,
  modal: false,
  enableLargerThanScreen: false,
  titleBarStyle: 'default',
  thickFrame: true,
  type: undefined,
  center: false,
  useContentSize: false,
  minWidth: POPUP_MIN,
  minHeight: POPUP_MIN,
  maxWidth: POPUP_MAX.width,
  maxHeight: POPUP_MAX.height
})
export function popupWindowSize(features, bounds = null) {
  const text = String(features || '')
  const pick = (name) => {
    const m = new RegExp(`(?:^|[\\s,;])(?:inner)?${name}\\s*=\\s*(\\d{2,5})`, 'i').exec(text)
    return m ? Number(m[1]) : null
  }
  const clamp = (v, max, fallback) => (Number.isFinite(v) && v > 0 ? Math.min(Math.max(Math.round(v), POPUP_MIN), max) : fallback)
  const width = clamp(pick('width'), POPUP_MAX.width, POPUP_DEFAULT.width)
  const height = clamp(pick('height'), POPUP_MAX.height, POPUP_DEFAULT.height)
  const out = { width, height }
  if (bounds && Number.isFinite(bounds.x) && Number.isFinite(bounds.y) && Number.isFinite(bounds.width) && Number.isFinite(bounds.height)) {
    out.x = Math.round(bounds.x + (bounds.width - width) / 2)
    out.y = Math.round(bounds.y + (bounds.height - height) / 2)
  }
  return out
}
// The user's input that may open a window (what browsers call an activation).
const GESTURE_INPUTS = new Set(['mouseDown', 'mouseUp', 'keyDown', 'rawKeyDown', 'touchStart', 'touchEnd', 'gestureTap', 'pointerDown', 'pointerUp'])
// What the window may still choose for a page, the rest of its
// webPreferences is dropped: display settings that grant nothing (zoom, spell
// check, default text encoding, throttling when hidden) and two switches that
// only take away (no dialogs, no popups).
const KEPT_WEB_PREFERENCES = new Set(['zoomFactor', 'spellcheck', 'defaultEncoding', 'backgroundThrottling', 'disableDialogs', 'disablePopups'])
// Ctrl+wheel: requests for the same zoom closer than this are one step.
const ZOOM_REPEAT_MS = 60
// Screenshots and Design Mode messages (screenshotDir) kept this long.
const KEEP_FILES_MS = 24 * 60 * 60 * 1000
const OWN_FILE = /^browser-(?:\d+-[0-9a-f]{6}\.png|feedback-\d+-[0-9a-f]{6}\.md)$/i
// A Design Mode message saved for an agent: at most this big (UTF-8).
const MAX_FEEDBACK_BYTES = 512 * 1024
// A page asking again and again: said once a minute per page and permission.
const DENIED_NOTICE_MS = 60 * 1000
// Keys the page keeps from the window (they would go to the page): the
// browser's own shortcuts are sent to the window.
function shortcutOf(input) {
  if (input.type !== 'keyDown') return null
  const ctrl = input.control || input.meta
  const key = String(input.key || '')
  const k = key.toLowerCase()
  if (ctrl && !input.alt && k === 'l') return 'focusAddress'
  if (ctrl && !input.alt && !input.shift && k === 'f') return 'find'
  if ((ctrl && !input.shift && k === 'r') || (key === 'F5' && !ctrl)) return 'reload'
  if ((ctrl && input.shift && k === 'r') || (key === 'F5' && ctrl)) return 'hardReload'
  if (input.alt && !ctrl && key === 'ArrowLeft') return 'back'
  if (input.alt && !ctrl && key === 'ArrowRight') return 'forward'
  if (key === 'F12' || (ctrl && input.shift && k === 'i')) return 'devTools'
  if (ctrl && !input.alt && (key === '=' || key === '+')) return 'zoomIn'
  if (ctrl && !input.alt && key === '-') return 'zoomOut'
  if (ctrl && !input.alt && key === '0') return 'zoomReset'
  // Tessel's own shortcuts (Ctrl+Shift+P, Ctrl+Shift+W, Ctrl+PageDown, F1...):
  // the window runs them as if the page were not there.
  if (ctrl && input.shift && !input.alt && APP_KEYS.includes(k)) return 'app'
  if (ctrl && !input.shift && !input.alt && (key === 'PageUp' || key === 'PageDown' || key === ',')) return 'app'
  // Ctrl+`: the floating terminal (the key left of 1, whatever it prints).
  if (ctrl && !input.shift && !input.alt && (input.code === 'Backquote' || key === '`')) return 'app'
  if (key === 'F1') return 'app'
  return null
}
const APP_KEYS = ['e', 'o', 'w', 'b', 'k', 'x', 'g', 'n', 't', ' ', 'p', 'j']

// An Escape the page leaves alone is the window's too (the side panel's
// fullscreen ends on Esc). Whether the page used it is seen from an isolated
// world (the page never sees this): each trusted Escape keydown that reaches
// the page's window is counted once the page's own handlers ran, with
// whether one prevented it. One the page stopped before its window (or that
// went to a frame) is never counted: the page's.
const ESC_WORLD = 1998
const ESC_WATCH = `(() => {
  if (window.__tesselEsc) return;
  const s = window.__tesselEsc = { n: 0, prevented: false };
  window.addEventListener('keydown', (e) => {
    if (!e.isTrusted || e.key !== 'Escape') return;
    setTimeout(() => { s.prevented = e.defaultPrevented; s.n++; }, 0);
  });
})()`
const ESC_READ = `(() => { const s = window.__tesselEsc; return s ? { n: s.n, prevented: s.prevented } : null; })()`
// How long, at most, the page takes to see its Escape (looked at this often).
const ESC_WAIT_MS = 320
const ESC_POLL_MS = 40

// Middle-click or Ctrl+click on a link: a new pane (a browser's new tab).
// The rest (target=_blank, window.open) stays in the same pane.
export function wantsNewPane(disposition, mouse) {
  if (disposition === 'background-tab') return true
  if (disposition !== 'foreground-tab' && disposition !== 'new-window') return false
  return !!mouse && (mouse.middle || mouse.ctrl)
}

// An agent's right-click (agentBrowser.js) goes to the page: Tessel's own
// page menu stays closed for it (it would open on the user's screen, over
// whatever they do). Once, for the menu at the agent's point (CSS pixels of
// the page; the menu's are the page's zoomed pixels), soon after.
// Page id -> { until, x, y }.
const quietMenus = new Map()
export const QUIET_MENU_MS = 1500
const QUIET_MENU_SLACK = 4
export function quietContextMenu(id, at = null, ms = QUIET_MENU_MS) {
  if (quietMenus.size > 100) quietMenus.clear()
  quietMenus.set(id, { until: Date.now() + ms, x: at && Number.isFinite(at.x) ? at.x : null, y: at && Number.isFinite(at.y) ? at.y : null })
}
// params: Electron's context-menu params ({ x, y }); zoom: the page's zoom factor.
export function contextMenuQuiet(id, params = null, zoom = 1) {
  const q = quietMenus.get(id)
  if (!q) return false
  if (Date.now() > q.until) {
    quietMenus.delete(id)
    return false
  }
  if (q.x != null && params && Number.isFinite(params.x) && Number.isFinite(params.y)) {
    const z = zoom > 0 ? zoom : 1
    const near = (a, b) => Math.abs(a - b) <= QUIET_MENU_SLACK
    if (!(near(params.x, q.x * z) && near(params.y, q.y * z)) && !(near(params.x, q.x) && near(params.y, q.y))) return false
  }
  quietMenus.delete(id)
  return true
}

// What a right-click in a page offers (Electron shows no menu of its own):
// [{ id, label, enabled }] or { type: 'separator' }. params: Electron's
// context-menu params; nav: { canGoBack, canGoForward }.
export function contextMenuItems(params = {}, nav = {}) {
  const items = []
  const sep = () => {
    if (items.length && items[items.length - 1].type !== 'separator') items.push({ type: 'separator' })
  }
  const link = params.linkURL ? allowedBrowserUrl(params.linkURL) : null
  if (link && link !== BLANK_URL) {
    items.push({ id: 'openLinkNewPane', label: t('main.browserMenu.openLinkNewPane', 'Open Link in New Pane') })
    items.push({ id: 'openLinkExternal', label: t('main.browserMenu.openLinkExternal', 'Open Link in Default Browser') })
    items.push({ id: 'copyLink', label: t('main.browserMenu.copyLink', 'Copy Link Address') })
    sep()
  }
  const src = params.srcURL ? allowedBrowserUrl(params.srcURL) : null
  if (params.mediaType === 'image' && params.hasImageContents !== false) {
    items.push({ id: 'copyImage', label: t('main.browserMenu.copyImage', 'Copy Image') })
    if (src && src !== BLANK_URL) items.push({ id: 'copyImageAddress', label: t('main.browserMenu.copyImageAddress', 'Copy Image Address') })
    sep()
  }
  const flags = params.editFlags || {}
  if (params.isEditable) {
    items.push({ id: 'undo', label: t('main.browserMenu.undo', 'Undo'), enabled: !!flags.canUndo })
    items.push({ id: 'redo', label: t('main.browserMenu.redo', 'Redo'), enabled: !!flags.canRedo })
    sep()
    items.push({ id: 'cut', label: t('main.browserMenu.cut', 'Cut'), enabled: !!flags.canCut })
    items.push({ id: 'copy', label: t('main.browserMenu.copy', 'Copy'), enabled: !!flags.canCopy })
    items.push({ id: 'paste', label: t('main.browserMenu.paste', 'Paste'), enabled: !!flags.canPaste })
    items.push({ id: 'selectAll', label: t('main.browserMenu.selectAll', 'Select All'), enabled: flags.canSelectAll !== false })
    sep()
  } else if (params.selectionText && String(params.selectionText).trim()) {
    items.push({ id: 'copy', label: t('main.browserMenu.copy', 'Copy') })
    sep()
  }
  items.push({ id: 'back', label: t('main.browserMenu.back', 'Back'), enabled: !!nav.canGoBack })
  items.push({ id: 'forward', label: t('main.browserMenu.forward', 'Forward'), enabled: !!nav.canGoForward })
  items.push({ id: 'reload', label: t('main.browserMenu.reload', 'Reload') })
  // The user's own way to print (a page's print() needs their click: src/preload/pageGuard.js).
  items.push({ id: 'print', label: t('main.browserMenu.print', 'Print…') })
  if (!params.isEditable) items.push({ id: 'selectAll', label: t('main.browserMenu.selectAll', 'Select All') })
  sep()
  // The page's devtools open from the toolbar too (F12).
  items.push({ id: 'inspect', label: t('main.browserMenu.inspect', 'Inspect') })
  return items
}

// agentSessionOnly() -> bool: Settings > Browser > "Agents use a separate
// browser session". On, guestById (the agents' only way to a page) gives only
// pages of the agents' own session, never the user's with its logins.
export function createBrowserGuests({ getWindow, send, log = null, screenshotDir, electron, openExternal = null, onGuest = null, agentSessionOnly = () => false, downloadsDir = () => screenshotDir, revealDownload = () => {}, agentControlsPage = () => false, agentActsOnPage = () => false, pageGuardPreload = null, sitePermissions = null, killProcess = (pid) => process.kill(pid) }) {
  const { webContents, clipboard, nativeImage, session: electronSession, Menu = null } = electron
  // guest id -> { cancel } while an element is being picked.
  const picking = new Map()
  // Our hardened sessions, by partition (so a page is only accepted in one we
  // made and locked down ourselves, never another webContents' session).
  const ourSessions = new Map()
  const downloads = createBrowserDownloads({ directory: downloadsDir, send, reveal: revealDownload })

  const warn = (msg) => log && log.warn('browser', msg)

  // The pages attached in Tessel's window (the Resource Manager lists what
  // each one uses), and those being put to sleep: their process ending is
  // meant, not a failure.
  const attached = new Set()
  const sleeping = new Map() // guest id -> { guest, timer, frames }

  // The partition a browser session was made from (a popup window of a page
  // shares it), or null for a session that is not one of ours.
  function partitionOf(ses) {
    if (!ses) return null
    for (const [p, s] of ourSessions) if (s === ses) return p
    for (const p of BROWSER_PARTITIONS) if (electronSession.fromPartition(p) === ses) return p
    return null
  }
  function isBrowserSession(ses) {
    if (!ses) return false
    for (const s of ourSessions.values()) if (s === ses) return true
    // A partition we have not hardened yet still resolves to the same session
    // object: recognise it so a page is matched even before its first attach.
    for (const p of BROWSER_PARTITIONS) if (electronSession.fromPartition(p) === ses) return true
    return false
  }

  // A browser session (the main one, or the agents' when asked): its
  // permissions and downloads, hardened once.
  function browserSession(partition = BROWSER_PARTITION) {
    if (!isBrowserPartition(partition)) partition = BROWSER_PARTITION
    const existing = ourSessions.get(partition)
    if (existing) return existing
    const ses = electronSession.fromPartition(partition)
    ourSessions.set(partition, ses)
    if (isViewPartition(partition)) guardViewSession(ses, { log })
    // Tessel's own preload in every page (src/preload/pageGuard.js): print
    // only after the user's click or key. It exposes nothing to the page.
    if (pageGuardPreload && typeof ses.registerPreloadScript === 'function') {
      try {
        ses.registerPreloadScript({ id: 'tessel-page-guard', type: 'frame', filePath: pageGuardPreload })
      } catch (err) {
        warn(`the page guard could not be added: ${err.message}`)
      }
    }
    // Asked, per site, only in the main session's own panes (sitePermissions.js):
    // never in a sign-in popup's window, which has nowhere to ask.
    const asks = sitePermissions && partition === BROWSER_PARTITION
    ses.setPermissionRequestHandler((wc, permission, callback, details) => {
      if (asks && wc && !wc.isDestroyed() && pageById(wc.id)) {
        // The mouse held by a page (a game, a 3D view), as in Chrome: Escape
        // gives it back. Not for an agent's own click: yours still gets it in a
        // page an agent drives (its badge stays long after its last action).
        if (permission === 'pointerLock') return callback(!(agentControlsPage(wc.id) === true && agentActsOnPage(wc.id)))
        if (kindsOf(permission, details)) return sitePermissions.request(wc, permission, callback, details)
      }
      const ok = GRANTED_PERMISSIONS.has(permission)
      if (!ok && !QUIET_PERMISSIONS.has(permission) && shouldTellDenied(wc, permission)) {
        send('browser:permissionDenied', {
          webContentsId: wc && !wc.isDestroyed() ? wc.id : null,
          permission: String(permission).slice(0, 60),
          origin: originOf((details && details.requestingUrl) || (wc && !wc.isDestroyed() ? wc.getURL() : ''))
        })
      }
      callback(ok)
    })
    ses.setPermissionCheckHandler((wc, permission, origin, details) => GRANTED_PERMISSIONS.has(permission) || !!(asks && sitePermissions.check(wc, permission, details, origin)))
    // Screen sharing: what the user picked, else never. null refuses it (an object without the video
    // asked for makes Electron throw a TypeError in the main process).
    if (typeof ses.setDisplayMediaRequestHandler === 'function') ses.setDisplayMediaRequestHandler((req, callback) => (asks ? sitePermissions.display(req, callback) : callback(null)))
    // Keep Chromium's authenticated response and native Save As dialog.
    ses.on('will-download', (event, item, wc) => {
      if (isViewPartition(partition) || !wc || !pageById(wc.id) || !/^(https?:|blob:)/i.test(item.getURL())) {
        event.preventDefault()
        return
      }
      try { downloads.accept(item, wc.id, { unattended: agentControlsPage(wc.id) === true }) } catch {
        event.preventDefault()
        send('browser:downloadBlocked', { webContentsId: wc.id, url: null, name: '' })
      }
    })
    return ses
  }

  // The page guard asks what the user decided (src/preload/pageGuard.js) and
  // waits for the answer: a page that cannot ask the user gets "no" at once.
  function refusePageQuestions(wc) {
    if (!wc.ipc || typeof wc.ipc.on !== 'function') return
    wc.ipc.on('tessel-page:permission', (event) => {
      event.returnValue = 'deny'
    })
  }

  const deniedAt = new Map()
  function shouldTellDenied(wc, permission) {
    const key = `${wc && !wc.isDestroyed() ? wc.id : 0}:${permission}`
    const at = Date.now()
    if (at - (deniedAt.get(key) || 0) < DENIED_NOTICE_MS) return false
    deniedAt.set(key, at)
    if (deniedAt.size > 500) deniedAt.clear()
    return true
  }

  function originOf(url) {
    try {
      const origin = new URL(String(url)).origin
      return origin === 'null' ? '' : origin.slice(0, 300)
    } catch {
      return ''
    }
  }

  // --- Attaching a page in the window --------------------------------------------
  // will-attach-webview of Tessel's window: refused unless it is the
  // browser's, and always locked down.
  function onWillAttach(event, webPreferences, params) {
    const src = params.src ? allowedBrowserUrl(params.src) : BLANK_URL
    if (!isBrowserPartition(params.partition) || !src) {
      warn(`refused a page: ${String(params.partition || '').slice(0, 60)} ${String(params.src || '').slice(0, 200)}`)
      event.preventDefault()
      return
    }
    browserSession(params.partition)
    // Rebuilt from an allow-list rather than cleaned key by key: a setting
    // Electron adds later (or one forgotten here) never reaches the page.
    // Gone with it: preload, preloadURL, additionalArguments, session (only
    // the partition below picks the page's session), enableBlinkFeatures...
    for (const key of Object.keys(webPreferences)) {
      if (!KEPT_WEB_PREFERENCES.has(key)) delete webPreferences[key]
    }
    delete params.preload
    Object.assign(webPreferences, {
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      nodeIntegrationInWorker: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
      webviewTag: false,
      plugins: false,
      javascript: true,
      partition: params.partition,
      disableHtmlFullscreenWindowResize: true,
      // alert() in a loop would hold Tessel's whole window: from the second
      // dialog on, the page's dialogs can be turned off.
      safeDialogs: true,
      // A guest is transparent by default: a page without its own background
      // (and its frames) showed on Tessel's dark pane. White, as in a browser.
      transparent: false
    })
    params.src = src
  }

  // did-attach-webview: the page's own rules.
  function onDidAttach(_event, guest) {
    attached.add(guest)
    const guestId = guest.id
    guest.once('destroyed', () => {
      attached.delete(guest)
      const s = sleeping.get(guestId)
      if (s) clearTimeout(s.timer)
      sleeping.delete(guestId)
    })
    // Its console kept for the agents' browser tools (agentBrowser.js).
    if (onGuest) {
      try {
        onGuest(guest)
      } catch (err) {
        warn(`watching a page failed: ${err.message}`)
      }
    }
    if (sitePermissions && partitionOf(guest.session) === BROWSER_PARTITION) sitePermissions.attach(guest)
    else refusePageQuestions(guest)
    // When the user last clicked or typed in the page, and whether Tessel's
    // window was in full screen then (a page needs that click to ask for full
    // screen, so it is the window's state from before the page's).
    let gestureAt = 0
    let windowWasFull = null
    let popupWarned = false
    // The last mouse button pressed in the page: a middle-click or a
    // Ctrl+click asks for a new pane. A key or a touch since forgets it.
    let lastMouse = null
    const noteGesture = (type) => {
      if (!GESTURE_INPUTS.has(type)) return
      gestureAt = Date.now()
      if (type !== 'mouseDown' && type !== 'mouseUp' && type !== 'pointerDown' && type !== 'pointerUp') lastMouse = null
      const win = getWindow()
      windowWasFull = win && !win.isDestroyed() && typeof win.isFullScreen === 'function' ? win.isFullScreen() : null
    }
    guest.on('input-event', (_event, input) => noteGesture(input && input.type))
    guest.on('before-mouse-event', (_event, mouse) => {
      if (mouse && mouse.type === 'mouseDown') {
        const mods = Array.isArray(mouse.modifiers) ? mouse.modifiers : []
        lastMouse = { middle: mouse.button === 'middle', ctrl: mods.includes('control') || mods.includes('ctrl') || mods.includes('meta') }
      }
      noteGesture(mouse && mouse.type)
    })

    guest.setWindowOpenHandler(({ url, disposition, postBody, referrer, features }) => {
      if (url.startsWith('blob:')) {
        try {
          if (Date.now() - gestureAt <= POPUP_GESTURE_MS && new URL(url).origin === new URL(guest.getURL()).origin) {
            gestureAt = 0
            guest.downloadURL(url)
          }
        } catch { /* Invalid or expired blob: keep the popup blocked. */ }
        return { action: 'deny' }
      }
      // A link to a new window: opened in the same pane (the window decides).
      const target = allowedBrowserUrl(url)
      if (!target || target === BLANK_URL) return { action: 'deny' }
      // Only right after the user's own click or key, once per input: an ad
      // frame opening windows on its own would take the pane away.
      if (Date.now() - gestureAt > POPUP_GESTURE_MS) {
        if (!popupWarned) warn('blocked a new window without a click')
        popupWarned = true
        return { action: 'deny' }
      }
      gestureAt = 0
      // A sized window.open (POPUP_SIZE): a window of its own, hardened like
      // a page (nothing of Node, no <webview>, the page's own session), kept
      // with the page (did-create-window below). Electron opens it with
      // window.opener live.
      // Not when the click was an agent's: a window its tools cannot see or
      // use would stall its flow on the user's desktop; the pane, as before.
      // The user's own click gets one in any page, one in the agents' session
      // or driven by an agent too: with that session on, every page an agent
      // opened is in it, and the user's Google sign-ins there ended on a
      // blank accounts.google.com/gsi/transform (2026-12-24).
      const partition = disposition === 'new-window' && POPUP_SIZE.test(String(features || '')) && !agentActsOnPage(guest.id) ? partitionOf(guest.session) : null
      if (partition) {
        const win = getWindow()
        const live = win && !win.isDestroyed()
        const size = popupWindowSize(features, live && typeof win.getBounds === 'function' ? win.getBounds() : null)
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            ...POPUP_WINDOW,
            ...size,
            ...(live ? { parent: win } : {}),
            autoHideMenuBar: true,
            backgroundColor: '#ffffff',
            webPreferences: {
              partition,
              nodeIntegration: false,
              nodeIntegrationInSubFrames: false,
              nodeIntegrationInWorker: false,
              contextIsolation: true,
              sandbox: true,
              webviewTag: false,
              webSecurity: true,
              allowRunningInsecureContent: false,
              experimentalFeatures: false,
              enableBlinkFeatures: '',
              preload: undefined,
              additionalArguments: []
            }
          }
        }
      }
      // Preserve a form POST used to generate a PDF (rerouting through the
      // renderer would turn it into a GET and discard the request body).
      if (postBody?.data) {
        const contentType = postBody.contentType === 'multipart/form-data' && postBody.boundary
          ? `${postBody.contentType}; boundary=${postBody.boundary}` : postBody.contentType
        guest.loadURL(target, { postData: postBody.data, httpReferrer: referrer,
          ...(contentType ? { extraHeaders: `Content-Type: ${contentType}\r\n` } : {})
        }).catch(() => {})
        return { action: 'deny' }
      }
      const newPane = wantsNewPane(disposition, lastMouse)
      lastMouse = null
      send('browser:popup', { webContentsId: guest.id, url: target, ...(newPane ? { newPane: true } : {}) })
      return { action: 'deny' }
    })

    // Ctrl+wheel (or a touchpad pinch): Chromium asks, the pane zooms (its
    // own level, kept with the pane).
    // One wheel notch can come as two requests: one step each ZOOM_REPEAT_MS.
    let lastZoom = { direction: null, at: 0 }
    guest.on('zoom-changed', (event, direction) => {
      if (direction !== 'in' && direction !== 'out') return
      if (event && typeof event.preventDefault === 'function') event.preventDefault()
      const now = Date.now()
      if (lastZoom.direction === direction && now - lastZoom.at >= 0 && now - lastZoom.at < ZOOM_REPEAT_MS) return
      lastZoom = { direction, at: now }
      send('browser:shortcut', { webContentsId: guest.id, action: direction === 'in' ? 'zoomIn' : 'zoomOut' })
    })

    // A right-click: a browser's menu (Electron shows none).
    guest.on('context-menu', (_event, params) => {
      // An agent's right-click (agentBrowser.js) is for the page, not a menu on the user's screen.
      let zoom = 1
      try {
        zoom = typeof guest.getZoomFactor === 'function' ? guest.getZoomFactor() : 1
      } catch {
        zoom = 1
      }
      if (contextMenuQuiet(guest.id, params, zoom)) return
      showContextMenu(guest, params || {})
    })

    // The page starts or stops making sound: the window shows a speaker on
    // its tab (a click mutes it, as in a browser).
    guest.on('audio-state-changed', (event) => {
      send('browser:audio', { webContentsId: guest.id, audible: !!(event && event.audible) })
    })

    // A page in full screen covers Tessel's window; the window never goes
    // full screen for it (put back if it does anyway, unless the user had
    // put it there).
    let pageFull = false
    const undoFullScreen = () => {
      const win = getWindow()
      if (!win || win.isDestroyed() || typeof win.isFullScreen !== 'function') return
      if (windowWasFull !== true && win.isFullScreen()) win.setFullScreen(false)
    }
    guest.on('enter-html-full-screen', () => {
      pageFull = true
      undoFullScreen()
      // The window may only get there a moment later.
      setTimeout(undoFullScreen, 250)
    })
    guest.on('leave-html-full-screen', () => {
      pageFull = false
      undoFullScreen()
    })
    // Escape ends it, whatever the page does with its keys: from a world the
    // page cannot reach (its own document.exitFullscreen may be replaced).
    const exitPageFullScreen = () => {
      if (guest.isDestroyed()) return
      const code = 'document.fullscreenElement && document.exitFullscreen()'
      if (canWatch()) guest.executeJavaScriptInIsolatedWorld(ESC_WORLD, [{ code }]).catch(() => {})
      else guest.executeJavaScript(code, false).catch(() => {})
    }
    const exitPointerLock = () => {
      if (guest.isDestroyed() || !canWatch()) return
      guest.executeJavaScriptInIsolatedWorld(ESC_WORLD, [{ code: 'document.pointerLockElement && document.exitPointerLock()' }]).catch(() => {})
    }
    const guard = (event, url) => {
      if (!allowedBrowserUrl(url)) {
        event.preventDefault()
        warn(`blocked a navigation to ${String(url).slice(0, 200)}`)
      }
    }
    guest.on('will-navigate', guard)
    guest.on('will-redirect', guard)
    guest.on('will-frame-navigate', (event) => {
      // Frames too: never another scheme (a frame on javascript: or file:).
      if (event.url && !allowedBrowserUrl(event.url) && !/^(about:|data:|blob:)/i.test(event.url)) event.preventDefault()
    })
    // The page's Escape keys, counted in its isolated world (ESC_WATCH), for
    // each new document; escSeen: how many were looked at already.
    let escSeen = 0
    const canWatch = () => typeof guest.executeJavaScriptInIsolatedWorld === 'function'
    guest.on('dom-ready', () => {
      escSeen = 0
      if (!canWatch()) return
      setImmediate(() => {
        if (!guest.isDestroyed()) guest.executeJavaScriptInIsolatedWorld(ESC_WORLD, [{ code: ESC_WATCH }]).catch(() => {})
      })
    })
    // Once the page saw this Escape: the window is told unless the page used it.
    function escapeToWindow() {
      const until = Date.now() + ESC_WAIT_MS
      const look = async () => {
        if (guest.isDestroyed()) return
        let s = null
        try {
          s = await guest.executeJavaScriptInIsolatedWorld(ESC_WORLD, [{ code: ESC_READ }])
        } catch {
          s = null
        }
        if (s && Number.isSafeInteger(s.n) && s.n > escSeen) {
          escSeen = s.n
          if (!s.prevented) send('browser:shortcut', { webContentsId: guest.id, action: 'escape' })
          return
        }
        if (Date.now() < until) setTimeout(look, ESC_POLL_MS)
      }
      setTimeout(look, ESC_POLL_MS)
    }
    guest.on('before-input-event', (event, input) => {
      if (input) noteGesture(input.type)
      const escape = input && input.type === 'keyDown' && input.key === 'Escape'
      // A page in full screen: Escape only takes it out (as in a browser).
      if (escape && pageFull) {
        event.preventDefault()
        setImmediate(exitPageFullScreen)
        return
      }
      // A page holding the mouse: Escape always gives it back.
      if (escape) setImmediate(exitPointerLock)
      // Escape stops a page still loading; the page gets its Escape too.
      if (escape && !input.control && !input.alt && !input.meta) {
        // After the event, like the refused pages below (Electron 42 crashes
        // on some page changes made from inside an event).
        if (typeof guest.isLoading === 'function' && guest.isLoading()) {
          setImmediate(() => {
            if (!guest.isDestroyed()) guest.stop()
          })
        } else if (canWatch()) escapeToWindow()
        return
      }
      const action = shortcutOf(input)
      if (!action) return
      event.preventDefault()
      const keys = action === 'app' ? { key: String(input.key).slice(0, 20), code: String(input.code || '').slice(0, 20), ctrl: !!(input.control || input.meta), shift: !!input.shift } : {}
      send('browser:shortcut', { webContentsId: guest.id, action, ...keys })
    })
    // A new page: an element being picked on the old one is dropped. A page
    // loaded some other way than a link (loadURL) is held to the same rule.
    guest.on('did-start-navigation', (details) => {
      if (!details || !details.isMainFrame || details.isSameDocument) return
      cancelPick(guest.id)
      if (!allowedBrowserUrl(details.url) && !/^(about:blank|data:text\/html,?$|chrome-error:)/i.test(String(details.url))) {
        warn(`stopped a page on ${String(details.url).slice(0, 200)}`)
        // Not from inside this event: loading another page there crashes
        // the main process (seen with Electron 42).
        setImmediate(() => {
          if (guest.isDestroyed()) return
          guest.stop()
          guest.loadURL(BLANK_URL).catch(() => {})
        })
      }
    })
    guest.on('destroyed', () => cancelPick(guest.id))
    // The window a sized window.open got (above): no menu bar, no window of
    // its own (a popup's popup), http(s) pages only (a custom scheme a flow
    // redirects to would reach the system), and closed with its page.
    guest.on('did-create-window', (child) => {
      try {
        const wc = child && child.webContents
        if (!wc) return
        refusePageQuestions(wc)
        // No menu at all (a hidden one still answers its shortcuts: DevTools, full screen).
        if (typeof child.removeMenu === 'function') child.removeMenu()
        if (typeof child.setMenuBarVisibility === 'function') child.setMenuBarVisibility(false)
        wc.setWindowOpenHandler(() => ({ action: 'deny' }))
        const onlyWeb = (event, url) => {
          if (!allowedBrowserUrl(url)) event.preventDefault()
        }
        wc.on('will-navigate', onlyWeb)
        wc.on('will-redirect', onlyWeb)
        // Its frames too, as the page's own (a frame to javascript: or file:).
        wc.on('will-frame-navigate', (details) => {
          if (details && !allowedBrowserUrl(details.url) && typeof details.preventDefault === 'function') details.preventDefault()
        })
        // Destroyed, not closed: a page's beforeunload cannot keep the window
        // once its pane is gone.
        const closeIt = () => {
          if (!child.isDestroyed()) child.destroy()
        }
        guest.once('destroyed', closeIt)
        child.once('closed', () => guest.off('destroyed', closeIt))
      } catch (err) {
        warn(`a page's popup window could not be set up: ${err.message}`)
      }
    })
    // A page's process that ends (a crash, killed, out of memory): logged,
    // the window shows "page stopped" with Reload.
    guest.on('render-process-gone', (_event, details) => {
      // Put to sleep (sleepPages): said to its pane already.
      if (sleeping.has(guestId)) {
        endFrames(guestId)
        return
      }
      warn(`a page's process ended: ${String((details && details.reason) || 'unknown').slice(0, 40)} (exit code ${details && details.exitCode})`)
    })
  }

  // --- The right-click menu ------------------------------------------------------------
  function navState(guest) {
    const h = guest.navigationHistory
    try {
      if (h && typeof h.canGoBack === 'function') return { canGoBack: h.canGoBack(), canGoForward: h.canGoForward() }
      return { canGoBack: !!(guest.canGoBack && guest.canGoBack()), canGoForward: !!(guest.canGoForward && guest.canGoForward()) }
    } catch {
      return { canGoBack: false, canGoForward: false }
    }
  }
  function goHistory(guest, dir) {
    const h = guest.navigationHistory
    if (h && typeof h.goBack === 'function') return dir < 0 ? h.goBack() : h.goForward()
    if (dir < 0 && guest.goBack) guest.goBack()
    else if (dir > 0 && guest.goForward) guest.goForward()
  }
  const at = (n) => (Number.isFinite(Number(n)) ? Math.round(Number(n)) : 0)
  // What a menu item does. Link and image addresses: http(s) only, checked
  // again here.
  function runMenuItem(guest, id, params = {}) {
    if (!guest || guest.isDestroyed()) return
    const link = params.linkURL ? allowedBrowserUrl(params.linkURL) : null
    const src = params.srcURL ? allowedBrowserUrl(params.srcURL) : null
    switch (id) {
      case 'openLinkNewPane':
        if (link && link !== BLANK_URL) send('browser:popup', { webContentsId: guest.id, url: link, newPane: true })
        return
      case 'openLinkExternal':
        if (link && link !== BLANK_URL && openExternal) openExternal(link)
        return
      case 'copyLink':
        if (link && link !== BLANK_URL && clipboard.writeText) clipboard.writeText(link)
        return
      case 'copyImage':
        if (typeof guest.copyImageAt === 'function') guest.copyImageAt(at(params.x), at(params.y))
        return
      case 'copyImageAddress':
        if (src && src !== BLANK_URL && clipboard.writeText) clipboard.writeText(src)
        return
      case 'undo':
      case 'redo':
      case 'cut':
      case 'copy':
      case 'paste':
      case 'selectAll':
        if (typeof guest[id] === 'function') guest[id]()
        return
      case 'back':
        return goHistory(guest, -1)
      case 'forward':
        return goHistory(guest, 1)
      case 'reload':
        return guest.reload()
      case 'print':
        return guest.print({}, () => {})
      case 'inspect':
        // In its own window, like the toolbar's devtools.
        guest.openDevTools({ mode: 'detach' })
        if (typeof guest.inspectElement === 'function') guest.inspectElement(at(params.x), at(params.y))
        return
    }
  }
  function showContextMenu(guest, params = {}) {
    const win = getWindow()
    if (!Menu || !win || win.isDestroyed() || !guest || guest.isDestroyed()) return null
    const template = contextMenuItems(params, navState(guest)).map((item) =>
      item.type === 'separator' ? item : { label: item.label, enabled: item.enabled !== false, click: () => runMenuItem(guest, item.id, params) }
    )
    const menu = Menu.buildFromTemplate(template)
    menu.popup({ window: win })
    return menu
  }

  // The browser page that has the keyboard in Tessel's window, if one does.
  function focusedGuest(win) {
    const wc = typeof webContents.getFocusedWebContents === 'function' ? webContents.getFocusedWebContents() : null
    if (!wc || wc.isDestroyed() || typeof wc.getType !== 'function' || wc.getType() !== 'webview') return null
    if (wc.hostWebContents !== win.webContents || !isBrowserSession(wc.session)) return null
    return wc
  }

  function attachToWindow(win) {
    win.webContents.on('will-attach-webview', onWillAttach)
    win.webContents.on('did-attach-webview', onDidAttach)
    // The mouse's back and forward buttons (Windows gives them to the window
    // as app commands): the page with the keyboard, else the active pane.
    if (typeof win.on === 'function') {
      win.on('app-command', (_event, command) => {
        const action = command === 'browser-backward' ? 'back' : command === 'browser-forward' ? 'forward' : null
        if (!action) return
        const guest = focusedGuest(win)
        if (guest) send('browser:shortcut', { webContentsId: guest.id, action })
        else send('browser:appCommand', { action })
      })
    }
  }

  // Asked by Tessel's window, nothing else (browser:* channels are exempt
  // from index.js's IPC guard: each handler checks here).
  function fromWindow(event) {
    const win = getWindow()
    return !!(win && !win.isDestroyed() && event && event.sender === win.webContents)
  }

  // A page of the browser shown in Tessel's window, asked for by the window.
  function guestFor(event, id) {
    const win = getWindow()
    if (!fromWindow(event)) return null
    const guest = Number.isSafeInteger(id) ? webContents.fromId(id) : null
    if (!guest || guest.isDestroyed() || guest.getType() !== 'webview') return null
    if (guest.hostWebContents !== win.webContents) return null
    if (!isBrowserSession(guest.session)) return null
    return guest
  }

  // --- What the pages use, and putting them to sleep (the Resource Manager) -------------
  const ourPage = (win, wc) => {
    try {
      return !!wc && !wc.isDestroyed() && wc.getType() === 'webview' && wc.hostWebContents === win.webContents && isBrowserSession(wc.session)
    } catch {
      return false
    }
  }
  // The processes a page runs in: its own, and those of its frames from
  // other sites (Chromium gives each site its own). ownOnly: without the
  // frames. strict: null when it could not all be read (else what was read).
  function pidsOf(wc, { ownOnly = false, strict = false } = {}) {
    const pids = new Set()
    try {
      if (!wc || wc.isDestroyed()) return []
      // Its process ended (asleep, or stopped by itself): it runs in none.
      if (typeof wc.isCrashed === 'function' && wc.isCrashed()) return []
      const own = typeof wc.getOSProcessId === 'function' ? wc.getOSProcessId() : 0
      if (Number.isSafeInteger(own) && own > 0) pids.add(own)
      if (!ownOnly) {
        const frames = wc.mainFrame && wc.mainFrame.framesInSubtree
        for (const f of Array.isArray(frames) ? frames : []) if (f && Number.isSafeInteger(f.osProcessId) && f.osProcessId > 0) pids.add(f.osProcessId)
      }
    } catch {
      // A page whose process just ended, a frame going away.
      if (strict) return null
    }
    return [...pids]
  }
  // -> [{ id, pids }] for every page of Tessel's window (no pid: its process
  // is not running, asleep or stopped).
  function pageProcesses() {
    const win = getWindow()
    if (!win || win.isDestroyed()) return []
    const out = []
    for (const wc of attached) if (ourPage(win, wc)) out.push({ id: wc.id, pids: pidsOf(wc) })
    return out
  }
  // Every process something else than `skip` runs in: Tessel itself, its
  // windows, the pages that stay awake, their frames. sure: false when it
  // could not all be read (then no frame's process is ever ended).
  // Tessel's window counts for its own process only: Chromium lists its
  // pages' frames among the window's own (bare Electron 42, 2026-12-12).
  function usedBy(win, skip) {
    const used = new Set([process.pid])
    let all = null
    try {
      all = typeof webContents.getAllWebContents === 'function' ? webContents.getAllWebContents() : null
    } catch {
      all = null
    }
    let sure = Array.isArray(all)
    for (const wc of sure ? all : [win.webContents, ...attached]) {
      if (skip.has(wc)) continue
      const ownOnly = wc === win.webContents
      let pids = pidsOf(wc, { ownOnly, strict: true })
      if (!pids) {
        sure = false
        pids = pidsOf(wc, { ownOnly })
      }
      for (const pid of pids) used.add(pid)
    }
    return { used, sure }
  }
  // A page put to sleep whose process ended: its frames from other sites
  // keep their own process (bare Electron 42, 2026-12-12), ended here, by
  // the process ids Chromium gave for this page just before, and only those
  // nothing that stays awake runs in.
  function endFrames(id) {
    const s = sleeping.get(id)
    if (!s) return
    clearTimeout(s.timer)
    sleeping.delete(id)
    if (!s.frames.length) return
    const win = getWindow()
    if (!win || win.isDestroyed()) return
    const { used, sure } = usedBy(win, new Set([s.guest, ...[...sleeping.values()].map((x) => x.guest)]))
    if (!sure) return
    for (const pid of s.frames) {
      if (used.has(pid)) continue
      // Once: another page going to sleep may have had a frame in it too.
      for (const other of sleeping.values()) other.frames = other.frames.filter((p) => p !== pid)
      try {
        killProcess(pid)
      } catch {
        // Gone with its page.
      }
    }
  }
  // A page about to lose its process without leaving (put to sleep, or Tessel
  // restarting or quitting): told it is leaving, as a closed tab is, so a site
  // that keeps its sign-in in memory and writes it only then (Discord) keeps
  // you signed in; then cookies and site storage are written to disk, which
  // Chromium otherwise does some seconds later. Bounded: it never holds a
  // quit. -> a promise, never rejected.
  const LEAVE_MS = 400
  const FLUSH_MS = 1000
  const LEAVE_CODE = "try{window.dispatchEvent(new Event('beforeunload',{cancelable:true}));window.dispatchEvent(new Event('pagehide'))}catch(e){};true" // i18n-ignore
  const within = (p, ms) => {
    let timer = null
    return Promise.race([Promise.resolve(p).catch(() => {}), new Promise((r) => (timer = setTimeout(r, ms)))]).finally(() => clearTimeout(timer))
  }
  async function leavePages(guests) {
    const sessions = new Set()
    const told = []
    for (const guest of guests) {
      try {
        if (!guest || guest.isDestroyed() || (typeof guest.isCrashed === 'function' && guest.isCrashed())) continue
        if (guest.session) sessions.add(guest.session)
        if (/^https?:/i.test(guest.getURL()) && typeof guest.executeJavaScript === 'function') told.push(guest.executeJavaScript(LEAVE_CODE, false))
      } catch {
        // Gone meanwhile.
      }
    }
    if (told.length) await within(Promise.allSettled(told), LEAVE_MS)
    const flushed = []
    for (const ses of sessions) {
      try {
        if (typeof ses.flushStorageData === 'function') ses.flushStorageData()
        if (ses.cookies && typeof ses.cookies.flushStore === 'function') flushed.push(ses.cookies.flushStore())
      } catch {
        // A session being closed.
      }
    }
    if (flushed.length) await within(Promise.allSettled(flushed), FLUSH_MS)
  }
  // Every page of the browser, before Tessel restarts or quits.
  const leaveAllPages = () => leavePages([...attached]).catch(() => {})

  // Puts pages to sleep, on the user's word in Tessel's window: the page's
  // process is ended, which gives its memory back; the page keeps its
  // address, its history and its sign-ins (they are the session's), and its
  // pane says it is asleep, with Wake (a reload, which starts a new process).
  // What it had not saved (a form being filled, a game) is lost: the window
  // says so. Left awake: a page an agent drives, one where an element is
  // being picked, one whose process another page that stays awake also runs
  // in, and with keepAudible a page playing sound.
  // -> { ok, slept, kept }
  const MAX_SLEEP = 500
  const SLEEP_SAID_MS = 5000
  async function sleepPages(ids, { keepAudible = false } = {}) {
    const res = { ok: true, slept: 0, kept: 0 }
    const win = getWindow()
    if (!win || win.isDestroyed() || !Array.isArray(ids)) return res
    const wanted = []
    for (const id of new Set(ids.slice(0, MAX_SLEEP))) {
      const guest = Number.isSafeInteger(id) ? webContents.fromId(id) : null
      if (!ourPage(win, guest) || typeof guest.forcefullyCrashRenderer !== 'function') continue
      let own = 0
      try {
        if (typeof guest.isCrashed === 'function' && guest.isCrashed()) continue
        own = guest.getOSProcessId()
      } catch {
        continue
      }
      if (!(Number.isSafeInteger(own) && own > 0)) continue
      let audible = false
      try {
        audible = keepAudible && typeof guest.isCurrentlyAudible === 'function' && guest.isCurrentlyAudible() === true
      } catch {
        audible = false
      }
      if (agentControlsPage(guest.id) === true || picking.has(guest.id) || audible) {
        res.kept++
        continue
      }
      wanted.push({ guest, own, id: guest.id })
    }
    if (!wanted.length) return res
    // A page whose own process something that stays awake runs in too stays
    // awake; that may keep another one awake in turn.
    let targets = wanted
    for (;;) {
      const { used } = usedBy(win, new Set(targets.map((x) => x.guest)))
      const next = targets.filter((x) => !used.has(x.own))
      if (next.length === targets.length) break
      targets = next
    }
    res.kept += wanted.length - targets.length
    const said = (id, asleep) => send('browser:asleep', { webContentsId: id, asleep })
    // Said first, to every one: two of them may share a process, which ends once.
    for (const x of targets) {
      const had = sleeping.get(x.id)
      if (had) clearTimeout(had.timer)
      said(x.id, true)
      sleeping.set(x.id, {
        guest: x.guest,
        frames: pidsOf(x.guest).filter((pid) => pid !== x.own),
        // Its process never ended after all: no longer said asleep.
        timer: setTimeout(() => {
          if (!sleeping.delete(x.id)) return
          let ended = false
          try {
            ended = x.guest.isDestroyed() || x.guest.isCrashed()
          } catch {
            ended = true
          }
          if (!ended) said(x.id, false)
        }, SLEEP_SAID_MS)
      })
    }
    // Each page is told it is leaving first: its sign-in is kept.
    await leavePages(targets.map((x) => x.guest)).catch(() => {})
    for (const x of targets) {
      try {
        if (!x.guest.isDestroyed() && !x.guest.isCrashed()) x.guest.forcefullyCrashRenderer()
        res.slept++
      } catch (err) {
        const s = sleeping.get(x.id)
        if (s) clearTimeout(s.timer)
        sleeping.delete(x.id)
        said(x.id, false)
        warn(`putting a page to sleep failed: ${err.message}`)
      }
    }
    return res
  }

  // A page of the browser in Tessel's window, by its id, for the main
  // process's own use (agentBrowser.js): never Tessel's window itself, never
  // another kind of webContents, never another session.
  function guestById(id) {
    const win = getWindow()
    if (!win || win.isDestroyed() || !Number.isSafeInteger(id)) return null
    const guest = webContents.fromId(id)
    if (!guest || guest.isDestroyed() || guest.getType() !== 'webview') return null
    if (guest.hostWebContents !== win.webContents) return null
    if (!isBrowserSession(guest.session)) return null
    // The separate agent session on: the agents' session only, whatever the
    // window said (the window is not trusted with this).
    let only = false
    try {
      only = !!agentSessionOnly()
    } catch {
      only = true
    }
    if (only && guest.session !== electronSession.fromPartition(BROWSER_PARTITION_AGENT)) return null
    return guest
  }

  // A page of the browser in Tessel's window, by its id, whatever its session
  // (Live Share's links to the host's own pages: the host's window lists
  // them, shareLinks.js reads each one's address). Never
  // Tessel's window itself, never another kind of webContents or session.
  function pageById(id) {
    const win = getWindow()
    if (!win || win.isDestroyed() || !Number.isSafeInteger(id)) return null
    const guest = webContents.fromId(id)
    if (!guest || guest.isDestroyed() || guest.getType() !== 'webview') return null
    if (guest.hostWebContents !== win.webContents) return null
    return isBrowserSession(guest.session) ? guest : null
  }

  // --- Design Mode ------------------------------------------------------------------
  // Screenshots and saved messages older than a day go (they are only for
  // pasting now): at start and at each new one.
  function purgeOldFiles(now = Date.now()) {
    let names
    try {
      names = fs.readdirSync(screenshotDir)
    } catch {
      return
    }
    for (const name of names) {
      if (!OWN_FILE.test(name)) continue
      const file = join(screenshotDir, name)
      try {
        const st = fs.lstatSync(file)
        if (st.isFile() && now - st.mtimeMs > KEEP_FILES_MS) fs.unlinkSync(file)
      } catch {}
    }
  }

  // The Design Mode message, saved as a file the agent is told to read
  // (rather than the page's text typed into its terminal).
  // -> { ok: true, path } | { ok: false, code }
  function saveFeedback(text) {
    if (typeof text !== 'string' || !text.trim()) return { ok: false, code: 'invalid' }
    if (text.length > MAX_FEEDBACK_BYTES || Buffer.byteLength(text, 'utf8') > MAX_FEEDBACK_BYTES) return { ok: false, code: 'too-big' }
    try {
      fs.mkdirSync(screenshotDir, { recursive: true })
      purgeOldFiles()
      const file = join(screenshotDir, `browser-feedback-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.md`)
      fs.writeFileSync(file, text, { encoding: 'utf8', flag: 'wx' })
      return { ok: true, path: file }
    } catch (err) {
      warn(`saving a Design Mode message failed: ${err.message}`)
      return { ok: false, code: 'failed' }
    }
  }

  // Everything the browser's pages kept: cookies, storage, cache, HTTP
  // authentication. Tessel's own session is not touched. By default every
  // browser session (the main one, the agents' and Live Share guests') is
  // cleared; a partition
  // narrows it to one, and 'cookies' clears only the cookies of a partition
  // (used by "Clear imported cookies").
  async function clearData({ partition = null, cookiesOnly = false } = {}) {
    const partitions = partition && BROWSER_PARTITIONS.has(partition) ? [partition] : [...BROWSER_PARTITIONS]
    try {
      for (const p of partitions) {
        const ses = browserSession(p)
        if (cookiesOnly) {
          await ses.clearStorageData({ storages: ['cookies'] })
        } else {
          await ses.clearStorageData()
          await ses.clearCache()
          await ses.clearAuthCache()
          if (typeof ses.clearHostResolverCache === 'function') await ses.clearHostResolverCache()
        }
      }
      return { ok: true }
    } catch (err) {
      warn(`clearing the browser data failed: ${err.message}`)
      return { ok: false }
    }
  }

  function cancelPick(id) {
    const p = picking.get(id)
    if (p) p.cancel()
  }

  // A screenshot of the page (all it shows, or the part `rect` in CSS
  // pixels), saved as a PNG file. -> { path, width, height } | null
  async function capture(guest, rect = null, viewportWidth = 0) {
    // A page that is not painted (its window hidden or minimized) never
    // answers: no screenshot then, rather than a pick that never ends.
    const img = await Promise.race([guest.capturePage(), new Promise((r) => setTimeout(() => r(null), CAPTURE_TIMEOUT_MS))])
    if (!img || img.isEmpty()) return null
    let out = img
    if (rect) {
      const size = img.getSize()
      // The picture's pixels per CSS pixel (zoom and screen scaling alike).
      const scale = viewportWidth > 0 ? size.width / viewportWidth : 1
      const x = Math.max(0, Math.floor(rect.x * scale))
      const y = Math.max(0, Math.floor(rect.y * scale))
      const w = Math.min(size.width - x, Math.ceil(rect.width * scale))
      const h = Math.min(size.height - y, Math.ceil(rect.height * scale))
      if (!(w > 0 && h > 0)) return null
      out = img.crop({ x, y, width: w, height: h })
    }
    const png = out.toPNG()
    if (png.length > MAX_SCREENSHOT_BYTES) return null
    fs.mkdirSync(screenshotDir, { recursive: true })
    purgeOldFiles()
    const file = join(screenshotDir, `browser-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.png`)
    fs.writeFileSync(file, png)
    const size = out.getSize()
    return { path: file, width: size.width, height: size.height }
  }

  // Waits for the page to paint once more (the picker's overlay gone), at
  // most a moment: a page never holds this up.
  async function settle(guest) {
    const painted = guest
      .executeJavaScript('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))', false)
      .catch(() => false)
    await Promise.race([painted, new Promise((r) => setTimeout(r, 400))])
  }

  // Pick an element: -> { ok, payload, screenshot } | { ok: true, cancelled } | { ok: false, error }
  async function pick(guest) {
    cancelPick(guest.id)
    let cancel
    const cancelled = new Promise((resolve) => {
      cancel = () => resolve({ cancelled: true })
    })
    const timer = setTimeout(() => cancel(), PICK_TIMEOUT_MS)
    const entry = { cancel: () => cancel() }
    picking.set(guest.id, entry)
    let raw
    try {
      // No user gesture: it would hand the page a user activation of its own
      // (popups, clipboard writes, fullscreen) without a real click.
      raw = await Promise.race([guest.executeJavaScript(pickerScript('arm'), false), cancelled])
    } catch (err) {
      raw = { error: (err && err.message) || '' }
    } finally {
      clearTimeout(timer)
      if (picking.get(guest.id) === entry) picking.delete(guest.id)
    }
    if (raw && raw.cancelled) {
      if (!guest.isDestroyed()) guest.executeJavaScript(pickerScript('teardown'), false).catch(() => {})
      return { ok: true, cancelled: true }
    }
    if (raw && raw.error !== undefined && !raw.element) return { ok: false, code: 'failed' }
    const payload = clampPickPayload(raw)
    if (!payload || payload.cancelled) return { ok: false, code: 'failed' }
    let screenshot = null
    try {
      await settle(guest)
      if (!guest.isDestroyed()) screenshot = await capture(guest, payload.element.rect, payload.viewport.width)
    } catch (err) {
      warn(`element screenshot failed: ${err.message}`)
    }
    return { ok: true, payload, screenshot }
  }

  function register(ipcMain) {
    if (sitePermissions) sitePermissions.register(ipcMain, { guestFor, fromWindow })
    ipcMain.handle('browser:downloads', (event, id) => guestFor(event, id) ? downloads.list(id) : [])
    ipcMain.handle('browser:cancelDownload', (event, id, downloadId) => !!guestFor(event, id) && downloads.cancel(id, downloadId))
    ipcMain.handle('browser:revealDownload', (event, id, downloadId) => !!guestFor(event, id) && downloads.show(id, downloadId))
    ipcMain.handle('browser:pick', async (event, id) => {
      const guest = guestFor(event, id)
      return guest ? pick(guest) : { ok: false, code: 'no-page' }
    })
    ipcMain.handle('browser:cancelPick', (event, id) => {
      const guest = guestFor(event, id)
      if (guest) cancelPick(guest.id)
      return { ok: !!guest }
    })
    ipcMain.handle('browser:screenshot', async (event, id) => {
      const guest = guestFor(event, id)
      if (!guest) return { ok: false, code: 'no-page' }
      try {
        const shot = await capture(guest)
        return shot ? { ok: true, screenshot: shot } : { ok: false, code: 'failed' }
      } catch (err) {
        warn(`page screenshot failed: ${err.message}`)
        return { ok: false, code: 'failed' }
      }
    })
    ipcMain.handle('browser:openDevTools', (event, id) => {
      const guest = guestFor(event, id)
      if (!guest) return { ok: false }
      guest.openDevTools({ mode: 'detach' })
      return { ok: true }
    })
    // The Resource Manager's "put to sleep": only on Tessel's window's word.
    ipcMain.handle('browser:sleepPages', (event, ids, opts) => (fromWindow(event) ? sleepPages(ids, { keepAudible: !!(opts && opts.keepAudible === true) }) : { ok: false, slept: 0, kept: 0 }))
    ipcMain.handle('browser:clearData', (event) => (fromWindow(event) ? clearData() : { ok: false }))
    ipcMain.handle('browser:saveFeedback', (event, text) => (fromWindow(event) ? saveFeedback(text) : { ok: false, code: 'invalid' }))
    // A screenshot Tessel saved, onto the clipboard (paste it anywhere).
    ipcMain.handle('browser:copyImage', (event, file) => {
      if (!fromWindow(event)) return { ok: false }
      if (!isScreenshot(file)) return { ok: false }
      const img = nativeImage.createFromPath(file)
      if (img.isEmpty()) return { ok: false }
      clipboard.writeImage(img)
      return { ok: true }
    })
  }

  function isScreenshot(file) {
    if (typeof file !== 'string' || file.includes('..')) return false
    // Right in the screenshot folder (not in a folder whose name only starts
    // the same, like "paste-other").
    return /^browser-\d+-[0-9a-f]{6}\.png$/i.test(relative(screenshotDir, file)) && fs.existsSync(file)
  }

  purgeOldFiles()

  return { downloads, attachToWindow, register, onWillAttach, onDidAttach, guestFor, guestById, pageById, capture, pick, shortcutOf, isScreenshot, browserSession, purgeOldFiles, saveFeedback, clearData, showContextMenu, runMenuItem, pageProcesses, sleepPages, leaveAllPages }
}

export { shortcutOf }
