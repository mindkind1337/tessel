// Counting installations: once a day, the installed Tessel tells its server that it was opened,
// with a random number it made for that alone, its version and Windows 10 or 11. No name, account,
// project, file or address goes with it. Settings > About & updates turns it off, which also
// forgets the number here and on the server. Nothing goes before the window has told the user
// (told), and never from a development copy.
import fs from 'fs'
import os from 'os'
import { join } from 'path'
import { randomUUID } from 'crypto'
import { API_URL } from './tesselAccount'

const FIRST_MS = 60 * 1000
const EVERY_MS = 60 * 60 * 1000
const REQUEST_MS = 15 * 1000
const ID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

export function windowsName(release = os.release()) {
  return Number(String(release).split('.')[2]) >= 22000 ? '11' : '10'
}

export function createInstallCount({ dir, version, available, windows = windowsName(), fetchFn = fetch, apiUrl = API_URL, now = Date.now, log = () => {} }) {
  const file = join(dir, 'install-count.json')
  // { on, told, id, day, forget }. forget: a number the server still has to erase.
  let state = { on: true, told: false, id: null, day: null, forget: null }
  let readable = true
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
    const id = (v) => (typeof v === 'string' && ID_RE.test(v) ? v : null)
    state = { on: saved.on !== false, told: saved.told === true, id: id(saved.id), day: typeof saved.day === 'string' ? saved.day : null, forget: id(saved.forget) }
  } catch (err) {
    // There but unreadable: what the user chose is unknown, so nothing goes until they say.
    if (err && err.code !== 'ENOENT') readable = false
  }
  if (!readable) state.on = false

  function save() {
    try {
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(state))
      fs.renameSync(`${file}.tmp`, file)
      return true
    } catch (err) {
      log(`could not save the installation count: ${err && err.message}`) // i18n-ignore log
      return false
    }
  }
  const ask = (method, body) =>
    fetchFn(`${apiUrl}/api/install`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), redirect: 'manual', signal: AbortSignal.timeout(REQUEST_MS) })

  // One at a time, so turning it off never crosses a count on its way.
  let last = Promise.resolve()
  const inTurn = (work) => (last = last.then(work, work).catch(() => {}))

  async function run() {
    if (!available) return
    if (state.forget) {
      const res = await ask('DELETE', { id: state.forget })
      if (!res.ok) return
      state.forget = null
      save()
    }
    const day = new Date(now()).toISOString().slice(0, 10)
    if (!state.on || !state.told || state.day === day) return
    if (!state.id) {
      state.id = randomUUID()
      // Not kept, it would be another copy at each start.
      if (!save()) {
        state.id = null
        return
      }
    }
    const res = await ask('POST', { id: state.id, version, windows })
    if (!res.ok) return
    state.day = day
    save()
  }
  const tick = () => inTurn(run)

  const view = () => ({ available, on: state.on, told: state.told })
  return {
    view,
    tick,
    // The window has shown what is sent and how to turn it off.
    told() {
      if (available && !state.told) {
        state.told = true
        save()
      }
      return view()
    },
    set(on) {
      if (!available || typeof on !== 'boolean' || on === state.on) return view()
      state.on = on
      state.told = true
      if (!on) {
        inTurn(() => {
          if (state.on) return
          state = { ...state, id: null, day: null, forget: state.id || state.forget }
          save()
        })
      }
      save()
      tick()
      return view()
    },
    start() {
      if (!available) return
      setTimeout(tick, FIRST_MS).unref()
      setInterval(tick, EVERY_MS).unref()
    }
  }
}
