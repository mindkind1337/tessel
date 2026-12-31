// How much of its instruction and memory files each agent really takes in at
// the start of a session, as its maker documents it (read 2026-12-31):
//   Claude Code  MEMORY.md (auto memory): the first 200 lines or 25 KB, the
//                rest is not loaded. CLAUDE.md and rules: loaded whole, with a
//                warning over 40,000 characters for a model with a 200K
//                window; a CLAUDE.md of a sub-folder is loaded when Claude
//                works there and cut at 40,000 characters (200K window),
//                150,000 (1M window; 200,000 on Opus 4.6 and Sonnet 4.6). A
//                file over 4 MiB is skipped. code.claude.com/docs/en/memory
//   Codex        AGENTS.md from the project folder down: 32 KiB together
//                (project_doc_max_bytes in config.toml), the rest is cut.
//   Antigravity  a rule file is cut at 24,000 bytes.
// Gemini CLI, Copilot, OpenCode, Cursor and the others document no limit:
// nothing is said about their files rather than a guess.
export const CLAUDE_MEMORY_LINES = 200
export const CLAUDE_MEMORY_BYTES = 25_000 // "25KB": the smaller reading of it
export const CLAUDE_FILE_CHARS = 40_000
export const CLAUDE_FILE_CHARS_1M = 150_000
export const CLAUDE_FILE_CHARS_1M_46 = 200_000
export const CLAUDE_FILE_MAX_BYTES = 4 * 1024 * 1024
export const CODEX_PROJECT_BYTES = 32 * 1024
export const ANTIGRAVITY_RULE_BYTES = 24_000

const baseOf = (rel) => rel.split('/').pop()
const dirOf = (rel) => rel.split('/').slice(0, -1).join('/')
const CODEX_NAMES = ['AGENTS.override.md', 'AGENTS.md']

// Whether a file's lines or characters must be counted to know (its size in
// bytes is not enough).
export function needsText({ rel, memory, size }) {
  if (memory) return true
  return isClaudeFile(rel) && size > CLAUDE_FILE_CHARS && size <= CLAUDE_FILE_MAX_BYTES
}
function isClaudeFile(rel) {
  return /^CLAUDE(\.local)?\.md$/.test(baseOf(rel)) || /(^|\/)\.claude\/rules\/.+\.md$/.test(rel)
}
// A CLAUDE.md of a sub-folder: read when Claude works in it, not at the start.
const isNested = (rel) => !['', '.claude'].includes(dirOf(rel)) && !/(^|\/)\.claude\/rules\//.test(rel)

// files: [{ rel, size, memory?, lines?, chars? }] (rel with "/").
// -> the same with `limits` on those an agent limits: [{ agent, kind, used,
// limit, unit: 'lines' | 'bytes' | 'chars', effect: 'cut' | 'warn' | 'skip',
// over }], the fullest first. kind: 'memory' | 'file' | 'nested' | 'codex' | 'rule'.
export function withLimits(files, { codexBytes = CODEX_PROJECT_BYTES } = {}) {
  const codex = new Map() // folder -> { rel, size } of the one Codex reads there
  for (const f of files) {
    if (f.memory || !CODEX_NAMES.includes(baseOf(f.rel)) || !f.size) continue
    const had = codex.get(dirOf(f.rel))
    if (!had || baseOf(f.rel) === CODEX_NAMES[0]) codex.set(dirOf(f.rel), f)
  }
  // What Codex has read once it reaches that folder's file.
  const codexUsed = (dir) => {
    const parts = dir ? dir.split('/') : []
    let sum = 0
    for (let i = 0; i <= parts.length; i++) sum += codex.get(parts.slice(0, i).join('/'))?.size || 0
    return sum
  }
  return files.map((f) => {
    const limits = []
    const add = (agent, kind, used, limit, unit, effect) => limits.push({ agent, kind, used, limit, unit, effect, over: used > limit })
    if (f.memory) {
      add('claude', 'memory', f.size, CLAUDE_MEMORY_BYTES, 'bytes', 'cut')
      if (Number.isFinite(f.lines)) add('claude', 'memory', f.lines, CLAUDE_MEMORY_LINES, 'lines', 'cut')
    } else {
      if (isClaudeFile(f.rel)) {
        if (f.size > CLAUDE_FILE_MAX_BYTES) add('claude', 'file', f.size, CLAUDE_FILE_MAX_BYTES, 'bytes', 'skip')
        else add('claude', isNested(f.rel) ? 'nested' : 'file', Number.isFinite(f.chars) ? f.chars : f.size, CLAUDE_FILE_CHARS, 'chars', isNested(f.rel) ? 'cut' : 'warn')
      }
      if (codex.get(dirOf(f.rel)) === f) add('codex', 'codex', codexUsed(dirOf(f.rel)), codexBytes, 'bytes', 'cut')
      if (/^\.agents?\/rules\/.+\.md$/.test(f.rel)) add('antigravity', 'rule', f.size, ANTIGRAVITY_RULE_BYTES, 'bytes', 'cut')
    }
    if (!limits.length) return f
    return { ...f, limits: limits.sort((a, b) => b.used / b.limit - a.used / a.limit) }
  })
}

// project_doc_max_bytes of a Codex config.toml (a top-level key), or null.
export function codexDocBytes(toml) {
  const top = String(toml || '').split(/^\s*\[/m)[0]
  const m = /^\s*project_doc_max_bytes\s*=\s*([\d_]+)/m.exec(top)
  const n = m ? Number(m[1].replace(/_/g, '')) : NaN
  return Number.isSafeInteger(n) && n >= 0 ? n : null
}
