// Preload of the pages of Tessel's browser (registered on their sessions by
// src/main/browserGuest.js), run in each page's main frame before the page's
// own scripts. It exposes nothing to the page.
//
// window.print() opens Windows' print dialog over Tessel. A page may call it
// on its own (Gmail's print view calls it when it loads): such a page, kept
// in a pane and loaded again when Tessel starts, opened the dialog at every
// start, and an agent opening such a page opened it too. As Chromium does for
// a popup, print now works only right after the user's own click or key
// (transient user activation); a call without one does nothing, and the
// page's right-click menu has Print… for the user. It covers a page's own
// scripted print in its main frame, not a page set on getting around it.
//
// Permissions (src/main/sitePermissions.js). Electron tells a page "denied"
// for what the user was not asked yet, and many sites then never ask: here
// that reads "prompt" (Notification.permission: "default"), as in Chrome. And
// what the page records (microphone, camera, a screen) is said to Tessel,
// which shows it and can stop it. Both only help the user see: what a page
// may use is decided in the main process, never here.
import { contextBridge, ipcRenderer } from 'electron'

try {
  contextBridge.executeInMainWorld({
    func: () => {
      const realPrint = window.print
      if (typeof realPrint !== 'function') return
      // Taken now, before the page's scripts: a page that redefines
      // userActivation later cannot fake the click.
      const activation = navigator.userActivation
      const isActive = activation && Object.getOwnPropertyDescriptor(Object.getPrototypeOf(activation), 'isActive')
      const clicked = () => !!(isActive && isActive.get && Reflect.apply(isActive.get, activation, []))
      const print = function print() {
        if (clicked()) return Reflect.apply(realPrint, window, [])
        console.warn('Tessel: window.print() without a click was blocked (right-click > Print… prints the page).')
      }
      Object.defineProperty(window, 'print', { value: print, writable: true, configurable: true })
    }
  })
} catch {
  // An older Electron without executeInMainWorld: the page as it is.
}

try {
  let stopTracks = null
  ipcRenderer.on('tessel-page:stop', (_event, kinds) => {
    if (stopTracks) stopTracks(kinds)
  })
  contextBridge.executeInMainWorld({
    func: (tessel) => {
      const own = (proto, name) => proto && Object.getOwnPropertyDescriptor(proto, name)
      const asks = (kind) => tessel.state(kind) === 'ask'
      // --- "denied" that only means "not asked yet"
      const NAMES = { microphone: 'microphone', audio_capture: 'microphone', camera: 'camera', video_capture: 'camera', geolocation: 'geolocation', notifications: 'notifications', 'clipboard-read': 'clipboard-read', clipboard_read: 'clipboard-read', midi: 'midi' }
      const status = window.PermissionStatus && window.PermissionStatus.prototype
      const state = own(status, 'state')
      const statusName = own(status, 'name')
      if (state && state.get && statusName && statusName.get) {
        Object.defineProperty(status, 'state', {
          ...state,
          get() {
            const real = Reflect.apply(state.get, this, [])
            if (real !== 'denied') return real
            const name = Reflect.apply(statusName.get, this, [])
            return Object.hasOwn(NAMES, name) && asks(NAMES[name]) ? 'prompt' : real
          }
        })
      }
      const permission = own(window.Notification, 'permission')
      if (permission && permission.get) {
        Object.defineProperty(window.Notification, 'permission', {
          ...permission,
          get() {
            const real = Reflect.apply(permission.get, this, [])
            return real === 'denied' && asks('notifications') ? 'default' : real
          }
        })
      }
      // --- What the page records
      const later = window.setInterval.bind(window)
      const noLater = window.clearInterval.bind(window)
      const Ref = window.WeakRef
      let tracks = [] // { ref, kind }: a track the page dropped may still be collected
      let timer = 0
      let said = ''
      const look = () => {
        tracks = tracks.filter((t) => {
          const track = t.ref.deref()
          return !!track && track.readyState === 'live'
        })
        const kinds = [...new Set(tracks.map((t) => t.kind))].sort()
        if (kinds.join() !== said) {
          said = kinds.join()
          tessel.capture(kinds)
        }
        if (!tracks.length && timer) {
          noLater(timer)
          timer = 0
        }
      }
      const add = (track, kind) => {
        if (tracks.some((t) => t.ref.deref() === track)) return
        tracks.push({ ref: new Ref(track), kind })
        if (!timer) timer = later(look, 500)
      }
      const kindOf = (track) => (tracks.find((t) => t.ref.deref() === track) || {}).kind
      const media = window.MediaDevices && window.MediaDevices.prototype
      const wrap = (name, kind) => {
        const real = own(media, name)
        if (!real || typeof real.value !== 'function') return
        Object.defineProperty(media, name, {
          ...real,
          value: {
            async [name](...args) {
              const stream = await Reflect.apply(real.value, this, args)
              for (const track of stream.getTracks()) add(track, kind || (track.kind === 'audio' ? 'microphone' : 'camera'))
              look()
              return stream
            }
          }[name]
        })
      }
      wrap('getUserMedia')
      wrap('getDisplayMedia', 'screen')
      // A copy of a track keeps the device on after the first one is stopped.
      const trackProto = window.MediaStreamTrack && window.MediaStreamTrack.prototype
      const cloneTrack = own(trackProto, 'clone')
      if (cloneTrack) {
        Object.defineProperty(trackProto, 'clone', {
          ...cloneTrack,
          value: function clone() {
            const copy = Reflect.apply(cloneTrack.value, this, [])
            const kind = kindOf(this)
            if (kind) add(copy, kind)
            return copy
          }
        })
      }
      const streamProto = window.MediaStream && window.MediaStream.prototype
      const cloneStream = own(streamProto, 'clone')
      if (cloneStream) {
        Object.defineProperty(streamProto, 'clone', {
          ...cloneStream,
          value: function clone() {
            const copy = Reflect.apply(cloneStream.value, this, [])
            const from = this.getTracks()
            for (const track of copy.getTracks()) {
              // A copied stream has new tracks, of the same devices.
              const like = from.find((t) => t.kind === track.kind && t.label === track.label)
              const kind = like && kindOf(like)
              if (kind) add(track, kind)
            }
            return copy
          }
        })
      }
      tessel.onStop((kinds) => {
        for (const t of tracks) {
          const track = t.ref.deref()
          if (!track || !kinds.includes(t.kind)) continue
          track.stop()
          // The page is told, as when a device is unplugged.
          track.dispatchEvent(new Event('ended'))
        }
        look()
      })
    },
    args: [
      {
        state: (kind) => ipcRenderer.sendSync('tessel-page:permission', String(kind)),
        capture: (kinds) => ipcRenderer.send('tessel-page:capture', kinds),
        onStop: (fn) => {
          stopTracks = fn
        }
      }
    ]
  })
} catch {
  // An older Electron without executeInMainWorld: the page as it is.
}
