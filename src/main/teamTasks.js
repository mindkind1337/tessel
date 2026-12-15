// The task board, for the agents of a team (through the team tools,
// teamMcp/server.cjs):
//   <project>/.tessel/team-channel/<team>/tasks.json   the team's cards, written
//     by Tessel (the only writer of the board) for the agents to read
//   <project>/.tessel/team-channel/<team>/requests/<paneId>__<random>.json
//     an agent asks Tessel to add or move a card; Tessel applies it on the
//     board, and deletes the file only once the board is saved (a request
//     applied again after a crash is recognised by its file name: no double)
// An agent that is in no team uses its workspace's board the same way:
//   <project>/.tessel/board/<workspace id>/tasks.json and requests/
//   <project>/.tessel/board/panes.<window>.json   which agents work alone in
//     which workspace (written by each Tessel window, read by the team tools)
import fs from 'fs'
import { validAgentName } from '../shared/agentNames'
const validAddress = (v) => validAgentName(v) || /^#\d{1,3}$/.test(v)
import { join, resolve, isAbsolute } from 'path'
import { writeFileAtomic } from './safeJson'
import { parseWorkerRequest } from '../shared/orchestration'
import { createHash } from 'crypto'
import { verifyRequest, teamSecretOf, sealAnswer, finishRequestFile, releaseRequestFile } from './teamAuth'

const ID_RE = /^(?!\.)(?!.*\.\.)[A-Za-z0-9._-]{1,100}$/
export const TASK_COLUMNS = ['todo', 'doing', 'review', 'done']
const MAX_TITLE = 200
const MAX_REQUESTS = 50 // per round
const UNREADABLE_AFTER_MS = 5000

// A team's folder, or (board: a workspace id) the workspace board's folder.
function teamRoot(dir, teamId, board = null) {
  if (typeof dir !== 'string' || !isAbsolute(dir)) return null
  if (board != null) {
    if (typeof board !== 'string' || !ID_RE.test(board)) return null
    return join(resolve(dir), '.tessel', 'board', board)
  }
  if (typeof teamId !== 'string' || !ID_RE.test(teamId)) return null
  return join(resolve(dir), '.tessel', 'team-channel', teamId)
}

// Agents working alone in this project, by workspace, for this window:
// panes: { <paneId>: { ws, num } }. Rewritten when it changes, and every
// minute anyway (a file older than 5 minutes is from a window that is gone).
const OWNER_RE = /^[A-Za-z0-9_-]{1,40}$/
export function writeBoardPanes({ dir, owner, panes } = {}) {
  if (typeof dir !== 'string' || !isAbsolute(dir) || !fs.existsSync(dir) || !OWNER_RE.test(String(owner)) || !panes)
    return { ok: false, error: 'Invalid board location.' }
  const clean = {}
  for (const [id, p] of Object.entries(panes)) {
    if (ID_RE.test(id) && p && ID_RE.test(String(p.ws)) && Number.isInteger(p.num)) clean[id] = { ws: p.ws, num: p.num, paneName: p.paneName }
  }
  const base = join(resolve(dir), '.tessel', 'board')
  if (!Object.keys(clean).length && !fs.existsSync(base)) return { ok: true, changed: false }
  fs.mkdirSync(base, { recursive: true })
  const file = join(base, `panes.${owner}.json`)
  let old = null
  try {
    old = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    old = null
  }
  const same = old && JSON.stringify(old.panes) === JSON.stringify(clean)
  if (same && Date.now() - (old.at || 0) < 60000) return { ok: true, changed: false }
  writeAtomic(file, { version: 1, owner, at: Date.now(), panes: clean })
  return { ok: true, changed: !same }
}

function writeAtomic(file, data) {
  writeFileAtomic(file, JSON.stringify(data, null, 2))
}

