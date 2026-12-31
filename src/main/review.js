// Review and merge a task branch (step 3 of tasks). A task made "in its own
// copy" lives in <repo>.worktrees/<name> on branch agent/<name>. These read
// what the agent changed, check it can merge into the branch it came from,
// merge it into the project folder, or delete the copy.
//
// Every call re-checks its arguments against git itself: the paths and names
// come from the renderer and are only trusted once git confirms them.
import { join, dirname, basename, resolve, relative, isAbsolute } from 'path'
import fs from 'fs'
import { run } from './agentTools'
import { localGitArgs, skipNested } from './gitSafety'
import { cleanEnv } from './cleanEnv'
import { t } from './i18n'
import { createLeftoverStore, leftoverRefusal, removeLeftover, unlinkFolderLinks } from './worktreeLeftover'
import {
  parseChangedFiles,
  parseCommits,
  parseMergeTree,
  parseStatusPaths,
  mergeBlocker
} from '../shared/diff'

// Tessel's own task branches (agent/<name>, the default Branch Prefix).
export const BRANCH_RE = /^agent\/[A-Za-z0-9._-]{1,80}$/
// Any other name a task branch can have (Settings > Git, Branch Prefix):
// only trusted as a task branch once git lists a task copy on it.
export const ANY_BRANCH_RE = /^(?!-)(?!.*\.\.)(?!.*\/\/)(?!.*\.lock(?:\/|$))(?!.*\/$)[A-Za-z0-9._/-]{1,200}$/
export const REF_RE = /^(?!-)(?!.*\.\.)[A-Za-z0-9._/-]{1,120}$/
const MAX_DIFF = 600 * 1024

// The project's own hooks and filters run only once it is trusted. Its task
// copies share its settings and its hooks, so the answer is the project's
// (repo: its top folder), never asked again for each copy.
const gitAt = async (repo, cwd, args, opts) => run('git', ['-C', cwd, ...(await localGitArgs(resolve(repo))), ...args], { timeout: 30000, ...opts })
const git = (repo, args, opts) => gitAt(repo, repo, skipNested(args), opts)

function samePath(a, b) {
  const x = resolve(a)
  const y = resolve(b)
  return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y
}

// Copies git unregistered while their folder stayed (worktreeLeftover.js):
// in memory until index.js gives the store its file.
let leftovers = createLeftoverStore()
export function setLeftoverStore(store) {
  leftovers = store || createLeftoverStore()
}

// { root, path, branch, target } from the renderer -> checked values, or an error.
async function check({ root, path, branch, target } = {}) {
  if (typeof root !== 'string' || !root || !fs.existsSync(root)) return { error: t('main.review.noProject', 'The project folder is missing.') }
  const top = await run('git', ['-C', root, 'rev-parse', '--show-toplevel'], { timeout: 30000 })
  if (!top.ok) return { error: t('main.review.notGit', 'The project folder is not a git repository.') }
  const repo = top.stdout.trim()
  if (typeof branch !== 'string' || !ANY_BRANCH_RE.test(branch)) return { error: t('main.review.notTaskBranch', 'Not a task branch.') }
  if (typeof target !== 'string' || !REF_RE.test(target)) return { error: t('main.review.unknownBase', 'Unknown base branch.') }
  if (branch === target) return { error: t('main.review.notTaskBranch', 'Not a task branch.') }
  const out = { repo, branch, target, path: null }
  let listedOnBranch = false
  if (path) {
    // Only a copy that git lists for this repo (not the project folder
    // itself), or, unlisted, one inside <repo>.worktrees.
    const base = join(dirname(repo), `${basename(repo)}.worktrees`)
    const rel = relative(base, resolve(path))
    const inBase = !(!rel || rel.startsWith('..') || isAbsolute(rel))
    const list = await git(repo, ['worktree', 'list', '--porcelain'])
    const rec = parseWorktrees(list.stdout).find((w) => samePath(w.path, path))
    // A copy git unregistered while its folder stayed (a delete that failed
    // partway), remembered for this branch: still this task's copy.
    const left = rec ? null : leftovers.get(repo, path)
    const pending = !!left && left.branch === branch
    if (samePath(path, repo) || (!rec && !inBase && !pending)) return { error: t('main.review.notTaskCopy', 'Not a task copy of this project.') }
    // A listed copy must be the one on this branch: never pair copy A with
    // branch B.
    if (rec && rec.branch !== `refs/heads/${branch}`)
      return { error: t('main.review.copyWrongBranch', 'That copy is not on branch {{branch}}.', { branch }) }
    out.path = rec ? rec.path : pending ? left.path : resolve(path)
    out.listed = !!rec
    out.leftover = pending
    listedOnBranch = !!rec || pending
  }
  // A branch named with another prefix is a task branch only while git
  // lists its task copy.
  if (!BRANCH_RE.test(branch) && !listedOnBranch) return { error: t('main.review.notTaskBranch', 'Not a task branch.') }
  return out
}

