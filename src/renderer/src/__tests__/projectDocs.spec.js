// The sidebar's Markdown files line (components/sidebar/ProjectDocs.vue).
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ProjectDocs from '../components/sidebar/ProjectDocs.vue'
import { buildSidebarRows } from '../sidebarModel'
import { settings } from '../settings'
import { setMessages } from '../i18n'

const DAY = 86400_000
const NOW = Date.now()
const file = (rel, days, extra) => ({ rel, path: `C:\\app\\${rel}`, size: 1200, mtimeMs: NOW - days * DAY, createdMs: NOW - days * 2 * DAY, ...extra })
let answer
const make = () => mount(ProjectDocs, { props: { project: { id: 'w1', name: 'App', docsRoot: 'C:\\app' }, groupKey: 'repo:w1', now: NOW } })
beforeEach(() => {
  setMessages('en', {})
  settings.sidebarOpenDocs = []
  settings.sidebarDocsSort = 'modified'
  answer = { ok: true, total: 3, files: [file('README.md', 5), file('docs/a.md', 1), { ...file('MEMORY.md', 9), memory: true, limits: [{ agent: 'claude', kind: 'memory', used: 30_000, limit: 25_000, unit: 'bytes', effect: 'cut', over: true }] }] }
  window.shellApi = { listProjectDocs: vi.fn(async () => answer) }
})
const names = (w) => w.findAll('[data-test="docs-file"]').map((x) => x.find('.osb-others-branch').text())

describe('Markdown files line', () => {
  it('folded: the number and the warning; unfolded: names, dates, the limit; a click opens', async () => {
    const w = make()
    await flushPromises()
    expect(window.shellApi.listProjectDocs).toHaveBeenCalledWith({ root: 'C:\\app' })
    expect(w.find('[data-test="docs-count"]').text()).toBe('3')
    expect(w.find('[data-test="docs-over"]').exists()).toBe(true)
    expect(names(w)).toEqual([])
    await w.find('[data-test="docs-toggle"]').trigger('click')
    expect(settings.sidebarOpenDocs).toEqual(['repo:w1'])
    expect(names(w)).toEqual(['MEMORY.md', 'a.md', 'README.md'])
    const rows = w.findAll('[data-test="docs-file"]')
    expect(rows[2].text()).toMatch(/Modified 5.*ago\s*Created 10.*ago/)
    expect(rows[0].find('[data-test="docs-warning"]').text()).toContain("the end isn't loaded (30 kB of 25 kB)")
    expect(rows[0].attributes('title')).toContain('whatever the model')
    await rows[1].trigger('click')
    expect(w.emitted('open')).toEqual([['C:\\app\\docs/a.md']])
    await w.find('[data-test="docs-sort-name"]').trigger('click')
    expect(names(w)).toEqual(['MEMORY.md', 'a.md', 'README.md'].sort((a, b) => (a === 'MEMORY.md' ? -1 : b === 'MEMORY.md' ? 1 : 0)))
    w.unmount()
  })
  it("a host's memory cannot be opened: its path is copied; a host not connected says so", async () => {
    answer = { ok: true, total: 1, files: [{ rel: 'MEMORY.md', hostPath: '/h/MEMORY.md', memory: true, size: 5, mtimeMs: NOW, createdMs: null }] }
    settings.sidebarOpenDocs = ['repo:w1']
    const w = make()
    await flushPromises()
    await w.find('[data-test="docs-file"]').trigger('click')
    expect(w.emitted('copy')).toEqual([['/h/MEMORY.md']])
    expect(w.text()).toContain('Created: not known here')
    answer = { ok: false, notConnected: true }
    await w.find('[data-test="docs-refresh"]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test="docs-problem"]').text()).toContain('Connect the host')
    w.unmount()
  })
  it('a line per project that has a folder, only when asked', () => {
    const projects = [
      { id: 'a', name: 'A', cwd: 'C:\\a', docsRoot: 'C:\\a', panes: [], copies: [], worktrees: [] },
      { id: 'b', name: 'B', cwd: null, docsRoot: null, panes: [], copies: [], worktrees: [] }
    ]
    expect(buildSidebarRows(projects, { showDocs: true }).filter((r) => r.type === 'docs').map((r) => r.project.id)).toEqual(['a'])
    expect(buildSidebarRows(projects, {}).some((r) => r.type === 'docs')).toBe(false)
    expect(buildSidebarRows(projects, { showDocs: true, collapsedGroups: ['repo:a'] }).some((r) => r.type === 'docs')).toBe(false)
  })
})
