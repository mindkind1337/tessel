// Groups of panes (paneViews.js, App.vue, PaneGrid.vue, ViewTabs.vue): a
// project's terminals and agents in groups, one on screen at a time. Nothing
// is ever closed, restarted, mounted again or lost by a group: that is what
// these check, on App.vue's own code.
import { describe, expect, it, vi } from 'vitest'
import fs from 'fs'
import vm from 'vm'
import { join } from 'path'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { mount } from '@vue/test-utils'
import * as paneViews from '../paneViews'
import * as paneGrid from '../paneGrid'
import { hostLayoutFromWorkspace } from '../liveShareLayout'
import { rebuildLayout } from '../../../main/syncSchema'
import PaneGrid from '../components/PaneGrid.vue'
import ViewTabs from '../components/ViewTabs.vue'

vi.mock('../components/SplitNode.vue', async () => {
  const { defineComponent, h, onMounted } = await import('vue')
  return {
    default: defineComponent({
      name: 'SplitNode',
      props: { node: Object },
      setup(props) {
        onMounted(() => {
          const m = (globalThis.__groupMounts ||= {})
          m[props.node.id] = (m[props.node.id] || 0) + 1
        })
        return () => h('div', { class: 'pane', 'data-pane-id': props.node.id })
      }
    })
  }
})

const source = fs.readFileSync(join(process.cwd(), 'src/renderer/src/App.vue'), 'utf8').replace(/\r\n/g, '\n')
function slice(from, to) {
  const a = source.indexOf(from)
  const b = source.indexOf(to, a)
  if (a < 0 || b < 0) throw new Error(`App.vue changed: ${from}`)
  return source.slice(a, b)
}
function fnSource(head) {
  const start = source.indexOf(head)
  const end = source.indexOf('\n}\n', start)
  if (start < 0 || end < 0) throw new Error(`App.vue changed: ${head}`)
  return source.slice(start, end + 2)
}
const leaf = (id, extra = {}) => reactive({ type: 'leaf', id, kind: 'shell', ...extra })
const ids = (node) => (!node ? [] : node.type === 'leaf' ? [node.id] : node.children.flatMap(ids))
const row = (...ls) => reactive({ type: 'split', id: 'r-' + ls[0].id, dir: 'row', sizes: ls.map(() => 100 / ls.length), children: ls })

