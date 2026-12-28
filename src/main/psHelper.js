// A small PowerShell helper (Windows) that says a word per line: the wheel's
// (wheelHook.js), the pin's (pinWatch.js). It quits by itself when Tessel's end
// of its input closes, so a crashed Tessel never leaves one behind.

// PowerShell's -EncodedCommand: the script as UTF-16LE in base64.
export function encodedCommand(script) {
  return Buffer.from(script, 'utf16le').toString('base64')
}

// script(): the text to run, asked at each start. onWord(word): a line it said;
// 'ready' is kept here (ready()).
export function createPsHelper({ spawn, script, onWord, name, log = () => {}, platform = process.platform, systemRoot = process.env.SystemRoot || 'C:\\Windows' }) {
  let child = null
  let isReady = false
  function forget(c) {
    if (child !== c) return
    child = null
    isReady = false
  }
  function stop() {
    if (!child) return
    const c = child
    forget(c)
    try {
      c.stdin.end()
    } catch {
      // already gone
    }
    try {
      c.kill()
    } catch {
      // already gone
    }
  }
  // -> whether a helper runs now (Windows only).
  function start() {
    if (child) return true
    if (platform !== 'win32') return false
    const exe = `${systemRoot}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`
    let c
    try {
      c = spawn(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encodedCommand(script())], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    } catch (err) {
      log('warn', `${name} did not start: ${err && err.message}`) // i18n-ignore
      return false
    }
    child = c
    // Closing the input of a helper that just died: an 'error' nobody listens to
    // would be an uncaught one in the main process.
    if (c.stdin && c.stdin.on) c.stdin.on('error', () => {})
    let rest = ''
    c.stdout.setEncoding('utf8')
    c.stdout.on('data', (text) => {
      if (child !== c) return // stopped: what it still says no longer counts
      rest += text
      const lines = rest.split(/\r?\n/)
      rest = lines.pop()
      for (const line of lines) {
        const word = line.trim()
        if (word === 'ready') {
          isReady = true
          log('info', `${name}: ready`) // i18n-ignore
        } else if (word) onWord(word)
      }
    })
    // PowerShell's progress records (#< CLIXML) are no news.
    if (c.stderr) c.stderr.on('data', (text) => {
      const said = String(text).trim()
      if (said && !/CLIXML|^<Objs/.test(said)) log('warn', `${name}: ${said.slice(0, 300)}`) // i18n-ignore
    })
    c.on('error', (err) => {
      log('warn', `${name}: ${err && err.message}`) // i18n-ignore
      forget(c)
    })
    c.on('exit', () => forget(c))
    return true
  }
  return { start, stop, running: () => !!child, ready: () => isReady }
}
