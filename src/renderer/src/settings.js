// User preferences. One reactive object shared by the settings dialog, App and
// every TerminalPane; App persists it with the workspace layout.
import { cleanRules } from '../../shared/terminalRules'
import { reactive } from 'vue'
import { isTheme } from './themes'
import { UI_LANGUAGES } from './i18n'
import { validHiddenUsageProviders } from '../../shared/usageProviders'
import { validSessionOptionSettings } from '../../shared/agentSessionOptions'
import { MAX_CONCURRENT_LIMIT, NESTED_DEPTH_LIMIT } from '../../shared/orchestration'
import { validProjectOpen } from './projectLauncher'

// Font names: the same in every language.
export const FONT_FAMILIES = [
  'Cascadia Mono', // i18n-ignore
  'Cascadia Code', // i18n-ignore
  'Consolas',
  'JetBrains Mono', // i18n-ignore
  'Fira Code', // i18n-ignore
  'Courier New' // i18n-ignore
]

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'classic',
  // The interface's language: 'system' (Windows' language when Tessel has
  // it, else English), 'en' or 'fr'.
  uiLanguage: 'system',
  hiddenUsageProviders: [],
  fontSize: 13,
  fontFamily: 'Cascadia Mono', // i18n-ignore
  cursorStyle: 'block', // 'block' | 'bar' | 'underline'
  cursorBlink: true,
  scrollback: 5000,
  copyOnSelect: true,
  rightClickPaste: true,
  confirmMultilinePaste: true,
  alwaysSelect: false,
  desktopNotifications: true,
  inAppAlerts: true,
  // A short sound with each new notification: 'none' | 'chime' | 'ping'.
  alertSound: 'none',
  confirmCloseAgent: true,
  // A new pane re-tiles the project's panes as an equal grid (paneGrid.js).
  tileNewPanes: true,
  // Closing Tessel's window quits it and stops every agent and terminal:
  // asked first while some run (quitConfirm.js).
  confirmQuitRunning: true,
  // Type a one-line reminder into an idle agent's terminal when team
  // messages wait for it (nothing else can start an idle agent's turn). Off:
  // messages stay in the background only, read when the agent next works.
  teamWakeUps: true,
  // Also type that reminder into an agent whose state its hooks have not
  // confirmed yet (a Codex relaunched in place), with the same checks (never
  // while you type there, over a draft, an approval or an unsent line). Off:
  // Tessel asks you first (a toast with a button).
  teamWakeUnconfirmed: false,
  // Cursor's status hooks (~/.cursor/hooks.json, read by both its CLI and
  // its editor): off unless turned on. Its prompt hook must answer for every
  // prompt; a failing or left-behind one could block them all.
  cursorStatusHooks: false,
  // An agent Tessel starts in a project you added (or a folder you trusted
  // for chats, or a copy Tessel made from one) skips its own "Do you trust
  // this folder?" question: Tessel writes that folder's trust into the
  // agent's settings first (src/main/agentFolderTrust.js).
  agentFolderTrust: true,
  // Agents may drive the built-in browser's pages of their own project
  // (the browser_* tools, src/main/agentBrowser.js); each page shows an
  // Agent badge with a Stop button while one does. On, as in Orca.
  agentBrowser: true,
  // Agents may move panes to another sign-in account (account_list and
  // account_switch_panes, src/main/agentAccounts.js): each switch asks you
  // on a card first; an agent on an SSH host only for its own host and
  // project. Off: no account tools.
  agentAccounts: true,
  // Agent-opened browser pages use a separate session, so the sites the user
  // imported cookies into (Settings > Browser) stay signed in only for the
  // user, not for agents using the browser tools. Off: agents share the one
  // session, as in Orca.
  browserAgentSeparateSession: false,
  // Where a web link clicked in Tessel opens (a terminal, a chat, Markdown,
  // Source Control: links/openTarget.js): 'builtin', a new tab of Tessel's
  // browser in the current project; 'system', the system browser.
  // Ctrl/Cmd+click opens it in the other one.
  linksOpenUrlsIn: 'builtin',
  // Set at the first successful cookie import, which turns the separate agent
  // session on once (browser/agentSession.js afterCookieImport).
  cookiesImportedOnce: false,
  // Agents run shell commands (the terminal tools, src/main/agentTerminal.js,
  // after VS Code's run_in_terminal): in terminals of their own next to them,
  // each command approved unless the rules below allow it; in one of yours
  // only after you allow it for that terminal. Off: no terminal tools.
  agentTerminal: true,
  // Commands the rules allow run without asking (off until you accept the
  // one-time warning, as in VS Code).
  agentTerminalAutoApprove: false,
  agentTerminalAutoApproveWarned: false,
  agentTerminalIgnoreDefaultRules: false,
  // An agent pane running in Yolo runs its commands in its own terminals
  // (on its project's host) without the approval card: it could run them
  // through its own shell tool anyway. Your terminals and other hosts still ask.
  agentTerminalYoloNoAsk: true,
  // Messages between agents of different projects, relayed by Tessel: on, the
  // first message between two agents asks you, at most this many an hour.
  agentRelay: true,
  agentRelayAsk: true,
  agentRelayMax: 30,
  // Background commands (async, or left running): 'one' terminal per agent
  // (its commands share it; one more opens only while a command it left
  // running holds it) or 'each' (a terminal for each). Either closes an
  // extra terminal once its command ends, unless you used it.
  agentTerminalBackground: 'one',
  // As a Live Share guest: the host's agent may ask to run a command here (a card each time).
  liveShareHostCommands: true,
  // Your rules ("Always allow"): key -> true | false | { approve, matchCommandLine }
  // (shared/terminalRules.js); a project's rules ("in this project"): its key -> rules.
  agentTerminalRules: {},
  agentTerminalWorkspaceRules: {},
  // Settings > Orchestration (Orca's coordinator and workers): ask before an
  // agent starts workers (on by default), how many workers one coordinator
  // runs at a time (the rest wait in a queue), how deep workers may nest
  // (1: the lead's workers cannot start more).
  orchestrationConfirmWorkers: true,
  orchestrationMaxWorkers: 4,
  orchestrationMaxDepth: 1,
  // How a Claude or Codex worker starts: in a terminal pane (as always), or
  // as a chat agent (no terminal: its brief and messages are turns).
  orchestrationWorkerMode: 'terminal',
  // A chat agent idle this many minutes has its process stopped (0: never);
  // its next message starts it again, its conversation resumed.
  chatIdleMinutes: 30,
  restoreWorkspaces: true,
  // At launch, the agents and terminals reopened stay asleep (nothing runs)
  // until you open their pane; one still running in the terminal host is
  // kept as it is (agentSleep.js sleepsAtStart).
  startAsleep: false,
  // Tessel's window stays above every other window (the toolbar's pin).
  alwaysOnTop: false,
  // While pinned, how opaque the whole window is (0.2..1, the slider beside the
  // pin): see what is behind Tessel and still read its terminals. 1 = opaque.
  pinOpacity: 1,
  // Set by the first pin: the window is created see-through (next start): the pin's slider then
  // fades only the backgrounds, the text keeps all its opacity (windowGlass.js).
  glassWindow: false,
  // How much one step changes that opacity (Ctrl+wheel, click-through's keys), in %.
  pinOpacityStep: 10,
  // While clicks pass through Tessel, Ctrl+-, Ctrl++, Ctrl+0 and Ctrl+wheel set its
  // opacity from any window; off, that window (a game) keeps them.
  clickThroughKeys: true,
  // The top bar's buttons that are hidden (TOOLBAR_ITEMS, Settings > Accessories).
  toolbarHidden: [],
  resumeAgents: true,
  // What a new project starts (projectLauncher.js): 'ask' (its launcher),
  // 'terminal', 'terminal:<shellId>' or 'agent:<agentId>'.
  projectOpen: 'ask',
  // Windows input method tip for voice typing ('' = whatever is active).
  voiceTip: '',
  // true once you pick a voice language yourself (then we never override it).
  voiceTipChosen: false,
  // The key that turns the active pane's mic on or off (micKey.js; '' = none).
  micKey: 'Ctrl+Shift+M',
  // It works too while another program is in front (micShortcut.js), which then
  // no longer gets that key: only when asked (Discord mutes with Ctrl+Shift+M).
  micKeyEverywhere: false,
  // [{ id, name, command, accent }] agents you add yourself (Tools dialog).
  customAgents: [],
  // [{ id, name, text, enter }] text you send to the active pane from the
  // command palette ("Run: <name>"); enter: also press Enter.
  quickCommands: [],
  // Settings > Agents. { [agent id]: { enabled, command, args, env } }: its
  // own command, arguments, "NAME=value" variables; enabled false hides it.
  agentPrefs: {},
  // Settings > Agents, each agent's default model and effort (Orca's
  // nativeChatSessionOptions): { [agent id]: { model?, valuesByModel:
  // { [model]: { effort } } } }. No model = the agent's own default, no flag.
  agentSessionOptions: {},
  // The account new panes of an agent use on an SSH host (hostAccounts.js):
  // { [host id]: { [agent]: <account folder id> } }; none: the host's own
  // sign-in. A pane started on an account keeps it.
  hostAccountDefaults: {},
  // The agent a new pane starts (Ctrl+Shift+T): '' = the default shell.
  defaultAgent: '',
  // 'manual' (agents ask before acting) or 'yolo' (each agent's own
  // skip-approvals flag, unless you set its arguments yourself).
  agentPermissions: 'manual',
  // Folders where agents always start in Yolo (pane menu > Yolo in this
  // folder), whatever agentPermissions says.
  yoloFolders: [],
  // Keep the computer from sleeping: 'off' | 'agents' (while an agent is
  // working) | 'on' (while Tessel is open).
  keepAwake: 'off',
  // A countdown in Claude's panes until its prompt cache expires, and how
  // long the cache lasts (5 min, or 1 h for a longer cache).
  promptCacheTimer: false,
  // Agent panes named after their conversation (Claude Code's title, Codex's
  // thread name) until you rename them.
  autoTitles: true,
  // Agent sleep: an agent idle this long stops its terminal (its pane and
  // conversation stay; opening the pane resumes it). Off by default.
  agentSleep: false,
  agentSleepMinutes: 30,
  // Update agent CLIs by themselves when a newer version is found, at a safe
  // moment (panes running them idle: restarted in place, conversation
  // resumed). Off by default: Settings > Agents shows an Update button.
  autoUpdateAgents: false,
  promptCacheTtlMs: 300000,
  // The code editor (like Orca's): save by itself a moment after you stop
  // typing (off by default), the minimap, word wrap, preview tabs (a file
  // opened with one click replaces the previous one until you edit it), and
  // the Changes view side by side instead of inline.
  editorAutoSave: false,
  editorAutoSaveDelayMs: 1000,
  // On by default, as in VS Code (a minimap left off before it was the
  // default turns on once: editorMinimapDefault2).
  editorMinimap: true,
  editorMinimapDefault2: true,
  // File icons in the explorer, the editor's tabs, Source Control and Go to
  // file: VS Code's (Seti), 'color' (each type its colour, as in VS Code),
  // 'mono' (the text's colour) or 'off'.
  fileIcons: 'color',
  editorWordWrap: true,
  editorPreviewTabs: true,
  diffSideBySide: false,
  // The left sidebar, like Orca's (same defaults): its Workspace options
  // menu (group, sort, project order, filters, card properties, agent
  // activity layout), the projects shown, the collapsed project groups.
  sidebarGroupBy: 'repo', // 'repo' (Project) | 'none'
  sidebarSortBy: 'recent', // 'name' | 'smart' | 'recent' | 'repo' | 'manual'
  sidebarProjectOrderBy: 'manual', // 'manual' | 'recent'
  showSleepingWorkspaces: true,
  alwaysShowDefaultBranchWorkspace: true,
  hideDefaultBranchWorkspace: false,
  // The sidebar's agent rows: the task (board card) line under each name.
  hideAgentTaskLine: false,
  // The Markdown files line under each project, and the projects whose line
  // is unfolded (project group keys).
  sidebarDocs: true,
  sidebarOpenDocs: [],
  sidebarDocsSort: 'modified', // 'modified' | 'created' | 'name'
  sidebarFilterRepoIds: [],
  sidebarCollapsedGroups: [],
  // Your own groups of projects in the sidebar: [{ id, name, projectIds }].
  sidebarFolders: [],
  // Projects whose "Hiding N discovered worktrees" line is unfolded (folded
  // by default), the worktrees you chose to show per project (project group
  // key 'repo:<id>' -> paths; Tessel hides the ones it did not make), and the
  // projects whose line you closed for good ("Don't show again").
  sidebarExpandedBranches: [],
  sidebarShownWorktrees: {},
  sidebarDismissedWorktreeLines: [],
  worktreeCardProperties: ['ports', 'inline-agents', 'host'],
  // 'host' became a card property after profiles had saved their list: they
  // get it once (the chip was always shown), then your choice is kept.
  worktreeCardHostDefaulted: true,
  agentActivityDisplayMode: 'compact', // 'compact' | 'full'
  // Settings > Appearance > Window & Sidebar (Orca's).
  compactWorktreeCards: false,
  leftSidebarAppearanceMode: 'default', // 'default' | 'match-terminal' | 'tinted'
  leftSidebarTintColor: '#18181b',
  leftSidebarTintOpacity: 0.08,
  // The status bar at the bottom (Orca's) and the indicators it shows.
  statusBarVisible: true,
  statusBarItems: ['ssh', 'resource-usage', 'ports'],
  // Like Orca's (Settings > Editor): the editor's own font ('' = the
  // terminal font), and how diffs show whitespace, unchanged lines and long
  // lines.
  // The editor's font: VS Code's (Consolas) unless one is set, compact (12 px).
  editorFontFamily: '',
  editorFontSize: 12,
  // A browser pane's page zoom unless set in the pane (Ctrl+= / Ctrl+-):
  // Chromium's level, -0.5 = 91 %, a little smaller than Chrome's 100 %.
  browserZoomLevel: -0.5,
  // The compact defaults were applied once to settings saved before them
  // (the editor at 14 px, pages at 100 %).
  compactDefaults: false,
  diffShowWhitespace: false,
  diffCollapseUnchanged: false,
  diffWordWrap: false,

  // Terminal typography and cursor (Orca's defaults).
  fontWeight: 500,
  fontWeightBold: 700,
  lineHeight: 1,
  cursorOpacity: 1,

  // Appearance: the whole app's zoom (Chromium zoom level, 0 = 100 %),
  // unfocused panes dimmed, the dividers between panes, the space around
  // the terminal grid, the mouse hidden while typing, usage percentages
  // used or remaining, git-ignored files in the explorer.
  uiZoomLevel: 0,
  inactivePaneOpacity: 0.9,
  dividerThickness: 3,
  terminalPaddingX: 4,
  terminalPaddingY: 4,
  hideMouseWhileTyping: false,
  usagePercentageDisplay: 'used', // 'used' | 'remaining'
  // Minutes between automatic usage refreshes while the window is in use; 0 = off.
  usageRefreshMinutes: 2,
  // Set once 2 min became the default: a 15 saved before is that old default,
  // not a choice, and becomes 2 (a 15 chosen afterwards stays).
  usageRefreshDefault2: true,
  showGitIgnoredFiles: true,
  // Files: a chain of folders each holding a single folder on one row (VS Code's
  // explorer.compactFolders).
  explorerCompactFolders: true,
  // The Files tab's sections, folded or not (VS Code's explorer): Open
  // Editors and the project's folder.
  explorerOpenEditorsShown: true,
  explorerFolderShown: true,
  // VS Code's Outline and Timeline under the folder: folded at first, their
  // height (the sash above each), the Outline's options (its "..." menu) and
  // the Timeline's sources (its filter).
  explorerOutlineShown: false,
  explorerTimelineShown: false,
  explorerOutlineHeight: 220,
  explorerTimelineHeight: 220,
  explorerOutlineFollowCursor: true,
  explorerOutlineFilterOnType: true,
  explorerOutlineSortBy: 'position', // 'position' | 'name' | 'kind'
  explorerTimelineGit: true,
  explorerTimelineLocal: true,

  // Terminal rendering and interaction. gpuAcceleration: 'auto' (WebGL
  // unless the graphics are software-only; the normal renderer if WebGL
  // fails), 'on' or 'off'. minimumContrastRatio: null = automatic (by the
  // theme's background), 1 = off, else the ratio. wordSeparator '' = xterm's.
  gpuAcceleration: 'auto',
  minimumContrastRatio: null,
  scrollSensitivity: 1.15,
  fastScrollSensitivity: 5,
  focusFollowsMouse: false,
  copyTrimsGutter: true,
  allowOsc52Clipboard: true,
  wordSeparator: '',

  // Notifications (Orca's): the master switch, a bell from a terminal you
  // aren't looking at, nothing for the pane you are looking at, the volume
  // of the alert sound.
  notificationsEnabled: true,
  notifyTerminalBell: false,
  // New issues and pull requests of your projects' GitHub repositories (githubWatch.js).
  githubWatch: true,
  notifySuppressWhenFocused: true,
  notificationVolume: 100,

  // Ask before deleting a workspace (its panes and tasks).
  confirmDeleteWorkspace: true,
  // Where task copies (git worktrees) go: '' = next to the project, in
  // <project>.worktrees; a relative path is inside the project; an absolute
  // one holds a folder per project.
  workspaceDir: '',
  // Branch names of task copies: 'git-username' | 'custom' | 'none'. Tessel
  // keeps its own agent/ prefix by default.
  branchPrefix: 'custom',
  branchPrefixCustom: 'agent',
  sourceControlGroupOrder: 'changes-first',
  // The Changes tab shows files as a folder tree or a flat list (Orca's view mode).
  sourceControlViewMode: 'tree',
  // Settings > Context: exact Claude token counts with the Claude Code
  // sign-in (Anthropic's count_tokens) when no API key is set. Off until the
  // user turns it on: Anthropic may refuse a subscription sign-in there.
  contextClaudeSignIn: false,
  // The same for Gemini models with no local tokenizer: Google's countTokens
  // with the Gemini CLI sign-in, off until the user turns it on.
  contextGeminiSignIn: false
})

