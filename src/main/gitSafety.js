// Git settings a repository carries in its own config that run programs:
// core.fsmonitor (run by git status / diff), filter.<x>.clean / smudge /
// process (run on files git reads or writes), diff.<x>.textconv / command
// (run to show a diff), core.hooksPath and the hooks in $GIT_DIR/hooks (on
// commit, merge...), core.sshCommand, remote.<x>.uploadpack / receivepack,
// ext:: remote URLs and protocol.ext.allow (run by push / pull / fetch),
// gpg.program / gpg.ssh.program / gpg.x509.program (run to check a signed
// commit, which log.showSignature makes git log and git show do by
// themselves), credential helpers written as a command, core.askPass,
// core.gitProxy, merge.<x>.driver, diff.external, remote.<x>.vcs,
// submodule.<x>.update = !command...
// Until a repository is trusted, git also runs with no hooks at all and
// protocol.ext.allow=never. A folder copied from
// elsewhere (a tarball, a shared drive, a server) can bring them, and Tessel
// reads a project's git status by itself, without a click.
//
// So:
// - every git call Tessel makes turns core.fsmonitor and log.showSignature
//   off (SAFE_ARGS: reading a commit never checks its signature);
// - before the first git call on a repository, its config is read
//   (readRiskyConfig(): its files, not the user's own); when it sets any of
//   the above, the user is asked once whether to trust it (the answer is kept per repository and
//   per the exact settings: a change asks again). Until trusted, git runs
//   with those settings overridden to nothing (neutralize()).
// The user's own global settings (git-lfs and the like) are not the
// repository's: they are left alone.
//
// A Live Share guest's request (liveShare/shareRequests.js runs it inside
// runAsGuest) is different: every git call it makes runs with all of those
// settings off, from every config file (the repository's even when trusted,
// what it includes, the user's own), with no hooks at all (core.hooksPath to
// an empty folder of Tessel's), no commit signing and no automatic gc. A
// guest who may edit files could otherwise make the host's git run them: a
// hook manager's config, a filter script, an fsmonitor hook in the project.
import fs from 'fs'
import os from 'os'
import crypto from 'crypto'
import { AsyncLocalStorage } from 'async_hooks'
import { dirname, join, resolve } from 'path'
import { run } from './agentTools'

export const SAFE_ARGS = ['-c', 'core.fsmonitor=false', '-c', 'log.showSignature=false']
export const RISKY_PATTERN = '^(core\\.fsmonitor|core\\.hookspath|core\\.sshcommand|protocol\\.ext\\.allow|log\\.showsignature|gpg\\.(.+\\.)?program|remote\\..+\\.(url|pushurl|uploadpack|receivepack|vcs)|credential\\.(.+\\.)?helper|core\\.askpass|core\\.gitproxy|core\\.alternaterefscommand|gpg\\.ssh\\.defaultkeycommand|protocol\\.allow|merge\\..+\\.driver|diff\\.external|submodule\\..+\\.update|filter\\..+\\.(clean|smudge|process)|diff\\..+\\.(textconv|command))$'
const RISKY_RE = new RegExp(RISKY_PATTERN, 'i')
// The git arguments that list them, with where each comes from: the
// repository's config file, its config.worktree (which --local does not
// show), and what they include.
export const RISKY_CONFIG_ARGS = ['config', '--show-scope', '--includes', '-z', '--get-regexp', RISKY_PATTERN]
// A git older than 2.26 has no --show-scope: each file asked for by its name.
const OLD_CONFIG_ARGS = (which) => ['config', which, '--includes', '-z', '--get-regexp', RISKY_PATTERN]
const USAGE = 129 // git's exit code for an option it does not know
// The user's own settings, and those Tessel gives on the command line.
const TRUSTED_SCOPES = new Set(['system', 'global', 'command'])
// "scope\0key\nvalue\0"... -> "key\nvalue\0"... of the repository's own.
export function ownConfig(out) {
  const recs = String(out || '').split('\0')
  let own = ''
  for (let i = 0; i + 1 < recs.length; i += 2) if (!TRUSTED_SCOPES.has(recs[i])) own += `${recs[i + 1]}\0`
  return own
}
// The risky settings a repository carries. git(args) -> { code, stdout,
// failed } (failed: it gave no exit code: out of time, too much output).
// -> the list, or null when they could not be read: never "none".
export async function readRiskyConfig(git) {
  const none = (r) => !r.failed && r.code === 1
  const res = await git(RISKY_CONFIG_ARGS)
  if (res.failed) return null
  if (res.code === 0) return parseRisky(ownConfig(res.stdout))
  if (none(res)) return []
  if (res.code !== USAGE) return null
  const local = await git(OLD_CONFIG_ARGS('--local'))
  if (local.failed || (local.code !== 0 && !none(local))) return null
  const tree = await git(OLD_CONFIG_ARGS('--worktree'))
  if (tree.failed) return null
  // Refused: a git without config.worktree, or a repository not using it.
  return [...(local.code === 0 ? parseRisky(local.stdout) : []), ...(tree.code === 0 ? parseRisky(tree.stdout) : [])]
}
// Makes git stop before it does anything: it is told to read a setting from
// an environment variable that does not exist (an older git does not know the
// option, and stops too). For a repository whose settings cannot be read, or
// cannot be turned off.
export const refuseGit = (why) => [`--config-env=tessel.refused=TESSEL_${why}`]
export const UNREADABLE = refuseGit('COULD_NOT_READ_THE_GIT_SETTINGS')
const NOT_SAFE = refuseGit('CANNOT_TURN_OFF_A_GIT_SETTING_NAMED_WITH_AN_EQUALS_SIGN')