// tasks: [{ id, title, column, assignee ("#1" or null), since }]
export function publishTeamTasks({ dir, teamId, board, tasks } = {}) {
  const root = teamRoot(dir, teamId, board)
  if (!root || !Array.isArray(tasks)) return { ok: false, error: 'Invalid team location.' }
  // A team's folder is made by its channel; a workspace board's here. A
  // project whose folder is gone (its drive unplugged) has no board to
  // write: said without an error, since the window asks again every second.
  if (board != null) {
    if (!fs.existsSync(dir)) return { ok: false, error: 'The project folder is not there.', missing: true }
    fs.mkdirSync(root, { recursive: true })
  }
  else if (!fs.existsSync(root)) return { ok: true, changed: false }
  const clean = tasks
    .filter((t) => t && ID_RE.test(String(t.id)) && typeof t.title === 'string' && TASK_COLUMNS.includes(t.column))
    .map((t) => ({
      id: t.id,
      title: t.title.slice(0, MAX_TITLE),
      column: t.column,
      assignee: typeof t.assignee === 'string' && validAddress(t.assignee) ? t.assignee : null,
      since: Number.isFinite(t.since) ? t.since : null,
      // Added or renamed by a Live Share guest (its name).
      ...(guestName(t.guest) ? { guest: guestName(t.guest) } : {}),
      // Its words came with a copy of the settings, from that computer.
      ...(guestName(t.copied) ? { copied: guestName(t.copied) } : {}),
      // Orchestration: what it waits for, a decision asked, its report.
      ...orchestration(t)
    }))
  const file = join(root, 'tasks.json')
  let old = null
  try {
    old = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    old = null
  }
  if (old && JSON.stringify(old.tasks) === JSON.stringify(clean)) return { ok: true, changed: false }
  writeAtomic(file, { version: 1, tasks: clean })
  return { ok: true, changed: true }
}

// Cards deleted on the board: gone at once from every copy published for
// the agents in this project (each team's tasks.json and each workspace
// board's), also a board nobody republishes any more (its agents gone), so
// no agent keeps reading a deleted card. Only removes: a published copy
// never adds a card (Tessel's board is the only source).
// -> { ok, changed: number of files rewritten }
export function forgetPublishedTasks({ dir, ids } = {}) {
  if (typeof dir !== 'string' || !isAbsolute(dir) || !Array.isArray(ids)) return { ok: false, error: 'Invalid location.' }
  const gone = new Set(ids.filter((id) => typeof id === 'string' && ID_RE.test(id)))
  let changed = 0
  if (!gone.size) return { ok: true, changed }
  for (const kind of ['team-channel', 'board']) {
    const base = join(resolve(dir), '.tessel', kind)
    let names = []
    try {
      names = fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory() && ID_RE.test(e.name)).map((e) => e.name)
    } catch {
      continue
    }
    for (const name of names) {
      const file = join(base, name, 'tasks.json')
      let data = null
      try {
        data = JSON.parse(fs.readFileSync(file, 'utf8'))
      } catch {
        continue
      }
      if (!data || !Array.isArray(data.tasks) || !data.tasks.some((t) => t && gone.has(t.id))) continue
      try {
        writeAtomic(file, { ...data, tasks: data.tasks.filter((t) => !(t && gone.has(t.id))) })
        changed++
      } catch {
        // Rewritten with the next publish of that board.
      }
    }
  }
  return { ok: true, changed }
}

// A Live Share guest's name as agents read it: plain, short.
// eslint-disable-next-line no-control-regex -- control characters are what it removes
const guestName = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f"]/g, '').trim().slice(0, 40) : '')
function orchestration(t) {
  const out = {}
  const deps = cleanIds(t.deps)
  if (deps && deps.length) out.deps = deps
  const waiting = cleanIds(t.waitingOn)
  if (waiting && waiting.length) out.waitingOn = waiting
  const g = t.gate
  if (g && typeof g.question === 'string' && (g.status === 'pending' || g.status === 'resolved'))
    out.gate = {
      question: g.question.slice(0, 500),
      options: Array.isArray(g.options) ? g.options.filter((o) => typeof o === 'string').slice(0, 6) : [],
      status: g.status,
      ...(g.status === 'resolved' && typeof g.answer === 'string' ? { answer: g.answer.slice(0, 500) } : {}),
      ...(g.status === 'resolved' && guestName(g.answeredBy) ? { answeredBy: guestName(g.answeredBy) } : {})
    }
  const r = t.report
  if (r && (r.outcome === 'succeeded' || r.outcome === 'failed') && typeof r.summary === 'string')
    out.report = {
      outcome: r.outcome,
      summary: r.summary.slice(0, 2000),
      files: Array.isArray(r.files) ? r.files.filter((f) => typeof f === 'string').slice(0, 50) : []
    }
  return out
}

