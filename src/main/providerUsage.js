// Independent implementation informed by stablyai/orca's rate-limits clients
// (MIT, Lovecast Inc., 2026). These first-party OAuth endpoints are an Orca
// implementation contract, not a documented public API. No OAuth refresh, credential
// writes or automatic redemption retries; background reads come only from
// usagePoller.js (every 15 min at most while the window is in use).
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { t } from './i18n'
import { retryAfterMs } from './usagePoller'
import { planDisplayName, subscriptionFields } from '../shared/claudeSubscription'

const ENDPOINTS = Object.freeze({
  codex: 'https://chatgpt.com/backend-api/wham/usage',
  credits: 'https://chatgpt.com/backend-api/wham/rate-limit-reset-credits',
  consume: 'https://chatgpt.com/backend-api/wham/rate-limit-reset-credits/consume',
  claude: 'https://api.anthropic.com/api/oauth/usage',
  // The account's subscription now (claudePlanCheck.js): its plan, whether
  // it is paid, a trial. Read with the same login as its usage.
  profile: 'https://api.anthropic.com/api/oauth/profile'
})
const AUTH_LIMIT = 1024 * 1024
// A Claude account's .claude.json carries the system's whole projects list,
// several MB for some people: only its profile is read from it.
const CONFIG_LIMIT = 16 * 1024 * 1024
const RESPONSE_LIMIT = 256 * 1024
// A refusal's answer is read only to tell its kind (permission_error).
const REFUSAL_LIMIT = 16 * 1024
const TICKET_TTL = 5 * 60 * 1000
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const finite = (value) => typeof value === 'number' && Number.isFinite(value)
const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const fold = (value) => (process.platform === 'win32' ? value.toLowerCase() : value)
class UsageError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}
const fail = (code, message) => {
  throw new UsageError(code, message)
}
const stale = () =>
  fail('stale', t('main.usage.accountChanged', 'The selected account or login changed. Refresh usage and confirm again.'))
