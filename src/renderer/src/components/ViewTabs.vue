<script setup>
// The tabs above the panes (paneViews.js): Terminal (the grid of terminals
// and agents), then each editor and browser pane of the grid on screen, each
// shown alone in the whole room. A click shows one; an editor's or a
// browser's × (or a middle-click) closes it. Drawn above the grid on the
// Terminal tab, and in the header of the editor or browser on screen, so it
// is always the one line at the top: Terminal first, always.
import { computed, inject } from 'vue'
import { Bot, Globe, Plus, ScrollText, SquareTerminal, X } from 'lucide-vue-next'
import { t } from '../i18n'
import { docPathOf, samePath, pathKey } from '../editor/editorTabs'
import { docs } from '../editor/documents'
import { tabLabel } from '../editor/tabLabels'
import { BLANK_URL, displayUrl, hostOf } from '../../../shared/browserUrl'
import { isLiveSharePage } from '../paneViews'
import PageAudioButton from './PageAudioButton.vue'
import FileIcon from './FileIcon.vue'

const props = defineProps({
  // The view's editor and browser panes, in the order of its tree.
  leaves: { type: Array, default: () => [] },
  // The tab on screen: 'terminal' or a pane's id.
  shown: { type: String, default: 'terminal' },
  // The project's groups of panes (App.vue groupStrip): { wsId, shown, full,
  // list: [{ id, name, note, count, waiting, working }] }; the list is empty until
  // the first group is made, null where there can be none. Each is a tab in
  // place of Terminal: click to show it, double-click to rename it, drop a
  // pane on it; the + after them makes one.
  groups: { type: Object, default: null }
})
const ctx = inject('panelCtx', null)
// select / close (id, path): path: a file of an editor (its tab); keep (id,
// path): a preview file's tab double-clicked stays open; drag (id, event):
// an editor's or a browser's tab (or the line's free space: id null) pulled,
// to move that pane as by its header.
const emit = defineEmits(['select', 'close', 'keep', 'drag'])

