<script setup>
// A code editor pane (like Orca's editor, with the same Monaco engine): one
// tab per open file, preview tabs (italic) replaced by the next file opened
// with one click, a dirty dot that swaps with the close button, Ctrl+S to
// save, and Orca's view toggle: Edit | Changes for code, Source | Preview |
// Changes for Markdown and Mermaid, Source | Table | Changes for CSV/TSV,
// the picture for an image. A file opened from Source Control is a diff tab
// ("name (diff)", "name (staged diff)"): Monaco's diff editor, inline or side
// by side, F7 / Shift+F7 between changes, the right side editable for
// unstaged changes, review notes on its lines (the + in the gutter, or
// Ctrl+Shift+A). Files changed on disk by an agent reload by themselves when
// you have no unsaved edits; otherwise a banner asks. Logic after Orca's
// MonacoEditor.tsx, DiffViewer.tsx, EditorPanelHeader.tsx, EditorViewToggle.tsx,
// markdown-preview-controls.ts, editor-labels.ts, monaco-view-state-
// persistence.ts, monaco-reveal.ts, ExternalFileChangeBanner.tsx and
// editor-shortcuts.ts (MIT, Copyright (c) 2026 Lovecast Inc.), written for Vue.
import { ref, computed, watch, inject, nextTick, onMounted, onBeforeUnmount, h, render, getCurrentInstance } from 'vue'
import { settings } from '../settings'
import { editorOptionsFor, diffOptionsFor } from '../editor/editorOptions'
import { loadMonaco, textmateIfLoaded, outlineIfLoaded } from '../editor/loadMonaco'
import { setActiveEditor, noteEdited, noteCursor, clearActiveEditor } from '../editor/activeEditor'
import { tabLabel as sharedTabLabel } from '../editor/tabLabels'
import {
  docs,
  getDoc,
  modelOf,
  ownersOf,
  diskTextOf,
  reconcileOwner,
  saveDoc,
  saveDocs,
  reloadFromDisk,
  keepMyEdits,
  onDocEdited,
  saveViewState,
  viewStateOf,
  registerEditorPane,
  unregisterEditorPane,
  isReadOnlyDoc,
  isDisconnectedDoc
} from '../editor/documents'
import { pathKey, samePath, closeTab as closeTabData, pinTab, docPathOf } from '../editor/editorTabs'
import { fileKind } from '../../../shared/fileKinds'
import { pickLanguage } from '../../../shared/editorLanguage'
import { formatDiffComments } from '../../../shared/sourceControl'
import { isRemotePath, remoteHostPath } from '../../../shared/remotePath'
import { isLsharePath, parseLsharePath } from '../../../shared/liveSharePath'
import { localOnlyText } from '../liveShareGuestAccess'
import { notesFor, addNote, deleteNote, updateNote, clearDelivered } from '../reviewNotes'
import { scmRevision } from '../scmState'
import { installDiffNotes } from '../editor/diffNotes'
import LucideIcon from './LucideIcon.vue'
import FileIcon from './FileIcon.vue'
import Codicon from './Codicon.vue'
import EditorBreadcrumbs from './EditorBreadcrumbs.vue'
import ViewTabs from './ViewTabs.vue'
import { symbolsAt } from '../editor/symbolKinds'
import RichView from './RichView.vue'
import NotesSendMenu from './NotesSendMenu.vue'
import DiffNoteDraft from './DiffNoteDraft.vue'
import { isMicKey } from '../micKey'
import DiffNoteCard from './DiffNoteCard.vue'
import { t } from '../i18n'
import { isFloatingToggleKey } from '../floatingTerminal'
import { glass, glassEditorColours } from '../windowGlass'

const props = defineProps({
  node: { type: Object, required: true }
})

const ctx = inject('panelCtx')
const askConfirm = inject('askConfirm', null)
const appContext = getCurrentInstance().appContext

const isActive = computed(() => ctx.activeId.value === props.node.id)
const isMaximized = computed(() => ctx.maximizedId.value === props.node.id)
// Shown as a tab above the panes (App.vue, paneViews.js): its header draws
// the tabs, and it fills the room already (no maximize).
const viewTabs = computed(() => (ctx.paneTabs ? ctx.paneTabs(props.node.id) : null))

const rootEl = ref(null)
const hostEl = ref(null)
const diffEl = ref(null)
const ready = ref(false)
const loadError = ref('')

let monaco = null
let editor = null
let diffEditor = null
let diffOriginal = null
let diffModified = null // a read-only right side (staged, deleted, binary-free)
let diffSeq = 0
let shownKey = null // the file whose model the code editor shows
let revealDecorations = null
let revealTimer = null
let stopEdits = null
let stopTextmate = null
let paneApi = null
let mounted = false
let notesDecorator = null

const files = computed(() => props.node.files || [])
const activeFile = computed(() => files.value.find((f) => samePath(f.path, props.node.activePath)) || null)
const activeDocPath = computed(() => docPathOf(activeFile.value))
const activeDoc = computed(() => (activeDocPath.value ? docs[pathKey(activeDocPath.value)] || null : null))
const diffInfo = computed(() => (activeFile.value && activeFile.value.diff) || null)
const kind = computed(() => (activeDocPath.value ? fileKind(activeDocPath.value) : 'text'))
const RICH_KINDS = ['markdown', 'mermaid', 'table', 'html']
// Read whole and shown in a view of their own (RichView), never as text.
const VIEW_KINDS = ['image', 'pdf', 'sheet', 'doc', 'slides', 'audio', 'video']

// --- View modes (Orca's markdown-preview-controls.ts getEditorToggleModes) ----------------
// Internal modes: 'edit' (the code editor), 'rich' (rendered), 'changes'
// (against the last commit), 'compare' (against the disk), 'diff' (a diff
// tab), 'image'.
function defaultMode(f) {
  if (!f) return 'edit'
  if (f.diff) return 'diff'
  const k = fileKind(docPathOf(f))
  // A workbook, a document, slides, audio, video: shown like an image, read
  // whole, no text to edit.
  if (VIEW_KINDS.includes(k)) return 'image'
  return RICH_KINDS.includes(k) ? 'rich' : 'edit'
}
const mode = computed(() => (activeFile.value && activeFile.value.mode) || defaultMode(activeFile.value))
const toggleModes = computed(() => {
  if (!activeFile.value) return []
  if (diffInfo.value) return kind.value === 'markdown' ? ['source', 'rich'] : []
  if (VIEW_KINDS.includes(kind.value)) return []
  if (kind.value === 'html') return ['source', 'rich', 'plain', 'changes']
  if (RICH_KINDS.includes(kind.value)) return ['source', 'rich', 'changes']
  return ['edit', 'changes']
})
const toggleValue = computed(() => {
  const m = mode.value
  if (diffInfo.value) return m === 'rich' ? 'rich' : 'source'
  if (m === 'rich') return 'rich'
  if (m === 'plain') return 'plain'
  if (m === 'changes' || m === 'compare') return 'changes'
  return RICH_KINDS.includes(kind.value) ? 'source' : 'edit'
})
// Orca's EditorViewToggle metadata (CSV: Table; Tessel's rendered Markdown and
// Mermaid take the "rich" slot as Preview).
function toggleMeta(v) {
  if (v === 'plain') return { label: t('editor.html.plain', 'Plain text'), icon: 'fileText' }
  if (v === 'source' && kind.value === 'html') return { label: t('editor.html.code', 'Code'), icon: 'code' }
  if (v === 'rich' && kind.value === 'table') return { label: t('editor.viewer.table', 'Table'), icon: 'table' }
  if (v === 'source') return { label: t('editor.viewer.source', 'Source'), icon: 'code' }
  if (v === 'rich') return { label: t('editor.viewer.preview', 'Preview'), icon: 'eye' }
  if (v === 'edit') return { label: t('editor.view.edit', 'Edit'), icon: 'fileText' }
  return {
    label: t('editor.view.changes', 'Changes'),
    icon: 'gitCompareArrows',
    title: t('editor.view.uncommitted', 'Uncommitted changes')
  }
}
function setToggle(v) {
  if (diffInfo.value) return setMode(v === 'rich' ? 'rich' : 'diff')
  setMode(v === 'source' || v === 'edit' ? 'edit' : v)
}

