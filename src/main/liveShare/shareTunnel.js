// Live Share: makes the host's share server reachable from anywhere with a
// Cloudflare quick tunnel (free, no account): cloudflared gives a random
// https://<words>.trycloudflare.com address that forwards to the server on
// 127.0.0.1, and stops forwarding when cloudflared is stopped.
//
// cloudflared is downloaded once, from Cloudflare's GitHub release, at a
// pinned version whose SHA-256 is checked before it is ever run, and kept in
// Tessel's data folder. One already on PATH (winget, choco) is not used: its
// version is unknown. The tunnel only carries ciphertext (shareCrypto.js).
//
// cloudflared runs on its own (detached, its log in a file, no pipe to
// Tessel), so a restart of Tessel does not stop it: the next Tessel takes the
// same tunnel back (liveShare.js resume), and the invite code stays the same.
import fs from 'fs'
import { join, isAbsolute } from 'path'
import { spawn, spawnSync, execFile } from 'child_process'
import crypto from 'crypto'
import WebSocket from 'ws'
import { fallbackLookup } from './shareDns.js'

export const CLOUDFLARED_VERSION = '2026.9.3'
const CLOUDFLARED_URL = `https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED_VERSION}/cloudflared-windows-amd64.exe`
const CLOUDFLARED_SHA256 = 'f096265ec2fcbe9bb6e2d64268db167ced3fcbb83d894bdb9e2fcdb26f2ea7e2'
const START_TIMEOUT_MS = 45000
const LOG_POLL_MS = 200

// The address in cloudflared's box ("|  https://a-b-c-d.trycloudflare.com  |"),
// never another trycloudflare.com address it names (api.trycloudflare.com in
// its errors): quick tunnel names are words joined by dashes.
const ADDRESS_RE = /\|\s*(https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com)\/?\s*\|/i

// Why a share could not start (liveShare.js says it in the user's language).
export class TunnelError extends Error {
  constructor(code, detail = '') {
    super(detail ? `${code}: ${detail}` : code) // i18n-ignore internal: the code is shown translated
    this.code = code
    this.detail = detail
  }
}

export function cloudflaredPath(dataDir) {
  return join(dataDir, 'bin', `cloudflared-${CLOUDFLARED_VERSION}.exe`)
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

// The checked cloudflared program, downloaded when missing (or not the
// expected file). onProgress gets 0..1 while it downloads.
export async function ensureCloudflared(dataDir, { fetchImpl = fetch, onProgress } = {}) {
  const exe = cloudflaredPath(dataDir)
  try {
    if (sha256(fs.readFileSync(exe)) === CLOUDFLARED_SHA256) return exe
  } catch {
    /* not downloaded yet */
  }
  const res = await fetchImpl(CLOUDFLARED_URL, { redirect: 'follow' })
  if (!res.ok) throw new TunnelError('download', `HTTP ${res.status}`)
  const total = Number(res.headers?.get?.('content-length')) || 0
  const chunks = []
  let got = 0
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(Buffer.from(value))
      got += value.length
      if (total && onProgress) onProgress(Math.min(1, got / total))
    }
  } else {
    chunks.push(Buffer.from(await res.arrayBuffer()))
  }
  const data = Buffer.concat(chunks)
  if (sha256(data) !== CLOUDFLARED_SHA256) throw new TunnelError('checksum')
  fs.mkdirSync(join(dataDir, 'bin'), { recursive: true })
  const tmp = exe + '.part'
  fs.writeFileSync(tmp, data)
  fs.renameSync(tmp, exe)
  return exe
}

// The tunnel's address in cloudflared's log, as a wss:// URL, or null.
export function parseTunnelAddress(text) {
  const m = ADDRESS_RE.exec(String(text || ''))
  return m ? m[1].replace(/^https:/i, 'wss:') + '/' : null
}