export const SIDEBAR_SORTS = ['name', 'smart', 'recent', 'repo', 'manual']
export const WORKTREE_CARD_PROPERTIES = ['ports', 'inline-agents', 'host']
export const STATUS_BAR_ITEMS = ['ssh', 'resource-usage', 'ports']
// The top bar's buttons that can be hidden, in its order (App.vue).
export const TOOLBAR_ITEMS = ['usage', 'notifications', 'pin', 'opacity', 'clickThrough', 'liveShare', 'issues', 'broadcast', 'layout', 'floating', 'leftPanel', 'rightPanel']
export const PIN_OPACITY_STEPS = [5, 10, 20]
export const MAX_LEFT_SIDEBAR_TINT_OPACITY = 0.35

const idList = (v, max = 200) =>
  Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x.length <= 200))].slice(0, max) : null

export const EDITOR_AUTOSAVE_MIN_MS = 250
export const EDITOR_AUTOSAVE_MAX_MS = 10000

// Ranges, as in Orca's settings.
// The choices Settings offers for the automatic usage refresh (0 = off).
export const USAGE_REFRESH_MINUTES = Object.freeze([0, 2, 5, 15, 30, 60])
export const LIMITS = Object.freeze({
  fontWeight: [100, 900],
  fontWeightBold: [100, 900],
  lineHeight: [1, 3],
  cursorOpacity: [0, 1],
  uiZoomLevel: [-3, 5],
  inactivePaneOpacity: [0, 1],
  dividerThickness: [1, 32],
  terminalPaddingX: [0, 512],
  terminalPaddingY: [0, 512],
  scrollSensitivity: [0.5, 3],
  fastScrollSensitivity: [1, 10],
  notificationVolume: [0, 100],
  minimumContrastRatio: [1, 21],
  editorFontSize: [6, 100],
  browserZoomLevel: [-3, 5]
})
export const UI_ZOOM_STEP = 0.5
export const GPU_MODES = ['auto', 'on', 'off']
export const SOURCE_CONTROL_GROUP_ORDERS = ['changes-first', 'staged-first', 'untracked-first']
export const BRANCH_PREFIX_MODES = ['git-username', 'custom', 'none']