const diffNote = ref('')
const diffError = ref('')
const diffBusy = ref(false)
const diffBinary = ref(false)
const diffReadOnly = ref(false)
const richText = ref('')

const title = computed(() => props.node.title || t('editor.pane.title', 'Editor'))
const docOf = (f) => docs[pathKey(docPathOf(f))] || null

// A tab's name (editor/tabLabels.js, the line of tabs above uses it too).
const tabLabel = (f) => sharedTabLabel(f, files.value)

// What the body shows instead of the editor (loading, an error).
const message = computed(() => {
  if (mode.value !== 'image' && loadError.value) return loadError.value
  if (!files.value.length) return t('editor.pane.noFile', 'No file open. Open one from Jump to file (Ctrl+Shift+J) or the file explorer.')
  if (mode.value === 'image') return ''
  if (diffInfo.value) {
    if (!ready.value) return t('editor.pane.opening', 'Opening…')
    if (diffError.value) return diffError.value
    if (diffBinary.value) return t('editor.diff.binary', 'Binary file changed')
    return mode.value === 'rich' || !diffBusy.value ? '' : t('editor.diff.loading', 'Loading diff...')
  }
  const d = activeDoc.value
  if (!d) return ''
  if (d.error) return d.error
  if (d.loading || !ready.value) return t('editor.pane.opening', 'Opening…')
  return ''
})
const showDiff = computed(() => !message.value && ['changes', 'compare', 'diff'].includes(mode.value))
const showCode = computed(() => !message.value && mode.value === 'edit')
const showRich = computed(() => !message.value && (mode.value === 'rich' || mode.value === 'plain' || mode.value === 'image'))
const isDiffSurface = computed(() => ['changes', 'diff'].includes(mode.value) && !!activeFile.value)

// --- A Live Share host's file ------------------------------------------------------------
// Read-only while the host does not let this guest edit it (documents.js
// isReadOnlyDoc), live; disconnected once the session ended or the access
// was taken away: the text stays, selectable and copyable, nothing saves.
const docReadOnly = computed(() => isReadOnlyDoc(activeDoc.value))
const docDisconnected = computed(() => isDisconnectedDoc(activeDoc.value))
const lockedText = computed(() =>
  docDisconnected.value
    ? t('editor.lshare.disconnected', 'Disconnected: the Live Share session ended. You can still select and copy the text.')
    : t('editor.lshare.readOnly', 'Read-only: the host has not let you edit files.')
)
// Monaco's own read-only: no typing, the text still selectable; its message
// when a key is pressed. Only touched for such a file (and the next one).
let editorLocked = false
let diffLocked = false
function applyReadOnly() {
  const ro = docReadOnly.value
  const message = { value: lockedText.value }
  if (editor && (ro || editorLocked)) {
    editor.updateOptions({ readOnly: ro, readOnlyMessage: message })
    editorLocked = ro
  }
  if (diffEditor && (ro || diffLocked)) {
    diffEditor.updateOptions({ readOnly: ro || diffReadOnly.value, readOnlyMessage: message })
    diffLocked = ro
  }
}
watch([docReadOnly, docDisconnected, () => props.node.activePath], () => applyReadOnly())

// --- Theme and options (follow Tessel's settings live) ---------------------------------
function isDark() {
  const c = getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g)
  if (!c) return true
  const [r, g, b] = c.map(Number)
  return 0.299 * r + 0.587 * g + 0.114 * b < 128
}
// The editor wears the app's theme: Monaco's own dark / light colours with
// Tessel's background, text, gutter and borders (read from the theme's CSS
// variables), so it matches the terminals instead of Monaco's grey.
function cssColor(name, fallback) {
  const probe = document.createElement('span')
  probe.style.color = `var(${name}, ${fallback})` // i18n-ignore
  document.body.appendChild(probe)
  const rgb = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g)
  probe.remove()
  if (!rgb || rgb.length < 3) return fallback
  return '#' + rgb.slice(0, 3).map((n) => Math.round(Number(n)).toString(16).padStart(2, '0')).join('')
}
function applyTheme() {
  if (!monaco) return
  const dark = isDark()
  const bg = cssColor('--term', dark ? '#15171c' : '#ffffff')
  const fg = cssColor('--text', dark ? '#d6d9df' : '#1f2328')
  const dim = cssColor('--text-dim', dark ? '#7f8795' : '#6e7781')
  const strong = cssColor('--text-strong', dark ? '#f1f3f6' : '#000000')
  const line = cssColor('--surface', dark ? '#181b21' : '#f6f8fa')
  const border = cssColor('--border', dark ? '#252932' : '#d0d7de')
  const accent = cssColor('--accent', '#6c9cff')
  // The editor exactly as VS Code draws it (editor/textmate.js: its Dark 2026
  // or Light 2026, every colour: background, text, line numbers, cursor,
  // selection, find widget, minimap…); Tessel's own colours only until
  // Monaco's part of it has loaded.
  const tm = textmateIfLoaded()
  monaco.editor.defineTheme('tessel', {
    base: dark ? 'vs-dark' : 'vs',
    inherit: true,
    rules: tm ? tm.rules(dark) : [],
    // See-through window (windowGlass.js): its backgrounds fade, its text does not.
    colors: glassEditorColours(
      tm
        ? tm.allColours(dark)
        : {
          'editor.background': bg,
          'editor.foreground': fg,
          'editorGutter.background': bg,
          'editorLineNumber.foreground': dim,
          'editorLineNumber.activeForeground': strong,
          'editor.lineHighlightBackground': line,
          'editor.lineHighlightBorder': line,
          'editorWidget.background': line,
          'editorWidget.border': border,
          'editorCursor.foreground': accent,
          'minimap.background': bg
        }
    )
  })
  monaco.editor.setTheme('tessel')
  // The right-click menu is drawn outside the editor, where Monaco's theme
  // variables do not reach: give them to the page itself (opaque, VS Code's).
  const cols = tm ? tm.allColours(dark) : { 'menu.background': dark ? '#202122' : '#ffffff', 'menu.foreground': fg }
  for (const [k, v] of Object.entries(cols)) {
    if (/^(menu|descriptionForeground)/.test(k)) document.documentElement.style.setProperty('--vscode-' + k.replace(/\./g, '-'), v)
  }
}
function editorOptions() {
  return editorOptionsFor(settings)
}
watch(
  () => [
    settings.editorFontSize,
    settings.editorFontFamily,
    settings.editorWordWrap,
    settings.editorMinimap,
    settings.diffWordWrap,
    settings.diffShowWhitespace,
    settings.diffCollapseUnchanged
  ],
  () => {
    if (editor) editor.updateOptions(editorOptions())
    if (diffEditor) diffEditor.updateOptions(diffOptionsFor(settings))
  }
)
watch(
  () => settings.theme,
  () => nextTick(() => requestAnimationFrame(applyTheme))
)
// The see-through window's opacity: the editor's backgrounds fade with it,
// once it rests (the slider animates it; a new Monaco theme each frame would
// stutter).
let glassThemeTimer = null
watch(
  () => glass.alpha,
  () => {
    clearTimeout(glassThemeTimer)
    glassThemeTimer = setTimeout(applyTheme, 150)
  }
)
onBeforeUnmount(() => clearTimeout(glassThemeTimer))
watch(
  () => settings.diffSideBySide,
  (v) => diffEditor && diffEditor.updateOptions({ renderSideBySide: !!v })
)
function toggleSideBySide() {
  settings.diffSideBySide = !settings.diffSideBySide
}