// git status and git diff look inside the repositories kept in this one
// (submodules), and run the filters THEIR config sets: nobody was asked about
// those. A submodule at another commit still shows; its own unsaved changes
// do not.
export function skipNested(args) {
  if (args[0] !== 'status' && args[0] !== 'diff') return args
  if (args.some((a) => String(a).startsWith('--ignore-submodules'))) return args
  return [args[0], '--ignore-submodules=dirty', ...args.slice(1)]
}
const MAX_STORED = 2000

// `git config -z --get-regexp` ("key\nvalue\0"...) -> [{ key, value }] of
// settings that run something (core.fsmonitor=false or empty does not).
export function parseRisky(out) {
  const list = []
  for (const rec of String(out || '').split('\0')) {
    if (!rec) continue
    const nl = rec.indexOf('\n')
    const key = (nl < 0 ? rec : rec.slice(0, nl)).trim()
    const value = nl < 0 ? '' : rec.slice(nl + 1)
    if (!RISKY_RE.test(key)) continue
    if (/^(core\.fsmonitor|log\.showsignature)$/i.test(key) &&/^(false|no|off|0|)$/i.test(value.trim())) continue
    if (!value.trim()) continue
    // A remote's URL runs something only through the ext:: transport.
    if (/^remote\..+\.(url|pushurl)$/i.test(key) && !/^\s*ext::/i.test(value)) continue
    if (/^protocol\.(ext\.)?allow$/i.test(key) && /^never$/i.test(value.trim())) continue
    // A helper named by one word is one of git's own programs ("store",
    // "manager"); a command or a path is the repository's.
    if (/^credential\..*helper$/i.test(key) && /^[a-z0-9-]+$/i.test(value.trim())) continue
    // "checkout", "rebase"...: only "!command" runs something.
    if (/^submodule\..+\.update$/i.test(key) && !/^\s*!/.test(value)) continue
    list.push({ key, value })
  }
  return list
}

// Hooks in the repository's own hooks folder ($GIT_DIR/hooks): names of the
// files git would run (not the *.sample ones it ships), as risky entries.
export function hookEntries(names) {
  return (Array.isArray(names) ? names : [])
    .filter((n) => typeof n === 'string' && n && !n.endsWith('.sample') && !/[\u0000-\u001f\u007f/\\]/.test(n))
    .slice(0, 50)
    .sort()
    .map((n) => ({ key: 'hook', value: n }))
}
// The local hooks folder's runnable files.
function localHooks(gitCommonDir) {
  const dir = join(gitCommonDir, 'hooks')
  let names = []
  try {
    names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => {
      if (!d.isFile()) return false
      if (process.platform === 'win32') return true // git for Windows runs any hook file
      try {
        return (fs.statSync(join(dir, d.name)).mode & 0o111) !== 0
      } catch {
        return false
      }
    }).map((d) => d.name)
  } catch {
    names = []
  }
  return hookEntries(names)
}