// `git worktree list --porcelain` -> [{ path, branch }] (branch: full ref, or null).
export function parseWorktrees(text) {
  const out = []
  let cur = null
  for (const line of String(text || '').split(/\r?\n/)) {
    if (line.startsWith('worktree ')) {
      cur = { path: line.slice(9), branch: null }
      out.push(cur)
    } else if (cur && line.startsWith('branch ')) cur.branch = line.slice(7)
  }
  return out
}

async function refExists(repo, ref) {
  return (await git(repo, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])).ok
}

// Everything the review screen shows about a task branch.
export async function reviewInfo(args) {
  const c = await check(args)
  if (c.error) return { ok: false, error: c.error }
  const { repo, branch, target } = c
  if (!(await refExists(repo, branch))) return { ok: false, error: t('main.review.branchGone', 'The branch {{branch}} no longer exists.', { branch }) }
  if (!(await refExists(repo, target))) return { ok: false, error: t('main.review.baseGone', 'The base branch {{branch}} no longer exists.', { branch: target }) }

  const mb = await git(repo, ['merge-base', target, branch])
  if (!mb.ok) return { ok: false, error: t('main.review.noCommonHistoryWith', '{{branch}} and {{target}} have no common history.', { branch, target }) }
  const base = mb.stdout.trim()

  const [head, ns, num, log, merge, rootHead, rootStatus, behind, raw] = await Promise.all([
    git(repo, ['rev-parse', branch]),
    git(repo, ['diff', '--name-status', '--no-renames', base, branch]),
    git(repo, ['diff', '--numstat', '--no-renames', base, branch]),
    git(repo, ['log', '--format=%H%x1f%an%x1f%ct%x1f%s%x1f%b%x1e', '-n', '50', `${base}..${branch}`]),
    git(repo, ['merge-tree', '--write-tree', '--name-only', '--no-messages', target, branch]),
    git(repo, ['symbolic-ref', '--quiet', '--short', 'HEAD']),
    git(repo, ['status', '--porcelain=v1', '--untracked-files=all']),
    git(repo, ['rev-list', '--count', `${branch}..${target}`]),
    git(repo, ['diff', '--raw', '--no-renames', '--no-abbrev', base, branch])
  ])
  const files = parseChangedFiles(ns.stdout, num.stdout, raw.stdout)
  // merge-tree exits 1 with conflicts, other codes on errors.
  const conflicts = merge.code === 1 ? parseMergeTree(merge.stdout) : []
  const mergeCheck = merge.ok || merge.code === 1 ? 'done' : 'failed'

  let uncommitted = []
  if (c.path && c.listed && fs.existsSync(c.path)) {
    const st = await gitAt(c.repo, c.path, ['status', '--porcelain=v1', '--untracked-files=all'])
    if (st.ok) uncommitted = parseStatusPaths(st.stdout)
  }
  const dirty = new Set(parseStatusPaths(rootStatus.stdout))
  const dirtyOverlap = files.map((f) => f.path).filter((p) => dirty.has(p))
  const merging = fs.existsSync(join(repo, '.git', 'MERGE_HEAD'))

  const info = {
    ok: true,
    repo,
    branch,
    target,
    base,
    head: head.stdout.trim(),
    files,
    commits: parseCommits(log.stdout),
    conflicts,
    mergeCheck,
    uncommitted,
    dirtyOverlap,
    rootBranch: rootHead.ok ? rootHead.stdout.trim() : null,
    merging,
    behind: Number(behind.stdout.trim()) || 0,
    copyExists: !!(c.path && fs.existsSync(c.path))
  }
  info.blocker = merging
    ? t('main.review.merging', 'The project folder is in the middle of another merge.')
    : mergeCheck === 'failed'
      ? t('main.review.checkFailed', 'Could not check for conflicts: {{error}}', {
          error: (merge.stderr || merge.error || '').trim().split(/\r?\n/)[0]
        })
      : mergeBlocker(info, t)
  return info
}