// --- Showing the active file ------------------------------------------------------------
function rememberView() {
  if (editor && shownKey) {
    const d = docs[shownKey]
    if (d) saveViewState(props.node.id, d.path, editor.saveViewState())
  }
}

function showActive() {
  if (!editor) return
  const d = activeDoc.value
  const model = mode.value === 'edit' && d && !d.error && !d.loading ? modelOf(d.path) : null
  const key = model ? d.key : null
  if (key !== shownKey) {
    rememberView()
    editor.setModel(model)
    shownKey = key
    if (model) {
      const vs = viewStateOf(props.node.id, d.path)
      if (vs) editor.restoreViewState(vs)
    }
  }
  const m = mode.value
  if (m === 'diff') enterDiffTab(activeFile.value)
  else if ((m === 'changes' || m === 'compare') && d && !d.error && !d.loading && modelOf(d.path)) enterDiff(d, m)
  else leaveDiff()
  updateRichText()
  applyReveal()
  publishActive()
  readSymbols()
}

// The explorer's Outline and Timeline follow the editor in use (VS Code's
// active editor): this pane's file while it is the active pane (a diff: its
// right side).
function shownEditor() {
  if (showDiff.value && diffEditor) return diffEditor.getModifiedEditor()
  return showCode.value && editor && editor.getModel() ? editor : null
}
function publishActive(force = false) {
  if (!isActive.value && force !== true) return
  const ed = shownEditor()
  const d = activeDoc.value
  if (ed && d) setActiveEditor({ paneId: props.node.id, editor: ed, path: d.path })
}
let editedTimer = 0
function onEdited() {
  clearTimeout(editedTimer)
  editedTimer = setTimeout(() => {
    noteEdited(props.node.id)
    readSymbols()
  }, 400)
}
function onCursor(e) {
  if (e && e.position) {
    noteCursor(props.node.id, e.position.lineNumber, e.position.column)
    crumbSymbols.value = symbolsAt(symbolTree, e.position.lineNumber, e.position.column)
  }
}

// VS Code's breadcrumbs: the file's folders under the project, then the
// symbols around the cursor (the language services' document symbols).
const crumbRoot = computed(() => (ctx.paneFolder ? ctx.paneFolder(props.node) : props.node.startDir) || '')
const crumbSymbols = ref([])
let symbolTree = []
let symbolsSeq = 0
async function readSymbols() {
  const seq = ++symbolsSeq
  const ed = editor
  const model = ed && ed.getModel()
  const outline = outlineIfLoaded()
  const tree = model && outline ? await outline.documentSymbols(model) : null
  if (seq !== symbolsSeq) return
  symbolTree = tree || []
  const pos = ed && ed.getModel() ? ed.getPosition() : null
  crumbSymbols.value = pos ? symbolsAt(symbolTree, pos.lineNumber, pos.column) : []
}
function revealSymbol(s) {
  if (!editor || !s || !s.selectionRange) return
  const r = s.selectionRange
  editor.setSelection({ startLineNumber: r.startLineNumber, startColumn: r.startColumn, endLineNumber: r.startLineNumber, endColumn: r.startColumn })
  editor.revealRangeInCenterIfOutsideViewport(r, 0)
  editor.focus()
}
watch(isActive, (a) => a && nextTick(publishActive))

watch(
  () => [props.node.activePath, activeDoc.value && activeDoc.value.loading, activeDoc.value && activeDoc.value.error, mode.value, ready.value],
  () => nextTick(showActive)
)
// Stage, discard, commit: a diff tab reads its sides again.
watch(
  () => scmRevision.value,
  () => {
    if (mode.value === 'diff') {
      diffFor = ''
      nextTick(showActive)
    }
  }
)

// The pane's tabs changed: hold their files, let go of the others.
function heldPaths() {
  return files.value.filter((f) => defaultMode(f) !== 'image').map((f) => docPathOf(f))
}
watch(
  () => files.value.map((f) => f.path).join('\n'),
  () => {
    const held = heldPaths()
    // The diff editor must let go of a file's model before it is released
    // (Monaco throws when a model it shows is disposed).
    const dm = diffEditor && diffEditor.getModel()
    if (dm && dm.modified && dm.modified !== diffModified && !held.some((p) => samePath(p, dm.modified.uri.fsPath))) leaveDiff()
    if (editor && editor.getModel() && !held.some((p) => samePath(p, editor.getModel().uri.fsPath))) {
      rememberView()
      editor.setModel(null)
      shownKey = null
    }
    reconcileOwner(props.node.id, held)
    // The active tab is gone (closed elsewhere): show a neighbour.
    if (props.node.activePath && !activeFile.value) props.node.activePath = files.value.length ? files.value[0].path : null
  }
)

// --- The rendered view (Preview / Table / Diagram) follows the text --------------------------
function updateRichText() {
  if (mode.value !== 'rich' && mode.value !== 'plain') return
  if (diffInfo.value) {
    richText.value = diffModified ? diffModified.getValue() : (modelOf(activeDocPath.value) || { getValue: () => '' }).getValue()
    return
  }
  const model = activeDoc.value && !activeDoc.value.loading ? modelOf(activeDocPath.value) : null
  richText.value = model ? model.getValue() : ''
}
let richTimer = 0

// --- Reveal a line (a file:line link, Jump to file, a note) ---------------------------------
// Like Orca's performReveal: cursor there, the line centred, a brief highlight.
function applyReveal() {
  const r = props.node.reveal
  if (!r || !samePath(r.path, props.node.activePath)) return
  if (mode.value === 'diff') {
    if (!r.line) {
      props.node.reveal = null
      if (isActive.value) focusEditor()
      return
    }
    if (!diffEditor || !diffEditor.getModifiedEditor().getModel() || diffBusy.value) return
    props.node.reveal = null
    const me = diffEditor.getModifiedEditor()
    const line = Math.min(Math.max(1, r.line), me.getModel().getLineCount())
    me.setPosition({ lineNumber: line, column: 1 })
    if (notesDecorator) notesDecorator.reveal(line)
    else me.revealLineInCenter(line)
    return
  }
  if (!editor) return
  const model = editor.getModel()
  if (!model) {
    if (mode.value === 'rich' || mode.value === 'image') props.node.reveal = null
    return
  }
  props.node.reveal = null
  if (!r.line) {
    if (isActive.value) focusEditor()
    return
  }
  const line = Math.min(Math.max(1, r.line), model.getLineCount())
  const column = Math.min(Math.max(1, r.col || 1), model.getLineMaxColumn(line))
  if (mode.value !== 'edit') setMode('edit')
  editor.setPosition({ lineNumber: line, column })
  editor.setSelection({ startLineNumber: line, startColumn: column, endLineNumber: line, endColumn: column })
  editor.revealPositionInCenter({ lineNumber: line, column })
  if (revealDecorations) revealDecorations.clear()
  clearTimeout(revealTimer)
  revealDecorations = editor.createDecorationsCollection([
    { range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 }, options: { isWholeLine: true, className: 'ed-reveal-line' } }
  ])
  revealTimer = setTimeout(() => {
    if (revealDecorations) revealDecorations.clear()
    revealDecorations = null
  }, 1200)
  focusEditor()
}
watch(
  () => props.node.reveal && props.node.reveal.seq,
  () => nextTick(showActive)
)

