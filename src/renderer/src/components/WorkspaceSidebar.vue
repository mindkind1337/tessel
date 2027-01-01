<script setup>
// The left sidebar, rebuilt on Orca's (MIT, Copyright (c) 2026 Lovecast
// Inc.; src/renderer/src/components/sidebar/: index.tsx, SidebarNav,
// SidebarHeader, sidebar-header-actions, SidebarWorkspaceOptionsMenu,
// WorktreeList and its SectionHeader, WorktreeCard, WorktreeContextMenu):
// projects (Tessel workspaces) -> workspaces (the project folder and each
// task copy, with its branch) -> the agents and terminals working in each,
// with their live state; the pane you are in is highlighted. The sidebar only
// renders and emits intents: App owns the state.
import { sidebarMaxWidth, RESIZE_COLLAPSE_BELOW, RESIZE_DOUBLE_CLICK_MS } from '../layoutLimits'
import { beginLayoutDrag, frameFollower } from '../layoutDrag'
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import {
  Activity,
  Bell,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Ellipsis,
  EyeOff,
  Eraser,
  X,
  Folder,
  Server,
  FolderOpen,
  FolderPlus,
  GitBranch,
  GitCompare,
  ListPlus,
  MessageSquare,
  Moon,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  SquareTerminal,
  StickyNote,
  Trash2,
  Users,
  LogOut,
  Crown,
  ScreenShare,
  ScreenShareOff,
  CaptionsOff,
  FileText
} from 'lucide-vue-next'
import OrcaMenu from './OrcaMenu.vue'
import LsAvatars from './liveshare/LsAvatars.vue'
import WorktreeCard from './sidebar/WorktreeCard.vue'
import ProjectDocs from './sidebar/ProjectDocs.vue'
import HiddenWorktreesDialog from './sidebar/HiddenWorktreesDialog.vue'
import RenameProjectDialog from './sidebar/RenameProjectDialog.vue'
import { settings } from '../settings'
import {
  buildSidebarRows,
  anyProjectOpen,
  foldAllProjects,
  neighborCard,
  cardTargetPane,
  isAgentPane,
  hiddenWorktreesLabel,
  projectWorktreeVisibility,
  projectDropIndex,
  moveToIndex,
  mergeProjectOrder
} from '../sidebarModel'
import { t } from '../i18n'
import { trackPointerDrag } from '../browser/webviewPassthrough'

const props = defineProps({
  // Tessel workspaces as projects: [{ id, name, cwd, branch, panes: [...],
  //   copies: [{ path, branch, title, taskId }],
  //   worktrees: [{ path, branch, head, isMain, locked, prunable }] }]
  // (see sidebarModel.js).
  projects: { type: Array, required: true },
  currentId: { type: String, default: null },
  collapsed: { type: Boolean, default: false },
  width: { type: Number, default: 280 },
  // Teams (groups of agents): [{ id, name, color, leadId }]; a pane's `team` is an id.
  teams: { type: Array, default: () => [] },
  // Live ports by card key (sidebarModel's card.key).
  ports: { type: Object, default: () => ({}) },
  // A clock (ms) so ages ("3m") refresh.
  now: { type: Number, default: () => Date.now() },
  paletteShortcut: { type: String, default: 'Ctrl+Shift+P' },
  // Live Share while you share: { sharing, shared: [project ids], guest:
  // [ids of Live Share projects (a host's)] }; a project's menu adds it to
  // the share or takes it out, and shows who has access to it. (A project's
  // `live` and `liveGuests` put LIVE and who is connected after its name.)
  liveShare: { type: Object, default: null }
})

const emit = defineEmits([
  'focus-pane',
  'message-ws',
  'notes-ws',
  'create-team',
  'new-task',
  'add-to-team',
  'rename-team',
  'disband-team',
  'leave-team',
  'set-lead',
  'message-team',
  'activity',
  'folder',
  'select',
  'create',
  'rename',
  'remove',
  'toggle',
  'resize',
  'resize-end',
  'search',
  'open-card',
  'mark-read',
  'mark-unread',
  'sleep',
  'copy',
  'open-doc',
  'reveal',
  'delete-task',
  'review-task',
  'cleanup-worktrees',
  'port-open',
  'port-copy',
  'port-stop',
  // Every project's id in the order you arranged (drag a project's header,
  // or Alt+Up/Down on it): App puts its workspaces in that order.
  'reorder-projects',
  // (id, on): a project added to your Live Share or taken out of it.
  'live-share-project',
  // (id): who has access to that shared project (the Live Share dialog).
  'live-share-access'
])

// --- Options (persisted in settings, Orca's defaults) -------------------------
// Folders of a hidden-worktrees line shown in full: project group key -> keys.
const openWorktreeGroups = ref({})
// The search field under the header (its button opens it): only the projects
// whose name holds what you type. Never kept: closed, every project is back.
const searchOpen = ref(false)
const projectSearch = ref('')
const searchEl = ref(null)
function toggleSearch() {
  searchOpen.value = !searchOpen.value
  projectSearch.value = ''
  if (searchOpen.value) nextTick(() => searchEl.value?.focus())
}
// Esc empties the field, then closes it.
function onSearchEsc() {
  if (projectSearch.value) projectSearch.value = ''
  else searchOpen.value = false
}
// Enter goes to the first project found.
function onSearchEnter() {
  const first = rows.value.find((r) => r.type === 'header' && r.project)
  if (first) emit('select', first.project.id)
}
const searchNoMatch = computed(() => t('sidebar.searchNoMatch', 'No project matches "{{query}}".', { query: projectSearch.value.trim() }))
const options = computed(() => ({
  groupBy: settings.sidebarGroupBy,
  sortBy: settings.sidebarSortBy,
  projectOrderBy: settings.sidebarProjectOrderBy,
  showSleepingWorkspaces: settings.showSleepingWorkspaces,
  alwaysShowDefaultBranchWorkspace: settings.alwaysShowDefaultBranchWorkspace,
  hideDefaultBranchWorkspace: settings.hideDefaultBranchWorkspace,
  filterRepoIds: settings.sidebarFilterRepoIds,
  collapsedGroups: settings.sidebarCollapsedGroups,
  folders: settings.sidebarFolders,
  expandedBranches: settings.sidebarExpandedBranches,
  shownWorktrees: settings.sidebarShownWorktrees,
  dismissedWorktreeLines: settings.sidebarDismissedWorktreeLines,
  openWorktreeGroups: openWorktreeGroups.value,
  showDocs: settings.sidebarDocs,
  search: projectSearch.value
}))
const rows = computed(() => buildSidebarRows(props.projects, options.value, props.now))
const grouped = computed(() => settings.sidebarGroupBy !== 'none')
const showPorts = computed(() => settings.worktreeCardProperties.includes('ports'))
const showAgents = computed(() => settings.worktreeCardProperties.includes('inline-agents'))
const showHost = computed(() => settings.worktreeCardProperties.includes('host'))
const projectNames = computed(() => Object.fromEntries(props.projects.map((p) => [p.id, p.name])))
const activeCard = computed(() => rows.value.find((r) => r.type === 'card' && r.card.isActive)?.card || null)

function toggleGroup(key) {
  const list = settings.sidebarCollapsedGroups
  settings.sidebarCollapsedGroups = list.includes(key) ? list.filter((k) => k !== key) : [...list, key]
}
// No workspace to list: folded projects and groups that hold some are not that.
const nothingFound = computed(() => !!projectSearch.value.trim() && !rows.value.some((r) => r.type === 'header'))
const nothingMatches = computed(
  () => !nothingFound.value && props.projects.length > 0 && !rows.value.some((r) => r.type === 'card' || (r.collapsed && r.count > 0))
)
// The header's button: folds every project at once, or opens them all again
// once none is open.
const canFold = computed(() => anyProjectOpen(rows.value))
function toggleAllGroups() {
  settings.sidebarCollapsedGroups = foldAllProjects(props.projects, options.value, rows.value)
}

