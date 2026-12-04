// Claude Code and Codex behind on an SSH host: the version the host's check
// found, whether a later one is out, and the command that updates the copy
// the host really runs (never one Tessel does not recognise).
import { describe, it, expect } from 'vitest'
import { newerVersion, hostInstalledVersion, remoteUpdatePlan, remoteUpdateLine, hostUpdateRows, hostUpdateTold } from '../hostAgentUpdates'

const st = (host, tops = {}) => ({ hostId: 'ssh-box', label: 'box', claude: '/home/u/.local/bin/claude', codex: '/usr/bin/codex', ...tops, host: { npm: '/usr/bin/npm', installs: {}, ...host } })

describe('versions', () => {
  it('a later release is newer; the same numbers (a pre-release too) are not; what is not a version never is', () => {
    expect(newerVersion('0.172.0', '0.160.1')).toBe(true)
    expect(newerVersion('0.160.1', '0.172.0')).toBe(false)
    expect(newerVersion('1.0.0', '0.999.999')).toBe(true)
    expect(newerVersion('0.172.0', '0.172.0-alpha.3')).toBe(false)
    expect(newerVersion('2.1', '2.0.9')).toBe(true)
    expect(newerVersion('latest', '1.0.0')).toBe(false)
    expect(newerVersion('1.0.0', null)).toBe(false)
  })

  it('what the host runs: Codex its --version, Claude Code its files; an agent not found has none', () => {
    const s = st({ codexVersion: '0.160.1', claudeVersion: '2.1.3' })
    expect(hostInstalledVersion('codex', s)).toBe('0.160.1')
    expect(hostInstalledVersion('claude', s)).toBe('2.1.3')
    expect(hostInstalledVersion('codex', st({ codexVersion: '0.160.1' }, { codex: null }))).toBe(null)
    expect(hostInstalledVersion('gemini', s)).toBe(null)
    expect(hostInstalledVersion('codex', st({ codexVersion: 'x' }))).toBe(null)
    expect(hostInstalledVersion('codex', null)).toBe(null)
  })
})

