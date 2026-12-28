// The mic's key (micKey.js, Settings > Voice typing): reading a pressed key,
// the ones that can't be chosen, choosing one in the settings, and the places
// that must let it through to the window.
import { describe, it, expect, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { mount } from '@vue/test-utils'
import { chordOf, isMicKey, micKeyProblem, micKeyText, micKeyChoosing, micKeyRefused } from '../micKey'
import { settings, loadSettings, DEFAULT_SETTINGS } from '../settings'
import { shortcutGroups } from '../helpShortcuts'
import { acceleratorOf, createMicShortcut } from '../../../main/micShortcut'
import SettingsVoice from '../components/settings/SettingsVoice.vue'
import { SETTINGS_SHELL } from '../components/settings/settingsShell'
import { setMessages } from '../i18n'
import frApp from '../i18n/locales/fr/app.json'

const key = (k, code, mods = '') => ({ key: k, code, ctrlKey: mods.includes('c'), shiftKey: mods.includes('s'), altKey: mods.includes('a'), metaKey: mods.includes('m') })
const provided = { [SETTINGS_SHELL]: { shown: () => true, emit() {}, refreshSearch() {} } }
const source = (f) => readFileSync(join(__dirname, '..', f), 'utf8')

window.shellApi = {}
afterEach(() => {
  settings.micKey = DEFAULT_SETTINGS.micKey
  settings.micKeyEverywhere = DEFAULT_SETTINGS.micKeyEverywhere
  document.body.innerHTML = ''
})

describe('the mic key', () => {
  it('names a pressed key as the shortcuts are written', () => {
    expect(chordOf(key('M', 'KeyM', 'cs'))).toBe('Ctrl+Shift+M')
    expect(chordOf(key('F8', 'F8'))).toBe('F8')
    expect(chordOf(key('End', 'End'))).toBe('End')
    expect(chordOf(key('!', 'Digit1', 'as'))).toBe('Alt+Shift+1')
    expect(chordOf(key('A', 'KeyQ', 'cs'))).toBe('Ctrl+Shift+A') // AZERTY: the letter printed
    expect(chordOf(key('Shift', 'ShiftLeft', 's'))).toBe(null)
    expect(chordOf(key('m', 'KeyM', 'm'))).toBe(null)
  })
  it('matches that key only, and nothing when there is none', () => {
    expect(isMicKey(key('M', 'KeyM', 'cs'), 'Ctrl+Shift+M')).toBe(true)
    expect(isMicKey(key('m', 'KeyM', 'c'), 'Ctrl+Shift+M')).toBe(false)
    expect(isMicKey(key('Enter', 'Enter'), 'Ctrl+Shift+M')).toBe(false)
    expect(isMicKey(key('Shift', 'ShiftLeft', 's'), '')).toBe(false)
  })
  it('refuses keys that write and keys Tessel uses; the default is free', () => {
    for (const k of ['M', 'Shift+M', 'Ctrl+M', 'Ctrl+C', 'Space', 'Ctrl+Alt+E']) expect(micKeyProblem(k)).toBe('typing')
    for (const k of ['Ctrl+Shift+W', 'F1', 'F7', 'Alt+A', 'F5', 'Ctrl+Shift+V']) expect(micKeyProblem(k)).toBe('taken')
    for (const k of ['F8', 'F13', 'Alt+M', 'Pause', 'End', 'Ctrl+Shift+Y']) expect(micKeyProblem(k)).toBe(null)
    expect(micKeyProblem(DEFAULT_SETTINGS.micKey, settings.micKey)).toBe(null)
    settings.micKey = ''
    expect(micKeyProblem(DEFAULT_SETTINGS.micKey)).toBe(null)
  })
  it('is kept in the settings; a broken one is ignored', () => {
    loadSettings({ micKey: 'Alt+M' })
    expect(settings.micKey).toBe('Alt+M')
    loadSettings({ micKey: 'rm -rf' })
    expect(settings.micKey).toBe('Alt+M')
    loadSettings({ micKey: '' })
    expect(settings.micKey).toBe('')
  })
  it('the help shows the key chosen, and no line when there is none', () => {
    const line = () => shortcutGroups().flatMap((g) => g.rows).find(([, text]) => text.includes('mic'))
    settings.micKey = 'F8'
    expect(line()[0]).toBe('F8')
    expect(micKeyText('Ctrl+Shift+M')).toBe('Ctrl+Shift+M')
    settings.micKey = ''
    expect(line()).toBeUndefined()
  })
  it('is named as on a French keyboard', () => {
    setMessages('fr', frApp)
    expect(micKeyText('Ctrl+Shift+M')).toBe('Ctrl+Maj+M')
    expect(shortcutGroups().flatMap((g) => g.rows).some(([, text]) => text.includes('Le micro du panneau actif'))).toBe(true)
    setMessages('en', {})
  })
  it('the terminal, the editor and the window know it', () => {
    for (const f of ['components/TerminalPane.vue', 'components/EditorPane.vue']) expect(source(f)).toContain('isMicKey(e, settings.micKey)) return true')
    const app = source('App.vue')
    expect(app.indexOf('isMicKey(e, settings.micKey)')).toBeLessThan(app.indexOf('!opts.fromEditor && typingInField(e)'))
  })
})

describe('choosing it (Settings > Voice typing)', () => {
  const open = () => mount(SettingsVoice, { attachTo: document.body, global: { provide: provided } })
  const press = (w, k, code, mods = '') => w.find('[data-test="mic-key"]').trigger('keydown', key(k, code, mods))
  it('a click, then the key; a refused one says why and waits for another', async () => {
    const w = open()
    const button = w.find('[data-test="mic-key"]')
    expect(button.text()).toBe('Ctrl+Shift+M')
    await press(w, 'F8', 'F8') // not choosing yet
    expect(settings.micKey).toBe('Ctrl+Shift+M')
    await button.trigger('click')
    expect(button.text()).toContain('Press a key')
    await press(w, 'W', 'KeyW', 'cs')
    expect(w.find('[role="alert"]').text()).toContain('Ctrl+Shift+W')
    await press(w, 'F8', 'F8')
    expect(settings.micKey).toBe('F8')
    expect(button.text()).toBe('F8')
    expect(w.find('[role="alert"]').exists()).toBe(false)
    await w.find('[data-test="mic-key-default"]').trigger('click')
    expect(settings.micKey).toBe('Ctrl+Shift+M')
    w.unmount()
  })
  it('Escape keeps the key and stays in the settings, Backspace removes it', async () => {
    const w = open()
    let out = 0
    const count = () => out++
    window.addEventListener('keydown', count)
    await w.find('[data-test="mic-key"]').trigger('click')
    await press(w, 'Escape', 'Escape')
    expect(settings.micKey).toBe('Ctrl+Shift+M')
    await w.find('[data-test="mic-key"]').trigger('click')
    await press(w, 'Backspace', 'Backspace')
    expect(settings.micKey).toBe('')
    expect(w.find('[data-test="mic-key"]').text()).toBe('None')
    expect(out).toBe(0)
    window.removeEventListener('keydown', count)
    w.unmount()
  })
  it('everywhere: off until asked, says when Windows refused the key or a restart is needed; choosing keeps it quiet', async () => {
    expect(DEFAULT_SETTINGS.micKeyEverywhere).toBe(false)
    let w = open()
    expect(w.text()).not.toContain('Restart Tessel once')
    await w.find('[data-test="mic-key-everywhere"]').setValue(true)
    expect(settings.micKeyEverywhere).toBe(true)
    expect(w.text()).toContain('Restart Tessel once')
    w.unmount()
    window.shellApi = { setMicKey: async () => true }
    micKeyRefused.value = true
    w = open()
    expect(w.text()).toContain('Windows keeps this key')
    await w.find('[data-test="mic-key"]').trigger('click')
    expect(micKeyChoosing.value).toBe(true)
    w.unmount()
    expect(micKeyChoosing.value).toBe(false)
    micKeyRefused.value = false
    window.shellApi = {}
  })
})

describe('the key in every program (micShortcut.js)', () => {
  it("as Electron names it; never a key that would be taken from people's typing", () => {
    expect(['Ctrl+Shift+M', 'F8', 'Alt+Numpad1', 'ScrollLock', 'Shift+F9', 'End'].map(acceleratorOf)).toEqual(['Ctrl+Shift+M', 'F8', 'Alt+num1', 'Scrolllock', 'Shift+F9', 'End'])
    for (const k of ['M', 'Shift+M', 'Ctrl+C', 'Space', 'Pause', '', null, 'Ctrl+Shift+M; x']) expect(acceleratorOf(k)).toBe(null)
  })
  it('holds one key at a time, gives it back, and says when another program has it', () => {
    const globalShortcut = { register: vi.fn(() => true), unregister: vi.fn() }
    const pressed = vi.fn()
    const mic = createMicShortcut({ globalShortcut, pressed })
    expect(mic.set('Ctrl+Shift+M')).toBe(true)
    expect(mic.set('Ctrl+Shift+M')).toBe(true)
    expect(globalShortcut.register.mock.calls).toEqual([['Ctrl+Shift+M', pressed]])
    expect(mic.set('F8')).toBe(true)
    expect(globalShortcut.unregister.mock.calls).toEqual([['Ctrl+Shift+M']])
    expect(mic.set('')).toBe(false)
    expect(globalShortcut.unregister).toHaveBeenLastCalledWith('F8')
    globalShortcut.register.mockReturnValue(false)
    expect(mic.set('F9')).toBe(false)
    globalShortcut.register.mockImplementation(() => {
      throw new TypeError('bad accelerator')
    })
    expect(mic.set('F9')).toBe(false)
    expect(globalShortcut.unregister).toHaveBeenCalledTimes(2)
  })
  it('the main process, the preload and the window are joined', () => {
    const main = readFileSync(join(__dirname, '../../../main/index.js'), 'utf8')
    const preload = readFileSync(join(__dirname, '../../../preload/index.js'), 'utf8')
    expect(main).toContain("ipcMain.handle('mic:key', (event, chord) => fromMainWindow(event) && micShortcut.set(chord))")
    expect(main).toContain("send('mic:pressed')")
    expect(preload).toContain("ipcRenderer.invoke('mic:key', chord)")
    expect(preload).toContain("ipcRenderer.on('mic:pressed', handler)")
    expect(source('App.vue')).toContain('window.shellApi.onMicKey(micKeyAnywhere)')
  })
})
