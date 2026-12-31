import { describe, it, expect } from 'vitest'
import fs from 'fs'
import { join } from 'path'

// A program started in a project's folder is never looked for there.
describe('programs started in a project folder', () => {
  it('PowerShell goes by its full path', () => {
    for (const file of ['agentTools.js', 'agentHeadless.js', 'worktreeCreate.js']) {
      const text = fs.readFileSync(join(__dirname, '..', file), 'utf8')
      expect(text, file).not.toMatch(/(run|execute|execFile|spawn)\(\s*'powershell/)
      expect(text, file).toContain('windowsPowerShell()')
    }
  })
  it.skipIf(process.platform !== 'win32')('and it is there', async () => {
    const { windowsPowerShell } = await import('../windowsPrograms')
    expect(fs.existsSync(windowsPowerShell())).toBe(true)
  })
})