// --- Projects in your order ---------------------------------------------------------
// Drag a project's header up or down the list (a line shows where it lands,
// the list scrolls at its edges, Esc cancels), or press Alt+Up / Alt+Down on
// it. The drag starts only once the pointer has moved: a click still folds the
// project, a double-click still renames it. Arranged while projects are in
// Recent order, the order becomes Manual, so what you arranged stays.
const DRAG_THRESHOLD = 4
const shownProjectIds = () => rows.value.filter((r) => r.type === 'header' && r.project).map((r) => r.project.id)
const projectDrag = ref(null) // { id, active, index, line } while a header is held
let justDragged = false
function reorderProjects(shownOrder) {
  const all = props.projects.map((p) => p.id)
  if (settings.sidebarProjectOrderBy !== 'manual') settings.sidebarProjectOrderBy = 'manual'
  emit('reorder-projects', mergeProjectOrder(all, shownOrder))
}
// The shown projects' extents on screen, in order: a header to the next one,
// the last one to the end of the list.
function projectGroups() {
  const list = listEl.value
  if (!list) return []
  const headers = [...list.querySelectorAll('[data-repo-header-id]')]
  const end = Math.max(0, ...[...list.children].filter((el) => !el.classList.contains('osb-drop-line')).map((el) => el.getBoundingClientRect().bottom))
  return headers.map((h, i) => ({
    id: h.dataset.repoHeaderId,
    el: h,
    top: h.getBoundingClientRect().top,
    bottom: i + 1 < headers.length ? headers[i + 1].getBoundingClientRect().top : end
  }))
}
function onHeaderPointerDown(r, e) {
  if (!r.project || e.button !== 0 || !grouped.value || projectDrag.value) return
  if (e.target && e.target.closest && e.target.closest('input, button, textarea, [data-repo-header-actions]')) return
  if (editingId.value === r.project.id) return
  const header = e.currentTarget
  const startX = e.clientX
  const startY = e.clientY
  projectDrag.value = { id: r.project.id, active: false, index: -1, line: null }
  // Until it moves, only watched: no capture (a click or a double-click on
  // the header stays what it was).
  const pending = (ev) => {
    if (Math.abs(ev.clientX - startX) < DRAG_THRESHOLD && Math.abs(ev.clientY - startY) < DRAG_THRESHOLD) return
    unwatch()
    startProjectDrag(header, ev)
  }
  const unwatch = () => {
    window.removeEventListener('pointermove', pending)
    window.removeEventListener('pointerup', stopPending)
    window.removeEventListener('pointercancel', stopPending)
    window.removeEventListener('blur', stopPending)
  }
  const stopPending = () => {
    unwatch()
    if (projectDrag.value && !projectDrag.value.active) projectDrag.value = null
  }
  window.addEventListener('pointermove', pending)
  window.addEventListener('pointerup', stopPending)
  window.addEventListener('pointercancel', stopPending)
  window.addEventListener('blur', stopPending)
}
function startProjectDrag(header, ev) {
  const drag = projectDrag.value
  if (!drag) return
  drag.active = true
  document.body.classList.add('osb-project-dragging')
  const onKey = (k) => {
    if (k.key !== 'Escape') return
    k.preventDefault()
    k.stopPropagation()
    drag.cancelled = true
    stop()
  }
  window.addEventListener('keydown', onKey, true)
  // Ends even when let go over a browser page or outside the window.
  const stop = trackPointerDrag(
    { currentTarget: header, pointerId: ev.pointerId },
    {
      onMove: moveProjectDrag,
      onEnd: () => {
        window.removeEventListener('keydown', onKey, true)
        endProjectDrag()
      }
    }
  )
  moveProjectDrag(ev)
}
function moveProjectDrag(ev) {
  const drag = projectDrag.value
  const list = listEl.value
  if (!drag || !drag.active || !list || !ev) return
  // Near the list's top or bottom edge: it scrolls.
  const box = list.getBoundingClientRect()
  if (ev.clientY < box.top + 28) list.scrollTop -= 12
  else if (ev.clientY > box.bottom - 28) list.scrollTop += 12
  const groups = projectGroups()
  const order = groups.map((g) => g.id)
  const index = projectDropIndex(groups, ev.clientY)
  drag.index = index
  // The line only where the project would really move.
  if (moveToIndex(order, drag.id, index) === order) drag.line = null
  else {
    const y = index < groups.length ? groups[index].top : groups.length ? groups[groups.length - 1].bottom : box.top
    drag.line = y - box.top + list.scrollTop
  }
}
function endProjectDrag() {
  const drag = projectDrag.value
  projectDrag.value = null
  document.body.classList.remove('osb-project-dragging')
  if (!drag || !drag.active) return
  // The click that ends the drag does not fold the project.
  justDragged = true
  setTimeout(() => (justDragged = false), 0)
  if (drag.cancelled || drag.index < 0) return
  const order = shownProjectIds()
  const next = moveToIndex(order, drag.id, drag.index)
  if (next !== order) reorderProjects(next)
}
function onHeaderClick(r) {
  if (justDragged) return
  toggleGroup(r.key)
}
// Alt+Up / Alt+Down on a project's header: one place up or down; the header
// keeps the keyboard.
function moveProjectBy(project, step) {
  if (!project || !grouped.value) return
  const order = shownProjectIds()
  const at = order.indexOf(project.id)
  if (at < 0) return
  const next = moveToIndex(order, project.id, step < 0 ? at - 1 : at + 2)
  if (next === order) return
  reorderProjects(next)
  nextTick(() => {
    const el = listEl.value && [...listEl.value.querySelectorAll('[data-repo-header-id]')].find((n) => n.dataset.repoHeaderId === project.id)
    if (el) {
      el.focus()
      if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
    }
  })
}
onBeforeUnmount(() => document.body.classList.remove('osb-project-dragging'))

// A project's "Hiding N discovered worktrees" line (after Orca's
// ImportedWorktreesVisibilityLine.tsx and NewExternalWorktreesInboxLine.tsx,
// MIT, Copyright (c) 2026 Lovecast Inc.): folded unless unfolded here (kept
// per project, like the collapsed groups).
function toggleOthers(key) {
  const list = settings.sidebarExpandedBranches
  settings.sidebarExpandedBranches = list.includes(key) ? list.filter((k) => k !== key) : [...list, key]
}
function toggleWorktreeGroup(groupKey, folderKey) {
  const list = openWorktreeGroups.value[groupKey] || []
  openWorktreeGroups.value = {
    ...openWorktreeGroups.value,
    [groupKey]: list.includes(folderKey) ? list.filter((k) => k !== folderKey) : [...list, folderKey]
  }
}
// Show: the worktree becomes a row under its project; Hide puts it back.
const groupKeyOf = (projectId) => `repo:${projectId}` // i18n-ignore
function showWorktree(projectId, path) {
  const key = groupKeyOf(projectId)
  const list = settings.sidebarShownWorktrees[key] || []
  if (list.includes(path)) return
  settings.sidebarShownWorktrees = { ...settings.sidebarShownWorktrees, [key]: [...list, path] }
}
function hideWorktree(projectId, path) {
  const key = groupKeyOf(projectId)
  const next = { ...settings.sidebarShownWorktrees }
  const list = (next[key] || []).filter((p) => p !== path)
  if (list.length) next[key] = list
  else delete next[key]
  settings.sidebarShownWorktrees = next
}
// Don't show again: the line goes for good; the project menu still lists them.
function dismissWorktreeLine(groupKey) {
  const list = settings.sidebarDismissedWorktreeLines
  if (!list.includes(groupKey)) settings.sidebarDismissedWorktreeLines = [...list, groupKey]
}
function worktreesOf(project) {
  return projectWorktreeVisibility(project, settings.sidebarShownWorktrees[groupKeyOf(project.id)])
}
// The project menu's Hidden worktrees dialog (its project id).
const hiddenDialogId = ref(null)
const hiddenDialog = computed(() => {
  const project = hiddenDialogId.value && props.projects.find((p) => p.id === hiddenDialogId.value)
  if (!project) return null
  const { hidden, shown } = worktreesOf(project)
  return { project, hidden, shownCount: shown.length }
})
// A row of it opens that folder like a copy card with no pane does.
function openBranch(item) {
  emit('open-card', { wsId: item.projectId, path: item.path, isMain: false })
}
const dontShowAgainLabel = () => t('sidebar.hiddenWorktrees.dontShowAgain', "Don't show again")
function branchTitle(item) {
  return item.locked ? t('sidebar.otherBranchLocked', '{{path}}\nLocked', { path: item.path }) : item.path
}

// "N agents" summaries: open or closed per card; the card you are in starts open.
const expandedState = ref({})
function isExpanded(card) {
  const v = expandedState.value[card.key]
  return v === undefined ? card.isActive : v
}
function toggleExpanded(key) {
  const card = rows.value.find((r) => r.key === key)?.card
  expandedState.value = { ...expandedState.value, [key]: !(card ? isExpanded(card) : false) }
}

// --- Drag the right edge to resize ---------------------------------------------
const MIN_WIDTH = 220 // Orca's
const DEFAULT_WIDTH = 280
const COLLAPSE_BELOW = RESIZE_COLLAPSE_BELOW // dragging this far left collapses the sidebar
const navEl = ref(null)
const resizing = ref(false)
let lastDown = 0

function startResize(e) {
  if (e.button !== 0) return
  e.preventDefault()
  const now = Date.now()
  if (now - lastDown < RESIZE_DOUBLE_CLICK_MS) {
    lastDown = 0
    resetWidth()
    return
  }
  lastDown = now
  const left = navEl.value ? navEl.value.getBoundingClientRect().left : 0
  resizing.value = true
  let wantsCollapse = false
  const startWidth = props.width
  // The sidebar follows the pointer through its own style, once a frame;
  // its width is given to App once, when it is let go, and the terminals
  // fit then (layoutDrag.js). Emitted on every frame, it re-rendered the
  // window and every row here (projects, agents, tasks) as it went.
  const endDrag = beginLayoutDrag()
  const follow = frameFollower((px) => navEl.value && (navEl.value.style.flexBasis = `${px}px`))
  const move = (ev) => {
    const raw = ev.clientX - left
    if (props.collapsed) {
      if (raw > COLLAPSE_BELOW) emit('toggle')
      return
    }
    wantsCollapse = raw < COLLAPSE_BELOW
    follow.set(Math.round(Math.min(sidebarMaxWidth(), Math.max(MIN_WIDTH, raw))))
  }
  const up = () => {
    const width = follow.finish()
    resizing.value = false
    if (wantsCollapse && !props.collapsed) {
      emit('resize', startWidth)
      emit('toggle')
    } else if (width != null) emit('resize', width)
    emit('resize-end')
    nextTick(endDrag)
  }
  // Ends even when let go over a browser page or outside the window.
  trackPointerDrag(e, { onMove: move, onEnd: up })
}

function resetWidth() {
  if (props.collapsed) emit('toggle')
  emit('resize', DEFAULT_WIDTH)
  emit('resize-end')
}

// Settings > Appearance > Left Sidebar Appearance (Orca's resolveLeftSidebarStyleVariables).
const sidebarStyle = computed(() => {
  const s = props.collapsed ? {} : { flexBasis: props.width + 'px' }
  const mode = settings.leftSidebarAppearanceMode
  let bg = null
  if (mode === 'match-terminal') bg = 'var(--term)'
  else if (mode === 'tinted') {
    const pct = Number((settings.leftSidebarTintOpacity * 100).toFixed(2))
    bg = `color-mix(in srgb, ${settings.leftSidebarTintColor} ${pct}%, var(--surface))` // i18n-ignore
  }
  if (bg) s['--wts'] = bg
  return s
})

// --- Rename a project in place (double-click its name) -------------------------
const editingId = ref(null)
const draft = ref('')
const inputEls = {}

