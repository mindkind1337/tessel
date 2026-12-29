import fs from 'fs/promises'
import { randomUUID } from 'crypto'
import { dirname, isAbsolute, join, parse, relative, resolve, sep } from 'path'
import {
  ACCOUNT_HOLDS,
  createAgentState,
  reduceAgentState,
  publicAgentState,
  validateAgentState,
  STATUS_PROVIDERS
} from '../shared/agentStateModel'
import { nextAsk, validAsk } from '../shared/agentAsk'
import { eventPermissionMode } from '../shared/agentPermissionMode'

// A question's card (agentAsk.js) can take up to 16 KB of an event.
const MAX_EVENT = 32 * 1024
const MAX_SNAPSHOT = 4 * 1024 * 1024
const MAX_PANES = 128
const MAX_SCAN = 128
// Waiting events kept parsed between scans (see waitingEvents), at most.
const MAX_WAITING = 1024
// An event whose pane is not registered waits this long, from the scan that
// first saw it, for a late registration (a terminal re-attached after a
// restart registers within seconds), then goes: the last events of a closed
// pane were kept a whole day (TTL) and examined by every scan.
const DEFER_MS = 15 * 60 * 1000
const MAX_WAITING_SINCE = 4096
const TTL = 24 * 60 * 60 * 1000
const RETAIN_STATE = 7 * TTL
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/
const FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,175}\.json$/
const TEMP = /^[A-Za-z0-9][A-Za-z0-9._-]{0,175}\.tmp$/
const HOOKS = new Set([
  'SessionStart',
  'SessionEnd',
  'UserPromptSubmit',
  'PreToolUse',
  'PostToolUse',
  'PostToolUseFailure',
  'PermissionRequest',
  'Notification',
  'Stop',
  'StopFailure',
  'Interrupt',
  'SubagentStart',
  'SubagentStop',
  'PreCompact',
  'PostCompact',
  'Elicitation',
  'ElicitationResult'
])
// The hook events a chat pane's manager may report (recordChatEvent).
const CHAT_EVENTS = new Set([
  'SessionStart',
  'UserPromptSubmit',
  'PreToolUse',
  'PostToolUse',
  'PermissionRequest',
  'Notification',
  'Stop',
  'StopFailure',
  'Interrupt'
])
const SCREENS = new Set([
  'ScreenReady',
  'ScreenInterrupted',
  'ScreenApproval',
  'ScreenBusy',
  'ScreenLimit',
  'ScreenClearApproval'
])
const FIELDS = new Set([
  'v',
  'id',
  'paneId',
  'provider',
  'launchToken',
  'sessionId',
  'event',
  'at',
  'source',
  'agentId',
  'toolId',
  'turnId',
  'toolName',
  'notificationType',
  'startSource',
  'continuing',
  // A lead Stop's list of the background work still running (ids only).
  'background',
  // The question an agent asks you (agentAsk.js): its structure only.
  'ask',
  // The lead's permission mode (agentPermissionMode.js): the enum value only.
  'permissionMode',
  // A StopFailure on the usage limit (Claude Code's rate_limit error): its
  // reset time as the agent said it ("3pm"), and as a moment when it gave one.
  'limit',
  'reset',
  'resetAt',
  // A StopFailure because Anthropic suspended the account: 'hold' | 'disabled'.
  'hold'
])
const clone = (value) => JSON.parse(JSON.stringify(value))
// A reset time as an agent says it: short plain text.
const validReset = (value) => typeof value === 'string' && value.length <= 160 && !/[\u0000-\u001f\u007f]/.test(value)
// A reset moment: never further than a usage limit's reset can be (40 days
// from when it was said).
const validResetAt = (value, at) => Number.isSafeInteger(value) && value >= 0 && value <= at + 40 * 24 * 60 * 60 * 1000
const record = (value) => value && typeof value === 'object' && !Array.isArray(value)
const provider = (value) => STATUS_PROVIDERS.includes(value)
const validId = (value) => typeof value === 'string' && ID.test(value) && !value.includes('..')
const eqPath = (a, b) =>
  process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