// --- Changes (against the last commit), Compare (against the disk), diff tabs ---------------
function setMode(m) {
  const f = activeFile.value
  if (!f) return
  const i = files.value.indexOf(f)
  const next = files.value.slice()
  next[i] = { ...f, mode: m }
  props.node.files = next
}

function ensureDiffEditor() {
  if (diffEditor) return
  diffEditor = monaco.editor.createDiffEditor(diffEl.value, {
    ...diffOptionsFor(settings),
    automaticLayout: true,
    originalEditable: false,
    readOnly: false,
    renderSideBySide: !!settings.diffSideBySide,
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    renderOverviewRuler: true,
    maxTokenizationLineLength: 20000,
    padding: { top: 0 }
  })
  const right = diffEditor.getModifiedEditor()
  right.onDidChangeModelContent(onEdited)
  right.onDidChangeCursorPosition(onCursor)
  right.onDidFocusEditorText(publishActive)
}

function languageOf(path) {
  return pickLanguage(path, monaco.languages.getLanguages())
}

let diffFor = '' // what the diff editor shows
async function enterDiff(d, m) {
  if (!monaco) return
  if (diffFor === `${d.key}|${m}`) return
  diffFor = `${d.key}|${m}`
  const token = ++diffSeq
  detachNotes()
  diffBusy.value = true
  diffNote.value = ''
  diffError.value = ''
  diffBinary.value = false
  diffReadOnly.value = false
  let text = ''
  if (m === 'compare') {
    text = diskTextOf(d.path) ?? ''
    diffNote.value = t('editor.diff.compareNote', 'Left: the file on disk now. Right: your unsaved edits.')
  } else {
    let r = null
    try {
      r = await window.shellApi.editor.head(d.path)
    } catch (err) {
      r = { ok: false, error: err && err.message }
    }
    if (token !== diffSeq) return
    if (!r || !r.ok) diffNote.value = (r && r.error) || t('editor.diff.headUnreadable', 'The committed version could not be read.')
    else {
      text = r.text || ''
      diffNote.value = r.note || ''
    }
  }
  const model = modelOf(d.path)
  if (!model || token !== diffSeq) return
  ensureDiffEditor()
  diffEditor.updateOptions({ readOnly: docReadOnly.value })
  const oldO = diffOriginal
  const oldM = diffModified
  diffOriginal = monaco.editor.createModel(text, model.getLanguageId())
  diffModified = null
  diffEditor.setModel({ original: diffOriginal, modified: model })
  if (oldO) oldO.dispose()
  if (oldM) oldM.dispose()
  diffBusy.value = false
}

// A diff tab: its sides from git (Orca's getDiff): staged is HEAD -> index
// (read-only); unstaged is the index -> the file, its document on the right
// (editable, saved like the file); untracked is nothing -> the file.
// An agent's edit (area 'agent', opened from the chat): both sides come with
// the tab (the file before the edit and now, or the edit's own snippets),
// read-only.
const diffReadOnlyText = computed(() => {
  const dff = diffInfo.value
  if (dff && dff.area === 'agent')
    return dff.snippet
      ? t('editor.diff.agentSnippet', 'Agent edit: the edit alone (the file has changed since)')
      : t('editor.diff.agentReadOnly', 'Agent edit: read-only')
  return dff && dff.area === 'staged' ? t('editor.diff.stagedReadOnly', 'Staged: read-only') : t('editor.diff.readOnly', 'Read-only')
})
async function enterDiffTab(f) {
  if (!monaco || !f || !f.diff) return
  const dff = f.diff
  const d = activeDoc.value
  const editableSide = dff.area !== 'staged' && dff.area !== 'commit' && dff.area !== 'branch' && dff.area !== 'agent'
  // The file's document is still loading: wait for it (the watch comes back).
  if (editableSide && d && d.loading) return
  const docReady = editableSide && d && !d.error && !d.loading && !!modelOf(d.path)
  const key = `${f.path}|${scmRevision.value}|${docReady ? 'doc' : 'ro'}`
  if (diffFor === key) return
  diffFor = key
  const token = ++diffSeq
  diffBusy.value = true
  diffError.value = ''
  diffNote.value = ''
  diffBinary.value = false
  let r = null
  try {
    // A version Local History kept (the explorer's Timeline): it -> the file
    // (its document on the right, editable).
    if (dff.area === 'agent') r = { ok: true, original: String(dff.original || ''), modified: String(dff.modified || ''), exists: false }
    else if (dff.area === 'local') {
      const lh = window.shellApi.localHistory
      const kept = lh && lh.read ? await lh.read({ path: dff.full, id: dff.local }) : null
      if (!kept || !kept.ok) r = { ok: false, error: t('editor.diff.localUnreadable', 'This version of the file could not be read.') }
      else if (!docReady) r = { ok: false, error: (d && d.error) || t('editor.diff.unreadable', 'The diff could not be read.') }
      else r = { ok: true, original: String(kept.text || ''), modified: '', exists: true }
    } else
      r = await window.shellApi.scm.fileVersions({
        root: dff.root,
        path: dff.rel,
        area: dff.area,
        oldPath: dff.oldRel || undefined,
        commit: dff.commit || undefined,
        base: dff.base || undefined
      })
  } catch (err) {
    r = { ok: false, error: err && err.message }
  }
  if (token !== diffSeq || !mounted) return
  if (!r || !r.ok) {
    diffBusy.value = false
    diffError.value = (r && r.error) || t('editor.diff.unreadable', 'The diff could not be read.')
    return
  }
  if (r.binary) {
    diffBusy.value = false
    diffBinary.value = true
    return
  }
  const lang = docReady ? modelOf(d.path).getLanguageId() : languageOf(dff.full)
  ensureDiffEditor()
  const oldO = diffOriginal
  const oldM = diffModified
  diffOriginal = monaco.editor.createModel(r.original || '', lang)
  let modified
  if (docReady && r.exists) {
    modified = modelOf(d.path)
    diffModified = null
    diffReadOnly.value = false
  } else {
    diffModified = monaco.editor.createModel(r.modified || '', lang)
    modified = diffModified
    diffReadOnly.value = true
  }
  diffEditor.updateOptions({ readOnly: diffReadOnly.value || docReadOnly.value })
  detachNotes()
  diffEditor.setModel({ original: diffOriginal, modified })
  if (oldO) oldO.dispose()
  if (oldM) oldM.dispose()
  diffBusy.value = false
  // Review notes are for the changes not committed yet, not a past commit
  // (nor a version Local History kept).
  if (dff.area !== 'commit' && dff.area !== 'branch' && dff.area !== 'local' && dff.area !== 'agent') attachNotes(dff)
  updateRichText()
  // Orca opens a diff at its first change.
  if (!props.node.reveal) {
    const once = diffEditor.onDidUpdateDiff(() => {
      once.dispose()
      if (token === diffSeq && diffEditor && !(props.node.reveal && props.node.reveal.line)) {
        const changes = diffEditor.getLineChanges() || []
        const first = changes[0]
        if (first) diffEditor.getModifiedEditor().revealLineInCenterIfOutsideViewport(Math.max(1, first.modifiedStartLineNumber || 1))
      }
    })
  }
  nextTick(applyReveal)
}

