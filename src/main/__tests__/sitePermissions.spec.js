// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { EventEmitter } from 'events'
import { createSitePermissions, cleanSites, kindsOf, siteOrigin, MAX_DISMISSED } from '../sitePermissions'

let saved, sent, driven, sp, denied, nextId, pages
const MIC = { mediaTypes: ['audio'], isMainFrame: true }
const BOTH = { mediaTypes: ['audio', 'video'], isMainFrame: true }
const SCREEN = { mediaTypes: [], isMainFrame: true }

function page(url = 'https://meet.test/room') {
  const wc = Object.assign(new EventEmitter(), { id: nextId++, url, dead: false, ipc: new EventEmitter(), mainFrame: {}, send: vi.fn(), reload: vi.fn(), forcefullyCrashRenderer: vi.fn(), getTitle: () => 'Room' })
  wc.getURL = () => wc.url
  wc.isDestroyed = () => wc.dead
  wc.goTo = (u) => {
    wc.url = u
    wc.emit('did-navigate')
  }
  sp.attach(wc)
  pages.push(wc)
  return wc
}
const ask = (wc, permission, details) => {
  const cb = vi.fn()
  sp.request(wc, permission, cb, details)
  return cb
}
const prompt = (wc) => sp.info(wc.id).prompt
const answer = (wc, decision) => sp.answer(wc.id, prompt(wc).id, decision)
const make = () =>
  createSitePermissions({
    load: () => saved,
    save: (d) => (saved = JSON.parse(JSON.stringify(d))),
    send: (ch, p) => sent.push([ch, p]),
    agentControls: (id) => driven.has(id),
    osAccess: (k) => (denied.has(k) ? 'denied' : 'granted'),
    screens: async () => [{ id: 'screen:1:0', kind: 'screen', name: 'Screen 1', thumbnail: 'data:x', source: { id: 'screen:1:0', name: 'Screen 1' } }],
    pages: () => pages
  })
beforeEach(() => {
  saved = null
  sent = []
  driven = new Set()
  denied = new Set()
  nextId = 1
  pages = []
  sp = make()
})

describe('asking', () => {
  it('asks once, keeps "allow" for the site, on every page and after a restart', () => {
    const a = page()
    const cb = ask(a, 'media', MIC)
    expect(cb).not.toHaveBeenCalled()
    expect(prompt(a)).toMatchObject({ origin: 'https://meet.test', kinds: ['microphone'], screen: false })
    expect(sent.at(-1)[0]).toBe('browser:siteState')
    expect(answer(a, 'allow')).toEqual({ ok: true, osDenied: [] })
    expect(cb.mock.calls).toEqual([[true]])
    expect(prompt(a)).toBeNull()
    expect(ask(a, 'media', MIC)).toHaveBeenCalledWith(true)
    sp = make()
    expect(ask(page('https://meet.test/other'), 'media', MIC)).toHaveBeenCalledWith(true)
    // Another site, or the same name over http: asked.
    expect(ask(page('https://evil.test/'), 'media', MIC)).not.toHaveBeenCalled()
    expect(ask(page('http://meet.test/'), 'media', MIC)).not.toHaveBeenCalled()
  })

  it('"this time" holds for this page until it leaves the site, and is not saved', () => {
    const a = page()
    ask(a, 'geolocation')
    answer(a, 'once')
    a.goTo('https://meet.test/next')
    expect(ask(a, 'geolocation')).toHaveBeenCalledWith(true)
    expect(saved).toBeNull()
    expect(ask(page(), 'geolocation')).not.toHaveBeenCalled()
    a.goTo('https://other.test/')
    a.goTo('https://meet.test/')
    expect(ask(a, 'geolocation')).not.toHaveBeenCalled()
  })

  it('"never" is kept: refused without asking, and shown as blocked', () => {
    const a = page()
    const cb = ask(a, 'notifications')
    answer(a, 'deny')
    expect(cb).toHaveBeenCalledWith(false)
    expect(ask(a, 'notifications')).toHaveBeenCalledWith(false)
    expect(prompt(a)).toBeNull()
    expect(sp.info(a.id)).toMatchObject({ blocked: ['notifications'], kinds: { notifications: 'deny' } })
  })

  it('closed without an answer: refused, asked again, then no longer', () => {
    const a = page()
    for (let i = 0; i < MAX_DISMISSED; i++) {
      const cb = ask(a, 'media', MIC)
      answer(a, 'dismiss')
      expect(cb).toHaveBeenCalledWith(false)
    }
    expect(ask(a, 'media', MIC)).toHaveBeenCalledWith(false)
    expect(saved).toBeNull()
    sp.set(a.id, 'microphone', 'ask')
    expect(ask(a, 'media', MIC)).not.toHaveBeenCalled()
  })

  it('camera and microphone: one prompt, only for what is missing; one refused refuses both', () => {
    const a = page()
    ask(a, 'media', MIC)
    answer(a, 'allow')
    const cb = ask(a, 'media', BOTH)
    expect(prompt(a).kinds).toEqual(['camera'])
    answer(a, 'deny')
    expect(cb).toHaveBeenCalledWith(false)
    expect(ask(a, 'media', BOTH)).toHaveBeenCalledWith(false)
    expect(ask(a, 'media', MIC)).toHaveBeenCalledWith(true)
  })

  it('the same question twice is one prompt; a page that changes gets no late answer', () => {
    const a = page()
    const one = ask(a, 'media', MIC)
    const two = ask(a, 'media', MIC)
    answer(a, 'allow')
    expect(one.mock.calls).toEqual([[true]])
    expect(two.mock.calls).toEqual([[true]])
    const cb = ask(a, 'geolocation')
    const id = prompt(a).id
    a.goTo('https://other.test/')
    expect(cb.mock.calls).toEqual([[false]])
    expect(sp.answer(a.id, id, 'allow')).toEqual({ ok: false })
    expect(sp.list()).toEqual([{ origin: 'https://meet.test', kinds: { microphone: 'allow' } }])
  })

  it('refuses a page it does not follow, other schemes, and notifications for a frame of another site', () => {
    expect(ask({ id: 99, isDestroyed: () => false, getURL: () => 'https://x.test' }, 'media', MIC)).toHaveBeenCalledWith(false)
    expect(ask(page('data:text/html,x'), 'media', MIC)).toHaveBeenCalledWith(false)
    expect(ask(page(), 'notifications', { requestingUrl: 'https://ads.test/f' })).toHaveBeenCalledWith(false)
    expect(ask(page(), 'hid')).toHaveBeenCalledWith(false)
  })

  it('says when the computer itself blocks the microphone', () => {
    denied.add('microphone')
    const a = page()
    ask(a, 'media', MIC)
    expect(answer(a, 'once')).toEqual({ ok: true, osDenied: ['microphone'] })
  })
})