// A number of a setting in its range (null when not a finite number).
export function limitNumber(key, v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null
  const [lo, hi] = LIMITS[key]
  return Math.min(hi, Math.max(lo, v))
}

const fresh = () => ({
  ...DEFAULT_SETTINGS,
  customAgents: [],
  quickCommands: [],
  agentPrefs: {},
  agentSessionOptions: {},
  hostAccountDefaults: {},
  yoloFolders: [],
  agentTerminalRules: {},
  agentTerminalWorkspaceRules: {},
  hiddenUsageProviders: [],
  toolbarHidden: [],
  sidebarOpenDocs: [],
  sidebarFilterRepoIds: [],
  sidebarCollapsedGroups: [],
  sidebarFolders: [],
  sidebarExpandedBranches: [],
  sidebarShownWorktrees: {},
  sidebarDismissedWorktreeLines: [],
  worktreeCardProperties: [...DEFAULT_SETTINGS.worktreeCardProperties],
  statusBarItems: [...DEFAULT_SETTINGS.statusBarItems]
})

export const settings = reactive(fresh())

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))

// A shortcut as micKey.js writes it: 'Ctrl+Shift+M', 'F8', '' for none.
export function validMicKey(v) {
  return v === '' || (typeof v === 'string' && /^(Ctrl\+)?(Alt\+)?(Shift\+)?(F([1-9]|1\d|2[0-4])|[A-Z0-9]|Numpad\d|Space|Pause|ScrollLock|Home|End|PageUp|PageDown)$/.test(v))
}