function load({ tree, activeId, settings = {}, paneGroups = null } = {}) {
  const workspaces = ref([])
  const currentWsId = ref('ws1')
  let n = 0
  const ctx = {
    ...paneViews,
    ...paneGrid,
    computed,
    ref,
    reactive,
    watch,
    nextTick: (fn) => Promise.resolve().then(fn),
    t: (_k, en, vars = {}) => en.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k]),
    workspaces,
    currentWsId,
    currentWs: computed(() => workspaces.value.find((w) => w.id === currentWsId.value) || null),
    maximizedId: ref(null),
    newId: (p) => `${p}-${++n}`,
    settings: reactive({ confirmCloseAgent: false, tileNewPanes: true, ...settings }),
    hasNoTerminal: (l) => ['editor', 'browser', 'chat'].includes(l.kind),
    liveShare: { notHere: vi.fn(), isGuestWs: () => false, isGuestLeaf: () => false, state: { guest: { state: 'off' } } },
    createLeaf: vi.fn(async (_s, agent, _cwd, worktree) => leaf(`pane-new${++n}`, { kind: agent ? 'agent' : 'shell', ...(worktree ? { worktree } : {}) })),
    wsLeafOpts: (_ws, o = {}) => o,
    selectedShell: ref('pwsh'),
    selectWorkspace: vi.fn((id) => (currentWsId.value = id)),
    refitSoon: vi.fn(),
    focusActiveInput: vi.fn(),
    scheduleSave: vi.fn(),
    getEditorPane: () => null,
    samePath: (a, b) => a === b,
    clearAttention: vi.fn(),
    readForPane: vi.fn(),
    dirtyEditorPaths: () => [],
    releaseOwner: vi.fn(),
    isAgentLeaf: (l) => l.kind === 'agent',
    paneState: (l) => l.state || 'ready',
    chatPaneState: () => 'ready',
    chatStatus: {},
    chatBackground: {},
    dropBuffer: vi.fn(),
    forgetTerminal: vi.fn(),
    agentTerminalTargets: { forget: vi.fn(), touch: vi.fn() },
    clearAgentStatus: vi.fn(),
    refillEmptiedWorkspace: vi.fn(),
    pruneTeams: vi.fn(),
    teamById: () => null,
    placeLeaf: vi.fn(),
    mapLeaves: (x) => x,
    numberPanes: vi.fn(),
    showToast: vi.fn(),
    CSS: { escape: (s) => s },
    document: { querySelector: () => ({ clientWidth: 1600, clientHeight: 900 }) },
    window: { shellApi: { killPty: vi.fn() }, dispatchEvent: vi.fn() },
    Event: class {}
  }
  vm.createContext(ctx)
  vm.runInContext(
    'const makeSplit = (dir, children, sizes) => reactive({ type: "split", id: newId("split"), dir, sizes, children })\n' +
      'const wsById = (id) => workspaces.value.find((w) => w.id === id) || null\n' +
      slice('function replaceNode(node, targetId, make) {', '// --- Workspace persistence') +
      fnSource('function findLeaf(id) {') +
      fnSource('function detachLeaf(ws, leafId) {') +
      slice('function movePane(srcId, target) {', 'const makeSplit') +
      slice('function largestLeaf(', '// Reviews a lead had not done yet') +
      slice('const paneViews = computed(', 'const tree = computed(') +
      slice('// --- Tabs above the panes (paneViews.js, ViewTabs.vue)', 'const initError') +
      slice('// --- Auto-tile (paneGrid.js)', '// Settings > Git and > General') +
      slice('function closeLeaf(leafId, opts = {})', "// A terminal's own answer to a program's question") +
      fnSource('function showActive(ws, id) {') +
      fnSource('function focusPane(paneId) {') +
      fnSource('async function openBackgroundAgentPane(') +
      '\nthis.api = { paneViews, showViewTab, newPaneGroup, showPaneGroup, renamePaneGroup, movePaneToGroup, removePaneGroup, askRemovePaneGroup, paneGroupTargets, paneGroupName, paneGroupList, groupStrip, addFirstPane, emptyGridShown, splitLeaf, closeLeaf, movePane, buildGrid, focusPane, openBackgroundAgentPane, replaceNode }',
    ctx
  )
  workspaces.value.push(reactive({ id: 'ws1', name: 'Shop', cwd: null, remote: { hostId: 'ssh-1', path: '/home/x' }, tree, activeId, paneGroups }))
  const ws = workspaces.value[0]
  const view = () => ctx.api.paneViews.value[ws.id].find((v) => v.active)
  return { api: ctx.api, ctx, ws, view }
}
const four = () => row(leaf('a'), leaf('b'), leaf('c'), leaf('d'))
// a, b in the first group; c, d in "Docs".
async function two(extra) {
  const env = load({ tree: four(), activeId: 'a', ...extra })
  env.api.newPaneGroup(env.ws, 'c')
  const id = env.ws.paneGroups.list[0].id
  env.api.renamePaneGroup(env.ws, id, 'Docs')
  env.api.movePaneToGroup('d', id)
  await nextTick()
  return { ...env, id }
}
const every = (view) => [...ids(view.grid), ...view.others.flatMap((o) => ids(o.node))].sort()

