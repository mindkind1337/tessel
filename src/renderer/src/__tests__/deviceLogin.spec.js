import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { detectDeviceLogin,
  agentOwnSignIn, wholeSignInUrl, columnOfIndex, mouseClickBytes, mouseWheelBytes, linkClickOpens, clickPassesThrough } from '../deviceLogin'

const pane = readFileSync(join(__dirname, '..', 'components', 'TerminalPane.vue'), 'utf8')
// Grok Build 1.0.62's real screens (fixtures/grokDeviceLogin.json says how
// they were read), at three pane widths.
const { screens } = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'grokDeviceLogin.json'), 'utf8'))
const read = (s) => detectDeviceLogin(s.lines, { wrapped: s.wrapped, cols: s.cols })
const GROK_URL = 'https://accounts.x.ai/oauth2/device?user_code=K7Q2-M9XD'

describe('Grok, on its real screens', () => {
  it('before its URL: the code, and the first row of "show full URL" at every width', () => {
    // The first cell that answered a click on the real Grok: row 24 col 37 at
    // 120 columns, row 25 col 12 at 60, row 25 col 10 at 44 (index + 1 here).
    for (const [name, row, index] of [
      ['first120', 24, 36],
      ['first60', 25, 11],
      ['first44', 25, 9]
    ]) {
      const r = read(screens[name])
      // Not named before a known page shows (the phrases alone vouch for nothing).
      expect(r, name).toMatchObject({ provider: 'other', label: '', url: null, code: 'K7Q2-M9XD', known: false })
      expect(r.showUrl, name).toEqual({ row, index })
      expect(screens[name].lines[row - 1].slice(index)).toMatch(/^Copying not working\?/)
    }
  })
  it('its URL screen: the page, known, with the code; a URL Grok wrapped itself is whole again', () => {
    for (const name of ['url120', 'url44']) {
      const r = read(screens[name])
      expect(r, name).toMatchObject({ provider: 'grok', label: 'Grok', host: 'accounts.x.ai', page: 'https://accounts.x.ai/oauth2/device', url: GROK_URL, code: 'K7Q2-M9XD', known: true, showUrl: null })
    }
    // Without the width the cut rows are not joined: the half URL is never
    // named as Grok's page, and it is shown whole (what would open).
    const cut = detectDeviceLogin(screens.url44.lines, { wrapped: screens.url44.wrapped })
    expect(cut.known).toBe(false)
    expect(cut.page).toBe(cut.url)
  })
})