// Validated requests, oldest first (their files stay until
// finishTeamRequests); refused ones are removed at once.
// -> { ok, requests: [{ file, fromId, action: 'add', title, assignee, column }
//                      | { file, fromId, action: 'move', id, column }] ,
//      refused: [{ fromId, error }] }
export function takeTeamRequests({ dir, teamId, board } = {}) {
  const root = teamRoot(dir, teamId, board)
  if (!root) return { ok: false, error: 'Invalid team location.' }
  const folder = join(root, 'requests')
  if (!fs.existsSync(folder)) return { ok: true, requests: [], refused: [] }
  const files = []
  for (const name of fs.readdirSync(folder)) {
    const m = /^([A-Za-z0-9._-]{1,100})__[A-Za-z0-9-]{1,80}\.json$/.exec(name)
    if (!m) continue
    let at = 0
    try {
      at = fs.statSync(join(folder, name)).mtimeMs
    } catch {
      continue
    }
    files.push({ name, fromId: m[1], at })
  }
  files.sort((a, b) => a.at - b.at)
  const requests = []
  const refused = []
  for (const f of files.slice(0, MAX_REQUESTS)) {
    const file = join(folder, f.name)
    let data = null
    let text = ''
    try {
      text = fs.readFileSync(file, 'utf8')
      data = JSON.parse(text.replace(/^\uFEFF/, ''))
    } catch (err) {
      // A locked or temporarily unavailable file must never be consumed as
      // a bad request. Only a successful read can establish invalid JSON.
      if (!(err instanceof SyntaxError)) continue
      // Being written: next round. Still unreadable after 5 s: damaged, so
      // refused and removed (it would block the requests behind it).
      if (Date.now() - f.at < UNREADABLE_AFTER_MS) continue
      try {
        fs.rmSync(file, { force: true })
      } catch {
        continue
      }
      refused.push({ fromId: f.fromId, error: 'the request file could not be read' })
      continue
    }
    // Who sent it: the pane's MAC (teamAuth.js). Orchestration requests must
    // be signed; board requests too from a pane that has a secret. Only an
    // agent started before this version (no secret here) keeps sending
    // unsigned board requests, as before.
    const teamKey = board != null ? `board:${board}` : teamId
    // Its nonce is reserved for this very file (name and content) until the
    // request is finished: read again before that, it is returned again.
    const v = verifyRequest(data, f.fromId, teamKey, Date.now(), { name: f.name, hash: createHash('sha256').update(text).digest('hex') })
    let body = v.body
    if (v.unsigned) {
      if (teamSecretOf(f.fromId) || parseWorkerRequest(data))
        v.error = 'the request is not signed by its pane: restart the agent to update its team tools'
      else body = data
    }
    const req = v.error ? { error: v.error } : parseRequest(body)
    if (!req.error) {
      requests.push({ file: f.name, fromId: f.fromId, ...req })
      continue
    }
    try {
      fs.rmSync(file, { force: true })
    } catch {
      continue // told next round
    }
    refused.push({ fromId: f.fromId, error: req.error })
  }
  return { ok: true, requests, refused }
}

// The requests applied and saved on the board: their files go.
export function finishTeamRequests({ dir, teamId, board, files } = {}) {
  const root = teamRoot(dir, teamId, board)
  if (!root || !Array.isArray(files)) return { ok: false, error: 'Invalid team location.' }
  const removed = [] // gone for sure: they cannot come back
  for (const name of files) {
    if (typeof name !== 'string' || !/^[A-Za-z0-9._-]{1,100}__[A-Za-z0-9-]{1,80}\.json$/.test(name)) continue
    const file = join(root, 'requests', name)
    try {
      fs.rmSync(file, { force: true })
    } catch {
      // removed next round (it is in the ledger: not applied again)
    }
    if (!fs.existsSync(file)) {
      removed.push(name)
      // Applied, saved and gone: its nonce is spent.
      finishRequestFile(board != null ? `board:${board}` : teamId, name)
    }
  }
  return { ok: true, removed }
}

