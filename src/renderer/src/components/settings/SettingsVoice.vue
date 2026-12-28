<script setup>
// Settings > Voice typing: Windows dictation in the panes, and the key that
// turns a pane's mic on or off.
import { ref, onMounted, onBeforeUnmount } from 'vue'
import ThemedSelect from '../ui/ThemedSelect.vue'
import { t } from '../../i18n'
import { settings, DEFAULT_SETTINGS } from '../../settings'
import { chordOf, micKeyProblem, micKeyText, micKeyChoosing as choosing, micKeyRefused } from '../../micKey'
import { PAGES } from './settingsPages'
import { useSettingsShell } from './settingsShell'

const { shown } = useSettingsShell()

// The input languages Windows has, for the dictation language.
const languages = ref([])
onMounted(async () => {
  if (window.shellApi.inputLanguages) {
    try {
      languages.value = (await window.shellApi.inputLanguages()) || []
    } catch {
      languages.value = []
    }
  }
})

// Choosing the mic's key: a click, then the key itself. Escape keeps the one
// there was, Backspace means none.
const problem = ref('')
const everywhereReady = !!window.shellApi.setMicKey
onBeforeUnmount(() => (choosing.value = false))
function choose() {
  problem.value = ''
  choosing.value = !choosing.value
}
function onChoiceKey(e) {
  if (!choosing.value) return
  e.preventDefault()
  e.stopPropagation()
  if (e.key === 'Escape') {
    choosing.value = false
    return
  }
  if (e.key === 'Backspace' || e.key === 'Delete') return setMicKey('')
  const chord = chordOf(e)
  if (!chord) return
  const why = micKeyProblem(chord, settings.micKey)
  if (!why) return setMicKey(chord)
  problem.value =
    why === 'taken'
      ? t('settings.voice.micKeyTaken', '{{key}} already does something else. Press another key.', { key: micKeyText(chord) })
      : t('settings.voice.micKeyTyping', '{{key}} is needed to type. Add Ctrl+Shift or Alt, or press a function key such as F8.', { key: micKeyText(chord) })
}
function setMicKey(chord) {
  settings.micKey = chord
  problem.value = ''
  choosing.value = false
}
</script>

<template>
  <section
    id="set-voice"
    class="set-page"
    data-page="voice"
    :hidden="!shown('voice')"
    aria-labelledby="set-voice-title"
  >
    <header class="set-page-head">
      <h2 id="set-voice-title">{{ PAGES.voice.title }}</h2>
      <p class="set-page-desc">{{ PAGES.voice.desc }}</p>
    </header>
    <div class="set-group">
      <div class="set-card">
        <div class="set-row">
          <label class="set-label" for="settings-language">
            {{ t('settings.voice.language', 'Language') }}
            <span class="set-hint">{{ t('settings.voice.languageHint', 'Windows dictation listens in one language. The mic button switches to this one first. Add languages in Windows Settings, Time & language.') }}</span>
          </label>
          <ThemedSelect
            id="settings-language"
            v-model="settings.voiceTip"
            class="set-select"
            @change="settings.voiceTipChosen = true"
          >
            <option value="">{{ t('settings.voice.currentKeyboard', 'Current keyboard language') }}</option>
            <option v-for="l in languages.filter((x) => x.tip)" :key="l.tip" :value="l.tip">
              {{ l.name }}
            </option>
          </ThemedSelect>
        </div>
        <div class="set-row" data-test="mic-key-row">
          <div class="set-label">
            {{ t('settings.voice.micKey', 'Microphone key') }}
            <span class="set-hint">{{ t('settings.voice.micKeyHint', "Turns the active pane's mic on or off. Click, then press the key you want. Escape cancels, Backspace removes the key.") }}</span>
            <span v-if="problem" class="set-hint set-warn" role="alert">{{ problem }}</span>
          </div>
          <button
            type="button"
            class="exit-btn small"
            data-test="mic-key"
            :aria-label="`${t('settings.voice.micKey', 'Microphone key')}: ${micKeyText(settings.micKey) || t('settings.voice.micKeyNone', 'None')}`"
            :aria-pressed="choosing"
            @click="choose"
            @keydown="onChoiceKey"
            @blur="choosing = false"
          >
            {{ choosing ? t('settings.voice.micKeyPress', 'Press a key…') : micKeyText(settings.micKey) || t('settings.voice.micKeyNone', 'None') }}
          </button>
          <button
            v-if="settings.micKey !== DEFAULT_SETTINGS.micKey"
            type="button"
            class="exit-btn small"
            data-test="mic-key-default"
            @click="setMicKey(DEFAULT_SETTINGS.micKey)"
          >
            {{ t('settings.voice.micKeyDefault', 'Default') }}
          </button>
        </div>
        <label class="set-row">
          <div class="set-label">
            {{ t('settings.voice.micKeyEverywhere', 'Everywhere, games included') }}
            <span class="set-hint">{{ t('settings.voice.micKeyEverywhereHint', 'The key also works while another window is in front, which then no longer gets it. Two short notes say whether the mic opened or closed.') }}</span>
            <span v-if="settings.micKeyEverywhere && !everywhereReady" class="set-hint set-warn">{{ t('settings.voice.micKeyRestart', 'Restart Tessel once to start this.') }}</span>
            <span v-else-if="settings.micKeyEverywhere && micKeyRefused" class="set-hint set-warn" role="alert">{{ t('settings.voice.micKeyRefused', 'Windows keeps this key for another program: it works in Tessel only. Choose another one above.') }}</span>
          </div>
          <input v-model="settings.micKeyEverywhere" type="checkbox" class="set-switch" data-test="mic-key-everywhere" />
        </label>
      </div>
    </div>
  </section>
</template>
