// The see-through window (Settings > Accessories, "Transparent window"): the window
// is created transparent (main, at its start) and the pin's slider fades only
// its backgrounds, whatever the theme; the text keeps all its opacity.
// Terminals draw no background of their own then (TerminalPane), their pane does.
import { reactive } from 'vue'

export const glass = reactive({
  // Created see-through (preload, from the window's arguments); a change of the
  // setting waits for the next start.
  active: typeof window !== 'undefined' && !!(window.shellApi && window.shellApi.windowGlassActive),
  // How opaque the backgrounds are: 1 = as the theme paints them.
  alpha: 1
})

// The theme's background colours that fade (style.css, themes.css and the
// palette themes all set these).
export const GLASS_VARS = ['--chrome', '--surface', '--surface-2', '--surface-3', '--term', '--backdrop']

// '#101216', '#123', 'rgb(16, 18, 22)' or 'rgba(...)' -> that colour at this
// opacity; null for a colour it cannot read.
export function withAlpha(color, alpha) {
  const c = String(color || '').trim()
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c)
  if (m) {
    const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1]
    return `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${alpha})` // i18n-ignore
  }
  m = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(c)
  return m ? `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})` : null // i18n-ignore
}

// '#121314' -> '#12131466' at this opacity (the editor's colours: Monaco takes
// #RRGGBBAA); the colour as it is for anything else.
export function hexAlpha(color, alpha) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(color || '').trim())
  if (!m) return color
  const a = Math.round(Math.min(1, Math.max(0, Number(alpha))) * 255)
  return `#${m[1]}${a.toString(16).padStart(2, '0')}` // i18n-ignore
}

// The code editor's backgrounds in its Monaco theme (EditorPane): faded with
// the others; its text, line numbers and highlights keep their colours.
const EDITOR_BACKGROUNDS = [
  'editor.background',
  'editorGutter.background',
  'minimap.background',
  'editorStickyScroll.background',
  'editorStickyScrollGutter.background',
  'breadcrumb.background',
  'editorOverviewRuler.background'
]
export function glassEditorColours(colors) {
  const a = glass.active ? Number(glass.alpha) : 1
  if (!(a < 1)) return colors
  const out = { ...colors }
  for (const key of EDITOR_BACKGROUNDS) if (out[key]) out[key] = hexAlpha(out[key], a)
  return out
}

// The code editor's own bars (style.css .ed-*): one solid colour, VS Code's.
const EDITOR_BARS = '.ed-titlebar, .ed-bar, .ed-stack'
const EDITOR_BAR_COLOR = '#121314'

// Tessel's top bar keeps its theme colour, opaque: through a faded bar the
// icons and words of the window behind showed between its own buttons.
const OPAQUE_BARS = '.toolbar'

// A terminal draws no background of its own in a see-through window
// (TerminalPane): its pane's stands for the three it had, the pane's, xterm's
// viewport's and its WebGL canvas's, each at the slider's opacity. So it looks
// the same, and the slider never has to give the terminals a new theme.
const TERMINAL_PANES = '.pane:not(.editor-pane):not(.browser-pane)'
export function terminalCoverage(alpha) {
  const a = Math.min(1, Math.max(0, Number(alpha)))
  return 1 - (1 - a) ** 3
}

// The chat view over a terminal (TerminalPane .term-transcript) shows its
// pane's background, as the terminal does, and the terminal under it is hidden
// (the pane's term-chat-shown class): through the faded chat, the terminal's
// own text showed under the chat's.
const UNDER_CHAT = ':root.glass .term-transcript { background: transparent !important; } :root.glass .pane.term-chat-shown > .term-host { visibility: hidden; }'

// The opacity glides (the browser animates each background from one opacity to
// the next: cheap, where a style change a frame would restyle the whole page
// each time). Not where a highlight moves with the keyboard (menus, lists,
// tabs); weightless (:where), so anything with a transition of its own keeps it.
const GLIDE = ":where(:root.glass *:not([role='menuitem'], [role='option'], [role='tab'])) { transition: background-color 0.14s ease-out; }"

const STYLE_ID = 'tessel-glass'

// The opacity now, as the style uses it: --glass-a for the backgrounds,
// --glass-a3 for the terminals'. Only these change while the slider moves (a
// frame of its animation each time), not the theme's colours.
export function applyGlassAlpha(doc = document) {
  const root = doc.documentElement
  const a = glass.active ? Math.min(1, Math.max(0, Number(glass.alpha))) : 1
  // The class only when it changes: re-setting it still rewrites the attribute,
  // and the built-in browser watches its pages' ancestors' classes (pageHost.js:
  // it measures them again, a whole style and layout each time).
  if (!(a < 1)) {
    if (root.classList.contains('glass')) root.classList.remove('glass')
    return
  }
  const el = doc.getElementById(STYLE_ID)
  if (!el || !el.textContent) {
    paintGlass(doc)
    return
  }
  root.style.setProperty('--glass-a', String(Math.round(a * 1000) / 1000))
  root.style.setProperty('--glass-a3', String(Math.round(terminalCoverage(a) * 1000) / 1000))
  if (!root.classList.contains('glass')) root.classList.add('glass')
}

// Paints the backgrounds over the current theme's colours, at --glass-a; call
// it again after a theme change. One style element with !important rules, so
// the theme's own variables (inline ones of a palette theme too) stay as they
// are underneath and come back whole at full opacity.
export function paintGlass(doc = document) {
  const root = doc.documentElement
  let el = doc.getElementById(STYLE_ID)
  // Read the theme's own colours, not the faded ones.
  root.classList.remove('glass')
  const cs = doc.defaultView.getComputedStyle(root)
  const decls = []
  for (const name of GLASS_VARS) {
    const value = withAlpha(cs.getPropertyValue(name), 'var(--glass-a)')
    if (value) decls.push(`${name}: ${value} !important;`) // i18n-ignore
  }
  if (!el) {
    el = doc.createElement('style')
    el.id = STYLE_ID
    doc.head.appendChild(el)
  }
  const chrome = cs.getPropertyValue('--chrome').trim()
  const solid = chrome ? ` :root.glass ${OPAQUE_BARS} { background: ${chrome} !important; }` : '' // i18n-ignore
  const term = withAlpha(cs.getPropertyValue('--term'), 'var(--glass-a3)')
  const panes = term ? ` :root.glass ${TERMINAL_PANES} { background: ${term} !important; }` : '' // i18n-ignore
  const bars = EDITOR_BARS.split(', ').map((s) => `:root.glass ${s}`).join(', ') // i18n-ignore
  el.textContent = `:root.glass { ${decls.join(' ')} } ${bars} { background: ${withAlpha(EDITOR_BAR_COLOR, 'var(--glass-a)')} !important; }${solid}${panes} ${UNDER_CHAT} ${GLIDE}` // i18n-ignore
  applyGlassAlpha(doc)
}