describe('a page an agent drives', () => {
  it('is asked again although the site is allowed, and the check says no meanwhile', () => {
    const a = page()
    ask(a, 'media', MIC)
    answer(a, 'allow')
    // The page itself too, once an agent takes it.
    driven.add(a.id)
    expect(ask(a, 'media', MIC)).not.toHaveBeenCalled()
    const b = page()
    driven.add(b.id)
    const cb = ask(b, 'media', MIC)
    expect(cb).not.toHaveBeenCalled()
    expect(prompt(b).agent).toBe(true)
    expect(sp.check(b, 'media', { mediaType: 'audio' })).toBe(false)
    answer(b, 'allow')
    expect(cb).toHaveBeenCalledWith(true)
    expect(ask(b, 'media', MIC)).toHaveBeenCalledWith(true)
  })
})

describe('checks', () => {
  it('say what is so now, by kind', () => {
    const a = page()
    ask(a, 'media', MIC)
    expect(sp.check(a, 'media', { mediaType: 'audio' })).toBe(false)
    answer(a, 'allow')
    expect(sp.check(a, 'media', { mediaType: 'audio' })).toBe(true)
    expect(sp.check(a, 'media', { mediaType: 'video' })).toBe(false)
    sp.set(a.id, 'notifications', 'allow')
    expect(sp.check(a, 'notifications', {}, 'https://meet.test/')).toBe(true)
    expect(sp.check(a, 'notifications', {}, 'https://ads.test/')).toBe(false)
    expect(sp.check(null, 'notifications', {}, 'https://meet.test/')).toBe(true)
    expect(sp.check(null, 'geolocation', {}, 'https://meet.test/')).toBe(false)
    expect(sp.check(a, 'usb')).toBe(false)
  })

  it('the page guard reads ask, allow or deny', () => {
    const a = page()
    const read = (kind) => {
      const event = {}
      a.ipc.emit('tessel-page:permission', event, kind)
      return event.returnValue
    }
    expect(read('microphone')).toBe('ask')
    sp.set(a.id, 'microphone', 'deny')
    expect(read('microphone')).toBe('deny')
    expect(read('__proto__')).toBe('deny')
  })
})

describe('what a page records', () => {
  it('shows it, stops it on request or once blocked, forgets it when the page changes', () => {
    const a = page()
    ask(a, 'media', MIC)
    answer(a, 'allow')
    a.ipc.emit('tessel-page:capture', {}, ['microphone', 'nonsense'])
    expect(sp.info(a.id).inUse).toEqual(['microphone'])
    sp.set(a.id, 'microphone', 'deny')
    expect(a.send).toHaveBeenCalledWith('tessel-page:stop', ['microphone'])
    expect(ask(a, 'media', MIC)).toHaveBeenCalledWith(false)
    a.goTo('https://meet.test/2')
    expect(sp.info(a.id).inUse).toEqual([])
  })

  it('a frame counts as recording until the page changes; stopping it reloads', () => {
    const a = page()
    ask(a, 'media', { ...MIC, isMainFrame: false })
    answer(a, 'once')
    expect(sp.info(a.id).inUse).toEqual(['microphone'])
    sp.stopCapture(a.id)
    expect(a.reload).toHaveBeenCalled()
  })
})

