// The see-through window (windowGlass.js): the theme's background colours fade
// to the pin slider's opacity, over whatever theme is on, and come back whole at
// full opacity; text colours are never touched.
import { describe, it, expect, beforeEach } from 'vitest'
import { glass, withAlpha, paintGlass, GLASS_VARS, hexAlpha, glassEditorColours } from '../windowGlass'

describe('the code editor in a see-through window', () => {
  it("#RRGGBB at an opacity, as Monaco takes it; anything else as it is", () => {
    expect(hexAlpha('#121314', 0.4)).toBe('#12131466')
    expect(hexAlpha('#121314', 1)).toBe('#121314ff')
    expect(hexAlpha('#fff', 0.4)).toBe('#fff')
    expect(hexAlpha('rgba(1, 2, 3, 1)', 0.4)).toBe('rgba(1, 2, 3, 1)')
  })

  it('its backgrounds fade, its text and highlights keep their colours', () => {
    const theme = { 'editor.background': '#121314', 'editorGutter.background': '#121314', 'editor.foreground': '#cccccc', 'editor.lineHighlightBackground': '#ffffff0b' }
    glass.active = true
    glass.alpha = 0.4
    expect(glassEditorColours(theme)).toEqual({
      'editor.background': '#12131466',
      'editorGutter.background': '#12131466',
      'editor.foreground': '#cccccc',
      'editor.lineHighlightBackground': '#ffffff0b'
    })
    glass.alpha = 1
    expect(glassEditorColours(theme)).toBe(theme)
    glass.active = false
    glass.alpha = 0.4
    expect(glassEditorColours(theme)).toBe(theme)
    glass.alpha = 1
  })
})

describe('withAlpha', () => {
  it('hex, short hex and rgb colours at an opacity; nothing for what it cannot read', () => {
    expect(withAlpha('#101216', 0.5)).toBe('rgba(16, 18, 22, 0.5)')
    expect(withAlpha(' #fff ', 0.2)).toBe('rgba(255, 255, 255, 0.2)')
    expect(withAlpha('rgb(16, 18, 22)', 0.3)).toBe('rgba(16, 18, 22, 0.3)')
    expect(withAlpha('rgba(16, 18, 22, 1)', 0.4)).toBe('rgba(16, 18, 22, 0.4)')
    expect(withAlpha('var(--x)', 0.5)).toBe(null)
    expect(withAlpha('', 0.5)).toBe(null)
  })
})

describe('paintGlass', () => {
  const root = () => document.documentElement
  const sheet = () => document.getElementById('tessel-glass')
  beforeEach(() => {
    for (const name of GLASS_VARS) root().style.removeProperty(name)
    root().style.setProperty('--chrome', '#101216')
    root().style.setProperty('--term', '#15171c')
    root().style.setProperty('--text', '#d6d9df')
    root().classList.remove('glass')
    if (sheet()) sheet().remove()
    glass.active = true
    glass.alpha = 1
  })

  it('fades the backgrounds only, over the theme, without changing the theme itself', () => {
    glass.alpha = 0.4
    paintGlass()
    expect(root().classList.contains('glass')).toBe(true)
    const css = sheet().textContent
    expect(css).toContain('--chrome: rgba(16, 18, 22, 0.4) !important;')
    expect(css).toContain('--term: rgba(21, 23, 28, 0.4) !important;')
    // Text colours are not faded; the theme's own values stay underneath.
    expect(css).not.toContain('--text')
    expect(root().style.getPropertyValue('--chrome')).toBe('#101216')
    // The code editor's own bars (one colour of their own) fade too.
    expect(css).toContain(':root.glass .ed-titlebar, :root.glass .ed-bar, :root.glass .ed-stack { background: rgba(18, 19, 20, 0.4) !important; }')
  })

  it("Tessel's top bar stays opaque, in the theme's colour: the window behind never shows between its buttons", () => {
    glass.alpha = 0.2
    paintGlass()
    const css = sheet().textContent
    expect(css).toContain(':root.glass .toolbar { background: #101216 !important; }')
    // Everything else under --chrome still fades.
    expect(css).toContain('--chrome: rgba(16, 18, 22, 0.2) !important;')
  })

  it('full opacity, or a window not made see-through: nothing faded', () => {
    glass.alpha = 0.5
    paintGlass()
    glass.alpha = 1
    paintGlass()
    expect(root().classList.contains('glass')).toBe(false)
    expect(sheet().textContent).toBe('')
    glass.active = false
    glass.alpha = 0.3
    paintGlass()
    expect(root().classList.contains('glass')).toBe(false)
  })

  it('another theme: painted again from its colours, not from the faded ones', () => {
    glass.alpha = 0.5
    paintGlass()
    root().style.setProperty('--chrome', '#161917')
    paintGlass()
    expect(sheet().textContent).toContain('--chrome: rgba(22, 25, 23, 0.5) !important;')
    expect(document.querySelectorAll('#tessel-glass')).toHaveLength(1)
  })
})