// A Live Share project belongs to its host: guests neither rename it nor move
// its folder (App.vue refuses too).
const isGuestProject = (p) => !!p && p.live === 'guest'
// The flat list has no project row to edit in place: a small dialog instead.
const renameDialogId = ref(null)
const renameDialogProject = computed(() => (renameDialogId.value ? props.projects.find((p) => p.id === renameDialogId.value) || null : null))
function startRename(item) {
  if (isGuestProject(item)) return
  if (options.value.groupBy === 'none') {
    renameDialogId.value = item.id
    return
  }
  editingId.value = item.id
  draft.value = item.name
  nextTick(() => {
    const el = inputEls[item.id]
    if (el) el.select()
  })
}
function saveRenameDialog(name) {
  const p = renameDialogProject.value
  renameDialogId.value = null
  if (p && !isGuestProject(p) && name) emit('rename', p.id, name)
}
function commitRename() {
  if (!editingId.value) return
  const name = draft.value.trim()
  if (name) emit('rename', editingId.value, name)
  editingId.value = null
}

function initials(name) {
  const words = (name || '?').trim().split(/\s+/)
  const s = words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  return s.toUpperCase()
}

// --- One message to every agent of a project, or of a team ----------------------
const messagingId = ref(null) // project id | 'team:<id>'
const messagingWs = ref(null) // where the box shows
const messageDraft = ref('')
let messageEl = null

function startMessage(target, wsId) {
  messagingId.value = messagingId.value === target ? null : target
  messagingWs.value = wsId || target
  messageDraft.value = ''
  nextTick(() => messageEl && messageEl.focus())
}
function sendMessage() {
  const text = messageDraft.value.trim()
  const target = messagingId.value || ''
  if (text && target.startsWith('team:')) emit('message-team', target.slice(5), text)
  else if (text) emit('message-ws', target, text)
  messagingId.value = null
  messageDraft.value = ''
}
function teamById(id) {
  return props.teams.find((team) => team.id === id) || null
}
function teamName(id) {
  return teamById(id)?.name || t('sidebar.team.aTeam', 'a team')
}

// --- Tick agents to make a team, or add them to one --------------------------
// Only agents in no team can be ticked: moving one to another team goes
// through "Leave Team" first, so no team changes by surprise.
const picking = ref(null) // { wsId, target: 'new' | team id }
const picked = ref([])
function projectPanes(wsId) {
  return props.projects.find((p) => p.id === wsId)?.panes || []
}
function canPick(row) {
  return row.kind === 'agent' && !row.team
}
function pickWhy(row) {
  if (row.kind !== 'agent') return t('sidebar.team.noTerminals', 'Terminals cannot be in a team')
  if (row.team) return t('sidebar.team.alreadyIn', 'Already in {{team}}. To move it, use Leave Team in its menu first.', { team: teamName(row.team) })
  return t('sidebar.team.tickToAdd', 'Tick to put it in the team')
}
function startPicking(wsId, target = 'new', first = null) {
  picking.value = { wsId, target }
  picked.value = first ? [first] : []
}
function cancelPicking() {
  picking.value = null
  picked.value = []
}
function togglePicked(id) {
  picked.value = picked.value.includes(id) ? picked.value.filter((x) => x !== id) : [...picked.value, id]
}
function groupPicked() {
  const p = picking.value
  if (p && picked.value.length) {
    if (p.target !== 'new') emit('add-to-team', p.target, picked.value.slice())
    else emit('create-team', picked.value.slice())
  }
  cancelPicking()
}
const pickTeam = computed(() => (picking.value && picking.value.target !== 'new' ? teamById(picking.value.target) : null))
// Where the team picking bar shows: under its project's header, or (cards
// not grouped by project: no such header) under that project's last card.
const pickBarCardKey = computed(() => {
  const p = picking.value
  if (!p) return null
  const list = rows.value || []
  if (list.some((x) => x.type === 'header' && x.project && x.project.id === p.wsId)) return null
  // Under the card that holds the ticked agents (in view where you tick),
  // else the project's last card.
  const ids = new Set(picked.value)
  let withPicked = null
  let last = null
  for (const x of list) {
    if (x.type !== 'card' || !x.card || x.card.projectId !== p.wsId) continue
    last = x.key
    if ((x.card.panes || []).some((pane) => ids.has(pane.id))) withPicked = x.key
  }
  return withPicked || last
})
function pickingFor(wsId) {
  if (!picking.value || picking.value.wsId !== wsId) return null
  return { active: true, picked: picked.value, canPick, why: pickWhy }
}
function pickableCount(wsId) {
  return projectPanes(wsId).filter((p) => isAgentPane(p) && !p.team).length
}

// Rename a team (from its menu).
const editingTeam = ref(null) // { id, wsId }
const teamDraft = ref('')
let teamInputEl = null
function startTeamRename(team, wsId) {
  editingTeam.value = { id: team.id, wsId }
  teamDraft.value = team.name
  nextTick(() => teamInputEl && teamInputEl.select())
}
function commitTeamRename() {
  if (!editingTeam.value) return
  const name = teamDraft.value.trim()
  if (name) emit('rename-team', editingTeam.value.id, name)
  editingTeam.value = null
}

// --- Clicks ------------------------------------------------------------------
function activateCard(card) {
  const target = cardTargetPane(card)
  if (target) emit('focus-pane', target)
  else emit('open-card', { wsId: card.projectId, path: card.path, isMain: card.isMain })
}
function focusRow(id) {
  emit('focus-pane', id)
}
function onPick(id) {
  togglePicked(id)
}
function toggleRead(card) {
  if (card.isUnread) emit('mark-read', card.panes.filter((r) => r.unvisited).map((r) => r.id))
  else {
    const first = card.panes.find((r) => r.kind === 'agent') || card.panes[0]
    if (first) emit('mark-unread', first.id)
  }
}

// Arrow keys in the focused list move between workspaces (Orca's
// navigateWorktree); Enter goes to the pane.
const listEl = ref(null)
function onListKey(e) {
  if (e.target !== e.currentTarget) return
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault()
    const card = neighborCard(rows.value, activeCard.value?.key || null, e.key === 'ArrowUp' ? 'up' : 'down')
    if (card) {
      activateCard(card)
      nextTick(() => {
        const el = listEl.value && [...listEl.value.querySelectorAll('[data-card-key]')].find((n) => n.dataset.cardKey === card.key)
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
        if (listEl.value) listEl.value.focus()
      })
    }
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const card = activeCard.value
    const target = card && cardTargetPane(card)
    if (target) emit('focus-pane', target)
  }
}

// --- Menus -------------------------------------------------------------------
const menu = ref(null) // { kind, anchor, side, align, items, width, label }
function openMenu(kind, anchor, items, extra = {}) {
  menu.value = { kind, anchor, items, side: 'bottom', align: 'start', ...extra }
}
function closeMenu() {
  menu.value = null
}
function rectOf(e) {
  const r = e.currentTarget.getBoundingClientRect()
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
}

function sortOptions() {
  return [
    { id: 'name', label: t('sidebar.options.sortName', 'Name') },
    {
      id: 'smart',
      label: t('sidebar.options.sortSmart', 'Agent activity'),
      description: t('sidebar.options.sortSmartHint', 'Agents that need attention, then most recent activity.')
    },
    { id: 'recent', label: t('sidebar.options.recent', 'Recent') },
    { id: 'repo', label: t('sidebar.options.project', 'Project') },
    {
      id: 'manual',
      label: t('sidebar.options.manual', 'Manual'),
      description: t('sidebar.options.sortManualHint', 'The project folder first, then each task copy as it was made.')
    }
  ]
}
function projectOrderOptions() {
  return [
    {
      id: 'manual',
      label: t('sidebar.options.manual', 'Manual'),
      description: t('sidebar.options.orderManualHint', 'Drag projects to arrange them')
    },
    {
      id: 'recent',
      label: t('sidebar.options.recent', 'Recent'),
      description: t('sidebar.options.orderRecentHint', 'Most recent workspace activity')
    }
  ]
}

// Orca's Clear Filters (sidebar-filter-actions.ts, MIT, Copyright (c) 2026
// Lovecast Inc.): back to the defaults, only what is set.
function clearFilters() {
  if (settings.showSleepingWorkspaces !== true) settings.showSleepingWorkspaces = true
  if (settings.hideDefaultBranchWorkspace) settings.hideDefaultBranchWorkspace = false
  if (settings.alwaysShowDefaultBranchWorkspace === false) settings.alwaysShowDefaultBranchWorkspace = true
  if (settings.sidebarFilterRepoIds.length) settings.sidebarFilterRepoIds = []
}

// Orca's useWorkspaceOptionsFilterBadge.
const filterBadge = computed(() => {
  const selected = props.projects.filter((p) => settings.sidebarFilterRepoIds.includes(p.id)).length
  const sleeping = settings.showSleepingWorkspaces !== true
  const exemption = !settings.showSleepingWorkspaces && !settings.alwaysShowDefaultBranchWorkspace
  const count = (sleeping ? 1 : 0) + (settings.hideDefaultBranchWorkspace ? 1 : 0) + (exemption ? 1 : 0) + selected
  return {
    count,
    label:
      count === 1
        ? t('sidebar.options.filterCount', '{{count}} filter', { count })
        : t('sidebar.options.filterCount', '{{count}} filters', { count })
  }
})

function projectFilterLabel() {
  const sel = props.projects.filter((p) => settings.sidebarFilterRepoIds.includes(p.id))
  if (!sel.length) return t('sidebar.options.allProjects', 'All projects')
  if (sel.length === 1) return sel[0].name
  return t('sidebar.options.projectCount', '{{count}} projects', { count: sel.length })
}

