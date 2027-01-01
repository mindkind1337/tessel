// The left sidebar rebuilt on Orca's: projects, their workspaces (folder and
// task copies) with branch, status and live ports, the agents and terminals
// in each; menus keep every Tessel function reachable.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import WorkspaceSidebar from '../components/WorkspaceSidebar.vue'
import { settings, resetSettings } from '../settings'
import { _resetFeedsForTest } from '../agentChildrenFeed'

const NOW = Date.now()
const pane = (id, extra = {}) => ({ id, num: 1, kind: 'agent', title: id, agentId: 'codex', state: 'ready', ...extra })

function projects() {
  return [
    {
      id: 'ws1',
      name: 'Shop',
      cwd: 'C:\\repo',
      branch: 'main',
      panes: [
        pane('a', { num: 1, title: 'Codex', state: 'working', since: NOW - 120000, pid: 11 }),
        pane('t', { num: 2, kind: 'shell', title: 'pwsh', shellId: 'pwsh', pid: 12 }),
        pane('c', {
          num: 3,
          title: 'Claude',
          agentId: 'claude',
          state: 'approval',
          copyPath: 'C:\\repo.worktrees\\fix-login',
          copyBranch: 'tessel/fix-login',
          focused: true,
          attention: true
        })
      ],
      copies: [{ path: 'C:\\repo.worktrees\\fix-login', branch: 'tessel/fix-login', title: 'Fix the login', taskId: 'T1' }]
    },
    { id: 'ws2', name: 'Docs', cwd: null, branch: '', panes: [pane('d', { title: 'Gemini', agentId: 'gemini' })], copies: [] }
  ]
}

const PORTS = {
  'ws1::': [{ id: '0.0.0.0:5173:4242', port: 5173, pid: 4242, processName: 'node.exe', connectHost: 'localhost', protocol: 'http', kind: 'workspace' }]
}

let mounted = []
function mountSidebar(extra = {}) {
  const w = mount(WorkspaceSidebar, {
    props: { projects: projects(), currentId: 'ws1', ports: PORTS, now: NOW, teams: [], ...extra },
    attachTo: document.body
  })
  mounted.push(w)
  return w
}
const tick = () => new Promise((r) => setTimeout(r, 5))

beforeEach(() => {
  resetSettings()
  settings.sidebarSortBy = 'manual'
  window.shellApi = {}
})
afterEach(() => {
  for (const w of mounted) {
    try {
      w.unmount()
    } catch {
      // already unmounted
    }
  }
  mounted = []
  document.body.innerHTML = ''
  _resetFeedsForTest()
  delete window.shellApi
})