// cloudflared's last words in its log (its lines are JSON: their messages),
// without the connectivity pre-check's table and progress lines (but its
// failures and summary kept).
export function tunnelLogTail(dataDir, n = 6) {
  try {
    const message = (line) => {
      try {
        return String(JSON.parse(line).message || line)
      } catch {
        return line
      }
    }
    return fs
      .readFileSync(logFile(dataDir), 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((line) => message(line).replace(/\s+/g, ' ').trim())
      .filter((m) => m && ((!/^precheck( complete)?$/.test(m) && !/^[|+]/.test(m)) || /\b(FAIL|WARN|SUMMARY)\b/.test(m)))
      .slice(-n)
      .join(' | ')
      .slice(0, 600)
  } catch {
    return ''
  }
}

// The tunnel connected to Cloudflare (its address goes nowhere before):
// cloudflared says so in its log, started anew with each tunnel.
export function tunnelRegistered(dataDir) {
  try {
    return fs.readFileSync(logFile(dataDir), 'utf8').includes('Registered tunnel connection')
  } catch {
    return false
  }
}
export async function waitRegistered(dataDir, { timeoutMs = 60000, everyMs = 500, cancelled = () => false } = {}) {
  const end = Date.now() + timeoutMs
  while (!cancelled()) {
    if (tunnelRegistered(dataDir)) return true
    if (Date.now() >= end) return false
    await new Promise((r) => setTimeout(r, everyMs))
  }
  return false
}

// A new tunnel's address takes a few seconds to resolve everywhere: try it
// (the share server's first message proves it is ours) before the invite
// code is shown, so a guest does not join too early. cancelled(): stop now;
// onFail(reason): each try that failed, and why (a DNS error, an HTTP status,
// a timeout).
export async function waitReachable(url, { WebSocketImpl = WebSocket, timeoutMs = 60000, everyMs = 2000, cancelled = () => false, onFail = () => {}, lookup = fallbackLookup() } = {}) {
  const WS = WebSocketImpl
  const end = Date.now() + timeoutMs
  while (Date.now() < end && !cancelled()) {
    let reason = ''
    const ok = await new Promise((resolve) => {
      let socket
      const done = (v) => {
        clearTimeout(timer)
        try {
          socket?.terminate?.()
        } catch {
          /* closed */
        }
        resolve(v)
      }
      const timer = setTimeout(() => {
        reason = reason || 'timeout'
        done(false)
      }, 8000)
      try {
        socket = new WS(url, { handshakeTimeout: 8000, lookup })
      } catch (err) {
        reason = (err && (err.code || err.message)) || 'error'
        done(false)
        return
      }
      socket.on('message', (data) => {
        let mine = false
        try {
          mine = JSON.parse(data.toString()).app === 'tessel-liveshare'
        } catch {
          mine = false
        }
        if (!mine) reason = 'not this share'
        done(mine)
      })
      // Cloudflare answering without the share (a 530 / 1033 while the
      // tunnel is not connected, a 404...).
      socket.on('unexpected-response', (_req, res) => {
        reason = `HTTP ${res && res.statusCode}`
        done(false)
      })
      socket.on('error', (err) => {
        reason = reason || (err && (err.code || err.message)) || 'error'
        done(false)
      })
      socket.on('close', () => {
        reason = reason || 'closed'
        done(false)
      })
    })
    if (ok) return true
    onFail(String(reason || 'error').slice(0, 120))
    if (cancelled()) return false
    await new Promise((r) => setTimeout(r, everyMs))
  }
  return false
}

// What cloudflared gets of Tessel's environment: only what any program needs
// to run and reach the internet (Windows' own variables, the proxy settings),
// none of the API keys, tokens or tunnel settings (TUNNEL_*) it may hold.
const TUNNEL_ENV = new Set(
  [
    'PATH',
    'PATHEXT',
    'SYSTEMROOT',
    'SYSTEMDRIVE',
    'WINDIR',
    'COMSPEC',
    'TEMP',
    'TMP',
    'USERPROFILE',
    'HOMEDRIVE',
    'HOMEPATH',
    'APPDATA',
    'LOCALAPPDATA',
    'PROGRAMDATA',
    'PROGRAMFILES',
    'PROGRAMFILES(X86)',
    'COMPUTERNAME',
    'USERNAME',
    'USERDOMAIN',
    'OS',
    'NUMBER_OF_PROCESSORS',
    'PROCESSOR_ARCHITECTURE',
    'HTTP_PROXY',
    'HTTPS_PROXY',
    'NO_PROXY',
    'ALL_PROXY',
    'SSL_CERT_FILE',
    'SSL_CERT_DIR'
  ].map((k) => k.toUpperCase())
)
export function tunnelEnv(env = process.env) {
  const out = {}
  for (const [k, v] of Object.entries(env || {})) if (TUNNEL_ENV.has(k.toUpperCase())) out[k] = v
  return out
}

const pidFile = (dataDir) => join(dataDir, 'bin', 'cloudflared.pid')
const logFile = (dataDir) => join(dataDir, 'bin', 'cloudflared.log')
// The PIDs of the cloudflared this Tessel started and has not seen end, one
// a line (a new tunnel is added, never written over an old one Windows could
// not tell about yet).
export function readTunnelPids(dataDir) {
  try {
    return [...new Set(fs.readFileSync(pidFile(dataDir), 'utf8').split(/\s+/).map(Number).filter((pid) => Number.isInteger(pid) && pid > 0))]
  } catch {
    return []
  }
}
function writeTunnelPids(dataDir, pids) {
  try {
    if (pids.length) fs.writeFileSync(pidFile(dataDir), pids.join('\n'))
    else fs.rmSync(pidFile(dataDir), { force: true })
  } catch {
    /* only cleaning up after a restart is lost */
  }
}
const forgetTunnelPid = (dataDir, pid) => writeTunnelPids(dataDir, readTunnelPids(dataDir).filter((x) => x !== pid))
// The newest one.
export function readTunnelPid(dataDir) {
  const pids = readTunnelPids(dataDir)
  return pids.length ? pids[pids.length - 1] : 0
}

// The folder this Tessel's cloudflared programs are in (each version its own
// file there).
const binDir = (dataDir) => join(dataDir, 'bin')
// PowerShell's test that $p (a Win32_Process) runs a cloudflared of that
// folder, any version (one left by the version before an update included).
const OURS_TEST = `$x = [string]$p.ExecutablePath; $i = $x.LastIndexOf('\\'); $i -gt 0 -and $x.Substring(0, $i) -ieq $env:TESSEL_TUNNEL_BIN -and $x.Substring($i + 1) -like 'cloudflared-*.exe'`

// What a PID is now, asked of Windows: 'ours' (a cloudflared of this
// Tessel's data folder), 'other' (another program, or one whose path Windows
// does not give: ours always has one), 'gone', or null when Windows could not
// say. The comparison runs in PowerShell and only a plain word comes back (no
// path to decode, and it works in a restricted PowerShell); the PID and the
// folder go in as variables, never into the script's text.
export function processState(pid, dataDir, { execFileImpl = execFile, env = process.env } = {}) {
  return new Promise((resolve) => {
    if (!Number.isInteger(pid) || pid <= 0) return resolve('gone')
    const script = `$ErrorActionPreference = 'Stop'; $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$env:TESSEL_TUNNEL_PID); if (-not $p) { 'gone' } elseif (-not $p.ExecutablePath) { 'other' } elseif ($(${OURS_TEST})) { 'ours' } else { 'other' }`
    const opts = { windowsHide: true, timeout: 8000, env: { ...env, TESSEL_TUNNEL_PID: String(pid), TESSEL_TUNNEL_BIN: binDir(dataDir) } }
    execFileImpl('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], opts, (err, stdout) => {
      const out = err ? '' : String(stdout).trim()
      resolve(out === 'ours' || out === 'other' || out === 'gone' ? out : null)
    })
  })
}