export function riskHash(list) {
  const text = list
    .map((r) => `${r.key.toLowerCase()}=${r.value}`)
    .sort()
    .join('\n')
  return crypto.createHash('sha256').update(text).digest('hex')
}

// -c overrides that turn the listed settings off, for a repository not
// trusted. Always: no hooks at all (core.hooksPath to a folder that does not
// exist: neither a set hooksPath nor $GIT_DIR/hooks runs) and no ext::
// transport. hooksDir: that folder.
export function neutralize(list, { hooksDir } = {}) {
  const out = [...SAFE_ARGS]
  const seen = new Set()
  const add = (k, v) => {
    if (seen.has(k)) return
    seen.add(k)
    // -c ends the name at its first "=": [filter "a=b"] would stay on.
    if (k.includes('=')) {
      if (!out.includes(NOT_SAFE[0])) out.push(...NOT_SAFE)
      return
    }
    out.push('-c', `${k}=${v}`)
  }
  add('core.hooksPath', hooksDir || '/nonexistent-tessel-no-hooks')
  add('protocol.ext.allow', 'never')
  for (const { key } of list) {
    const k = key.toLowerCase()
    let m
    if ((m = /^filter\.(.+)\.(clean|smudge|process)$/i.exec(key))) {
      const name = m[1]
      add(`filter.${name}.clean`, '')
      add(`filter.${name}.smudge`, '')
      add(`filter.${name}.process`, '')
      add(`filter.${name}.required`, 'false')
    } else if ((m = /^diff\.(.+)\.(textconv|command)$/i.exec(key))) {
      add(`diff.${m[1]}.textconv`, '')
      add(`diff.${m[1]}.command`, '')
    } else if (k === 'core.sshcommand') add('core.sshCommand', 'ssh')
    // A signature checker back to git's own default.
    else if (k === 'gpg.program') add('gpg.program', 'gpg')
    else if (k === 'gpg.ssh.program') add('gpg.ssh.program', 'ssh-keygen')
    else if (k === 'gpg.x509.program') add('gpg.x509.program', 'gpgsm')
    else if (k === 'gpg.openpgp.program') add('gpg.openpgp.program', 'gpg')
    else if ((m = /^gpg\.(.+)\.program$/i.exec(key))) add(`gpg.${m[1]}.program`, '')
    else if ((m = /^remote\.(.+)\.uploadpack$/i.exec(key))) add(`remote.${m[1]}.uploadpack`, 'git-upload-pack')
    else if ((m = /^remote\.(.+)\.receivepack$/i.exec(key))) add(`remote.${m[1]}.receivepack`, 'git-receive-pack')
    else if ((m = /^remote\.(.+)\.vcs$/i.exec(key))) add(`remote.${m[1]}.vcs`, '')
    else if ((m = /^credential\.(?:(.+)\.)?helper$/i.exec(key))) {
      // Empty: every helper named before it is forgotten.
      add('credential.helper', '')
      if (m[1]) add(`credential.${m[1]}.helper`, '')
    } else if (k === 'core.askpass') add('core.askPass', '')
    // The first core.gitProxy wins, so it cannot be replaced: no git:// then.
    else if (k === 'core.gitproxy') add('protocol.git.allow', 'never')
    else if (k === 'core.alternaterefscommand') add('core.alternateRefsCommand', '')
    else if (k === 'gpg.ssh.defaultkeycommand') add('gpg.ssh.defaultKeyCommand', '')
    else if (k === 'diff.external') add('diff.external', '')
    else if ((m = /^merge\.(.+)\.driver$/i.exec(key))) add(`merge.${m[1]}.driver`, '')
    else if ((m = /^submodule\.(.+)\.update$/i.exec(key))) add(`submodule.${m[1]}.update`, 'none')
  }
  return out
}