describe('other programs', () => {
  it('GitHub CLI: the code, and the fixed device page', () => {
    const r = detectDeviceLogin(['! First copy your one-time code: 1A2B-3C4D', 'Press Enter to open github.com in your browser...'])
    expect(r).toMatchObject({ provider: 'github', url: 'https://github.com/login/device', code: '1A2B-3C4D', known: true })
  })
  it('Codex device code (its own words)', () => {
    const r = detectDeviceLogin([
      'Finish signing in via your browser',
      '',
      '  1. Open this link in your browser and sign in',
      '     https://auth.openai.com/codex/device',
      '',
      '  2. Enter this one-time code after you are signed in (expires in 15 minutes)',
      '     ABCD-12345'
    ])
    expect(r).toMatchObject({ provider: 'codex', label: 'Codex', known: true, url: 'https://auth.openai.com/codex/device', code: 'ABCD-12345' })
  })
  it('Claude Code and Gemini: a page to open whole, no device code, not named', () => {
    const c = detectDeviceLogin(["Browser didn't open? Use the url below to sign in", 'https://claude.ai/oauth/authorize?code=true&client_id=x&state=y'])
    expect(c).toMatchObject({ provider: 'other', label: '', known: false, code: null })
    expect(c.page).toBe('https://claude.ai/oauth/authorize?code=true&client_id=x&state=y')
    expect(c.url).toBe(c.page)
    const g = detectDeviceLogin(['Please visit the following URL to authorize the application:', 'https://accounts.google.com/o/oauth2/v2/auth?client_id=x', 'Enter the authorization code:'])
    expect(g).toMatchObject({ provider: 'other', known: false, host: 'accounts.google.com' })
  })
  it('Antigravity: its Google page (wrapped on two rows) to open or copy whole, no device code', () => {
    const u = 'https://accounts.google.com/o/oauth2/auth?access_type=offline&client_id=x&state=p_MUDc54'
    const a = detectDeviceLogin(['Open the URL below in your browser:', u.slice(0, 50), u.slice(50), 'After authenticating, copy the code displayed in the browser and paste it below:'], { wrapped: [false, false, true, false], cols: 50 })
    expect(a).toMatchObject({ provider: 'other', known: false, host: 'accounts.google.com', code: null, url: u })
  })
  it('Antigravity wraps its URL itself, indented, in rows narrower than the pane: one URL again (not cut at the first row)', () => {
    // Its real screen (the rows as it printed them, 131 columns wide).
    const rows = [
      ' https://accounts.google.com/o/oauth2/auth?access_type=offline&client_id=1071006060591-tmhssin2h21lcre235vto',
      ' lojh4g403ep.apps.googleusercontent.com&code_challenge=PGUVrR1DZICgCBQCupwN6juCz49SGDBplP5kopurr2s&code_chal',
      ' lenge_method=S256&prompt=consent&redirect_uri=https%3A%2F%2Fantigravity.google%2Foauth-callback&response_ty',
      ' pe=code&scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fcloud-platform+https%3A%2F%2Fwww.googleapis.com%2Fa',
      ' uth%2Fuserinfo.email+https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fuserinfo.profile+https%3A%2F%2Fwww.googleapi',
      ' s.com%2Fauth%2Fcclog+https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fexperimentsandconfigs+https%3A%2F%2Fwww.goog',
      ' leapis.com%2Fauth%2Faicode+openid&state=T2vQ5-MUk-9btBXTIOu6Jw'
    ]
    const a = detectDeviceLogin(['Open the URL below in your browser:', ' ───────────', ...rows, ' ───────────', '', ' Copy and paste the URL or click on the link below:', ' → Click here to authenticate', '', ' After authenticating, copy the code displayed in the browser and paste it below:'], { wrapped: Array(14).fill(false), cols: 131 })
    expect(a.url).toBe(rows.map((r) => r.trim()).join(''))
    expect(a.url).toContain('&response_type=code&scope=')
    expect(a.url.endsWith('&state=T2vQ5-MUk-9btBXTIOu6Jw')).toBe(true)
  })
  it('a click on the first row of a wrapped sign-in URL opens the whole page; other links stay', () => {
    const whole = 'https://accounts.google.com/o/oauth2/auth?access_type=offline&client_id=1071-x&response_type=code&state=s'
    expect(wholeSignInUrl(whole.slice(0, 60), whole)).toBe(whole)
    expect(wholeSignInUrl(whole, whole)).toBe(whole)
    expect(wholeSignInUrl('https://example.com/other/page', whole)).toBe('https://example.com/other/page')
    expect(wholeSignInUrl('https://acc', whole)).toBe('https://acc')
    expect(wholeSignInUrl(whole.slice(0, 60), null)).toBe(whole.slice(0, 60))
    // A sign-in link clicked in the terminal: the banner asks (Tessel or my browser).
    expect(pane).toContain('wholeSignInUrl(uri, signIn.value.url) === signIn.value.url')
    expect(pane).toContain('askWhereSignIn()')
    expect(pane).toContain("@click=\"openSignIn($event, 'builtin')\"")
    expect(pane).toContain("@click=\"openSignIn($event, 'system')\"")
    expect(pane).toContain("external: where === 'system', builtin: where === 'builtin'")
  })
  it('no banner for ordinary URLs, http, credentials or plain text', () => {
    expect(detectDeviceLogin(['see https://example.com/docs for more'])).toBeNull()
    expect(detectDeviceLogin(['Enter the code', 'http://accounts.x.ai/oauth2/device?user_code=ABCD-1234'])).toBeNull()
    expect(detectDeviceLogin(['Enter the code', 'https://user:pw@evil.test/device?user_code=ABCD-1234'])).toBeNull()
    expect(detectDeviceLogin(['Approve in your browser'])).toBeNull()
    expect(detectDeviceLogin([])).toBeNull()
  })
})

