<script setup>
// A project's Markdown files in the left sidebar: one folded line with their
// number, a list with when each was modified and created once unfolded, and
// a warning when a file is over what its agent takes in at the start of a
// session (shared/memoryLimits.js). Read in the main process (projectDocs.js,
// on an SSH host remoteFs.js listDocs: only one that is connected); read
// again while the window is seen: often unfolded, seldom folded.
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { ChevronDown, FileText, RefreshCw, TriangleAlert } from 'lucide-vue-next'
import { settings } from '../../settings'
import { t, intlLocale } from '../../i18n'
import { queueDocs } from '../../projectDocsQueue'

const props = defineProps({
  // sidebarModel's project, with docsRoot (its folder, or ssh://host/path).
  project: { type: Object, required: true },
  groupKey: { type: String, required: true },
  now: { type: Number, default: () => Date.now() }
})
// open(file): in Tessel's editor. copy(text): a file Tessel cannot open there.
const emit = defineEmits(['open', 'copy'])

const supported = !!(window.shellApi && window.shellApi.listProjectDocs)
const PAGE = 8
const OPEN_EVERY_MS = 60_000
const FOLDED_EVERY_MS = 5 * 60_000
const files = ref(null) // null: not read yet
const total = ref(0)
const problem = ref('') // 'offline' | 'failed'
const loading = ref(false)
const all = ref(false)
let readAt = 0
let gone = false
let seq = 0

const open = computed(() => settings.sidebarOpenDocs.includes(props.groupKey))
function toggle() {
  const list = settings.sidebarOpenDocs
  settings.sidebarOpenDocs = open.value ? list.filter((k) => k !== props.groupKey) : [...list, props.groupKey]
}

async function load() {
  const api = window.shellApi && window.shellApi.listProjectDocs
  const root = props.project.docsRoot
  if (!api || !root) return
  const mine = ++seq
  loading.value = true
  let res = null
  try {
    // One project at a time: many projects never read at once at start.
    res = await queueDocs(() => (gone || mine !== seq ? null : api({ root })))
  } catch {
    res = { ok: false }
  }
  if (gone || mine !== seq) return
  loading.value = false
  readAt = Date.now()
  if (res && res.ok && Array.isArray(res.files)) {
    files.value = res.files
    total.value = Number.isFinite(res.total) ? res.total : res.files.length
    problem.value = ''
  } else problem.value = res && res.notConnected ? 'offline' : 'failed'
}
function refreshIfOld() {
  if (document.hidden || loading.value) return
  if (Date.now() - readAt >= (open.value ? OPEN_EVERY_MS : FOLDED_EVERY_MS)) load()
}
let timer = null
let offChanged = null
let changeTimer = null
onMounted(() => {
  load()
  timer = setInterval(refreshIfOld, 30_000)
  window.addEventListener('focus', refreshIfOld)
  // The Files panel's watch, when it follows this project.
  offChanged = window.shellApi?.explorer?.onChanged?.((e) => {
    if (!e || e.root !== props.project.docsRoot || (Array.isArray(e.paths) && !e.paths.some((p) => /\.(md|mdx|markdown)$/i.test(p)))) return
    if (!Array.isArray(e.paths) && !open.value) return
    clearTimeout(changeTimer)
    changeTimer = setTimeout(load, 1500)
  })
})
onBeforeUnmount(() => {
  gone = true
  clearInterval(timer)
  clearTimeout(changeTimer)
  window.removeEventListener('focus', refreshIfOld)
  if (typeof offChanged === 'function') offChanged()
})
watch(open, (v) => v && Date.now() - readAt > 5000 && load())
watch(
  () => props.project.docsRoot,
  () => {
    files.value = null
    load()
  }
)