// A round that read these requests was abandoned before applying them:
// their reservations go, the next round reads (and reserves) them again.
export function releaseTeamRequests({ dir, teamId, board, files } = {}) {
  const root = teamRoot(dir, teamId, board)
  if (!root || !Array.isArray(files)) return { ok: false, error: 'Invalid team location.' }
  for (const name of files) if (typeof name === 'string') releaseRequestFile(board != null ? `board:${board}` : teamId, name)
  return { ok: true }
}

// Who is who in a team, for the team tools (group addresses like "@codex"
// or "@idle", team_members): members: { <paneId>: { agent, model, state } }.
// Rewritten only when it changes.
const ROSTER_STATES = ['working', 'idle', 'approval', 'limited']
export function writeRoster({ dir, teamId, members } = {}) {
  const root = teamRoot(dir, teamId)
  if (!root || !members || typeof members !== 'object') return { ok: false, error: 'Invalid team location.' }
  if (!fs.existsSync(root)) return { ok: true, changed: false }
  const clean = {}
  for (const [id, m] of Object.entries(members).slice(0, 40)) {
    if (!ID_RE.test(id) || !m) continue
    clean[id] = {
      agent: typeof m.agent === 'string' && /^[a-z0-9-]{1,30}$/.test(m.agent) ? m.agent : null,
      model: typeof m.model === 'string' ? m.model.slice(0, 60) : null,
      state: ROSTER_STATES.includes(m.state) ? m.state : null
    }
    // At its usage limit: until when (a moment, and the words the team tools
    // say: "until 15:00"), for team_send, team_ask and team_members.
    const until = m.until && typeof m.until === 'object' ? m.until : null
    if (clean[id].state === 'limited' && until) {
      const at = Number.isSafeInteger(until.at) && until.at > 0 ? until.at : null
      const text = typeof until.text === 'string' ? until.text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 80) : ''
      if (at || text) clean[id].until = { at, text }
    }
  }
  const file = join(root, 'roster.json')
  let old = null
  try {
    old = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    old = null
  }
  if (old && JSON.stringify(old.members) === JSON.stringify(clean)) return { ok: true, changed: false }
  writeAtomic(file, { version: 1, at: Date.now(), members: clean })
  return { ok: true, changed: true }
}

// Which panes have their team tools running (the tools say so every 30 s,
// see teamMcp/server.cjs): -> Promise of { ok, alive: { paneId: { at, version } | null },
// seen: { paneId: at | null }, sameLaunch: { paneId: true | false | null } }
// (seen: when its tools last ran, however long ago: an SSH host's agent
// keeps the file once its tools stop; sameLaunch: whether they belong to the
// launch whose token `launches` gives, null when either is not known).
// Read without blocking (only reads, nothing shared): one file per pane,
// read synchronously they held the main process for 586 ms on a busy disk.
export async function toolsAlive({ dir, ids, launches = null } = {}) {
  if (typeof dir !== 'string' || !isAbsolute(dir) || !Array.isArray(ids)) return { ok: false, error: 'Invalid location.' }
  const wanted = ids.slice(0, 200).filter((id) => typeof id === 'string' && ID_RE.test(id))
  const read = async (id) => {
    try {
      return JSON.parse(await fs.promises.readFile(join(resolve(dir), '.tessel', 'agents', `${id}.json`), 'utf8'))
    } catch {
      return null
    }
  }
  const found = await Promise.all(wanted.map(read))
  const alive = {}
  const seen = {}
  const sameLaunch = {}
  wanted.forEach((id, i) => {
    const data = found[i]
    const at = data && Number.isFinite(data.at) ? data.at : null
    alive[id] = at !== null && Date.now() - at < 90000 ? { at, version: data.version || null } : null
    seen[id] = at
    const token = launches && typeof launches === 'object' && typeof launches[id] === 'string' ? launches[id] : ''
    const digest = data && typeof data.launch === 'string' ? data.launch : ''
    sameLaunch[id] = token && digest ? createHash('sha256').update(token).digest('hex').slice(0, 16) === digest : null
  })
  return { ok: true, alive, seen, sameLaunch }
}

