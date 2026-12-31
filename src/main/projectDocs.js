// A project's Markdown files, for the sidebar's Markdown files line: where
// they are, their size, when they were created and modified, and, for the
// ones agents read at the start of a session, how full their limit is
// (shared/memoryLimits.js). Claude's own memory of the project (MEMORY.md,
// in its config folder) comes first. Git's own list in a repository (what
// .gitignore ignores left out, the agents' own files kept), else a bounded
// walk. Names, sizes and dates only: a file's text is read just to count its
// lines or characters, when its size does not tell. Hosts: remoteFs.js
// listDocs, which gives the same rows.
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { execFile } from 'node:child_process'
import { t } from './i18n'
import { createFileReader, claudeProjectSlug, findGitRoot, walkLinks } from './contextCost/rulesFiles'
import { withLimits, needsText, codexDocBytes, CODEX_PROJECT_BYTES, CLAUDE_FILE_MAX_BYTES } from '../shared/memoryLimits'

export const MAX_DOCS = 1000
const MAX_STATS = 5000
const MAX_WALK_FOLDERS = 4000
const WALK_MS = 8000
const DOC = /\.(?:md|mdx|markdown)$/i
const SKIP_DIRS = new Set(['.git', 'node_modules', '.venv', 'venv', '__pycache__', 'dist', 'out', 'build', '.next', '.cache', 'target'])
// Read by agents even when git ignores them.
const AGENT_FILES = ['CLAUDE.md', 'CLAUDE.local.md', '.claude/CLAUDE.md', 'AGENTS.md', 'AGENTS.override.md', 'GEMINI.md']

export const countLines = (text) => (text ? text.split('\n').length - (text.endsWith('\n') ? 1 : 0) : 0)

// The rows as they are sent: memory first, then the last modified first.
export function docRows(files, opts) {
  const list = withLimits(files, opts)
  list.sort((a, b) => (b.memory ? 1 : 0) - (a.memory ? 1 : 0) || b.mtimeMs - a.mtimeMs || a.rel.localeCompare(b.rel))
  // Past the cap, a file with a limit is kept.
  const kept = list.length > MAX_DOCS ? list.filter((f, i) => i < MAX_DOCS || f.limits) : list
  return { ok: true, files: kept, total: list.length }
}

function gitList(root, run) {
  return new Promise((done) =>
    run(
      'git',
      // core.fsmonitor off: a repository's own settings never run a program here.
      ['-C', root, '-c', 'core.fsmonitor=false', 'ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', ':(icase)*.md', ':(icase)*.mdx', ':(icase)*.markdown'],
      { windowsHide: true, maxBuffer: 16 * 1024 * 1024, timeout: 15000 },
      (err, stdout) => done(err ? null : [...new Set(String(stdout).split('\0').filter(Boolean))])
    )
  )
}
async function walk(root) {
  const out = []
  const stack = ['']
  const end = Date.now() + WALK_MS
  for (let n = 0; stack.length && n < MAX_WALK_FOLDERS && out.length < MAX_STATS && Date.now() < end; n++) {
    const dir = stack.shift() // nearest folders first
    let entries
    try {
      entries = await fs.readdir(path.join(root, dir), { withFileTypes: true })
    } catch {
      continue
    }
    for (const e of entries) {
      const rel = dir ? `${dir}/${e.name}` : e.name
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) stack.push(rel)
      } else if (e.isFile() && DOC.test(e.name)) out.push(rel)
    }
  }
  return out
}

// Creation as this disk knows it; null where the disk does not keep it.
const born = (st) => (st.birthtimeMs > 0 && st.birthtimeMs <= Date.now() + 60_000 ? st.birthtimeMs : null)