const errorCode = (error) => (typeof error?.code === 'string' ? error.code : 'unavailable')
const unconfirmed = (state) => ({
  ...state,
  confirmed: false,
  children: state.children.map((child) => ({ ...child, confirmed: false }))
})

async function checkPath(path, allowMissing = false) {
  const absolute = resolve(path)
  const root = parse(absolute).root
  let current = root
  const parts = relative(root, absolute).split(sep).filter(Boolean)
  for (let i = 0; i < parts.length; i++) {
    current = join(current, parts[i])
    let stat
    try {
      stat = await fs.lstat(current)
    } catch (error) {
      if (allowMissing && error.code === 'ENOENT') return null
      throw error
    }
    if (stat.isSymbolicLink() || (i < parts.length - 1 && !stat.isDirectory()))
      throw new Error('unsafe path')
    if (i === parts.length - 1) {
      if (!eqPath(resolve(await fs.realpath(current)), current)) throw new Error('unsafe path')
      return stat
    }
  }
  return fs.lstat(root)
}

// A file of a directory this scan already checked with checkPath: its own
// lstat, no symbolic link. Each file of the spool was walked from the drive's
// root instead (eight lstat and a realpath, twice per read): with 1,700
// waiting files of closed panes that was 4,600 file calls a second, half a
// core, while every agent slept (2026-11-06).
async function checkFile(path) {
  const stat = await fs.lstat(path)
  if (stat.isSymbolicLink()) throw new Error('unsafe path')
  return stat
}

async function directory(path) {
  const stat = await checkPath(path, true)
  if (stat) {
    if (!stat.isDirectory()) throw new Error('not a directory')
    return
  }
  await directory(dirname(resolve(path)))
  try {
    await fs.mkdir(path, { mode: 0o700 })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  }
  if (!(await checkPath(path)).isDirectory()) throw new Error('not a directory')
}

async function readBounded(file, limit, check = checkPath) {
  const before = await check(file)
  if (!before.isFile() || before.size > limit)
    throw Object.assign(new Error('invalid size'), { code: 'ESIZE' })
  const handle = await fs.open(file, 'r')
  try {
    const opened = await handle.stat()
    if (
      !opened.isFile() ||
      before.ino !== opened.ino ||
      before.dev !== opened.dev ||
      before.size !== opened.size
    )
      throw new Error('changed file')
    const buffer = Buffer.alloc(before.size + 1)
    let offset = 0
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, offset)
      if (!bytesRead) break
      offset += bytesRead
    }
    const after = await check(file)
    if (
      offset !== before.size ||
      after.ino !== before.ino ||
      after.dev !== before.dev ||
      after.size !== before.size ||
      after.mtimeMs !== before.mtimeMs
    )
      throw new Error('changed file')
    return { text: buffer.subarray(0, offset).toString('utf8'), stat: before }
  } finally {
    await handle.close()
  }
}