// Merge saved values over the defaults, ignoring anything malformed.
export function loadSettings(saved) {
  if (!saved || typeof saved !== 'object') return
  for (const [key, def] of Object.entries(DEFAULT_SETTINGS)) {
    const v = saved[key]
    if (key === 'hiddenUsageProviders') {
      settings.hiddenUsageProviders = validHiddenUsageProviders(v)
      continue
    }
    if (key === 'customAgents') {
      if (Array.isArray(v)) settings.customAgents = v.filter(validCustomAgent).slice(0, 30)
      continue
    }
    if (key === 'agentPrefs') {
      settings.agentPrefs = validAgentPrefs(v)
      continue
    }
    if (key === 'agentSessionOptions') {
      settings.agentSessionOptions = validSessionOptionSettings(v)
      continue
    }
    if (key === 'hostAccountDefaults') {
      settings.hostAccountDefaults = validHostAccountDefaults(v)
      continue
    }
    if (key === 'yoloFolders') {
      if (Array.isArray(v))
        settings.yoloFolders = [...new Set(v.filter((f) => typeof f === 'string' && f.trim() && f.length <= 1024).map((f) => f.trim()))].slice(0, 100)
      continue
    }
    if (key === 'agentTerminalRules') {
      settings.agentTerminalRules = cleanRules(v)
      continue
    }
    if (key === 'agentTerminalWorkspaceRules') {
      const out = {}
      if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, r] of Object.entries(v).slice(0, 500)) if (k && k.length <= 2000) out[k] = cleanRules(r)
      settings.agentTerminalWorkspaceRules = out
      continue
    }
    if (key === 'agentPermissions' && !['manual', 'yolo'].includes(v)) continue
    if (key === 'agentTerminalBackground' && !['one', 'each'].includes(v)) continue
    if (key === 'agentRelayMax' && ![10, 30, 100].includes(v)) continue
    if (key === 'projectOpen' && !validProjectOpen(v)) continue
    if (key === 'keepAwake' && !['off', 'agents', 'on'].includes(v)) continue
    if (key === 'promptCacheTtlMs' && ![300000, 3600000].includes(v)) continue
    if (key === 'agentSleepMinutes' && !(Number.isInteger(v) && v >= 1 && v <= 1440)) continue
    if (key === 'orchestrationMaxWorkers' && !(Number.isInteger(v) && v >= 1 && v <= MAX_CONCURRENT_LIMIT)) continue
    if (key === 'orchestrationMaxDepth' && !(Number.isInteger(v) && v >= 1 && v <= NESTED_DEPTH_LIMIT)) continue
    if (key === 'orchestrationWorkerMode' && !['terminal', 'chat'].includes(v)) continue
    if (key === 'chatIdleMinutes' && !(Number.isInteger(v) && v >= 0 && v <= 1440)) continue
    if (key === 'pinOpacityStep' && !PIN_OPACITY_STEPS.includes(v)) continue
    if (key === 'toolbarHidden') {
      const list = idList(v)
      if (list) settings.toolbarHidden = list.filter((x) => TOOLBAR_ITEMS.includes(x))
      continue
    }
    if (key === 'pinOpacity' && !(typeof v === 'number' && v >= 0.2 && v <= 1)) continue
    if (
      key === 'editorAutoSaveDelayMs' &&
      !(Number.isInteger(v) && v >= EDITOR_AUTOSAVE_MIN_MS && v <= EDITOR_AUTOSAVE_MAX_MS)
    )
      continue
    if (key === 'quickCommands') {
      if (Array.isArray(v)) settings.quickCommands = v.filter(validQuickCommand).slice(0, 100)
      continue
    }
    if (key === 'sidebarFolders') {
      settings.sidebarFolders = validSidebarFolders(v)
      continue
    }
    if (key === 'sidebarShownWorktrees') {
      settings.sidebarShownWorktrees = validShownWorktrees(v)
      continue
    }
    if (
      key === 'sidebarOpenDocs' ||
      key === 'sidebarFilterRepoIds' ||
      key === 'sidebarCollapsedGroups' ||
      key === 'sidebarExpandedBranches' ||
      key === 'sidebarDismissedWorktreeLines'
    ) {
      const list = idList(v)
      if (list) settings[key] = list
      continue
    }
    if (key === 'worktreeCardProperties' || key === 'statusBarItems') {
      const known = key === 'statusBarItems' ? STATUS_BAR_ITEMS : WORKTREE_CARD_PROPERTIES
      const list = idList(v)
      if (list) settings[key] = list.filter((x) => known.includes(x))
      if (list && key === 'worktreeCardProperties' && saved.worktreeCardHostDefaulted !== true && !list.includes('host'))
        settings.worktreeCardProperties.push('host')
      continue
    }
    if (key === 'sidebarGroupBy' && !['repo', 'none'].includes(v)) continue
    if (key === 'fileIcons' && !['color', 'mono', 'off'].includes(v)) continue
    if (key === 'explorerOutlineSortBy' && !['position', 'name', 'kind'].includes(v)) continue
    if (key === 'explorerOutlineHeight' || key === 'explorerTimelineHeight') {
      if (typeof v === 'number' && Number.isFinite(v)) settings[key] = clamp(Math.round(v), 44, 2000)
      continue
    }
    if (key === 'sidebarSortBy' && !SIDEBAR_SORTS.includes(v)) continue
    if (key === 'sidebarProjectOrderBy' && !['manual', 'recent'].includes(v)) continue
    if (key === 'agentActivityDisplayMode' && !['compact', 'full'].includes(v)) continue
    if (key === 'linksOpenUrlsIn' && !['builtin', 'system'].includes(v)) continue
    if (key === 'leftSidebarAppearanceMode' && !['default', 'match-terminal', 'tinted'].includes(v)) continue
    if (key === 'leftSidebarTintColor' && !(typeof v === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v))) continue
    if (key === 'leftSidebarTintOpacity') {
      if (typeof v === 'number' && Number.isFinite(v)) settings[key] = clamp(v, 0, MAX_LEFT_SIDEBAR_TINT_OPACITY)
      continue
    }
    if (key === 'minimumContrastRatio') {
      // null = automatic; a number is kept in xterm's range.
      if (v === null || v === undefined) settings.minimumContrastRatio = null
      else if (limitNumber(key, v) !== null) settings.minimumContrastRatio = limitNumber(key, v)
      continue
    }
    if (key === 'gpuAcceleration') {
      // Before Orca's 3 choices: gpuRendering on/off. Off stays off; on
      // (the old default) becomes Auto.
      if (GPU_MODES.includes(v)) settings.gpuAcceleration = v
      else if (saved.gpuRendering === false) settings.gpuAcceleration = 'off'
      continue
    }
    if (typeof v !== typeof def) continue
    if (key in LIMITS) {
      settings[key] = limitNumber(key, v) ?? def
      continue
    }
    if (key === 'theme' && !isTheme(v)) continue
    if (key === 'uiLanguage' && !UI_LANGUAGES.some((l) => l.value === v)) continue
    if (key === 'micKey' && !validMicKey(v)) continue
    if (key === 'cursorStyle' && !['block', 'bar', 'underline'].includes(v)) continue
    if (key === 'alertSound' && !['none', 'chime', 'ping'].includes(v)) continue
    if (key === 'usagePercentageDisplay' && !['used', 'remaining'].includes(v)) continue
    if (key === 'usageRefreshMinutes' && !USAGE_REFRESH_MINUTES.includes(v)) continue
    if (key === 'usageRefreshMinutes' && v === 15 && saved.usageRefreshDefault2 !== true) continue
    if (key === 'usageRefreshDefault2') continue
    if (key === 'worktreeCardHostDefaulted') continue
    if (key === 'editorMinimap' && v === false && saved.editorMinimapDefault2 !== true) continue
    if (key === 'editorMinimapDefault2') continue
    if (key === 'sourceControlGroupOrder' && !SOURCE_CONTROL_GROUP_ORDERS.includes(v)) continue
    if (key === 'sourceControlViewMode' && !['tree', 'list'].includes(v)) continue
    if (key === 'branchPrefix' && !BRANCH_PREFIX_MODES.includes(v)) continue
    if (['editorFontFamily', 'wordSeparator', 'branchPrefixCustom'].includes(key) && v.length > 200) continue
    if (key === 'workspaceDir' && v.length > 1000) continue
    settings[key] = v
  }
  settings.fontSize = clamp(Math.round(settings.fontSize), 8, 28)
  settings.scrollback = clamp(Math.round(settings.scrollback), 500, 100000)
  settings.fontWeight = Math.round(settings.fontWeight)
  settings.fontWeightBold = Math.round(settings.fontWeightBold)
  settings.dividerThickness = Math.round(settings.dividerThickness)
  settings.notificationVolume = Math.round(settings.notificationVolume)
  // Settings saved before the compact defaults: the editor's old default
  // (14 px) becomes the new one, once (pages: App.vue deserializeNode).
  if (!saved.compactDefaults && saved.editorFontSize === 14) settings.editorFontSize = DEFAULT_SETTINGS.editorFontSize
}

