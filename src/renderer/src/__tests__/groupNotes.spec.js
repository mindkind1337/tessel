// A group's instruction (paneViews.js, App.vue syncGroupNotes, ViewTabs.vue,
// GroupNoteDialog.vue): written once, given to each agent of the group, and
// again to one that joins it or starts a new conversation. Never twice to
// the same conversation, never to another group's agents.
import { describe, expect, it, vi } from 'vitest'
import fs from 'fs'
import vm from 'vm'
import { join } from 'path'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { mount } from '@vue/test-utils'
import * as paneViews from '../paneViews'
import { rebuildLayout } from '../../../main/syncSchema'
import ViewTabs from '../components/ViewTabs.vue'
import GroupNoteDialog from '../components/GroupNoteDialog.vue'

const source = fs.readFileSync(join(process.cwd(), 'src/renderer/src/App.vue'), 'utf8').replace(/\r\n/g, '\n')
function slice(from, to) {
  const a = source.indexOf(from)
  const b = source.indexOf(to, a)
  if (a < 0 || b < 0) throw new Error(`App.vue changed: ${from}`)
  return source.slice(a, b)
}
const agent = (id, extra = {}) => ({ type: 'leaf', id, kind: 'agent', ...extra })
const row = (...ls) => ({ type: 'split', id: 'r', dir: 'row', children: ls })

function load(ws, { limits = {}, notice = false } = {}) {
  const workspaces = ref([ws])
  const sent = []
  const ctx = {
    ...paneViews,
    ref,
    computed,
    watch,
    workspaces,
    limits: reactive(limits),
    liveShare: { isGuestWs: (w) => !!w.guest },
    canGroupPanes: (w) => !!w && !w.guest,
    isAgentLeaf: (l) => !!l && (l.kind === 'agent' || l.kind === 'chat'),
    forEachLeaf: (node, fn) => {
      const walk = (n) => (n.type === 'leaf' ? fn(n) : n.children.forEach(walk))
      if (node) walk(node)
    },
    paneGroupList: (w) => [{ id: '', name: w.paneGroups.main || 'Group 1' }, ...w.paneGroups.list],
    paneGroupName: (w, l) => (l.paneGroup ? w.paneGroups.list.find((g) => g.id === l.paneGroup)?.name : w.paneGroups.main || 'Group 1'),
    wsById: (id) => workspaces.value.find((w) => w.id === id),
    scheduleSave: vi.fn(),
    showToast: vi.fn(),
    t: (_k, en, vars = {}) => en.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k]),
    noticeAgents: vi.fn((list, text) => {
      if (notice) sent.push({ id: list[0].id, text, notice: true })
      return notice
    }),
    deliverToAgent: vi.fn((id, text, meta) => sent.push({ id, text, meta })),
    Date,
    Number
  }
  vm.createContext(ctx)
  vm.runInContext(`${slice("// --- A group's instruction (paneViews.js)", '// The × of its tab: asked first.')}\nthis.api = { editGroupNote, saveGroupNote, syncGroupNotes, groupNoteEdit, toldGroupNote }`, ctx)
  return { api: ctx.api, sent, ws: workspaces.value[0], ctx }
}
const project = (tree, groups) => ({ id: 'ws1', cwd: 'C:/p', tree, paneGroups: groups })

