// What a site may use in Tessel's browser: microphone, camera, location,
// notifications, reading the clipboard, MIDI devices, and sharing a screen.
// As in Chrome: the first time the site asks, the user answers (while visiting
// the site, this time, never), the answer is kept per site and can be changed
// from the address bar or Settings > Browser.
//
// - Only pages of the browser's main session ask (browserGuest.js says which):
//   the agents' own session, a Live Share guest's and a host's page on a
//   guest's screen are refused, as before.
// - The prompt is Tessel's, outside the page: neither the page nor an agent
//   driving it (its clicks go into the page) can answer it. While an agent
//   drives the page, a kept "allow" is asked again: an agent opening a site
//   you allowed must not turn the microphone on by itself.
// - The site is the page's address (as in Chrome), also for a frame inside it.
// - Sharing a screen is never kept: the user picks what is shared each time.
//   Electron asks for it as "media" with no type, exactly as it does for the
//   old chromeMediaSource constraint, which records any screen without asking
//   which one. The difference shows at once: a real getDisplayMedia() calls
//   the display handler before the answer returns (Electron 42, 2026-12-26).
//   When it was not called, the page's process is ended there and then.
import crypto from 'crypto'

export const SITE_KINDS = ['microphone', 'camera', 'geolocation', 'notifications', 'clipboard-read', 'midi']
const KIND_SET = new Set(SITE_KINDS)
const VALUES = new Set(['allow', 'deny'])
const MAX_SITES = 1000
const MAX_PROMPTS = 8
// Closed without an answer this many times: not asked again until Tessel restarts.
export const MAX_DISMISSED = 3
const CAPTURE_KINDS = new Set(['microphone', 'camera', 'screen'])

// http(s) only: the only pages the browser opens.
export function siteOrigin(url) {
  try {
    const u = new URL(String(url))
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin.slice(0, 300) : ''
  } catch {
    return ''
  }
}

// Electron's names -> ours. null: not something a user is asked about here.
export function kindsOf(permission, details = {}) {
  if (permission === 'media') {
    const types = Array.isArray(details && details.mediaTypes) ? details.mediaTypes : []
    return [...(types.includes('audio') ? ['microphone'] : []), ...(types.includes('video') ? ['camera'] : [])]
  }
  if (permission === 'midiSysex') return ['midi']
  return KIND_SET.has(permission) && permission !== 'microphone' && permission !== 'camera' ? [permission] : null
}

export function cleanSites(data) {
  const out = {}
  const sites = data && typeof data === 'object' && data.sites && typeof data.sites === 'object' ? data.sites : {}
  for (const [origin, kinds] of Object.entries(sites).slice(0, MAX_SITES)) {
    if (siteOrigin(origin) !== origin || !kinds || typeof kinds !== 'object') continue
    const kept = {}
    for (const k of SITE_KINDS) if (VALUES.has(kinds[k])) kept[k] = kinds[k]
    if (Object.keys(kept).length) out[origin] = kept
  }
  return out
}

