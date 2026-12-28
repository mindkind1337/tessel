// The see-through window inside terminals (webglGlass.js): what programs colour
// themselves (a diff's red, a highlighted line) fades with the pin's slider,
// drawn by xterm's WebGL renderer as rectangles under the text; with xterm's
// insides not as expected, nothing is changed.
import { describe, it, expect, vi } from 'vitest'
import { glass } from '../windowGlass'
import { fadedRectangle, patchWebglBackgrounds, cellFade } from '../webglGlass'

describe('fadedRectangle', () => {
  it('solid: unchanged', () => {
    expect(fadedRectangle(0.8, 0.1, 0.1, 1, 1)).toEqual([0.8, 0.1, 0.1, 1])
  })
  it('a quarter: the square root on the premultiplied, alpha-blended canvas gives a coverage of exactly 25%', () => {
    const [r, g, b, a] = fadedRectangle(0.8, 0.2, 0.4, 1, 0.25)
    expect(a).toBeCloseTo(0.5)
    expect([r, g, b].map((v) => +v.toFixed(3))).toEqual([0.4, 0.1, 0.2])
    // What the blend leaves on the canvas: colour * alpha, coverage alpha * alpha.
    expect(a * a).toBeCloseTo(0.25)
    expect(r * a).toBeCloseTo(0.8 * 0.25)
  })
})

describe('patchWebglBackgrounds', () => {
  class FakeRectangleRenderer {
    // The addon's signature: (array, offset, x1, y1, w, h, r, g, b, a).
    _addRectangle(array, offset, x1, y1, w, h, r, g, b, a) {
      array.push([r, g, b, a])
    }
  }
  const addonWith = (rect) => ({ _renderer: { _rectangleRenderer: { value: rect } } })

  it('an addon not shaped as expected (another xterm): nothing changed', () => {
    expect(patchWebglBackgrounds(null)).toBe(false)
    expect(patchWebglBackgrounds({ _renderer: {} })).toBe(false)
    expect(patchWebglBackgrounds(addonWith({ _addRectangle: (a, b) => a + b }))).toBe(false)
  })

  it('the cell backgrounds follow the slider in a see-through window, solid otherwise', () => {
    const rect = new FakeRectangleRenderer()
    expect(patchWebglBackgrounds(addonWith(rect))).toBe(true)
    const drawn = []
    glass.active = true
    glass.alpha = 0.36
    expect(cellFade()).toBe(0.36)
    rect._addRectangle(drawn, 0, 0, 0, 10, 10, 1, 0, 0, 1)
    expect(drawn[0][3]).toBeCloseTo(0.6)
    expect(drawn[0][0]).toBeCloseTo(0.6)
    glass.alpha = 1
    rect._addRectangle(drawn, 0, 0, 0, 10, 10, 1, 0, 0, 1)
    expect(drawn[1]).toEqual([1, 0, 0, 1])
    glass.active = false
    glass.alpha = 0.3
    rect._addRectangle(drawn, 0, 0, 0, 10, 10, 1, 0, 0, 1)
    expect(drawn[2]).toEqual([1, 0, 0, 1])
    // Once only: every renderer of the class shares it.
    const spy = vi.spyOn(FakeRectangleRenderer.prototype, '_addRectangle')
    expect(patchWebglBackgrounds(addonWith(new FakeRectangleRenderer()))).toBe(true)
    expect(spy).not.toHaveBeenCalled()
    glass.alpha = 1
  })
})