describe('a group instruction: what is kept', () => {
  it('is cleaned, cut and saved with the groups', () => {
    expect(paneViews.cleanGroupNote('  a\r\nb\u0007 ')).toBe('a\nb')
    expect(paneViews.cleanGroupNote('x'.repeat(5000))).toHaveLength(paneViews.GROUP_NOTE_MAX)
    expect(paneViews.cleanGroupNote(12)).toBe('')
    const saved = paneViews.savedPaneGroups({ main: 'A', mainNote: ' only A ', list: [{ id: 'g-1', name: 'B', note: 'only B' }, { id: 'g-2', name: 'C', note: '  ' }], shown: '' })
    expect(saved).toEqual({ main: 'A', mainNote: 'only A', list: [{ id: 'g-1', name: 'B', note: 'only B' }, { id: 'g-2', name: 'C' }], shown: '' })
    expect(paneViews.paneGroupNote({ paneGroups: saved }, '')).toBe('only A')
    expect(paneViews.paneGroupNote({ paneGroups: saved }, 'g-1')).toBe('only B')
    expect(paneViews.paneGroupNote({ paneGroups: saved }, 'g-9')).toBe('')
    expect(paneViews.paneGroupNote({ paneGroups: null }, '')).toBe('')
  })

  it('never goes to another computer with the settings', () => {
    const out = rebuildLayout({
      version: 2,
      workspaces: [{ id: 'ws-1', name: 'p', cwd: null, paneGroups: { main: 'A', mainNote: 'x', list: [{ id: 'g-1', name: 'B', note: 'y' }], shown: '' }, tree: { type: 'leaf', id: 'pane-1', kind: 'shell', paneGroup: 'g-1', groupNoteTold: { key: 'k', session: '' } } }]
    })
    expect(JSON.stringify(out)).not.toMatch(/mainNote|"note"|groupNoteTold/)
  })

  it('is saved with the layout and found again', () => {
    expect(source).toContain('groupNoteTold: toldGroupNote(node.groupNoteTold),')
    expect(source).toContain('if (node && node.type === \'leaf\' && toldGroupNote(snap.groupNoteTold)) node.groupNoteTold = toldGroupNote(snap.groupNoteTold)')
    expect(source).toContain('next.groupNoteTold = node.groupNoteTold')
  })
})

describe('a group instruction: when an agent hears it', () => {
  const step = paneViews.groupNoteStep
  it('once per conversation, again in a new one', () => {
    expect(step(undefined, '', 's1')).toBe(null)
    expect(step(undefined, 'k1', '')).toEqual({ say: 'set', told: { key: 'k1', session: '' } })
    // Its conversation becomes known: kept, not said again.
    expect(step({ key: 'k1', session: '' }, 'k1', 's1')).toEqual({ say: null, told: { key: 'k1', session: 's1' } })
    expect(step({ key: 'k1', session: 's1' }, 'k1', 's1')).toBe(null)
    expect(step({ key: 'k1', session: 's1' }, 'k1', '')).toBe(null)
    expect(step({ key: 'k1', session: 's1' }, 'k1', 's2')).toEqual({ say: 'set', told: { key: 'k1', session: 's2' } })
    expect(step({ key: 'k1', session: 's1' }, 'k2', 's1')).toEqual({ say: 'set', told: { key: 'k2', session: 's1' } })
    expect(step({ key: 'k1', session: 's1' }, '', 's1')).toEqual({ say: 'gone', told: null })
  })
  it('the key follows the group and the words', () => {
    const key = paneViews.groupNoteKey
    expect(key('g-1', '')).toBe('')
    expect(key('g-1', 'a')).not.toBe(key('g-2', 'a'))
    expect(key('g-1', 'a')).not.toBe(key('g-1', 'b'))
    expect(key('', 'a')).toBe(key('', 'a'))
  })
})

