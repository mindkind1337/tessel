// App.vue fitToolbar: what it measures. In a narrow window style.css lets the
// toolbar's left group shrink; with everything shown for the read, the right
// group squeezed it to 0 px and the toolbar never went tight enough (the
// command box then lay over the brand's chips).
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { toolbarFitLevel } from '../toolbarFit'

const app = fs.readFileSync(path.join(__dirname, '..', 'App.vue'), 'utf8')

function fitToolbarSource() {
  const start = app.indexOf('function fitToolbar() {')
  const end = app.slice(start).search(/\r?\n}\r?\n/)
  return app.slice(start, start + end) + '\n}'
}

const box = (width) => ({ getBoundingClientRect: () => ({ width }) })

// A toolbar 640 px wide: 468 px of room; the left group needs 190 px but,
// free to shrink, measures 0 px while the right group shows everything.
function load({ leftNeeds = 190 } = {}) {
  const classes = new Set(['tb-tight-1'])
  const bar = { clientWidth: 640, classList: { remove: (...c) => c.forEach((x) => classes.delete(x)), add: (c) => classes.add(c) } }
  const left = {
    style: { flexShrink: '' },
    getBoundingClientRect: () => ({ width: left.style.flexShrink === '0' ? leftNeeds : 0 }),
    querySelector: () => box(75)
  }
  const right = {
    getBoundingClientRect: () => ({ width: 556 }),
    querySelectorAll: () => [box(224)],
    querySelector: () => box(0)
  }
  const ctx = {
    toolbarEl: { value: bar },
    tbLeftEl: { value: left },
    tbRightEl: { value: right },
    toolbarTight: { value: 1 },
    toolbarFitLevel,
    getComputedStyle: () => ({ paddingLeft: '10px', paddingRight: '150px', gap: '6px' })
  }
  vm.createContext(ctx)
  vm.runInContext(fitToolbarSource(), ctx)
  return { ctx, left, classes }
}

describe('fitting the toolbar: the left group measured whole', () => {
  it('a left group squeezed to 0 px for the read still counts its full width: the toolbar goes to its tightest level', () => {
    const { ctx, left } = load()
    ctx.fitToolbar()
    expect(ctx.toolbarTight.value).toBe(2)
    // Its own style is given back after the read.
    expect(left.style.flexShrink).toBe('')
  })

  it('room enough with the left group whole: the toolbar stays where it is', () => {
    const { ctx } = load({ leftNeeds: 40 })
    ctx.fitToolbar()
    expect(ctx.toolbarTight.value).toBe(1)
  })
})

describe('the right group: what style.css must keep', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8').replace(/\r\n/g, '\n')
  const rule = (selector) => {
    const start = css.indexOf(`\n${selector} {\n`)
    if (start < 0) throw new Error(`style.css changed: ${selector}`)
    return css.slice(start, css.indexOf('\n}', start))
  }

  it('a separator has its room inside its width: fitToolbar counts widths, a margin would be missed', () => {
    expect(rule('.toolbar-sep')).toMatch(/width: 13px;/)
    expect(rule('.toolbar-sep')).not.toContain('margin')
  })

  it('the unread count sits beside the bell, never over it nor over the next button', () => {
    expect(rule('.notif-badge')).not.toContain('position: absolute')
    expect(rule('.notif-wrap .tb-icon.counted')).toMatch(/width: auto;/)
  })
})