// The status of team messages by id, read from the channel's state:
// { <id>: 'pending' | 'inflight' | 'uncertain' | 'delivered' | 'gone' }.
// 'gone': no longer kept, which only happens to delivered (read) messages.
export function messageStatuses({ dir, teamId, ids } = {}) {
  const root = teamRoot(dir, teamId)
  if (!root || !Array.isArray(ids)) return { ok: false, error: 'Invalid team location.' }
  let state = null
  try {
    state = JSON.parse(fs.readFileSync(join(root, 'state.json'), 'utf8'))
  } catch {
    return { ok: false, error: 'The team channel could not be read.' }
  }
  const byId = new Map((Array.isArray(state.messages) ? state.messages : []).map((m) => [m.id, m.status]))
  const statuses = {}
  for (const id of ids.slice(0, 500)) if (typeof id === 'string') statuses[id] = byId.get(id) || 'gone'
  return { ok: true, statuses }
}

// --- Orchestration ---------------------------------------------------------------
// The answer to one request an agent's tool waits for (team_worker_start,
// _read, _stop, ...): <team>/answers/<rid>.json, read and removed by the
// tool. Answers nobody took within 10 minutes are cleaned up here.
const RID_RE = /^r-[A-Za-z0-9_-]{4,60}$/
const ANSWER_KEPT_MS = 10 * 60 * 1000
export function writeTeamAnswer({ dir, teamId, rid, ok, text, toId } = {}) {
  const root = teamRoot(dir, teamId)
  if (!root || typeof rid !== 'string' || !RID_RE.test(rid) || typeof text !== 'string') return { ok: false, error: 'Invalid answer.' }
  // Encrypted and authenticated for the requester only (teamAuth.js).
  const sealed = typeof toId === 'string' && ID_RE.test(toId) ? sealAnswer(toId, rid, { rid, ok: ok !== false, text: text.slice(0, 8000) }) : null
  if (!sealed) return { ok: false, error: 'The requester has no team secret: no answer can be written for it.' }
  if (!fs.existsSync(root)) return { ok: false, error: 'The team channel is not set up.' }
  const folder = join(root, 'answers')
  fs.mkdirSync(folder, { recursive: true })
  try {
    for (const name of fs.readdirSync(folder)) {
      const file = join(folder, name)
      if (Date.now() - fs.statSync(file).mtimeMs > ANSWER_KEPT_MS) fs.rmSync(file, { force: true })
    }
  } catch {
    // cleaned up next time
  }
  writeAtomic(join(folder, `${rid}.json`), { rid, sealed, at: Date.now() })
  return { ok: true }
}

// The team's workers, for team_worker_list: <team>/workers.json. workers:
// [{ id, handle, coordinator, title, card, agent, status, isolation, branch,
// depth, startedAt, heartbeatAt, phase, note }], limits, phases by
// coordinator. Rewritten only when it changes.
const WORKER_STATUSES = ['confirming', 'queued', 'starting', 'running', 'done', 'failed', 'stopped', 'released', 'refused']
export function publishWorkers({ dir, teamId, workers, limits, phases } = {}) {
  const root = teamRoot(dir, teamId)
  if (!root || !Array.isArray(workers)) return { ok: false, error: 'Invalid team location.' }
  if (!fs.existsSync(root)) return { ok: true, changed: false }
  const s = (v, max) => (typeof v === 'string' ? v.slice(0, max) : null)
  const n = (v) => (Number.isFinite(v) ? v : null)
  const clean = workers
    .slice(0, 100)
    .filter((w) => w && ID_RE.test(String(w.id)) && WORKER_STATUSES.includes(w.status))
    .map((w) => ({
      id: w.id,
      handle: typeof w.handle === 'string' && validAddress(w.handle) ? w.handle : null,
      coordinator: typeof w.coordinator === 'string' && validAddress(w.coordinator) ? w.coordinator : null,
      title: s(w.title, MAX_TITLE) || '',
      card: typeof w.card === 'string' && ID_RE.test(w.card) ? w.card : null,
      agent: typeof w.agent === 'string' && /^[a-z0-9-]{1,30}$/.test(w.agent) ? w.agent : null,
      status: w.status,
      isolation: w.isolation === 'project' ? 'project' : 'worktree',
      branch: s(w.branch, 200),
      depth: Number.isInteger(w.depth) ? w.depth : 1,
      startedAt: n(w.startedAt),
      heartbeatAt: n(w.heartbeatAt),
      phase: s(w.phase, 20),
      note: s(w.note, 200)
    }))
  const lim = limits && typeof limits === 'object' ? { maxConcurrent: n(limits.maxConcurrent), maxDepth: n(limits.maxDepth), confirm: !!limits.confirm } : null
  const ph = {}
  for (const [k, v] of Object.entries((phases && typeof phases === 'object' && phases) || {}).slice(0, 40))
    if (validAddress(k) && typeof v === 'string' && /^[a-z]{1,20}$/.test(v)) ph[k] = v
  const file = join(root, 'workers.json')
  let old = null
  try {
    old = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    old = null
  }
  const body = { workers: clean, limits: lim, phases: ph }
  if (old && JSON.stringify({ workers: old.workers, limits: old.limits, phases: old.phases }) === JSON.stringify(body)) return { ok: true, changed: false }
  writeAtomic(file, { version: 1, ...body })
  return { ok: true, changed: true }
}