function hookEvent(value, now) {
  if (
    !record(value) ||
    Object.keys(value).some((key) => !FIELDS.has(key)) ||
    value.v !== 1 ||
    !validId(value.id) ||
    !validId(value.paneId) ||
    !validId(value.launchToken) ||
    !validId(value.sessionId) ||
    !provider(value.provider) ||
    value.source !== 'hook' ||
    !HOOKS.has(value.event) ||
    !Number.isSafeInteger(value.at) ||
    value.at < 0 ||
    value.at > now
  )
    return null
  for (const key of ['sessionId', 'agentId', 'toolId', 'turnId'])
    if (value[key] !== undefined && value[key] !== null && !validId(value[key])) return null
  for (const key of ['toolName', 'notificationType', 'startSource'])
    if (
      value[key] !== undefined &&
      (typeof value[key] !== 'string' || !/^[A-Za-z0-9_.:-]{1,80}$/.test(value[key]))
    )
      return null
  if (value.continuing !== undefined && typeof value.continuing !== 'boolean') return null
  if (value.limit !== undefined && (value.limit !== true || value.event !== 'StopFailure')) return null
  if (value.hold !== undefined && (!ACCOUNT_HOLDS.includes(value.hold) || value.event !== 'StopFailure')) return null
  if (value.reset !== undefined && (value.limit !== true || !validReset(value.reset))) return null
  if (value.resetAt !== undefined && (value.limit !== true || !validResetAt(value.resetAt, value.at))) return null
  if (
    value.background !== undefined &&
    (value.event !== 'Stop' ||
      !Array.isArray(value.background) ||
      value.background.length > 32 ||
      !value.background.every(validId))
  )
    return null
  // Its question, checked again (never trusted from the file): exactly
  // what agentAsk.js sanitizeAsk makes of it, else the event without it.
  // Its permission mode too: one of the known values from a lead, else none.
  const rest = { ...value }
  delete rest.ask
  delete rest.permissionMode
  const ask = validAsk(value)
  const permissionMode = eventPermissionMode(value)
  return {
    ...rest,
    ...(ask ? { ask } : {}),
    ...(permissionMode ? { permissionMode } : {}),
    ...(value.background !== undefined ? { background: [...value.background] } : {})
  }
}