// An editor: a tab per file it has open (its path on hover; in italics while
// it is a preview, replaced by the next file opened with one click); with
// none, one "Editor" tab. A browser: its page's title, else its host.
function editorTabs(leaf) {
  const files = leaf.files || []
  if (!files.length) return [{ key: leaf.id, id: leaf.id, path: null, kind: 'editor', label: t('app.viewTabs.editor', 'Editor'), hint: t('app.viewTabs.editor', 'Editor') }]
  return files.map((f) => {
    const path = docPathOf(f)
    const doc = docs[pathKey(path)] || null
    const label = tabLabel(f, files)
    return {
      key: `${leaf.id}|${f.path}`,
      id: leaf.id,
      path: f.path,
      // The file itself (a diff tab's path is its own key): for its icon.
      file: path,
      kind: 'editor',
      label,
      host: !!hostOf2(leaf),
      hint: hostOf2(leaf) ? hostHint(leaf, label === path ? path : `${label}\n${path}`) : f.preview ? t('app.viewTabs.previewHint', '{{path}}\nPreview: double-click to keep it open', { path: label === path ? path : `${label}\n${path}` }) : label === path ? path : `${label}\n${path}`,
      preview: !!f.preview,
      current: samePath(f.path, leaf.activePath),
      // Unsaved changes (a dot, as in the editor), deleted on disk, or failed to open.
      dirty: !!(doc && doc.dirty),
      deleted: !f.diff && !!(doc && doc.deleted),
      failed: !f.diff && !!(doc && doc.error)
    }
  })
}
// A Live Share host's tab on a guest's screen (its editor tabs, one of its
// pages): its hint says whose it is; its × hides it here only.
const hostOf2 = (leaf) => (leaf && leaf.backend === 'liveshare' && leaf.liveShare && (leaf.liveShare.link || leaf.liveShare.hostTabs) ? leaf.liveShare.host || '?' : null)
const hostHint = (leaf, hint) => {
  const host = hostOf2(leaf)
  return host ? t('app.viewTabs.hostTab', '{{host}}’s tab: {{hint}}', { host, hint }) : hint
}
function browserTab(leaf) {
  // A Live Share host's page whose address only opens on the host's side (a
  // guest's screen, LiveSharePageView.vue): its title, else "Browser page".
  if (isLiveSharePage(leaf)) {
    const label = leaf.liveShare.pageTitle || t('liveShare.page.title', 'Browser page')
    return { key: leaf.id, id: leaf.id, path: null, kind: 'browser', label, hint: hostHint(leaf, leaf.liveShare.pageUrl || label), host: true }
  }
  const url = leaf.url && leaf.url !== BLANK_URL ? leaf.url : ''
  const label = leaf.title || (url && hostOf(url)) || t('app.viewTabs.browser', 'Browser')
  // An agent drives the page (BrowserPane.vue onAgentControl): said on its tab.
  const agent = leaf.agentDriving ? (typeof leaf.agentDriving === 'string' ? t('browser.agent.controlling', '{{agent}} is driving', { agent: leaf.agentDriving }) : t('browser.agent.controllingAnon', 'Agent driving')) : ''
  const hint = hostHint(leaf, url ? displayUrl(url) : label)
  return { key: leaf.id, id: leaf.id, path: null, kind: 'browser', label, hint: agent ? `${agent}\n${hint}` : hint, leaf, host: !!hostOf2(leaf), agent }
}
function groupHint(g) {
  const lines = [g.name, g.count === 1 ? t('app.status.paneOne', '1 pane') : t('app.status.panes', '{{count}} panes', { count: g.count })]
  if (g.working) lines.push(t('app.status.working', '{{count}} working', { count: g.working }))
  if (g.waiting) lines.push(t('app.status.waiting', '{{count}} waiting for you', { count: g.waiting }))
  if (g.note) lines.push(t('app.paneGroups.noteHint', 'Instruction for its agents: {{note}}', { note: g.note.length > 200 ? `${g.note.slice(0, 200)}…` : g.note }))
  lines.push(t('app.paneGroups.hint', 'Double-click to rename. Drop a pane here to move it to this group.'))
  return lines.join('\n')
}
const gridTabs = computed(() => {
  const list = props.groups ? props.groups.list : []
  if (!list.length)
    return [{ key: 'terminal', id: 'terminal', path: null, kind: 'terminal', label: t('app.viewTabs.terminal', 'Terminal'), hint: t('app.viewTabs.terminalHint', 'The terminals and agents of this project') }]
  return list.map((g) => ({ key: `group:${g.id}`, id: g.id ? `group:${g.id}` : 'terminal', path: null, kind: 'terminal', label: g.name, hint: groupHint(g), group: g })) // i18n-ignore
})
const canAddGroup = computed(() => !!(ctx && ctx.newPaneGroup && props.groups && !props.groups.full))
const isEditing = (tab) => !!(tab.group && ctx && ctx.paneGroupEdit && ctx.paneGroupEdit.value && ctx.paneGroupEdit.value.wsId === props.groups.wsId && ctx.paneGroupEdit.value.id === tab.group.id)
// The name typed in a group's tab: Enter or a click elsewhere keeps it,
// Escape leaves it as it was.
let renamed = false
const vNameInput = {
  mounted: (el, binding) => {
    renamed = false
    // Once: the tabs are drawn again each time an agent's state changes, and
    // a bound value would take back what is being typed.
    el.value = binding.value
    // After what the group's screen does to the keyboard when it comes up.
    setTimeout(() => {
      if (!el.isConnected || getComputedStyle(el).visibility === 'hidden') return
      el.focus({ preventScroll: true })
      el.select()
    }, 60)
  }
}
function endRename(tab, name) {
  if (renamed || !isEditing(tab)) return
  renamed = true
  ctx.renamePaneGroup(props.groups.wsId, tab.group.id, name)
}
function onDblClick(tab) {
  if (tab.preview) emit('keep', tab.id, tab.path)
  else if (tab.group && ctx && ctx.editPaneGroup) ctx.editPaneGroup(props.groups.wsId, tab.group.id)
}
const tabs = computed(() => [
  ...gridTabs.value,
  ...props.leaves.flatMap((leaf) => (leaf.kind === 'editor' ? editorTabs(leaf) : [browserTab(leaf)]))
])
// On screen: its view, and for a file its editor's current file.
const isActive = (tab) => (tab.group ? props.shown === 'terminal' && props.groups.shown === tab.group.id : tab.id === props.shown) && (!tab.path || tab.current)

// An editor's or a browser's tab pulled moves that pane (not its x); the
// line's free space moves the pane it sits in (id null).
function onTabPointerDown(e, tab) {
  if (e.button !== 0 || tab.kind === 'terminal' || tab.fixed || tab.host || (e.target.closest && e.target.closest('button'))) return
  emit('drag', tab.id, e)
}
function onStripPointerDown(e) {
  if (e.button === 0 && e.target === e.currentTarget) emit('drag', null, e)
}
function onAuxClick(e, tab) {
  if (e.button === 1 && tab.kind !== 'terminal' && !tab.fixed) emit('close', tab.id, tab.path)
}
</script>

