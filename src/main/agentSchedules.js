// The tasks an agent set for itself for later ("every 30 minutes", "in 10
// minutes"), read from its own conversation file, never written:
//   Claude Code  CronCreate / CronDelete / CronList (its scheduled tasks and
//                /loop with an interval) and ScheduleWakeup (a /loop that
//                paces itself), with their results;
//   Antigravity  its `schedule` tool (a timer, or a cron expression) and
//                manage_task's kill.
// They belong to the conversation: Claude Code restores its scheduled tasks
// on --resume, never a wakeup (https://code.claude.com/docs/en/scheduled-tasks,
// https://antigravity.google/docs/commands/schedule).
// foldSchedule() takes a file's lines in order; what it knows is kept with how
// far the file was read, so only what was added is read again.
import fs from 'fs'
import { join } from 'path'
import { claudeTranscriptIn } from './agentModel'
import { nextOccurrenceAfter } from '../shared/automations'

export const SCHEDULE_AGENTS = ['claude', 'antigravity']
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const HOST_ID = /^ssh-[\w-]{1,60}$/
const CLAUDE_TOOLS = new Set(['CronCreate', 'CronDelete', 'CronList', 'ScheduleWakeup'])
const CLAUDE_LINE = /CronCreate|CronDelete|CronList|ScheduleWakeup|scheduled_task_fire/
const AGY_LINE = /"name":\s*"(?:schedule|manage_task)"|Tool is running as a background task/
const MAX_JOBS = 50
const MAX_TEXT = 300
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
// A timer shorter than this is the agent waiting for something, not a task.
const MIN_TIMER_MS = MINUTE
// Kept this long after its time: the agent runs it once it is free.
const LATE_MS = 5 * MINUTE

const line1 = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT) : '')
const cronText = (v) => (typeof v === 'string' && /^[\d*/,\-A-Za-z? ]{9,100}$/.test(v.trim()) ? v.trim() : null)
const newState = () => ({ jobs: new Map(), wakeup: null, pending: new Map() })

function setJob(state, job) {
  state.jobs.set(job.id, job)
  if (state.jobs.size > MAX_JOBS) state.jobs.delete(state.jobs.keys().next().value)
}

function claudeResult(state, call, b, result, at) {
  const text = typeof b.content === 'string' ? b.content : Array.isArray(b.content) ? b.content.map((x) => (x && x.text) || '').join('\n') : ''
  const r = result && typeof result === 'object' ? result : {}
  if (call.name === 'CronCreate') {
    const id = typeof r.id === 'string' ? r.id : (/\b([0-9a-f]{8})\b/.exec(text) || [])[1]
    const cron = cronText(call.input.cron)
    if (!id || !cron) return
    const recurring = typeof r.recurring === 'boolean' ? r.recurring : call.input.recurring !== false
    const days = Number((/expires? after (\d{1,3}) days?/i.exec(text) || [])[1]) || 30
    setJob(state, { id, kind: 'cron', cron, recurring, text: line1(call.input.prompt), createdAt: at, expiresAt: recurring ? at + days * DAY : null })
  } else if (call.name === 'CronDelete') {
    state.jobs.delete(String(r.id || call.input.id || ''))
  } else if (call.name === 'CronList' && Array.isArray(r.jobs)) {
    // What Claude Code itself says is scheduled: the others are gone.
    const kept = new Map(state.jobs)
    state.jobs.clear()
    for (const j of r.jobs.slice(0, MAX_JOBS)) {
      const cron = j && cronText(j.cron)
      if (!cron || typeof j.id !== 'string') continue
      setJob(state, kept.get(j.id) || { id: j.id, kind: 'cron', cron, recurring: j.recurring !== false, text: line1(j.prompt), createdAt: at, expiresAt: null })
    }
  } else if (call.name === 'ScheduleWakeup') {
    if (call.input.stop === true) state.wakeup = null
    else {
      const s = Number(call.input.delaySeconds)
      if (Number.isFinite(s)) state.wakeup = { id: 'wakeup', kind: 'timer', at: at + Math.min(3600, Math.max(60, s)) * 1000, text: line1(call.input.reason) || line1(call.input.prompt), createdAt: at }
    }
  }
}