const identity = (value) => ({
  account: text(value?.accountUuid ?? value?.accountId ?? value?.account),
  email: text(value?.emailAddress ?? value?.email)?.toLowerCase() || null,
  organization: text(
    value?.organizationUuid ?? value?.organizationId ?? value?.orgId ?? value?.organization
  )
})
function matches(expected, current) {
  return (
    !['account', 'email', 'organization'].some(
      (key) => expected[key] && current[key] && expected[key] !== current[key]
    ) &&
    !!(
      (expected.account && expected.account === current.account) ||
      (expected.email && expected.email === current.email)
    ) &&
    (!expected.organization || expected.organization === current.organization)
  )
}
function parse(raw, kind = 'auth') {
  try {
    const value = JSON.parse(raw)
    if (object(value)) return value
  } catch {
    /* Never expose JSON/token text. */
  }
  fail(
    kind,
    kind === 'auth'
      ? t('main.usage.loginUnsafe', 'The selected login could not be read safely.')
      : t('main.usage.unsupportedResponse', 'The usage service returned an unsupported response.')
  )
}
function timestamp(value, secondsOnly = false) {
  if (value === null || value === undefined || value === '') return null
  let number =
    typeof value === 'string' && value.trim() && Number.isFinite(Number(value))
      ? Number(value)
      : value
  if (finite(number)) number *= secondsOnly || number < 10_000_000_000 ? 1000 : 1
  else if (!secondsOnly && typeof value === 'string') number = Date.parse(value)
  return finite(number) && number > 0 && number <= 8.64e15 ? number : null
}
// The plan the service names (free, plus, pro, team…, or a newer tier such
// as "pro_20x"): any short plain name, shown as it is (the window formats it).
function plan(value) {
  const normalized = text(value)?.toLowerCase()
  return normalized && /^[a-z0-9][a-z0-9 _.-]{0,39}$/.test(normalized) ? normalized : undefined
}
// Claude's plan, from the two fields Claude Code keeps beside its login
// (.credentials.json claudeAiOauth.subscriptionType and rateLimitTier, e.g.
// "max" and "default_claude_max_20x"): "Max 20x", "Pro". Nothing else of that
// file is looked at here, and neither value is ever logged.
const CLAUDE_PLANS = { free: 'Free', pro: 'Pro', max: 'Max', team: 'Team', enterprise: 'Enterprise' }
export function claudePlanLabel(subscriptionType, rateLimitTier) {
  const name = CLAUDE_PLANS[text(subscriptionType)?.toLowerCase()]
  if (!name) return undefined
  const tier = typeof rateLimitTier === 'string' ? /(?:^|_)max_(\d{1,3})x(?:_|$)/i.exec(rateLimitTier) : null
  return name === 'Max' && tier ? `Max ${Number(tier[1])}x` : name
}
function window(label, used, reset, secondsOnly = false) {
  return finite(used)
    ? { label, usedPct: Math.min(100, Math.max(0, used)), resetsAt: timestamp(reset, secondsOnly) }
    : null
}
function codexWindows(data) {
  const windows = []
  for (const [index, raw] of [
    data.rate_limit?.primary_window,
    data.rate_limit?.secondary_window
  ].entries()) {
    if (!object(raw)) continue
    const seconds = raw.limit_window_seconds
    const label =
      finite(seconds) && seconds > 0
        ? Math.abs(seconds - 18000) <= 60
          ? '5-hour'
          : Math.abs(seconds - 604800) <= 60
            ? 'Weekly'
            : `${Math.ceil(seconds / 60)} min`
        : index === 0
          ? 'Primary window'
          : 'Secondary window'
    const mapped = window(label, raw.used_percent, raw.reset_at, true)
    if (mapped) windows.push(mapped)
  }
  return windows
}
// Provider text shown as is (a model name, a lock reason, a category): one
// line, no control characters, bounded.
function shortText(value, max) {
  const clean = text(value)
    ?.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return clean ? (clean.length > max ? `${clean.slice(0, max - 1)}…` : clean) : null
}
const percent = (value) => (finite(value) ? Math.min(100, Math.max(0, value)) : null)
// A Claude window, with Anthropic's lock reason when it gives one.
function claudeWindow(label, raw) {
  if (!object(raw)) return null
  const mapped = window(label, raw.utilization ?? raw.used_percentage, raw.resets_at)
  const locked = mapped && shortText(raw.locked_reason, 200)
  if (locked) mapped.lockedReason = locked
  return mapped
}
// limits[]: the per-model weekly limits (kind "weekly_scoped"), keyed by the
// lower-case model name. Unscoped or malformed entries are ignored; one marked
// not active is still shown (its usage and reset are real; Fable's is).
function scopedWeekly(limits) {
  const models = new Map()
  if (!Array.isArray(limits)) return models
  for (const entry of limits.slice(0, 50)) {
    if (!object(entry)) continue
    const kind = typeof entry.kind === 'string' ? entry.kind.toLowerCase() : ''
    if (!/^(weekly|seven_day)_?scoped$/.test(kind)) continue
    const name = shortText(entry.scope?.model?.display_name, 40)
    if (!name || models.has(name.toLowerCase())) continue
    const mapped = window(`${name} weekly`, entry.percent, entry.resets_at)
    if (mapped) models.set(name.toLowerCase(), mapped)
  }
  return models
}
function claudeWindows(data) {
  const windows = []
  for (const [key, label] of [
    ['five_hour', '5-hour'],
    ['seven_day', 'Weekly']
  ]) {
    const mapped = claudeWindow(label, data[key])
    if (mapped) windows.push(mapped)
  }
  // limits[] wins over the older seven_day_<model> objects for the same model.
  const models = scopedWeekly(data.limits)
  for (const [model, key, label] of [
    ['sonnet', 'seven_day_sonnet', 'Sonnet weekly'],
    ['opus', 'seven_day_opus', 'Opus weekly'],
    ['fable', null, 'Fable weekly']
  ]) {
    const scoped = models.get(model)
    models.delete(model)
    const mapped =
      scoped ||
      claudeWindow(
        label,
        key ? data[key] : (data.fable_weekly ?? data.fable_seven_day ?? data.seven_day_fable)
      )
    if (mapped) windows.push(mapped)
  }
  windows.push(...models.values())
  return windows
}
// seven_day_breakdown: this week's share by category, as Anthropic names them.
function claudeBreakdown(data) {
  const raw = data.seven_day_breakdown
  if (!object(raw) || !Array.isArray(raw.rows)) return null
  const rows = []
  for (const row of raw.rows.slice(0, 20)) {
    const label = shortText(row?.display_name, 60)
    const pct = percent(row?.percent)
    if (label && pct !== null) rows.push({ label, pct })
  }
  return rows.length ? { asOf: timestamp(raw.as_of), rows } : null
}
// Paid extra usage. extra_usage is the source: it says plainly whether it is
// on and whether the spend limit is reached. spend{} carries the same money in
// a newer form and is read only when extra_usage is missing. Amounts are in
// minor units (cents for 2 decimal places).
function claudeExtraUsage(data) {
  const currency = (value) =>
    typeof value === 'string' && /^[A-Za-z]{3}$/.test(value.trim()) ? value.trim().toUpperCase() : null
  const places = (value) => (Number.isInteger(value) && value >= 0 && value <= 4 ? value : 2)
  const amount = (value) => (finite(value) && value >= 0 && value < 1e15 ? value : null)
  let result = null
  const extra = data.extra_usage
  if (object(extra)) {
    if (extra.is_enabled !== true) return null
    result = {
      currency: currency(extra.currency),
      decimals: places(extra.decimal_places),
      used: amount(extra.used_credits),
      limit: amount(extra.monthly_limit),
      pct: percent(extra.utilization),
      limitReached: extra.spend_limit_reached === true
    }
  } else if (object(data.spend)) {
    const spend = data.spend
    if (spend.enabled !== true) return null
    const used = object(spend.used) ? spend.used : {}
    const limit = object(spend.limit) ? spend.limit : {}
    result = {
      currency: currency(used.currency ?? limit.currency),
      decimals: places(used.exponent ?? limit.exponent),
      used: amount(used.amount_minor),
      limit: amount(limit.amount_minor),
      pct: percent(spend.percent),
      limitReached: false
    }
  } else return null
  if (result.used === null) return null
  if (result.pct === null && result.limit)
    result.pct = percent((result.used / result.limit) * 100)
  return result
}
function credits(data, now) {
  if (!object(data)) return null
  const rows = Array.isArray(data.credits) ? data.credits : null
  const available =
    data.available_count ??
    (rows ? rows.filter((row) => text(row?.status)?.toLowerCase() === 'available').length : null)
  if (!Number.isSafeInteger(available) || available < 0) return null
  const expiries = (rows || [])
    .filter((row) => text(row?.status)?.toLowerCase() === 'available')
    .map((row) => timestamp(row?.expires_at))
    .filter((at) => at !== null)
  const nextExpiresAt = expiries.length ? Math.min(...expiries) : null
  return {
    availableCount: available,
    nextExpiresAt,
    eligible: available > 0 && (nextExpiresAt === null || nextExpiresAt > now)
  }
}