// The decisions, kept in a small JSON file: { "<repo key>": { hash, trusted } }.
// ask({ key, name, where, risky }) -> Promise<boolean> (the dialog).
export function createGitTrust({ file = null, ask = null, fsApi = fs } = {}) {
  let store = null
  const pending = new Map() // key\nhash -> Promise<boolean>
  let queue = Promise.resolve()

  function load() {
    if (store) return store
    store = {}
    if (file) {
      try {
        const data = JSON.parse(fsApi.readFileSync(file, 'utf8'))
        if (data && typeof data === 'object' && data.repos && typeof data.repos === 'object') store = data.repos
      } catch {
        store = {}
      }
    }
    return store
  }
  function save() {
    if (!file) return
    try {
      const keys = Object.keys(store)
      if (keys.length > MAX_STORED) for (const k of keys.slice(0, keys.length - MAX_STORED)) delete store[k]
      fsApi.mkdirSync(dirname(file), { recursive: true })
      fsApi.writeFileSync(file, JSON.stringify({ version: 1, repos: store }, null, 2))
    } catch {
      /* not remembered: asked again next time */
    }
  }

  // -> true when the repository may run its settings.
  // mayAsk: false for calls nobody asked for (a known answer, else no).
  function decide(key, risky, { name = '', where = '', mayAsk = true } = {}) {
    if (!risky.length) return Promise.resolve(true)
    const hash = riskHash(risky)
    const known = load()[key]
    if (known && known.hash === hash) return Promise.resolve(!!known.trusted)
    if (!mayAsk || typeof ask !== 'function') return Promise.resolve(false)
    const pk = `${key}\n${hash}`
    if (!pending.has(pk)) {
      // One dialog at a time.
      const p = (queue = queue.then(async () => {
        let trusted = false
        try {
          trusted = !!(await ask({ key, name, where, risky }))
        } catch {
          trusted = false
        }
        load()[key] = { hash, trusted, at: Date.now() }
        save()
        return trusted
      }))
      pending.set(pk, p)
      p.finally(() => pending.delete(pk))
    }
    return pending.get(pk)
  }

  return { decide, forget: (key) => (delete load()[key], save()) }
}

// The process-wide trust (index.js sets it with its dialog and file; tests
// and other callers without it: never trusted, never asked).
let current = createGitTrust()
export function setGitTrust(trust) {
  current = trust || createGitTrust()
  localCache.clear()
}
export function gitTrust() {
  return current
}

// A local repository: the -c arguments every git call on it gets (core.fsmonitor
// off, and its risky settings off until trusted). top: its top folder.
// ask: false for calls nobody asked for (never opens the dialog then).
const localCache = new Map() // top -> { at, args }
const LOCAL_TTL_MS = 5000
// Asked again while a check of the same repository runs (every pane of a
// project asks at startup): that check's answer, not two more git processes
// each (each start blocks the main thread).
const localInflight = new Map() // key + options -> Promise of args
export function localGitArgs(top, { ask = true, hooksDir } = {}) {
  if (inGuestGit()) return guestGitArgs(top)
  const key = `local:${String(top).toLowerCase()}`
  const hit = localCache.get(key)
  if (hit && Date.now() - hit.at < LOCAL_TTL_MS) return Promise.resolve(hit.args)
  const flight = `${key}\n${ask ? 1 : 0}\n${hooksDir || ''}`
  if (!localInflight.has(flight)) {
    const p = readLocalGitArgs(top, key, { ask, hooksDir })
    localInflight.set(flight, p)
    p.finally(() => localInflight.delete(flight)).catch(() => {})
  }
  return localInflight.get(flight)
}
async function readLocalGitArgs(top, key, { ask, hooksDir }) {
  const [config, common] = await Promise.all([
    readRiskyConfig((args) => run('git', ['-C', top, ...args], { timeout: 20000 })),
    run('git', ['-C', top, 'rev-parse', '--git-common-dir'], { timeout: 20000 })
  ])
  // Not read: git does not run there at all, and it is read again next time.
  if (!config) return [...SAFE_ARGS, ...UNREADABLE]
  const risky = [
    ...config,
    ...(common.ok && common.stdout.trim() ? localHooks(resolve(top, common.stdout.trim())) : [])
  ]
  let args
  if (!risky.length) args = [...SAFE_ARGS]
  else {
    const trusted = await gitTrust().decide(key, risky, { name: top, where: '', mayAsk: ask })
    args = trusted ? [...SAFE_ARGS] : neutralize(risky, { hooksDir })
  }
  localCache.set(key, { at: Date.now(), args })
  if (localCache.size > 500) localCache.delete(localCache.keys().next().value)
  return args
}