function foldClaude(state, line) {
  if (!CLAUDE_LINE.test(line) && ![...state.pending.keys()].some((id) => line.includes(id))) return
  const o = parse(line)
  if (!o || o.isSidechain) return
  const at = Date.parse(o.timestamp)
  if (!Number.isFinite(at)) return
  if (o.type === 'system' && o.subtype === 'scheduled_task_fire') {
    const job = state.jobs.get(String(o.taskId || ''))
    if (job && !job.recurring) state.jobs.delete(job.id)
    return
  }
  const content = o.message && o.message.content
  if (!Array.isArray(content)) return
  for (const b of content) {
    if (!b || typeof b !== 'object') continue
    if (o.type === 'assistant' && b.type === 'tool_use' && CLAUDE_TOOLS.has(b.name) && typeof b.id === 'string') {
      state.pending.set(b.id, { name: b.name, input: b.input && typeof b.input === 'object' ? b.input : {} })
      if (state.pending.size > MAX_JOBS) state.pending.delete(state.pending.keys().next().value)
    } else if (o.type === 'user' && b.type === 'tool_result' && state.pending.has(b.tool_use_id)) {
      const call = state.pending.get(b.tool_use_id)
      state.pending.delete(b.tool_use_id)
      if (b.is_error !== true) claudeResult(state, call, b, o.toolUseResult, at)
    }
  }
}

// Its short transcript has each argument as JSON text ("\"kill\"", "600").
function agyArg(v) {
  if (typeof v !== 'string') return v
  try {
    return JSON.parse(v)
  } catch {
    return v
  }
}
function foldAgy(state, line) {
  if (!AGY_LINE.test(line)) return
  const o = parse(line)
  const at = o ? Date.parse(o.created_at) : NaN
  if (!Number.isFinite(at)) return
  for (const c of Array.isArray(o.tool_calls) ? o.tool_calls : []) {
    const a = (c && c.args) || {}
    if (c && c.name === 'manage_task') {
      if (/^(kill|cancel|stop)$/i.test(String(agyArg(a.Action)))) state.jobs.delete(String(agyArg(a.TaskId)))
    } else if (c && c.name === 'schedule') {
      const text = line1(String(agyArg(a.Prompt) ?? ''))
      const cron = cronText(agyArg(a.CronExpression))
      const s = Number(agyArg(a.DurationSeconds))
      if (cron) state.pending.set(text, { kind: 'cron', cron, recurring: Number(agyArg(a.MaxIterations)) !== 1, text, createdAt: at, expiresAt: null })
      else if (Number.isFinite(s) && s * 1000 >= MIN_TIMER_MS) state.pending.set(text, { kind: 'timer', at: at + s * 1000, text, createdAt: at })
      if (state.pending.size > MAX_JOBS) state.pending.delete(state.pending.keys().next().value)
    }
  }
  // "...task id: <conversation>/task-12\nTask Description: Timer: 10m, Prompt: <text>"
  const said = typeof o.content === 'string' && /task id: (\S{1,120})\s+Task Description: ([^\n]*Prompt: ([^\n]*))?/.exec(o.content)
  if (!said || !said[3]) return
  const start = said[3].replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
  for (const [text, job] of state.pending) {
    if (!text || !(start.startsWith(text) || text.startsWith(start))) continue
    state.pending.delete(text)
    setJob(state, { ...job, id: said[1] })
    return
  }
}

function parse(line) {
  try {
    const o = JSON.parse(line)
    return o && typeof o === 'object' ? o : null
  } catch {
    return null
  }
}

export function foldSchedule(state, agent, lines) {
  const s = state || newState()
  const fold = agent === 'claude' ? foldClaude : foldAgy
  for (const line of lines) if (line) fold(s, line)
  return s
}

// Does the hour (or the day) of this cron matter? "*/30 * * * *" does not: it
// means the same in every time zone.
export const hourMatters = (cron) => cron.split(/\s+/)[1] !== '*'

// What is still to come -> [{ id, kind, cron?, recurring, text, createdAt,
// nextAt }], the soonest first. nextAt null: not known here (hostTime: the
// cron is in the time zone of an SSH host, which Tessel does not know).
export function upcoming(state, { now = Date.now(), hostTime = false } = {}) {
  const out = []
  const jobs = [...((state && state.jobs.values()) || []), ...(state && state.wakeup ? [state.wakeup] : [])]
  for (const j of jobs) {
    if (j.kind === 'timer') {
      if (now <= j.at + LATE_MS) out.push({ id: j.id, kind: 'timer', recurring: false, text: j.text, createdAt: j.createdAt, nextAt: j.at })
      continue
    }
    if (j.expiresAt && now > j.expiresAt) continue
    let nextAt
    try {
      nextAt = nextOccurrenceAfter(j.cron, 0, j.recurring ? now : j.createdAt)
    } catch {
      continue
    }
    // Only once: over when its time passed (in any time zone, on a host).
    if (!j.recurring && now > nextAt + (hostTime ? DAY : LATE_MS)) continue
    out.push({ id: j.id, kind: 'cron', cron: j.cron, recurring: j.recurring, text: j.text, createdAt: j.createdAt, nextAt: hostTime && hourMatters(j.cron) ? null : nextAt })
  }
  return out.sort((a, b) => (a.nextAt ?? Infinity) - (b.nextAt ?? Infinity))
}

