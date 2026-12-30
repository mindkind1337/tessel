// New issues and pull requests of your GitHub account's repositories, and of
// the open projects' ones you maintain for someone else:
// read every few minutes with gh (githubService.js watch), counted on the
// toolbar's Issues button until you look at them, announced once. Only the
// repositories you maintain, and what other people opened.
import { reactive } from 'vue'

const KEY = 'tessel.githubWatch'
export const WATCH_EVERY_MS = 3 * 60 * 1000
// Asked by hand (the Issues menu opened): not twice within this time.
export const WATCH_ASKED_MS = 15 * 1000
// Not a GitHub repository, not yours to maintain, or gh missing: asked rarely.
export const WATCH_IDLE_MS = 60 * 60 * 1000
// Signed out of GitHub: seen soon after you sign in.
export const WATCH_SIGNED_OUT_MS = 60 * 1000
const ACCOUNT = '' // the account's place among the folders read
const MAX_KEPT = 3000

function load(storage) {
  try {
    const value = JSON.parse(storage.getItem(KEY) || '{}')
    const urls = (list) => new Set(Array.isArray(list) ? list.filter((u) => typeof u === 'string') : [])
    return { seen: urls(value?.seen), told: urls(value?.told) }
  } catch {
    return { seen: new Set(), told: new Set() }
  }
}

// projects() -> [{ wsId, cwd }]; read(cwd) -> githubService.watch's answer;
// account() -> watchAccount's; announce(repo, items): the ones never said before.
export function createGithubWatch({ projects, read, account = null, announce, enabled = () => true, storage = localStorage, now = Date.now }) {
  // fresh: not looked at yet, newest first; followed: a repository of yours is
  // read; failed: GitHub did not answer the last time.
  const state = reactive({ fresh: [], checking: false, followed: false, failed: false, login: '', signedOut: false, missing: false })
  const kept = load(storage)
  const known = new Map() // cwd -> { at, nextAt, items, followed, failed }
  let running = null

  function save() {
    try {
      storage.setItem(KEY, JSON.stringify({ seen: [...kept.seen].slice(-MAX_KEPT), told: [...kept.told].slice(-MAX_KEPT) }))
    } catch {
      /* counted again at the next start */
    }
  }
  function show() {
    const all = enabled() ? [...known.values()] : []
    state.followed = all.some((k) => k.followed)
    state.failed = all.some((k) => k.failed)
    const mine = enabled() ? known.get(ACCOUNT) : null
    state.login = mine?.login || ''
    state.signedOut = !!mine?.signedOut
    state.missing = !!mine?.missing
    const byUrl = new Map()
    if (enabled())
      for (const { items } of known.values()) for (const item of items) if (!kept.seen.has(item.url) && !byUrl.get(item.url)?.wsId) byUrl.set(item.url, item)
    state.fresh = [...byUrl.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  }
  async function check(asked) {
    if (!enabled()) return show()
    const open = [...(account ? [{ wsId: null, cwd: ACCOUNT }] : []), ...projects()]
    const folders = new Set(open.map((p) => p.cwd))
    for (const cwd of [...known.keys()]) if (!folders.has(cwd)) known.delete(cwd)
    for (const { wsId, cwd } of open) {
      const before = known.get(cwd)
      const due = asked && before && (before.followed || before.failed || before.signedOut) ? before.at + WATCH_ASKED_MS : before?.nextAt
      if (before && now() < due) continue
      state.checking = true
      let res = null
      try {
        res = await (cwd === ACCOUNT ? account() : read(cwd))
      } catch {
        res = null
      }
      if (!enabled()) return show()
      if (!res?.ok) {
        // Not answered (offline, signed out of gh): what was known stays.
        known.set(cwd, { ...before, items: before?.items || [], failed: true, at: now(), nextAt: now() + WATCH_EVERY_MS })
        continue
      }
      if (!res.followed) {
        known.set(cwd, { items: [], signedOut: !!res.signedOut, missing: !!res.missing, at: now(), nextAt: now() + (res.signedOut ? WATCH_SIGNED_OUT_MS : WATCH_IDLE_MS) })
        continue
      }
      const items = res.items.map((item) => ({ ...item, repo: item.repo || res.repo, wsId, cwd }))
      known.set(cwd, { items, followed: true, login: res.login || '', at: now(), nextAt: now() + WATCH_EVERY_MS })
      const news = items.filter((item) => !kept.told.has(item.url) && !kept.seen.has(item.url))
      show()
      if (!news.length) continue
      for (const item of news) kept.told.add(item.url)
      save()
      for (const repo of new Set(news.map((item) => item.repo))) announce(repo, news.filter((item) => item.repo === repo))
    }
    show()
  }
  return {
    state,
    // One at a time: a slow read is not started twice. asked: the user looks
    // now, so what is not due yet is read too.
    check(asked = false) {
      running ??= check(asked).finally(() => {
        running = null
        state.checking = false
      })
      return running
    },
    // The one of an open project first: it opens in Tessel.
    find(url) {
      const same = [...known.values()].flatMap((k) => k.items).filter((item) => item.url === url)
      return same.find((item) => item.wsId) || same[0] || null
    },
    seen(urls) {
      for (const url of [urls].flat()) if (typeof url === 'string' && url) kept.seen.add(url)
      save()
      show()
    },
    show
  }
}
