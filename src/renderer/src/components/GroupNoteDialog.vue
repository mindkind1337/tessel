<script setup>
// The instruction of a group of panes (App.vue editGroupNote): written once
// by the user, given by Tessel to each agent of the group. Ctrl+Enter saves,
// Esc cancels; an empty one removes it.
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { t } from '../i18n'
import { GROUP_NOTE_MAX } from '../paneViews'

const props = defineProps({
  // The group's name.
  name: { type: String, required: true },
  note: { type: String, default: '' },
  // How many agents are in the group now.
  agents: { type: Number, default: 0 }
})
const emit = defineEmits(['save', 'cancel'])
const text = ref(props.note)
const title = computed(() => t('app.paneGroups.noteTitle', 'Instruction of the group “{{name}}”', { name: props.name }))
const who = computed(() =>
  props.agents === 1
    ? t('app.paneGroups.noteAgentsOne', '1 agent will get it now.')
    : props.agents
      ? t('app.paneGroups.noteAgents', '{{count}} agents will get it now.', { count: props.agents })
      : t('app.paneGroups.noteAgentsNone', 'No agent in this group for now.')
)
const inputEl = ref(null)
const dialog = ref(null)
let previousFocus = null

onMounted(() => {
  previousFocus = document.activeElement
  inputEl.value?.focus()
})
onUnmounted(() => {
  if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
})

function trapTab(event) {
  const items = [...(dialog.value?.querySelectorAll('button:not(:disabled), textarea') || [])]
  const first = items[0]
  const last = items.at(-1)
  if (!first) return
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
</script>

<template>
  <div class="help-backdrop confirm-backdrop" @pointerdown.self="emit('cancel')">
    <div
      ref="dialog"
      class="help-card confirm-card group-note-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-note-title"
      aria-describedby="group-note-text"
      data-test="group-note-dialog"
      @focusin.stop
      @keydown.stop
      @keydown.escape.prevent="emit('cancel')"
      @keydown.tab="trapTab"
      @keydown.ctrl.enter.prevent="emit('save', text)"
    >
      <h2 id="group-note-title" class="confirm-title">{{ title }}</h2>
      <p id="group-note-text" class="confirm-text">
        {{ t('app.paneGroups.noteText', 'Write it once: Tessel gives it to each agent of this group, then to one that joins it or starts a new conversation.') }}
      </p>
      <textarea
        ref="inputEl"
        v-model="text"
        class="group-note-input"
        data-test="group-note-input"
        rows="6"
        spellcheck="true"
        :maxlength="GROUP_NOTE_MAX"
        :aria-label="t('app.paneGroups.noteLabel', 'Instruction for the group’s agents')"
        :placeholder="t('app.paneGroups.notePlaceholder', 'Example: work only on this part of the project, do not touch the rest.')"
      ></textarea>
      <p class="confirm-text group-note-count" data-test="group-note-agents">
        {{ who }}
      </p>
      <div class="confirm-actions">
        <button class="confirm-btn" data-test="group-note-cancel" @click="emit('cancel')">{{ t('app.confirm.cancel', 'Cancel') }}</button>
        <button v-if="note" class="confirm-btn" data-test="group-note-clear" @click="emit('save', '')">{{ t('app.paneGroups.noteClear', 'Remove the instruction') }}</button>
        <button class="confirm-btn primary" data-test="group-note-save" :disabled="!text.trim() && !note" @click="emit('save', text)">
          {{ t('app.paneGroups.noteSave', 'Save and give it') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.group-note-card {
  width: min(520px, 100%);
}
.group-note-input {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: 110px;
  max-height: 50vh;
  margin-top: 12px;
  padding: 8px 10px;
  border: 1px solid var(--border-strong);
  border-radius: 7px;
  background: var(--surface);
  color: var(--text-strong);
  font: inherit;
  font-size: 13px;
  line-height: 1.45;
  resize: vertical;
  outline: none;
}
.group-note-input:focus {
  border-color: var(--accent);
}
.group-note-count {
  margin-top: 8px;
}
</style>