// --- This computer's files ----------------------------------------------------------
// Read in the session list's own process (sessionListWorker.js).
const CHUNK = 4 * 1024 * 1024
const FIRST_BYTES = 64 * 1024 * 1024 // of a file first seen: its end
const MAX_FILES = 200
const files = new Map() // file -> { size, rest, state }

function readAdded(file, agent, firstBytes) {
  let e = files.get(file)
  const fd = fs.openSync(file, 'r')
  try {
    const size = fs.fstatSync(fd).size
    if (e && size < e.size) e = null // rewritten
    if (!e) e = { size: Math.max(0, size - firstBytes), rest: Buffer.alloc(0), state: newState(), cut: size > firstBytes }
    const buf = Buffer.alloc(Math.min(CHUNK, Math.max(1, size - e.size)))
    while (e.size < size) {
      const n = fs.readSync(fd, buf, 0, Math.min(buf.length, size - e.size), e.size)
      if (!n) break
      e.size += n
      takeBytes(e, agent, buf.subarray(0, n))
    }
  } finally {
    fs.closeSync(fd)
  }
  files.delete(file)
  files.set(file, e)
  if (files.size > MAX_FILES) files.delete(files.keys().next().value)
  return e.state
}
// Whole lines only: the unended one waits for its end.
function takeBytes(e, agent, data) {
  const all = e.rest.length ? Buffer.concat([e.rest, data]) : data
  const nl = all.lastIndexOf(10)
  if (nl < 0) {
    e.rest = Buffer.from(all)
    return
  }
  const lines = all.toString('utf8', 0, nl).split('\n')
  if (e.cut) lines.shift()
  e.cut = false
  e.rest = Buffer.from(all.subarray(nl + 1))
  foldSchedule(e.state, agent, lines)
}

// agentSchedules('claude', <session id>, <Claude folder>) or
// agentSchedules('antigravity', <conversation id>, <.gemini folder>)
export function agentSchedules(agent, sessionId, dir, { now = Date.now(), firstBytes = FIRST_BYTES } = {}) {
  if (!SCHEDULE_AGENTS.includes(agent) || !ID.test(String(sessionId)) || !dir) return []
  const file = agent === 'claude' ? claudeTranscriptIn(dir, sessionId) : join(dir, 'antigravity-cli', 'brain', sessionId, '.system_generated', 'logs', 'transcript.jsonl')
  if (!file || !fs.existsSync(file)) return []
  return upcoming(readAdded(file, agent, firstBytes), { now })
}

// --- An SSH host's (Claude Code) ------------------------------------------------------
// Over its connection, never a sign-in: the end of the conversation once, then
// what was added, at most every minGapMs.
export function createRemoteSchedules({ readAgentFile, now = Date.now, minGapMs = 25000, tailBytes = 1024 * 1024, maxFiles = 100 } = {}) {
  const convs = new Map()
  async function refresh(e, hostId, id) {
    const ask = async (offset) => {
      const r = await readAgentFile(hostId, { agent: 'claude', id, offset, cap: tailBytes }).catch(() => null)
      return r && r.ok && Buffer.isBuffer(r.data) && Number.isSafeInteger(r.size) ? r : null
    }
    let r = await ask(e.known ? e.size : null)
    if (!r) return
    if (e.known && (r.size < e.size || r.size - e.size > tailBytes)) {
      if (r.size < e.size) e.state = newState()
      e.known = false
      r = await ask(null)
      if (!r) return
    }
    if (!e.known) {
      e.rest = Buffer.alloc(0)
      e.cut = r.data.length < r.size
      e.known = true
    }
    e.size = r.size
    takeBytes(e, 'claude', r.data)
  }
  return {
    async schedules({ hostId, agent, sessionId } = {}) {
      if (agent !== 'claude' || typeof hostId !== 'string' || !HOST_ID.test(hostId) || !ID.test(String(sessionId))) return []
      const key = `${hostId}\n${sessionId}`
      let e = convs.get(key)
      if (!e) {
        e = { size: 0, rest: Buffer.alloc(0), state: newState(), known: false, cut: false, at: 0, pending: null }
        convs.set(key, e)
        if (convs.size > maxFiles) convs.delete(convs.keys().next().value)
      }
      if (!e.pending && now() - e.at >= minGapMs)
        e.pending = refresh(e, hostId, sessionId).finally(() => {
          e.at = now()
          e.pending = null
        })
      if (e.pending) await e.pending
      return upcoming(e.state, { now: now(), hostTime: true })
    }
  }
}

export function _clearSchedulesForTest() {
  files.clear()
}
