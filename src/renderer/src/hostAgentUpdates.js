// Claude Code and Codex on an SSH host: whether a newer version is out, and
// the command that updates the copy the host really runs.
//
// - Installed: what the host's agent check found (remoteAgents:status
//   `host`): Codex's `--version`, Claude Code's version read from its files
//   (never run), and for each the file its command really is (`installs`:
//   { real, writable, npm }).
// - Latest: the public npm registry, asked by main (agentUpdates latestFor).
// - The update: only for an install Tessel recognises. An npm package: npm
//   again, into the folder the package is in, named with --prefix (a prefix
//   of ~/.npmrc, or another npm first on the terminal's PATH, would install
//   a second copy elsewhere); that prefix's own npm when it has one, else
//   the host's, its folder first on PATH; sudo only when the package's
//   folder is not yours. Claude Code's native build: its own `claude update`.
//   Codex put there by its own installer (~/.codex/packages/standalone):
//   its own `codex update`. Anything else (a system package, a build of your
//   own): no command, it says so.
// - Nothing runs by itself: the command is shown, and runs in a terminal on
//   the host once you click Update (App.vue updateAgentOnHost).
// Pure functions and the window's state: __tests__/hostAgentUpdates.spec.js.
import { reactive } from 'vue'

export const HOST_UPDATE_PACKAGES = { claude: '@anthropic-ai/claude-code', codex: '@openai/codex' }
export const HOST_UPDATE_AGENTS = Object.keys(HOST_UPDATE_PACKAGES)
const NATIVE_SOURCE = 'https://code.claude.com/docs/en/setup'
const CODEX_SOURCE = 'https://github.com/openai/codex'
// Codex's own installer: ~/.local/bin/codex -> <its folder>/packages/
// standalone/current/bin/codex -> …/releases/<version>-<target>/bin/codex
// (older releases: codex at the top of the release's folder).
const CODEX_STANDALONE = /\/packages\/standalone\/(?:current|releases\/[^/]+)\/(?:bin\/)?codex$/

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k)
const VERSION = /^v?(\d{1,6})\.(\d{1,6})(?:\.(\d{1,9}))?/
function parts(v) {
  const m = VERSION.exec(typeof v === 'string' ? v : '')
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] || 0)] : null
}
// Whether `latest` is a later release than `installed` (their x.y.z; a
// pre-release of the same numbers is not behind).
export function newerVersion(latest, installed) {
  const a = parts(latest)
  const b = parts(installed)
  if (!a || !b) return false
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]
  return false
}

// The version of agent `id` the host's check found, or null.
export function hostInstalledVersion(id, st) {
  const h = st && st.host
  if (!h || !own(HOST_UPDATE_PACKAGES, id) || !st[id]) return null
  const v = id === 'codex' ? h.codexVersion : h.claudeVersion
  return parts(v) ? v : null
}

