<script setup>
// The Usage menu's other accounts of a provider (UsageMenu.vue gives them
// ready to show): one line each, or with every limit (full).
defineProps({
  // [{ key, name, plan, note, summary: { pct, level, reset, stale, title } |
  //    null, windows: [{ label, pct, level, meta, stale }], updated }]
  rows: { type: Array, required: true },
  full: { type: Boolean, default: false }
})
</script>

<template>
  <ul class="uoa" :class="{ full }">
    <li v-for="r in rows" :key="r.key" class="uoa-row" data-test="usage-other-account">
      <div class="uoa-line">
        <span class="uoa-name" :title="r.name"
          >{{ r.name }}<span v-if="r.plan" class="uoa-dim"> &middot; {{ r.plan }}</span></span
        >
        <span v-if="!full && r.summary" class="uoa-sum" :title="r.summary.title">
          <span class="uoa-dim uoa-small">{{ r.summary.reset }}</span>
          <span class="uoa-pct" :class="r.summary.stale ? 'old' : r.summary.level">{{ r.summary.pct }}%</span>
        </span>
        <span v-else-if="r.note && !r.windows.length" class="uoa-dim uoa-small uoa-note" :title="r.noteTitle">{{ r.note }}</span>
      </div>
      <template v-if="full && r.windows.length">
        <div v-for="w in r.windows" :key="w.label" class="uoa-window">
          <div class="uoa-line uoa-small">
            <span>{{ w.label }}</span
            ><span class="uoa-dim uoa-meta">{{ w.meta }}</span
            ><span class="uoa-pct" :class="w.stale ? 'old' : w.level">{{ w.pct }}%</span>
          </div>
          <div class="uoa-bar" role="meter" :aria-label="w.label" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="w.pct">
            <div class="uoa-fill" :class="w.stale ? 'old' : w.level" :style="{ width: w.pct + '%' }"></div>
          </div>
        </div>
        <p class="uoa-dim uoa-small uoa-updated">{{ r.updated }}<template v-if="r.note"> &middot; {{ r.note }}</template></p>
      </template>
    </li>
  </ul>
</template>

<style scoped>
.uoa {
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 11px;
  color: var(--text);
}
.uoa-row + .uoa-row {
  margin-top: 5px;
}
.uoa.full .uoa-row + .uoa-row {
  margin-top: 13px;
}
.uoa-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.uoa-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.uoa-sum {
  flex: 0 0 auto;
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.uoa-dim {
  color: var(--text-dim);
}
.uoa-small {
  font-size: 10px;
}
.uoa-note {
  flex: 0 0 auto;
}
.uoa-meta {
  margin-left: auto;
}
.uoa-pct {
  color: var(--text-strong);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.uoa-pct.warn {
  color: var(--warn);
}
.uoa-pct.bad {
  color: var(--danger);
}
.uoa-pct.old {
  color: var(--text-dim);
}
.uoa-window {
  margin-top: 6px;
}
.uoa-bar {
  height: 4px;
  margin-top: 4px;
  border-radius: 3px;
  overflow: hidden;
  background: var(--surface-3);
}
.uoa-fill {
  height: 100%;
  border-radius: 3px;
  background: var(--accent);
}
.uoa-fill.warn {
  background: var(--warn);
}
.uoa-fill.bad {
  background: var(--danger);
}
.uoa-fill.old {
  background: var(--text-dim);
}
.uoa-updated {
  margin: 5px 0 0;
}
</style>
