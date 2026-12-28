// The mic's key in every program (Settings > Voice typing): Windows gives it
// to Tessel while another window, a game too, is in front. One key at a time.

// 'Ctrl+Shift+M' as Electron names it; null for a key that can't be shared or
// that would be taken from every program's typing (a letter alone, Shift+A).
export function acceleratorOf(chord) {
  const m = /^(Ctrl\+)?(Alt\+)?(Shift\+)?(F(?:[1-9]|1\d|2[0-4])|[A-Z0-9]|Numpad\d|Space|ScrollLock|Home|End|PageUp|PageDown)$/.exec(typeof chord === 'string' ? chord : '')
  if (!m) return null
  const alone = /^F\d|^(ScrollLock|Home|End|PageUp|PageDown)$/.test(m[4])
  if (!alone && !m[2] && !(m[1] && m[3])) return null
  return chord.replace('Numpad', 'num').replace('ScrollLock', 'Scrolllock')
}

export function createMicShortcut({ globalShortcut, pressed }) {
  let held = null
  function release() {
    if (held) globalShortcut.unregister(held)
    held = null
  }
  // chord: '' for none. -> whether Windows gave it (another program may have
  // it already).
  function set(chord) {
    const accelerator = acceleratorOf(chord)
    if (accelerator && accelerator === held) return true
    release()
    if (!accelerator) return false
    try {
      if (!globalShortcut.register(accelerator, pressed)) return false
    } catch {
      return false
    }
    held = accelerator
    return true
  }
  return { set, release }
}