describe('groups of panes', () => {
  it('a project with no group is what it was: its own tree, one Terminal tab', () => {
    const tree = four()
    const { view, api, ws } = load({ tree, activeId: 'a' })
    expect(view().grid).toBe(ws.tree)
    expect(view().tree).toBe(ws.tree)
    expect(view().others).toEqual([])
    expect(api.groupStrip(ws, view()).list).toEqual([])
  })

  it('panes moved to a group leave the screen, stay in the tree, and you stay where you are', async () => {
    const { ws, view, ctx, api, id } = await two()
    expect(ws.activeId).toBe('a')
    expect(ids(view().grid)).toEqual(['a', 'b'])
    expect(view().others.map((o) => ids(o.node))).toEqual([['c', 'd']])
    expect(ids(ws.tree).sort()).toEqual(['a', 'b', 'c', 'd'])
    expect(ctx.window.shellApi.killPty).not.toHaveBeenCalled()
    expect(api.paneGroupName(ws, ws.tree && api.paneViews.value.ws1[0].others[0].node.children[0])).toBe('Docs')
    expect(api.paneGroupTargets('a').list.map((g) => g.id)).toEqual([id])
  })

  it('a click shows the other group, on the pane last used there, both ways', async () => {
    const { api, ws, view, id } = await two()
    api.showViewTab(ws, `group:${id}`)
    await nextTick()
    expect(ids(view().grid)).toEqual(['c', 'd'])
    api.focusPane('d')
    await nextTick()
    api.showViewTab(ws, 'terminal')
    await nextTick()
    expect(ws.activeId).toBe('a')
    api.showViewTab(ws, `group:${id}`)
    expect(ws.activeId).toBe('d')
  })

  it('a pane reached from the sidebar shows its group', async () => {
    const { api, view } = await two()
    api.focusPane('c')
    expect(ids(view().grid)).toEqual(['c', 'd'])
  })

  it('a new empty group shows the launcher; what opens there never takes the place of the other panes', async () => {
    const { api, ws, view } = load({ tree: four(), activeId: 'a' })
    api.newPaneGroup(ws)
    await nextTick()
    expect(ws.activeId).toBe(null)
    expect(view().grid).toBe(null)
    expect(api.emptyGridShown(ws)).toBe(true)
    api.addFirstPane(ws, leaf('e'))
    expect(ids(view().grid)).toEqual(['e'])
    expect(every(view())).toEqual(['a', 'b', 'c', 'd', 'e'])
    // The next one beside it: the same group.
    await api.splitLeaf('e', 'row')
    expect(ids(view().grid)).toHaveLength(2)
    expect(every(view())).toHaveLength(6)
  })

  it('from an editor or a browser tab: a new terminal goes to the group last on screen', async () => {
    const { api, ws, view, id } = await two()
    api.showPaneGroup(ws, id)
    await nextTick()
    ws.tree = row(ws.tree, leaf('web', { kind: 'browser' }))
    ws.activeId = 'web'
    ws.view = 'web'
    await nextTick()
    expect(view().shown).toBe('web')
    expect(view().tabs.map((l) => l.id)).toEqual(['web'])
    const made = await api.splitLeaf('web', 'row')
    expect(made.paneGroup).toBe(id)
    expect(ids(view().grid)).toContain(made.id)
    // The browser is in every group.
    api.showPaneGroup(ws, '')
    expect(view().tabs.map((l) => l.id)).toEqual(['web'])
  })

  it('the last pane of a group closed: the group stays on screen, empty, the others untouched', async () => {
    const { api, ws, view, id } = await two()
    api.showPaneGroup(ws, id)
    api.closeLeaf('c', { force: true })
    expect(ws.activeId).toBe('d')
    api.closeLeaf('d', { force: true })
    expect(ws.activeId).toBe(null)
    expect(view().grid).toBe(null)
    expect(ids(ws.tree)).toEqual(['a', 'b'])
    api.showPaneGroup(ws, '')
    expect(ids(view().grid)).toEqual(['a', 'b'])
  })

  it('the active pane moved away: the next one of the group; its last one: you follow it', async () => {
    const { api, ws, view, id } = await two()
    api.movePaneToGroup('a', id)
    expect(ws.activeId).toBe('b')
    expect(ids(view().grid)).toEqual(['b'])
    api.movePaneToGroup('b', id)
    expect(ws.activeId).toBe('b')
    expect(ids(view().grid).sort()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('a group removed closes nothing: its panes join the first; the last one gone, Terminal again', async () => {
    const { api, ws, view, ctx, id } = await two()
    api.showPaneGroup(ws, id)
    api.removePaneGroup(ws, id)
    await nextTick()
    expect(ids(view().grid).sort()).toEqual(['a', 'b', 'c', 'd'])
    expect(ws.paneGroups).toBe(null)
    expect(ws.activeId).toBe('c')
    expect(ctx.window.shellApi.killPty).not.toHaveBeenCalled()
  })

  it('the × of a group asks first: Cancel leaves it, yes removes it', async () => {
    const { api, ws, ctx, id } = await two()
    ctx.askConfirm = vi.fn(async () => false)
    await api.askRemovePaneGroup(ws, id)
    expect(ctx.askConfirm.mock.calls[0][0].title).toContain('Docs')
    expect(ws.paneGroups.list).toHaveLength(1)
    ctx.askConfirm = vi.fn(async () => true)
    await api.askRemovePaneGroup(ws, id)
    expect(ws.paneGroups).toBe(null)
    expect(ids(ws.tree).sort()).toEqual(['a', 'b', 'c', 'd'])
    // Gone meanwhile, or the first one: nothing to ask.
    await api.askRemovePaneGroup(ws, id)
    expect(ctx.askConfirm).toHaveBeenCalledTimes(1)
  })

  it('an empty group on screen removed: back on a pane', async () => {
    const { api, ws, view } = load({ tree: four(), activeId: 'a' })
    api.newPaneGroup(ws)
    api.removePaneGroup(ws, ws.paneGroups.list[0].id)
    expect(ws.activeId).toBe('a')
    expect(ids(view().grid)).toHaveLength(4)
  })

  it('a pane whose group is gone, or odd, is in the first one', () => {
    const { view } = load({ tree: row(leaf('a', { paneGroup: 'g-lost' }), leaf('b')), activeId: 'b', paneGroups: { main: '', list: [{ id: 'g-1', name: 'x' }], shown: '' } })
    expect(ids(view().grid)).toEqual(['a', 'b'])
  })

  it('restarted, reconnected or turned into a chat, a pane keeps its group', async () => {
    const { api, ws, id } = await two()
    ws.tree = api.replaceNode(ws.tree, 'c', () => leaf('c2'))
    expect(paneViews.pruneTree(ws.tree, (l) => l.id === 'c2').paneGroup).toBe(id)
  })

  it('a worker goes to the group of the agent that asked, the screen stays', async () => {
    const { api, ws, view, id } = await two()
    const made = await api.openBackgroundAgentPane({ ws, agent: { id: 'claude' }, worktree: null, launchOptions: {}, near: { id: 'c' } })
    await nextTick()
    expect(made.paneGroup).toBe(id)
    expect(ws.activeId).toBe('a')
    expect(ids(view().grid)).toEqual(['a', 'b'])
    // With an empty group on screen too.
    api.newPaneGroup(ws)
    await nextTick()
    await api.openBackgroundAgentPane({ ws, agent: { id: 'claude' }, worktree: null, launchOptions: {}, near: { id: 'c' } })
    await nextTick()
    expect(ws.activeId).toBe(null)
    expect(view().grid).toBe(null)
    expect(every(view())).toHaveLength(6)
  })

  it('an even grid is made of the group on screen only', async () => {
    const { api, ws, view } = await two()
    await api.buildGrid(2, 2, ws)
    expect(ids(view().grid)).toHaveLength(4)
    expect(view().others.map((o) => ids(o.node))).toEqual([['c', 'd']])
  })

  it('an even grid keeps a pane opened, and forgets one closed, while its terminals started', async () => {
    const { api, ws, ctx } = load({ tree: row(leaf('a'), leaf('b')), activeId: 'a' })
    let first = true
    const make = ctx.createLeaf.getMockImplementation()
    ctx.createLeaf.mockImplementation(async (...args) => {
      if (first) {
        first = false
        ws.tree = row(leaf('a'), leaf('opened'))
      }
      return make(...args)
    })
    await api.buildGrid(2, 2, ws)
    const got = ids(ws.tree)
    expect(got).toHaveLength(4)
    expect(got.slice(0, 2)).toEqual(['a', 'opened'])
    // The project closed meanwhile: its new terminals do not stay behind.
    ctx.createLeaf.mockImplementation(async (...args) => {
      ctx.workspaces.value = []
      return make(...args)
    })
    await api.buildGrid(3, 2, ws)
    expect(ctx.window.shellApi.killPty).toHaveBeenCalledTimes(2)
  })

  it('full screen never hides the group that comes up', async () => {
    const { api, ws, ctx, id } = await two()
    ctx.maximizedId.value = 'a'
    api.showPaneGroup(ws, id)
    expect(ctx.maximizedId.value).toBe('c')
    ws.activeId = 'b'
    await nextTick()
    expect(ctx.maximizedId.value).toBe(null)
  })

  it('a dropped pane goes to the tab it is dropped on, or to a new group', async () => {
    const { api, ws, id } = await two()
    api.movePane('b', { kind: 'group', id })
    expect(api.groupStrip(ws, { key: ':main' }).list.map((g) => g.count)).toEqual([1, 3])
    api.movePane('b', { kind: 'group', id: null })
    expect(api.groupStrip(ws, { key: ':main' }).list.map((g) => g.count)).toEqual([1, 2, 1])
  })

  it('a task copy keeps its own view, in no group', async () => {
    const { api, ws, id } = await two()
    ws.tree = row(ws.tree, leaf('w', { worktree: { path: '/copies/fix', branch: 'fix' } }))
    expect(api.paneGroupTargets('w')).toBe(null)
    ws.activeId = 'w'
    await nextTick()
    const v = api.paneViews.value.ws1.find((x) => x.active)
    expect(ids(v.grid)).toEqual(['w'])
    expect(api.groupStrip(ws, v)).toBe(null)
    api.focusPane('c')
    expect(paneViews.shownPaneGroup(ws)).toBe(id)
  })

  it('Live Share guests get the group on screen only', async () => {
    const { ws } = await two()
    expect(ids(hostLayoutFromWorkspace(ws).tree)).toEqual(['a', 'b'])
  })
})

describe('saved and synced', () => {
  it('names are kept, anything odd is left out', () => {
    expect(paneViews.savedPaneGroups({ main: 'A', list: [{ id: 'g-1', name: 'Docs' }, { id: '../x', name: 'no' }, { id: 'g-1', name: 'twice' }, null], shown: 'g-1' })).toEqual({ main: 'A', list: [{ id: 'g-1', name: 'Docs' }], shown: 'g-1' })
    expect(paneViews.savedPaneGroups({ list: [] })).toBe(null)
    expect(paneViews.savedPaneGroups('x')).toBe(null)
  })
  it('a copy of the layout carries them', () => {
    const groups = { main: '', list: [{ id: 'g-1', name: 'Docs' }], shown: '' }
    const out = rebuildLayout({ version: 2, workspaces: [{ id: 'ws-1', name: 'p', cwd: null, paneGroups: groups, tree: { type: 'leaf', id: 'pane-1', kind: 'shell', paneGroup: 'g-1' } }] })
    expect(out.workspaces[0].paneGroups).toEqual(groups)
    expect(out.workspaces[0].tree.paneGroup).toBe('g-1')
  })
  it('the window writes and reads them (App.vue)', () => {
    expect(slice('function serializeNode(node) {', '// Rebuild a live tree').match(/paneGroup: node\.paneGroup/g)).toHaveLength(2)
    expect(source).toContain('ws.paneGroups = savedPaneGroups(snap.paneGroups)')
    expect(source).toContain('{ paneGroups: savedPaneGroups(w.paneGroups) }')
  })
})

describe('on screen', () => {
  it('no pane mounts again when the group changes or a pane changes group', async () => {
    const mounts = (globalThis.__groupMounts = {})
    const a = leaf('a')
    const b = leaf('b')
    const c = leaf('c')
    const w = mount(PaneGrid, { props: { node: row(a, b), others: [{ key: '#g-1', node: c }] } })
    const hidden = () => w.findAll('.pane-tile.hidden .pane').map((p) => p.attributes('data-pane-id'))
    expect(hidden()).toEqual(['c'])
    await w.setProps({ node: c, others: [{ key: '', node: row(a, b) }] })
    expect(hidden()).toEqual(['a', 'b'])
    await w.setProps({ node: row(b, c), others: [{ key: '', node: a }] })
    await w.setProps({ node: null, others: [{ key: '', node: row(a, b, c) }] })
    expect(hidden()).toEqual(['a', 'b', 'c'])
    expect(w.findAll('.divider')).toHaveLength(0)
    expect(mounts).toEqual({ a: 1, b: 1, c: 1 })
    w.unmount()
  })

  it('the tabs: one per group, a dot when one out of sight waits, + and rename', async () => {
    const ctx = { paneGroupEdit: ref(null), newPaneGroup: vi.fn(), renamePaneGroup: vi.fn(), removePaneGroup: vi.fn(), editPaneGroup: vi.fn() }
    const groups = { wsId: 'ws1', shown: '', full: false, list: [{ id: '', name: 'Shop', count: 2, waiting: 0, working: 1 }, { id: 'g-1', name: 'Docs', count: 3, waiting: 1, working: 0 }] }
    const w = mount(ViewTabs, { props: { groups, leaves: [{ id: 'web', kind: 'browser', title: 'Page' }] }, global: { provide: { panelCtx: ctx } } })
    const tabs = w.findAll('[data-test="view-tab"]')
    expect(tabs.map((x) => x.find('.view-tab-label').text())).toEqual(['Shop', 'Docs', 'Page'])
    expect(tabs.map((x) => x.classes('active'))).toEqual([true, false, false])
    expect(w.findAll('[data-test="group-state"]')).toHaveLength(1)
    expect(tabs[1].find('.view-tab-state.waiting').exists()).toBe(true)
    expect(w.findAll('[data-test="group-remove"]')).toHaveLength(1)
    await tabs[1].trigger('click')
    expect(w.emitted('select')).toEqual([['group:g-1', null]])
    await w.find('[data-test="group-add"]').trigger('click')
    expect(ctx.newPaneGroup).toHaveBeenCalledWith('ws1')
    await tabs[1].trigger('dblclick')
    expect(ctx.editPaneGroup).toHaveBeenCalledWith('ws1', 'g-1')
    ctx.paneGroupEdit.value = { wsId: 'ws1', id: 'g-1' }
    await nextTick()
    const input = w.find('[data-test="group-name"]')
    expect(input.element.value).toBe('Docs')
    await input.setValue('Docs and tests')
    // An agent's state changes meanwhile: what is typed stays.
    await w.setProps({ groups: { ...groups, list: groups.list.map((g) => ({ ...g, waiting: g.waiting + 1 })) } })
    expect(input.element.value).toBe('Docs and tests')
    await input.trigger('keydown', { key: 'Enter' })
    await input.trigger('blur')
    expect(ctx.renamePaneGroup.mock.calls).toEqual([['ws1', 'g-1', 'Docs and tests']])
    w.unmount()
  })

  it('no group yet: Terminal and a +; where there can be none, no +', () => {
    const ctx = { newPaneGroup: vi.fn(), paneGroupEdit: ref(null) }
    const opts = (groups) => ({ props: { groups }, global: { provide: { panelCtx: ctx } } })
    const w = mount(ViewTabs, opts({ wsId: 'ws1', shown: '', full: false, list: [] }))
    expect(w.findAll('[data-test="view-tab"]')).toHaveLength(1)
    expect(w.find('[data-test="group-add"]').exists()).toBe(true)
    expect(mount(ViewTabs, opts(null)).find('[data-test="group-add"]').exists()).toBe(false)
  })
})
