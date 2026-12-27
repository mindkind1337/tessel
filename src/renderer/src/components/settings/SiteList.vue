<script setup>
// Settings > Browser: every site that was answered, and Forget.
import { ref, onMounted } from 'vue'
import { t } from '../../i18n'
import { kindName, valueName, hostName } from '../../browser/siteText'

const sites = ref([])
const api = () => window.shellApi && window.shellApi.browser
async function read() {
  try {
    sites.value = (api() && typeof api().siteList === 'function' && (await api().siteList())) || []
  } catch {
    sites.value = []
  }
}
const line = (kinds) =>
  Object.entries(kinds)
    .map(([k, v]) => t('settings.browser.siteLine', '{{what}}: {{value}}', { what: kindName(k), value: valueName(v) }))
    .join(' · ')
async function forget(origin) {
  await api().siteForget(origin)
  await read()
}
onMounted(read)
defineExpose({ read })
</script>

<template>
  <div class="set-card" data-test="settings-sites">
    <div v-if="!sites.length" class="set-row"><div class="set-label"><span class="set-hint">{{ t('settings.browser.sitesNone', 'No site has asked yet. A site that wants your microphone, camera, location or notifications asks in its page, and your answer shows here.') }}</span></div></div>
    <div v-for="s in sites" :key="s.origin" class="set-row" data-test="settings-site">
      <div class="set-label">
        {{ hostName(s.origin) }}
        <span class="set-hint">{{ line(s.kinds) }}</span>
      </div>
      <button type="button" class="exit-btn" data-test="settings-site-forget" @click="forget(s.origin)">{{ t('settings.browser.siteForget', 'Forget') }}</button>
    </div>
  </div>
</template>