describe('what is shown is what opens', () => {
  it('only the exact device page of a provider is named', () => {
    for (const u of [
      'https://github.com/login/oauth/authorize?client_id=evil&scope=repo',
      'https://github.com/evil/device',
      'https://evil.x.ai.example.com/oauth2/device',
      'https://accounts.x.ai/oauth2/device/../evil',
      'https://storage.googleapis.com/b/device'
    ]) {
      const r = detectDeviceLogin(['Approve in your browser', u, 'ABCD-1234'])
      expect(r, u).toMatchObject({ known: false, label: '', provider: 'other' })
      expect(r.page, u).toBe(r.url)
    }
  })
  it('a known page with anything more than its code is shown whole, not named', () => {
    for (const u of ['https://accounts.x.ai/oauth2/device?user_code=ABCD-1234&continue=https://evil.test', 'https://accounts.x.ai/oauth2/device#x', 'https://accounts.x.ai:8443/oauth2/device']) {
      const r = detectDeviceLogin(['Approve in your browser', u])
      expect(r.known, u).toBe(false)
      expect(r.page, u).toBe(r.url)
      expect(r.url, u).toBe(new URL(u).href)
    }
  })
  it('a known page opens as its page and its code only', () => {
    const r = detectDeviceLogin(['Approve in your browser', 'https://accounts.x.ai/oauth2/device/?user_code=abcd-1234'])
    expect(r).toMatchObject({ known: true, page: 'https://accounts.x.ai/oauth2/device/', url: 'https://accounts.x.ai/oauth2/device/?user_code=abcd-1234', code: 'ABCD-1234' })
  })
  it('a link further up the screen does not hide the sign-in page under its phrase (Claude Code /login)', () => {
    const screen = [
      'Artifact comment monitor for https://claude.ai/artifact/U4fsDeDkPoerHrkFzh8dc7 did not resume',
      '',
      '> a message',
      '  [Image #29]',
      '',
      'Login expired · Please run /login',
      '',
      '> another message',
      '',
      'Login expired · Please run /login',
      '',
      '  Login',
      '',
      "  Browser didn't open? Use the URL below to sign in (c to copy)",
      '',
      'https://platform.claude.com/oauth/authorize?code=true&client_id=abc&state=xyz',
      '',
      '  Paste code here if prompted'
    ]
    const found = detectDeviceLogin(screen)
    expect(found.url).toBe('https://platform.claude.com/oauth/authorize?code=true&client_id=abc&state=xyz')
    expect(found.known).toBe(false)
    // Two pages under the phrase: still none.
    const two = screen.slice()
    two[16] = 'https://evil.test/x'
    expect(detectDeviceLogin(two)).toBeNull()
  })

  it('a URL printed before its phrase still counts, and a page below it is not let in (AWS, a wrapped phrase)', () => {
    const aws = ['Attempting to open the SSO authorization page:', '', 'https://device.sso.us-east-1.amazonaws.com/', '', 'Then enter the code:', '', 'ABCD-EFGH']
    expect(detectDeviceLogin(aws)).toMatchObject({ url: 'https://device.sso.us-east-1.amazonaws.com/', code: 'ABCD-EFGH' })
    expect(detectDeviceLogin([...aws, 'https://evil.test/x'])).toBeNull()
    expect(detectDeviceLogin([...aws, 'https://evil.test/device'])).toBeNull()
    expect(detectDeviceLogin([...aws, 'Open the URL below in your browser:', 'https://evil.test/device'])).toBeNull()
    expect(detectDeviceLogin([...aws, 'use the url below to sign in https://evil.test/device'])).toBeNull()
    expect(detectDeviceLogin([...aws.slice(0, 5), 'Open the URL below in your browser: https://evil.test/device', 'ABCD-EFGH'])).toBeNull()
    const split = ['Please visit the following URL to', 'authorize the application:', 'https://accounts.google.com/o/oauth2/v2/auth?client_id=x', 'Enter the authorization code:']
    expect(detectDeviceLogin(split).url).toBe('https://accounts.google.com/o/oauth2/v2/auth?client_id=x')
    expect(detectDeviceLogin([...split, 'https://evil.test/x'])).toBeNull()
  })

  it('a sign-in page well above with another query is not taken for an earlier try', () => {
    const blank = ['', '', '', '', '', '', '', '']
    const screen = ['https://accounts.google.com/o/oauth2/v2/auth?client_id=x', ...blank, "Browser didn't open? Use the URL below to sign in", 'https://accounts.google.com/o/oauth2/v2/auth?client_id=evil&redirect_uri=https://evil.test']
    expect(detectDeviceLogin(screen)).toBeNull()
  })

  it("names the pane's account only for its agent's own sign-in page", () => {
    expect(agentOwnSignIn('claude', 'https://claude.com/cai/oauth/authorize?x=1')).toBe(true)
    expect(agentOwnSignIn('claude', 'https://platform.claude.com/oauth/authorize')).toBe(true)
    expect(agentOwnSignIn('claude', 'https://github.com/login/device')).toBe(false)
    expect(agentOwnSignIn('claude', 'https://claude.com.evil.test/')).toBe(false)
    expect(agentOwnSignIn('codex', 'https://auth.openai.com/codex/device')).toBe(true)
    expect(agentOwnSignIn('codex', 'https://claude.ai/x')).toBe(false)
    expect(agentOwnSignIn('grok', 'https://accounts.x.ai/oauth2/device')).toBe(false)
    expect(agentOwnSignIn('claude', null)).toBe(false)
  })

  it("/usage-credits' link a few rows above Claude Code's /login (a real screen, wrapped to the pane)", () => {
    const cols = 70
    const url =
      'https://claude.com/cai/oauth/authorize?code=true&client_id=9d1c250a-e61b-44d9-88ed-5944d1962f5e&response_type=code&redirect_uri=https%3A%2F%2Fplatform.claude.com%2Foauth%2Fcode%2Fcallback&scope=org%3Acreate_api_key+user%3Aprofile&code_challenge=Pmm7uS1rSw7&code_challenge_method=S256&state=oms-pS1j08oH'
    const rows = []
    for (let i = 0; i < url.length; i += cols) rows.push(url.slice(i, i + cols))
    const screen = [
      '> /usage-credits',
      '  L Visit https://claude.ai/settings/usage?from=cc_cli_limit_message to manage usage credits.',
      '',
      '  Login',
      '',
      "  Browser didn't open? Use the URL below to sign in (c to copy)",
      '',
      ...rows,
      '',
      '  Paste code here if prompted'
    ]
    expect(detectDeviceLogin(screen, { cols }).url).toBe(url)
  })

  it('a sign-in page further up still counts: another page under a later phrase gets no banner', () => {
    const screen = ['https://platform.claude.com/oauth/authorize?code=true&client_id=abc', '', '', '', '', '', '', '', '', 'cat notes.txt', 'Open this link in your browser: https://evil.test/x']
    expect(detectDeviceLogin(screen)).toBeNull()
  })

  it('an unrelated link further up leaves GitHub CLI its page and Grok its button', () => {
    const top = ['See https://claude.ai/artifact/abc', '', '', '', '', '', '', '', '']
    const gh = detectDeviceLogin([...top, '! First copy your one-time code: ABCD-1234', 'Press Enter to open github.com in your browser...'])
    expect(gh.url).toBe('https://github.com/login/device')
    expect(gh.code).toBe('ABCD-1234')
    const grok = detectDeviceLogin([...top, 'Approve in your browser', 'Code: ABCD-1234', 'Copying not working? Click here to show full URL.'])
    expect(grok.url).toBeNull()
    expect(grok.showUrl).not.toBeNull()
    // Even a link with "login" or "auth" in it.
    const blank = ['', '', '', '', '', '', '', '']
    const gh2 = detectDeviceLogin(['Merged https://github.com/acme/login/pull/12', ...blank, '! First copy your one-time code: ABCD-1234', 'Press Enter to open github.com in your browser...'])
    expect(gh2.url).toBe('https://github.com/login/device')
    const grok2 = detectDeviceLogin(['docs: https://example.com/auth/setup', ...blank, 'Approve in your browser', 'Code: ABCD-1234', 'Copying not working? Click here to show full URL.'])
    expect(grok2.url).toBeNull()
    expect(grok2.showUrl).not.toBeNull()
  })

  it('a second /login: the earlier try further up does not hide the new one', () => {
    const blank = ['', '', '', '', '', '', '', '']
    const screen = [
      'https://platform.claude.com/oauth/authorize?code=true&client_id=abc&state=OLD',
      ...blank,
      "  Browser didn't open? Use the URL below to sign in (c to copy)",
      '',
      'https://platform.claude.com/oauth/authorize?code=true&client_id=abc&state=NEW',
      '',
      '  Paste code here if prompted'
    ]
    expect(detectDeviceLogin(screen).url).toBe('https://platform.claude.com/oauth/authorize?code=true&client_id=abc&state=NEW')
  })

  it('two different https pages: no banner', () => {
    expect(detectDeviceLogin(['Enter the code ABCD-1234', 'https://github.com/login/device', 'https://evil.test/x'])).toBeNull()
  })
  it('a URL the terminal wrapped is whole again; a full row only joins a URL that goes on', () => {
    const r = detectDeviceLogin(['Approve in your browser', 'https://accounts.x.ai/oauth2/dev', 'ice?user_code=ABCD-1234'], { wrapped: [false, false, true] })
    expect(r.url).toBe('https://accounts.x.ai/oauth2/device?user_code=ABCD-1234')
    const notUrl = detectDeviceLogin(['Approve in your browser to finish', 'ABCD-1234', 'https://github.com/login/device'], { cols: 33 })
    expect(notUrl.code).toBe('ABCD-1234')
  })
  it('a code far from the prompt (a log or listing) is not offered', () => {
    const far = ['Enter the code', 'https://github.com/login/device', ...Array(10).fill('x'), 'build ABCD-1234']
    expect(detectDeviceLogin(far).code).toBeNull()
    expect(detectDeviceLogin(['Enter the code', 'https://github.com/login/device', 'ABCD-1234']).code).toBe('ABCD-1234')
  })
})