// Resets preferences; your custom agents and quick commands are kept.
export function resetSettings() {
  const keep = {
    customAgents: settings.customAgents,
    quickCommands: settings.quickCommands,
    agentPrefs: settings.agentPrefs,
    agentSessionOptions: settings.agentSessionOptions,
    hostAccountDefaults: settings.hostAccountDefaults
  }
  Object.assign(settings, fresh(), keep)
}

// { [agent id]: { enabled?, command?, args?, env? } } from storage: only
// well-formed entries, strings trimmed to sane sizes.
// sidebarShownWorktrees: { 'repo:<id>': [paths] }, anything else dropped.
// [{ id, name, projectIds }] from storage: bounded, one group per project.
export function validSidebarFolders(v) {
  if (!Array.isArray(v)) return []
  const out = []
  const seenIds = new Set()
  const taken = new Set()
  for (const f of v.slice(0, 60)) {
    if (!f || typeof f.id !== 'string' || !f.id || f.id.length > 64 || seenIds.has(f.id)) continue
    const name = typeof f.name === 'string' ? f.name.trim().slice(0, 80) : ''
    if (!name) continue
    seenIds.add(f.id)
    const ids = Array.isArray(f.projectIds) ? f.projectIds : []
    const projectIds = [...new Set(ids.filter((x) => typeof x === 'string' && x && x.length <= 200 && !taken.has(x)))].slice(0, 300)
    projectIds.forEach((x) => taken.add(x))
    out.push({ id: f.id, name, projectIds })
  }
  return out
}