describe('a group instruction: App.vue gives it', () => {
  const groups = () => ({ main: 'Shop', list: [{ id: 'g-1', name: 'Docs' }], shown: '' })

  it('to the agents of that group only, once', () => {
    const ws = project(row(agent('a'), agent('b', { paneGroup: 'g-1' }), { type: 'leaf', id: 'sh', kind: 'shell', paneGroup: 'g-1' }, agent('c', { paneGroup: 'g-1', worktree: { path: 'C:/copy' } })), groups())
    const { api, sent } = load(ws)
    api.editGroupNote(ws, 'g-1')
    expect(api.groupNoteEdit.value).toMatchObject({ id: 'g-1', name: 'Docs', note: '', agents: 1 })
    api.saveGroupNote('Only the docs.\nNot the shop.')
    expect(api.groupNoteEdit.value).toBe(null)
    expect(ws.paneGroups.list[0].note).toBe('Only the docs.\nNot the shop.')
    expect(sent.map((s) => s.id)).toEqual(['b'])
    expect(sent[0].text).toContain('"Docs"')
    expect(sent[0].text).toContain('Only the docs. / Not the shop.')
    expect(sent[0].text).not.toContain('\n')
    expect(sent[0].meta).toMatchObject({ source: 'tessel', scope: 'group', waitIdle: true })
    api.syncGroupNotes()
    expect(sent).toHaveLength(1)
  })

  it('again when saved again, to one that joins, and in a new conversation', () => {
    const ws = project(row(agent('a'), agent('b', { paneGroup: 'g-1', sessionId: 'sess-1' })), groups())
    const { api, sent } = load(ws)
    api.editGroupNote(ws, 'g-1')
    api.saveGroupNote('Only the docs.')
    api.editGroupNote(ws, 'g-1')
    api.saveGroupNote('Only the docs.')
    expect(sent.map((s) => s.id)).toEqual(['b', 'b'])
    ws.tree.children[0].paneGroup = 'g-1'
    api.syncGroupNotes()
    expect(sent.map((s) => s.id)).toEqual(['b', 'b', 'a'])
    ws.tree.children[1].sessionId = 'sess-2'
    api.syncGroupNotes()
    expect(sent.map((s) => s.id)).toEqual(['b', 'b', 'a', 'b'])
    api.syncGroupNotes()
    expect(sent).toHaveLength(4)
  })

  it('says when it no longer holds: removed, or the agent moved out', () => {
    const ws = project(row(agent('a', { paneGroup: 'g-1' }), agent('b', { paneGroup: 'g-1' })), { ...groups(), list: [{ id: 'g-1', name: 'Docs', note: 'Only the docs.' }] })
    const { api, sent } = load(ws)
    api.syncGroupNotes()
    expect(sent).toHaveLength(2)
    ws.tree.children[0].paneGroup = undefined
    api.syncGroupNotes()
    expect(sent[2]).toMatchObject({ id: 'a' })
    expect(sent[2].text).toContain('no longer holds')
    expect(ws.tree.children[0].groupNoteTold).toBeUndefined()
    api.editGroupNote(ws, 'g-1')
    api.saveGroupNote('   ')
    expect(ws.paneGroups.list[0].note).toBeUndefined()
    expect(sent[3]).toMatchObject({ id: 'b' })
    expect(sent[3].text).toContain('no longer holds')
    api.syncGroupNotes()
    expect(sent).toHaveLength(4)
  })

  it('the first group has its own', () => {
    const ws = project(row(agent('a'), agent('b', { paneGroup: 'g-1' })), groups())
    const { api, sent } = load(ws)
    api.editGroupNote(ws, '')
    api.saveGroupNote('Only the shop.')
    expect(ws.paneGroups.mainNote).toBe('Only the shop.')
    expect(sent.map((s) => s.id)).toEqual(['a'])
    expect(sent[0].text).toContain('"Shop"')
  })

  it('waits for an agent that sleeps or is out of usage; a team member reads it as a notice', () => {
    const ws = project(row(agent('a', { paneGroup: 'g-1', sleeping: true }), agent('b', { paneGroup: 'g-1' }), agent('c', { paneGroup: 'g-1', team: 'team-1' })), { ...groups(), list: [{ id: 'g-1', name: 'Docs', note: 'Only the docs.' }] })
    const { api, sent, ctx } = load(ws, { limits: { b: { at: 1 } }, notice: true })
    api.syncGroupNotes()
    expect(sent).toEqual([expect.objectContaining({ id: 'c', notice: true })])
    ws.tree.children[0].sleeping = false
    delete ctx.limits.b
    api.syncGroupNotes()
    expect(sent.map((s) => s.id)).toEqual(['c', 'a', 'b'])
    expect(ctx.deliverToAgent).toHaveBeenCalledTimes(2)
  })

  it('a new agent gets a moment to start; a guest of a shared project sets nothing', () => {
    const ws = project(row(agent('a', { paneGroup: 'g-1', launchedAt: Date.now() })), { ...groups(), list: [{ id: 'g-1', name: 'Docs', note: 'Only the docs.' }] })
    const { api, sent } = load(ws)
    api.syncGroupNotes()
    expect(sent[0].meta.notBefore).toBeGreaterThan(Date.now())
    const guest = { ...project(row(agent('a', { paneGroup: 'g-1' })), { ...groups(), list: [{ id: 'g-1', name: 'Docs', note: 'x' }] }), guest: true }
    const g = load(guest)
    g.api.editGroupNote(guest, 'g-1')
    expect(g.api.groupNoteEdit.value).toBe(null)
    g.api.syncGroupNotes()
    expect(g.sent).toEqual([])
  })

  it('what a layout says an agent was told is checked', () => {
    const { api } = load(project(agent('a'), groups()))
    expect(api.toldGroupNote({ key: 'g-1:3:abc', session: 's' })).toEqual({ key: 'g-1:3:abc', session: 's' })
    expect(api.toldGroupNote({ key: '', session: 's' })).toBeUndefined()
    expect(api.toldGroupNote({ key: 'k', session: 4 })).toEqual({ key: 'k', session: '' })
    expect(api.toldGroupNote('x')).toBeUndefined()
  })
})