// What a saved PID is now: 'ours', 'other', 'gone', or 'unknown' (Windows
// could not say). Only 'ours' is ever stopped.
export async function tunnelState(pid, { dataDir, queryState = processState }) {
  if (!pid) return 'gone'
  const state = await Promise.resolve()
    .then(() => queryState(pid, dataDir))
    .catch(() => null)
  return state || 'unknown'
}

// The cloudflared this Tessel started and that no share uses (Tessel quit
// without stopping them, and the share was not taken back): ended. Only the
// PIDs it wrote down, and only while each is still this exact cloudflared;
// one Windows could not tell about stays written down for the next try.
export async function endLeftoverTunnel(dataDir, { queryState, kill, keep = 0 }) {
  let ended = false
  for (const pid of readTunnelPids(dataDir)) {
    if (pid === keep) continue
    const state = await tunnelState(pid, { dataDir, queryState })
    if (state === 'unknown') continue
    forgetTunnelPid(dataDir, pid)
    if (state !== 'ours') continue
    try {
      kill(pid)
      ended = true
    } catch {
      /* gone meanwhile */
    }
  }
  return ended
}

// Quitting Tessel with a tunnel taken back after a restart: ended now, only
// while that PID still runs a cloudflared of this data folder (its full path:
// another Tessel's cloudflared is left alone). Tessel waits for PowerShell (a
// second or two, at most 3; a PowerShell started on its own would not run
// without a console). If it can't answer in time, the PID stays written down
// and the next Tessel ends it after the same check (endLeftoverTunnel): no
// weaker check (a program name alone) is ever used. The PID and the folder go
// in as variables, never into the script's text.
export function stopTunnelLater(dataDir, pid, { spawnSyncImpl = spawnSync, env = process.env } = {}) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  const script = `$ErrorActionPreference = 'Stop'; $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$env:TESSEL_TUNNEL_PID); if ($p -and $p.ExecutablePath -and $(${OURS_TEST})) { Stop-Process -Id $p.ProcessId -Force }`
  try {
    const r = spawnSyncImpl('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      windowsHide: true,
      stdio: 'ignore',
      timeout: 3000,
      env: { ...env, TESSEL_TUNNEL_PID: String(pid), TESSEL_TUNNEL_BIN: binDir(dataDir) }
    })
    // Ended, gone, or not ours (any more): nothing left to end.
    if (r && !r.error && r.status === 0) {
      forgetTunnelPid(dataDir, pid)
      return true
    }
  } catch {
    /* the next Tessel ends it */
  }
  return false
}

