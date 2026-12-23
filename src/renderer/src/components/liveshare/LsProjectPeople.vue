<script setup>
// Live Share: who has access to one shared project, on its row of the Share
// page: each person's name with what they can do (red when they can type:
// commands on this PC). A click opens that person's page. No one: said.
import { computed, inject } from 'vue'
import LsAvatars from './LsAvatars.vue'
import { personName } from '../../liveShareAccess'
import { peopleWithProject } from '../../liveSharePeople'
import { rightsSummary } from '../../liveShareRights'
import { t } from '../../i18n'

const props = defineProps({ projectId: { type: String, required: true } })

const ctx = inject('lsDialog')
const people = computed(() =>
  peopleWithProject(ctx.host.value, props.projectId).map((r) => {
    const rights = rightsSummary(r.rights)
    const name = personName(r)
    return { id: r.id, name, online: r.online, access: rights.text, danger: rights.danger, open: t('liveShare.people.open', 'Details of {{name}}', { name }) }
  })
)
</script>

<template>
  <span class="lpj" :data-test="'ls-project-people-' + projectId">
    <span v-if="!people.length" class="lpj-none">{{ t('liveShare.projectAccess.nobody', 'No one has access') }}</span>
    <button v-for="p in people" :key="p.id" type="button" class="lpj-person" :class="{ off: !p.online }" :title="p.open" :data-test="'ls-project-person-' + projectId + '-' + p.id" @click="ctx.openPerson(p.id)">
      <LsAvatars :people="[{ id: p.id, name: p.name }]" :size="18" />
      <span class="lpj-name">{{ p.name }}</span>
      <span class="lpj-access" :class="{ danger: p.danger }">{{ p.access }}</span>
    </button>
  </span>
</template>

<style scoped>
.lpj {
  display: flex;
  flex: 1 1 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
}
.lpj-none {
  color: var(--text-dim);
  font-size: 12px;
}
.lpj-person {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  height: 26px;
  padding: 0 9px 0 4px;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  background: transparent;
  color: var(--text-strong);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.lpj-person:hover {
  background: var(--surface-3);
}
.lpj-person:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.lpj-person.off :deep(.lsa) {
  opacity: 0.55;
}
.lpj-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lpj-access {
  flex: none;
  color: var(--text-dim);
  font-size: 11px;
}
.lpj-access.danger {
  color: #ffb4b6;
}
</style>
