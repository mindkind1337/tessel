// What each agent takes in of its instruction files (memoryLimits.js).
import { describe, it, expect } from 'vitest'
import { withLimits, codexDocBytes, needsText } from '../memoryLimits'

const over = (files, opts) => Object.fromEntries(withLimits(files, opts).map((f) => [f.rel, (f.limits || []).filter((l) => l.over).map((l) => `${l.agent}:${l.kind}:${l.effect}`)]))

describe('memory limits', () => {
  it("Claude's MEMORY.md: 200 lines or 25 KB, whichever comes first", () => {
    const m = (size, lines) => over([{ rel: 'MEMORY.md', memory: true, size, lines }])['MEMORY.md']
    expect(m(25_000, 200)).toEqual([])
    expect(m(25_001, 10)).toEqual(['claude:memory:cut'])
    expect(m(900, 201)).toEqual(['claude:memory:cut'])
    // A project's own MEMORY.md is not Claude's.
    expect(withLimits([{ rel: 'MEMORY.md', size: 90_000 }])[0].limits).toBeUndefined()
  })
  it('CLAUDE.md: a warning at the top, cut in a sub-folder, skipped over 4 MiB; characters, not bytes', () => {
    expect(
      over([
        { rel: 'CLAUDE.md', size: 41_000, chars: 41_000 },
        { rel: 'app/CLAUDE.md', size: 41_000, chars: 41_000 },
        { rel: '.claude/rules/a.md', size: 41_000, chars: 39_000 },
        { rel: 'big/CLAUDE.md', size: 5 * 1024 * 1024 },
        { rel: 'README.md', size: 900_000 }
      ])
    ).toEqual({ 'CLAUDE.md': ['claude:file:warn'], 'app/CLAUDE.md': ['claude:nested:cut'], '.claude/rules/a.md': [], 'big/CLAUDE.md': ['claude:file:skip'], 'README.md': [] })
    expect(needsText({ rel: 'CLAUDE.md', size: 41_000 })).toBe(true)
    expect(needsText({ rel: 'CLAUDE.md', size: 400 })).toBe(false)
  })
  it("Codex's AGENTS.md: 32 KiB together down to the folder, the override first, its own setting", () => {
    const files = [
      { rel: 'AGENTS.md', size: 20_000 },
      { rel: 'api/AGENTS.md', size: 15_000 },
      { rel: 'web/AGENTS.md', size: 90_000 },
      { rel: 'web/AGENTS.override.md', size: 1000 }
    ]
    expect(over(files)).toEqual({ 'AGENTS.md': [], 'api/AGENTS.md': ['codex:codex:cut'], 'web/AGENTS.md': [], 'web/AGENTS.override.md': [] })
    expect(over(files, { codexBytes: 65_536 })['api/AGENTS.md']).toEqual([])
    expect(codexDocBytes('model = "x"\nproject_doc_max_bytes = 65_536 # more\n[a]\n')).toBe(65536)
    expect(codexDocBytes('[a]\nproject_doc_max_bytes = 1\n')).toBe(null)
  })
  it("an Antigravity rule: 24,000 bytes", () => {
    expect(over([{ rel: '.agent/rules/x.md', size: 24_001 }])).toEqual({ '.agent/rules/x.md': ['antigravity:rule:cut'] })
  })
})