describe('the update on the host', () => {
  const npmInst = (real, writable, npm) => ({ codex: { real, writable, npm } })

  it('npm in a system folder: sudo; always that folder\'s npm first on PATH and its prefix named (never another npm\'s copy)', () => {
    expect(remoteUpdatePlan('codex', st({ installs: npmInst('/usr/lib/node_modules/@openai/codex/bin/codex.js', false, true) }))).toEqual({
      command: `sudo env PATH='/usr/bin':"$PATH" npm install -g --prefix '/usr' @openai/codex@latest`,
      source: 'https://www.npmjs.com/package/@openai/codex',
      sudo: true,
      kind: 'npm'
    })
    // Root's own (or a folder of yours there): no sudo.
    expect(remoteUpdatePlan('codex', st({ installs: npmInst('/usr/lib/node_modules/@openai/codex/bin/codex.js', true, true) })).command).toBe(`env PATH='/usr/bin':"$PATH" npm install -g --prefix '/usr' @openai/codex@latest`)
  })

  it('nvm: that Node.js version\'s own npm first on the PATH, never sudo', () => {
    const p = remoteUpdatePlan('codex', st({ installs: npmInst('/home/u/.nvm/versions/node/v22.4.0/lib/node_modules/@openai/codex/bin/codex.js', true, true) }))
    expect(p.command).toBe(`env PATH='/home/u/.nvm/versions/node/v22.4.0/bin':"$PATH" npm install -g --prefix '/home/u/.nvm/versions/node/v22.4.0' @openai/codex@latest`)
    expect(p.sudo).toBe(false)
  })

  it('a prefix without npm (installed with --prefix): the host\'s npm, into that folder', () => {
    const inst = npmInst('/home/u/.local/lib/node_modules/@openai/codex/bin/codex.js', true, false)
    expect(remoteUpdatePlan('codex', st({ installs: inst })).command).toBe(`env PATH='/usr/bin':"$PATH" npm install -g --prefix '/home/u/.local' @openai/codex@latest`)
    expect(remoteUpdatePlan('codex', st({ installs: inst, npm: '/opt/node/bin/npm' })).command).toBe(`env PATH='/opt/node/bin':"$PATH" npm install -g --prefix '/home/u/.local' @openai/codex@latest`)
    // No npm on the host at all: no command.
    expect(remoteUpdatePlan('codex', st({ installs: inst, npm: null }))).toBe(null)
  })

  it('a path that would not type as it shows (a quote, "!", a backslash, an invisible or direction-changing character): no command', () => {
    for (const odd of ["o'brien", 'a!b', 'a\\b', 'a\u202eb', 'a\u200bb', 'a\u0085b', 'a\nb']) {
      expect(remoteUpdatePlan('codex', st({ installs: npmInst(`/home/${odd}/lib/node_modules/@openai/codex/bin/codex.js`, true, true) }))).toBe(null)
    }
    // Spaces, "$" and backticks are plain text between single quotes.
    expect(remoteUpdatePlan('codex', st({ installs: npmInst('/home/a b/$x`y`/lib/node_modules/@openai/codex/bin/codex.js', true, true) })).command).toBe(
      `env PATH='/home/a b/$x\`y\`/bin':"$PATH" npm install -g --prefix '/home/a b/$x\`y\`' @openai/codex@latest`
    )
  })

  it('Claude Code: its npm package, or its native build\'s own update', () => {
    expect(remoteUpdatePlan('claude', st({ installs: { claude: { real: '/usr/lib/node_modules/@anthropic-ai/claude-code/cli.js', writable: true, npm: true } } })).command).toBe(
      `env PATH='/usr/bin':"$PATH" npm install -g --prefix '/usr' @anthropic-ai/claude-code@latest`
    )
    expect(remoteUpdatePlan('claude', st({ installs: { claude: { real: '/home/u/.local/share/claude/versions/2.1.3', writable: null, npm: null } } }))).toEqual({
      command: "'/home/u/.local/bin/claude' update",
      source: 'https://code.claude.com/docs/en/setup',
      sudo: false,
      kind: 'native'
    })
  })

  it('anything Tessel does not recognise has no command: another install, a path with a quote, another agent\'s package', () => {
    expect(remoteUpdatePlan('codex', st({ installs: { codex: { real: '/usr/local/bin/codex', writable: null, npm: null } } }))).toBe(null)
    expect(remoteUpdatePlan('codex', st({ installs: {} }))).toBe(null)
    expect(remoteUpdatePlan('codex', st({ installs: npmInst("/home/o'brien/lib/node_modules/@openai/codex/bin/codex.js", true, true) }))).toBe(null)
    expect(remoteUpdatePlan('codex', st({ installs: npmInst('/lib/node_modules/@openai/codex/bin/codex.js', true, true) }))).toBe(null)
    expect(remoteUpdatePlan('codex', st({ installs: npmInst('/usr/lib/node_modules/@evil/codex/bin/codex.js', true, true) }))).toBe(null)
    // Not known whether the folder is yours: no guess.
    expect(remoteUpdatePlan('codex', st({ installs: npmInst('/usr/lib/node_modules/@openai/codex/bin/codex.js', null, true) }))).toBe(null)
    expect(remoteUpdatePlan('claude', st({ installs: { claude: { real: '/home/u/.local/share/claude/versions/2.1.3', writable: null, npm: null } } }, { claude: "/home/o'b/claude" }))).toBe(null)
    expect(remoteUpdatePlan('gemini', st({}))).toBe(null)
    expect(remoteUpdatePlan('codex', null)).toBe(null)
  })

  it('the line typed: the command, then the shell ends when it worked', () => {
    expect(remoteUpdateLine('npm install -g x@latest')).toBe('npm install -g x@latest && exit')
    expect(remoteUpdateLine('')).toBe(null)
  })
})