<template>
  <div
    class="view-tabs"
    role="tablist"
    data-test="view-tabs"
    :aria-label="t('app.viewTabs.aria', 'Terminal, editors and browsers')"
    @mousedown.stop
    @pointerdown.stop="onStripPointerDown"
    @dblclick.stop
  >
    <template v-for="(tab, i) in tabs" :key="tab.key">
    <div
      class="view-tab"
      :class="[tab.kind, { driven: !!tab.agent, active: isActive(tab), preview: tab.preview, dirty: tab.dirty, deleted: tab.deleted, failed: tab.failed, host: tab.host, group: tab.group }]"
      role="tab"
      tabindex="0"
      data-test="view-tab"
      :data-tab="tab.id"
      :data-path="tab.path || undefined"
      :data-group-drop="tab.group ? tab.group.id : undefined"
      :aria-selected="isActive(tab)"
      :title="tab.hint"
      @click="emit('select', tab.id, tab.path)"
      @dblclick="onDblClick(tab)"
      @keydown.enter.self.prevent="emit('select', tab.id, tab.path)"
      @keydown.space.self.prevent="emit('select', tab.id, tab.path)"
      @mousedown.middle.prevent
      @pointerdown="onTabPointerDown($event, tab)"
      @auxclick="onAuxClick($event, tab)"
    >
      <SquareTerminal v-if="tab.kind === 'terminal'" class="view-tab-icon" :size="14" aria-hidden="true" />
      <!-- A file's tab: its icon, the one the explorer and the editor's tabs show. -->
      <FileIcon v-else-if="tab.kind === 'editor' && tab.file" class="view-tab-icon" :name="tab.file" />
      <svg v-else-if="tab.kind === 'editor'" class="view-tab-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span v-else-if="tab.agent" class="view-tab-agent" role="img" data-test="view-tab-agent" :aria-label="tab.agent">
        <Bot :size="14" aria-hidden="true" />
      </span>
      <Globe v-else class="view-tab-icon" :size="14" aria-hidden="true" />
      <input
        v-if="isEditing(tab)"
        v-name-input="tab.label"
        class="view-tab-name"
        data-test="group-name"
        maxlength="60"
        :aria-label="t('app.paneGroups.rename', 'Name of the group')"
        @click.stop
        @dblclick.stop
        @pointerdown.stop
        @keydown.stop
        @keydown.enter.prevent="endRename(tab, $event.target.value)"
        @keydown.escape.prevent="endRename(tab, null)"
        @blur="endRename(tab, $event.target.value)"
      />
      <span v-else class="view-tab-label">{{ tab.label }}</span>
      <template v-if="tab.group && !isEditing(tab)">
        <span class="view-tab-count" data-test="group-count" aria-hidden="true">{{ tab.group.count }}</span>
        <span v-if="!isActive(tab) && (tab.group.waiting || tab.group.working)" class="view-tab-state" :class="tab.group.waiting ? 'waiting' : 'working'" data-test="group-state" aria-hidden="true"></span>
        <!-- Its instruction for its agents: lit when it has one. -->
        <button
          v-if="ctx && ctx.editGroupNote"
          type="button"
          class="view-tab-close view-tab-note"
          :class="{ on: !!tab.group.note }"
          tabindex="-1"
          data-test="group-note"
          :title="tab.group.note ? t('app.paneGroups.noteEdit', 'Change the instruction given to this group’s agents') : t('app.paneGroups.noteAdd', 'Write an instruction for this group’s agents')"
          :aria-label="tab.group.note ? t('app.paneGroups.noteEdit', 'Change the instruction given to this group’s agents') : t('app.paneGroups.noteAdd', 'Write an instruction for this group’s agents')"
          @click.stop="ctx.editGroupNote(groups.wsId, tab.group.id)"
          @dblclick.stop
        >
          <ScrollText :size="12" aria-hidden="true" />
        </button>
        <button
          v-if="tab.group.id && ctx && ctx.removePaneGroup"
          type="button"
          class="view-tab-close"
          tabindex="-1"
          data-test="group-remove"
          :title="t('app.paneGroups.remove', 'Remove this group (nothing is closed: its panes go to {{name}})', { name: groups.list[0].name })"
          :aria-label="t('app.paneGroups.remove', 'Remove this group (nothing is closed: its panes go to {{name}})', { name: groups.list[0].name })"
          @click.stop="ctx.removePaneGroup(groups.wsId, tab.group.id)"
          @dblclick.stop
        >
          <X :size="12" aria-hidden="true" />
        </button>
      </template>
      <PageAudioButton v-if="tab.leaf" :leaf="tab.leaf" />
      <span v-if="tab.dirty" class="view-tab-dirty" :title="t('app.viewTabs.unsaved', 'Unsaved changes')" aria-hidden="true"></span>
      <button
        v-if="tab.kind !== 'terminal' && !tab.fixed"
        type="button"
        class="view-tab-close"
        tabindex="-1"
        data-test="view-tab-close"
        :title="tab.dirty ? t('editor.tabs.closeDirty', 'Unsaved changes. Close (Ctrl+W)') : t('app.viewTabs.close', 'Close {{name}}', { name: tab.label })"
        :aria-label="
          tab.dirty ? t('editor.tabs.closeNameDirty', 'Close {{name}} (unsaved changes)', { name: tab.label }) : t('app.viewTabs.close', 'Close {{name}}', { name: tab.label })
        "
        @click.stop="emit('close', tab.id, tab.path)"
      >
        <X :size="12" aria-hidden="true" />
      </button>
    </div>
    <button
      v-if="canAddGroup && i === gridTabs.length - 1"
      type="button"
      class="view-tab-add"
      data-test="group-add"
      data-group-drop="new"
      :title="t('app.paneGroups.addHint', 'New group of panes in this project. You can also drop a pane here.')"
      :aria-label="t('app.paneGroups.new', 'New group of panes')"
      @click.stop="ctx.newPaneGroup(groups.wsId)"
    >
      <Plus :size="14" aria-hidden="true" />
    </button>
    </template>
  </div>