async function inspect(file) {
  const absolute = path.resolve(file)
  let current = path.parse(absolute).root
  const parts = path.relative(current, absolute).split(path.sep).filter(Boolean)
  let stat
  for (let index = 0; index < parts.length; index++) {
    current = path.join(current, parts[index])
    stat = await fs.lstat(current)
    if (
      stat.isSymbolicLink() ||
      (index === parts.length - 1 ? !stat.isFile() || stat.nlink > 1 : !stat.isDirectory())
    )
      throw new Error('Unsafe auth path') // i18n-ignore internal: callers show a fixed message
  }
  if (fold(await fs.realpath(absolute)) !== fold(absolute)) throw new Error('Unsafe auth path') // i18n-ignore internal
  return stat
}
export async function boundedCredentialRead(file, limit = AUTH_LIMIT) {
  const max = finite(limit) && limit > 0 ? limit : AUTH_LIMIT
  const before = await inspect(file)
  if (before.size > max) throw new Error('Auth size limit') // i18n-ignore internal
  const handle = await fs.open(file, 'r')
  try {
    const opened = await handle.stat()
    if (opened.ino !== before.ino || opened.dev !== before.dev || !opened.isFile())
      throw new Error('Auth changed') // i18n-ignore internal
    // One byte more than the file had: a file that grew since is refused below.
    const buffer = Buffer.alloc(before.size + 1)
    let length = 0
    while (length < buffer.length) {
      const result = await handle.read(buffer, length, buffer.length - length, length)
      if (!result.bytesRead) break
      length += result.bytesRead
    }
    const after = await inspect(file)
    if (
      length > before.size ||
      after.ino !== before.ino ||
      after.dev !== before.dev ||
      after.size !== before.size ||
      after.mtimeMs !== before.mtimeMs
    )
      throw new Error('Auth changed') // i18n-ignore internal
    return buffer.subarray(0, length).toString('utf8')
  } finally {
    await handle.close()
  }
}

export { inspect as inspectCredentialPath }

// Dotted field names of a JSON value (arrays as name[]), bounded; values are
// never included.
export function fieldNames(value, prefix = '', out = new Set(), depth = 0) {
  if (out.size >= 200 || depth > 5 || !value || typeof value !== 'object') return [...out]
  if (Array.isArray(value)) {
    if (value.length) fieldNames(value[0], `${prefix}[]`, out, depth + 1)
    return [...out]
  }
  for (const key of Object.keys(value).slice(0, 100)) {
    const name = prefix ? `${prefix}.${key}` : key
    out.add(name.replace(/[^\w.[\]-]/g, '?').slice(0, 120))
    fieldNames(value[key], name, out, depth + 1)
  }
  return [...out]
}