// A path that is safe between single quotes in any shell, and shows as it
// is typed: no quote, backslash or "!" (csh history), no control, invisible
// or direction-changing character.
const POSIX_PATH = /^\/[^'!\\\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]{0,511}$/

// The npm of folder `dir` (first on PATH: its node too), with or without
// sudo. `env`, not `export`: the same line in sh, bash, zsh, fish and csh.
const npmWord = (dir, sudo) => `${sudo ? 'sudo ' : ''}env PATH='${dir}':"$PATH" npm` // i18n-ignore

// How agent `id` updates on the host of status `st`.
// -> { command, source, sudo, kind: 'npm' | 'native' | 'standalone' } | null (not an install
// Tessel knows how to update)
export function remoteUpdatePlan(id, st) {
  if (!own(HOST_UPDATE_PACKAGES, id) || !st || typeof st[id] !== 'string') return null
  const h = st.host && typeof st.host === 'object' ? st.host : null
  const inst = h && h.installs && own(h.installs, id) ? h.installs[id] : null
  if (!inst || typeof inst.real !== 'string' || !POSIX_PATH.test(inst.real)) return null
  const pkg = HOST_UPDATE_PACKAGES[id]
  const at = inst.real.indexOf(`/lib/node_modules/${pkg}/`) // i18n-ignore
  if (at >= 0) {
    // The folder npm installed it in ('' for /lib/node_modules: never).
    const prefix = inst.real.slice(0, at)
    if (!prefix || typeof inst.writable !== 'boolean') return null
    const sudo = !inst.writable
    const source = `https://www.npmjs.com/package/${pkg}` // i18n-ignore
    // That folder's own npm; it has none (an install with --prefix): the host's.
    if (inst.npm !== true && (!h.npm || !POSIX_PATH.test(h.npm))) return null
    const dir = inst.npm === true ? `${prefix}/bin` : h.npm.slice(0, h.npm.lastIndexOf('/')) // i18n-ignore
    if (!dir) return null
    return { command: `${npmWord(dir, sudo)} install -g --prefix '${prefix}' ${pkg}@latest`, source, sudo, kind: 'npm' } // i18n-ignore
  }
  // Claude Code's native build (~/.local/bin/claude -> …/versions/<version>).
  if (id === 'claude' && /\/versions\/\d+\.\d+\.\d+[^/]*$/.test(inst.real) && POSIX_PATH.test(st.claude)) {
    return { command: `'${st.claude}' update`, source: NATIVE_SOURCE, sudo: false, kind: 'native' } // i18n-ignore
  }
  // Codex from its own installer: it updates itself, in your own folders.
  if (id === 'codex' && CODEX_STANDALONE.test(inst.real) && POSIX_PATH.test(st.codex)) {
    return { command: `'${st.codex}' update`, source: CODEX_SOURCE, sudo: false, kind: 'standalone' } // i18n-ignore
  }
  return null
}

// The line typed in the terminal on the host: its shell ends once the update
// worked (0: Tessel then asks the host its versions again).
export function remoteUpdateLine(command) {
  return typeof command === 'string' && command ? `${command} && exit` : null // i18n-ignore
}

// --- The window's state ------------------------------------------------------------
// hosts: hostId -> { label, st } (the host's last agent check);
// latest: agent id -> the latest version published.
export const hostUpdates = reactive({ hosts: {}, latest: {}, checking: false })
// What App.vue does for the Settings page: run(hostId, id), check().
export const hostUpdateActions = { run: null, check: null }

// One row per agent known on a host:
// { hostId, label, id, installed, latest, update, plan }
export function hostUpdateRows(state = hostUpdates) {
  const rows = []
  for (const [hostId, entry] of Object.entries(state.hosts || {})) {
    if (!entry || !entry.st) continue
    for (const id of HOST_UPDATE_AGENTS) {
      const installed = hostInstalledVersion(id, entry.st)
      if (!installed) continue
      const latest = typeof state.latest[id] === 'string' ? state.latest[id] : null
      rows.push({ hostId, label: entry.label || hostId, id, installed, latest, update: !!latest && newerVersion(latest, installed), plan: !!remoteUpdatePlan(id, entry.st) })
    }
  }
  return rows.sort((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id))
}

// A new version of an agent on a host is told once a day while the host is
// behind (kept across restarts): a toast that came while you looked away is
// not the only one.
const TOLD_KEY = 'tessel.hostAgentUpdatesTold'
export const TOLD_AGAIN_MS = 24 * 60 * 60 * 1000
export function hostUpdateTold(hostId, id, version, storage = typeof localStorage === 'undefined' ? null : localStorage, now = Date.now()) {
  const latest = `${version}@${Math.floor(now / TOLD_AGAIN_MS)}` // i18n-ignore
  const key = `${hostId}|${id}` // i18n-ignore
  let told = {}
  try {
    const kept = JSON.parse((storage && storage.getItem(TOLD_KEY)) || '{}')
    if (kept && typeof kept === 'object' && !Array.isArray(kept)) told = kept
  } catch {
    /* none kept */
  }
  // Kept as "<version>@<when>": the same version, less than a day ago.
  const was = typeof told[key] === 'string' ? told[key].split('@') : []
  const at = Number(was[1])
  if (was[0] === version && Number.isFinite(at) && now >= at && now - at < TOLD_AGAIN_MS) return true
  const keys = Object.keys(told)
  if (keys.length > 200) for (const k of keys.slice(0, 100)) delete told[k]
  told[key] = `${version}@${now}` // i18n-ignore
  try {
    if (storage) storage.setItem(TOLD_KEY, JSON.stringify(told))
  } catch {
    /* told again next time */
  }
  return false
}
