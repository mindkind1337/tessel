import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import { join } from 'path'
import { foldSchedule, upcoming, agentSchedules, createRemoteSchedules, _clearSchedulesForTest } from '../agentSchedules'

const T0 = Date.parse('2026-10-06T05:00:00Z')
const HOUR = 3600000
const iso = (ms) => new Date(ms).toISOString()
let n = 0
// A tool call and its answer, as Claude Code writes them (2.1.289).
function call(name, input, result, { at = T0, text = '', error = false } = {}) {
  const id = `toolu_${++n}`
  return [
    JSON.stringify({ type: 'assistant', timestamp: iso(at), message: { content: [{ type: 'tool_use', id, name, input }] } }),
    JSON.stringify({ type: 'user', timestamp: iso(at), toolUseResult: result, message: { content: [{ type: 'tool_result', tool_use_id: id, content: text, ...(error ? { is_error: true } : {}) }] } })
  ]
}
const create = (id, cron, recurring = true, opts = {}) => call('CronCreate', { cron, recurring, prompt: `Task ${id}\nmore` }, { id, humanSchedule: 'x', recurring, durable: false }, { text: `Scheduled recurring job ${id}. Auto-expires after 7 days.`, ...opts })
const claude = (lines, opts) => upcoming(foldSchedule(null, 'claude', lines), { now: T0 + 60000, ...opts })

describe("Claude Code's scheduled tasks", () => {
  it('created, with its next time', () => {
    const [job] = claude(create('aaaaaaaa', '*/30 * * * *'))
    expect(job).toMatchObject({ id: 'aaaaaaaa', recurring: true, cron: '*/30 * * * *', text: 'Task aaaaaaaa more' })
    expect(job.nextAt).toBe(T0 + 30 * 60000)
  })
  it('gone once deleted, expired, or missing from its own list', () => {
    const two = [...create('aaaaaaaa', '*/30 * * * *'), ...create('bbbbbbbb', '5 * * * *')]
    expect(claude([...two, ...call('CronDelete', { id: 'aaaaaaaa' }, { id: 'aaaaaaaa' })]).map((j) => j.id)).toEqual(['bbbbbbbb'])
    expect(claude([...two, ...call('CronList', {}, { jobs: [{ id: 'bbbbbbbb', cron: '5 * * * *', recurring: true, prompt: 'x' }] })]).map((j) => j.id)).toEqual(['bbbbbbbb'])
    expect(claude([...two, ...call('CronList', {}, { jobs: [] })])).toEqual([])
    expect(claude(two, { now: T0 + 8 * 24 * HOUR })).toEqual([])
  })
  it('one that runs once is over when it ran, or when its time passed', () => {
    const at = new Date(T0 + 2 * HOUR)
    const once = create('cccccccc', `${at.getMinutes()} ${at.getHours()} ${at.getDate()} ${at.getMonth() + 1} *`, false)
    expect(claude(once)[0]).toMatchObject({ recurring: false, nextAt: at.getTime() })
    expect(claude([...once, JSON.stringify({ type: 'system', subtype: 'scheduled_task_fire', timestamp: iso(T0 + HOUR), taskId: 'cccccccc' })])).toEqual([])
    expect(claude(once, { now: T0 + 3 * HOUR })).toEqual([])
  })
  it('a call that failed, a sub-agent, or a file that only talks about it: nothing', () => {
    expect(claude(call('CronCreate', { cron: '* * * * *', prompt: 'x' }, 'Error', { error: true, text: 'deadbeef' }))).toEqual([])
    expect(claude([JSON.stringify({ type: 'user', timestamp: iso(T0), message: { content: 'CronCreate {"id":"aaaaaaaa"}' } }), 'CronCreate not json'])).toEqual([])
    expect(claude(create('aaaaaaaa', '* * * * *').map((l) => l.replace('{"type"', '{"isSidechain":true,"type"')))).toEqual([])
  })
  it('a loop that paces itself: its latest wakeup, until it is stopped or passed', () => {
    const wake = (s, reason) => call('ScheduleWakeup', { delaySeconds: s, reason, prompt: '/loop x' }, {})
    expect(claude([...wake(300, 'first'), ...wake(1800, 'watching CI')])).toEqual([{ id: 'wakeup', kind: 'timer', recurring: false, text: 'watching CI', createdAt: T0, nextAt: T0 + 1800000 }])
    expect(claude([...wake(1800, 'x'), ...call('ScheduleWakeup', { stop: true }, {})])).toEqual([])
    expect(claude(wake(300, 'x'), { now: T0 + HOUR })).toEqual([])
  })
})