function optionsItems() {
  const items = [{ type: 'label', label: t('sidebar.options.title', 'Workspace options'), className: 'orca-menu-title' }]
  if (props.projects.length > 1) {
    const filter = settings.sidebarFilterRepoIds
    items.push({ type: 'label', label: t('sidebar.options.show', 'Show') })
    items.push({
      type: 'sub',
      label: t('sidebar.options.projects', 'Projects'),
      hint: projectFilterLabel(),
      width: 256,
      children: [
        {
          type: 'item',
          label: t('sidebar.options.clear', 'Clear'),
          disabled: !filter.length,
          keepOpen: true,
          onSelect: () => (settings.sidebarFilterRepoIds = [])
        },
        { type: 'separator' },
        ...props.projects.map((p) => ({
          type: 'checkbox',
          label: p.name,
          checked: filter.includes(p.id),
          onSelect: () =>
            (settings.sidebarFilterRepoIds = filter.includes(p.id) ? filter.filter((x) => x !== p.id) : [...filter, p.id])
        }))
      ]
    })
    items.push({ type: 'separator' })
  }
  items.push({ type: 'label', label: t('sidebar.options.groupBy', 'Group by') })
  items.push({
    type: 'segmented',
    label: t('sidebar.options.groupBy', 'Group by'),
    value: settings.sidebarGroupBy,
    options: [
      { id: 'none', label: t('sidebar.options.groupNone', 'None') },
      { id: 'repo', label: t('sidebar.options.project', 'Project') }
    ],
    onChange: (v) => (settings.sidebarGroupBy = v)
  })
  items.push({ type: 'separator' })
  items.push({
    type: 'sub',
    label: t('sidebar.options.sortBy', 'Sort by'),
    hint: sortOptions().find((o) => o.id === settings.sidebarSortBy)?.label || t('sidebar.options.sort', 'Sort'),
    width: 176,
    children: sortOptions().map((o) => ({
      type: 'radio',
      label: o.label,
      title: o.description || '',
      checked: settings.sidebarSortBy === o.id,
      onSelect: () => (settings.sidebarSortBy = o.id)
    }))
  })
  if (settings.sidebarGroupBy === 'repo') {
    items.push({
      type: 'sub',
      label: t('sidebar.options.projectOrder', 'Project order'),
      hint:
        projectOrderOptions().find((o) => o.id === settings.sidebarProjectOrderBy)?.label ||
        t('sidebar.options.manual', 'Manual'),
      width: 176,
      children: projectOrderOptions().map((o) => ({
        type: 'radio',
        label: o.label,
        title: o.description,
        checked: settings.sidebarProjectOrderBy === o.id,
        onSelect: () => (settings.sidebarProjectOrderBy = o.id)
      }))
    })
  }
  items.push({
    type: 'sub',
    label: t('sidebar.options.cardLayout', 'Card layout'),
    hint: settings.compactWorktreeCards ? t('sidebar.options.compact', 'Compact') : t('sidebar.options.detailed', 'Detailed'),
    width: 176,
    children: [
      { id: false, label: t('sidebar.options.detailed', 'Detailed') },
      { id: true, label: t('sidebar.options.compact', 'Compact') }
    ].map((o) => ({
      type: 'radio',
      label: o.label,
      checked: settings.compactWorktreeCards === o.id,
      onSelect: () => (settings.compactWorktreeCards = o.id)
    }))
  })
  const props_ = settings.worktreeCardProperties
  const toggleProp = (id) =>
    (settings.worktreeCardProperties = props_.includes(id) ? props_.filter((x) => x !== id) : [...props_, id])
  items.push({
    type: 'sub',
    label: t('sidebar.options.showProperties', 'Show properties'),
    hint: settings.compactWorktreeCards ? t('sidebar.options.hover', 'Hover') : props_.length ? String(props_.length) : '',
    width: 192,
    children: [
      {
        type: 'checkbox',
        label: t('sidebar.options.ports', 'Ports'),
        checked: props_.includes('ports'),
        onSelect: () => toggleProp('ports')
      },
      {
        type: 'checkbox',
        label: t('sidebar.options.agentActivity', 'Agent activity'),
        checked: props_.includes('inline-agents'),
        onSelect: () => toggleProp('inline-agents')
      },
      // The host chip of a project on an SSH host, after Orca's host card
      // property (MIT, Copyright (c) 2026 Lovecast Inc.).
      {
        type: 'checkbox',
        label: t('sidebar.options.host', 'Host'),
        checked: props_.includes('host'),
        onSelect: () => toggleProp('host')
      },
      { type: 'separator' },
      { type: 'label', label: t('sidebar.options.agentActivityLayout', 'Agent activity layout') },
      ...[
        { id: 'compact', label: t('sidebar.options.compact', 'Compact') },
        { id: 'full', label: t('sidebar.options.fullList', 'Full list') }
      ].map((o) => ({
        type: 'radio',
        label: o.label,
        checked: settings.agentActivityDisplayMode === o.id,
        onSelect: () => (settings.agentActivityDisplayMode = o.id)
      }))
    ]
  })
  items.push({ type: 'separator' })
  items.push({ type: 'label', label: t('sidebar.options.filters', 'Filters') })
  items.push({
    type: 'switch',
    icon: Moon,
    label: t('sidebar.options.hideSleeping', 'Hide sleeping'),
    checked: !settings.showSleepingWorkspaces,
    onChange: (hide) => (settings.showSleepingWorkspaces = !hide)
  })
  if (!settings.showSleepingWorkspaces) {
    items.push({
      type: 'switch',
      icon: GitBranch,
      indented: true,
      label: t('sidebar.options.exceptDefault', 'Except default branch'),
      ariaLabel: t('sidebar.options.exceptDefaultHint', 'Keep the default branch visible while hiding sleeping workspaces'),
      checked: settings.alwaysShowDefaultBranchWorkspace,
      onChange: (v) => (settings.alwaysShowDefaultBranchWorkspace = v)
    })
  }
  items.push({
    type: 'switch',
    icon: GitBranch,
    label: t('sidebar.options.hideDefault', 'Hide default branch'),
    checked: settings.hideDefaultBranchWorkspace,
    onChange: (v) => (settings.hideDefaultBranchWorkspace = v)
  })
  // Display, not a filter: it hides nothing from the list (not in the badge).
  items.push({
    type: 'switch',
    icon: CaptionsOff,
    label: t('sidebar.options.hideAgentTask', 'Hide the task under agents'),
    ariaLabel: t('sidebar.options.hideAgentTaskHint', 'Show only the agent names, without the task line under each'),
    checked: settings.hideAgentTaskLine,
    onChange: (v) => (settings.hideAgentTaskLine = v)
  })
  items.push({
    type: 'switch',
    icon: FileText,
    label: t('sidebar.docs.option', 'Markdown files'),
    ariaLabel: t('sidebar.docs.optionHint', 'Show the Markdown files line under each project'),
    checked: settings.sidebarDocs,
    onChange: (v) => (settings.sidebarDocs = v)
  })
  return items
}
// The options menu is rebuilt on every change so its checks stay live.
const optionsOpen = ref(null) // anchor rect
const optionsMenuItems = computed(() => (optionsOpen.value ? optionsItems() : []))

// Rename and the project's folder (local, or on its SSH host); nothing for a
// Live Share guest. On a card (not under the project's own name), Rename
// says it is the project's.
function projectEditItems(project, { onCard = false } = {}) {
  if (isGuestProject(project)) return []
  const wsId = project.id
  const folder = project.remote ? project.remote.path : project.cwd
  return [
    {
      type: 'item',
      icon: Pencil,
      label: onCard ? t('sidebar.card.renameProject', 'Rename Project…') : t('sidebar.project.rename', 'Rename'),
      onSelect: () => startRename(project)
    },
    {
      type: 'item',
      icon: FolderOpen,
      label: folder ? t('sidebar.project.changeFolder', 'Change Project Folder…') : t('sidebar.project.setFolder', 'Set Project Folder…'),
      title: folder ? t('sidebar.project.folder', 'Project folder: {{path}}', { path: folder }) : t('sidebar.project.folderHint', 'New panes start in the project folder'),
      onSelect: () => emit('folder', wsId)
    }
  ]
}

function projectActionItems(project) {
  const wsId = project.id
  return [
    ...projectEditItems(project),
    ...groupItem(project),
    { type: 'separator' },
    {
      type: 'item',
      icon: ListPlus,
      label: t('sidebar.project.newTask', 'New Task…'),
      onSelect: () => {
        emit('select', wsId)
        emit('new-task')
      }
    },
    {
      type: 'item',
      icon: MessageSquare,
      label: t('sidebar.project.messageAll', 'Message All Agents…'),
      disabled: !projectPanes(wsId).some((p) => isAgentPane(p)),
      onSelect: () => startMessage(wsId, wsId)
    },
    {
      type: 'item',
      icon: Users,
      label: t('sidebar.team.new', 'New Team…'),
      disabled: pickableCount(wsId) < 2,
      title: pickableCount(wsId) < 2 ? t('sidebar.team.needsTwo', 'A team needs at least two agents that are in no team yet') : '',
      onSelect: () => startPicking(wsId, 'new')
    },
    { type: 'item', icon: StickyNote, label: t('sidebar.project.notes', 'Project Notes'), onSelect: () => emit('notes-ws', wsId) },
    ...liveShareItem(project),
    ...hiddenWorktreesItem(project),
    ...cleanupWorktreesItem(project),
    {
      type: 'item',
      icon: Activity,
      label: t('sidebar.project.activity', 'Activity'),
      onSelect: () => {
        emit('select', wsId)
        emit('activity', 'workspace')
      }
    },
    { type: 'separator' },
    { type: 'item', icon: Trash2, label: t('sidebar.project.remove', 'Remove Project'), danger: true, onSelect: () => emit('remove', wsId) }
  ]
}

// LIVE's tooltip: a project you share (who is connected there, or nobody
// yet), or a host's project in their session.
function liveTitle(project) {
  if (project.live !== 'host') return t('sidebar.project.liveGuest', 'A Live Share session: these panes run on the host’s computer')
  const names = (project.liveGuests || []).map((g) => g.name).join(', ')
  return names ? t('sidebar.project.liveHostWho', 'You share this project in Live Share. Connected here: {{names}}', { names }) : t('sidebar.project.liveHostNobody', 'You share this project in Live Share. Nobody is connected here yet.')
}