// load() -> what save() wrote; save({ version, sites }); send(channel, payload)
// to Tessel's window; agentControls(id); osAccess('microphone' | 'camera') ->
// 'denied' when Windows or macOS refuses it to every app; screens() ->
// [{ id, name, kind: 'screen' | 'window', thumbnail, icon, source }];
// pages() -> the other pages of the browser that can be shared, as webContents.
export function createSitePermissions({ load = () => null, save = () => {}, send = () => {}, agentControls = () => false, osAccess = () => 'granted', screens = async () => [], pages = () => [], log = null }) {
  let sites = null
  const pageStates = new Map() // guest id -> its state
  const dismissed = new Map() // origin|kind -> times
  const warn = (msg) => log && log.warn && log.warn('browser', msg)

  function all() {
    if (sites) return sites
    try {
      sites = cleanSites(load())
    } catch (err) {
      warn(`the sites' permissions could not be read: ${err.message}`)
      sites = {}
    }
    return sites
  }
  function store() {
    try {
      save({ version: 1, sites: all() })
      return true
    } catch (err) {
      warn(`the sites' permissions could not be saved: ${err.message}`)
      return false
    }
  }
  const savedFor = (origin, kind) => (Object.hasOwn(all(), origin) ? all()[origin][kind] : undefined)
  function setSaved(origin, kind, value) {
    const had = Object.hasOwn(all(), origin) ? { ...sites[origin] } : {}
    if (VALUES.has(value)) had[kind] = value
    else delete had[kind]
    delete sites[origin]
    if (Object.keys(had).length) sites[origin] = had // last: the most recent
    const names = Object.keys(sites)
    for (const old of names.slice(0, Math.max(0, names.length - MAX_SITES))) delete sites[old]
    dismissed.delete(`${origin}|${kind}`)
    return store()
  }

  const urlOf = (wc) => {
    try {
      return wc && !wc.isDestroyed() ? wc.getURL() : ''
    } catch {
      return ''
    }
  }
  const originOf = (wc) => siteOrigin(urlOf(wc))
  const driven = (id) => {
    try {
      return agentControls(id) === true
    } catch {
      return true
    }
  }

  // 'allow' | 'deny' | 'ask' for a page as it is now.
  function stateFor(wc, kind) {
    const origin = originOf(wc)
    const page = wc && pageStates.get(wc.id)
    if (!origin || !page) return 'deny'
    const saved = savedFor(origin, kind)
    if (saved === 'deny') return 'deny'
    if (page.once.origin === origin && page.once.kinds.has(kind)) return 'allow'
    if (saved === 'allow') return driven(wc.id) && kind !== 'notifications' ? 'ask' : 'allow'
    return (dismissed.get(`${origin}|${kind}`) || 0) >= MAX_DISMISSED ? 'deny' : 'ask'
  }

  // --- What the window shows ----------------------------------------------------
  function view(page) {
    const wc = page.wc
    const origin = originOf(wc)
    const p = page.prompts[0]
    return {
      webContentsId: wc.id,
      origin,
      kinds: Object.fromEntries(SITE_KINDS.map((k) => [k, (origin && savedFor(origin, k)) || 'ask'])),
      once: page.once.origin === origin ? [...page.once.kinds] : [],
      inUse: [...new Set([...page.capturing, ...page.frameCapturing])],
      blocked: [...page.blocked],
      shared: page.sharedBy.size > 0,
      prompt: p ? { id: p.id, origin: p.origin, kinds: p.screen ? ['screen'] : p.kinds, screen: !!p.screen, agent: driven(wc.id) } : null
    }
  }
  function tell(page) {
    if (page.gone || page.wc.isDestroyed()) return
    send('browser:siteState', view(page))
  }

  // --- A page -------------------------------------------------------------------
  function endSharing(page) {
    for (const other of pageStates.values()) if (other.sharedBy.delete(page.wc.id)) tell(other)
  }
  function dropPrompts(page) {
    for (const p of page.prompts.splice(0)) p.done(false)
  }
  function attach(wc) {
    if (pageStates.has(wc.id)) return
    const id = wc.id
    const page = { wc, prompts: [], once: { origin: '', kinds: new Set() }, capturing: new Set(), frameCapturing: new Set(), blocked: new Set(), sharedBy: new Set(), pick: null, gone: false }
    pageStates.set(id, page)
    // Another document: what was asked, used or refused was the old one's.
    const fresh = () => {
      dropPrompts(page)
      page.capturing.clear()
      page.frameCapturing.clear()
      page.blocked.clear()
      page.pick = null
      endSharing(page)
      if (page.once.origin && page.once.origin !== originOf(wc)) page.once = { origin: '', kinds: new Set() }
      tell(page)
    }
    wc.on('did-navigate', fresh)
    wc.on('render-process-gone', fresh)
    wc.once('destroyed', () => {
      page.gone = true
      dropPrompts(page)
      endSharing(page)
      pageStates.delete(id)
    })
    // From src/preload/pageGuard.js, in the page's main frame.
    if (wc.ipc && typeof wc.ipc.on === 'function') {
      wc.ipc.on('tessel-page:permission', (event, kind) => {
        event.returnValue = KIND_SET.has(kind) ? stateFor(wc, kind) : 'deny'
      })
      wc.ipc.on('tessel-page:capture', (_event, kinds) => {
        const now = new Set((Array.isArray(kinds) ? kinds.slice(0, 8) : []).filter((k) => CAPTURE_KINDS.has(k)))
        if (!now.has('screen')) endSharing(page)
        page.capturing = now
        tell(page)
      })
    }
  }

  // --- Asking -------------------------------------------------------------------
  function ask(page, prompt) {
    if (page.prompts.length >= MAX_PROMPTS) return prompt.done(false)
    page.prompts.push({ id: crypto.randomUUID(), ...prompt })
    tell(page)
  }
  function refuse(page, kinds) {
    for (const k of kinds) page.blocked.add(k)
    tell(page)
  }

  // Electron's permission request of a page allowed to ask. callback(bool) once.
  function request(wc, permission, callback, details = {}) {
    const page = wc && pageStates.get(wc.id)
    const origin = originOf(wc)
    const kinds = kindsOf(permission, details)
    if (!page || !origin || !kinds) return callback(false)
    if (permission === 'media' && !kinds.length) return requestScreen(page, origin, callback)
    // A frame of another site never gets notifications (as in Chrome).
    const asker = siteOrigin(details.securityOrigin || details.requestingUrl)
    if (permission === 'notifications' && asker && asker !== origin) return callback(false)
    const granted = () => {
      // A frame's capture is not seen by the page guard (main frame only):
      // said in use until the page changes.
      if (permission === 'media' && details.isMainFrame === false) {
        for (const k of kinds) page.frameCapturing.add(k)
        tell(page)
      }
      callback(true)
    }
    const states = kinds.map((k) => stateFor(wc, k))
    if (states.includes('deny')) {
      refuse(page, kinds.filter((_, i) => states[i] === 'deny'))
      return callback(false)
    }
    const missing = kinds.filter((_, i) => states[i] === 'ask')
    if (!missing.length) return granted()
    const same = page.prompts.find((p) => !p.screen && p.origin === origin && p.kinds.join() === missing.join())
    const done = (ok) => (ok ? granted() : callback(false))
    // Asked again before the answer: one prompt for both.
    if (same) {
      const first = same.done
      same.done = (ok) => {
        first(ok)
        done(ok)
      }
      return
    }
    ask(page, { origin, kinds: missing, done })
  }

  function requestScreen(page, origin, callback) {
    // One at a time: a second one would answer for the first.
    if (page.prompts.some((p) => p.screen)) return callback(false)
    ask(page, {
      origin,
      kinds: [],
      screen: true,
      done: (ok, pick) => {
        if (!ok || !pick) return callback(false)
        page.pick = { ...pick, used: false }
        const mine = page.pick
        callback(true)
        page.pick = null
        if (mine.used) return
        warn(`stopped a page that asked for a screen without going through the picker: ${origin}`)
        try {
          page.wc.forcefullyCrashRenderer()
        } catch (err) {
          warn(`that page could not be stopped: ${err.message}`)
        }
      }
    })
  }

  // Electron's display handler, right after the pick.
  function display(req, callback) {
    let page = null
    for (const p of pageStates.values()) if (p.pick && !p.pick.used) page = p
    if (!page) return callback(null)
    const pick = page.pick
    pick.used = true
    if (!req || !req.videoRequested) return callback(null)
    const wantsAudio = !!(req.audioRequested && pick.audio)
    if (pick.page) {
      if (pick.page.isDestroyed()) return callback(null)
      const shown = pageStates.get(pick.page.id)
      if (shown) {
        shown.sharedBy.add(page.wc.id)
        tell(shown)
      }
      const frame = pick.page.mainFrame
      return callback({ video: frame, ...(wantsAudio ? { audio: frame } : {}) })
    }
    // The computer's sound: Windows only (Electron's loopback).
    callback({ video: pick.source, ...(wantsAudio && process.platform === 'win32' ? { audio: 'loopback' } : {}) })
  }

  // Electron's permission check (no question asked: what is so now).
  function check(wc, permission, details = {}, requestingOrigin = '') {
    if (permission === 'media') {
      const type = details && details.mediaType
      if (type === 'audio') return stateFor(wc, 'microphone') === 'allow'
      if (type === 'video') return stateFor(wc, 'camera') === 'allow'
      return stateFor(wc, 'microphone') === 'allow' || stateFor(wc, 'camera') === 'allow'
    }
    const kinds = kindsOf(permission, details)
    if (!kinds) return false
    if (permission === 'notifications') {
      const asker = siteOrigin(requestingOrigin)
      // A site's service worker has no page of its own.
      if (!wc) return !!asker && savedFor(asker, 'notifications') === 'allow'
      if (asker && asker !== originOf(wc)) return false
    }
    return stateFor(wc, kinds[0]) === 'allow'
  }

  // --- The user's word (Tessel's window) -------------------------------------------
  function take(id, promptId) {
    const page = pageStates.get(id)
    const i = page ? page.prompts.findIndex((p) => p.id === promptId) : -1
    if (i < 0) return null
    const [prompt] = page.prompts.splice(i, 1)
    // The page went elsewhere since: that was not the question.
    if (prompt.origin !== originOf(page.wc)) {
      prompt.done(false)
      tell(page)
      return null
    }
    return { page, prompt }
  }

  // decision: 'allow' | 'once' | 'deny' | 'dismiss'. -> { ok, osDenied: kinds }
  function answer(id, promptId, decision) {
    const found = take(id, promptId)
    if (!found) return { ok: false }
    const { page, prompt } = found
    const allow = !prompt.screen && (decision === 'allow' || decision === 'once')
    if (allow) {
      if (page.once.origin !== prompt.origin) page.once = { origin: prompt.origin, kinds: new Set() }
      for (const k of prompt.kinds) {
        page.blocked.delete(k)
        if (decision === 'allow') setSaved(prompt.origin, k, 'allow')
        // Kept answers are asked again once an agent drives the page: this one
        // was given while it did.
        if (decision === 'once' || driven(id)) page.once.kinds.add(k)
      }
    } else if (!prompt.screen) {
      for (const k of prompt.kinds) {
        if (decision === 'deny') setSaved(prompt.origin, k, 'deny')
        else dismissed.set(`${prompt.origin}|${k}`, (dismissed.get(`${prompt.origin}|${k}`) || 0) + 1)
        page.blocked.add(k)
      }
    }
    prompt.done(allow)
    tell(page)
    const osDenied = allow ? prompt.kinds.filter((k) => (k === 'microphone' || k === 'camera') && osAccess(k) === 'denied') : []
    return { ok: true, osDenied }
  }

  // What can be shared, for the prompt on screen. The list is made here and
  // the answer names one of it: the window never hands over a source.
  async function sources(id, promptId) {
    const page = pageStates.get(id)
    const prompt = page && page.prompts.find((p) => p.id === promptId && p.screen)
    if (!prompt) return []
    const list = []
    for (const wc of pages()) {
      if (wc.isDestroyed() || !originOf(wc)) continue
      list.push({ id: `page:${wc.id}`, kind: 'page', name: String(wc.getTitle() || originOf(wc)).slice(0, 200), self: wc.id === id, page: wc })
    }
    try {
      list.push(...(await screens()))
    } catch (err) {
      warn(`the screens could not be listed: ${err.message}`)
    }
    prompt.sources = new Map(list.map((s) => [s.id, s]))
    return list.map(({ id: sid, kind, name, self, thumbnail, icon }) => ({ id: sid, kind, name, self: !!self, thumbnail: thumbnail || '', icon: icon || '' }))
  }
  function share(id, promptId, sourceId, audio) {
    const page = pageStates.get(id)
    const asked = page && page.prompts.find((p) => p.id === promptId && p.screen)
    const source = asked && asked.sources && asked.sources.get(sourceId)
    if (!source) return { ok: false }
    const found = take(id, promptId)
    if (!found) return { ok: false }
    found.prompt.done(true, { source: source.source, page: source.page, audio: audio === true })
    tell(found.page)
    return { ok: true }
  }

  function stopCapture(id, kinds = null) {
    const page = pageStates.get(id)
    if (!page || page.wc.isDestroyed()) return false
    const stop = (kinds || [...CAPTURE_KINDS]).filter((k) => CAPTURE_KINDS.has(k))
    if (stop.some((k) => page.frameCapturing.has(k))) page.wc.reload()
    else page.wc.send('tessel-page:stop', stop)
    return true
  }
  // value: 'allow' | 'deny' | 'ask' (forgets the answer).
  function set(id, kind, value) {
    const page = pageStates.get(id)
    const origin = page && originOf(page.wc)
    if (!origin || !KIND_SET.has(kind) || !(VALUES.has(value) || value === 'ask')) return { ok: false }
    const ok = setSaved(origin, kind, value)
    applyTo(origin, kind, value)
    return { ok, state: view(page) }
  }
  // Every page of the site: refused now means stopped now.
  function applyTo(origin, kind, value) {
    for (const p of pageStates.values()) {
      if (originOf(p.wc) !== origin) continue
      if (p.once.origin === origin) p.once.kinds.delete(kind)
      p.blocked.delete(kind)
      if (value !== 'allow' && (p.capturing.has(kind) || p.frameCapturing.has(kind))) stopCapture(p.wc.id, [kind])
      tell(p)
    }
  }
  const list = () => Object.entries(all()).reverse().map(([origin, kinds]) => ({ origin, kinds: { ...kinds } }))
  function forget(origin) {
    if (typeof origin !== 'string' || !Object.hasOwn(all(), origin)) return false
    const kinds = Object.keys(sites[origin])
    delete sites[origin]
    const ok = store()
    for (const k of kinds) applyTo(origin, k, 'ask')
    return ok
  }
  const info = (id) => (pageStates.has(id) ? view(pageStates.get(id)) : null)

  // guestFor(event, id): a page of Tessel's window, asked for by the window.
  function register(ipcMain, { guestFor, fromWindow }) {
    const on = (name, fn, no) => ipcMain.handle(name, (event, id, ...args) => (guestFor(event, id) ? fn(id, ...args) : no))
    on('browser:siteInfo', info, null)
    on('browser:siteAnswer', answer, { ok: false })
    on('browser:siteSources', sources, [])
    on('browser:siteShare', share, { ok: false })
    on('browser:siteSet', set, { ok: false })
    on('browser:siteStopCapture', (id) => stopCapture(id), false)
    ipcMain.handle('browser:siteList', (event) => (fromWindow(event) ? list() : []))
    ipcMain.handle('browser:siteForget', (event, origin) => (fromWindow(event) ? forget(origin) : false))
  }

  return { attach, request, check, display, answer, sources, share, set, stopCapture, list, forget, info, register }
}
