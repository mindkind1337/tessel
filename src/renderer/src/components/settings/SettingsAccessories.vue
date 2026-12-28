<script setup>
// Settings > Accessories: the window's pin (its opacity, its transparent window,
// click-through's keys) and which buttons the top bar shows.
import { computed } from 'vue'
import { t, intlLocale } from '../../i18n'
import { settings, TOOLBAR_ITEMS, PIN_OPACITY_STEPS } from '../../settings'
import { glass } from '../../windowGlass'
import { PAGES } from './settingsPages'
import { useSettingsShell } from './settingsShell'

const { shown } = useSettingsShell()

const percent = (v) => new Intl.NumberFormat(intlLocale(), { style: 'percent', maximumFractionDigits: 0 }).format(v)
function setOpacity(e) {
  const n = Number(e.target.value)
  if (Number.isFinite(n)) settings.pinOpacity = Math.min(100, Math.max(20, Math.round(n))) / 100
}

// The see-through window is made at the window's start: asked for and not yet in place.
const glassRestart = computed(() => !!settings.glassWindow !== glass.active)

// The top bar's buttons, in its order, by the names they have there.
const BUTTONS = computed(() => {
  const names = {
    usage: t('usage.menu.title', 'Usage'),
    notifications: t('app.notifications.title', 'Notifications'),
    pin: t('app.toolbar.pin', 'Pin above other windows'),
    opacity: t('settings.accessories.buttonOpacity', 'Opacity slider (while pinned)'),
    clickThrough: t('settings.accessories.buttonClickThrough', 'Clicks through Tessel (while pinned)'),
    liveShare: t('liveShare.toolbar.label', 'Live Share'),
    issues: t('app.toolbar.issues', 'Issues'),
    broadcast: t('app.toolbar.broadcast', 'Broadcast'),
    layout: t('app.toolbar.layout', 'Layout'),
    floating: t('app.toolbar.floating', 'Floating terminal'),
    leftPanel: t('settings.accessories.buttonLeftPanel', 'Left sidebar'),
    rightPanel: t('settings.accessories.buttonRightPanel', 'Right sidebar')
  }
  return TOOLBAR_ITEMS.map((id) => ({ id, name: names[id] }))
})
function toggleButton(id) {
  const list = settings.toolbarHidden
  settings.toolbarHidden = list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
}
</script>

<template>
  <section
    id="set-accessories"
    class="set-page"
    data-page="accessories"
    :hidden="!shown('accessories')"
    aria-labelledby="set-accessories-title"
  >
    <header class="set-page-head">
      <h2 id="set-accessories-title">{{ PAGES.accessories.title }}</h2>
      <p class="set-page-desc">{{ PAGES.accessories.desc }}</p>
    </header>
    <div class="set-group">
      <h3 class="set-group-title">{{ t('settings.accessories.pin', 'Pinned window') }}</h3>
      <p class="set-group-desc">{{ t('settings.accessories.pinDesc', 'Keep Tessel in sight over a game or another app, and see through it.') }}</p>
      <div class="set-card">
        <label class="set-row">
          <div class="set-label">
            {{ t('settings.accessories.pinOn', 'Pin Tessel above other windows') }}
            <span class="set-hint">{{ t('settings.accessories.pinOnHint', 'The same as the pin of the top bar. Kept for the next launch.') }}</span>
          </div>
          <input v-model="settings.alwaysOnTop" type="checkbox" class="set-switch" data-setting="alwaysOnTop" />
        </label>
        <div class="set-row">
          <label class="set-label" for="settings-pin-opacity">
            {{ t('settings.accessories.opacity', 'Opacity while pinned') }}
            <span class="set-hint">{{ t('settings.accessories.opacityHint', 'Not pinned, Tessel is always opaque.') }}</span>
          </label>
          <div class="set-inline">
            <input
              id="settings-pin-opacity"
              class="set-range"
              type="range"
              min="20"
              max="100"
              step="5"
              :value="Math.round(settings.pinOpacity * 100)"
              @input="setOpacity"
            />
            <output class="set-range-value" for="settings-pin-opacity">{{ percent(settings.pinOpacity) }}</output>
          </div>
        </div>
        <div class="set-row">
          <div id="settings-pin-step-label" class="set-label">
            {{ t('settings.accessories.step', 'Opacity step') }}
            <span class="set-hint">{{ t('settings.accessories.stepHint', 'How much each turn of Ctrl+wheel, or each shortcut, changes it.') }}</span>
          </div>
          <div class="launch-seg set-seg" role="group" aria-labelledby="settings-pin-step-label">
            <button
              v-for="step in PIN_OPACITY_STEPS"
              :key="step"
              type="button"
              class="launch-seg-btn"
              :class="{ on: settings.pinOpacityStep === step }"
              :aria-pressed="settings.pinOpacityStep === step"
              :data-test="'pin-step-' + step"
              @click="settings.pinOpacityStep = step"
            >
              {{ percent(step / 100) }}
            </button>
          </div>
        </div>
        <label class="set-row" data-test="glass-window">
          <div class="set-label">
            {{ t('settings.accessories.glassWindow', 'Transparent window: the text stays sharp') }}
            <span class="set-hint">{{ t('settings.accessories.glassWindowHint', "The opacity fades only the backgrounds; the terminals' text keeps all of its own. Takes effect when Tessel starts again.") }}</span>
            <span v-if="glassRestart" class="set-hint" data-test="glass-restart">{{ t('settings.accessories.glassWindowRestart', 'Restart Tessel to apply it.') }}</span>
          </div>
          <input v-model="settings.glassWindow" type="checkbox" class="set-switch" />
        </label>
        <label class="set-row">
          <div class="set-label">
            {{ t('settings.accessories.keys', 'Shortcuts while clicks pass through') }}
            <span class="set-hint">{{ t('settings.accessories.keysHint', 'Ctrl+-, Ctrl++, Ctrl+0 and Ctrl+wheel set the opacity from any window. Off, the game underneath keeps these keys.') }}</span>
          </div>
          <input v-model="settings.clickThroughKeys" type="checkbox" class="set-switch" data-setting="clickThroughKeys" />
        </label>
      </div>
    </div>
    <div class="set-group">
      <h3 class="set-group-title">{{ t('settings.accessories.buttons', 'Buttons of the top bar') }}</h3>
      <p class="set-group-desc">{{ t('settings.accessories.buttonsDesc', 'Hide the ones you do not use. Their keyboard shortcuts still work.') }}</p>
      <div class="set-card">
        <label v-for="b in BUTTONS" :key="b.id" class="set-row">
          <div class="set-label">{{ b.name }}</div>
          <input
            type="checkbox"
            class="set-switch"
            :data-toolbar-item="b.id"
            :checked="!settings.toolbarHidden.includes(b.id)"
            @change="toggleButton(b.id)"
          />
        </label>
        <div class="set-row set-foot">
          <div class="set-label">
            <span class="set-hint">{{ t('settings.accessories.buttonsNote', 'New terminal and Settings always stay.') }}</span>
          </div>
          <button class="exit-btn" type="button" data-test="toolbar-show-all" :disabled="!settings.toolbarHidden.length" @click="settings.toolbarHidden = []">
            {{ t('settings.accessories.showAll', 'Show all') }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