// While you share in Live Share: "Share in Live Share" or "Remove from Live
// Share" for a project of yours (not a Live Share project: a host's), and,
// for a shared one, who has access to it. The last project shared stays
// (Stop sharing ends the share).
function liveShareItem(project) {
  const ls = props.liveShare
  if (!ls || !ls.sharing || (ls.guest || []).includes(project.id)) return []
  const shared = (ls.shared || []).includes(project.id)
  if (!shared) {
    return [
      {
        type: 'item',
        icon: ScreenShare,
        label: t('liveShare.sidebar.add', 'Share in Live Share'),
        title: t('liveShare.sidebar.addHint', 'Guests already in see it once you turn it on for them (Live Share, in the toolbar)'),
        onSelect: () => emit('live-share-project', project.id, true)
      }
    ]
  }
  const last = (ls.shared || []).length <= 1
  return [
    {
      type: 'item',
      icon: Users,
      label: t('liveShare.sidebar.access', 'Who has access…'),
      title: t('liveShare.sidebar.accessHint', 'The people and invitations that see this project, and what they can do'),
      onSelect: () => emit('live-share-access', project.id)
    },
    {
      type: 'item',
      icon: ScreenShareOff,
      label: t('liveShare.sidebar.remove', 'Remove from Live Share'),
      disabled: last,
      title: last ? t('liveShare.sidebar.last', 'This is the only project you share. To stop, use Stop sharing in Live Share.') : t('liveShare.sidebar.removeHint', 'Its panes vanish for every guest at once'),
      onSelect: () => emit('live-share-project', project.id, false)
    }
  ]
}

// "Hidden Worktrees (N)...", for a project with other worktrees.
function hiddenWorktreesItem(project) {
  const { hidden, shown } = worktreesOf(project)
  if (!hidden.length && !shown.length) return []
  return [
    {
      type: 'item',
      icon: EyeOff,
      label: t('sidebar.hiddenWorktrees.menu', 'Hidden Worktrees ({{count}})…', { count: hidden.length }),
      onSelect: () => (hiddenDialogId.value = project.id)
    }
  ]
}

// "Clean Up Worktrees...", for a local project with other worktrees.
function cleanupWorktreesItem(project) {
  if (!project.cwd || project.remote || !(project.worktrees || []).some((w) => w && !w.isMain)) return []
  return [
    {
      type: 'item',
      icon: Eraser,
      label: t('sidebar.project.cleanupWorktrees', 'Clean Up Worktrees…'),
      title: t('sidebar.project.cleanupWorktreesHint', 'Remove merged or inactive worktrees, with their git state'),
      onSelect: () => emit('cleanup-worktrees', project.id)
    }
  ]
}

function cardMenuItems(card) {
  const items = [{ type: 'label', label: t('sidebar.card.workspace', 'Workspace') }]
  if (card.path) {
    items.push({ type: 'item', icon: FolderOpen, label: t('sidebar.card.openInExplorer', 'Open in File Explorer'), onSelect: () => emit('reveal', card.path) })
    items.push({ type: 'item', icon: Copy, label: t('sidebar.card.copyPath', 'Copy Path'), onSelect: () => emit('copy', card.path, 'path') })
  }
  items.push({
    type: 'item',
    icon: Copy,
    label: t('sidebar.card.copyName', 'Copy Worktree Name'),
    onSelect: () => emit('copy', card.branch || card.title, 'name')
  })
  items.push({ type: 'separator' })
  // The project's own card: rename it / move its folder from here too.
  const owner = card.isMain ? props.projects.find((p) => p.id === card.projectId) : null
  if (owner && !isGuestProject(owner)) {
    items.push(...projectEditItems(owner, { onCard: true }))
    items.push({ type: 'separator' })
  }
  if (card.taskId) {
    items.push({ type: 'item', icon: GitCompare, label: t('sidebar.card.review', 'Review Changes…'), onSelect: () => emit('review-task', card.taskId) })
    items.push({ type: 'separator' })
  }
  // Agents and terminals. A chat agent has no terminal to stop (it stops by itself when idle).
  const sleepable = card.panes.filter((r) => (r.kind === 'agent' || r.kind === 'shell') && !r.chat && !r.sleeping).map((r) => r.id)
  items.push({
    type: 'item',
    icon: Moon,
    label: t('sidebar.card.sleep', 'Sleep'),
    title: t('sidebar.card.sleepHint', 'Close all active panels in this workspace to free up memory and CPU.'),
    disabled: !sleepable.length,
    onSelect: () => emit('sleep', sleepable)
  })
  if (card.isMain) {
    items.push({
      type: 'item',
      icon: Trash2,
      label: t('sidebar.card.deleteWorktree', 'Delete Worktree'),
      danger: true,
      disabled: true,
      title: t('sidebar.card.deletePrimaryHint', "Primary worktree — can't be deleted. Remove the project instead.")
    })
    items.push({
      type: 'item',
      icon: Trash2,
      label: t('sidebar.card.removeProject', 'Remove Project from Tessel'),
      danger: true,
      onSelect: () => emit('remove', card.projectId)
    })
  } else {
    items.push({
      type: 'item',
      icon: Trash2,
      label: t('sidebar.card.delete', 'Delete'),
      danger: true,
      disabled: !card.taskId,
      title: card.taskId ? '' : t('sidebar.card.deleteHint', 'Only a task copy can be deleted here'),
      onSelect: () => emit('delete-task', card.taskId)
    })
  }
  return items
}

function rowMenuItems(row, card) {
  const wsId = card.projectId
  const items = [{ type: 'label', label: row.paneName || row.title }]
  items.push({ type: 'item', icon: SquareTerminal, label: t('sidebar.row.goToPane', 'Go to Pane'), onSelect: () => focusRow(row.id) })
  if (row.kind === 'agent') {
    items.push({ type: 'separator' })
    const team = row.team ? teamById(row.team) : null
    if (team) {
      const members = projectPanes(wsId).filter((p) => isAgentPane(p) && p.team === team.id)
      items.push({ type: 'label', label: team.name })
      items.push({
        type: 'item',
        icon: MessageSquare,
        label: t('sidebar.team.message', 'Message the Team…'),
        onSelect: () => startMessage('team:' + team.id, wsId)
      })
      items.push({
        type: 'item',
        icon: Users,
        label: t('sidebar.team.addAgents', 'Add Agents…'),
        disabled: !pickableCount(wsId),
        onSelect: () => startPicking(wsId, team.id)
      })
      items.push({ type: 'item', icon: Activity, label: t('sidebar.team.activity', 'Team Activity'), onSelect: () => emit('activity', 'team:' + team.id) })
      if (team.leadId === row.id)
        items.push({ type: 'item', icon: Crown, label: t('sidebar.team.noLead', 'No Lead'), onSelect: () => emit('set-lead', team.id, null) })
      else
        items.push({
          type: 'item',
          icon: Crown,
          label: t('sidebar.team.makeLead', 'Make Lead'),
          title: t('sidebar.team.makeLeadHint', 'The lead gives tasks to the team and reviews them before you merge'),
          onSelect: () => emit('set-lead', team.id, row.id)
        })
      items.push({ type: 'item', icon: LogOut, label: t('sidebar.team.leave', 'Leave Team'), onSelect: () => emit('leave-team', row.id) })
      items.push({ type: 'item', icon: Pencil, label: t('sidebar.team.rename', 'Rename Team…'), onSelect: () => startTeamRename(team, wsId) })
      items.push({
        type: 'item',
        icon: Trash2,
        label: t('sidebar.team.ungroup', 'Ungroup Team'),
        danger: true,
        disabled: members.length === 0,
        onSelect: () => emit('disband-team', team.id)
      })
    } else {
      const wsTeams = props.teams.filter((tm) => projectPanes(wsId).some((p) => p.team === tm.id))
      items.push({
        type: 'item',
        icon: Users,
        label: t('sidebar.team.new', 'New Team…'),
        disabled: pickableCount(wsId) < 2,
        title: pickableCount(wsId) < 2 ? t('sidebar.team.needsTwo', 'A team needs at least two agents that are in no team yet') : '',
        onSelect: () => startPicking(wsId, 'new', row.id)
      })
      if (wsTeams.length) {
        items.push({
          type: 'sub',
          icon: Users,
          label: t('sidebar.team.addTo', 'Add to Team'),
          children: wsTeams.map((tm) => ({ type: 'item', label: tm.name, onSelect: () => emit('add-to-team', tm.id, [row.id]) }))
        })
      }
    }
    if (!row.chat) items.push({ type: 'separator' })
    if (!row.chat) items.push({
      type: 'item',
      icon: Moon,
      label: t('sidebar.card.sleep', 'Sleep'),
      disabled: row.sleeping,
      title: t('sidebar.row.sleepHint', 'Stop its terminal to free memory; opening the pane resumes the conversation.'),
      onSelect: () => emit('sleep', [row.id])
    })
  } else if (row.kind === 'shell') {
    items.push({ type: 'separator' })
    items.push({
      type: 'item',
      icon: Moon,
      label: t('sidebar.card.sleep', 'Sleep'),
      disabled: row.sleeping,
      title: t('sidebar.row.sleepHintShell', 'Stop its terminal to free memory; opening the pane starts a new one in the same folder.'),
      onSelect: () => emit('sleep', [row.id])
    })
  }
  return items
}

function openOptions(e) {
  optionsOpen.value = optionsOpen.value ? null : rectOf(e)
}