// The diff of one file of the branch, from where it started.
export async function reviewDiff(args = {}) {
  const c = await check(args)
  if (c.error) return { ok: false, error: c.error }
  const file = args.file
  if (typeof file !== 'string' || !file || file.startsWith('-')) return { ok: false, error: t('main.review.noFile', 'No file.') }
  const mb = await git(c.repo, ['merge-base', c.target, c.branch])
  if (!mb.ok) return { ok: false, error: t('main.review.noCommonHistory', 'No common history.') }
  const res = await git(c.repo, ['diff', '--no-renames', '--no-color', '-U3', mb.stdout.trim(), c.branch, '--', file])
  if (!res.ok) return { ok: false, error: (res.stderr || t('main.review.gitFailed', '{{command}} failed', { command: 'git diff' })).trim() }
  const tooBig = res.stdout.length > MAX_DIFF
  return { ok: true, text: tooBig ? res.stdout.slice(0, MAX_DIFF) : res.stdout, truncated: tooBig }
}

// Merge the task branch into the project folder, only if it is still safe.
export async function reviewMerge(args = {}) {
  const info = await reviewInfo(args)
  if (!info.ok) return info
  if (info.blocker) return { ok: false, error: info.blocker }
  if (args.expectHead && args.expectHead !== info.head)
    return { ok: false, error: t('main.review.movedOn', 'The agent committed again since you looked. Check the changes again.') }
  const title = String(args.title || info.branch)
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 120)
  // The commit that was checked (not the branch name: the agent may commit
  // again in the meantime).
  const res = await git(info.repo, ['merge', '--no-ff', '--no-edit', '-m', `Merge task "${title}" (${info.branch})`, info.head || info.branch], {
    timeout: 120000
  })
  if (!res.ok) {
    if (fs.existsSync(join(info.repo, '.git', 'MERGE_HEAD'))) await git(info.repo, ['merge', '--abort'])
    if (/tell me who you are|unable to auto-detect email/i.test(res.stderr))
      return {
        ok: false,
        error: t('main.review.noGitNameMerge', 'Git does not know your name yet. Run git config user.name and git config user.email in the project, then merge again.')
      }
    return { ok: false, error: (res.stdout + res.stderr).trim().split(/\r?\n/).slice(-3).join(' ') || t('main.review.gitFailed', '{{command}} failed', { command: 'git merge' }) }
  }
  const sha = await git(info.repo, ['rev-parse', 'HEAD'])
  return { ok: true, sha: sha.stdout.trim(), commits: info.commits.length, files: info.files.length }
}

