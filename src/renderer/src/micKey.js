// The mic's key (Settings > Voice typing): which one, how it is read from the
// keyboard, and which ones can't be chosen. Written like the other shortcuts:
// 'Ctrl+Shift+M', 'F8', '' for none.
import { ref } from 'vue'
import { shortcutGroups, chordsOf } from './helpShortcuts'
import { alertPeakGain, playNotes } from './notificationsStore'

// The settings are waiting for a new key: the one there is stays quiet.
export const micKeyChoosing = ref(false)
// Windows refused it outside Tessel (another program has it).
export const micKeyRefused = ref(false)

// Heard when the key is pressed in another program, where the mic button
// can't be seen: up = listening, down = closed.
export function playMicSound(open) {
  playNotes(open ? [[660, 0, 0.1], [990, 0.09, 0.14]] : [[660, 0, 0.1], [440, 0.09, 0.14]], alertPeakGain(70))
}

const NAMED = ['Space', 'Pause', 'ScrollLock', 'Home', 'End', 'PageUp', 'PageDown']
// Kept by Windows, the browser panes or the file explorer (not in the help).
const ALSO_TAKEN = ['F2', 'F5', 'F12', 'Alt+F4', 'Alt+Space', 'Ctrl+Shift+I', 'Ctrl+Shift+L', 'Ctrl+F5']

// A pressed key as a shortcut's name; null while only Ctrl, Shift... are down
// or for a key that can't be one.
export function chordOf(e) {
  if (!e || e.metaKey) return null
  const code = String(e.code || '')
  const key = String(e.key || '')
  let k = null
  if (/^F([1-9]|1\d|2[0-4])$/.test(key)) k = key
  else if (/^[a-z]$/i.test(key)) k = key.toUpperCase()
  else if (/^Key[A-Z]$/.test(code)) k = code.slice(3)
  else if (/^Digit\d$/.test(code)) k = code.slice(5)
  else if (/^Numpad\d$/.test(code) || NAMED.includes(code)) k = code
  if (!k) return null
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+')
}

export function isMicKey(e, chord) {
  return !!chord && chordOf(e) === chord
}

// Why a key can't be the mic's: 'typing' (it writes, or the terminal needs
// it), 'taken' (Tessel uses it already), null when it can. now: the mic's
// key as it is, in the help's list too.
export function micKeyProblem(chord, now = '') {
  const parts = String(chord).split('+')
  const key = parts.pop()
  const ctrl = parts.includes('Ctrl')
  const alt = parts.includes('Alt')
  // End, Home and the page keys move the cursor: allowed when you choose one.
  const alone = /^F\d+$/.test(key) || ['Pause', 'ScrollLock', 'Home', 'End', 'PageUp', 'PageDown'].includes(key)
  // Ctrl+Alt is AltGr on many keyboards: it writes characters.
  if (!alone && (ctrl && alt ? true : !(alt || (ctrl && parts.includes('Shift'))))) return 'typing'
  if (chord === now) return null
  const taken = shortcutGroups().flatMap((g) => g.rows.flatMap(([keys]) => keys.split(' / ')))
  return taken.includes(chord) || ALSO_TAKEN.includes(chord) ? 'taken' : null
}

// As printed on the keyboard, in the interface's language: 'Ctrl+Maj+M'.
export function micKeyText(chord) {
  return chord ? chordsOf(chord)[0].join('+') : ''
}