function leaveDiff() {
  diffFor = ''
  diffSeq++
  diffBusy.value = false
  diffError.value = ''
  diffBinary.value = false
  detachNotes()
  if (diffEditor) diffEditor.setModel(null)
  if (diffOriginal) diffOriginal.dispose()
  if (diffModified) diffModified.dispose()
  diffOriginal = null
  diffModified = null
}

// --- Review notes on a diff tab (Orca's DiffViewer + useDiffCommentDecorator) ---------------
function mountZone(dom, which, zoneProps) {
  const comp = which === 'draft' ? DiffNoteDraft : DiffNoteCard
  let current = zoneProps
  const draw = () => {
    const vnode = h(comp, current)
    vnode.appContext = appContext
    render(vnode, dom)
  }
  draw()
  return {
    update(p) {
      current = { ...current, ...p }
      draw()
    },
    unmount() {
      render(null, dom)
    }
  }
}
function attachNotes(dff) {
  detachNotes()
  if (!diffEditor) return
  notesDecorator = installDiffNotes(diffEditor.getModifiedEditor(), {
    monaco,
    mount: mountZone,
    getNotes: () => notesFor(dff.root).filter((n) => n.filePath === dff.rel),
    create: async ({ lineNumber, startLine, body }) => {
      const n = addNote({ repo: dff.root, filePath: dff.rel, lineNumber, startLine, body })
      if (!n && ctx.toast) ctx.toast(t('notes.saveFailed', 'Failed to save comment'), { kind: 'error' })
      return !!n
    },
    remove: (id) => deleteNote(dff.root, id),
    save: async (id, body) => updateNote(dff.root, id, body),
    delivered: (sent) => clearDelivered(dff.root, sent)
  })
}
function detachNotes() {
  if (notesDecorator) notesDecorator.dispose()
  notesDecorator = null
}
const fileNotes = computed(() => (diffInfo.value ? notesFor(diffInfo.value.root).filter((n) => n.filePath === diffInfo.value.rel) : []))
const allNotes = computed(() => (diffInfo.value ? notesFor(diffInfo.value.root) : []))
watch(
  () => fileNotes.value.map((n) => `${n.id}:${n.body}:${n.lineNumber}`).join('|'),
  () => notesDecorator && notesDecorator.sync()
)
const unsentFile = computed(() => fileNotes.value.filter((n) => !n.sentAt))
const unsentAll = computed(() => allNotes.value.filter((n) => !n.sentAt))
const noteScopes = computed(() => [
  { id: 'file', label: t('notes.scope.thisFile', 'This file'), notes: unsentFile.value, prompt: formatDiffComments(unsentFile.value) },
  { id: 'all', label: t('changes.notes.allUnsent', 'All unsent notes'), notes: unsentAll.value, prompt: formatDiffComments(unsentAll.value) }
])
function onNotesDelivered(sent) {
  if (diffInfo.value) clearDelivered(diffInfo.value.root, sent)
}

// --- Header buttons (Orca's EditorPanelHeader) ------------------------------------------------
function goToDiff(dir) {
  if (diffEditor && showDiff.value) diffEditor.goToDiff(dir)
}
const canOpenFile = computed(() => !!diffInfo.value && !(diffInfo.value.status === 'deleted' && diffInfo.value.area !== 'staged'))
function openDiffTargetFile() {
  if (!diffInfo.value || !ctx.openInEditor) return
  ctx.openInEditor({ file: diffInfo.value.full, preview: false })
}

// --- Tabs -------------------------------------------------------------------------------
function activate(path) {
  ctx.setActive(props.node.id)
  if (!samePath(props.node.activePath, path)) {
    rememberView()
    props.node.activePath = path
  }
  nextTick(focusEditor)
}

function pin(path) {
  props.node.files = pinTab(files.value, path)
}

async function closeTab(path) {
  const f = files.value.find((x) => samePath(x.path, path))
  const docPath = f ? docPathOf(f) : path
  const d = getDoc(docPath)
  // Its last tab: closing it would lose the unsaved edits.
  const holders = files.value.filter((x) => samePath(docPathOf(x), docPath)).length
  // Unsaved edits that can no longer be saved (a Live Share host's file, now
  // read-only or disconnected): closing loses them, so it asks that only.
  if (d && d.dirty && holders <= 1 && ownersOf(docPath).length <= 1 && isReadOnlyDoc(d)) {
    const ok = askConfirm
      ? await askConfirm({
          title: t('editor.close.title', 'Unsaved changes'),
          text: t('editor.close.readOnlyText', '"{{name}}" has unsaved changes that can no longer be saved: copy them first to keep them. Close it anyway?', { name: d.name }),
          confirmLabel: t('editor.close.closeAnyway', 'Close'),
          danger: true
        })
      : window.confirm(t('editor.close.readOnlyText', '"{{name}}" has unsaved changes that can no longer be saved: copy them first to keep them. Close it anyway?', { name: d.name }))
    if (ok !== true) return
  } else if (d && d.dirty && holders <= 1 && ownersOf(docPath).length <= 1) {
    const answer = askConfirm
      ? await askConfirm({
          title: t('editor.close.title', 'Unsaved changes'),
          text: t('editor.close.text', '"{{name}}" has unsaved changes. Do you want to save before closing?', { name: d.name }),
          confirmLabel: t('editor.close.save', 'Save'),
          altLabel: t('editor.close.dontSave', "Don't Save")
        })
      : window.confirm(t('editor.close.confirm', '"{{name}}" has unsaved changes. Close without saving?', { name: d.name }))
        ? 'alt'
        : false
    if (!answer) return
    // Saved, and still clean after (an edit typed during the save is saved
    // too): otherwise the tab stays open.
    if (answer === true && !(await saveDocs([docPath]))) return
  }
  if (!files.value.some((x) => samePath(x.path, path))) return
  const res = closeTabData(files.value, props.node.activePath, path)
  props.node.files = res.files
  props.node.activePath = res.activePath
  // The last tab: the pane closes with it.
  if (!res.files.length) ctx.closeLeaf(props.node.id, { force: true, editorChecked: true })
  else nextTick(focusEditor)
}

function closeActiveTab() {
  if (props.node.activePath) closeTab(props.node.activePath)
}

// Tab strip: the wheel scrolls it sideways.
function onTabsWheel(e) {
  if (!e.deltaY) return
  e.currentTarget.scrollLeft += e.deltaY
}

