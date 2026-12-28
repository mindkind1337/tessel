// Live talk: the pane's mic button listens all the time and gives what you say
// to that pane's agent as your message, with no key to press.
//
// The listening is a program of its own on this computer (its door is
// 127.0.0.1:48100, nothing else): it finds where you speak, writes it down on
// the graphics card and keeps no sound. It stops by itself when this window no
// longer asks it for news. Without that program the mic button starts Windows
// voice typing, as before.
import { reactive } from 'vue'

const DOOR = 'http://127.0.0.1:48100'
const KEY = 'tessel.liveTalk'
const HEADERS = { 'X-Voice': 'tessel', 'Content-Type': 'application/json' }

// deliver(paneId, text): the message goes to the pane. exists(paneId): the
// pane is still open. failed(reason): it stopped by itself.
export function createLiveTalk({ deliver, exists, failed, fetchImpl = (...a) => fetch(...a), pause = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  // state: 'off' | 'starting' (loading) | 'listening' | 'hearing' (you speak)
  const live = reactive({ paneId: null, state: 'off' })
  let run = 0

  async function ask(path, body, timeout = 4000) {
    const opts = { headers: HEADERS, signal: AbortSignal.timeout(timeout) }
    if (body) Object.assign(opts, { method: 'POST', body: JSON.stringify(body) })
    const res = await fetchImpl(DOOR + path, opts)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  }

  async function stop() {
    run++
    remember(null)
    live.paneId = null
    live.state = 'off'
    await ask('/listen', { on: false }).catch(() => {})
  }

  // -> false when the listening program is not there (the caller falls back).
  async function start(paneId) {
    const mine = ++run
    let after
    try {
      after = (await ask('/', null, 1500)).ears.n
      await ask('/listen', { on: true })
    } catch {
      // Asked for another pane while it listened for one: that one's follow
      // ended above, so it no longer listens either.
      if (mine === run && live.paneId) await stop()
      return false
    }
    if (mine !== run) return true
    live.paneId = paneId
    live.state = 'starting'
    remember(paneId)
    follow(mine, after)
    return true
  }

  // Which pane it listens for, kept over a reload of this window only.
  function remember(paneId) {
    try {
      if (paneId) sessionStorage.setItem(KEY, paneId)
      else sessionStorage.removeItem(KEY)
    } catch {
      // no storage: a reload stops it
    }
  }
  // After a reload: on again for that pane, if the program is still listening.
  async function resume() {
    let paneId
    try {
      paneId = sessionStorage.getItem(KEY)
    } catch {
      return
    }
    if (!paneId || live.paneId || !exists(paneId)) return
    const on = await ask('/', null, 1500).then((s) => s.ears.on).catch(() => false)
    if (on) await start(paneId)
    else remember(null)
  }

  async function follow(mine, after) {
    let seen = ''
    let misses = 0
    while (mine === run) {
      let news
      const asked = Date.now()
      try {
        news = await ask(`/heard?after=${after}&seen=${seen}&wait=15`, null, 25000) // i18n-ignore
        misses = 0
      } catch {
        if (mine !== run) return
        if (++misses < 4) {
          await pause(1000)
          continue
        }
        news = { on: false, error: 'no answer' }
      }
      if (mine !== run) return
      if (!exists(live.paneId)) return stop()
      for (const { n, text } of news.said || []) {
        if (Number.isFinite(n)) after = Math.max(after, n)
        if (typeof text === 'string' && text.trim()) deliver(live.paneId, text)
      }
      if (!news.on) {
        const reason = news.error || ''
        await stop()
        return failed(reason)
      }
      seen = news.seen || ''
      live.state = !news.ready ? 'starting' : news.talking ? 'hearing' : 'listening'
      // It answers when there is news, or after 15 s. One that answers at once
      // each time would be asked without end: a few times a second at most.
      if (Date.now() - asked < 200) await pause(200)
    }
  }

  // The mic button: on for this pane, off when it is already on there; a
  // click in another pane moves it to that one.
  async function toggle(paneId) {
    if (live.paneId === paneId) {
      await stop()
      return true
    }
    return start(paneId)
  }

  // This window's part is replaced (its code changed): stop following here,
  // the new part resumes. Else each phrase would be sent twice.
  function leave() {
    run++
  }

  return { live, toggle, stop, resume, leave }
}