// --- Your groups of projects ----------------------------------------------------
// A project goes in one group (its menu: Group), a group folds its projects
// into one row. Kept in settings (sidebarFolders).
const folderDialog = ref(null) // { projectId } (a new group) | { folderId } (rename)
const folderOfProject = (id) => settings.sidebarFolders.find((f) => f.projectIds.includes(id)) || null
function setFolders(next) {
  settings.sidebarFolders = next
}
function moveToFolder(projectId, folderId) {
  setFolders(
    settings.sidebarFolders.map((f) => {
      const without = f.projectIds.filter((x) => x !== projectId)
      return f.id === folderId ? { ...f, projectIds: [...without, projectId] } : { ...f, projectIds: without }
    })
  )
}
function saveFolderDialog(name) {
  const d = folderDialog.value
  folderDialog.value = null
  if (!d || !name) return
  if (d.folderId) {
    setFolders(settings.sidebarFolders.map((f) => (f.id === d.folderId ? { ...f, name } : f)))
    return
  }
  const id = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  setFolders([...settings.sidebarFolders.map((f) => ({ ...f, projectIds: f.projectIds.filter((x) => x !== d.projectId) })), { id, name, projectIds: d.projectId ? [d.projectId] : [] }])
}
function ungroup(folderId) {
  setFolders(settings.sidebarFolders.filter((f) => f.id !== folderId))
  settings.sidebarCollapsedGroups = settings.sidebarCollapsedGroups.filter((k) => k !== `folder:${folderId}`) // i18n-ignore
}
const folderDialogName = computed(() => {
  const d = folderDialog.value
  return d && d.folderId ? settings.sidebarFolders.find((f) => f.id === d.folderId)?.name || '' : ''
})
function groupItem(project) {
  const current = folderOfProject(project.id)
  return [
    {
      type: 'sub',
      icon: Folder,
      label: t('sidebar.folder.group', 'Group'),
      hint: current ? current.name : '',
      width: 220,
      children: [
        ...settings.sidebarFolders.map((f) => ({
          type: 'radio',
          label: f.name,
          checked: !!current && current.id === f.id,
          onSelect: () => moveToFolder(project.id, f.id)
        })),
        ...(settings.sidebarFolders.length ? [{ type: 'separator' }] : []),
        {
          type: 'item',
          label: t('sidebar.folder.new', 'New group…'),
          onSelect: () => (folderDialog.value = { projectId: project.id })
        },
        {
          type: 'item',
          label: t('sidebar.folder.none', 'Out of its group'),
          disabled: !current,
          onSelect: () => moveToFolder(project.id, null)
        }
      ]
    }
  ]
}
function openFolderActions(folder, e) {
  openMenu(
    'folder',
    rectOf(e),
    [
      { type: 'item', icon: Pencil, label: t('sidebar.folder.rename', 'Rename group…'), onSelect: () => (folderDialog.value = { folderId: folder.id }) },
      { type: 'separator' },
      { type: 'item', icon: Trash2, label: t('sidebar.folder.ungroup', 'Ungroup (keeps the projects)'), danger: true, onSelect: () => ungroup(folder.id) }
    ],
    { align: 'end', label: folder.name }
  )
}

function openProjectActions(project, e) {
  openMenu('project', rectOf(e), projectActionItems(project), {
    align: 'end',
    label: t('sidebar.project.actionsFor', 'Project actions for {{name}}', { name: project.name })
  })
}
function openCardMenu(card, e) {
  openMenu('card', { x: e.clientX, y: e.clientY }, cardMenuItems(card), {
    offset: 0,
    width: 208,
    label: t('sidebar.card.workspace', 'Workspace')
  })
}
function openRowMenu(row, card, e) {
  openMenu('row', { x: e.clientX, y: e.clientY }, rowMenuItems(row, card), { offset: 0, width: 224, label: row.title })
}

function portsOf(card) {
  return props.ports[card.key] || []
}

function wsOptionsLabel(active) {
  const badge = filterBadge.value
  if (!badge.count) return t('sidebar.options.title', 'Workspace options')
  return active
    ? t('sidebar.options.titleActive', 'Workspace options ({{filters}} active)', { filters: badge.label })
    : t('sidebar.options.titleFilters', 'Workspace options ({{filters}})', { filters: badge.label })
}
// "SSH · host" after a remote project's name (mustaches cannot sit in the template's).
function remoteHostLabel(project) {
  return t('project.sidebar.onHost', 'SSH · {{host}}', { host: project.remote.host })
}
function sectionTitle(project) {
  if (!project) return ''
  // A project on a remote host (Add a project): its host and folder there.
  if (project.remote)
    return t('project.sidebar.titleRemote', '{{name}}\n{{host}}:{{path}}\nDouble-click to rename', {
      name: project.name,
      host: project.remote.host,
      path: project.remote.path
    })
  if (project.repoCount && project.cwd)
    return t('project.sidebar.titleGroup', '{{name}}\n{{path}}\nGroup of {{count}} repositories\nDouble-click to rename', {
      name: project.name,
      path: project.cwd,
      count: project.repoCount
    })
  return project.cwd
    ? t('sidebar.project.titleWithFolder', '{{name}}\n{{path}}\nDouble-click to rename', { name: project.name, path: project.cwd })
    : t('sidebar.project.titleNoFolder', '{{name}}\nDouble-click to rename', { name: project.name })
}
function pickHint(wsId) {
  if (picked.value.length) return t('sidebar.team.selected', '{{count}} selected', { count: picked.value.length })
  if (!pickableCount(wsId)) return t('sidebar.team.allInTeams', 'Every agent here is already in a team. Use Leave Team in an agent’s menu to free it.')
  return pickTeam.value
    ? t('sidebar.team.tickToAddTo', 'Tick the agents to add to {{team}}', { team: pickTeam.value.name })
    : t('sidebar.team.tickTwo', 'Tick at least two agents that work together')
}
function messagePlaceholder() {
  return messagingId.value && messagingId.value.startsWith('team:')
    ? t('sidebar.message.teamPlaceholder', 'Message every agent of {{team}}… (Enter to send, Shift+Enter for a new line)', { team: teamName(messagingId.value.slice(5)) })
    : t('sidebar.message.workspacePlaceholder', 'Message every agent of this workspace… (Enter to send, Shift+Enter for a new line)')
}

function onDocKey(e) {
  if (e.key === 'Escape' && picking.value) cancelPicking()
}
onMounted(() => window.addEventListener('keydown', onDocKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onDocKey))

// Collapsed rail: each project with its busy / needs-you dot.
const railItems = computed(() =>
  props.projects.map((p) => {
    const agents = (p.panes || []).filter((x) => isAgentPane(x) && !x.sleeping)
    return {
      id: p.id,
      name: p.name,
      needsYou: agents.some((x) => x.state === 'approval' || x.attention),
      busy: agents.some((x) => x.state === 'working')
    }
  })
)

defineExpose({
  // The rename dialog, whatever the grouping (the command palette).
  openRenameDialog: (id) => {
    const p = props.projects.find((i) => i.id === id)
    if (p && !isGuestProject(p)) renameDialogId.value = p.id
  },
  startRename: (id) => {
    const p = props.projects.find((i) => i.id === id)
    // A new project in the flat list: no dialog out of nowhere.
    if (p && options.value.groupBy !== 'none') startRename(p)
  },
  startMessage: (wsId) => {
    if (messagingId.value !== wsId) startMessage(wsId, wsId)
  }
})
</script>

