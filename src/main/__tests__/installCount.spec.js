// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import { join } from 'path'
import { createInstallCount, windowsName } from '../installCount'

let dir
let clock
let sent
let ok
const make = (more = {}) =>
  createInstallCount({ dir, version: '1.19.0', available: true, windows: '11', now: () => clock, fetchFn: vi.fn(async (url, init) => (sent.push([init.method, JSON.parse(init.body), url]), { ok })), ...more })

beforeEach(() => {
  dir = fs.mkdtempSync(join(os.tmpdir(), 'install-count-'))
  clock = Date.parse('2026-12-28T12:00:00Z')
  sent = []
  ok = true
})
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

describe('counting installations', () => {
  it('sends nothing before the user was told, then once a day with the same number and nothing else', async () => {
    const count = make()
    await count.tick()
    expect(sent).toEqual([])
    count.told()
    await count.tick()
    await count.tick()
    expect(sent).toHaveLength(1)
    expect(Object.keys(sent[0][1]).sort()).toEqual(['id', 'version', 'windows'])
    expect(sent[0][2]).toBe('https://api.tesselcode.com/api/install')
    clock += 24 * 3600 * 1000
    await make().tick()
    expect(sent).toHaveLength(2)
    expect(sent[1][1].id).toBe(sent[0][1].id)
  })

  it('tries again later when the server did not take it', async () => {
    const count = make()
    count.told()
    ok = false
    await count.tick()
    ok = true
    await count.tick()
    expect(sent).toHaveLength(2)
  })

  it('turned off: the number is erased here and on the server, and stays off after a restart', async () => {
    const count = make()
    count.told()
    await count.tick()
    const { id } = sent[0][1]
    ok = false
    expect(count.set(false)).toMatchObject({ on: false })
    await count.tick()
    ok = true
    const again = make()
    expect(again.view().on).toBe(false)
    await again.tick()
    expect(sent.at(-1).slice(0, 2)).toEqual(['DELETE', { id }])
    expect(fs.readFileSync(join(dir, 'install-count.json'), 'utf8')).not.toContain(id)
    const before = sent.length
    clock += 24 * 3600 * 1000
    await again.tick()
    expect(sent).toHaveLength(before)
    again.set(true)
    await again.tick()
    expect(sent.at(-1)[0]).toBe('POST')
    expect(sent.at(-1)[1].id).not.toBe(id)
  })

  it('a development copy sends nothing; an unreadable file counts as off', async () => {
    const dev = make({ available: false })
    dev.told()
    await dev.tick()
    fs.writeFileSync(join(dir, 'install-count.json'), '{broken')
    const count = make()
    expect(count.view().on).toBe(false)
    count.told()
    await count.tick()
    expect(sent).toEqual([])
  })

  it('tells Windows 11 from 10 by its build', () => {
    expect(windowsName('10.0.26300')).toBe('11')
    expect(windowsName('10.0.19045')).toBe('10')
  })
})