// --- Keyboard (capture phase, before Monaco) ---------------------------------------------
// Ctrl+S saves, Ctrl+W closes the tab, Alt+Z toggles word wrap, F7 /
// Shift+F7 move between changes; Tessel's own shortcuts keep working (they
// never reach Monaco, which binds some of the same keys).
function isAppShortcut(e) {
  const k = e.key
  if (isFloatingToggleKey(e) || isMicKey(e, settings.micKey)) return true
  if (e.ctrlKey && e.shiftKey && !e.altKey) return ['e', 'o', 'w', 'b', 'k', 'n', 't', 'r', 'p', 'x', 'j', 'g', ' '].includes(k.toLowerCase())
  if (e.ctrlKey && !e.shiftKey && !e.altKey) return ['=', '+', '-', '0', ',', 'PageUp', 'PageDown'].includes(k)
  // Alt+Up/Down stay Monaco's (move a line); Alt+Left/Right move between panes.
  if (e.altKey && !e.ctrlKey && !e.shiftKey) return ['ArrowLeft', 'ArrowRight'].includes(k)
  return k === 'F1'
}
function onKeydownCapture(e) {
  // A note's text box: its own keys (the composer handles Enter / Esc).
  if (e.target && e.target.closest && e.target.closest('.orca-diff-comment-inline')) {
    if (!(e.ctrlKey && e.key.toLowerCase() === 's')) return
  }
  const ctrlOnly = e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
  if (ctrlOnly && k === 's') {
    e.preventDefault()
    e.stopPropagation()
    if (!e.repeat) saveActive()
    return
  }
  if (ctrlOnly && k === 'w') {
    e.preventDefault()
    e.stopPropagation()
    if (!e.repeat) closeActiveTab()
    return
  }
  if (e.altKey && !e.ctrlKey && !e.shiftKey && (k === 'z' || e.code === 'KeyZ')) {
    e.preventDefault()
    e.stopPropagation()
    if (!e.repeat) settings.editorWordWrap = !settings.editorWordWrap
    return
  }
  if (e.key === 'F7' && !e.ctrlKey && !e.altKey && showDiff.value && diffEditor) {
    e.preventDefault()
    e.stopPropagation()
    if (!e.repeat) diffEditor.goToDiff(e.shiftKey ? 'previous' : 'next')
    return
  }
  if (isAppShortcut(e)) {
    e.preventDefault()
    e.stopPropagation()
    if (ctx.appShortcut) ctx.appShortcut(e)
  }
}

async function saveActive() {
  const d = activeDoc.value
  if (!d || d.error || d.loading) return
  if (diffInfo.value && diffReadOnly.value) return
  await saveDoc(d.path)
}

// --- Focus -------------------------------------------------------------------------------
function focusEditor() {
  if (showDiff.value && diffEditor) diffEditor.getModifiedEditor().focus()
  else if (showCode.value && editor && editor.getModel()) editor.focus()
  else if (rootEl.value) rootEl.value.focus()
}
function onPaneMouseDown() {
  ctx.setActive(props.node.id)
}
// (Not when following a Live Share host made it active: the keyboard stays
// where you were typing.)
watch(isActive, (a) => {
  if (a && !(ctx.liveShareQuietFocus && ctx.liveShareQuietFocus(props.node.id))) nextTick(focusEditor)
})

// Drag the header to move the pane; a click on it activates the pane.
function onNavPointerDown(e) {
  if (e.button !== 0) return
  if (e.target.closest('button, input, label')) return
  ctx.beginPaneDrag(props.node.id, e)
}
function onNavMouseDown(e) {
  if (!e.target.closest('input, label')) e.preventDefault()
  ctx.setActive(props.node.id)
  nextTick(focusEditor)
}

function openExternally() {
  const d = activeDoc.value
  if (!d) return
  // A Live Share host's file is not on this computer.
  if (isLsharePath(d.path)) {
    if (ctx.toast) ctx.toast(localOnlyText())
    return
  }
  const pos = editor && shownKey === d.key ? editor.getPosition() : null
  window.shellApi
    .openFile({ file: d.path, line: pos ? pos.lineNumber : undefined, col: pos ? pos.column : undefined })
    .then((res) => {
      if ((!res || !res.ok) && ctx.toast)
        ctx.toast(
          res && res.error
            ? t('editor.pane.openFailedWith', 'Could not open {{name}}: {{error}}', { name: d.name, error: res.error })
            : t('editor.pane.openFailed', 'Could not open {{name}}', { name: d.name }),
          { kind: 'error' }
        )
    })
    .catch(() => {})
}
function copyPath() {
  const p = activeDocPath.value
  if (p && window.shellApi.writeClipboard) {
    // A remote project's file: its path on the host. A Live Share host's: its
    // path in the project (the host's folder is never known here).
    window.shellApi.writeClipboard(isRemotePath(p) ? remoteHostPath(p) || p : isLsharePath(p) ? parseLsharePath(p)?.rel || p : p)
    if (ctx.copied) ctx.copied('Path')
  }
}
// A link in a rendered Markdown file: the link router (a PDF in its window,
// an image in the image viewer, a folder in Files), else the editor.
function openLinked(file) {
  // Following a document link must not replace the index's preview tab.
  pin(props.node.activePath)
  if (ctx.openInEditor) ctx.openInEditor({ file, preview: false })
  else if (ctx.openTarget) ctx.openTarget({ path: file }, { preview: false })
}

// The banner (unsaved edits and a newer file on disk).
function compare() {
  setMode('compare')
}
async function reloadDisk() {
  const d = activeDoc.value
  if (!d) return
  await reloadFromDisk(d.path)
  if (mode.value === 'compare') setMode('edit')
}
function keepEdits() {
  const d = activeDoc.value
  if (!d) return
  keepMyEdits(d.path)
  if (mode.value === 'compare') setMode('edit')
}
// Compare is only for a conflict: once resolved, back to the editor.
watch(
  () => activeDoc.value && activeDoc.value.external,
  (ext) => {
    if (!ext && mode.value === 'compare') setMode('edit')
  }
)

// --- Mount --------------------------------------------------------------------------------
onMounted(async () => {
  mounted = true
  reconcileOwner(props.node.id, heldPaths())
  stopEdits = onDocEdited((d) => {
    // Editing a preview tab keeps it (Orca, VS Code).
    const f = files.value.find((x) => x.preview && samePath(docPathOf(x), d.path))
    if (f) props.node.files = pinTab(files.value, f.path)
    if ((mode.value === 'rich' || mode.value === 'plain') && samePath(d.path, activeDocPath.value)) {
      clearTimeout(richTimer)
      richTimer = setTimeout(updateRichText, 200)
    }
  })
  // activate / closeTab: the explorer's Open Editors (App.vue).
  // publish: this pane's file becomes the one the Outline and Timeline show
  // (App.vue, when its project comes on screen).
  paneApi = { focus: focusEditor, closeActiveTab, activePath: () => props.node.activePath, activate, closeTab, pin, publish: () => publishActive(true) }
  registerEditorPane(props.node.id, paneApi)
  if (rootEl.value) rootEl.value.addEventListener('keydown', onKeydownCapture, true)
  await ensureEditor()
})

// Binary previews have their own readers and must work without Monaco.
let editorStarting = false
async function ensureEditor() {
  if (!mounted || editor || editorStarting || !activeFile.value || mode.value === 'image') return
  editorStarting = true
  loadError.value = ''
  try {
    await startEditor()
  } finally {
    editorStarting = false
  }
}
watch(() => [props.node.activePath, mode.value], () => ensureEditor())

