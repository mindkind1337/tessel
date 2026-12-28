import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { stamp } from '../stamp-site.mjs'

const root = join(import.meta.dirname, '..', '..')
const page = readFileSync(join(root, 'site/public/index.html'), 'utf8')
const release = { tag_name: 'v1.18.0', published_at: '2026-11-16T02:14:33Z' }

describe('the version on the home page', () => {
  it('is written in both languages, and written again over the last one', () => {
    const once = stamp(page, release)
    expect(once).toContain('<p class="cta-note" lang="en">Version 1.18.0, November 15, 2026.</p>')
    expect(once).toContain('<p class="cta-note" lang="fr">Version 1.18.0, 15 novembre 2026.</p>')
    const twice = stamp(once, { ...release, tag_name: 'v1.19.0' })
    expect(twice).toContain('Version 1.19.0')
    expect(twice).not.toContain('1.18.0')
  })

  it('refuses a release it cannot read, and a page with no place for it', () => {
    for (const bad of [null, {}, { ...release, tag_name: '<b>' }, { ...release, published_at: 'x' }]) expect(() => stamp(page, bad)).toThrow()
    expect(() => stamp('<html></html>', release)).toThrow()
  })
})
