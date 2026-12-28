// App.vue fitToolbar: what it measures. In a narrow window style.css lets the
// toolbar's left group shrink; with everything shown for the read, the right
// group squeezed it to 0 px and the toolbar never went tight enough (the
// command box then lay over the brand's chips).
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { toolbarFitPlan } from '../toolbarFit'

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
  const bar = { clientWidth: 640, dataset: { over: '7' }, classList: { remove: (...c) => c.forEach((x) => classes.delete(x)), add: (c) => classes.add(c) } }
  const left = {
    style: { flexShrink: '' },
    getBoundingClientRect: () => ({ width: left.style.flexShrink === '0' ? leftNeeds : 0 }),
    querySelector: () => box(75)
  }
  const right = {
    getBoundingClientRect: () => ({ width: 556 }),
    querySelectorAll: (selector) => (selector.includes('toolbar-sep') ? [box(13), box(13)] : Array.from({ length: 7 }, () => box(30))),
    querySelector: () => box(0)
  }
  const ctx = {
    toolbarEl: { value: bar },
    tbLeftEl: { value: left },
    tbRightEl: { value: right },
    toolbarTight: { value: 1 },
    toolbarFitPlan,
    getComputedStyle: () => ({ paddingLeft: '10px', paddingRight: '150px', gap: '6px' })
  }
  vm.createContext(ctx)
  vm.runInContext(fitToolbarSource(), ctx)
  return { ctx, left, classes, bar }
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

describe('fitting the toolbar: one button at a time', () => {
  it('only as many of the last secondary buttons as the room asks go under "more" (data-over)', () => {
    // 468 px of room; 40 + (556 - 30 separators) + 60 does not fit; six buttons out: 40 + 364 + 60 = 464.
    const { ctx, bar } = load({ leftNeeds: 40 })
    ctx.fitToolbar()
    expect(bar.dataset.over).toBe('6')
  })

  it('every button shown for the read, whatever was hidden before', () => {
    const { ctx, bar } = load({ leftNeeds: 40 })
    const seen = []
    ctx.tbRightEl.value.getBoundingClientRect = () => (seen.push(bar.dataset.over), { width: 556 })
    ctx.fitToolbar()
    expect(seen).toEqual(['0'])
  })
})

describe('the side panels\' two buttons', () => {
  it('never go under "more" in a narrow window: they are not secondary buttons', () => {
    for (const id of ['left-panel-toggle', 'right-panel-toggle']) {
      const at = app.indexOf(`data-test="${id}"`)
      const open = app.lastIndexOf('<button', at)
      const tag = app.slice(open, at)
      expect(tag).toContain('tb-panel-toggle')
      expect(tag).not.toContain('tb-secondary')
    }
  })
})

describe('the right group: what style.css must keep', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8').replace(/\r\n/g, '\n')
  const rule = (selector) => {
    const start = css.indexOf(`\n${selector} {\n`)
    if (start < 0) throw new Error(`style.css changed: ${selector}`)
    return css.slice(start, css.indexOf('\n}', start))
  }

  it('short of room only the last buttons hide, as many as data-over says; "more" only when one is hidden', () => {
    expect(css).toContain(".toolbar.tb-tight-1[data-over='1'] .tb-secondary:nth-last-child(-n + 1 of .tb-secondary),")
    expect(css).toContain(".toolbar.tb-tight-1[data-over='7'] .tb-secondary:nth-last-child(-n + 7 of .tb-secondary),")
    expect(css).not.toMatch(/\n\.toolbar\.tb-tight-1 \.tb-secondary \{/)
    expect(rule(".toolbar.tb-tight-1:not([data-over='0']) .tb-more,\n.toolbar.tb-tight-2 .tb-more")).toContain('display: inline-flex;')
    expect(rule('.toolbar.tb-tight-2 .tb-secondary')).toContain('display: none !important;')
  })

  it('a separator has its room inside its width: fitToolbar counts widths, a margin would be missed', () => {
    expect(rule('.toolbar-sep')).toMatch(/width: 13px;/)
    expect(rule('.toolbar-sep')).not.toContain('margin')
  })

  it('the unread count sits beside the bell, never over it nor over the next button', () => {
    expect(rule('.notif-badge')).not.toContain('position: absolute')
    expect(rule('.notif-wrap .tb-icon.counted')).toMatch(/width: auto;/)
  })
})