<template>
  <nav
    ref="navEl"
    class="osb"
    :class="{ collapsed, resizing }"
    :style="sidebarStyle"
    :aria-label="t('sidebar.workspaces', 'Workspaces')"
    data-worktree-sidebar=""
  >
    <template v-if="!collapsed">
      <!-- SidebarHeader: section title and actions. -->
      <div class="osb-header">
        <span class="osb-header-title" :data-sidebar-section-title="grouped ? 'projects' : 'workspaces'">{{
          grouped ? t('sidebar.projects', 'Projects') : t('sidebar.workspaces', 'Workspaces')
        }}</span>
        <div class="osb-header-actions" data-sidebar-header-actions="">
          <button
            type="button"
            class="osb-icon-btn"
            :aria-label="t('sidebar.viewActivity', 'View activity')"
            :title="t('sidebar.viewActivity', 'View activity')"
            @click="emit('activity', 'workspace')"
          >
            <Bell :size="14" :stroke-width="2.25" aria-hidden="true" />
          </button>
          <button
            v-if="grouped && projects.length"
            type="button"
            class="osb-icon-btn"
            :class="{ on: searchOpen }"
            :aria-label="t('sidebar.searchProjects', 'Search projects')"
            :title="t('sidebar.searchProjects', 'Search projects')"
            :aria-pressed="searchOpen"
            data-test="sidebar-search-toggle"
            @click="toggleSearch"
          >
            <Search :size="14" :stroke-width="2.25" aria-hidden="true" />
          </button>
          <button
            v-if="grouped && projects.length"
            type="button"
            class="osb-icon-btn"
            :aria-label="canFold ? t('sidebar.collapseAll', 'Collapse all projects') : t('sidebar.expandAll', 'Expand all projects')"
            :title="canFold ? t('sidebar.collapseAll', 'Collapse all projects') : t('sidebar.expandAll', 'Expand all projects')"
            data-test="sidebar-fold-all"
            @click="toggleAllGroups"
          >
            <component :is="canFold ? ChevronsDownUp : ChevronsUpDown" :size="14" :stroke-width="2.25" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="osb-icon-btn osb-options-btn"
            :class="{ on: !!optionsOpen }"
            :aria-label="wsOptionsLabel(true)"
            :title="wsOptionsLabel(false)"
            aria-haspopup="menu"
            @click="openOptions"
          >
            <SlidersHorizontal :size="14" :stroke-width="2.25" aria-hidden="true" />
            <span v-if="filterBadge.count" class="osb-filter-badge" aria-hidden="true">{{
              filterBadge.count > 9 ? '9+' : filterBadge.count
            }}</span>
          </button>
          <button
            type="button"
            class="osb-icon-btn"
            :aria-label="t('sidebar.addProject', 'Add project')"
            :title="t('sidebar.addProject', 'Add project')"
            @click="emit('create')"
          >
            <FolderPlus :size="14" :stroke-width="2.25" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="osb-icon-btn"
            :aria-label="t('sidebar.newWorkspace', 'New workspace')"
            :title="t('sidebar.newWorkspace', 'New workspace')"
            @click="emit('new-task')"
          >
            <Plus :size="14" :stroke-width="2.25" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div v-if="searchOpen && grouped" class="osb-search">
        <Search :size="13" :stroke-width="2.25" aria-hidden="true" />
        <input
          ref="searchEl"
          v-model="projectSearch"
          type="text"
          spellcheck="false"
          autocomplete="off"
          :placeholder="t('sidebar.searchPlaceholder', 'Project name')"
          :aria-label="t('sidebar.searchProjects', 'Search projects')"
          data-test="sidebar-search"
          @keydown.esc.stop.prevent="onSearchEsc"
          @keydown.enter.prevent="onSearchEnter"
        />
        <button
          v-if="projectSearch"
          type="button"
          class="osb-search-clear"
          :aria-label="t('sidebar.searchClear', 'Clear the search')"
          :title="t('sidebar.searchClear', 'Clear the search')"
          data-test="sidebar-search-clear"
          @click="((projectSearch = ''), searchEl && searchEl.focus())"
        >
          <X :size="12" :stroke-width="2.25" aria-hidden="true" />
        </button>
      </div>

      <!-- WorktreeList -->
      <div
        ref="listEl"
        class="osb-list"
        role="listbox"
        :aria-label="t('sidebar.workspaces', 'Workspaces')"
        tabindex="0"
        @keydown="onListKey"
      >
        <!-- Where a dragged project lands. -->
        <div v-if="projectDrag && projectDrag.active && projectDrag.line !== null" class="osb-drop-line" :style="{ top: projectDrag.line + 'px' }" aria-hidden="true" data-test="project-drop-line"></div>
        <template v-for="r in rows" :key="r.key">
          <div v-if="r.type === 'folder'" class="osb-folder" data-test="sidebar-folder">
            <div
              class="osb-folder-header"
              role="button"
              tabindex="0"
              :aria-expanded="!r.collapsed"
              @click="toggleGroup(r.key)"
              @keydown.enter.prevent="toggleGroup(r.key)"
              @keydown.space.prevent="toggleGroup(r.key)"
              @contextmenu.prevent="openFolderActions(r.folder, $event)"
            >
              <ChevronDown :size="14" class="osb-folder-chev" :class="{ collapsed: r.collapsed }" aria-hidden="true" />
              <span class="osb-folder-label" :title="r.label">{{ r.label }}</span>
              <span class="osb-folder-count">{{ r.count }}</span>
              <button
                type="button"
                class="osb-header-action"
                :aria-label="t('sidebar.folder.actionsFor', 'Group actions for {{name}}', { name: r.label })"
                aria-haspopup="menu"
                @click.stop="openFolderActions(r.folder, $event)"
              >
                <Ellipsis :size="14" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div v-else-if="r.type === 'header'" class="osb-group" :class="{ first: r === rows[0], 'in-folder': !!r.folderId }">
            <div
              class="osb-section-header"
              :class="{
                current: r.project && r.project.id === currentId,
                flat: !r.project,
                dragging: !!(r.project && projectDrag && projectDrag.active && projectDrag.id === r.project.id)
              }"
              role="button"
              tabindex="0"
              :aria-expanded="r.count > 0 ? !r.collapsed : undefined"
              :aria-keyshortcuts="r.project ? 'Alt+ArrowUp Alt+ArrowDown' : undefined"
              :data-repo-header-id="r.project ? r.project.id : undefined"
              :data-ws-drop-id="r.project ? r.project.id : undefined"
              @pointerdown="onHeaderPointerDown(r, $event)"
              @click="onHeaderClick(r)"
              @keydown.enter.prevent="toggleGroup(r.key)"
              @keydown.space.prevent="toggleGroup(r.key)"
              @keydown.alt.up.prevent="moveProjectBy(r.project, -1)"
              @keydown.alt.down.prevent="moveProjectBy(r.project, 1)"
              @contextmenu.prevent="r.project && openProjectActions(r.project, $event)"
            >
              <div class="osb-section-title">
                <span v-if="r.project" class="osb-section-icon">
                  <!-- A project on an SSH host: a server, and its host after the name. -->
                  <Server v-if="r.project.remote" :size="14" aria-hidden="true" data-test="project-remote-icon" />
                  <Folder v-else :size="14" aria-hidden="true" />
                </span>
                <input
                  v-if="r.project && editingId === r.project.id"
                  :ref="(el) => (inputEls[r.project.id] = el)"
                  v-model="draft"
                  class="osb-rename"
                  :aria-label="t('sidebar.project.renameLabel', 'Rename project')"
                  @click.stop
                  @dblclick.stop
                  @keydown.stop
                  @blur="commitRename"
                  @keydown.enter.prevent.stop="commitRename"
                  @keydown.escape.prevent.stop="editingId = null"
                />
                <span
                  v-else
                  class="osb-section-label"
                  :title="sectionTitle(r.project)"
                  @dblclick.stop="r.project && startRename(r.project)"
                  >{{ r.label }}</span
                ><span
                  v-if="r.project && r.project.remote && editingId !== r.project.id"
                  class="osb-section-host"
                  data-test="project-remote-host"
                  >{{ remoteHostLabel(r.project) }}</span
                ><span v-if="r.project && r.project.live && editingId !== r.project.id" class="osb-live-wrap"
                  ><span
                    class="osb-live"
                    :class="[r.project.live, { muted: r.project.live === 'host' && !(r.project.liveGuests || []).length }]"
                    data-test="project-live"
                    :title="liveTitle(r.project)"
                    >{{ t('sidebar.project.liveBadge', 'LIVE') }}</span
                  ><LsAvatars v-if="r.project.live === 'host'" :people="r.project.liveGuests || []" :size="15" :lead="t('sidebar.project.liveWho', 'Connected here:')" /></span
                >
              </div>
              <div class="osb-section-actions" data-repo-header-actions="" @click.stop>
                <button
                  v-if="r.count > 0"
                  type="button"
                  class="osb-collapse"
                  :aria-label="r.collapsed ? t('sidebar.expandGroup', 'Expand {{name}}', { name: r.label }) : t('sidebar.collapseGroup', 'Collapse {{name}}', { name: r.label })"
                  @click.stop="toggleGroup(r.key)"
                >
                  <ChevronDown :size="14" :class="{ collapsed: r.collapsed }" aria-hidden="true" />
                </button>
                <template v-if="r.project">
                  <button
                    type="button"
                    class="osb-header-action"
                    :aria-label="t('sidebar.project.actionsFor', 'Project actions for {{name}}', { name: r.label })"
                    :title="t('sidebar.project.actions', 'Project actions')"
                    aria-haspopup="menu"
                    @click.stop="openProjectActions(r.project, $event)"
                  >
                    <Ellipsis :size="14" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    class="osb-header-action"
                    :aria-label="t('sidebar.project.createWorkspace', 'Create workspace for {{name}}', { name: r.label })"
                    :title="t('sidebar.project.createWorkspace', 'Create workspace for {{name}}', { name: r.label })"
                    @click.stop="emit('select', r.project.id), emit('new-task')"
                  >
                    <Plus :size="12" aria-hidden="true" />
                  </button>
                </template>
              </div>
            </div>

            <!-- Message box / team picking / team rename, under its project. -->
            <div v-if="r.project && messagingId && messagingWs === r.project.id" class="osb-inline-box">
              <textarea
                :ref="(el) => el && (messageEl = el)"
                v-model="messageDraft"
                rows="3"
                :placeholder="messagePlaceholder()"
                @keydown.enter.exact.prevent="sendMessage"
                @keydown.escape.prevent.stop="messagingId = null"
              ></textarea>
              <div class="osb-inline-actions">
                <button type="button" class="osb-btn" @click="messagingId = null">{{ t('sidebar.cancel', 'Cancel') }}</button>
                <button type="button" class="osb-btn primary" :disabled="!messageDraft.trim()" @click="sendMessage">
                  {{ t('sidebar.message.send', 'Send') }}
                </button>
              </div>
            </div>
            <div v-if="r.project && editingTeam && editingTeam.wsId === r.project.id" class="osb-inline-box">
              <input
                :ref="(el) => el && (teamInputEl = el)"
                v-model="teamDraft"
                class="osb-rename wide"
                maxlength="40"
                :aria-label="t('sidebar.team.name', 'Team name')"
                @blur="commitTeamRename"
                @keydown.enter.prevent.stop="commitTeamRename"
                @keydown.escape.prevent.stop="editingTeam = null"
              />
            </div>
            <div v-if="r.project && picking && picking.wsId === r.project.id" class="osb-inline-box osb-pick-bar" data-test="sidebar-pick-bar">
              <span>{{ pickHint(r.project.id) }}</span>
              <div class="osb-inline-actions">
                <button type="button" class="osb-btn" @click="cancelPicking">{{ t('sidebar.cancel', 'Cancel') }}</button>
                <button
                  type="button"
                  class="osb-btn primary"
                  :disabled="pickTeam ? !picked.length : picked.length < 2"
                  @click="groupPicked"
                >
                  <span
                    v-text="pickTeam ? t('sidebar.team.addToName', 'Add to {{team}}', { team: pickTeam.name }) : t('sidebar.team.group', 'Group as a team')"
                  ></span>
                </button>
              </div>
            </div>
          </div>

          <div v-else-if="r.type === 'hidden'" class="osb-hidden-row" data-test="sidebar-hidden-row">
            <span v-text="t('sidebar.hiddenByFilters', '{{count}} hidden by the filters', { count: r.count }) "></span>
            <button type="button" class="osb-link" data-test="sidebar-clear-filters" @click="clearFilters">
              {{ t('sidebar.clearFilters', 'Clear filters') }}
            </button>
          </div>
          <!-- A worktree you chose to show: a row under its project. -->
          <div v-else-if="r.type === 'branch'" class="osb-others osb-wt-shown" data-test="sidebar-shown-worktree">
            <div class="osb-wt-line">
              <button
                type="button"
                class="osb-others-row"
                data-test="sidebar-other-branch"
                :title="branchTitle(r.item)"
                @click="openBranch(r.item)"
              >
                <GitBranch :size="12" aria-hidden="true" />
                <span class="osb-others-branch">{{ r.item.label }}</span>
                <span v-if="r.item.folder !== r.item.label" class="osb-others-folder">{{ r.item.folder }}</span>
              </button>
              <button
                type="button"
                class="osb-wt-x"
                data-test="sidebar-hide-worktree"
                :title="t('sidebar.hiddenWorktrees.hide', 'Hide')"
                :aria-label="t('sidebar.hiddenWorktrees.hideNamed', 'Hide {{name}}', { name: r.item.label })"
                @click="hideWorktree(r.project.id, r.item.path)"
              >
                <EyeOff :size="12" aria-hidden="true" />
              </button>
            </div>
          </div>
          <!-- The project's hidden worktrees: one folded line, a preview by folder when unfolded. -->
          <section v-else-if="r.type === 'others'" class="osb-others" data-test="sidebar-others">
            <div class="osb-wt-line">
              <button
                type="button"
                class="osb-others-toggle"
                data-test="sidebar-others-toggle"
                :aria-expanded="r.open"
                @click="toggleOthers(r.groupKey)"
              >
                <ChevronDown :size="12" :class="{ collapsed: !r.open }" aria-hidden="true" />
                <span class="osb-others-branch" v-text="hiddenWorktreesLabel(r.count)"></span>
              </button>
              <button
                type="button"
                class="osb-wt-x"
                data-test="sidebar-others-dismiss"
                :title="dontShowAgainLabel()"
                :aria-label="
                  t('sidebar.hiddenWorktrees.dismissLabel', 'Hide discovered worktrees permanently for {{project}}', { project: r.project.name })
                "
                @click="dismissWorktreeLine(r.groupKey)"
              >
                <X :size="12" aria-hidden="true" />
              </button>
            </div>
            <div v-if="r.open" class="osb-others-list" :aria-label="t('sidebar.hiddenWorktrees.groups', 'Hidden worktree groups')">
              <div v-for="g in r.groups" :key="g.key" class="osb-wt-group" data-test="sidebar-worktree-group">
                <div class="osb-wt-group-head">
                  <span class="osb-wt-group-path" :title="g.path">{{ g.path }}</span>
                  <span class="osb-wt-count">{{ g.count }}</span>
                </div>
                <div v-for="item in g.items" :key="item.key" class="osb-wt-line osb-wt-item" data-test="sidebar-hidden-worktree">
                  <span class="osb-others-branch" :title="branchTitle(item)">{{ item.label }}</span>
                  <span v-if="item.folder !== item.label" class="osb-others-folder">{{ item.folder }}</span>
                  <button
                    type="button"
                    class="osb-link osb-wt-show"
                    data-test="sidebar-show-worktree"
                    :aria-label="t('sidebar.hiddenWorktrees.showNamed', 'Show {{name}}', { name: item.label })"
                    @click="showWorktree(r.project.id, item.path)"
                  >
                    {{ t('sidebar.hiddenWorktrees.show', 'Show') }}
                  </button>
                </div>
                <button
                  v-if="g.more"
                  type="button"
                  class="osb-link osb-wt-more"
                  data-test="sidebar-worktree-group-more"
                  @click="toggleWorktreeGroup(r.groupKey, g.key)"
                  v-text="
                    g.full
                      ? t('sidebar.hiddenWorktrees.showFewer', 'Show fewer')
                      : t('sidebar.hiddenWorktrees.showMore', 'Show {{count}} more', { count: g.more })
                  "
                ></button>
              </div>
              <div
                v-if="r.moreGroups"
                class="osb-wt-more-groups"
                data-test="sidebar-worktree-more-groups"
                v-text="t('sidebar.hiddenWorktrees.moreLocations', '+ {{count}} more locations', { count: r.moreGroups })"
              ></div>
              <p class="osb-wt-hint">{{ t('sidebar.hiddenWorktrees.hint', 'Change this later from the project menu.') }}</p>
            </div>
          </section>
          <ProjectDocs
            v-else-if="r.type === 'docs'"
            :project="r.project"
            :group-key="r.groupKey"
            :now="now"
            @open="emit('open-doc', r.project.id, $event)"
            @copy="emit('copy', $event)"
          />
          <WorktreeCard
            v-else
            :card="r.card"
            :grouped="grouped"
            :compact-cards="settings.compactWorktreeCards"
            :show-ports="showPorts"
            :show-agents="showAgents"
            :show-host="showHost"
            :agent-mode="settings.agentActivityDisplayMode"
            :expanded="isExpanded(r.card)"
            :ports="portsOf(r.card)"
            :project-name="projectNames[r.card.projectId] || ''"
            :show-project-badge="!grouped && !settings.compactWorktreeCards"
            :picking="pickingFor(r.card.projectId)"
            :team-name="teamName"
            @activate="activateCard"
            @context="openCardMenu"
            @toggle-expanded="toggleExpanded"
            @focus-pane="focusRow"
            @row-context="openRowMenu"
            @toggle-read="toggleRead"
            @pick="onPick"
            @port-open="emit('port-open', $event)"
            @port-copy="emit('port-copy', $event)"
            @port-stop="emit('port-stop', $event)"
          />
          <div v-if="r.type === 'card' && picking && r.key === pickBarCardKey" class="osb-inline-box osb-pick-bar" data-test="sidebar-pick-bar">
            <span>{{ pickHint(picking.wsId) }}</span>
            <div class="osb-inline-actions">
              <button type="button" class="osb-btn" @click="cancelPicking">{{ t('sidebar.cancel', 'Cancel') }}</button>
              <button type="button" class="osb-btn primary" :disabled="pickTeam ? !picked.length : picked.length < 2" @click="groupPicked">
                <span
                  v-text="pickTeam ? t('sidebar.team.addToName', 'Add to {{team}}', { team: pickTeam.name }) : t('sidebar.team.group', 'Group as a team')"
                ></span>
              </button>
            </div>
          </div>
        </template>
        <div v-if="nothingFound" class="osb-empty" data-test="sidebar-search-empty" v-text="searchNoMatch"></div>
        <div v-if="nothingMatches" class="osb-empty">
          {{ t('sidebar.noMatch', 'No workspaces match these filters.') }}
          <button v-if="filterBadge.count" type="button" class="osb-link" data-test="sidebar-empty-clear" @click="clearFilters">
            {{ t('sidebar.clearFilters', 'Clear filters') }}
          </button>
        </div>
      </div>
    </template>

    <!-- Collapsed: one badge per project. -->
    <template v-else>
      <div class="osb-rail">
        <button
          v-for="p in railItems"
          :key="p.id"
          type="button"
          class="osb-rail-item"
          :class="{ current: p.id === currentId }"
          :title="p.name"
          :aria-label="p.name"
          @click="emit('select', p.id)"
        >
          {{ initials(p.name) }}
          <span v-if="p.needsYou" class="osb-rail-dot attention" :title="t('sidebar.rail.waiting', 'An agent is waiting for you')"></span>
          <span v-else-if="p.busy" class="osb-rail-dot" :title="t('sidebar.rail.working', 'An agent is working')"></span>
        </button>
        <button
          type="button"
          class="osb-icon-btn"
          :aria-label="t('sidebar.addProject', 'Add project')"
          :title="t('sidebar.addProject', 'Add project')"
          @click="emit('create')"
        >
          <FolderPlus :size="14" :stroke-width="2.25" aria-hidden="true" />
        </button>
      </div>
    </template>

    <OrcaMenu
      :open="!!optionsOpen"
      :anchor="optionsOpen"
      side="right"
      :offset="8"
      :width="288"
      :items="optionsMenuItems"
      :label="t('sidebar.options.title', 'Workspace options')"
      @close="optionsOpen = null"
    />
    <OrcaMenu
      :open="!!menu"
      :anchor="menu && menu.anchor"
      :side="menu ? menu.side : 'bottom'"
      :align="menu ? menu.align : 'start'"
      :offset="menu && menu.offset !== undefined ? menu.offset : 6"
      :width="menu && menu.width"
      :items="menu ? menu.items : []"
      :label="menu ? menu.label || t('sidebar.menu', 'Menu') : t('sidebar.menu', 'Menu')"
      @close="closeMenu"
    />

    <Teleport to="body">
      <RenameProjectDialog
        v-if="renameDialogProject"
        :name="renameDialogProject.name"
        @save="saveRenameDialog"
        @close="renameDialogId = null"
      />
      <RenameProjectDialog
        v-if="folderDialog"
        :name="folderDialogName"
        :title="folderDialog.folderId ? t('sidebar.folder.renameTitle', 'Rename group') : t('sidebar.folder.newTitle', 'New group')"
        :label="t('sidebar.folder.nameLabel', 'Group name')"
        :empty="t('sidebar.folder.empty', 'Enter a name for this group.')"
        @save="saveFolderDialog"
        @close="folderDialog = null"
      />
      <HiddenWorktreesDialog
        v-if="hiddenDialog"
        :project-name="hiddenDialog.project.name"
        :items="hiddenDialog.hidden"
        :shown-count="hiddenDialog.shownCount"
        @show="showWorktree(hiddenDialog.project.id, $event)"
        @close="hiddenDialogId = null"
      />
    </Teleport>

    <div class="osb-resize" :title="t('sidebar.resizeHint', 'Drag to resize. Double-click to reset.')" @pointerdown="startResize">
      <div class="osb-resize-line"></div>
    </div>
  </nav>
</template>