async function startEditor() {
  try {
    monaco = await loadMonaco()
  } catch (err) {
    loadError.value = t('editor.pane.startFailed', 'The editor could not start: {{error}}', { error: (err && err.message) || err })
    return
  }
  if (!mounted || !hostEl.value) return
  applyTheme()
  const tm = textmateIfLoaded()
  if (tm) stopTextmate = tm.onChange(applyTheme)
  editor = monaco.editor.create(hostEl.value, {
    model: null,
    ...editorOptions(),
    // Like Orca: long lines are not coloured past this (a guard for huge
    // minified files).
    maxTokenizationLineLength: 20000,
    // VS Code's defaults: room to scroll past the last line, no smooth
    // scrolling, 4 spaces (each file's own indentation detected).
    scrollBeyondLastLine: true,
    lineNumbers: 'on',
    renderLineHighlight: 'line',
    // As VS Code by default: coloured bracket pairs, the enclosing scopes
    // kept at the top while scrolling, whitespace shown in a selection.
    bracketPairColorization: { enabled: true },
    stickyScroll: { enabled: true },
    renderWhitespace: 'selection',
    automaticLayout: true,
    tabSize: 4,
    smoothScrolling: false,
    cursorSmoothCaretAnimation: 'off',
    fixedOverflowWidgets: true
  })
  editor.onDidChangeModelContent(onEdited)
  editor.onDidChangeCursorPosition(onCursor)
  editor.onDidFocusEditorText(publishActive)
  applyReadOnly()
  ready.value = true
  await nextTick()
  showActive()
  // Not under the floating terminal while it has the keyboard.
  if (isActive.value && !(ctx.floatingHasKeyboard && ctx.floatingHasKeyboard())) focusEditor()
}

onBeforeUnmount(() => {
  mounted = false
  rememberView()
  if (rootEl.value) rootEl.value.removeEventListener('keydown', onKeydownCapture, true)
  if (stopEdits) stopEdits()
  if (stopTextmate) stopTextmate()
  clearTimeout(editedTimer)
  clearActiveEditor(props.node.id)
  unregisterEditorPane(props.node.id, paneApi)
  clearTimeout(revealTimer)
  clearTimeout(richTimer)
  leaveDiff()
  if (diffEditor) diffEditor.dispose()
  diffEditor = null
  // The models stay (documents.js): this pane may only be moving; closing
  // it (App.closeLeaf) lets go of its files.
  if (editor) {
    editor.setModel(null)
    editor.dispose()
  }
  editor = null
})
</script>