// --- What is shown ---------------------------------------------------------------
const SORTS = () => [
  { id: 'modified', label: t('sidebar.docs.sortModified', 'Modified') },
  { id: 'created', label: t('sidebar.docs.sortCreated', 'Created') },
  { id: 'name', label: t('sidebar.docs.sortName', 'Name') }
]
const sorted = computed(() => {
  const by = settings.sidebarDocsSort
  const name = (a, b) => a.rel.localeCompare(b.rel, undefined, { numeric: true, sensitivity: 'base' })
  const cmp = by === 'name' ? name : by === 'created' ? (a, b) => (b.createdMs || 0) - (a.createdMs || 0) || name(a, b) : (a, b) => b.mtimeMs - a.mtimeMs || name(a, b)
  // Claude's memory, then the files over their limit, then the rest.
  const rank = (f) => (f.memory ? 0 : worst(f) ? 1 : 2)
  return [...(files.value || [])].sort((a, b) => rank(a) - rank(b) || cmp(a, b))
})
const shown = computed(() => (all.value ? sorted.value : sorted.value.slice(0, PAGE)))
const worst = (f) => (f.limits || []).find((l) => l.over) || null
const overCount = computed(() => (files.value || []).filter(worst).length)

const nameOf = (f) => f.rel.split('/').pop()
const folderOf = (f) => (f.memory ? t('sidebar.docs.memory', "Claude's memory") : f.rel.split('/').slice(0, -1).join('/'))
function ago(ms) {
  const s = Math.round((ms - Math.max(props.now, Date.now())) / 1000)
  const [n, unit] = s > -3600 ? [s / 60, 'minute'] : s > -86400 ? [s / 3600, 'hour'] : s > -86400 * 60 ? [s / 86400, 'day'] : s > -86400 * 730 ? [s / (86400 * 30.44), 'month'] : [s / (86400 * 365.25), 'year']
  return new Intl.RelativeTimeFormat(intlLocale(), { style: 'short', numeric: 'auto' }).format(Math.min(0, Math.ceil(n)), unit)
}
const full = (ms) => new Intl.DateTimeFormat(intlLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(ms)
const number = (n) => new Intl.NumberFormat(intlLocale()).format(n)
const kb = (n) => new Intl.NumberFormat(intlLocale(), { style: 'unit', unit: 'kilobyte', maximumFractionDigits: n < 10240 ? 1 : 0 }).format(n / 1000)
const amount = (n, unit) => (unit === 'bytes' ? kb(n) : unit === 'lines' ? t('sidebar.docs.lines', '{{count}} lines', { count: number(n) }) : t('sidebar.docs.chars', '{{count}} characters', { count: number(n) }))
const useOf = (l) => t('sidebar.docs.used', '{{used}} of {{limit}}', { used: amount(l.used, l.unit), limit: amount(l.limit, l.unit) })
function limitText(l) {
  const v = { use: useOf(l), limit: amount(l.limit, l.unit) }
  if (l.effect === 'skip') return t('sidebar.docs.limitSkip', 'Claude Code skips a file over 4 MB: {{use}}', v)
  switch (l.kind) {
    case 'memory':
      return t('sidebar.docs.limitMemory', 'Claude Code loads the first 200 lines or 25 KB of MEMORY.md, whatever the model: {{use}}', v)
    case 'file':
      return t('sidebar.docs.limitFile', 'Claude Code loads it whole, and warns over 40,000 characters with a 200K-window model: {{use}}', v)
    case 'nested':
      return t('sidebar.docs.limitNested', 'Claude Code cuts it at 40,000 characters with a 200K-window model, 150,000 with a 1M one (200,000 for Opus 4.6 and Sonnet 4.6): {{use}}', v)
    case 'codex':
      return t('sidebar.docs.limitCodex', 'Codex reads {{limit}} of AGENTS.md in all, from the project down to this folder, whatever the model: {{use}}', v)
    default:
      return t('sidebar.docs.limitRule', 'Antigravity cuts a rule file at 24,000 bytes: {{use}}', v)
  }
}
const overText = (l) =>
  l.effect === 'cut'
    ? t('sidebar.docs.overCut', "Too big: the end isn't loaded")
    : l.effect === 'skip'
      ? t('sidebar.docs.overSkip', 'Too big: skipped by Claude Code')
      : t('sidebar.docs.overWarn', 'Big: Claude Code warns about it')
const createdText = (f) => (f.createdMs ? t('sidebar.docs.created', 'Created {{when}}', { when: ago(f.createdMs) }) : t('sidebar.docs.createdUnknown', 'Created: not known here'))
const modifiedText = (f) => t('sidebar.docs.modified', 'Modified {{when}}', { when: ago(f.mtimeMs) })
const overLabel = computed(() => t('sidebar.docs.overCount', '{{count}} files over the limit of their agent', { count: overCount.value }))
const moreLabel = computed(() => t('sidebar.docs.more', '{{count}} more', { count: (files.value || []).length - PAGE }))
function titleOf(f) {
  return [
    f.path || f.hostPath,
    kb(f.size),
    t('sidebar.docs.modifiedFull', 'Modified: {{date}}', { date: full(f.mtimeMs) }),
    f.createdMs ? t('sidebar.docs.createdFull', 'Created on this disk: {{date}}', { date: full(f.createdMs) }) : t('sidebar.docs.createdUnknown', 'Created: not known here'),
    ...(f.limits || []).map(limitText),
    ...(f.path ? [] : [t('sidebar.docs.copyPath', 'Click to copy its path (outside the project folder)')])
  ].join('\n')
}
const pick = (f) => (f.path ? emit('open', f.path) : emit('copy', f.hostPath))
</script>

<template>
  <!-- Until Tessel is started again after an update, the window may not have the call yet. -->
  <section v-if="supported" class="osb-others osb-docs" data-test="sidebar-docs">
    <div class="osb-wt-line">
      <button type="button" class="osb-others-toggle" data-test="docs-toggle" :aria-expanded="open" @click="toggle">
        <ChevronDown :size="12" :class="{ collapsed: !open }" aria-hidden="true" />
        <span class="osb-others-branch">{{ t('sidebar.docs.title', 'Markdown files') }}</span>
        <span v-if="files" class="osb-wt-count" data-test="docs-count">{{ total }}</span>
        <span v-if="overCount" class="osb-docs-over" data-test="docs-over" role="img" :title="overLabel" :aria-label="overLabel">
          <TriangleAlert :size="12" aria-hidden="true" />
        </span>
      </button>
      <button v-if="open" type="button" class="osb-wt-x" data-test="docs-refresh" :title="t('sidebar.docs.refresh', 'Read the files again')" :aria-label="t('sidebar.docs.refresh', 'Read the files again')" @click="load">
        <RefreshCw :size="12" aria-hidden="true" />
      </button>
    </div>
    <div v-if="open" class="osb-others-list">
      <p v-if="problem" class="osb-wt-hint" data-test="docs-problem">
        {{ problem === 'offline' ? t('sidebar.docs.offline', 'Connect the host to see its files.') : t('sidebar.docs.failed', 'The files could not be read.') }}
      </p>
      <p v-else-if="!files" class="osb-wt-hint">{{ t('sidebar.docs.loading', 'Reading…') }}</p>
      <p v-else-if="!files.length" class="osb-wt-hint">{{ t('sidebar.docs.none', 'No Markdown file in this project.') }}</p>
      <div v-if="files && files.length > 1" class="osb-docs-sort" role="group" :aria-label="t('sidebar.docs.sort', 'Sort by')">
        <button v-for="s in SORTS()" :key="s.id" type="button" class="osb-link" :class="{ on: settings.sidebarDocsSort === s.id }" :aria-pressed="settings.sidebarDocsSort === s.id" :data-test="`docs-sort-${s.id}`" @click="settings.sidebarDocsSort = s.id">
          {{ s.label }}
        </button>
      </div>
      <button v-for="f in shown" :key="(f.memory ? 'memory:' : '') + f.rel" type="button" class="osb-doc" data-test="docs-file" :title="titleOf(f)" @click="pick(f)">
        <span class="osb-doc-line">
          <FileText :size="12" aria-hidden="true" />
          <span class="osb-others-branch">{{ nameOf(f) }}</span>
          <span v-if="folderOf(f)" class="osb-others-folder">{{ folderOf(f) }}</span>
        </span>
        <span class="osb-doc-dates"><span>{{ modifiedText(f) }}</span><span>{{ createdText(f) }}</span></span>
        <span v-if="worst(f)" class="osb-doc-warn" data-test="docs-warning"><TriangleAlert :size="11" aria-hidden="true" />{{ overText(worst(f)) }} ({{ useOf(worst(f)) }})</span>
      </button>
      <button v-if="files && files.length > PAGE" type="button" class="osb-link osb-wt-more" data-test="docs-more" @click="all = !all">
        {{ all ? t('sidebar.docs.fewer', 'Show fewer') : moreLabel }}
      </button>
    </div>
  </section>
</template>
