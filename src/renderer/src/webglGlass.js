// The see-through window (windowGlass.js) for what programs colour themselves
// in a terminal: a diff's red and green, a highlighted line, a status bar.
// xterm's WebGL renderer paints those cell backgrounds as solid rectangles
// (RectangleRenderer._addRectangle, always alpha 1), in a pass before the text.
// Here the rectangles follow glass.alpha, so they fade with the theme's
// background while the text drawn over them stays whole.
//
// It reaches into the addon's private parts (addon-webgl 0.18): when they are
// not as expected (another version), nothing is changed.
import { glass } from './windowGlass'

let patched = false

// How opaque the cell backgrounds are now (1 = solid).
export function cellFade() {
  return glass.active ? Math.min(1, Math.max(0, Number(glass.alpha))) : 1
}

// Rectangle colour for a coverage of k on xterm's canvas: it is premultiplied
// and blended with SRC_ALPHA, which multiplies by alpha once more, so the
// square root keeps the colour and gives a coverage of exactly k.
export function fadedRectangle(r, g, b, a, k) {
  if (!(k < 1)) return [r, g, b, a]
  const s = Math.sqrt(Math.max(0, k * a))
  return [r * s, g * s, b * s, s]
}

// addon: a loaded WebglAddon. -> true when its rectangles follow glass.alpha.
export function patchWebglBackgrounds(addon) {
  if (patched) return true
  const holder = addon && addon._renderer && addon._renderer._rectangleRenderer
  const rect = holder && holder.value
  const proto = rect && Object.getPrototypeOf(rect)
  if (!proto || typeof proto._addRectangle !== 'function' || proto._addRectangle.length !== 10) return false
  const original = proto._addRectangle
  proto._addRectangle = function (array, offset, x1, y1, w, h, r, g, b, a) {
    const [fr, fg, fb, fa] = fadedRectangle(r, g, b, a, cellFade())
    return original.call(this, array, offset, x1, y1, w, h, fr, fg, fb, fa)
  }
  patched = true
  return true
}