</template>

<style scoped>
/* A Live Share host's tab (a guest's screen): a dotted line under it. */
.view-tab.host .view-tab-label {
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}
/* A preview file (one click): in italics, like VS Code's. */
.view-tab.preview .view-tab-label {
  font-style: italic;
}
/* Unsaved changes: a dot before the x; deleted on disk: struck through;
   failed to open: in the error colour. */
.view-tab-dirty {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.85;
}
.view-tab.deleted .view-tab-label {
  text-decoration: line-through;
}
.view-tab.failed .view-tab-label {
  color: var(--danger);
}
.view-tabs {
  display: flex;
  align-items: stretch;
  align-self: stretch;
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}
.view-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 220px;
  padding: 0 4px 0 10px;
  border-right: 1px solid var(--border);
  color: var(--text-dim);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  outline: none;
}
.view-tab.terminal {
  flex-shrink: 0;
  padding-right: 12px;
}
.view-tab.group {
  padding-right: 4px;
}
.view-tab-count {
  flex: none;
  min-width: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--surface-3);
  color: var(--text-dim);
  font-size: 10.5px;
  line-height: 16px;
  text-align: center;
}
/* A group out of sight has an agent waiting for you, or at work. */
.view-tab-state {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ok);
}
.view-tab-state.waiting {
  background: var(--warn);
}
.view-tab-name {
  width: 120px;
  height: 20px;
  padding: 0 5px;
  border: 1px solid var(--accent);
  border-radius: 4px;
  background: var(--surface);
  color: var(--text-strong);
  font: inherit;
  outline: none;
}
.view-tab-add {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 28px;
  padding: 0;
  border: 0;
  border-right: 1px solid var(--border);
  background: transparent;
  color: var(--text-dim);
  cursor: pointer;
}
.view-tab-add:hover,
.view-tab-add:focus-visible {
  background: var(--surface-2);
  color: var(--text);
}
.view-tab:hover {
  color: var(--text);
  background: var(--surface-2);
}
/* The tab on screen: the colour of the pane under it, a line of the accent
   on top (VS Code's and a browser's tabs). */
.view-tab.active {
  color: var(--text-strong);
  background: var(--surface);
}
.view-tab.active::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 2px;
  background: var(--accent);
}
.view-tab:focus-visible {
  box-shadow: inset 0 0 0 1px var(--accent);
}
.view-tab-icon {
  flex: 0 0 auto;
}
.view-tab.active .view-tab-icon {
  color: var(--accent);
}
.view-tab-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.view-tab-close {
  display: inline-grid;
  place-items: center;
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-dim);
  cursor: pointer;
  visibility: hidden;
}
.view-tab:hover .view-tab-close,
.view-tab.active .view-tab-close {
  visibility: visible;
}
/* An agent is using this page: its icon is a robot in the accent colour,
   breathing, and a line of that colour runs under the tab. */
.view-tab-agent {
  display: inline-grid;
  place-items: center;
  flex: 0 0 auto;
  color: var(--accent);
  animation: view-tab-agent 1.6s ease-in-out infinite;
}
.view-tab.driven {
  color: var(--text);
  box-shadow: inset 0 -2px 0 var(--accent);
}
@keyframes view-tab-agent {
  50% {
    opacity: 0.45;
  }
}
@media (prefers-reduced-motion: reduce) {
  .view-tab-agent {
    animation: none;
  }
}
.view-tab-note.on {
  visibility: visible;
  color: var(--accent);
}
.view-tab-close:hover {
  background: var(--surface-3);
  color: var(--text);
}
</style>