// Card ids (at most 10, no repeats); null when not valid.
function cleanIds(v) {
  if (v == null) return []
  if (!Array.isArray(v) || v.length > 10 || v.some((x) => typeof x !== 'string' || !ID_RE.test(x))) return null
  return [...new Set(v)]
}

export function parseRequest(data) {
  if (!data || typeof data !== 'object') return { error: 'the request is not readable' }
  // Orchestration: workers started, stopped, read, their reports and
  // heartbeats (src/shared/orchestration.js). Tessel's renderer decides.
  const worker = parseWorkerRequest(data)
  if (worker) return worker
  const column = data.column == null ? null : String(data.column).toLowerCase()
  if (column !== null && !TASK_COLUMNS.includes(column))
    return { error: `unknown column "${data.column}" (use ${TASK_COLUMNS.join(', ')})` }
  if (data.action === 'add') {
    const title = typeof data.title === 'string' ? data.title.replace(/\s+/g, ' ').trim() : ''
    if (!title) return { error: 'a card needs a title' }
    if (title.length > MAX_TITLE) return { error: `the title is too long (at most ${MAX_TITLE} characters)` }
    const assignee = data.assignee == null || data.assignee === '' ? null : String(data.assignee).trim()
    if (assignee !== null && !validAddress(assignee)) return { error: '"assignee" must be a teammate like "Ada"' }
    const deps = cleanIds(data.deps)
    if (deps === null) return { error: '"after" must be up to 10 card ids' }
    return { action: 'add', title, assignee, column: column || 'todo', ...(deps.length ? { deps } : {}) }
  }
  if (data.action === 'report') {
    if (typeof data.id !== 'string' || !ID_RE.test(data.id)) return { error: 'the card id is not valid' }
    const outcome = data.outcome === 'failed' ? 'failed' : data.outcome === 'succeeded' || data.outcome == null ? 'succeeded' : null
    if (!outcome) return { error: 'the outcome must be "succeeded" or "failed"' }
    const summary = typeof data.summary === 'string' ? data.summary.trim() : ''
    if (!summary || summary.length > 2000) return { error: 'a report needs a summary of at most 2000 characters' }
    const files = Array.isArray(data.files) ? data.files.filter((f) => typeof f === 'string' && f.trim() && f.length <= 300).slice(0, 50) : []
    return { action: 'report', id: data.id, outcome, summary, files }
  }
  if (data.action === 'gate') {
    if (typeof data.id !== 'string' || !ID_RE.test(data.id)) return { error: 'the card id is not valid' }
    const question = typeof data.question === 'string' ? data.question.replace(/\s+/g, ' ').trim() : ''
    if (!question || question.length > 500) return { error: 'a decision needs a question of at most 500 characters' }
    const options = Array.isArray(data.options)
      ? data.options.filter((o) => typeof o === 'string' && o.trim() && o.length <= 80).map((o) => o.trim()).slice(0, 6)
      : []
    return { action: 'gate', id: data.id, question, options }
  }
  if (data.action === 'move') {
    if (typeof data.id !== 'string' || !ID_RE.test(data.id)) return { error: 'the card id is not valid' }
    if (!column) return { error: 'say which column to move it to' }
    return { action: 'move', id: data.id, column }
  }
  return { error: 'unknown request' }
}