describe('the rows of Settings', () => {
  it('one per agent known on a host, by host then agent; behind only when the latest is later', () => {
    const state = {
      hosts: {
        'ssh-b': { label: 'zeta', st: st({ codexVersion: '0.172.0' }, { claude: null }) },
        'ssh-a': {
          label: 'alpha',
          st: st({ codexVersion: '0.160.1', claudeVersion: '2.1.3', installs: { codex: { real: '/usr/lib/node_modules/@openai/codex/bin/codex.js', writable: true, npm: true } } })
        }
      },
      latest: { codex: '0.172.0' }
    }
    expect(hostUpdateRows(state)).toEqual([
      { hostId: 'ssh-a', label: 'alpha', id: 'claude', installed: '2.1.3', latest: null, update: false, plan: false },
      { hostId: 'ssh-a', label: 'alpha', id: 'codex', installed: '0.160.1', latest: '0.172.0', update: true, plan: true },
      { hostId: 'ssh-b', label: 'zeta', id: 'codex', installed: '0.172.0', latest: '0.172.0', update: false, plan: false }
    ])
  })

  it('Codex from its own installer: its own update, by the command the host runs; another build: none', () => {
    const st = (real) => ({ codex: '/home/u/.local/bin/codex', host: { codexVersion: '0.164.0', installs: { codex: { real, writable: null, npm: null } } } })
    const plan = { command: "'/home/u/.local/bin/codex' update", source: 'https://github.com/openai/codex', sudo: false, kind: 'standalone' }
    expect(remoteUpdatePlan('codex', st('/home/u/.codex/packages/standalone/releases/0.164.0-x86_64-unknown-linux-musl/bin/codex'))).toEqual(plan)
    // A host without readlink -f: one link followed.
    expect(remoteUpdatePlan('codex', st('/home/u/.codex/packages/standalone/current/bin/codex'))).toEqual(plan)
    expect(remoteUpdateLine(plan.command)).toBe("'/home/u/.local/bin/codex' update && exit")
    // An older release: codex at the top of its folder.
    expect(remoteUpdatePlan('codex', st('/home/u/.codex/packages/standalone/releases/0.130.0-x86_64-unknown-linux-musl/codex'))).toEqual(plan)
    expect(remoteUpdatePlan('codex', st('/opt/codex/bin/codex'))).toBe(null)
    expect(remoteUpdatePlan('codex', st('/home/u/.codex/packages/standalone/releases/x/bin/other'))).toBe(null)
    // Claude Code is never updated with Codex's command.
    expect(remoteUpdatePlan('claude', { claude: '/home/u/.local/bin/claude', host: { installs: { claude: { real: '/home/u/.codex/packages/standalone/current/bin/codex', writable: null, npm: null } } } })).toBe(null)
    // A command path that would not type as it shows: none.
    expect(remoteUpdatePlan('codex', { ...st('/home/u/.codex/packages/standalone/current/bin/codex'), codex: "/home/u/it's/codex" })).toBe(null)
  })

  it('still behind a day later: told again, once that day', () => {
    const kept = {}
    const storage = { getItem: (k) => kept[k] || null, setItem: (k, v) => (kept[k] = v) }
    const day = 24 * 60 * 60 * 1000
    expect(hostUpdateTold('ssh-a', 'codex', '0.174.0', storage, 10 * day + 5)).toBe(false)
    expect(hostUpdateTold('ssh-a', 'codex', '0.174.0', storage, 10 * day + day - 1)).toBe(true)
    expect(hostUpdateTold('ssh-a', 'codex', '0.174.0', storage, 11 * day + 5)).toBe(false)
    expect(hostUpdateTold('ssh-a', 'codex', '0.174.0', storage, 11 * day + 9)).toBe(true)
    // A value kept by an earlier Tessel (the version alone): told again once.
    kept['tessel.hostAgentUpdatesTold'] = JSON.stringify({ 'ssh-a|codex': '0.174.0' })
    expect(hostUpdateTold('ssh-a', 'codex', '0.174.0', storage, 12 * day)).toBe(false)
    expect(hostUpdateTold('ssh-a', 'codex', '0.174.0', storage, 12 * day + 1)).toBe(true)
  })

  it('a new version on a host is told once, kept; the next version is told again', () => {
    const kept = new Map()
    const storage = { getItem: (k) => kept.get(k) || null, setItem: (k, v) => kept.set(k, v) }
    expect(hostUpdateTold('ssh-a', 'codex', '0.172.0', storage)).toBe(false)
    expect(hostUpdateTold('ssh-a', 'codex', '0.172.0', storage)).toBe(true)
    expect(hostUpdateTold('ssh-b', 'codex', '0.172.0', storage)).toBe(false)
    expect(hostUpdateTold('ssh-a', 'codex', '0.173.0', storage)).toBe(false)
    // Unreadable storage: told, never a throw.
    expect(hostUpdateTold('ssh-a', 'codex', '1.0.0', { getItem: () => '{', setItem: () => { throw new Error('full') } })).toBe(false)
  })
})