describe('left sidebar', () => {
  it('shows each project, its folder and task copies with branch, and every agent and terminal', () => {
    const w = mountSidebar()
    expect(w.find('.osb-header-title').text()).toBe('Projects')
    expect(w.findAll('.osb-section-label').map((e) => e.text())).toEqual(['Shop', 'Docs'])
    const cards = w.findAll('.wtc-surface')
    expect(cards.map((c) => c.find('.wtc-title').text().replace('Unread:', ''))).toEqual(['repo', 'Fix the login', 'Docs'])
    expect(cards[0].find('.wtc-badge').text()).toBe('primary')
    expect(cards[0].find('.wtc-branch').text()).toBe('main')
    expect(cards[1].find('.wtc-branch').text()).toBe('tessel/fix-login')
    // The copy you are in is the active card; its agent row is filled.
    expect(cards[1].attributes('data-worktree-card-active')).toBe('primary')
    expect(cards[0].attributes('data-worktree-card-active')).toBeUndefined()
    expect(w.find('[data-focused-agent-pane="true"]').attributes('data-pane-id')).toBe('c')
    // Needs you: its title in bold; no read/unread bell.
    expect(cards[1].find('.wtc-filled-bell').exists()).toBe(false)
    expect(cards[1].find('.wtc-status-lane').exists()).toBe(true)
    expect(cards[1].find('.wtc-title').classes()).toContain('unread')
    w.unmount()
  })

  it('searches projects by name from the header button; Esc empties then closes', async () => {
    const w = mountSidebar()
    expect(w.find('[data-test="sidebar-search"]').exists()).toBe(false)
    await w.find('[data-test="sidebar-search-toggle"]').trigger('click')
    const input = () => w.find('[data-test="sidebar-search"]')
    await input().setValue('dóc')
    expect(w.findAll('.osb-section-label').map((x) => x.text())).toEqual(['Docs'])
    await input().trigger('keydown', { key: 'Enter' })
    expect(w.emitted('select').at(-1)).toEqual(['ws2'])
    await input().setValue('zzz')
    expect(w.findAll('.osb-section-label')).toHaveLength(0)
    expect(w.find('[data-test="sidebar-search-empty"]').text()).toBe('No project matches "zzz".')
    await input().trigger('keydown', { key: 'Escape' })
    expect(w.findAll('.osb-section-label')).toHaveLength(2)
    expect(input().exists()).toBe(true)
    await input().trigger('keydown', { key: 'Escape' })
    expect(input().exists()).toBe(false)
  })

  it('folds every project with the header button, then opens them all; not offered in the flat list', async () => {
    const w = mountSidebar()
    const btn = () => w.find('[data-test="sidebar-fold-all"]')
    expect(btn().attributes('aria-label')).toBe('Collapse all projects')
    await btn().trigger('click')
    expect(w.findAll('.wtc-surface')).toHaveLength(0)
    expect(w.findAll('.osb-section-label')).toHaveLength(2)
    // Folded is not "no workspaces match these filters".
    expect(w.find('.osb-empty').exists()).toBe(false)
    expect(btn().attributes('aria-label')).toBe('Expand all projects')
    await btn().trigger('click')
    expect(w.findAll('.wtc-surface')).toHaveLength(3)
    settings.sidebarGroupBy = 'none'
    await flushPromises()
    expect(btn().exists()).toBe(false)
  })

  it('folds several panes into an "N panes" summary (Orca compact), and opens it', async () => {
    const w = mountSidebar()
    const main = w.findAll('.wtc-surface')[0]
    const summary = main.find('.compact-agent-summary-button')
    expect(summary.attributes('aria-label')).toMatch(/^Expand 2 panes: 1 working, 1 idle\./)
    expect(main.findAll('.compact-agent-row')).toHaveLength(0)
    await summary.trigger('click')
    expect(main.findAll('.compact-agent-row').map((r) => r.attributes('data-pane-id'))).toEqual(['a', 't'])
    expect(main.find('[data-pane-id="a"] .car-trail').exists()).toBe(false)
    expect(main.find('.car-time').text()).toBe('2m')
    // "Full list" shows every row without a summary.
    settings.agentActivityDisplayMode = 'full'
    await flushPromises()
    expect(w.findAll('.compact-agent-summary-button')).toHaveLength(0)
    w.unmount()
  })

  it('a click on a card goes to its pane; a click on a row goes to that pane', async () => {
    const w = mountSidebar()
    await w.findAll('.wtc-surface')[0].trigger('click')
    expect(w.emitted('focus-pane')[0]).toEqual(['a'])
    await w.find('[data-pane-id="c"]').trigger('click')
    expect(w.emitted('focus-pane')[1]).toEqual(['c'])
    w.unmount()
  })

  it('arrow keys in the list move between workspaces; the plug shows its live ports', async () => {
    const w = mountSidebar()
    await w.find('.osb-list').trigger('keydown', { key: 'ArrowUp' })
    // From the copy you are in, up is the project folder.
    expect(w.emitted('focus-pane')[0]).toEqual(['a'])
    const plug = w.find('.wcp-trigger')
    expect(plug.attributes('aria-label')).toBe('1 live port')
    await plug.trigger('click')
    await tick()
    const card = document.querySelector('.wcp-card')
    expect(card.textContent).toContain('Live Ports (1)')
    expect(card.textContent).toContain('5173')
    expect(card.textContent).toContain('node.exe')
    expect(card.textContent).toContain('localhost:5173')
    card.querySelector('[aria-label="Open in Browser"]').click()
    expect(w.emitted('port-open')[0][0].port).toBe(5173)
    w.unmount()
  })

  it('Workspace options: Hide sleeping, grouping and the filter badge', async () => {
    const w = mountSidebar({
      projects: [
        {
          ...projects()[0],
          copies: [...projects()[0].copies, { path: 'C:\\repo.worktrees\\old', branch: 'tessel/old', title: 'Old', taskId: 'T2' }]
        }
      ]
    })
    expect(w.findAll('.wtc-title').map((e) => e.text())).toContain('Old')
    await w.find('.osb-options-btn').trigger('click')
    const menu = document.querySelector('.orca-menu')
    expect(menu.textContent).toContain('Workspace options')
    expect(menu.textContent).toContain('Group by')
    expect(menu.textContent).toContain('Sort by')
    const hide = [...menu.querySelectorAll('[role="switch"]')].find((b) => b.textContent.includes('Hide sleeping'))
    hide.click()
    await flushPromises()
    expect(settings.showSleepingWorkspaces).toBe(false)
    expect(w.findAll('.wtc-title').map((e) => e.text())).not.toContain('Old')
    expect(w.find('.osb-filter-badge').text()).toBe('1')
    // Group by: None -> one "All" list, titled Workspaces.
    const none = [...document.querySelectorAll('.orca-seg-item')].find((b) => b.textContent.trim() === 'None')
    none.click()
    await flushPromises()
    expect(w.find('.osb-header-title').text()).toBe('Workspaces')
    expect(w.find('.osb-section-label').text()).toBe('All')
    w.unmount()
  })

  it('project actions keep Tessel functions: rename, folder, new task, message, notes, activity, remove', async () => {
    const w = mountSidebar()
    await w.findAll('.osb-header-action')[0].trigger('click')
    const labels = [...document.querySelectorAll('.orca-menu [data-orca-menu-item]')].map((b) => b.textContent.trim())
    expect(labels).toEqual([
      'Rename',
      'Change Project Folder…',
      'Group',
      'New Task…',
      'Message All Agents…',
      'New Team…',
      'Project Notes',
      'Activity',
      'Remove Project'
    ])
    const click = (label) =>
      [...document.querySelectorAll('.orca-menu [data-orca-menu-item]')].find((b) => b.textContent.trim() === label).click()
    click('Remove Project')
    expect(w.emitted('remove')[0]).toEqual(['ws1'])
    await w.findAll('.osb-header-action')[0].trigger('click')
    click('Message All Agents…')
    await flushPromises()
    const box = w.find('.osb-inline-box textarea')
    await box.setValue('Please rebase')
    await box.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('message-ws')[0]).toEqual(['ws1', 'Please rebase'])
    w.unmount()
  })

  it('while you share in Live Share, a project’s menu adds it to the share or takes it out (the last one stays)', async () => {
    const items = () => [...document.querySelectorAll('.orca-menu [data-orca-menu-item]')]
    const item = (label) => items().find((b) => b.textContent.trim() === label)
    const openFor = async (w, name) => {
      await w.find(`[aria-label="Project actions for ${name}"]`).trigger('click')
      await flushPromises()
    }
    // Not sharing: no such item.
    const off = mountSidebar()
    await openFor(off, 'Shop')
    expect(item('Share in Live Share')).toBe(undefined)
    expect(item('Remove from Live Share')).toBe(undefined)
    off.unmount()

    const w = mountSidebar({ liveShare: { sharing: true, shared: ['ws1'], guest: [] } })
    await openFor(w, 'Shop')
    // The only project shared: it stays.
    expect(item('Remove from Live Share').disabled).toBe(true)
    expect(item('Remove from Live Share').title).toMatch(/only project you share/)
    await openFor(w, 'Docs')
    item('Share in Live Share').click()
    expect(w.emitted('live-share-project')).toEqual([['ws2', true]])
    await w.setProps({ liveShare: { sharing: true, shared: ['ws1', 'ws2'], guest: [] } })
    await openFor(w, 'Shop')
    expect(item('Remove from Live Share').disabled).toBe(false)
    item('Remove from Live Share').click()
    expect(w.emitted('live-share-project').at(-1)).toEqual(['ws1', false])
    // A Live Share project (a host's) is not yours to share.
    await w.setProps({ liveShare: { sharing: true, shared: ['ws1'], guest: ['ws2'] } })
    await openFor(w, 'Docs')
    expect(item('Share in Live Share')).toBe(undefined)
    w.unmount()
  })

  it('a shared project has "Who has access…" in its menu', async () => {
    const items = () => [...document.querySelectorAll('.orca-menu [data-orca-menu-item]')]
    const item = (label) => items().find((b) => b.textContent.trim() === label)
    const w = mountSidebar({ liveShare: { sharing: true, shared: ['ws1'], guest: [] } })
    await w.find('[aria-label="Project actions for Shop"]').trigger('click')
    await flushPromises()
    item('Who has access…').click()
    expect(w.emitted('live-share-access')).toEqual([['ws1']])
    await w.find('[aria-label="Project actions for Docs"]').trigger('click')
    await flushPromises()
    expect(item('Who has access…')).toBe(undefined)
    w.unmount()
  })

  it('LIVE only on shared projects, with who is connected there (+N past 3), muted while nobody is', async () => {
    const live = (over) => projects().map((p) => (p.id === 'ws1' ? { ...p, ...over } : p))
    const w = mountSidebar({ projects: live({ live: 'host', liveGuests: [] }) })
    const badges = () => w.findAll('[data-test="project-live"]')
    // Only the shared project; nobody there: muted, and it says so.
    expect(badges()).toHaveLength(1)
    expect(badges()[0].classes()).toContain('muted')
    expect(badges()[0].attributes('title')).toBe('You share this project in Live Share. Nobody is connected here yet.')
    expect(w.find('[data-test="ls-avatars"]').exists()).toBe(false)
    const people = ['Simpa', 'Eve', 'Bob', 'Ana', 'Lu'].map((name, i) => ({ id: `g${i}`, name }))
    await w.setProps({ projects: live({ live: 'host', liveGuests: people }) })
    expect(badges()[0].classes()).not.toContain('muted')
    const avatars = w.find('[data-test="ls-avatars"]')
    expect(avatars.findAll('.lsa-dot').map((d) => d.text())).toEqual(['SI', 'EV', 'BO', '+2'])
    expect(avatars.attributes('title')).toBe('Connected here: Simpa, Eve, Bob, Ana, Lu')
    expect(badges()[0].attributes('title')).toContain('Connected here: Simpa, Eve, Bob, Ana, Lu')
    // A host's project in their session: LIVE, no avatars.
    await w.setProps({ projects: live({ live: 'guest' }) })
    expect(badges()[0].classes()).toContain('guest')
    expect(badges()[0].classes()).not.toContain('muted')
    expect(w.find('[data-test="ls-avatars"]').exists()).toBe(false)
    // Not shared: nothing.
    await w.setProps({ projects: projects() })
    expect(badges()).toHaveLength(0)
    w.unmount()
  })

  it('a workspace card menu: copy path, delete a task copy; the primary one removes the project', async () => {
    const w = mountSidebar()
    await w.findAll('.wtc-surface')[1].trigger('contextmenu', { clientX: 20, clientY: 30 })
    const items = () => [...document.querySelectorAll('.orca-menu [data-orca-menu-item]')]
    expect(items().map((b) => b.textContent.trim())).toEqual([
      'Open in File Explorer',
      'Copy Path',
      'Copy Worktree Name',
      'Review Changes…',
      'Sleep',
      'Delete'
    ])
    items()
      .find((b) => b.textContent.trim() === 'Delete')
      .click()
    expect(w.emitted('delete-task')[0]).toEqual(['T1'])
    await w.findAll('.wtc-surface')[0].trigger('contextmenu', { clientX: 20, clientY: 30 })
    const del = items().find((b) => b.textContent.trim() === 'Delete Worktree')
    expect(del.disabled).toBe(true)
    items()
      .find((b) => b.textContent.trim() === 'Remove Project from Tessel')
      .click()
    expect(w.emitted('remove')[0]).toEqual(['ws1'])
    w.unmount()
  })

  it("cards not grouped by project: the team picking bar still shows (under the card holding the ticked agents)", async () => {
    settings.sidebarGroupBy = 'none'
    try {
      const w = mountSidebar({ projects: [{ ...projects()[0], copies: [] }] })
      settings.agentActivityDisplayMode = 'full'
      await flushPromises()
      await w.find('[data-pane-id="a"]').trigger('contextmenu', { clientX: 5, clientY: 5 })
      ;[...document.querySelectorAll('.orca-menu [data-orca-menu-item]')].find((b) => b.textContent.trim() === 'New Team…').click()
      await flushPromises()
      expect(w.findAll('[data-test="sidebar-pick-bar"]')).toHaveLength(1)
      await w.find('[data-pane-id="c"]').trigger('click')
      await w.findAll('.osb-btn.primary').find((b) => b.text() === 'Group as a team').trigger('click')
      expect(w.emitted('create-team')[0]).toEqual([['a', 'c']])
      w.unmount()
    } finally {
      settings.sidebarGroupBy = 'repo'
    }
  })

  it('an agent row menu makes a team: tick agents, then group them', async () => {
    const w = mountSidebar({ projects: [{ ...projects()[0], copies: [] }] })
    settings.agentActivityDisplayMode = 'full'
    await flushPromises()
    await w.find('[data-pane-id="a"]').trigger('contextmenu', { clientX: 5, clientY: 5 })
    ;[...document.querySelectorAll('.orca-menu [data-orca-menu-item]')].find((b) => b.textContent.trim() === 'New Team…').click()
    await flushPromises()
    await w.find('[data-pane-id="c"]').trigger('click')
    const group = w.findAll('.osb-btn.primary').find((b) => b.text() === 'Group as a team')
    await group.trigger('click')
    expect(w.emitted('create-team')[0]).toEqual([['a', 'c']])
    w.unmount()
  })

  it('shows no sub-agents under an agent row (they are left out of the sidebar)', async () => {
    const now = Date.now()
    window.shellApi = {
      agentChildren: async () => [{ id: 'k2', type: 'general-purpose', title: 'Write tests', state: 'running', startedAt: now - 5000 }]
    }
    settings.agentActivityDisplayMode = 'full'
    const w = mountSidebar({
      projects: [{ ...projects()[0], copies: [], panes: [pane('c', { agentId: 'claude', title: 'Claude', sessionId: 'sess-1' })] }]
    })
    await flushPromises()
    expect(w.findAll('[data-agent-child]')).toHaveLength(0)
    expect(w.find('.compact-agent-child-disclosure-button').exists()).toBe(false)
    expect(w.find('.child-more').exists()).toBe(false)
    w.unmount()
  })
})

describe('filters never leave the sidebar a dead end', () => {
  it('a project whose workspaces are all hidden says so, and Clear filters brings them back', async () => {
    const { buildSidebarRows } = await import('../sidebarModel')
    const projects = [{ id: 'p1', name: 'Tessel', path: 'C:\Tessel', copies: [], panes: [] }]
    const rows = buildSidebarRows(projects, { hideDefaultBranchWorkspace: true })
    const hidden = rows.find((r) => r.type === 'hidden')
    expect(hidden).toBeTruthy()
    expect(hidden.count).toBeGreaterThan(0)
    expect(buildSidebarRows(projects, { hideDefaultBranchWorkspace: false }).some((r) => r.type === 'hidden')).toBe(false)
  })
})
