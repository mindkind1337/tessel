import { describe, it, expect } from 'vitest'
import { toolbarFitLevel, toolbarFitPlan, TOOLBAR_CENTRE_MIN } from '../toolbarFit'

// The toolbar's three levels, from the room it has (App.vue measures, this decides).
describe('toolbarFitLevel', () => {
  const groups = { left: 300, right: 420, secondary: 240, more: 28, version: 60 }
  it('everything shown while the two groups and the command box\u2019s icon fit', () => {
    expect(toolbarFitLevel({ avail: 1000, ...groups })).toBe(0)
    expect(toolbarFitLevel({ avail: 300 + 420 + TOOLBAR_CENTRE_MIN, ...groups })).toBe(0)
  })
  it('the secondary buttons go under "more" when that is enough', () => {
    expect(toolbarFitLevel({ avail: 700, ...groups })).toBe(1)
    // What the right group becomes: 420 - 240 + 28 = 208; 300 + 208 + 60 = 568.
    expect(toolbarFitLevel({ avail: 568, ...groups })).toBe(1)
  })
  it('then the version and the box\u2019s words go too', () => {
    expect(toolbarFitLevel({ avail: 567, ...groups })).toBe(2)
    expect(toolbarFitLevel({ avail: 200, ...groups })).toBe(2)
  })
  it('a dev chip or a pill that comes makes it tighter at the same window width (the groups are measured, not the window)', () => {
    const avail = 800
    expect(toolbarFitLevel({ avail, ...groups })).toBe(0)
    expect(toolbarFitLevel({ avail, ...groups, left: 400 })).toBe(1)
  })
  it('no room known: nothing hidden', () => {
    expect(toolbarFitLevel({ avail: 0, ...groups })).toBe(0)
  })
})

// Measured in Tessel at 1000 px (2026-12-28): 20 px short hid all seven buttons at once.
describe('toolbarFitPlan: one button at a time', () => {
  const groups = { left: 133, right: 655, seps: 5 * 15, secondaries: Array(7).fill(32), more: 30 }
  it('everything shown when it all fits', () => {
    expect(toolbarFitPlan({ avail: 900, ...groups })).toEqual({ level: 0, over: 0 })
  })
  it('20 px short: the separators go, every button stays', () => {
    expect(toolbarFitPlan({ avail: 828, ...groups })).toEqual({ level: 1, over: 0 })
  })
  it('narrower: only as many of the last buttons as needed go under "more"', () => {
    // 728 px: 580 - 3 x 32 + 32 = 516; 133 + 516 + 60 = 709.
    expect(toolbarFitPlan({ avail: 728, ...groups })).toEqual({ level: 1, over: 3 })
    expect(toolbarFitPlan({ avail: 709, ...groups })).toEqual({ level: 1, over: 3 })
    expect(toolbarFitPlan({ avail: 708, ...groups })).toEqual({ level: 1, over: 4 })
  })
  it('all of them out and still short: the tightest level', () => {
    expect(toolbarFitPlan({ avail: 400, ...groups })).toEqual({ level: 2, over: 7 })
  })
  it('no room known: nothing hidden', () => {
    expect(toolbarFitPlan({ avail: 0, ...groups })).toEqual({ level: 0, over: 0 })
  })
})