/** One app-owned consumer; callers schedule scans, never one timer per pane. */
export function createAgentStateStore({ dir, now = Date.now, onChange = () => {} }) {
  if (typeof dir !== 'string' || !isAbsolute(dir))
    throw new Error('An absolute agent-status directory is required.')
  const root = resolve(dir)
  const eventsDir = join(root, 'events')
  const stateFile = join(root, 'state.json')
  const clock = () => (typeof now === 'function' ? now() : now)
  const bootAt = clock()
  const active = new Map()
  const recovered = new Map()
  let warnings = [],
    loaded = false,
    dirty = false,
    disposed = false,
    closing = false
  let iterator = null,
    pending = Promise.resolve(),
    scanFlight = null,
    disposeFlight = null
  let lastPublished = ''
  // Events whose pane is not registered (yet): read once and kept by file
  // name with the file's identity, not read again by every scan while the
  // file stays the same (one lstat instead of two path checks and a read).
  // About 110 such files were read again every 500 ms, some 200 ms of file
  // work each time, which every register (a terminal re-attached) waited
  // behind (2026-10-16).
  const waitingEvents = new Map() // file name -> { event, stat }
  const waitingSince = new Map() // file name -> when a scan first found its pane unregistered
  const sameFile = (a, b) =>
    a.isFile() && !a.isSymbolicLink() && a.ino === b.ino && a.dev === b.dev && a.size === b.size && a.mtimeMs === b.mtimeMs

  const warn = (message) => {
    if (warnings.length < 24 && !warnings.includes(message)) warnings.push(message)
  }
  function publicSnapshot() {
    const result = {}
    for (const [paneId, item] of [...active].sort(([a], [b]) => a.localeCompare(b))) {
      const state = publicAgentState(item.state, clock())
      // A question is shown only while its agent waits (approval): any other
      // state (answered, interrupted, ended, stale) forgets it for good.
      if (item.ask && state.state !== 'approval') item.ask = null
      // The permission mode its last hook said (with when), while it runs.
      const mode = item.mode && state.state !== 'closed' ? { permissionMode: item.mode.value, permissionModeAt: item.mode.at } : {}
      Object.defineProperty(result, paneId, {
        value: clone({ ...state, ...(item.ask ? { ask: item.ask } : {}), ...mode }),
        enumerable: true
      })
    }
    return result
  }
  function publish() {
    const value = publicSnapshot()
    const encoded = JSON.stringify(value)
    if (encoded !== lastPublished) {
      lastPublished = encoded
      try {
        onChange(value)
      } catch {
        /* observer cannot lose events */
      }
    }
    return value
  }
  function serial(fn) {
    if (disposed || closing) return Promise.reject(new Error('Agent state store is disposed.'))
    const next = pending
      .catch(() => {})
      .then(() => {
        if (disposed) throw new Error('Agent state store is disposed.')
        return fn()
      })
    pending = next.catch(() => {})
    return next
  }
  async function load() {
    if (loaded) return true
    try {
      const raw = await readBounded(stateFile, MAX_SNAPSHOT)
      let value
      try {
        value = JSON.parse(raw.text)
      } catch {
        value = null
      }
      if (
        !record(value) ||
        value.v !== 1 ||
        !Array.isArray(value.states) ||
        value.states.length > MAX_PANES
      ) {
        warn('Invalid saved agent states were ignored; live evidence is required.')
      } else {
        for (const item of value.states) {
          if (
            !record(item) ||
            !validateAgentState(item.state) ||
            !validId(item.state.paneId) ||
            !validId(item.state.launchToken) ||
            !provider(item.state.provider) ||
            !Number.isFinite(item.savedAt) ||
            clock() - item.savedAt > RETAIN_STATE
          ) {
            warn('Invalid or expired saved agent state was ignored.')
            continue
          }
          const state = unconfirmed(item.state)
          const current = active.get(state.paneId)
          recovered.set(state.paneId, { state, savedAt: item.savedAt })
          if (
            current &&
            !current.observed &&
            current.state.launchToken === state.launchToken &&
            current.state.provider === state.provider
          ) {
            current.state = state
          }
        }
      }
      loaded = true
      return true
    } catch (error) {
      if (error.code === 'ENOENT') {
        loaded = true
        return true
      }
      warn(`Saved agent states cannot be read (${errorCode(error)}); events are retained.`)
      return false
    }
  }
  async function persist() {
    if (!dirty) return loaded
    if (!loaded) return false
    let temporary
    try {
      await directory(root)
      await checkPath(stateFile, true)
      const merged = new Map(recovered)
      for (const [id, item] of active) merged.set(id, { state: item.state, savedAt: clock() })
      const states = [...merged.values()]
        .filter((item) => clock() - item.savedAt <= RETAIN_STATE)
        .sort(
          (a, b) =>
            Number(active.has(b.state.paneId)) - Number(active.has(a.state.paneId)) ||
            b.savedAt - a.savedAt
        )
        .slice(0, MAX_PANES)
      const data = JSON.stringify({ v: 1, states })
      if (Buffer.byteLength(data) > MAX_SNAPSHOT) throw new Error('snapshot limit')
      temporary = join(root, `state-${randomUUID()}.tmp`)
      const file = await fs.open(temporary, 'wx', 0o600)
      try {
        await file.writeFile(data, 'utf8')
        await file.sync()
      } finally {
        await file.close()
      }
      await checkPath(stateFile, true)
      await fs.rename(temporary, stateFile)
      dirty = false
      return true
    } catch (error) {
      warn(`Agent states could not be saved (${errorCode(error)}); events are retained.`)
      return false
    } finally {
      if (temporary) await fs.unlink(temporary).catch(() => {})
    }
  }
  async function removeFile(file, before, check = checkPath) {
    try {
      const current = await check(file)
      if (
        !current.isFile() ||
        current.ino !== before.ino ||
        current.dev !== before.dev ||
        current.size !== before.size ||
        current.mtimeMs !== before.mtimeMs
      )
        return false
      await fs.unlink(file)
      return true
    } catch (error) {
      if (error.code === 'ENOENT') return true
      warn(`An agent event could not be removed (${errorCode(error)}).`)
      return false
    }
  }
  async function scanEvents() {
    warnings = []
    await load()
    const stats = { examined: 0, accepted: 0, deferred: 0, rejected: 0, removed: 0 }
    const removals = []
    const candidates = []
    try {
      await directory(eventsDir)
      if (!iterator) iterator = await fs.opendir(eventsDir)
      for (let i = 0; i < MAX_SCAN; i++) {
        const entry = await iterator.read()
        if (!entry) {
          await iterator.close()
          iterator = null
          break
        }
        stats.examined++
        if (
          TEMP.test(entry.name) &&
          !entry.name.includes('..') &&
          entry.isFile() &&
          !entry.isSymbolicLink()
        ) {
          const path = join(eventsDir, entry.name)
          try {
            const stat = await checkFile(path)
            if (stat.isFile() && clock() - stat.mtimeMs > TTL)
              removals.push({ path, stat, independent: true })
          } catch (error) {
            warn(`An unfinished agent event could not be inspected (${errorCode(error)}).`)
          }
          continue
        }
        if (
          !FILE.test(entry.name) ||
          entry.name.includes('..') ||
          !entry.isFile() ||
          entry.isSymbolicLink()
        ) {
          stats.rejected++
          warn('An unsupported agent event path was skipped.')
          continue
        }
        const path = join(eventsDir, entry.name)
        try {
          let event = null
          let stat = null
          const known = waitingEvents.get(entry.name)
          if (known) {
            const now = await fs.lstat(path).catch(() => null)
            if (now && sameFile(now, known.stat)) ({ event, stat } = known)
            else waitingEvents.delete(entry.name)
          }
          if (!stat) {
            const raw = await readBounded(path, MAX_EVENT, checkFile)
            let parsed
            try {
              parsed = JSON.parse(raw.text)
            } catch {
              parsed = null
            }
            event = hookEvent(parsed, clock())
            stat = raw.stat
          }
          if (!event || clock() - event.at > TTL || clock() - stat.mtimeMs > TTL) {
            stats.rejected++
            waitingEvents.delete(entry.name)
            waitingSince.delete(entry.name)
            removals.push({ path, stat, independent: true })
            warn('An invalid or expired agent event was discarded.')
          } else candidates.push({ event, path, stat, name: entry.name })
        } catch (error) {
          stats.rejected++
          if (error.code === 'ESIZE') {
            try {
              const stat = await checkFile(path)
              if (stat.isFile()) removals.push({ path, stat, independent: true })
            } catch {
              /* changing source is left untouched */
            }
          }
          warn(`An agent event could not be read (${errorCode(error)}).`)
        }
      }
    } catch (error) {
      warn(`Agent event spool unavailable (${errorCode(error)}).`)
      if (iterator) {
        await iterator.close().catch(() => {})
        iterator = null
      }
    }
    candidates.sort((a, b) => a.event.at - b.event.at || a.event.id.localeCompare(b.event.id))
    for (const candidate of candidates) {
      const { event } = candidate
      const current = active.get(event.paneId)
      if (!current) {
        if (!waitingSince.has(candidate.name)) {
          waitingSince.set(candidate.name, clock())
          if (waitingSince.size > MAX_WAITING_SINCE) waitingSince.delete(waitingSince.keys().next().value)
        }
        if (clock() - waitingSince.get(candidate.name) > DEFER_MS) {
          // Its pane never came: the event of a closed pane, gone.
          stats.rejected++
          waitingEvents.delete(candidate.name)
          waitingSince.delete(candidate.name)
          removals.push({ ...candidate, independent: true })
          warn('An agent event whose pane never registered was discarded.')
          continue
        }
        stats.deferred++
        // Kept for the next scans (bounded: the oldest name goes first).
        waitingEvents.delete(candidate.name)
        waitingEvents.set(candidate.name, { event, stat: candidate.stat })
        if (waitingEvents.size > MAX_WAITING) waitingEvents.delete(waitingEvents.keys().next().value)
        continue
      }
      waitingEvents.delete(candidate.name)
      waitingSince.delete(candidate.name)
      if (
        current.state.launchToken !== event.launchToken ||
        current.state.provider !== event.provider
      ) {
        stats.rejected++
        removals.push({ ...candidate, independent: true })
        continue
      }
      const before = current.state
      // The reducer keeps no question: it only follows the pane (below).
      const plain = { ...event }
      delete plain.ask
      delete plain.permissionMode
      let next = reduceAgentState(before, plain, clock())
      // Not kept in state.json: a question lives only in memory, while asked.
      if (next !== before) current.ask = nextAsk(current.ask, event)
      // The permission mode (memory only too): the latest hook's.
      if (event.permissionMode && (!current.mode || event.at >= current.mode.at))
        current.mode = { value: event.permissionMode, at: event.at }
      if (event.at < bootAt && next !== before) {
        // Historical evidence may revise an actor's state, but a later screen
        // observation cannot confirm that newly recovered state on its behalf.
        next = event.agentId
          ? {
              ...next,
              children: next.children.map((child) =>
                child.agentId === event.agentId ? { ...child, confirmed: false } : child
              )
            }
          : { ...next, confirmed: false }
      }
      if (JSON.stringify(next) !== JSON.stringify(before)) {
        current.state = next
        current.observed ||= event.at >= bootAt
        dirty = true
        stats.accepted++
      }
      removals.push(candidate)
    }
    const saved = await persist()
    for (const item of removals)
      if ((item.independent || saved) && (await removeFile(item.path, item.stat, checkFile))) stats.removed++
    return { states: publish(), warnings: [...warnings], stats }
  }
  return {
    register: (registration) =>
      serial(async () => {
        await load()
        const { paneId, provider: kind, launchToken, startedAt = clock() } = registration || {}
        if (
          !validId(paneId) ||
          !validId(launchToken) ||
          !provider(kind) ||
          !Number.isSafeInteger(startedAt) ||
          startedAt < 0
        )
          throw new Error('Invalid agent registration.')
        const prior = active.get(paneId)
        if (prior && prior.state.launchToken === launchToken && prior.state.provider === kind)
          return publish()
        if (!prior && active.size >= MAX_PANES) throw new Error('Too many registered agent states.')
        const saved = recovered.get(paneId)
        const state =
          saved?.state.launchToken === launchToken && saved.state.provider === kind
            ? unconfirmed(saved.state)
            : createAgentState({ paneId, provider: kind, launchToken, startedAt })
        active.set(paneId, { state, observed: false })
        dirty = true
        await persist()
        return publish()
      }),
    unregister: (paneId, token = undefined) =>
      serial(async () => {
        const current = active.get(paneId)
        if (!current || (token !== undefined && token !== current.state.launchToken))
          return publish()
        current.state = reduceAgentState(
          current.state,
          {
            v: 1,
            id: randomUUID(),
            paneId,
            provider: current.state.provider,
            launchToken: current.state.launchToken,
            event: 'PtyExit',
            at: clock(),
            source: 'lifecycle',
            sessionId: current.state.sessionId
          },
          clock()
        )
        publish()
        active.delete(paneId)
        recovered.delete(paneId)
        dirty = true
        await persist()
        return publish()
      }),
    scan: () => {
      if (!scanFlight)
        scanFlight = serial(scanEvents).finally(() => {
          scanFlight = null
        })
      return scanFlight
    },
    observe: (paneId, token, screenEvent) =>
      serial(async () => {
        const current = active.get(paneId)
        const eventName = typeof screenEvent === 'string' ? screenEvent : screenEvent?.event
        if (!current || current.state.launchToken !== token || !SCREENS.has(eventName))
          return publish()
        const event = {
          v: 1,
          id: randomUUID(),
          paneId,
          provider: current.state.provider,
          launchToken: token,
          event: eventName,
          source: 'screen',
          at: clock(),
          sessionId: current.state.sessionId
        }
        if (
          eventName === 'ScreenLimit' &&
          ((typeof screenEvent?.reset === 'string' && screenEvent.reset.length <= 160) ||
            (Number.isFinite(screenEvent?.reset) && screenEvent.reset >= 0))
        )
          event.reset = screenEvent.reset
        // The moment the screen's reset time stands for (the window read it).
        if (eventName === 'ScreenLimit' && validResetAt(screenEvent?.resetAt, event.at)) event.resetAt = screenEvent.resetAt
        // The screen showed no limit at all (agentStatus.js): an earlier
        // limit's words no longer stand for an old message in view.
        if (eventName !== 'ScreenLimit' && screenEvent?.noLimit === true) event.noLimit = true
        const next = reduceAgentState(current.state, event, clock())
        if (JSON.stringify(next) !== JSON.stringify(current.state)) {
          current.state = next
          current.observed = true
          dirty = true
        }
        await persist()
        return publish()
      }),
    // Codex panes shown working with no hook for quietMs: their rollout may
    // show a turn end whose Stop hook never ran (codexTurnEnd.js).
    turnEndCandidates: (quietMs) => {
      const at = clock()
      const out = []
      for (const [paneId, item] of active) {
        const state = item.state
        if (state.provider !== 'codex' || !state.sessionId || state.lastHookAt === null) continue
        if (at - state.lastHookAt < quietMs) continue
        if (publicAgentState(state, at).state !== 'working') continue
        out.push({
          paneId,
          launchToken: state.launchToken,
          sessionId: state.sessionId,
          turnId: state.turnId,
          lastEventAt: Math.max(state.lastEventAt, state.lastHookAt)
        })
      }
      return out
    },
    // A turn end read from that pane's own session rollout. Bound to its
    // launch and current session; the reducer rejects anything older.
    rolloutTurnEnd: (paneId, token, end = {}) =>
      serial(async () => {
        const current = active.get(paneId)
        if (
          !current ||
          current.state.launchToken !== token ||
          current.state.provider !== 'codex' ||
          !current.state.sessionId ||
          end.sessionId !== current.state.sessionId ||
          !Number.isSafeInteger(end.at) ||
          !['complete', 'error', 'aborted', 'limit'].includes(end.ended)
        )
          return publish()
        const event = {
          v: 1,
          id: randomUUID(),
          paneId,
          provider: 'codex',
          launchToken: token,
          sessionId: current.state.sessionId,
          event: 'RolloutTurnEnd',
          source: 'rollout',
          at: Math.min(end.at, clock()),
          ended: end.ended
        }
        if (validId(end.turnId)) event.turnId = end.turnId
        // Codex's usage limit: its reset time as it said it, and its moment.
        if (end.ended === 'limit') {
          if (validReset(end.reset)) event.reset = end.reset
          if (validResetAt(end.resetAt, event.at)) event.resetAt = end.resetAt
        }
        const next = reduceAgentState(current.state, event, clock())
        if (JSON.stringify(next) !== JSON.stringify(current.state)) {
          current.state = next
          current.observed = true
          dirty = true
          await persist()
        }
        return publish()
      }),
    // A chat pane (src/main/chat/sessions.js) has no hooks of its own: the
    // manager reads the turn from Claude's stream and reports it here as the
    // hook event it stands for. Same validation (hookEvent) and reducer as a
    // spooled hook, so a chat pane follows exactly a terminal pane's states.
    recordChatEvent: (paneId, token, eventName, { sessionId, toolId, notificationType, hold } = {}) =>
      serial(async () => {
        const current = active.get(paneId)
        if (!current || current.state.launchToken !== token || !CHAT_EVENTS.has(eventName))
          return publish()
        const at = clock()
        const candidate = {
          v: 1,
          id: randomUUID(),
          paneId,
          provider: current.state.provider,
          launchToken: token,
          sessionId: sessionId ?? current.state.sessionId,
          event: eventName,
          at,
          source: 'hook'
        }
        if (toolId !== undefined && toolId !== null) candidate.toolId = toolId
        if (notificationType !== undefined) candidate.notificationType = notificationType
        if (hold) candidate.hold = hold
        const event = hookEvent(candidate, at)
        if (!event) return publish()
        const next = reduceAgentState(current.state, event, at)
        if (JSON.stringify(next) !== JSON.stringify(current.state)) {
          current.state = next
          current.observed = true
          dirty = true
          await persist()
        }
        return publish()
      }),
    snapshot: () => publicSnapshot(),
    warnings: () => [...warnings],
    dispose: () => {
      if (disposeFlight) return disposeFlight
      closing = true
      disposeFlight = pending.then(async () => {
        await persist()
        disposed = true
        if (iterator) {
          await iterator.close().catch(() => {})
          iterator = null
        }
      })
      return disposeFlight
    }
  }
}
