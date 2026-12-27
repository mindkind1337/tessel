<script setup>
// A site asks for something (src/main/sitePermissions.js), over its page as in
// Chrome: allow while visiting, only this time, never; or, to share a screen,
// which tab, window or screen. It never takes the keyboard, and a click right
// as it appears counts for nothing (it was meant for the page).
import { ref, computed, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { t } from '../i18n'
import { SITE_ICONS, kindAsk, hostName, osDeniedText } from '../browser/siteText'

const props = defineProps({ guestId: { type: Number, default: null }, prompt: { type: Object, required: true } })
const emit = defineEmits(['notice'])
const api = () => window.shellApi && window.shellApi.browser

const SETTLE_MS = 500
let shownAt = 0
const sources = ref(null) // null: being listed
const tab = ref('screen')
const picked = ref('')
const audio = ref(false)
const TABS = computed(() => [
  { id: 'page', label: t('browser.site.share.tabs', 'Tab') },
  { id: 'window', label: t('browser.site.share.windows', 'Window') },
  { id: 'screen', label: t('browser.site.share.screens', 'Entire screen') }
])
const shownSources = computed(() => (sources.value || []).filter((s) => s.kind === tab.value))
// The computer's sound is only shared on Windows; a tab's own, everywhere.
const windows = /win/i.test(navigator.platform || '')
const audioLabel = computed(() => (tab.value === 'page' ? t('browser.site.share.tabAudio', 'Also share the tab’s sound') : windows ? t('browser.site.share.systemAudio', 'Also share the computer’s sound') : ''))
const host = computed(() => hostName(props.prompt.origin))
const wants = computed(() => t('browser.site.wants', '{{host}} wants to', { host: host.value }))
const shareTitle = computed(() => t('browser.site.share.title', 'Choose what to share with {{host}}', { host: host.value }))
// Chrome keeps no "this time" for notifications.
const onceToo = computed(() => !props.prompt.kinds.includes('notifications'))

watch(
  () => props.prompt.id,
  async (id) => {
    shownAt = Date.now()
    sources.value = null
    picked.value = ''
    audio.value = false
    tab.value = 'screen'
    if (!props.prompt.screen) return
    const list = (await Promise.resolve(api().siteSources(props.guestId, id)).catch(() => null)) || []
    if (props.prompt.id === id) sources.value = list
  },
  { immediate: true }
)
const early = () => Date.now() - shownAt < SETTLE_MS
async function answer(decision) {
  if (early()) return
  const r = await api().siteAnswer(props.guestId, props.prompt.id, decision)
  if (r && r.osDenied && r.osDenied.length) emit('notice', osDeniedText(r.osDenied))
}
function share() {
  if (early() || !picked.value) return
  api().siteShare(props.guestId, props.prompt.id, picked.value, audio.value && !!audioLabel.value)
}
function setTab(id) {
  tab.value = id
  picked.value = ''
}
</script>

<template>
  <div v-if="!prompt.screen" class="sp-card" role="dialog" :aria-label="wants" data-test="site-prompt" @mousedown.stop @keydown.esc.stop="answer('dismiss')">
    <div class="sp-head">
      <strong class="sp-title" :title="prompt.origin">{{ wants }}</strong>
      <button type="button" class="sp-x" data-test="site-dismiss" :title="t('browser.site.close', 'Close')" :aria-label="t('browser.site.close', 'Close')" @click="answer('dismiss')"><X :size="15" /></button>
    </div>
    <div v-for="k in prompt.kinds" :key="k" class="sp-kind"><component :is="SITE_ICONS[k]" :size="17" aria-hidden="true" />{{ kindAsk(k) }}</div>
    <p v-if="prompt.agent" class="sp-agent" data-test="site-agent">{{ t('browser.site.agent', 'An agent is driving this page.') }}</p>
    <button type="button" class="sp-btn" data-test="site-allow" @click="answer('allow')">{{ onceToo ? t('browser.site.allow', 'Allow while visiting the site') : t('browser.site.value.allow', 'Allow') }}</button>
    <button v-if="onceToo" type="button" class="sp-btn" data-test="site-once" @click="answer('once')">{{ t('browser.site.once', 'Allow this time') }}</button>
    <button type="button" class="sp-btn" data-test="site-deny" @click="answer('deny')">{{ t('browser.site.never', 'Never allow') }}</button>
  </div>

  <div v-else class="sp-shade" data-test="site-share" @mousedown.stop @keydown.esc.stop="answer('dismiss')">
    <div class="sp-share" role="dialog" :aria-label="shareTitle">
      <strong class="sp-title">{{ shareTitle }}</strong>
      <p class="sp-hint">{{ t('browser.site.share.hint', 'The site will see everything shown there.') }}<template v-if="prompt.agent"> {{ t('browser.site.agent', 'An agent is driving this page.') }}</template></p>
      <div class="sp-tabs" role="tablist">
        <button v-for="x in TABS" :key="x.id" type="button" role="tab" class="sp-tab" :class="{ on: tab === x.id }" :aria-selected="tab === x.id" :data-tab="x.id" @click="setTab(x.id)">{{ x.label }}</button>
      </div>
      <div class="sp-grid" :class="{ list: tab === 'page' }">
        <p v-if="!sources" class="sp-empty">{{ t('browser.site.share.loading', 'Loading…') }}</p>
        <p v-else-if="!shownSources.length" class="sp-empty">{{ t('browser.site.share.none', 'Nothing to share here.') }}</p>
        <button v-for="s in shownSources" :key="s.id" type="button" class="sp-source" :class="{ on: picked === s.id }" :aria-pressed="picked === s.id" :title="s.name" data-test="site-source" @click="picked = s.id">
          <span v-if="tab !== 'page'" class="sp-thumb"><img v-if="s.thumbnail" :src="s.thumbnail" alt="" /></span>
          <span class="sp-name"><img v-if="s.icon" :src="s.icon" alt="" class="sp-icon" />{{ s.name }}<em v-if="s.self">{{ t('browser.site.share.thisTab', '(this tab)') }}</em></span>
        </button>
      </div>
      <div class="sp-foot">
        <label v-if="audioLabel" class="sp-audio"><input v-model="audio" type="checkbox" data-test="site-audio" />{{ audioLabel }}</label>
        <span class="sp-gap" />
        <button type="button" class="sp-btn small" data-test="site-share-cancel" @click="answer('dismiss')">{{ t('browser.site.share.cancel', 'Cancel') }}</button>
        <button type="button" class="sp-btn small primary" data-test="site-share-ok" :disabled="!picked" @click="share">{{ t('browser.site.share.share', 'Share') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sp-card { position: absolute; top: 8px; left: 8px; z-index: 6; box-sizing: border-box; width: min(320px, calc(100% - 16px)); padding: 14px; border: 1px solid var(--border-strong); border-radius: 12px; background: var(--surface-2); color: var(--text-strong); box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35); font-size: 13px; }
.sp-head { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 10px; }
.sp-title { flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 14px; }
.sp-x { display: grid; place-items: center; flex: none; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--text-dim); cursor: pointer; }
.sp-x:hover { background: var(--surface-3); color: var(--text-strong); }
.sp-kind { display: flex; align-items: center; gap: 10px; padding: 4px 0; color: var(--text); }
.sp-agent { margin: 6px 0 0; color: var(--warn); font-size: 12px; }
.sp-btn { display: block; width: 100%; margin-top: 8px; padding: 8px 12px; border: 1px solid var(--border-strong); border-radius: 9px; background: var(--surface-3); color: var(--text-strong); font: inherit; cursor: pointer; }
.sp-kind + .sp-btn { margin-top: 12px; }
.sp-btn:hover:not(:disabled) { border-color: var(--accent); }
.sp-btn:disabled { opacity: 0.5; cursor: default; }
.sp-btn.small { display: inline-block; flex: none; width: auto; margin: 0; }
.sp-btn.primary { border-color: var(--accent); background: var(--accent); color: var(--chrome); }
.sp-shade { position: absolute; inset: 0; z-index: 6; display: flex; align-items: center; justify-content: center; padding: 10px; background: rgba(0, 0, 0, 0.45); }
.sp-share { display: flex; flex-direction: column; box-sizing: border-box; width: min(680px, 100%); max-height: 100%; padding: 16px; border: 1px solid var(--border-strong); border-radius: 12px; background: var(--surface-2); color: var(--text-strong); font-size: 13px; }
.sp-share .sp-title { flex: none; }
.sp-hint { margin: 4px 0 10px; color: var(--text-dim); font-size: 12px; }
.sp-tabs { display: flex; flex: none; gap: 4px; border-bottom: 1px solid var(--border); }
.sp-tab { padding: 7px 12px; border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--text-dim); font: inherit; cursor: pointer; }
.sp-tab.on { border-bottom-color: var(--accent); color: var(--text-strong); }
.sp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); align-content: start; gap: 8px; min-height: 90px; overflow: auto; padding: 10px 2px; }
.sp-grid.list { grid-template-columns: 1fr; gap: 4px; }
.sp-empty { grid-column: 1 / -1; margin: 20px 0; color: var(--text-dim); text-align: center; }
.sp-source { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 7px; border: 2px solid transparent; border-radius: 9px; background: var(--surface-3); color: var(--text); font: inherit; font-size: 12px; text-align: left; cursor: pointer; }
.sp-source:hover { border-color: var(--border-strong); }
.sp-source.on { border-color: var(--accent); }
.sp-thumb { display: grid; place-items: center; height: 88px; overflow: hidden; border-radius: 5px; background: var(--term); }
.sp-thumb img { max-width: 100%; max-height: 100%; }
.sp-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sp-name em { margin-left: 5px; color: var(--text-dim); }
.sp-icon { width: 14px; height: 14px; margin-right: 6px; vertical-align: -2px; }
.sp-foot { display: flex; flex: none; align-items: center; gap: 8px; padding-top: 10px; }
.sp-audio { display: flex; min-width: 0; align-items: center; gap: 7px; color: var(--text); }
.sp-gap { flex: 1; }
.sp-btn:focus-visible, .sp-x:focus-visible, .sp-tab:focus-visible, .sp-source:focus-visible { outline: 1px solid var(--accent); outline-offset: 1px; }
</style>