export function createProviderUsage({
  accounts,
  home = os.homedir(),
  env = process.env,
  request = globalThis.fetch,
  readFile = boundedCredentialRead,
  clock = Date.now,
  history,
  log,
  timeoutMs = 10000,
  // claudePlanCheck.js: the plan Anthropic reported for a Claude account
  // (accountId -> "Ultra", "Free"... or undefined), which wins over its
  // login file's; and the account whose usage was refused with no usage
  // limits for it (its plan is checked again).
  livePlan = null,
  onNoSubscription = null
} = {}) {
  let loggedClaudeShape = false
  const generation = { codex: 0, claude: 0 }
  const readSequence = { codex: 0, claude: 0 }
  const tickets = new Map()
  const redeeming = new Map()
  const controllers = new Map()
  const timeout = finite(timeoutMs) ? Math.max(1, Math.min(30000, timeoutMs)) : 10000
  function validate(provider, accountId) {
    if (!['codex', 'claude'].includes(provider))
      fail('validation', t('main.usage.noLiveUsage', 'This provider does not support live usage.'))
    if (
      accountId !== null &&
      (typeof accountId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(accountId))
    )
      fail('validation', t('main.usage.chooseAccount', 'Choose an explicit account before reading usage.'))
  }
  // anyAccount: a Claude account's subscription is checked for each account,
  // not only the one new sessions use (its usage is).
  async function scope(provider, accountId, { anyAccount = false } = {}) {
    validate(provider, accountId)
    const epoch = generation[provider]
    const state = await accounts.list()
    const row = state?.providers?.find((item) => item.provider === provider)
    if (
      !state?.ok ||
      !row ||
      row.error ||
      (!anyAccount && row.selectedId !== accountId) ||
      state.jobs?.some((job) => job.provider === provider && job.state === 'running')
    )
      stale()
    const account =
      accountId === null ? row.system : row.accounts?.find((item) => item.id === accountId)
    if (!account || account.status !== 'ready')
      fail('auth', t('main.usage.noVerifiedLogin', 'The selected account has no verified OAuth login. Check AI provider accounts.'))
    const resolved = accounts.usageScope
      ? await accounts.usageScope(provider, accountId)
      : await accounts.sessionEnv(provider, accountId)
    if (!resolved?.ok || resolved.accountId !== accountId || epoch !== generation[provider]) stale()
    const effective = { ...env, ...resolved.env }
    const directory =
      provider === 'codex'
        ? effective.CODEX_HOME || path.join(home, '.codex')
        : effective.CLAUDE_CONFIG_DIR || path.join(home, '.claude')
    if (typeof directory !== 'string' || !path.isAbsolute(directory))
      fail('auth', t('main.usage.loginLocation', 'The selected login location is unavailable.'))
    const authPath = path.join(
      path.resolve(directory),
      provider === 'codex' ? 'auth.json' : '.credentials.json'
    )
    const configPath = effective.CLAUDE_CONFIG_DIR
      ? path.join(directory, '.claude.json')
      : path.join(home, '.claude.json')
    return {
      provider,
      accountId,
      anyAccount,
      epoch,
      authPath,
      configPath,
      expectedIdentity: resolved.expectedIdentity,
      accountLabel:
        text(account.label) || (accountId === null ? 'System default' : 'Saved account'),
      plan: plan(account.plan)
    }
  }
  async function localRead(file, limit = AUTH_LIMIT) {
    let raw
    try {
      raw = await readFile(file, limit)
    } catch {
      fail('auth', t('main.usage.loginUnsafe', 'The selected login could not be read safely.'))
    }
    if (!(typeof raw === 'string' || Buffer.isBuffer(raw)) || Buffer.byteLength(raw) > limit)
      fail('auth', t('main.usage.loginUnsafe', 'The selected login could not be read safely.'))
    return String(raw)
  }
  async function auth(snapshot) {
    const raw = await localRead(snapshot.authPath)
    const parsed = parse(raw)
    const accessToken =
      snapshot.provider === 'codex'
        ? parsed.tokens?.access_token
        : parsed.claudeAiOauth?.accessToken
    if (typeof accessToken !== 'string' || !/^[\x21-\x7e]{1,16384}$/.test(accessToken))
      fail(
        'auth',
        t('main.usage.noToken', 'The selected account has no usable OAuth token. Sign in again with the provider CLI.')
      )
    // Tessel never refreshes a token: Claude Code does, in the account's own folder.
    const expiresAt = snapshot.provider === 'claude' ? Number(parsed.claudeAiOauth?.expiresAt) : NaN
    if (Number.isFinite(expiresAt) && expiresAt > 0 && expiresAt <= clock()) {
      const error = new UsageError('auth', t('main.usage.claudeExpired', 'This Claude sign-in has expired. Start Claude on this account to refresh it.'))
      error.expired = true
      throw error
    }
    let who = null
    if (snapshot.provider === 'claude' && snapshot.accountId !== null) {
      const expected = identity(snapshot.expectedIdentity)
      who = identity(parse(await localRead(snapshot.configPath, CONFIG_LIMIT)).oauthAccount)
      const tokenIdentity = identity(parsed.claudeAiOauth)
      const tokenConflict = ['account', 'email', 'organization'].some(
        (key) =>
          tokenIdentity[key] &&
          ((who[key] && tokenIdentity[key] !== who[key]) ||
            (expected[key] && tokenIdentity[key] !== expected[key]))
      )
      if (!matches(expected, who) || tokenConflict)
        fail(
          'identity',
          t('main.usage.claudeMismatch', 'Claude runtime authentication does not match this selected account. Select the account again before refreshing usage.')
        )
    }
    const headers =
      snapshot.provider === 'codex'
        ? {
            Authorization: `Bearer ${accessToken}`,
            'User-Agent': 'codex-cli',
            'OpenAI-Beta': 'codex-1',
            originator: 'Codex Desktop'
          }
        : {
            Authorization: `Bearer ${accessToken}`,
            'anthropic-beta': 'oauth-2025-04-20',
            'User-Agent': 'claude-code/2.1.0'
          }
    if (snapshot.provider === 'codex' && parsed.tokens?.account_id !== undefined) {
      const id = parsed.tokens.account_id
      if (typeof id !== 'string' || !/^[\x21-\x7e]{1,256}$/.test(id))
        fail('auth', t('main.usage.invalidIdentity', 'The selected login has an invalid account identity.'))
      headers['ChatGPT-Account-Id'] = id
    }
    return {
      headers,
      fingerprint: createHash('sha256').update(raw).update(JSON.stringify(who)).digest('hex'),
      plan:
        snapshot.provider === 'claude'
          ? claudePlanLabel(parsed.claudeAiOauth?.subscriptionType, parsed.claudeAiOauth?.rateLimitTier)
          : undefined
    }
  }
  async function stable(snapshot, fingerprint) {
    const current = await scope(snapshot.provider, snapshot.accountId, { anyAccount: !!snapshot.anyAccount })
    if (
      current.epoch !== snapshot.epoch ||
      fold(current.authPath) !== fold(snapshot.authPath) ||
      current.configPath !== snapshot.configPath
    )
      stale()
    const login = await auth(current)
    if (login.fingerprint !== fingerprint || current.epoch !== generation[current.provider]) stale()
    return login
  }
  // The kind of a refusal ({ error: { type } }), its answer read up to a few
  // KB and dropped; null when it does not say.
  async function refusalType(response) {
    const reader = response.body?.getReader()
    if (!reader) return null
    const chunks = []
    let length = 0
    try {
      while (length <= REFUSAL_LIMIT) {
        const item = await reader.read()
        if (item.done) break
        length += item.value.byteLength
        chunks.push(Buffer.from(item.value))
      }
      if (length > REFUSAL_LIMIT) return null
      const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      const type = value?.error?.type
      return typeof type === 'string' && /^[a-z_]{1,40}$/.test(type) ? type : null
    } catch {
      return null
    } finally {
      await reader.cancel().catch(() => {})
    }
  }
  async function network(snapshot, url, headers, body, post = false) {
    if (generation[snapshot.provider] !== snapshot.epoch) stale()
    const controller = new AbortController()
    controllers.set(controller, { provider: snapshot.provider, post })
    let timer
    try {
      const work = (async () => {
        const response = await request(url, {
          method: post ? 'POST' : 'GET',
          headers: { ...headers, ...(post ? { 'Content-Type': 'application/json' } : {}) },
          ...(post ? { body: JSON.stringify(body) } : {}),
          redirect: 'error',
          signal: controller.signal
        })
        if (controller.signal.aborted) {
          await response.body?.cancel().catch(() => {})
          fail('timeout', t('main.usage.timedOut', 'The usage request timed out.'))
        }
        if (
          response.redirected ||
          (response.url && response.url !== url) ||
          (response.status >= 300 && response.status < 400)
        ) {
          await response.body?.cancel().catch(() => {})
          fail('redirect', t('main.usage.endpointRedirected', 'The usage endpoint redirected; the request was refused.'))
        }
        // Claude's usage refused with a permission_error: Anthropic gives this
        // account no usage limits (a canceled Max is a free account; a login
        // without that permission says the same). Said as that, not as a
        // sign-in problem, and its plan is checked again (claudePlanCheck.js
        // says whether it has a subscription). Only the error's type is read
        // from the answer.
        if (response.status === 403 && url === ENDPOINTS.claude && (await refusalType(response)) === 'permission_error')
          fail('no-usage-limits', t('main.usage.noUsageLimits', 'Anthropic gives no usage limits for this Claude account.'))
        if (!response.ok) {
          await response.body?.cancel().catch(() => {})
          // 429: the service says when to come back; automatic refresh waits for it.
          if (response.status === 429) {
            const error = new UsageError(
              'rate-limited',
              t('main.usage.rateLimited', 'The usage service is limiting requests. Tessel will try again later.')
            )
            error.retryAfterMs = retryAfterMs(response.headers, clock())
            throw error
          }
          fail(
            response.status === 401 || response.status === 403 ? 'auth' : 'upstream',
            response.status === 401 || response.status === 403
              ? t('main.usage.accessRefused', 'Usage access was refused. Sign in again with the provider CLI; no token was refreshed.')
              : t('main.usage.serviceUnavailable', 'The usage service is unavailable. Try again later.')
          )
        }
        if (Number(response.headers?.get('content-length')) > RESPONSE_LIMIT) {
          await response.body?.cancel().catch(() => {})
          fail('response', t('main.usage.tooLarge', 'The usage response exceeded its size limit.'))
        }
        const reader = response.body?.getReader()
        if (!reader) fail('response', t('main.usage.emptyResponse', 'The usage service returned an empty response.'))
        const chunks = []
        let length = 0
        try {
          while (true) {
            const item = await reader.read()
            if (item.done) break
            length += item.value.byteLength
            if (length > RESPONSE_LIMIT)
              fail('response', t('main.usage.tooLarge', 'The usage response exceeded its size limit.'))
            chunks.push(Buffer.from(item.value))
          }
          return parse(Buffer.concat(chunks).toString('utf8'), 'response')
        } finally {
          await reader.cancel().catch(() => {})
        }
      })()
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort()
          reject(new UsageError('timeout', t('main.usage.timedOut', 'The usage request timed out.')))
        }, timeout)
      })
      return await Promise.race([work, deadline])
    } finally {
      clearTimeout(timer)
      controllers.delete(controller)
    }
  }
  const errorResult = (error, extra = {}) => ({
    ok: false,
    ...extra,
    code: error instanceof UsageError ? error.code : 'network',
    error: error instanceof UsageError ? error.message : t('main.usage.requestFailed', 'The usage request could not be completed.'),
    ...(error instanceof UsageError && Number.isFinite(error.retryAfterMs)
      ? { retryAfterMs: error.retryAfterMs }
      : {})
  })
  // The plan Anthropic reported for this Claude account (claudePlanCheck.js),
  // when it was checked: a short name, never more.
  function reportedPlan(accountId) {
    try {
      const value = livePlan?.(accountId)
      return planDisplayName(value) || undefined
    } catch {
      return undefined
    }
  }
  function mint(snapshot, fingerprint, credit, windows) {
    if (redeeming.has(`${snapshot.provider}:${snapshot.accountId}`)) return null
    for (const [key, value] of tickets) {
      if (value.expiresAt <= clock()) tickets.delete(key)
      else if (value.snapshot.provider === snapshot.provider && !value.promise) {
        if (
          value.snapshot.accountId === snapshot.accountId &&
          value.snapshot.epoch === snapshot.epoch &&
          value.fingerprint === fingerprint
        )
          return key
        tickets.delete(key)
      }
    }
    if (tickets.size >= 32) return null
    const resetToken = randomBytes(24).toString('hex')
    tickets.set(resetToken, {
      snapshot: { ...snapshot },
      fingerprint,
      credits: credit,
      windows,
      expiresAt: clock() + TICKET_TTL,
      requestId: randomUUID(),
      promise: null
    })
    return resetToken
  }
  async function redeem(ticket) {
    let sent = false
    let before = ticket.credits?.availableCount ?? null
    let after = null
    const at = clock()
    const { snapshot } = ticket
    const audit = (outcome, extra = {}) =>
      history?.record({
        id: ticket.requestId,
        at,
        provider: snapshot.provider,
        accountId: snapshot.accountId,
        accountLabel: snapshot.accountLabel,
        windows: ticket.windows,
        creditsBefore: before,
        creditsAfter: after,
        outcome,
        ...(outcome !== 'pending' ? { completedAt: clock() } : {}),
        ...extra
      })
    const finish = (result) => {
      try {
        audit(
          {
            reset: 'reset',
            nothingToReset: 'nothing_to_reset',
            noCredit: 'no_credit',
            alreadyRedeemed: 'already_redeemed'
          }[result.outcome] || 'error',
          { uncertain: result.uncertain, code: result.code }
        )
      } catch {
        result.historyError = t('main.reset.notSaved', 'The reset result could not be saved to local history.')
        try {
          log?.warn(
            'reset',
            'Could not save reset result; do not retry the reset to repair history.'
          )
        } catch {
          /* best effort */
        }
      }
      return result
    }
    try {
      // Write ahead: a crash after the POST leaves a visible uncertain attempt.
      // Refuse consumption if its audit cannot be saved.
      try {
        audit('pending')
      } catch {
        fail('history', t('main.reset.historyNotSaved', 'Could not save reset history. No reset was sent.'))
      }
      if (ticket.expiresAt <= clock() || snapshot.epoch !== generation[snapshot.provider]) stale()
      const login = await stable(snapshot, ticket.fingerprint)
      const available = credits(await network(snapshot, ENDPOINTS.credits, login.headers), clock())
      if (!available)
        fail(
          'response',
          t('main.reset.availabilityUnverified', 'Reset availability could not be verified. Refresh usage before trying again.')
        )
      before = available.availableCount
      if (!available.eligible) {
        after = before
        return finish({
          ok: true,
          provider: snapshot.provider,
          accountId: snapshot.accountId,
          outcome: 'noCredit'
        })
      }
      const latest = await stable(snapshot, ticket.fingerprint)
      if (ticket.expiresAt <= clock()) stale()
      sent = true
      const data = await network(
        snapshot,
        ENDPOINTS.consume,
        latest.headers,
        { redeem_request_id: ticket.requestId },
        true
      )
      const outcomes = {
        reset: 'reset',
        nothing_to_reset: 'nothingToReset',
        no_credit: 'noCredit',
        already_redeemed: 'alreadyRedeemed'
      }
      if (!Object.hasOwn(outcomes, data.code))
        fail('response', t('main.reset.unknownOutcome', 'The reset service returned an unknown outcome.'))
      await stable(snapshot, ticket.fingerprint)
      if (history) {
        // Optional observation after the explicit reset. Never infer before - 1.
        try {
          const current = await network(snapshot, ENDPOINTS.credits, latest.headers)
          await stable(snapshot, ticket.fingerprint)
          after = credits(current, clock())?.availableCount ?? null
        } catch {
          /* result is known; a missing after-reading must not change it */
        }
      }
      return finish({
        ok: true,
        provider: snapshot.provider,
        accountId: snapshot.accountId,
        outcome: outcomes[data.code]
      })
    } catch (error) {
      return finish(
        sent
          ? {
              ok: false,
              provider: snapshot.provider,
              accountId: snapshot.accountId,
              uncertain: true,
              error: t(
                'main.reset.mayHaveApplied', 'The reset may have been applied to the confirmed account. Refresh usage before taking any further action.'
              )
            }
          : errorResult(error, { provider: snapshot.provider, accountId: snapshot.accountId })
      )
    }
  }
  return {
    // Explicit opening/refresh only. Orca exposes credit status, granted and
    // expiry dates; these are not a dated redemption ledger.
    async creditHistory({ provider, accountId } = {}) {
      try {
        if (provider !== 'codex') fail('validation', t('main.usage.creditsCodexOnly', 'Credit history is available for Codex only.'))
        const snapshot = await scope(provider, accountId)
        const login = await auth(snapshot)
        const data = await network(snapshot, ENDPOINTS.credits, login.headers)
        await stable(snapshot, login.fingerprint)
        if (!Array.isArray(data.credits))
          return { ok: true, provider, accountId, available: false, entries: [] }
        const entries = data.credits.slice(0, 500).map((row) => ({
          status: ['available', 'consumed', 'redeemed', 'used', 'expired'].includes(
            text(row?.status)?.toLowerCase()
          )
            ? row.status.trim().toLowerCase()
            : 'unknown',
          grantedAt: timestamp(row?.granted_at),
          expiresAt: timestamp(row?.expires_at)
        }))
        return {
          ok: true,
          provider,
          accountId,
          available: true,
          observedAt: clock(),
          entries,
          truncated: data.credits.length > entries.length
        }
      } catch (error) {
        return errorResult(error)
      }
    },
    // other: an account beside the selected one (otherAccountsUsage.js): its
    // limits only, no reset offered, and the selected one's read goes on.
    async read({ provider, accountId, other = false } = {}) {
      let knownPlan
      try {
        validate(provider, accountId)
        const sequence = other ? 0 : ++readSequence[provider]
        const snapshot = await scope(provider, accountId, { anyAccount: other })
        const login = await auth(snapshot)
        knownPlan = provider === 'claude' ? reportedPlan(accountId) || login.plan || snapshot.plan : undefined
        const data = await network(snapshot, ENDPOINTS[provider], login.headers)
        // Once per run: the NAMES of the fields Claude's usage answer has
        // (never values), to learn whether it tells about limit resets.
        if (provider === 'claude' && !loggedClaudeShape && log) {
          loggedClaudeShape = true
          log.info('usage', `claude usage fields: ${fieldNames(data).join(', ')}`) // i18n-ignore
        }
        const windows = provider === 'codex' ? codexWindows(data) : claudeWindows(data)
        if (!windows.length && !(provider === 'codex' && typeof data.plan_type === 'string'))
          fail('response', t('main.usage.noRecognizedWindows', 'The usage service returned no recognized usage windows.'))
        let resetCredits = null
        let resetCreditsError = null
        if (provider === 'codex' && !other) {
          resetCredits = credits(data.rate_limit_reset_credits, clock())
          if (
            !resetCredits ||
            (resetCredits.availableCount > 0 && resetCredits.nextExpiresAt === null)
          ) {
            try {
              const fresh = credits(
                await network(snapshot, ENDPOINTS.credits, login.headers),
                clock()
              )
              if (!fresh) throw new Error('Invalid credit response') // i18n-ignore caught below
              resetCredits = fresh
            } catch {
              resetCreditsError =
                t('main.reset.creditsNotRefreshed', 'Reset credit availability could not be refreshed. Refresh usage before resetting.')
            }
          }
        }
        await stable(snapshot, login.fingerprint)
        if (!other && sequence !== readSequence[provider]) stale()
        const result = {
          ok: true,
          provider,
          accountId,
          source: 'live',
          observedAt: clock(),
          windows
        }
        const selectedPlan =
          provider === 'claude' ? reportedPlan(accountId) || login.plan || snapshot.plan : plan(data.plan_type) || snapshot.plan
        if (selectedPlan) result.plan = selectedPlan
        if (provider === 'claude') {
          const breakdown = claudeBreakdown(data)
          if (breakdown) result.breakdown = breakdown
          const extraUsage = claudeExtraUsage(data)
          if (extraUsage) result.extraUsage = extraUsage
        }
        if (resetCreditsError) result.resetCreditsError = resetCreditsError
        if (provider === 'codex' && resetCredits) {
          const resetToken =
            resetCredits.eligible && !resetCreditsError
              ? mint(snapshot, login.fingerprint, resetCredits, windows)
              : null
          result.resetCredits = { ...resetCredits, eligible: resetCredits.eligible && !!resetToken }
          if (resetToken) result.resetToken = resetToken
        }
        return result
      } catch (error) {
        if (provider === 'claude' && error instanceof UsageError && error.code === 'no-usage-limits') {
          try {
            onNoSubscription?.(accountId)
          } catch {
            /* its plan is checked later then */
          }
        }
        const result = errorResult(error, {
          provider: ['codex', 'claude'].includes(provider) ? provider : null,
          accountId: typeof accountId === 'string' ? accountId : null,
          ...(other && error?.expired ? { expired: true } : {})
        })
        // Its plan is known from its login even when its usage is not.
        return knownPlan && result && typeof result === 'object' ? { ...result, plan: knownPlan } : result
      }
    },
    async redeemReset({ provider, accountId, resetToken, confirmed } = {}) {
      try {
        validate(provider, accountId)
        if (provider !== 'codex' || confirmed !== true)
          fail('confirmation', t('main.reset.confirmFirst', 'Confirm a Codex reset before consuming a reset credit.'))
        const ticket = typeof resetToken === 'string' ? tickets.get(resetToken) : null
        if (
          !ticket ||
          ticket.snapshot.provider !== provider ||
          ticket.snapshot.accountId !== accountId ||
          ticket.snapshot.epoch !== generation[provider] ||
          ticket.expiresAt <= clock()
        )
          stale()
        if (!ticket.promise) {
          const key = `${provider}:${accountId}`
          if (redeeming.has(key))
            fail('busy', t('main.reset.busy', 'A reset for this account is already in progress. Wait for its result.'))
          redeeming.set(key, ticket)
          ticket.promise = redeem(ticket).finally(() => {
            if (redeeming.get(key) === ticket) redeeming.delete(key)
          })
        }
        return await ticket.promise
      } catch (error) {
        const result = errorResult(error)
        if (['codex', 'claude'].includes(provider)) {
          try {
            history?.record({
              id: randomUUID(),
              at: clock(),
              completedAt: clock(),
              provider,
              accountId,
              accountLabel: accountId === null ? 'System default' : 'Unverified account',
              outcome: 'error',
              code: result.code
            })
          } catch {
            result.historyError = t('main.reset.notSaved', 'The reset result could not be saved to local history.')
          }
        }
        return result
      }
    },
    // A Claude account's subscription now (claudePlanCheck.js): its OAuth
    // profile read with its login, through the same checks as a usage read
    // (never refreshed: an expired login says so, code 'auth', expired), for
    // any account, not only the selected one. Only the kept fields leave here
    // (claudeSubscription.js), and who: whoOf(the account's email) (the
    // caller's keyed hash), to tell a later sign-in to another account in
    // the same folder; null without whoOf. The email itself never leaves.
    async claudeProfile({ accountId = null, whoOf = null } = {}) {
      try {
        const snapshot = await scope('claude', accountId, { anyAccount: true })
        const login = await auth(snapshot)
        const data = await network(snapshot, ENDPOINTS.profile, login.headers)
        const subscription = subscriptionFields(data)
        if (!subscription) fail('response', t('main.usage.unsupportedResponse', 'The usage service returned an unsupported response.'))
        await stable(snapshot, login.fingerprint)
        const email = text(data.account?.email ?? data.account?.email_address)?.toLowerCase()
        let who = null
        try {
          who = email && typeof whoOf === 'function' ? whoOf(email) || null : null
        } catch {
          who = null
        }
        return { ok: true, accountId, subscription, who: typeof who === 'string' ? who : null }
      } catch (error) {
        return errorResult(error, { accountId: typeof accountId === 'string' ? accountId : null, ...(error?.expired ? { expired: true } : {}) })
      }
    },
    // Settings > Context's exact Claude counts (contextCost/anthropic.js),
    // when the user turned on "Count with my Claude sign-in": the selected
    // account's Claude Code login as an API request's headers, read now
    // through the same checks as a usage read, never refreshed, kept or logged.
    async apiAuth(provider = 'claude') {
      try {
        if (provider !== 'claude') fail('validation', t('main.usage.noLiveUsage', 'This provider does not support live usage.'))
        const state = await accounts.list()
        const row = state?.providers?.find((item) => item.provider === 'claude')
        const snapshot = await scope('claude', row?.selectedId ?? null)
        const login = await auth(snapshot)
        return { ok: true, headers: { Authorization: login.headers.Authorization } }
      } catch (error) {
        return errorResult(error)
      }
    },
    invalidate(provider) {
      const targets =
        provider === undefined
          ? ['codex', 'claude']
          : ['codex', 'claude'].includes(provider)
            ? [provider]
            : []
      for (const target of targets) {
        generation[target]++
        readSequence[target]++
      }
      for (const [key, ticket] of tickets)
        if (targets.includes(ticket.snapshot.provider)) tickets.delete(key)
      // Do not suggest a consuming request was undone by switching accounts.
      for (const [controller, item] of controllers)
        if (!item.post && targets.includes(item.provider)) controller.abort()
    }
  }
}
