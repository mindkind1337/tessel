// The usage of the Claude and Codex accounts signed in on this computer other
// than the selected one (its reading is usagePoller.js's): several accounts
// can work at the same time, in different projects, each with its own limits.
//
// Read only when the Usage menu asks (never on a timer), each account with its
// own login and through the same checks as the selected one's (providerUsage.js
// read, other: true: nothing refreshed, no reset offered). A reading younger
// than 5 minutes is reused; the refresh button reads again. A failed read
// waits (usagePoller.js's back-off) and keeps the last reading, marked stale;
// a 429's Retry-After holds even for the refresh button.
import { MIN_REFETCH_MS, STALE_THRESHOLD_MS, failureBackoffMs } from './usagePoller'

export const OTHER_PROVIDERS = ['claude', 'codex']
// The refresh button pressed again at once does not read again.
export const FORCE_GAP_MS = 10 * 1000
const MAX_ACCOUNTS = 20
// A kept reading is still worth showing, with its age, this long: an account
// not used for a while cannot be read (its login expires), yet its weekly
// limit stands.
export const KEEP_MS = Math.max(STALE_THRESHOLD_MS, 7 * 24 * 60 * 60 * 1000)

const lower = (value) => (typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : null)

// accounts.list() -> the accounts beside each provider's selected one, one row
// per account: a login of the same account (address and organization) as one
// already listed says nothing more.
export function otherAccounts(list, hidden = []) {
  const out = []
  for (const row of list?.ok && Array.isArray(list.providers) ? list.providers : []) {
    if (!row || row.error || !OTHER_PROVIDERS.includes(row.provider) || hidden.includes(row.provider)) continue
    const all = [
      ...(row.system ? [{ ...row.system, id: null }] : []),
      ...(Array.isArray(row.accounts) ? row.accounts : []).filter((a) => typeof a?.id === 'string')
    ]
    const selectedId = row.selectedId ?? null
    const seen = all.filter((a) => a.id === selectedId)
    const rest = all.filter((a) => a.id !== selectedId)
    // The ones that can be read first: a signed-out copy never hides them.
    for (const account of [...rest.filter((a) => a.status === 'ready'), ...rest.filter((a) => a.status !== 'ready')]) {
      const ready = account.status === 'ready'
      // This computer's own sign-in, when there is none.
      if (!ready && account.id === null) continue
      const email = lower(account.email)
      const same = (other) =>
        email && lower(other.email) === email && (!ready || lower(other.organization) === lower(account.organization))
      if (seen.some(same)) continue
      seen.push(account)
      out.push({ provider: row.provider, accountId: account.id, email: account.email || null, label: account.label || null, plan: account.plan || null, ready })
    }
  }
  return out.slice(0, MAX_ACCOUNTS)
}

export function createOtherAccountsUsage({ accounts, read, clock = Date.now } = {}) {
  // provider, account and address -> { reading, readAt, triedAt, streak,
  // retryAtMs, failure, pending }. The address: another sign-in in the same
  // place never shows the one before it.
  const kept = new Map()
  const keyOf = (row) => JSON.stringify([row.provider, row.accountId, lower(row.email)])

  function due(entry, now, force) {
    if (entry.retryAtMs > now) return false
    if (!entry.triedAt) return true
    if (force) return now - entry.triedAt >= FORCE_GAP_MS
    return now - entry.triedAt >= (entry.failure ? failureBackoffMs(entry.streak) : MIN_REFETCH_MS)
  }
  function readOne(row, entry) {
    entry.pending ??= (async () => {
      let result
      try {
        result = await read({ provider: row.provider, accountId: row.accountId, other: true })
      } catch {
        // Its message may carry request details: never kept.
        result = { ok: false, code: 'network' }
      }
      // An account change stopped it: nothing learned, read at the next ask.
      if (result?.code === 'stale') return
      const now = clock()
      entry.triedAt = now
      if (result?.ok) {
        Object.assign(entry, { reading: result, readAt: now, failure: null, streak: 0, retryAtMs: 0 })
        return
      }
      if (result?.code === 'no-usage-limits') entry.reading = null
      entry.streak++
      entry.retryAtMs = Number.isFinite(result?.retryAfterMs) ? now + result.retryAfterMs : 0
      entry.failure = {
        code: typeof result?.code === 'string' ? result.code : 'network',
        expired: result?.expired === true,
        error: typeof result?.error === 'string' ? result.error : null,
        plan: typeof result?.plan === 'string' ? result.plan : null
      }
    })().finally(() => {
      entry.pending = null
    })
    return entry.pending
  }
  function publicRow(row, entry, now) {
    const base = { provider: row.provider, accountId: row.accountId, email: row.email, label: row.label, plan: row.plan }
    if (!row.ready) return { ...base, status: 'signin', windows: [] }
    const reading = entry.reading && now - entry.readAt <= KEEP_MS ? entry.reading : null
    const { failure } = entry
    return {
      ...base,
      plan: reading?.plan || failure?.plan || row.plan,
      status: failure ? (failure.expired ? 'expired' : failure.code === 'auth' || failure.code === 'identity' ? 'signin' : failure.code === 'no-usage-limits' ? 'no-limits' : 'error') : reading ? 'ok' : 'unread',
      ...(failure?.error ? { error: failure.error } : {}),
      windows: reading?.windows || [],
      observedAt: reading ? entry.readAt : null,
      stale: !!(reading && failure)
    }
  }

  return {
    // -> { ok, accounts: [{ provider, accountId, email, label, plan, status,
    // windows, observedAt, stale, error }] }: never a token.
    async list({ force = false, hidden = [] } = {}) {
      const rows = otherAccounts(await accounts.list(), hidden)
      const entries = rows.map((row) => {
        const key = keyOf(row)
        if (!kept.has(key)) kept.set(key, { reading: null, readAt: 0, triedAt: 0, streak: 0, retryAtMs: 0, failure: null, pending: null })
        return kept.get(key)
      })
      const start = clock()
      await Promise.all(rows.map((row, i) => (row.ready && (entries[i].pending || due(entries[i], start, force)) ? readOne(row, entries[i]) : null)))
      const now = clock()
      for (const [key, entry] of kept) if (!entries.includes(entry) && !entry.pending && now - Math.max(entry.readAt, entry.triedAt) > KEEP_MS) kept.delete(key)
      return { ok: true, accounts: rows.map((row, i) => publicRow(row, entries[i], now)) }
    },
    // A sign-in changed: what failed before is tried again at once.
    retry(provider) {
      for (const [key, entry] of kept)
        if (entry.failure && !entry.retryAtMs && (provider === undefined || JSON.parse(key)[0] === provider)) entry.triedAt = 0
    }
  }
}