// Stops a tunnel by its PID (one this Tessel took back after a restart),
// only while that PID is still a cloudflared of this data folder, and
// forgets it.
export async function stopTunnelPid(dataDir, pid, { queryState, kill = (p) => process.kill(p) }) {
  const state = await tunnelState(pid, { dataDir, queryState })
  let stopped = false
  if (state === 'ours') {
    try {
      kill(pid)
      stopped = true
    } catch {
      /* already stopped */
    }
  }
  if (state !== 'unknown') forgetTunnelPid(dataDir, pid)
  return stopped
}

// A tunnel of the user's own Cloudflare account (a named tunnel), instead of
// a quick tunnel: an address of theirs that never changes, and none of the
// limits Cloudflare puts on account-less tunnels (a day of quick tunnels
// refused with 429, or given an address that never resolved, 2026-12-15).
// Set up once with cloudflared (tunnel login, create, route dns), then said
// in <dataDir>/liveshare-own-tunnel.json:
//   { "hostname": "live.example.com", "tunnel": "<its id>", "credentials": "<its .json file>" }
// The credentials file is cloudflared's own, read by cloudflared only: Tessel
// never opens it. -> { hostname, tunnel, credentials } or null (no file, or
// one that does not say all three as they must be: a quick tunnel is used).
const OWN_HOST_RE = /^(?=.{4,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/
const OWN_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const ownTunnelFile = (dataDir) => join(dataDir, 'liveshare-own-tunnel.json')
export function readOwnTunnel(dataDir) {
  let raw
  try {
    raw = JSON.parse(fs.readFileSync(ownTunnelFile(dataDir), 'utf8'))
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  const hostname = typeof raw.hostname === 'string' ? raw.hostname.trim().toLowerCase() : ''
  const tunnel = typeof raw.tunnel === 'string' ? raw.tunnel.trim().toLowerCase() : ''
  const credentials = typeof raw.credentials === 'string' ? raw.credentials : ''
  if (!OWN_HOST_RE.test(hostname) || hostname.endsWith('.trycloudflare.com') || !OWN_ID_RE.test(tunnel)) return null
  if (!isAbsolute(credentials) || /[\u0000-\u001f]/.test(credentials) || !fs.existsSync(credentials)) return null
  return { hostname, tunnel, credentials }
}
// cloudflared's config for it: that tunnel, its one hostname sent to the
// share's port, anything else refused. (A JSON string is a YAML string.)
export function ownTunnelConfig(own, port) {
  return [`tunnel: ${own.tunnel}`, `credentials-file: ${JSON.stringify(own.credentials)}`, 'ingress:', `  - hostname: ${own.hostname}`, `    service: http://127.0.0.1:${port}`, '  - service: http_status:404', ''].join('\n')
}

// Starts a tunnel to 127.0.0.1:port: the user's own when one is set up
// (readOwnTunnel), else a quick tunnel. Resolves { url, stop, pid } once
// Cloudflare gave the address (a quick tunnel) or the tunnel is connected
// (the user's own: its address is known); onExit(code) is called if it stops
// by itself (while this Tessel runs).
export function startTunnel({ exe, port, dataDir, spawnImpl = spawn, onExit, timeoutMs = START_TIMEOUT_MS, env = tunnelEnv(), own = readOwnTunnel(dataDir) }) {
  // An empty config of its own: a quick tunnel refuses to start when the
  // user's ~/.cloudflared/config.yml exists (a named tunnel of theirs).
  const config = join(dataDir, 'bin', own ? 'cloudflared-own.yml' : 'cloudflared-quick.yml')
  const log = logFile(dataDir)
  try {
    fs.mkdirSync(join(dataDir, 'bin'), { recursive: true })
    fs.writeFileSync(config, own ? ownTunnelConfig(own, port) : '')
    fs.rmSync(log, { force: true })
  } catch {
    /* cloudflared then reports what is wrong */
  }
  const args = own
    ? ['tunnel', '--no-autoupdate', '--config', config, '--logfile', log, '--management-diagnostics=false', 'run']
    : ['tunnel', '--no-autoupdate', '--config', config, '--logfile', log, '--management-diagnostics=false', '--url', `http://127.0.0.1:${port}`]
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawnImpl(exe, args, { windowsHide: true, detached: true, stdio: 'ignore', env })
    } catch (err) {
      reject(new TunnelError('start', (err && err.message) || ''))
      return
    }
    child.unref?.()
    // Its PID, for the next Tessel (to take the tunnel back, or end it),
    // added to the ones not yet seen ending.
    if (child.pid) writeTunnelPids(dataDir, [...readTunnelPids(dataDir).filter((x) => x !== child.pid), child.pid])
    const forgetPid = () => {
      if (child.pid) forgetTunnelPid(dataDir, child.pid)
    }
    let settled = false
    let poll = null
    const finish = () => {
      settled = true
      clearTimeout(timer)
      clearInterval(poll)
    }
    const stop = () => {
      try {
        child.kill()
      } catch {
        /* already stopped */
      }
      forgetPid()
    }
    // Its last words (the log's lines are JSON: their messages).
    const lastLines = () => {
      try {
        const message = (line) => {
          try {
            return String(JSON.parse(line).message || line)
          } catch {
            return line
          }
        }
        return fs.readFileSync(log, 'utf8').trim().split(/\r?\n/).slice(-3).map(message).join(' | ')
      } catch {
        return ''
      }
    }
    const timer = setTimeout(() => {
      if (settled) return
      finish()
      stop()
      reject(new TunnelError('timeout'))
    }, timeoutMs)
    poll = setInterval(() => {
      if (settled) return
      let text
      try {
        text = fs.readFileSync(log, 'utf8')
      } catch {
        return
      }
      const url = own ? (text.includes('Registered tunnel connection') ? `wss://${own.hostname}/` : null) : parseTunnelAddress(text)
      if (!url) return
      finish()
      resolve({ url, stop, pid: child.pid })
    }, LOG_POLL_MS)
    child.on('error', (err) => {
      if (settled) return
      finish()
      reject(new TunnelError('start', (err && err.message) || ''))
    })
    child.on('exit', (code) => {
      forgetPid()
      if (!settled) {
        finish()
        reject(new TunnelError('stopped', `${code}${lastLines() ? ': ' + lastLines() : ''}`))
        return
      }
      onExit?.(code)
    })
  })
}
