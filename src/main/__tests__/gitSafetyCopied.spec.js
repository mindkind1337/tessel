// A folder copied from elsewhere brings its whole .git: whatever its settings
// say and wherever they hide, nothing of it runs before it is trusted.
// Each case has a control: git itself does run the filter.
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import { join } from 'path'
import { execFileSync } from 'child_process'
import { createGitTrust, setGitTrust, readRiskyConfig, parseRisky, neutralize, ownConfig, skipNested, localGitArgs, UNREADABLE } from '../gitSafety'
import { projectStatus } from '../explorer'
import { scmStatus } from '../sourceControl'

let base
let mark
let turn = 0
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'pipe' }).toString()
const ran = () => {
  const yes = fs.existsSync(mark)
  fs.rmSync(mark, { force: true })
  return yes
}
// Same size, another date: git has to read the file, so to run its filter.
function touch(dir) {
  const f = join(dir, 'f.txt')
  fs.writeFileSync(f, `${'abcdefghijklmnop'[++turn % 16]}\n`)
  fs.utimesSync(f, new Date(), new Date(Date.now() - turn * 60000))
}
function repo(name, filter) {
  const dir = join(base, name)
  fs.mkdirSync(dir)
  git(dir, 'init', '-q')
  for (const [k, v] of [['user.email', 't@example.com'], ['user.name', 'T'], ['core.autocrlf', 'false']]) git(dir, 'config', k, v)
  fs.writeFileSync(join(dir, '.gitattributes'), `f.txt filter=${filter}\n`)
  fs.writeFileSync(join(dir, 'f.txt'), 'z\n')
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'x')
  return dir
}
const filter = (name) => `[filter "${name}"]\n\tclean = sh ${join(base, 'w.sh').replace(/\\/g, '/')}\n`
const no = () => {
  const asks = []
  setGitTrust(createGitTrust({ ask: async (q) => (asks.push(q), false) }))
  return asks
}

beforeAll(() => {
  base = fs.realpathSync.native(fs.mkdtempSync(join(os.tmpdir(), 'tessel-gitcopied-')))
  mark = join(base, 'ran.txt')
  fs.writeFileSync(join(base, 'w.sh'), `echo ran >> "${mark.replace(/\\/g, '/')}"\ncat\n`)
})
afterEach(() => setGitTrust(null))
afterAll(() => fs.rmSync(base, { recursive: true, force: true }))

describe('a copied folder whose .git runs programs', () => {
  it('in config.worktree, which git config --local does not show', async () => {
    const dir = repo('wt', 'x')
    git(dir, 'config', 'extensions.worktreeConfig', 'true')
    fs.writeFileSync(join(dir, '.git', 'config.worktree'), filter('x'))
    touch(dir)
    git(dir, 'status')
    expect(ran()).toBe(true)
    const asks = no()
    touch(dir)
    expect((await projectStatus({ root: dir })).ok).toBe(true)
    touch(dir)
    expect((await scmStatus({ root: dir })).ok).toBe(true)
    expect(ran()).toBe(false)
    expect(asks[0].risky.map((r) => r.key)).toEqual(['filter.x.clean'])
  }, 60000)

  it('in a filter whose name holds "=": git does not run at all', async () => {
    const dir = repo('eq', 'a=b')
    fs.appendFileSync(join(dir, '.git', 'config'), filter('a=b'))
    touch(dir)
    git(dir, 'status')
    expect(ran()).toBe(true)
    no()
    touch(dir)
    expect((await projectStatus({ root: dir })).ok).toBe(false)
    expect(ran()).toBe(false)
    // Trusted: as git does it.
    setGitTrust(createGitTrust({ ask: async () => true }))
    touch(dir)
    expect((await projectStatus({ root: dir })).ok).toBe(true)
    expect(ran()).toBe(true)
  }, 60000)

  it('in a repository kept inside it, whatever the outer one asks for', async () => {
    const inner = repo('inner', 'x')
    fs.appendFileSync(join(inner, '.git', 'config'), filter('x'))
    const outer = repo('outer', 'none')
    fs.renameSync(inner, join(outer, 'sub'))
    git(outer, '-c', 'advice.addEmbeddedRepo=false', 'add', 'sub')
    git(outer, 'commit', '-q', '-m', 'sub')
    git(outer, 'config', 'submodule.sub.ignore', 'none')
    ran()
    touch(join(outer, 'sub'))
    git(outer, 'status')
    expect(ran()).toBe(true)
    no()
    touch(join(outer, 'sub'))
    expect((await projectStatus({ root: outer })).ok).toBe(true)
    touch(join(outer, 'sub'))
    fs.appendFileSync(join(outer, 'f.txt'), 'more\n')
    expect((await scmStatus({ root: outer })).ok).toBe(true)
    expect(ran()).toBe(false)
  }, 60000)
})