// --- A Live Share guest's git -------------------------------------------------------
const guestScope = new AsyncLocalStorage()
// fn run as a guest's request: every git call inside gets guestGitArgs.
export const runAsGuest = (fn) => guestScope.run(true, fn)
export const inGuestGit = () => guestScope.getStore() === true

// An empty folder of Tessel's for core.hooksPath (a path that does not
// exist could be made by anyone on the drive): made once, made again if
// anything is found in it.
let noHooks = null
export function emptyHooksDir() {
  try {
    if (noHooks && fs.readdirSync(noHooks).length === 0) return noHooks
  } catch {
    noHooks = null
  }
  noHooks = fs.mkdtempSync(join(os.tmpdir(), 'tessel-nohooks-'))
  return noHooks
}

// The settings that run programs, from every config file the repository
// reads (system, user, the repository's and what it includes), and the merge
// drivers (a merge runs them).
const MERGE_DRIVER_RE = /^merge\.(.+)\.driver$/i
export const GUEST_CONFIG_ARGS = ['config', '--includes', '-z', '--get-regexp', RISKY_PATTERN]
// What a guest's git always gets beyond them (credential.helper empty: no
// helper at all).
export const GUEST_FIXED_ARGS = ['-c', 'log.showSignature=false', '-c', 'gpg.program=gpg', '-c', 'gpg.ssh.program=ssh-keygen', '-c', 'gpg.x509.program=gpgsm', '-c', 'gpg.openpgp.program=gpg', '-c', 'commit.gpgSign=false', '-c', 'tag.gpgSign=false', '-c', 'diff.external=', '-c', 'gc.auto=0', '-c', 'maintenance.auto=false', '-c', 'core.alternateRefsCommand=', '-c', 'core.sshCommand=ssh', '-c', 'credential.helper=', '-c', 'submodule.recurse=false']
// The merge drivers named in config output, each turned off.
export function mergeDriverArgs(out) {
  const names = new Set()
  for (const rec of String(out || '').split('\0')) {
    const key = (rec.includes('\n') ? rec.slice(0, rec.indexOf('\n')) : rec).trim()
    const m = MERGE_DRIVER_RE.exec(key)
    if (m && m[1].includes('=')) return NOT_SAFE
    // eslint-disable-next-line no-control-regex -- control characters are what it refuses
    if (m && !/[\u0000-\u001f=]/.test(m[1])) names.add(m[1])
  }
  return [...names].sort().flatMap((n) => ['-c', `merge.${n}.driver=`])
}
const guestCache = new Map() // top -> { at, args }
export async function guestGitArgs(top) {
  const key = `guest:${String(top).toLowerCase()}`
  const hit = guestCache.get(key)
  if (hit && Date.now() - hit.at < LOCAL_TTL_MS) return hit.args
  const res = await run('git', ['-C', top, ...GUEST_CONFIG_ARGS], { timeout: 10000 })
  if (!res.ok && (res.failed || res.code !== 1)) return [...SAFE_ARGS, ...UNREADABLE]
  const risky = res.ok ? parseRisky(res.stdout) : []
  // Every hook off whatever the config says (also a hooksPath it sets).
  const args = [...neutralize(risky, { hooksDir: emptyHooksDir() }), ...GUEST_FIXED_ARGS, ...(res.ok ? mergeDriverArgs(res.stdout) : [])]
  guestCache.set(key, { at: Date.now(), args })
  if (guestCache.size > 200) guestCache.delete(guestCache.keys().next().value)
  return args
}