export function createProjectDocs({ run = execFile, home = os.homedir(), env = () => process.env, claudeDir = async () => null } = {}) {
  const reader = createFileReader({ maxBytes: CLAUDE_FILE_MAX_BYTES, memoFiles: 20 })

  // One file: { rel, path, size, mtimeMs, createdMs, lines?, chars? } or null.
  async function look(file, rel, extra, links) {
    try {
      const own = await fs.lstat(file)
      // A link to the network or a device is never followed.
      if (own.isSymbolicLink() && (await walkLinks(file, { cache: links })).problem) return null
      const st = own.isSymbolicLink() ? await fs.stat(file) : own
      if (!st.isFile()) return null
      const row = { rel, path: file, size: st.size, mtimeMs: st.mtimeMs, createdMs: born(st), ...extra }
      if (needsText(row)) {
        const read = await reader.read(file, links)
        if (read && row.memory) row.lines = countLines(read.text)
        else if (read) row.chars = read.text.length
      }
      return row
    } catch {
      return null
    }
  }

  // Claude's memory of this folder: the account in use, then ~/.claude (the
  // same folder when accounts share it: one row).
  async function memoryFile(root, links) {
    const gitRoot = await findGitRoot(root)
    const configs = [await Promise.resolve(claudeDir()).catch(() => null), env().CLAUDE_CONFIG_DIR, path.join(home, '.claude')].filter(Boolean)
    for (const dir of new Set([root, gitRoot].filter(Boolean)))
      for (const config of new Set(configs)) {
        const row = await look(path.join(config, 'projects', claudeProjectSlug(dir), 'memory', 'MEMORY.md'), 'MEMORY.md', { memory: true }, links)
        if (row) return row
      }
    return null
  }

  async function codexLimit() {
    try {
      const file = path.join(env().CODEX_HOME || path.join(home, '.codex'), 'config.toml')
      return codexDocBytes(await fs.readFile(file, 'utf8')) ?? CODEX_PROJECT_BYTES
    } catch {
      return CODEX_PROJECT_BYTES
    }
  }

  async function list(root) {
    const missing = { ok: false, error: t('main.review.noProject', 'The project folder is missing.') }
    if (typeof root !== 'string' || !path.isAbsolute(root)) return missing
    try {
      if (!(await fs.stat(root)).isDirectory()) return missing
    } catch {
      return missing
    }
    const links = new Map()
    const found = await gitList(root, run)
    const rels = found ? [...new Set([...found, ...AGENT_FILES])] : await walk(root)
    const files = []
    const queue = rels.slice(0, MAX_STATS)
    // A file asked under another case than the disk's (claude.md): one row.
    const seen = new Set()
    await Promise.all(
      Array.from({ length: 16 }, async () => {
        for (let rel = queue.shift(); rel !== undefined; rel = queue.shift()) {
          const key = process.platform === 'win32' ? rel.toLowerCase() : rel
          if (seen.has(key)) continue
          seen.add(key)
          const row = await look(path.join(root, rel), rel, {}, links)
          if (row) files.push(row)
        }
      })
    )
    const memory = await memoryFile(root, links)
    return docRows(memory ? [memory, ...files] : files, { codexBytes: await codexLimit() })
  }
  // The same project asked twice at once: read once.
  const running = new Map()
  return {
    listDocs({ root } = {}) {
      if (!running.has(root)) running.set(root, list(root).finally(() => running.delete(root)))
      return running.get(root)
    }
  }
}

// The host's answer (__t_docs): "M <lines> <size> <mtime> <birth> <path>" for
// Claude's memory, "<size> <mtime> <birth> <root>/./<rel>" per file.
// Dates in seconds; a birth of 0, "-" or "?" is not known there.
export function parseRemoteDocs(text) {
  const files = []
  let memory = null
  for (const line of String(text).split('\n')) {
    const m = /^(?:M (\d+) )?(\d+) (\d+)(?:\.\d+)? (\S+) (\/.*)$/.exec(line)
    if (!m) continue
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f\\]/.test(m[5])) continue
    const birth = /^\d+/.test(m[4]) ? parseInt(m[4], 10) * 1000 : 0
    const row = { size: Number(m[2]), mtimeMs: Number(m[3]) * 1000, createdMs: birth > 0 ? birth : null }
    if (m[1] !== undefined) {
      // Several accounts there: the one written last.
      if (!memory || row.mtimeMs > memory.mtimeMs) memory = { rel: 'MEMORY.md', hostPath: m[5], ...row, memory: true, lines: Number(m[1]) }
      continue
    }
    const at = m[5].indexOf('/./')
    const rel = at < 0 ? '' : m[5].slice(at + 3)
    if (rel && !rel.split('/').some((s) => !s || s === '.' || s === '..')) files.push({ rel, ...row })
  }
  return { memory, files }
}
