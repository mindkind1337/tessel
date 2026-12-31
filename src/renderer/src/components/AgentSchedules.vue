<script setup>
// The Dashboard's "Scheduled by agents": the tasks agents set for themselves
// for later (Claude Code's scheduled tasks and /loop, Antigravity's
// schedule), read from their conversations (main: agentSchedules.js). Asked
// while the tab is shown, every 30 seconds; nothing shows when there is none.
// A click brings the agent's pane to the front.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Clock, Repeat } from 'lucide-vue-next'
import { scheduleLabel, relativeTime, formatDateTime } from '../automationLabels'
import { describeSchedule } from '../../../shared/automations'
import { t } from '../i18n'

const props = defineProps({
  // The Dashboard's rows (sidebarModel.js paneRow, with projectName).
  rows: { type: Array, default: () => [] }
})
const emit = defineEmits(['focus-pane'])

const POLL_MS = 30000
const AGENTS = ['claude', 'antigravity']
const api = window.shellApi
const lists = ref({}) // pane id -> its tasks
const now = ref(Date.now())

const asked = computed(() => props.rows.filter((r) => r.children && AGENTS.includes(r.children.agent) && !r.liveShare && !r.sleeping))
const key = computed(() => asked.value.map((r) => `${r.id}\n${r.children.sessionId}`).sort().join('\n\n'))

let turn = 0
async function refresh() {
  if (!api || !api.agentSchedules || document.visibilityState === 'hidden') return
  const my = ++turn
  const found = {}
  await Promise.all(
    asked.value.map(async (r) => {
      const list = await Promise.resolve(api.agentSchedules({ ...r.children })).catch(() => null)
      if (Array.isArray(list)) found[r.id] = list
      else if (lists.value[r.id]) found[r.id] = lists.value[r.id]
    })
  )
  if (my === turn) lists.value = found
}
let poll = 0
let clock = 0
onMounted(() => {
  poll = setInterval(refresh, POLL_MS)
  clock = setInterval(() => (now.value = Date.now()), 15000)
})
onBeforeUnmount(() => {
  turn++
  clearInterval(poll)
  clearInterval(clock)
})
watch(key, refresh, { immediate: true })

const tasks = computed(() => {
  const out = []
  for (const r of asked.value) for (const s of lists.value[r.id] || []) out.push({ ...s, key: `${r.id}/${s.id}`, row: r })
  return out.sort((a, b) => (a.nextAt ?? Infinity) - (b.nextAt ?? Infinity))
})

// "Every 30 minutes", "Daily at 9:00", else the cron text itself.
function rhythm(s) {
  if (!s.recurring) return t('agentDashboard.scheduled.once', 'Once')
  const [m, h, dom, mon, dow] = String(s.cron || '').split(/\s+/)
  const everyDay = dom === '*' && mon === '*' && dow === '*'
  const step = (f) => Number((/^\*\/(\d{1,2})$/.exec(f || '') || [])[1]) || 0
  if (everyDay && h === '*' && (m === '*' || step(m))) return every('minute', step(m) || 1)
  if (everyDay && /^\d+$/.test(m) && step(h)) return every('hour', step(h))
  const d = describeSchedule(s.cron)
  return d.kind === 'custom' || d.kind === 'invalid' ? s.cron : scheduleLabel(s.cron)
}
function every(unit, n) {
  if (unit === 'hour') return n === 1 ? t('agentDashboard.scheduled.everyHour', 'Every hour') : t('agentDashboard.scheduled.everyHours', 'Every {{n}} hours', { n })
  return n === 1 ? t('agentDashboard.scheduled.everyMinute', 'Every minute') : t('agentDashboard.scheduled.everyMinutes', 'Every {{n}} minutes', { n })
}
function when(s) {
  if (!s.nextAt) return t('agentDashboard.scheduled.hostTime', "in its host's time")
  if (s.nextAt <= now.value) return t('agentDashboard.scheduled.due', 'due now')
  return relativeTime(s.nextAt, now.value)
}
const sub = (s) => [rhythm(s), s.row.primary, s.row.projectName].filter(Boolean).join(' · ')
const hint = (s) => [s.text, sub(s), s.nextAt ? t('agentDashboard.scheduled.next', 'Next: {{when}}', { when: formatDateTime(s.nextAt) }) : ''].filter(Boolean).join('\n')
const noText = computed(() => t('agentDashboard.scheduled.noText', 'Scheduled task'))
</script>

<template>
  <section v-if="tasks.length" class="adb-group" data-test="adb-scheduled">
    <h3 class="adb-group-title" :title="t('agentDashboard.scheduled.hint', 'Tasks these agents set for themselves. To stop one, ask its agent.')">
      <Clock :size="12" aria-hidden="true" />
      <span class="adb-group-name">{{ t('agentDashboard.scheduled.title', 'Scheduled by agents') }}</span>
      <span class="adb-group-count">{{ tasks.length }}</span>
    </h3>
    <div class="adb-grid">
      <button v-for="s in tasks" :key="s.key" type="button" class="adb-card" :title="hint(s)" data-test="adb-scheduled-task" @click="emit('focus-pane', s.row.id)">
        <span class="adb-card-icon"><component :is="s.recurring ? Repeat : Clock" :size="16" aria-hidden="true" /></span>
        <span class="adb-card-text">
          <span class="adb-card-title">{{ s.text || noText }}</span>
          <span class="adb-card-sub">{{ sub(s) }}</span>
        </span>
        <span class="adb-pill" data-test="adb-scheduled-when">{{ when(s) }}</span>
      </button>
    </div>
  </section>
</template>