// Commit what the agent left uncommitted in its copy (all of it), with the
// user's message. -> { ok, sha } or { ok: false, error }
export async function reviewCommit(args = {}) {
  const c = await check(args)
  if (c.error) return { ok: false, error: c.error }
  if (!c.path || !c.listed) return { ok: false, error: t('main.review.copyNotFound', "The agent's copy was not found.") }
  const message = String(args.message || '')
    .replace(/\r/g, '')
    .trim()
    .slice(0, 2000)
  if (!message) return { ok: false, error: t('main.review.noMessage', 'Write a commit message.') }
  const status = await gitAt(c.repo, c.path, ['status', '--porcelain'])
  if (!status.ok) return { ok: false, error: t('main.review.readCopy', 'Could not read the copy.') }
  if (!status.stdout.trim()) return { ok: false, error: t('main.review.nothingToCommit', 'Nothing to commit: everything is committed.') }
  const add = await gitAt(c.repo, c.path, ['add', '-A'])
  if (!add.ok) return { ok: false, error: (add.stderr || t('main.review.gitFailed', '{{command}} failed', { command: 'git add' })).trim().split(/\r?\n/)[0] }
  const res = await gitAt(c.repo, c.path, ['commit', '-m', message])
  if (!res.ok) {
    if (/tell me who you are|unable to auto-detect email/i.test(res.stderr))
      return { ok: false, error: t('main.review.noGitNameCommit', 'Git does not know your name yet (Tools > Git > Set name & email), then commit again.') }
    return { ok: false, error: (res.stdout + res.stderr).trim().split(/\r?\n/).slice(-2).join(' ') || t('main.review.gitFailed', '{{command}} failed', { command: 'git commit' }) }
  }
  const sha = await gitAt(c.repo, c.path, ['rev-parse', 'HEAD'])
  return { ok: true, sha: sha.stdout.trim() }
}

