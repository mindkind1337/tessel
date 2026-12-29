// @vitest-environment node
// A Claude account Anthropic suspended: read from the failed turn's own words,
// kept per account until a turn is answered, never for another account.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { createAgentStateStore } from '../agentStateStore'
import { createClaudePlanCheck } from '../claudePlanCheck'
import { cleanSubscription, holdOfError, subscriptionState } from '../../shared/claudeSubscription'
import { planInfo, paneWarnText } from '../../renderer/src/claudePlan'
import { createAccountHold, ownHold } from '../../renderer/src/accountHold'

const { accountHoldOf } = createRequire(import.meta.url)('../teamMcp/server.cjs')
const HOLD = "Your account is on hold and can't use Claude Code. View details or appeal: https://claude.ai/restricted"
const T0 = Date.UTC(2026, 11, 29)
let dir
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tessel-hold-'))
})
afterEach(() => {
  if (!path.resolve(dir).startsWith(path.resolve(os.tmpdir()) + path.sep) || !dir.includes('tessel-hold-')) throw new Error('Unsafe fixture path')
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('reading the failure', () => {
  it.each([
    ['account_on_hold', '', 'hold'],
    ['authentication_failed', HOLD, 'hold'],
    ['authentication_failed', 'API Error: 403 Your account is on hold', 'hold'],
    ['invalid_request', 'Your ANTHROPIC_API_KEY belongs to a disabled organization · Update or unset the environment variable', null],
    ['', 'This organization has been disabled.', 'disabled'],
    ['invalid_request', 'API Error: 400 {"type":"error","error":{"message":"This organization has been disabled."}}', 'disabled'],
    ['server_error', 'API Error: 529 Overloaded.', null],
    ['server_error', `The user pasted: ${HOLD}`, null]
  ])('%s / %s', (error, message, hold) => {
    expect(accountHoldOf('claude', { error, last_assistant_message: message })).toEqual(hold ? { hold } : null)
    // A chat reads it the same way.
    expect(holdOfError(error, message)).toBe(hold)
    expect(accountHoldOf('codex', { error, last_assistant_message: message })).toBeNull()
  })
})

it('the pane says it from its failed turn, by a hook or a chat, until a turn is answered', async () => {
  let tick = T0
  const store = createAgentStateStore({ dir: path.join(dir, 'status'), now: () => tick })
  const token = 'execution-token-0123456789'
  try {
    await store.register({ paneId: 'pane-1', provider: 'claude', launchToken: token, startedAt: T0 - 1000 })
    const put = async (event, extra = {}) => {
      tick += 1000
      fs.mkdirSync(path.join(dir, 'status', 'events'), { recursive: true })
      fs.writeFileSync(path.join(dir, 'status', 'events', `${tick}-${event}.json`), JSON.stringify({ v: 1, id: `e-${tick}`, paneId: 'pane-1', provider: 'claude', launchToken: token, sessionId: 'session-1', event, at: tick, source: 'hook', ...extra }))
      return (await store.scan()).states['pane-1']
    }
    expect((await put('StopFailure', { hold: 'hold' })).account).toEqual({ hold: 'hold', at: tick })
    const held = tick
    // Refused: another event, or another word.
    await put('Stop', { hold: 'hold' })
    expect((await put('StopFailure', { hold: 'other' })).account).toEqual({ hold: 'hold', at: held })
    expect((await put('UserPromptSubmit')).account.hold).toBe('hold')
    expect((await put('Stop')).account).toEqual({ hold: null, at: tick })
    tick += 1000
    const chat = await store.recordChatEvent('pane-1', token, 'StopFailure', { sessionId: 'session-1', hold: 'disabled' })
    expect(chat['pane-1'].account).toEqual({ hold: 'disabled', at: tick })
  } finally {
    await store.dispose()
  }
})

describe('kept per account', () => {
  let email
  const make = (onChange = () => {}) => {
    const accounts = {
      list: async () => ({ ok: true, providers: [{ provider: 'claude', system: { status: 'ready', email: 'a@example.invalid' }, accounts: [{ id: 'acc-1', status: 'ready', email }] }] })
    }
    const check = createClaudePlanCheck({ file: path.join(dir, 'claude-plans.json'), accounts, usage: {}, clock: () => T0, onChange })
    const shown = async () => (await check.decorate(await accounts.list())).providers[0]
    return { check, shown }
  }
  it('marks that account only, over a restart, until a newer answer', async () => {
    email = 'b@example.invalid'
    const onChange = vi.fn()
    const first = make(onChange)
    expect(await first.check.mark('acc-1', { kind: null, at: T0 - 9000 })).toEqual({ ok: true, changed: false })
    await first.check.mark('acc-1', { kind: 'hold', at: T0 - 5000 })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(fs.readFileSync(path.join(dir, 'claude-plans.json'), 'utf8')).not.toContain('example.invalid')
    const again = make()
    let row = await again.shown()
    expect(row.accounts[0].subscription).toEqual({ hold: { kind: 'hold', at: T0 - 5000 } })
    expect(row.system.subscription).toBeUndefined()
    // Another account signed in there since.
    email = 'c@example.invalid'
    expect((await again.shown()).accounts[0].subscription).toBeUndefined()
    email = 'b@example.invalid'
    await again.check.mark('acc-1', { kind: null, at: T0 - 4000 })
    // The old report read again (another pane's state after a restart).
    await again.check.mark('acc-1', { kind: 'hold', at: T0 - 5000 })
    row = await make().shown()
    expect(row.accounts[0].subscription).toBeUndefined()
  })
  it('refuses a bad report', async () => {
    email = 'b@example.invalid'
    const { check } = make()
    expect((await check.mark('../x', { kind: 'hold', at: T0 })).ok).toBe(false)
    expect((await check.mark('acc-1', { kind: 'x', at: T0 })).ok).toBe(false)
    expect((await check.mark('acc-1', { kind: 'hold', at: T0 + 1e9 })).ok).toBe(false)
    expect((await check.mark('gone', { kind: 'hold', at: T0 })).ok).toBe(false)
  })
})

it('is shown before the plan, which is kept', () => {
  const max = { organization_type: 'claude_max', subscription_status: 'active', checkedAt: T0 }
  const sub = cleanSubscription({ ...max, hold: { kind: 'hold', at: T0 } })
  expect(subscriptionState(sub, T0)).toMatchObject({ plan: 'Max', warn: 'hold', attention: true })
  expect(planInfo(sub).short).toBe('Account suspended')
  expect(paneWarnText(planInfo(sub))).toContain('https://claude.ai/restricted')
  expect(cleanSubscription(max).hold).toBeUndefined()
  expect(planInfo({ hold: { kind: 'disabled', at: T0 } }).short).toBe('Organization disabled')
})

it('the window marks a known account once, announces a fresh report once, and leaves a host pane its own', () => {
  const nodes = { a: { id: 'a', accountId: 'acc-1' }, b: { id: 'b', accountId: 'acc-1' }, r: { id: 'r', remoteHostId: 'h1' }, old: { id: 'old', accountId: null } }
  const mark = vi.fn()
  const announce = vi.fn()
  const follow = createAccountHold({ findLeaf: (id) => nodes[id] || null, mark, announce, now: () => T0 })
  const state = (hold, at) => ({ provider: 'claude', launchToken: 't', account: { hold, at } })
  const all = { a: state('hold', T0), b: state('hold', T0), r: state('hold', T0), old: state('hold', T0 - 1e7), gone: state('hold', T0), x: { provider: 'codex' } }
  follow(all)
  follow(all)
  expect(mark.mock.calls).toEqual([['acc-1', { kind: 'hold', at: T0 }], ['acc-1', { kind: 'hold', at: T0 }], [null, { kind: 'hold', at: T0 - 1e7 }]])
  expect(announce.mock.calls.map(([node]) => node.id)).toEqual(['a', 'r'])
  expect(ownHold(nodes.r, all.r)).toEqual({ hold: { kind: 'hold', at: T0 } })
  expect(ownHold(nodes.a, all.a)).toBeNull()
  follow({ a: state(null, T0 + 1) })
  expect(mark).toHaveBeenLastCalledWith('acc-1', { kind: null, at: T0 + 1 })
})
