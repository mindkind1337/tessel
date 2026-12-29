// New issues and pull requests of the open projects' GitHub repositories:
// read every few minutes with gh (githubService.js watch), counted on the
// toolbar's Issues button until you look at them, announced once. Only the
// repositories you maintain, and what other people opened.
import { reactive } from 'vue'

const KEY = 'tessel.githubWatch'
export const WATCH_EVERY_MS = 10 * 60 * 1000
// Not a GitHub repository, not yours to maintain, or gh missing: asked rarely.
export const WATCH_IDLE_MS = 60 * 60 * 1000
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
// announce(repo, items): the ones never said before.
export function createGithubWatch({ projects, read, announce, enabled = () => true, storage = localStorage, now = Date.now }) {
  const state = reactive({ fresh: [] }) // not looked at yet, newest first
  const kept = load(storage)
  const known = new Map() // cwd -> { nextAt, items }
  let running = null

  function save() {
    try {
      storage.setItem(KEY, JSON.stringify({ seen: [...kept.seen].slice(-MAX_KEPT), told: [...kept.told].slice(-MAX_KEPT) }))
    } catch {
      /* counted again at the next start */
    }
  }
  function show() {
    const byUrl = new Map()
    if (enabled())
      for (const { items } of known.values()) for (const item of items) if (!kept.seen.has(item.url) && !byUrl.has(item.url)) byUrl.set(item.url, item)
    state.fresh = [...byUrl.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  }
  async function check() {
    if (!enabled()) return show()
    const open = projects()
    const folders = new Set(open.map((p) => p.cwd))
    for (const cwd of [...known.keys()]) if (!folders.has(cwd)) known.delete(cwd)
    for (const { wsId, cwd } of open) {
      const before = known.get(cwd)
      if (before && now() < before.nextAt) continue
      let res = null
      try {
        res = await read(cwd)
      } catch {
        res = null
      }
      if (!enabled()) return show()
      if (!res?.ok) {
        // Not answered (offline, signed out of gh): what was known stays.
        known.set(cwd, { items: before?.items || [], nextAt: now() + WATCH_EVERY_MS })
        continue
      }
      if (!res.followed) {
        known.set(cwd, { items: [], nextAt: now() + WATCH_IDLE_MS })
        continue
      }
      const items = res.items.map((item) => ({ ...item, repo: res.repo, wsId, cwd }))
      known.set(cwd, { items, nextAt: now() + WATCH_EVERY_MS })
      const news = items.filter((item) => !kept.told.has(item.url) && !kept.seen.has(item.url))
      show()
      if (!news.length) continue
      for (const item of news) kept.told.add(item.url)
      save()
      announce(res.repo, news)
    }
    show()
  }
  return {
    state,
    // One at a time: a slow read is not started twice.
    check() {
      running ??= check().finally(() => {
        running = null
      })
      return running
    },
    find: (url) => [...known.values()].flatMap((k) => k.items).find((item) => item.url === url) || null,
    seen(urls) {
      for (const url of [urls].flat()) if (typeof url === 'string' && url) kept.seen.add(url)
      save()
      show()
    },
    show
  }
}