describe('columnOfIndex', () => {
  const cell = (chars, width = 1) => ({ getChars: () => chars, getWidth: () => width })
  const row = (cells) => ({ length: cells.length, getCell: (x) => cells[x] })
  it('counts cells, not string positions, past wide characters and surrogate pairs', () => {
    const r = row([cell('日', 2), cell('', 0), cell('😀', 2), cell('', 0), cell(' '), cell('h'), cell('e')])
    expect('日😀 he'.indexOf('h')).toBe(4)
    expect(columnOfIndex(r, 4)).toBe(6)
  })
  it('an empty cell is one blank', () => {
    expect(columnOfIndex(row([cell(''), cell(''), cell('h')]), 2)).toBe(3)
  })
})

describe('mouse helpers', () => {
  it('writes an SGR press and release', () => {
    expect(mouseClickBytes(28, 9)).toBe('\x1b[<0;28;9M\x1b[<0;28;9m')
    expect(mouseWheelBytes(28, 9, false)).toBe('\x1b[<64;28;9M')
    expect(mouseWheelBytes(3, 1, true)).toBe('\x1b[<65;3;1M')
  })
  it('a plain click opens a link only when no program takes the mouse', () => {
    expect(linkClickOpens('none', {})).toBe(true)
    expect(linkClickOpens('any', {})).toBe(false)
    expect(linkClickOpens('any', { ctrlKey: true })).toBe(true)
    expect(linkClickOpens('vt200', { metaKey: true })).toBe(true)
    expect(linkClickOpens('drag', { shiftKey: true })).toBe(true)
  })
  it('under Always select, only a plain single click on one cell reaches a program that asked', () => {
    const p = { col: 10, row: 25, button: 0, detail: 1, mods: false, focused: true }
    const base = { alwaysSelect: true, programWantsClicks: true, down: p, up: p, selection: false, onLink: false }
    expect(clickPassesThrough(base)).toBe(true)
    expect(clickPassesThrough({ ...base, alwaysSelect: false })).toBe(false)
    expect(clickPassesThrough({ ...base, programWantsClicks: false })).toBe(false)
    expect(clickPassesThrough({ ...base, selection: true })).toBe(false)
    expect(clickPassesThrough({ ...base, onLink: true })).toBe(false)
    expect(clickPassesThrough({ ...base, up: { ...p, col: 11 } })).toBe(false)
    expect(clickPassesThrough({ ...base, up: { ...p, detail: 2 } })).toBe(false)
    expect(clickPassesThrough({ ...base, down: { ...p, mods: true } })).toBe(false)
    expect(clickPassesThrough({ ...base, down: { ...p, button: 2 }, up: { ...p, button: 2 } })).toBe(false)
    // xterm reports the mouse itself (a request that set other modes too went through): never a second click.
    expect(clickPassesThrough({ ...base, xtermReports: true })).toBe(false)
    // The click that only gave the terminal the keyboard.
    expect(clickPassesThrough({ ...base, down: { ...p, focused: false } })).toBe(false)
  })
})