describe("Antigravity's schedule tool", () => {
  const ask = (args, at = T0) => JSON.stringify({ type: 'PLANNER_RESPONSE', created_at: iso(at), tool_calls: [{ name: 'schedule', args }] })
  const said = (id, text) => JSON.stringify({ type: 'GENERIC', created_at: iso(T0), content: `Tool is running as a background task with task id: conv/${id}\nTask Description: Timer: 10m, Prompt: ${text}\nTask logs` })
  const agy = (lines, now = T0 + 1000) => upcoming(foldSchedule(null, 'antigravity', lines), { now })
  it('a timer, in both ways it writes its arguments; killed', () => {
    const lines = [ask({ DurationSeconds: '"600"', Prompt: '"Check clippy."' }), said('task-1', 'Check clippy.')]
    expect(agy(lines)).toMatchObject([{ id: 'conv/task-1', kind: 'timer', text: 'Check clippy.', nextAt: T0 + 600000 }])
    expect(agy([ask({ DurationSeconds: 600, Prompt: 'Check clippy.' }), said('task-1', 'Check clippy.')])).toHaveLength(1)
    const kill = JSON.stringify({ created_at: iso(T0), tool_calls: [{ name: 'manage_task', args: { Action: '"kill"', TaskId: '"conv/task-1"' } }] })
    expect(agy([...lines, kill])).toEqual([])
    expect(agy(lines, T0 + HOUR)).toEqual([])
  })
  it('a few seconds of waiting is no task; a cron one repeats', () => {
    expect(agy([ask({ DurationSeconds: '5', Prompt: '"x"' }), said('task-1', 'x')])).toEqual([])
    expect(agy([ask({ CronExpression: '"*/30 * * * *"', Prompt: '"Sweep"' }), said('task-2', 'Sweep')])).toMatchObject([{ recurring: true, nextAt: T0 + 1800000 }])
  })
})

describe('reading the files', () => {
  const ID = '0a0a1327-5bdb-46b0-92d1-f558d2887e28'
  let dir
  let file
  beforeEach(() => {
    _clearSchedulesForTest()
    dir = fs.mkdtempSync(join(os.tmpdir(), 'tessel-schedules-'))
    fs.mkdirSync(join(dir, 'projects', 'p'), { recursive: true })
    file = join(dir, 'projects', 'p', `${ID}.jsonl`)
  })
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))
  const read = (opts) => agentSchedules('claude', ID, dir, { now: T0 + 60000, ...opts }).map((j) => j.id)

  it('only what was added, a line cut in two included', () => {
    const a = `${create('aaaaaaaa', '*/30 * * * *').join('\n')}\n`
    fs.writeFileSync(file, a.slice(0, a.length - 40))
    expect(read()).toEqual([])
    fs.appendFileSync(file, a.slice(a.length - 40))
    expect(read()).toEqual(['aaaaaaaa'])
    fs.appendFileSync(file, `${call('CronDelete', { id: 'aaaaaaaa' }, { id: 'aaaaaaaa' }).join('\n')}\n`)
    expect(read()).toEqual([])
    fs.writeFileSync(file, `${create('bbbbbbbb', '*/30 * * * *').join('\n')}\n`)
    expect(read()).toEqual(['bbbbbbbb'])
  })
  it('refuses what is no conversation id or no agent it knows', () => {
    expect(agentSchedules('claude', '../../x', dir)).toEqual([])
    expect(agentSchedules('codex', ID, dir)).toEqual([])
  })
  it("a host's: its end once, then what was added; hours are in the host's time", async () => {
    let text = `${'x'.repeat(200)}\n${[...create('aaaaaaaa', '*/30 * * * *'), ...create('dddddddd', '0 9 * * *')].join('\n')}\n`
    const asked = []
    let clock = T0 + 60000
    const readAgentFile = async (_h, { offset, cap }) => {
      asked.push(offset)
      const all = Buffer.from(text)
      return { ok: true, size: all.length, data: offset === null ? all.subarray(Math.max(0, all.length - cap)) : all.subarray(offset, offset + cap) }
    }
    const r = createRemoteSchedules({ readAgentFile, now: () => clock, tailBytes: 1500 })
    const q = { hostId: 'ssh-a', agent: 'claude', sessionId: ID }
    const first = await r.schedules(q)
    expect(first.map((j) => [j.id, j.nextAt === null])).toEqual([['aaaaaaaa', false], ['dddddddd', true]])
    await r.schedules(q)
    expect(asked).toEqual([null]) // too soon
    text += `${call('CronDelete', { id: 'dddddddd' }, { id: 'dddddddd' }).join('\n')}\n`
    clock += 30000
    expect((await r.schedules(q)).map((j) => j.id)).toEqual(['aaaaaaaa'])
    expect(asked[1]).toBeGreaterThan(0)
    expect(await r.schedules({ ...q, hostId: '-oProxyCommand=x' })).toEqual([])
  })
})
