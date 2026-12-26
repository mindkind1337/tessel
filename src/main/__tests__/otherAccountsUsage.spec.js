// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { createOtherAccountsUsage, otherAccounts, KEEP_MS } from '../otherAccountsUsage'

const account = (id, email, extra = {}) => ({ id, email, label: email, organization: 'Org', plan: null, status: 'ready', ...extra })
const listed = (claude, codex) => ({
  ok: true,
  providers: [
    { provider: 'claude', selectedId: null, system: account(null, 'me@a.test'), accounts: [], ...claude },
    { provider: 'codex', selectedId: null, system: account(null, 'me@a.test'), accounts: [], ...codex }
  ]
})
const names = (rows) => rows.map((r) => `${r.provider}:${r.accountId}`)

describe('the accounts beside the selected one', () => {
  it('lists each once: not the selected one, nor another login of an account already there', () => {
    const list = listed({
      accounts: [account('work', 'work@a.test'), account('copy', 'ME@a.test'), account('out', 'me@a.test', { status: 'missing', organization: null }), account('team', 'me@a.test', { organization: 'Team' })]
    })
    expect(names(otherAccounts(list))).toEqual(['claude:work', 'claude:team'])
    expect(otherAccounts(list, ['claude'])).toEqual([])
  })
  it("a signed-out copy does not hide the account's working login; no system sign-in is no account", () => {
    const list = listed({
      selectedId: 'work',
      system: account(null, null, { status: 'missing' }),
      accounts: [account('work', 'work@a.test'), account('old', 'b@a.test', { status: 'missing' }), account('new', 'b@a.test')]
    })
    expect(names(otherAccounts(list))).toEqual(['claude:new'])
  })
})

describe('their usage', () => {
  const windows = [{ label: 'Weekly', usedPct: 40, resetsAt: null }]
  function setup() {
    const state = { now: 1_000_000, list: listed({ accounts: [account('work', 'work@a.test')] }) }
    const read = vi.fn(async () => ({ ok: true, plan: 'Pro', windows }))
    const service = createOtherAccountsUsage({ accounts: { list: async () => state.list }, read, clock: () => state.now })
    return { state, read, list: async (q) => (await service.list(q)).accounts, service }
  }
  it('is read with that account, reused for 5 minutes, and read again by the refresh button', async () => {
    const { state, read, list } = setup()
    expect(await list()).toEqual([expect.objectContaining({ accountId: 'work', status: 'ok', plan: 'Pro', windows, stale: false, observedAt: state.now })])
    expect(read).toHaveBeenCalledExactlyOnceWith({ provider: 'claude', accountId: 'work', other: true })
    state.now += 60_000
    await list()
    expect(read).toHaveBeenCalledTimes(1)
    await list({ force: true })
    expect(read).toHaveBeenCalledTimes(2)
    state.now += 5 * 60_000
    await list()
    expect(read).toHaveBeenCalledTimes(3)
  })
  it('keeps the last reading through an expired sign-in, not past a week', async () => {
    const { state, read, list } = setup()
    await list()
    const at = state.now
    read.mockResolvedValue({ ok: false, code: 'auth', expired: true, error: 'Expired' })
    state.now += 6 * 60_000
    expect(await list()).toEqual([expect.objectContaining({ status: 'expired', windows, stale: true, observedAt: at, error: 'Expired' })])
    state.now = at + KEEP_MS + 1
    expect((await list())[0]).toMatchObject({ status: 'expired', windows: [], observedAt: null })
  })
  it("respects a 429's Retry-After even for the refresh button", async () => {
    const { state, read, list } = setup()
    read.mockResolvedValue({ ok: false, code: 'rate-limited', retryAfterMs: 600_000 })
    await list()
    state.now += 300_000
    await list({ force: true })
    expect(read).toHaveBeenCalledTimes(1)
    state.now += 300_001
    await list()
    expect(read).toHaveBeenCalledTimes(2)
  })
  it('shares a read in progress, never shows a thrown error, and does not read a signed-out account', async () => {
    const { state, read, list } = setup()
    read.mockRejectedValue(new Error('Bearer fixture-secret'))
    const both = await Promise.all([list(), list()])
    expect(read).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(both)).not.toContain('fixture-secret')
    expect(both[0][0].status).toBe('error')
    state.list = listed({ accounts: [account('gone', 'gone@a.test', { status: 'missing' })] })
    expect(await list({ force: true })).toEqual([expect.objectContaining({ accountId: 'gone', status: 'signin' })])
    expect(read).toHaveBeenCalledTimes(1)
  })
  it('never shows a reading for someone else signed in at the same place', async () => {
    const { state, read, list } = setup()
    await list()
    read.mockResolvedValue({ ok: false, code: 'network' })
    state.list = listed({ accounts: [account('work', 'other@a.test')] })
    expect((await list())[0]).toMatchObject({ email: 'other@a.test', windows: [] })
  })
})
