// A project's Markdown files (projectDocs.js), on this PC and on a host (a
// fake one: Git for Windows' sh on a temporary folder).
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createProjectDocs, parseRemoteDocs, docRows, countLines, MAX_DOCS } from '../projectDocs'
import { claudeProjectSlug } from '../contextCost/rulesFiles'
import { createRemoteFs } from '../remoteFs'
import { remoteRoot, childPath } from '../../shared/remotePath'
import { gitSh, fakeSpawn, posixPath } from './fixtures/fakeSsh'

let tmp, home, project
const write = (file, text) => {
  fs.mkdirSync(join(file, '..'), { recursive: true })
  fs.writeFileSync(file, text)
}
beforeAll(() => {
  tmp = fs.realpathSync.native(fs.mkdtempSync(join(os.tmpdir(), 'tessel-docs-')))
  home = join(tmp, 'home')
  project = join(tmp, 'app')
  write(join(project, 'README.md'), '# App\n')
  write(join(project, 'docs', 'Guide été.MD'), 'x')
  write(join(project, 'src', 'a.js'), 'x')
  write(join(project, 'node_modules', 'dep', 'README.md'), 'x')
  write(join(project, 'CLAUDE.local.md'), 'é'.repeat(39_000))
  fs.utimesSync(join(project, 'README.md'), 1_700_000_000, 1_700_000_000)
  write(join(home, '.claude', 'projects', claudeProjectSlug(project), 'memory', 'MEMORY.md'), '- a line\n'.repeat(201))
})
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }))
const docs = (extra) => createProjectDocs({ home, env: () => ({}), ...extra })
const rels = (res) => res.files.map((f) => f.rel)

describe('on this PC', () => {
  it('a folder that is not a repository: its files, heavy folders left out, dates, memory first', async () => {
    const res = await docs().listDocs({ root: project })
    expect(res.ok).toBe(true)
    expect(rels(res)[0]).toBe('MEMORY.md')
    expect(rels(res).slice(1).sort()).toEqual(['CLAUDE.local.md', 'README.md', 'docs/Guide été.MD'])
    const readme = res.files.find((f) => f.rel === 'README.md')
    expect(readme.mtimeMs).toBe(1_700_000_000_000)
    expect(readme.path).toBe(join(project, 'README.md'))
    expect(readme.createdMs === null || readme.createdMs > 1_600_000_000_000).toBe(true)
    expect(res.files[0]).toMatchObject({ memory: true, lines: 201 })
    expect(res.files[0].limits[0]).toMatchObject({ unit: 'lines', over: true })
    // 78,000 bytes, 39,000 characters: under Claude's warning.
    expect(res.files.find((f) => f.rel === 'CLAUDE.local.md')).toMatchObject({ chars: 39_000, limits: [{ over: false }] })
  })
  it("a repository: git's list, an ignored agent file kept, a deleted one left out", async () => {
    const repo = join(tmp, 'repo')
    for (const n of ['a.md', 'gone.md', 'secret.md', 'CLAUDE.local.md']) write(join(repo, n), 'x')
    write(join(repo, '.gitignore'), 'secret.md\nCLAUDE.local.md\n')
    execFileSync('git', ['init', '-q'], { cwd: repo })
    execFileSync('git', ['add', 'a.md', 'gone.md'], { cwd: repo })
    fs.rmSync(join(repo, 'gone.md'))
    expect(rels(await docs().listDocs({ root: repo })).sort()).toEqual(['CLAUDE.local.md', 'a.md'])
  })
  it('no folder: says so', async () => {
    expect((await docs().listDocs({ root: join(tmp, 'nope') })).ok).toBe(false)
    expect((await docs().listDocs({})).ok).toBe(false)
  })
  it('many files: the newest, and those with a limit', () => {
    const files = Array.from({ length: MAX_DOCS + 5 }, (_, i) => ({ rel: i ? `n${i}.md` : 'AGENTS.md', size: 1, mtimeMs: i }))
    const res = docRows(files)
    expect(res.total).toBe(MAX_DOCS + 5)
    expect(res.files).toHaveLength(MAX_DOCS + 1)
    expect(res.files.at(-1).rel).toBe('AGENTS.md')
    expect(countLines('a\nb\n')).toBe(2)
    expect(countLines('a\nb')).toBe(2)
  })
})

describe('on a host', () => {
  it('reads the answer; odd lines and paths dropped', () => {
    const res = parseRemoteDocs(['M 210 9000 1700000000 0 /h/.claude/projects/x/memory/MEMORY.md', '12 1700000001 1690000000 /srv/app/./docs/a b.md', '5 1700000002 - /srv/app/./b.md', '5 1700000002 0 /srv/app/./../x.md', 'junk'].join('\n'))
    expect(res.memory).toEqual({ rel: 'MEMORY.md', hostPath: '/h/.claude/projects/x/memory/MEMORY.md', size: 9000, mtimeMs: 1.7e12, createdMs: null, memory: true, lines: 210 })
    expect(res.files).toEqual([
      { rel: 'docs/a b.md', size: 12, mtimeMs: 1700000001000, createdMs: 1.69e12 },
      { rel: 'b.md', size: 5, mtimeMs: 1700000002000, createdMs: null }
    ])
  })
  it.runIf(!!gitSh)('lists the files through the shell; not connected: no sign-in', async () => {
    let connected = true
    const hosts = {
      launchFor: () => ({ ok: true, file: 'ssh.exe', args: ['box'], name: 'Box', target: { id: 'ssh-test1' } }),
      get: () => ({ id: 'ssh-test1', label: 'Box' }),
      sharedConnected: () => connected,
      paneStarted() {}, paneConnected() {}, paneClosing() {}, paneExited() {}
    }
    const spawnImpl = (file, args, opts = {}) => fakeSpawn({ home })(file, args, { ...opts, env: { ...(opts.env || process.env), CLAUDE_CONFIG_DIR: '' } })
    const rfs = createRemoteFs({ hosts, spawnImpl })
    try {
      const root = remoteRoot('ssh-test1', posixPath(project))
      rfs.setRoots([root])
      write(join(home, '.claude', 'projects', posixPath(project).replace(/[^a-zA-Z0-9]/g, '-'), 'memory', 'MEMORY.md'), 'x\n'.repeat(300))
      const res = await rfs.listDocs({ root })
      expect(res).toMatchObject({ ok: true })
      expect(rels(res).slice(1).sort()).toEqual(['CLAUDE.local.md', 'README.md', 'docs/Guide été.MD'])
      expect(res.files[0]).toMatchObject({ memory: true, lines: 300 })
      expect(res.files.find((f) => f.rel === 'README.md')).toMatchObject({ mtimeMs: 1_700_000_000_000, path: childPath(root, 'README.md') })
      rfs.closeHost('ssh-test1')
      connected = false
      expect(await rfs.listDocs({ root })).toMatchObject({ ok: false, notConnected: true })
    } finally {
      rfs.close()
    }
  }, 60_000)
})
