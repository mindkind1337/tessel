<script setup>
// The address bar's site button, as in Chrome: what this site may use, each
// changed at once, with a badge while it records and Stop.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { Globe, MicOff, SlidersHorizontal } from 'lucide-vue-next'
import { t } from '../i18n'
import { SITE_ICONS, SITE_KINDS, MAIN_KINDS, kindName, valueName, inUseText, hostName } from '../browser/siteText'

const props = defineProps({ guestId: { type: Number, default: null }, state: { type: Object, default: null } })
const emit = defineEmits(['reload'])
const api = () => window.shellApi && window.shellApi.browser
const root = ref(null)
const open = ref(false)
const changed = ref(false)
const site = computed(() => (props.state && props.state.origin ? props.state : null))
const inUse = computed(() => (site.value ? site.value.inUse : []))
const blocked = computed(() => (site.value ? site.value.blocked : []))
const rows = computed(() => SITE_KINDS.filter((k) => MAIN_KINDS.includes(k) || site.value.kinds[k] !== 'ask' || blocked.value.includes(k)))
const VALUES = ['ask', 'allow', 'deny']
const label = computed(() => (blocked.value.length && !inUse.value.length ? t('browser.site.blockedHere', 'Blocked on this page: {{what}}', { what: blocked.value.map(kindName).join(', ') }) : t('browser.site.info', 'What this site may use')))

const outside = (e) => {
  if (!root.value || !root.value.contains(e.target)) open.value = false
}
onMounted(() => document.addEventListener('pointerdown', outside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside))
function toggle() {
  open.value = !open.value
  changed.value = false
}
async function set(kind, value) {
  if (site.value.kinds[kind] === value) return
  await api().siteSet(props.guestId, kind, value)
  changed.value = true
}
function reload() {
  open.value = false
  emit('reload')
}
</script>

<template>
  <Globe v-if="!site" :size="15" class="si-globe" aria-hidden="true" />
  <span v-else ref="root" class="si" @click.stop @mousedown.stop @keydown.esc.stop="open = false">
    <button v-if="inUse.length" type="button" class="si-use" data-test="site-in-use" :title="inUseText(inUse)" :aria-expanded="open" @click="toggle">
      <component :is="SITE_ICONS[k]" v-for="k in inUse" :key="k" :size="13" aria-hidden="true" /><span class="si-use-text">{{ inUseText(inUse) }}</span>
    </button>
    <button v-else type="button" class="si-btn" :class="{ blocked: blocked.length }" data-test="site-info" :title="label" :aria-label="label" :aria-expanded="open" @click="toggle">
      <MicOff v-if="blocked.includes('microphone')" :size="15" /><component :is="SITE_ICONS[blocked[0]]" v-else-if="blocked.length" :size="15" /><SlidersHorizontal v-else :size="14" />
    </button>
    <div v-if="open" class="si-pop" role="dialog" :aria-label="t('browser.site.info', 'What this site may use')" data-test="site-popover">
      <strong class="si-host" :title="site.origin">{{ hostName(site.origin) }}</strong>
      <div v-if="inUse.length" class="si-live"><span>{{ inUseText(inUse) }}</span><button type="button" class="si-stop" data-test="site-stop" @click="api().siteStopCapture(guestId)">{{ t('browser.site.stop', 'Stop') }}</button></div>
      <div v-for="k in rows" :key="k" class="si-row" :data-kind="k">
        <component :is="SITE_ICONS[k]" :size="15" aria-hidden="true" />
        <span class="si-name">{{ kindName(k) }}<small v-if="site.kinds[k] === 'ask' && site.once.includes(k)">{{ t('browser.site.thisTime', 'allowed this time') }}</small></span>
        <span class="si-seg" role="group" :aria-label="kindName(k)">
          <button v-for="v in VALUES" :key="v" type="button" :class="{ on: site.kinds[k] === v, no: v === 'deny' }" :aria-pressed="site.kinds[k] === v" :data-value="v" @click="set(k, v)">{{ valueName(v) }}</button>
        </span>
      </div>
      <div v-if="changed" class="si-live"><span>{{ t('browser.site.reloadHint', 'Reload the page to apply it.') }}</span><button type="button" class="si-stop" data-test="site-reload" @click="reload">{{ t('browser.nav.reload', 'Reload') }}</button></div>
    </div>
  </span>
</template>

<style scoped>
.si-globe { flex: 0 0 auto; color: var(--text-dim); }
.si { position: relative; display: inline-flex; flex: 0 0 auto; margin-left: -5px; cursor: default; }
.si-btn { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--text-dim); cursor: pointer; }
.si-btn:hover { background: var(--surface-3); color: var(--text-strong); }
.si-btn.blocked { color: var(--danger); }
.si-use { display: inline-flex; align-items: center; gap: 5px; height: 20px; padding: 0 8px; border: 0; border-radius: 10px; background: var(--danger); color: #fff; font: inherit; font-size: 11px; font-weight: 600; white-space: nowrap; cursor: pointer; }
.si-pop { position: absolute; top: calc(100% + 9px); left: -6px; z-index: 40; box-sizing: border-box; width: min(370px, 86vw); padding: 12px; border: 1px solid var(--border-strong); border-radius: 10px; background: var(--surface-2); color: var(--text); box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35); font-size: 12.5px; }
.si-host { display: block; margin-bottom: 8px; color: var(--text-strong); font-size: 13px; overflow-wrap: anywhere; }
.si-row { display: flex; align-items: center; gap: 9px; padding: 5px 0; }
.si-name { flex: 1; min-width: 0; }
.si-name small { display: block; color: var(--text-dim); font-size: 11px; }
.si-seg { display: inline-flex; flex: none; overflow: hidden; border: 1px solid var(--border-strong); border-radius: 7px; }
.si-seg button { padding: 3px 8px; border: 0; background: transparent; color: var(--text-dim); font: inherit; font-size: 11.5px; cursor: pointer; }
.si-seg button:hover { color: var(--text-strong); }
.si-seg button.on { background: color-mix(in srgb, var(--accent) 22%, transparent); color: var(--accent); }
.si-seg button.on.no { background: color-mix(in srgb, var(--danger) 22%, transparent); color: var(--danger); }
.si-live { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 4px 0; color: var(--text-strong); }
.si-stop { flex: none; padding: 3px 10px; border: 0; border-radius: 9px; background: var(--accent); color: var(--chrome); font: inherit; font-size: 11.5px; cursor: pointer; }
.si button:focus-visible { outline: 1px solid var(--accent); outline-offset: 1px; }
@container (max-width: 360px) {
  .si-use-text { display: none; }
}
</style>