describe('a group instruction: on screen', () => {
  it('each group tab has its button, lit when it has one', async () => {
    const editGroupNote = vi.fn()
    const w = mount(ViewTabs, {
      props: { leaves: [], shown: 'terminal', groups: { wsId: 'ws1', shown: '', full: false, list: [{ id: '', name: 'Shop', note: '', count: 1, waiting: 0, working: 0 }, { id: 'g-1', name: 'Docs', note: 'Only the docs.', count: 2, waiting: 0, working: 0 }] } },
      global: { provide: { panelCtx: { editGroupNote, paneGroupEdit: ref(null) } } }
    })
    const buttons = w.findAll('[data-test="group-note"]')
    expect(buttons).toHaveLength(2)
    expect(buttons[0].classes()).not.toContain('on')
    expect(buttons[1].classes()).toContain('on')
    expect(w.findAll('[data-test="view-tab"]')[1].attributes('title')).toContain('Only the docs.')
    await buttons[1].trigger('click')
    expect(editGroupNote).toHaveBeenCalledWith('ws1', 'g-1')
    expect(w.emitted('select')).toBeUndefined()
  })

  it('a browser tab says when an agent drives its page', () => {
    const page = (id, extra) => ({ type: 'leaf', id, kind: 'browser', url: 'https://example.com/', title: 'Example', ...extra })
    const w = mount(ViewTabs, { props: { leaves: [page('b1', { agentDriving: 'Ada' }), page('b2'), page('b3', { agentDriving: true })], shown: 'b2' } })
    const tabs = w.findAll('[data-test="view-tab"]').slice(1)
    expect(tabs.map((x) => x.classes().includes('driven'))).toEqual([true, false, true])
    expect(tabs.map((x) => x.find('[data-test="view-tab-agent"]').exists())).toEqual([true, false, true])
    expect(tabs[0].attributes('title')).toBe('Ada is driving\nhttps://example.com/')
    expect(tabs[1].attributes('title')).toBe('https://example.com/')
    expect(tabs[2].attributes('title')).toContain('Agent driving')
  })

  it('the dialog saves what is typed, removes it, or cancels', async () => {
    const w = mount(GroupNoteDialog, { props: { name: 'Docs', note: 'Only the docs.', agents: 2 }, attachTo: document.body })
    await nextTick()
    expect(document.activeElement).toBe(w.find('[data-test="group-note-input"]').element)
    expect(w.find('[data-test="group-note-agents"]').text()).toContain('2 agents')
    await w.find('[data-test="group-note-input"]').setValue('Docs and the site.')
    await w.find('[data-test="group-note-save"]').trigger('click')
    expect(w.emitted('save')[0]).toEqual(['Docs and the site.'])
    await w.find('[data-test="group-note-clear"]').trigger('click')
    expect(w.emitted('save')[1]).toEqual([''])
    await w.find('[data-test="group-note-cancel"]').trigger('click')
    expect(w.emitted('cancel')).toHaveLength(1)
    w.unmount()
    const empty = mount(GroupNoteDialog, { props: { name: 'Docs', note: '', agents: 0 } })
    expect(empty.find('[data-test="group-note-clear"]').exists()).toBe(false)
    expect(empty.find('[data-test="group-note-save"]').attributes('disabled')).toBeDefined()
    expect(empty.find('[data-test="group-note-agents"]').text()).toContain('No agent')
  })
})
