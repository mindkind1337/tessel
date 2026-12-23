<script setup>
// Live Share: which projects a person has access to, on their page: one row
// per project, its box ticked and "Has access" said in words (not only by a
// colour), and who else sees it. A project kept for a trusted person but not
// shared now says so: they see it once you share it. A click asks for the
// change (toggle); the box follows `selected` when it comes back.
import { computed } from 'vue'
import { t } from '../../i18n'

const props = defineProps({
  // [{ id, name }]
  projects: { type: Array, default: () => [] },
  // The ids they have access to.
  selected: { type: Array, default: () => [] },
  // The ids shared now; null while nothing is shared (nothing said then).
  sharedIds: { type: Array, default: null },
  // (project id) -> the names of the other people who see it.
  others: { type: Function, default: () => [] },
  busy: { type: Function, default: () => false },
  label: { type: String, default: '' },
  // For data-test: ls-proj-<id>-<testKey>.
  testKey: { type: String, default: '' },
  empty: { type: String, default: '' }
})
// toggle(id, on)
const emit = defineEmits(['toggle'])

const rows = computed(() => {
  const mine = new Set(props.selected)
  return props.projects.map((p) => {
    const names = props.others(p.id)
    const notes = []
    if (props.sharedIds && !props.sharedIds.includes(p.id)) notes.push(t('liveShare.projectAccess.notShared', 'Not shared right now: seen once you share it'))
    if (names.length) notes.push(t('liveShare.projectAccess.also', 'Also seen by {{names}}', { names: names.join(', ') }))
    return { id: p.id, name: p.name, on: mine.has(p.id), busy: !!props.busy(p.id), note: notes.join(' · ') }
  })
})
function change(row, event) {
  const want = !!event.target.checked
  event.target.checked = row.on
  emit('toggle', row.id, want)
}
</script>

<template>
  <p v-if="!rows.length" class="lpa-empty">{{ empty || t('liveShare.project.none', 'No project shared yet.') }}</p>
  <div v-else class="lpa" role="group" :aria-label="label">
    <label v-for="r in rows" :key="r.id" class="lpa-row" :class="{ on: r.on, waiting: r.busy }" :data-test="'ls-proj-' + r.id + '-' + testKey">
      <input type="checkbox" :checked="r.on" :disabled="r.busy" @change="change(r, $event)" />
      <span class="lpa-text">
        <span class="lpa-name" :title="r.name">{{ r.name }}</span>
        <span v-if="r.note" class="lpa-note" :title="r.note">{{ r.note }}</span>
      </span>
      <span class="tag" :class="r.on ? 'tag-ok' : 'tag-off'">{{ r.on ? t('liveShare.projectAccess.yes', 'Has access') : t('liveShare.projectAccess.no', 'No access') }}</span>
    </label>
  </div>
</template>

<style scoped>
.lpa {
  max-height: 280px;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: 9px;
}
.lpa-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 38px;
  padding: 5px 10px;
  box-sizing: border-box;
  cursor: pointer;
}
.lpa-row + .lpa-row {
  border-top: 1px solid var(--border);
}
.lpa-row:hover {
  background: var(--surface-3);
}
.lpa-row.waiting {
  opacity: 0.6;
  cursor: progress;
}
.lpa-row input {
  flex: none;
  margin: 0;
  accent-color: var(--accent);
}
.lpa-row input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.lpa-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.lpa-name,
.lpa-note {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lpa-name {
  color: var(--text-dim);
  font-size: 12.5px;
}
.on .lpa-name {
  color: var(--text-strong);
  font-weight: 600;
}
.lpa-note {
  color: var(--text-dim);
  font-size: 11.5px;
}
.lpa-empty {
  margin: 0;
  color: var(--text-dim);
  font-size: 12px;
}
</style>