describe('sharing a screen', () => {
  const start = async (a) => {
    const cb = vi.fn((ok) => ok && sp.display({ videoRequested: true, audioRequested: true }, cb.picked))
    cb.picked = vi.fn()
    sp.request(a, 'media', cb, SCREEN)
    const id = prompt(a).id
    return { cb, id, list: await sp.sources(a.id, id) }
  }

  it('gives what the user picked, each time, never a kept answer', async () => {
    const a = page()
    const { cb, id, list } = await start(a)
    expect(prompt(a)).toMatchObject({ screen: true, kinds: ['screen'] })
    expect(list.find((s) => s.kind === 'screen')).toMatchObject({ id: 'screen:1:0', name: 'Screen 1' })
    expect(list.every((s) => !('source' in s) && !('page' in s))).toBe(true)
    expect(sp.share(a.id, id, 'screen:9:9', false)).toEqual({ ok: false })
    expect(sp.share(a.id, id, 'screen:1:0', false)).toEqual({ ok: true })
    expect(cb.picked).toHaveBeenCalledWith({ video: { id: 'screen:1:0', name: 'Screen 1' } })
    expect(a.forcefullyCrashRenderer).not.toHaveBeenCalled()
    expect(saved).toBeNull()
    expect(ask(a, 'media', SCREEN)).not.toHaveBeenCalled()
  })

  it('another tab: its picture and sound, and it is said to be shared until the end', async () => {
    const a = page()
    const b = page('https://doc.test/')
    const { cb, id } = await start(a)
    sp.share(a.id, id, `page:${b.id}`, true)
    expect(cb.picked).toHaveBeenCalledWith({ video: b.mainFrame, audio: b.mainFrame })
    expect(sp.info(b.id).shared).toBe(true)
    a.ipc.emit('tessel-page:capture', {}, ['screen'])
    expect(sp.info(b.id).shared).toBe(true)
    a.ipc.emit('tessel-page:capture', {}, [])
    expect(sp.info(b.id).shared).toBe(false)
  })

  it('ends a page that goes around the picker (chromeMediaSource: no display request)', async () => {
    const a = page()
    const cb = vi.fn()
    sp.request(a, 'media', cb, SCREEN)
    const id = prompt(a).id
    await sp.sources(a.id, id)
    sp.share(a.id, id, 'screen:1:0', false)
    expect(cb).toHaveBeenCalledWith(true)
    expect(a.forcefullyCrashRenderer).toHaveBeenCalledTimes(1)
  })

  it('refuses on cancel, a second request at once, and a display request nobody answered', () => {
    const a = page()
    const cb = ask(a, 'media', SCREEN)
    expect(ask(a, 'media', SCREEN)).toHaveBeenCalledWith(false)
    answer(a, 'allow') // not an answer to this question
    expect(cb).toHaveBeenCalledWith(false)
    const none = vi.fn()
    sp.display({ videoRequested: true }, none)
    expect(none).toHaveBeenCalledWith(null)
  })
})

describe('the list', () => {
  it('lists, forgets, and drops what is not a site or an answer', () => {
    const a = page()
    sp.set(a.id, 'camera', 'allow')
    expect(sp.list()).toEqual([{ origin: 'https://meet.test', kinds: { camera: 'allow' } }])
    expect(sp.forget('https://meet.test')).toBe(true)
    expect(sp.list()).toEqual([])
    expect(ask(a, 'media', { mediaTypes: ['video'] })).not.toHaveBeenCalled()
    expect(cleanSites({ sites: { 'https://a.test': { camera: 'allow', screen: 'allow', midi: 'maybe' }, 'file:///x': { camera: 'allow' }, 'https://b.test/path': { camera: 'allow' } } })).toEqual({ 'https://a.test': { camera: 'allow' } })
    expect(sp.set(a.id, 'screen', 'allow')).toEqual({ ok: false })
  })

  it('names', () => {
    expect(siteOrigin('https://a.test:8443/x?y')).toBe('https://a.test:8443')
    expect(siteOrigin('file:///c:/x')).toBe('')
    expect(kindsOf('media', BOTH)).toEqual(['microphone', 'camera'])
    expect(kindsOf('microphone')).toBeNull()
    expect(kindsOf('sensors')).toBeNull()
  })
})