<template>
  <div
    ref="rootEl"
    class="pane editor-pane"
    :class="{
      active: isActive,
      maximized: isMaximized,
      highlighted: ctx.highlightId.value === node.id
    }"
    :data-pane-id="node.id"
    data-pane-kind="editor"
    tabindex="-1"
    @mousedown="onPaneMouseDown"
  >
    <div class="pane-nav" :class="{ 'with-view-tabs': !!viewTabs }" data-test="pane-header" @mousedown.stop="onNavMouseDown" @pointerdown="onNavPointerDown">
      <div class="pane-nav-left">
        <!-- A tab above the panes: its header is the line of tabs. -->
        <ViewTabs
          v-if="viewTabs"
          :leaves="viewTabs.leaves"
          :shown="viewTabs.shown"
          :groups="viewTabs.groups"
          @select="(id, path) => ctx.selectViewTab(node.id, id, path)"
          @close="(id, path) => (ctx.closeViewTab ? ctx.closeViewTab(id, path) : ctx.closeLeaf(id))"
          @keep="(id, path) => ctx.keepViewTab && ctx.keepViewTab(id, path)"
          @drag="(id, e) => ctx.beginPaneDrag(id || node.id, e)"
        />
        <template v-else>
          <span class="pane-icon" :title="t('editor.pane.title', 'Editor')">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
          <span class="pane-title" :title="t('editor.pane.titleHint', '{{path}}\nDrag the header to move the pane', { path: activeDocPath || title })">{{
            title
          }}</span>
        </template>
      </div>
      <div class="pane-nav-actions" @mousedown.stop>
        <button
          v-if="activeDocPath"
          class="pane-nav-btn"
          :title="t('editor.viewer.copyPathHint', 'Copy the file\'s full path')"
          :aria-label="t('editor.viewer.copyPath', 'Copy path')"
          @click="copyPath"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="5.5" y="5.5" width="8" height="8.5" rx="1.5" stroke="currentColor" stroke-width="1.3" />
            <path d="M10.5 3.5V3a1 1 0 00-1-1h-6a1 1 0 00-1 1v7a1 1 0 001 1h.5" stroke="currentColor" stroke-width="1.3" />
          </svg>
        </button>
        <button
          v-if="activeDoc && !isLsharePath(activeDoc.path)"
          class="pane-nav-btn"
          data-test="editor-open-external"
          :title="t('editor.pane.openVsCodeHint', 'Open in VS Code (at the cursor\'s line)')"
          :aria-label="t('editor.viewer.openInVsCode', 'Open in VS Code')"
          @click="openExternally"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M9 2.5h4.5V7M13.5 2.5L7.5 8.5M11.5 9.5v3.5a.5.5 0 01-.5.5H3a.5.5 0 01-.5-.5V5a.5.5 0 01.5-.5h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <button
          v-if="!viewTabs"
          class="pane-nav-btn"
          :title="isMaximized ? t('editor.pane.restore', 'Restore pane') : t('editor.pane.maximize', 'Maximize pane')"
          @click="ctx.toggleMaximize(node.id)"
        >
          <svg v-if="isMaximized" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <svg v-else width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <button
          class="pane-nav-btn close"
          :title="t('editor.pane.closeHint', 'Close pane (Ctrl+Shift+W)')"
          :aria-label="t('editor.pane.close', 'Close pane')"
          @click="ctx.closeLeaf(node.id)"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          </svg>
        </button>
      </div>
    </div>

    <div class="ed-body">
      <!-- VS Code's editor title: the tabs, then the editor's actions. -->
      <div v-if="!viewTabs || (activeFile && (diffInfo || (activeDoc && (!activeDoc.error || mode === 'image'))))" class="ed-titlebar">
        <!-- Shown as a tab above the panes: its files are tabs of that line. -->
        <div v-show="!viewTabs" class="ed-tabs" role="tablist" :aria-label="t('editor.tabs.aria', 'Open files')" @wheel.passive="onTabsWheel">
          <div
            v-for="f in files"
            :key="f.path"
            class="ed-tab"
            role="tab"
            :aria-selected="samePath(f.path, node.activePath)"
            :class="{
              active: samePath(f.path, node.activePath),
              preview: f.preview,
              diff: !!f.diff,
              dirty: docOf(f) && docOf(f).dirty,
              deleted: !f.diff && docOf(f) && docOf(f).deleted,
              failed: !f.diff && defaultMode(f) !== 'image' && docOf(f) && !!docOf(f).error
            }"
            :title="f.preview ? t('editor.tabs.previewHint', '{{path}}\nPreview: double-click to keep it open', { path: docPathOf(f) }) : docPathOf(f)"
            :data-path="docPathOf(f)"
            :data-diff="f.diff ? f.diff.area : null"
            @mousedown.left.prevent="activate(f.path)"
            @mousedown.middle.prevent
            @mouseup.middle="closeTab(f.path)"
            @dblclick="pin(f.path)"
          >
            <FileIcon class="ed-tab-icon" :name="docPathOf(f)" />
            <span class="ed-tab-name">{{ tabLabel(f) }}</span>
            <span v-if="!f.diff && docOf(f) && docOf(f).deleted" class="ed-tab-tag">{{ t('editor.tabs.deleted', 'deleted') }}</span>
            <button
              class="ed-tab-close"
              :class="{ dirty: docOf(f) && docOf(f).dirty }"
              :title="docOf(f) && docOf(f).dirty ? t('editor.tabs.closeDirty', 'Unsaved changes. Close (Ctrl+W)') : t('editor.tabs.close', 'Close (Ctrl+W)')"
              :aria-label="
                docOf(f) && docOf(f).dirty
                  ? t('editor.tabs.closeNameDirty', 'Close {{name}} (unsaved changes)', { name: tabLabel(f) })
                  : t('editor.tabs.closeName', 'Close {{name}}', { name: tabLabel(f) })
              "
              @mousedown.stop
              @click.stop="closeTab(f.path)"
            >
              <Codicon class="ed-dot" name="circle-filled" />
              <Codicon class="ed-x" name="close" />
            </button>
          </div>
        </div>
        <div v-if="activeFile && (diffInfo || (activeDoc && (!activeDoc.error || mode === 'image')))" class="ed-actions" data-test="editor-actions">
            <button
              v-if="diffInfo"
              type="button"
              class="ed-hbtn"
              :disabled="!canOpenFile"
              :title="canOpenFile ? t('editor.diff.openFileTab', 'Open file tab') : t('editor.diff.noFileToOpen', 'This diff has no modified-side file to open')"
              :aria-label="t('editor.diff.openFile', 'Open file')"
              data-test="diff-open-file"
              @click="openDiffTargetFile"
            >
              <LucideIcon name="fileText" :size="14" />
            </button>
            <NotesSendMenu
              v-if="diffInfo && fileNotes.length"
              :scopes="noteScopes"
              default-scope-id="file"
              :trigger-label="t('notes.aiNotes', 'AI notes')"
              :trigger-count="fileNotes.length"
              trigger-class="ed-notes-pill"
              @delivered="onNotesDelivered"
            />
            <template v-if="isDiffSurface && mode !== 'rich'">
              <button
                type="button"
                class="ed-hbtn"
                :title="settings.diffSideBySide ? t('editor.diff.toInline', 'Switch to inline diff') : t('editor.diff.toSideBySide', 'Switch to side-by-side diff')"
                :aria-label="
                  settings.diffSideBySide ? t('editor.diff.toInline', 'Switch to inline diff') : t('editor.diff.toSideBySide', 'Switch to side-by-side diff')
                "
                data-test="diff-layout"
                @click="toggleSideBySide"
              >
                <LucideIcon :name="settings.diffSideBySide ? 'rows2' : 'columns2'" :size="14" />
              </button>
              <button
                type="button"
                class="ed-hbtn"
                :title="t('editor.diff.prevHint', 'Previous change (Shift+F7)')"
                :aria-label="t('editor.diff.prev', 'Previous change')"
                data-test="diff-prev"
                @click="goToDiff('previous')"
              >
                <LucideIcon name="arrowUp" :size="14" />
              </button>
              <button
                type="button"
                class="ed-hbtn"
                :title="t('editor.diff.nextHint', 'Next change (F7)')"
                :aria-label="t('editor.diff.next', 'Next change')"
                data-test="diff-next"
                @click="goToDiff('next')"
              >
                <LucideIcon name="arrowDown" :size="14" />
              </button>
            </template>
            <div v-if="toggleModes.length > 1" class="ed-toggle" role="radiogroup" :aria-label="t('editor.view.aria', 'View')" data-test="view-toggle">
              <button
                v-for="v in toggleModes"
                :key="v"
                type="button"
                class="ed-toggle-item"
                role="radio"
                :aria-checked="toggleValue === v"
                :aria-label="toggleMeta(v).label"
                :title="toggleMeta(v).title || toggleMeta(v).label"
                :data-mode="v"
                @click="setToggle(v)"
              >
                <LucideIcon :name="toggleMeta(v).icon" :size="14" />
              </button>
            </div>
        </div>
      </div>

      <div v-if="!diffInfo && activeDoc && activeDoc.external && !docDisconnected" class="ed-banner" role="alert">
        <span class="ed-banner-text">{{
          t('editor.banner.text', 'This file changed on disk while you have unsaved edits. Saving will overwrite the newer disk content.')
        }}</span>
        <span class="ed-banner-actions">
          <button class="exit-btn" @click="compare">{{ t('editor.banner.compare', 'Compare') }}</button>
          <button class="exit-btn" @click="reloadDisk">{{ t('editor.banner.reload', 'Reload from Disk') }}</button>
          <button class="exit-btn" @click="keepEdits">{{ t('editor.banner.keep', 'Keep My Edits') }}</button>
        </span>
      </div>

      <div v-if="activeFile && (diffInfo || (activeDoc && (!activeDoc.error || mode === 'image')))" class="ed-bar" data-test="editor-bar">
        <EditorBreadcrumbs :path="activeDocPath" :root="crumbRoot" :symbols="mode === 'edit' ? crumbSymbols : []" @reveal="revealSymbol" />
        <span v-if="mode !== 'edit' && mode !== 'image' && diffNote && !diffInfo" class="ed-note-inline">{{
          diffBusy ? t('editor.viewer.reading', 'Reading…') : diffNote
        }}</span>
        <span v-if="diffInfo && diffReadOnly && !diffBusy && mode === 'diff'" class="ed-note-inline" data-test="diff-readonly">{{
          diffReadOnlyText
        }}</span>
        <span class="ed-spacer"></span>
        <span v-if="docReadOnly && (mode === 'edit' || mode === 'diff' || mode === 'changes')" class="ed-state" :class="{ warn: docDisconnected }" :title="lockedText" data-test="editor-locked">{{
          docDisconnected ? t('editor.lshare.disconnectedTag', 'Disconnected') : t('editor.lshare.readOnlyTag', 'Read-only')
        }}</span>
        <span v-if="activeDoc && activeDoc.saving" class="ed-state">{{ t('editor.state.saving', 'Saving…') }}</span>
        <span v-else-if="!diffInfo && activeDoc && activeDoc.deleted" class="ed-state warn">{{
          t('editor.state.deletedOnDisk', 'Deleted on disk: saving creates it again')
        }}</span>
      </div>

      <div class="ed-stack">
        <div v-show="showCode" ref="hostEl" class="ed-host" data-test="editor-host"></div>
        <div v-show="showDiff" ref="diffEl" class="ed-host" data-test="diff-host"></div>
        <RichView
          v-if="showRich && activeDocPath"
          :key="activeFile && activeFile.path"
          class="ed-host"
          :file="activeDocPath"
          :kind="mode === 'plain' && kind === 'html' ? 'html-plain' : mode === 'image' ? (VIEW_KINDS.includes(kind) ? kind : 'image') : kind"
          :text="richText"
          :root="crumbRoot"
          @open="openLinked"
          @source="setToggle('source')"
        />
        <div v-if="message" class="ed-message" :class="{ error: (activeDoc && activeDoc.error && !diffInfo) || diffError }">{{ message }}</div>
      </div>
    </div>
  </div>
</template>