export function validShownWorktrees(v) {
  const out = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out
  for (const [key, paths] of Object.entries(v).slice(0, 500)) {
    if (key.length > 200 || !Array.isArray(paths)) continue
    const list = [...new Set(paths.filter((p) => typeof p === 'string' && p && p.length <= 1024))].slice(0, 500)
    if (list.length) out[key] = list
  }
  return out
}

// { [host id]: { claude?, codex?: <account folder id> } } from storage.
export function validHostAccountDefaults(v) {
  const out = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out
  for (const [hostId, agents] of Object.entries(v).slice(0, 200)) {
    if (!/^[\w-]{1,80}$/.test(hostId) || !agents || typeof agents !== 'object' || Array.isArray(agents)) continue
    const e = {}
    for (const agent of ['claude', 'codex']) if (typeof agents[agent] === 'string' && /^[0-9a-z]{1,40}$/.test(agents[agent])) e[agent] = agents[agent]
    if (Object.keys(e).length) out[hostId] = e
  }
  return out
}

export function validAgentPrefs(v) {
  const out = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out
  for (const [id, p] of Object.entries(v).slice(0, 100)) {
    if (!/^[\w.-]{1,60}$/.test(id) || !p || typeof p !== 'object') continue
    const e = {}
    if (typeof p.enabled === 'boolean') e.enabled = p.enabled
    for (const f of ['command', 'args']) if (typeof p[f] === 'string' && p[f].length <= 2000) e[f] = p[f]
    if (typeof p.env === 'string' && p.env.length <= 16384) e.env = p.env
    out[id] = e
  }
  return out
}