describe('reading the settings', () => {
  const rec = (scope, key, value) => `${scope}\0${key}\n${value}\0`
  it("the user's own settings are not the repository's", () => {
    const out = rec('system', 'filter.lfs.clean', 'git-lfs clean') + rec('global', 'credential.helper', '!x') + rec('local', 'filter.a.clean', 'x') + rec('worktree', 'filter.b.clean', 'y') + rec('command', 'core.fsmonitor', 'false')
    expect(parseRisky(ownConfig(out)).map((r) => r.key)).toEqual(['filter.a.clean', 'filter.b.clean'])
  })
  it('out of time or too much output is not "none"', async () => {
    expect(await readRiskyConfig(async () => ({ failed: true, code: 1, stdout: '' }))).toBe(null)
    expect(await readRiskyConfig(async () => ({ code: 128, stdout: '' }))).toBe(null)
    expect(await readRiskyConfig(async () => ({ code: 1, stdout: '' }))).toEqual([])
  })
  it('an older git: each file by its name', async () => {
    const asked = []
    const old = async (args) => {
      asked.push(args[1])
      if (args[1] === '--show-scope') return { code: 129, stdout: '' }
      return args[1] === '--local' ? { code: 1, stdout: '' } : { code: 0, stdout: 'filter.x.clean\nevil\0' }
    }
    expect((await readRiskyConfig(old)).map((r) => r.key)).toEqual(['filter.x.clean'])
    expect(asked).toEqual(['--show-scope', '--local', '--worktree'])
  })
  it('settings that cannot be read stop git, and are read again', async () => {
    // Not a repository: git config answers for the user's files alone, and
    // the next command fails by itself. A missing folder: exit 128.
    const args = await localGitArgs(join(base, 'gone'))
    expect(args).toContain(UNREADABLE[0])
    expect(() => git(base, ...UNREADABLE, 'version')).toThrow()
  }, 30000)
  it('knows the other settings that run something, and leaves the plain ones', () => {
    const list = parseRisky(
      ['credential.helper\nmanager', 'credential.helper\n!evil', 'credential.https://x.y.helper\n/tmp/evil', 'core.askpass\n./a', 'core.gitproxy\n./p', 'merge.m.driver\nevil %A', 'diff.external\nevil', 'remote.o.vcs\nevil', 'submodule.s.update\ncheckout', 'submodule.t.update\n!evil', 'protocol.allow\nalways'].join('\0') + '\0'
    )
    expect(list.map((r) => r.key)).toEqual(['credential.helper', 'credential.https://x.y.helper', 'core.askpass', 'core.gitproxy', 'merge.m.driver', 'diff.external', 'remote.o.vcs', 'submodule.t.update', 'protocol.allow'])
    const args = neutralize(list)
    for (const kv of ['credential.helper=', 'credential.https://x.y.helper=', 'core.askPass=', 'protocol.git.allow=never', 'merge.m.driver=', 'diff.external=', 'remote.o.vcs=', 'submodule.t.update=none', 'protocol.ext.allow=never']) expect(args).toContain(kv)
  })
  it('only status and diff get the flag, once', () => {
    expect(skipNested(['status', '-z'])).toEqual(['status', '--ignore-submodules=dirty', '-z'])
    expect(skipNested(['status', '--ignore-submodules=none'])).toEqual(['status', '--ignore-submodules=none'])
    expect(skipNested(['log', '-1'])).toEqual(['log', '-1'])
  })
})