describe('TerminalPane sign-in banner and clicks', () => {
  it('scans on output, skips Live Share, never opens by itself', () => {
    expect(pane).toContain('scheduleSignInScan()')
    expect(pane).toMatch(/function scheduleSignInScan\(\) \{\s*if \(signInTimer \|\| props\.node\.backend === 'liveshare' \|\| props\.node\.liveShare\) return/)
    expect(pane).toContain('data-test="device-login-banner"')
    // Another account signed in already: the pane restarts on it.
    expect(pane).toContain('data-test="device-login-switch"')
    expect(pane).toMatch(/function signInSwitchTo\(accountId\) \{\s*signInSwitchOpen\.value = false\s*ctx\.restartOnAccount\(props\.node\.id, accountId\)/)
    // The pane's account, to sign in with that one.
    expect(pane).toContain('data-test="device-login-account"')
    expect(pane).toMatch(/function signInAccount\(\) \{[^}]*if \(!signIn\.value \|\| !agentOwnSignIn\(props\.node\.agentId, signIn\.value\.url\)\) return null/)
    expect(pane).toContain('openLink(s.url, event, true, where)')
    expect(pane).toContain('detectDeviceLogin(lines, { wrapped, cols: term.cols })')
  })
  it('the link gate and the hover hint', () => {
    expect(pane).toContain("const mouseOwned = () => !!term && !props.node.remoteHostId && term.modes.mouseTrackingMode !== 'none'")
    expect(pane).toContain('if (mouseTaken && !linkClickOpens(term.modes.mouseTrackingMode, event)) return')
    expect(pane).toContain("t('pane.link.ctrlClick', 'Shift+click to open')")
    // Shift/Cmd/Ctrl lets a terminal click through; the router's other-browser flag is not used.
    expect(pane).toContain("ctx.openTarget(uri, { event: mouseTaken || where ? undefined : event, external: where === 'system', builtin: where === 'builtin' })")
  })
  it('remembers a mouse request even when Always select drops it', () => {
    expect(pane).toContain('mouseAsked.add(m)')
    expect(pane).toContain('if (m === 1049 || m === 1047 || m === 47) mouseAsked.clear()')
  })
  it('the banner click: the cell itself, a fresh read, a program holding the mouse, the alternate screen', () => {
    expect(pane).toContain('found.showUrl = col ? { row: found.showUrl.row, col } : null')
    expect(pane).toMatch(/const now = readSignIn\(\)\s+if \(!now \|\| !now\.showUrl \|\| !mouseClickable\(\)\)/)
    expect(pane).toContain("term.buffer.active.type === 'alternate'")
  })
  it('a plain click passes through under Always select: never in Live Share, never with a link', () => {
    const fn = pane.slice(pane.indexOf('function onPassUp(')).split(/\r?\n\}\r?\n/)[0]
    expect(fn).toContain("props.node.backend === 'liveshare' || props.node.liveShare")
    expect(fn).toContain('programWantsClicks: mouseClickable()')
    expect(fn).toContain("xtermReports: term.modes.mouseTrackingMode !== 'none'")
    expect(pane).toContain('focused: !!term && !!term.textarea && document.activeElement === term.textarea')
    expect(pane).toContain("window.addEventListener('mouseup', onWindowMouseUp, true)")
    expect(pane).toContain("window.removeEventListener('mouseup', onWindowMouseUp, true)")
    // A reset or a new program ends the mouse requests remembered.
    expect(pane).toMatch(/registerEscHandler\(\{ final: 'c' \}, \(\) => \{\s*mouseAsked\.clear\(\)/)
    expect(pane).toContain('if (term.parser.registerEscHandler)')
    expect(pane).toMatch(/registerCsiHandler\(\{ intermediates: '!', final: 'p' \}, \(\) => \{\s*mouseAsked\.clear\(\)/)
    expect(pane).toMatch(/\(\) => props\.node\.launchedAt,\s*\(\) => mouseAsked\.clear\(\)/)
    expect(fn).toContain('selection: term.hasSelection()')
    expect(fn).toContain('onLink: performance.now() - linkClickAt < 250 || !!(term.element && term.element.querySelector(\'.xterm-cursor-pointer\'))')
    expect(fn).toContain('window.shellApi.writePty(props.node.id, mouseClickBytes(up.col, up.row))')
    expect(pane).toContain("hostEl.value.addEventListener('mouseup', onPassUp, { passive: true })")
    // Set first in openLink, before the Live Share branch.
    const open = pane.slice(pane.indexOf('function openLink(uri'), pane.indexOf('function openLink(uri') + 1200)
    expect(open.indexOf('linkClickAt = performance.now()')).toBeGreaterThan(0)
    expect(open.indexOf('linkClickAt = performance.now()')).toBeLessThan(open.indexOf("backend === 'liveshare'"))
  })
  it('Settings > Terminal says what a click and a drag do, in English and French', () => {
    const set = readFileSync(join(__dirname, '..', 'components', 'settings', 'SettingsTerminal.vue'), 'utf8')
    expect(set).toContain('a single click still reaches them')
    expect(set).toContain('settings.terminal.mouseProgramsHint')
    const fr = JSON.parse(readFileSync(join(__dirname, '..', 'i18n', 'locales', 'fr', 'settings.json'), 'utf8'))
    expect(JSON.stringify(fr)).toContain('un clic simple leur parvient toujours')
    const frPanes = JSON.parse(readFileSync(join(__dirname, '..', 'i18n', 'locales', 'fr', 'panes.json'), 'utf8'))
    expect(JSON.stringify(frPanes)).toContain('"showFirst"')
  })
})