// Push the task branch to origin (for a pull request). Never forced; git never
// waits for a password in the background (its credential helper still works).
export async function reviewPush(args = {}) {
  const c = await check(args)
  if (c.error) return { ok: false, error: c.error }
  const remote = await git(c.repo, ['remote', 'get-url', 'origin'])
  if (!remote.ok) return { ok: false, error: t('main.review.noOrigin', 'This project has no remote named origin.') }
  const res = await git(c.repo, ['push', '-u', 'origin', `${c.branch}:${c.branch}`], {
    timeout: 120000,
    env: { ...cleanEnv(process.env), GIT_TERMINAL_PROMPT: '0' }
  })
  if (!res.ok) {
    const text = (res.stderr || res.stdout || '').trim()
    if (/rejected|non-fast-forward|fetch first/i.test(text))
      return { ok: false, error: t('main.review.pushRejected', 'The branch on origin has commits this one does not: nothing was pushed.') }
    if (/could not read username|authentication|permission denied|403/i.test(text))
      return {
        ok: false,
        error: t('main.review.pushAuth', 'Git could not sign in to origin. Sign in once (Tools > GitHub CLI > Sign in, or git push in a terminal), then push again.')
      }
    return { ok: false, error: text.split(/\r?\n/).slice(-2).join(' ') || t('main.review.gitFailed', '{{command}} failed', { command: 'git push' }) }
  }
  return { ok: true, remote: remote.stdout.trim(), branch: c.branch }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function stillListed(repo, path) {
  const list = await git(repo, ['worktree', 'list', '--porcelain'])
  return parseWorktrees(list.stdout).some((w) => samePath(w.path, path))
}

function isLinkPath(p) {
  try {
    return fs.lstatSync(p).isSymbolicLink()
  } catch {
    return false
  }
}

// What git left of a copy it unregistered (junctions, a path too long, a
// file still open): deleted without ever following a link
// (worktreeLeftover.js). -> null, or why it is still there.
async function removeLeftoverOf(c) {
  // lstat: a link left there counts, even one that points nowhere.
  if (!fs.existsSync(c.path) && !isLinkPath(c.path)) return null
  const refusal = await leftoverRefusal(c.path, { repo: c.repo, known: true })
  if (refusal) {
    // Never the case for a real copy: nothing is deleted, nothing kept.
    leftovers.forget(c.path)
    const reason =
      refusal === 'project'
        ? t('main.review.leftoverIsProject', 'it is the project folder or holds it')
        : refusal === 'home'
          ? t('main.review.leftoverIsHome', 'it is your home folder or holds it')
          : refusal === 'drive-root'
            ? t('main.review.leftoverIsRoot', 'it is a drive root')
            : t('main.review.leftoverUnknown', 'git does not know it as a copy of this project')
    return t('main.review.leftoverRefused', 'Git removed the copy, but its folder {{path}} was left untouched: {{reason}}.', { path: c.path, reason })
  }
  const rm = await removeLeftover(c.path)
  if (rm.ok) return null
  return t('main.review.deleteLeftover', 'Git removed the copy, but its folder {{path}} could not be deleted completely ({{error}}). Close what uses it and delete again.', {
    path: c.path,
    error: rm.error
  })
}

// Delete the task's copy and its branch. `force` also drops work that was
// never merged (Discard); without it git refuses to delete an unmerged branch.
// Git deletes the copy; what it leaves behind is deleted after. A delete that
// fails partway is remembered: the card stays, says why, and Delete can be
// tried again (after Orca's local worktree removal recovery, MIT, Copyright
// (c) 2026 Lovecast Inc.).
export async function reviewRemove(args = {}) {
  const c = await check(args)
  if (c.error) return { ok: false, error: c.error }
  // The copy is itself a link: git would delete through it. Only the link
  // goes (below, as a leftover), then git forgets the copy (prune).
  const isLink = !!c.path && c.listed && isLinkPath(c.path)
  if (isLink) leftovers.add(c.repo, c.path, c.branch)
  // A copy whose folder is already gone (deleted behind git's back): nothing
  // on disk to delete, git forgets it on prune below.
  const gone = !!c.path && c.listed && !isLink && !fs.existsSync(c.path)
  if (c.path && c.listed && !isLink && !gone) {
    // Git keeps a copy with changes unless forced: checked first, so nothing
    // in it changes when it stays (below, its links are unlinked).
    if (!args.force) {
      const st = await gitAt(c.repo, c.path, ['status', '--porcelain', '--ignore-submodules=none'])
      if (!st.ok) return { ok: false, error: t('main.review.readCopy', 'Could not read the copy.') }
      if (st.stdout.trim()) return { ok: false, error: t('main.review.copyNotClean', 'The copy has modified or untracked files: nothing was deleted.') }
    }
    // Git for Windows deletes THROUGH a junction (a linked node_modules
    // emptied its target): every link to a folder in the copy is unlinked
    // first, never what it points to.
    const links = await unlinkFolderLinks(c.path)
    if (!links.ok)
      return { ok: false, error: t('main.review.copyLinks', 'Could not unlink the links in the copy before deleting it ({{error}}): nothing else was deleted.', { error: links.error }) }
    // Windows keeps the folder busy for a moment after its terminal closes.
    let res = null
    for (let i = 0; i < 8; i++) {
      // Long paths on, as the copy was created (agentTools.js); no short
      // timeout, so a large delete is never killed halfway.
      res = await git(c.repo, ['-c', 'core.longpaths=true', 'worktree', 'remove', ...(args.force ? ['--force'] : []), c.path], { timeout: 600000 })
      if (res.ok || !(await stillListed(c.repo, c.path))) break
      if (!args.force && /modified or untracked/i.test(res.stderr)) break
      await wait(700)
    }
    if (!res.ok && (await stillListed(c.repo, c.path)))
      return { ok: false, error: (res.stderr || t('main.review.gitFailed', '{{command}} failed', { command: 'git worktree remove' })).trim().split(/\r?\n/)[0] }
    // Git no longer lists the copy: a folder still there is the one it
    // knew, remembered so the delete can be tried again.
    if (fs.existsSync(c.path)) leftovers.add(c.repo, c.path, c.branch)
  }
  if (c.path && (c.listed || c.leftover) && !gone) {
    const failed = await removeLeftoverOf(c)
    if (failed) return { ok: false, error: failed }
    leftovers.forget(c.path)
  }
  await git(c.repo, ['worktree', 'prune'])
  if (await refExists(c.repo, c.branch)) {
    // git branch -d only knows the checked-out branch: a branch already in
    // its base branch loses nothing either, whatever is checked out.
    const merged = !args.force && (await git(c.repo, ['merge-base', '--is-ancestor', `refs/heads/${c.branch}`, `refs/heads/${c.target}`])).code === 0
    const del = await git(c.repo, ['branch', args.force || merged ? '-D' : '-d', c.branch])
    if (!del.ok) return { ok: false, error: (del.stderr || t('main.review.gitFailed', '{{command}} failed', { command: 'git branch -d' })).trim().split(/\r?\n/)[0], copyRemoved: true }
  }
  return { ok: true }
}