export function validQuickCommand(q) {
  return (
    q &&
    typeof q.id === 'string' &&
    typeof q.name === 'string' &&
    q.name.trim() &&
    typeof q.text === 'string' &&
    q.text.trim() &&
    q.text.length <= 20000 &&
    typeof q.enter === 'boolean'
  )
}

export function validCustomAgent(a) {
  return (
    a &&
    typeof a.id === 'string' &&
    typeof a.name === 'string' &&
    a.name.trim() &&
    typeof a.command === 'string' &&
    a.command.trim() &&
    (a.accent === undefined || typeof a.accent === 'string')
  )
}

export function fontStack(family) {
  return `"${family}", "Cascadia Mono", Consolas, "Courier New", monospace` // i18n-ignore
}

// The editor's font: its own when set (a CSS font list is taken as it is,
// a single name is quoted), else the terminal's.
// VS Code's editor font on Windows (its editor.fontFamily default).
export const VSCODE_EDITOR_FONT = "Consolas, 'Courier New', monospace" // i18n-ignore
export function editorFontStack(s) {
  const own = String(s.editorFontFamily || '').trim()
  if (!own) return VSCODE_EDITOR_FONT
  const first = own.includes(',') || /^["']/.test(own) ? own : `"${own.replace(/"/g, '')}"`
  return `${first}, "Cascadia Mono", Consolas, "Courier New", monospace` // i18n-ignore
}

export { clamp }
