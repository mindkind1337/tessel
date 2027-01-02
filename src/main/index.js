import { createFileDownload } from './fileDownload'
import { createExplorerImport } from './explorerImport'
import { createDragOut } from './dragOut'
import { createWheelHook } from './wheelHook'
import { createPinWatch } from './pinWatch'
import { createSnapFrame } from './snapFrame'
import { app, BrowserWindow, Menu, ipcMain, globalShortcut, clipboard, nativeImage, dialog, Notification, shell, powerSaveBlocker, powerMonitor, safeStorage, webContents, session, utilityProcess, desktopCapturer, systemPreferences } from 'electron'
import { holdClaudeDefaultModel } from './claudeDefaultModel'
import { join, isAbsolute, dirname, basename, resolve as resolvePath, sep } from 'path'
import os from 'os'
import { createMicShortcut } from './micShortcut'
import fs from 'fs'
import { spawn } from 'child_process'
import { readDefaultPolicy, relaxShell } from './psPolicy'
import { loadTasks, loadBoard, saveTasks } from './taskBoardPersistence'
import { createAutomations } from './automations'
import { createRemotePromptWriter } from './automationRemotePrompt'
import { trimEvents, isEvent, isActivityText, mergeSavedActivity } from '../shared/activity'
import { createActivityArchive } from './activityArchive'
import { agentModel, agentModelLive, watchModelFiles } from './agentModel'
import { createRemoteModelReader, remoteAgentModel } from './remoteAgentModel'
import { createHostModelLister } from './hostModelList'
import { createRemoteSchedules } from './agentSchedules'
import { createRemoteChildren } from './remoteAgentChildren'
import { createCodexAccounts } from './codexAccounts'
import { createClaudeAccounts } from './claudeAccounts'
import { oldClaudeSessions as findOldClaudeSessions } from './claudeSwitchSessions'
import { createProviderLogin } from './providerLogin'
import { removeTreeSync } from './removeTree'
import { createProviderAccounts } from './providerAccounts'
import { createAccountUsage } from './providerAccountUsage'
import { registerProviderUsage } from './providerUsageIpc'
import { createProviderCredentials } from './providerCredentials'
import { createAccountSessions, readChildrenHere } from './providerAccountSessions'
import { createCommandLookup } from './commandLookup'
import { createSessionLister } from './sessionListClient'
import { listSessions, findCodexSession } from './agentSessions'
import { postToInbox } from './agentInbox'
import { hooksStatus } from './teamHooksStatus'
import { createAgentStateStore } from './agentStateStore'
import { createCodexTurnEnd, allowedCodexHome, TURN_END_CHECK_MS } from './codexTurnEnd'
import { createUsageStatsTracker } from './usageStatsTracker'
import { copyUsageImage } from './usageClipboard'
import { registerIssueServices } from './issueServicesIpc'
import { createChosenRepos, createGithubService } from './githubService'
import { createRemoteHosts, registerRemoteHosts, findSshExe } from './remoteHosts'
import { remoteProjectLaunch, validateRemotePath } from './remoteProject'
import { createSshRemote } from './ssh/sshRemote'
import { createTmuxInstaller } from './ssh/remoteTmux'
import { loadBundledTmux, bundledTmuxDir } from './ssh/bundledTmux'
import { loadBundledHost, bundledHostDir } from './host/bundled'
import { STORE_FILE_NAME as SSH_HOST_KEYS_FILE } from './ssh/hostKeyStore'
import { createAddProject, registerAddProject } from './addProject'
import { createSshAskpass, registerSshAskpass, askpassExePath } from './sshAskpass'
import { createAskpassPipeHost } from './askpassPipeHost'
import { createRemoteFs, registerRemoteFs, remoteRootsOfLayout, SESSION_PREFIX as REMOTE_FS_PREFIX } from './remoteFs'
import { createRemoteAccounts, publicDetection, chatsOnLogin, copyPolicy as copyRemotePolicy } from './remoteAgent/remoteAccounts'
import { createSignedInPlaces, copilotRows } from './signedInPlaces'
import { createWslAccounts } from './wslAccounts'
import { createUsageProviderSources } from './usageProviderSources'
import { createGitTrust, setGitTrust } from './gitSafety'
import { cleanCommitRoots, commitRootAllowed } from '../shared/commitRoots'
import { createWorktreeList, chosenRootsOfLayout, localRepoRootsOfLayout } from './worktreeList'
import { createWorktreeCleanup } from './worktreeCleanup'
import { isRemotePath } from '../shared/remotePath'
import { isLsharePath } from '../shared/liveSharePath'
import { lshareArg, pickFs, localOnlyFor } from './liveShare/guestRouting'
import { createGuestFs } from './liveShare/guestFs'
import { createShareUsage } from './liveShare/shareUsage'
import { createRelay } from './liveShare/shareRendezvous'
import { STATUS_PROVIDERS } from '../shared/agentStateModel'
import { prepareAgentStateHooks } from './agentStateSetup'
import { assessNeeds } from './tesselNeeds'
import { createClaudeUsageReport } from './claudeUsageReport'
import { createJobCost } from './jobCost'
import { resolveFiles, codeGotoArg, listProjectFiles, defaultWslDistro } from './fileOpen'
import { openFileOutside, codeLaunch, codeCmdFor } from './filesOpen'
import { statChatPaths, openChatPath, revealChatPath } from './chatFileOpen'
import { titleBarColors } from '../shared/themePalettes'
import { createThemedDialog } from './themedDialog'
import { geminiSessionExists, qwenSessionExists, resumeTarget, findAgentSession } from './agentResume'
import { paneEnv } from './paneEnv'
import { readForView, readImageForView, openPdfWindow } from './fileView'
import { createPreviewServer } from './htmlPreviewServer'
import { createBuildId, formatBuild } from './buildId'
import { createAgentRelay } from './agentRelay'
import { readForEdit, statForEdit, writeForEdit, headContent, createFileWatcher } from './editorFiles'
import * as explorer from './explorer'
import { extraToolDirs, withToolDirs } from './toolDirs'
import { AGENT_INSTALLS, checkInstall } from './agentInstalls'
import { createInstallLogs } from './installLog'
import { writeBoardRule } from './agentMemory'
import { claudeImageFile, codexImageFile, isPastedImage, isSavedPaste, PASTE_DIR } from './pastedImages'
import { createSitePermissions } from './sitePermissions'
import { createBrowserGuests, BROWSER_PARTITION, BROWSER_PARTITION_AGENT } from './browserGuest'
import { listBrowsersForImport, importFromProfile, importFromFile } from './cookieImport/importer'
import { detectBrowsers as detectBrowsersForImport } from './cookieImport/detect'
import { cleanStaleCopies } from './cookieImport/chromium'
import { createFileTokens } from './cookieImport/fileTokens'
import { createImportHistory } from './cookieImport/history'
import { registerPasswordManager } from './browserPasswordManager'
import { createAgentBrowser } from './agentBrowser'
import { createAgentTerminal } from './agentTerminal'
import { createAgentAccounts } from './agentAccounts'
import { createChatSessions } from './chat/sessions'
import { remoteSpawnAvailable, remoteSpawnFor } from './chat/remoteProcess'
import { remoteSessionDetails, remoteTranscriptExists } from './chat/remoteTranscripts'
import { createRemoteSkills } from './chat/remoteSkills'
import { createChatImages } from './chat/chatImages'
import { createChatImageActions } from './chat/chatImageActions'
import { transcriptHomeFor } from './chat/transcriptHistory'
import { createTranscriptViews, findTranscriptViewFile } from './chat/transcriptView'
import { createTerminalConversations } from './chat/terminalConversations'
import { createTerminalSkills } from './chat/terminalSkills'
import { createSessionSearch } from './sessionSearch/index.js'
import { createClaudeChat } from './chat/claudeChat'
import { createCodexChat } from './chat/codexChat'
import { createOpencodeChat } from './chat/opencodeChat'
import { createServerPidFile, reapOpencodeServers } from './chat/opencodeServers'
import { createChatTrust } from './chat/chatTrust'
import { createAgentFolderTrust } from './agentFolderTrust'
import { createRemoteAgentFolderTrust } from './remoteAgent/remoteAgentFolderTrust'
import { createWorkerCopies } from './chat/workerCopies'
import { createLogger, describe } from './logger'
import { guardIpc, mainFrameSender } from './ipcGuard'
import { cleanEnv } from './cleanEnv'
import { createPtyClient } from './ptyClient'
import { watchLoopLag } from './loopLag'
import { watchWindowMemory } from './windowMemoryWatch'
import { createIpcTiming } from './ipcTiming'
import { paneOpenLine } from '../shared/paneTiming'
import { createStatusMemo } from './agentStatusMemo'
import { waitForShim } from './remoteAgent/shimWait'
import { PANE_HISTORY_CHARS } from '../shared/paneHistory'
import { registerLiveShare } from './liveShare'
import { createPasteImages, isImageFile, PASTE_LIMITS, pngSize } from './liveShare/sharePaste.js'
import { listProcesses, treeOf, waitForExit, killPids, listProcessNames, runningWork, stopProcessSnapshots, pidRunning } from './processTree'
import { pipeName, trimBuffer } from './ptyProtocol'
import { createUpdater } from './updater'
import { createInstallCount } from './installCount'
import { createDevUpdate, devRestartCommand } from './devUpdate'
import { buildBackup, inspectBackup, stageImport, hasPendingImport, applyPendingImport, layoutHeld, releaseLayoutHeld } from './settingsBackup'
import { createAgentUpdates } from './agentUpdates'
import { createUpdateRunner, fakeSpawn, classifyFailure } from './agentUpdateRunner'
import { createUpdateHistory } from './agentUpdateHistory'
import crypto from 'crypto'
import {
  gitInfo,
  createWorktree,
  listMcp,
  addMcp,
  removeMcp,
  testMcp,
  testMcpSpec,
  copyMcp,
  hklFromTip,
  runAgentCommand
} from './agentTools'
import { startSignIn, signInStatus, activeSignIns, cancelSignIn, cancelAllSignIns, signInState } from './mcpSignIn'
import { createTesselAccount, findAppLink, ACCOUNT_URL } from './tesselAccount'
import { createSettingsSync } from './settingsSync'
import { createTesselApps } from './tesselApps'
import { OLD_GOOGLE_SERVER, createRetireOldGoogle } from './tesselApps/retireOldGoogle'
import { otherConnectorsOff } from '../shared/otherConnectors'
import { listAgyPlugins, setAgyPlugin, removeAgyPlugin } from './agyPlugins'
import { createMusePlugins } from './musePlugins'
import {
  listSkills,
  packageFromFolder,
  packageFromGithub,
  packageForUpdate,
  installSkill,
  removeSkill,
  isSkillPath,
  createSkillSources,
  dropStaleSources,
  getPackage
} from './skillsManager'
import { createSkillHistory } from './skillHistory'
import { createProviderUsage } from './providerUsage'
import { createClaudePlanCheck } from './claudePlanCheck'
import { createCountWorker } from './contextCost/workerClient'
import { createHfTokenizers } from './contextCost/hfTokenizers'
import { createAnthropicCounter } from './contextCost/anthropic'
import { createGeminiCounter } from './contextCost/gemini'
import { createXaiCounter, createResponsesCounter, OPENAI_INPUT_TOKENS_URL } from './contextCost/apis'
import { createCountAuths, createSignIns, claudeSettingsEnvs } from './contextCost/auth'
import { createOllamaCounter } from './contextCost/ollama'
import { createContextCounter, createCountCache } from './contextCost/counts'
import { createContextCost } from './contextCost'
import { createProjectDocs } from './projectDocs'
import { createSkillUpdates } from './skillUpdates'
import { reviewInfo, reviewDiff, reviewMerge, reviewRemove, reviewCommit, reviewPush, setLeftoverStore } from './review'
import { createLeftoverStore } from './worktreeLeftover'
import * as scm from './sourceControl'
import { createLocalHistory } from './localHistory'
import { runHeadless, cancelHeadless, resolveProgram } from './agentHeadless'
// Every execFile of this file starts its program from a worker thread
// (spawnOffThread.js): a start blocks the thread that makes it, seconds on a
// busy PC.
import { execFileOff as execFile, spawnOff } from './spawnOffThread'
import { createCommitMessageGeneration } from './commitMessageGeneration'
import { createModelLister } from './agentModelList'
import { takeTeamAcks } from './teamAcks'
import { writeJsonSafe, readJsonSafe, writeFileAtomic } from './safeJson'
import { addNotices, writeCurrentTeams, retireOldTeams } from './teamNotices'
import { JSON_AGENTS, jsonAgentHasServer, setJsonAgentServer, teamToolsEntry } from './jsonAgents'
import { detectAgents, KNOWN_AGENT_IDS } from './agentDetect'
import { createAgentStateRulesFile } from './agentStateRulesFile'
import { OVERRIDE_FILE_NAME } from '../shared/agentStateRules'
import { createPortScanner } from './workspacePorts'
import { createResourceCollector } from './resourceUsage'
import { newTeamSecret, setTeamSecret, revokeTeamSecret, teamSecretOf, verifyRequest } from './teamAuth'
import { publishTeamTasks, forgetPublishedTasks, takeTeamRequests, finishTeamRequests, releaseTeamRequests, messageStatuses, writeBoardPanes, toolsAlive, writeRoster, writeTeamAnswer, publishWorkers } from './teamTasks'
import {
  writeServerScript,
  installClaudeHooks,
  installCodexHooks,
  installGeminiHooks,
  installCopilotHooks,
  installOpencodePlugin,
  installKimiHooks,
  APPS_ARGS,
  APPS_SERVER_NAME,
  installCodexServer,
  installGrokServer,
  unsafePath,
  claudeServerPresent,
  claudeServerExists,
  removeTeamHooks,
  SERVER_NAME,
  OLD_SERVER_NAME,
  splitCodexConfig
} from './teamInstall'
import { findNode, noNodeError } from './nodePath'
import { remoteToolsReason as remoteToolsReasonText, remoteInstallErrorFor, REMOTE_TOOLS_CODES } from './remoteToolsReason'
import { removeStatusHooks, STATUS_HOOK_AGENTS } from './agentStatusHooks'
import teamServerSource from './teamMcp/server.cjs?raw'
import remoteShimSource from './remoteAgent/tessel-shim.cjs?raw'
import { BIN_NAME, REMOTE_AGENT_PROVIDERS, createShimInstaller, instanceName, newRemoteToken, readInstallId, remoteProjectDataDir, remoteServerEnv, createRemoteAgentCheck, codexKnownArg } from './remoteAgent/remoteAgentSetup'
import { ensureInbox, takeInbox, removeInbox } from './leadInbox'
import { t, setLanguage as setMainLanguage, currentLocale, onLanguageChange } from './i18n'
import { createCliServer, CliError } from './cliServer'
import { createCliBridge } from './cliBridge'
import { createCloseGuard } from './closeGuard'
import { installRendererRecovery } from './rendererRecovery'
import { cleanPsOutput, PS_QUIET_PRELUDE } from './psOutput'
import { prepareAntigravityContinue } from './antigravityIdeHistory'
import { createCliInstaller, createUserPathRegistry, cliBinDir, cliCommandName, cliScriptPath, cliLauncherPath, iniText, readRegistryPathSync } from './cliInstall'
import {
  ensureTeamChannel,
  pollTeamChannel,
  ackTeamDelivery,
  holdTeamDelivery,
  releaseTeamDelivery,
  readTeamArchive
} from './teamChannel'

// Many services each clean up on will-quit (more than Node's warning limit
// of 10): expected, not a leak.
app.setMaxListeners(40)

// ---------------------------------------------------------------------------
// PTY registry
// ---------------------------------------------------------------------------
/** @type {Map<string, import('node-pty').IPty>} */
// Data folders: the installed app keeps its workspaces, settings and tasks in
// %APPDATA%\tessel, the dev build in %APPDATA%\tessel-dev. Separate, so both
// can be open at once (each allows one copy of itself) without overwriting
// each other's layout or resuming the same agent conversations twice.
// TESSEL_USER_DATA overrides it (used for testing without touching your
// real workspaces).
const DATA_DIR = app.isPackaged ? 'tessel' : 'tessel-dev'
app.setPath('userData', process.env.TESSEL_USER_DATA || join(app.getPath('appData'), DATA_DIR))
// Settings the user imported (settingsBackup.js) were staged by the last run: put them
// in place now, before anything reads the data folder, and only if no other Tessel
// is running on it (the lock is the one Tessel takes at start anyway).
const importApplied = (() => {
  try {
    const dir = app.getPath('userData')
    if (!hasPendingImport(dir)) return null
    return app.requestSingleInstanceLock() ? applyPendingImport({ dir }) : { locked: true }
  } catch (err) {
    return { error: err.message }
  }
})()
// Started by the tessel command (src/cli/tessel.js): its environment is a
// clean one without the terminal's PATH; PATH comes from the registry, as a
// Start-menu launch has it, so panes and agents never inherit a terminal's.
if (process.env.TESSEL_STARTED_BY_CLI === '1') {
  delete process.env.TESSEL_STARTED_BY_CLI
  const sysRoot = process.env.SystemRoot || 'C:\\Windows'
  process.env.PATH =
    readRegistryPathSync() || [join(sysRoot, 'System32'), sysRoot, join(sysRoot, 'System32', 'Wbem'), join(sysRoot, 'System32', 'WindowsPowerShell', 'v1.0')].join(';')
}

// Chromium caches and per-run files are never copied between data folders.
const NOT_COPIED = [
  'update-installed.json',
  'logs',
  'Cache',
  'Code Cache',
  'GPUCache',
  'DawnGraphiteCache',
  'DawnWebGPUCache',
  'lockfile',
  'session-search'
]
function copyUserData(from, to, skip) {
  const copyDir = (src, dest) => {
    fs.mkdirSync(dest, { recursive: true })
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue
      const s = join(src, entry.name)
      const d = join(dest, entry.name)
      try {
        if (entry.isDirectory()) copyDir(s, d)
        else if (entry.isFile()) fs.copyFileSync(s, d)
      } catch {
        /* locked or unreadable: skip it */
      }
    }
  }
  try {
    copyDir(from, to)
    return true
  } catch {
    return false /* best-effort: start fresh */
  }
}

// First start with a new data folder: bring the data along.
// - Installed app: the app was called Shell Panels and kept its data in
//   %APPDATA%\shell-panels; copy it (not the old terminal host's token).
// - Dev build: until 1.2.1 it shared %APPDATA%\tessel with the installed app.
//   The dev build takes those workspaces (and the terminal host token, so it
//   re-attaches to the terminals still running), and the installed app's
//   copy loses its workspace list (kept in a backup), so the two don't reopen
//   the same panes and agent conversations.
function migrateUserData() {
  if (process.env.TESSEL_USER_DATA) return
  const to = app.getPath('userData')
  if (fs.existsSync(to)) return
  const appData = app.getPath('appData')
  if (app.isPackaged) {
    const from = join(appData, 'shell-panels')
    if (fs.existsSync(from)) copyUserData(from, to, new Set(['pty-host.token', ...NOT_COPIED]))
    return
  }
  const shared = join(appData, 'tessel')
  if (!fs.existsSync(shared)) return
  if (!copyUserData(shared, to, new Set(NOT_COPIED))) return
  const layout = join(shared, 'workspace-layout.json')
  try {
    const data = JSON.parse(fs.readFileSync(layout, 'utf8'))
    fs.copyFileSync(layout, join(shared, 'workspace-layout.before-dev-split.json'))
    data.workspaces = []
    delete data.tree
    fs.writeFileSync(layout, JSON.stringify(data, null, 2))
  } catch {
    /* no layout there: nothing to split */
  }
}
migrateUserData()
// A CLAUDE_CONFIG_DIR inherited from a session on an added account (Tessel
// started from its terminal) is that account's folder: never taken for the
// system's, by usage, history or new sessions.
{
  const inherited = process.env.CLAUDE_CONFIG_DIR
  const own = (p) => (process.platform === 'win32' ? p.toLowerCase() : p)
  const accountsDir = join(app.getPath('userData'), 'claude-accounts')
  if (inherited && isAbsolute(inherited) && (own(resolvePath(inherited)) + sep).startsWith(own(resolvePath(accountsDir)) + sep)) delete process.env.CLAUDE_CONFIG_DIR
}

let mainWindow = null

// Windows caches a taskbar or shortcut icon by its file's path, so a new
// icon at the same path keeps showing the old one. The dev build uses a copy
// named after its content (userData\icons\icon-dev-<hash>.ico): a changed
// icon gets a new path, never a cached image. Older copies are removed.
let devIconCopyPath = null
function devIconCopy(file) {
  if (devIconCopyPath) return devIconCopyPath
  try {
    const bytes = fs.readFileSync(file)
    const hash = crypto.createHash('sha1').update(bytes).digest('hex').slice(0, 10)
    const dir = join(app.getPath('userData'), 'icons')
    fs.mkdirSync(dir, { recursive: true })
    const out = join(dir, `icon-dev-${hash}.ico`)
    if (!fs.existsSync(out)) fs.writeFileSync(out, bytes)
    for (const f of fs.readdirSync(dir)) {
      if (/^icon-dev-[0-9a-f]+\.ico$/.test(f) && f !== basename(out)) fs.rmSync(join(dir, f), { force: true })
    }
    devIconCopyPath = out
  } catch {
    devIconCopyPath = file
  }
  return devIconCopyPath
}

// The dev build uses a yellow copy of the icon (window, taskbar, Start menu
// shortcut), so it can't be mistaken for the installed app.
function appIconPath() {
  const devIco = join(__dirname, '../../build/icon-dev.ico')
  if (!app.isPackaged && fs.existsSync(devIco)) return devIconCopy(devIco)
  const ico = join(__dirname, '../../build/icon.ico')
  return fs.existsSync(ico) ? ico : join(__dirname, '../../build/icon.png')
}

// Our own taskbar identity. Without it, Windows groups the dev build under
// electron.exe and shows Electron's icon; with it, the taskbar uses ours. The
// installed app uses the installer's id so its Start menu shortcut, taskbar
// button and notifications line up.
const APP_ID = app.isPackaged
  ? 'com.jeanclaudetrottier.tessel'
  : 'com.jeanclaudetrottier.tessel.devtiles'
if (process.platform === 'win32') app.setAppUserModelId(APP_ID)

// Logs: %APPDATA%\\tessel\\logs\\tessel.log (rotated, 1 MB x 4).
const log = createLogger({ dir: join(app.getPath('userData'), 'logs') })
if (importApplied) {
  if (importApplied.locked) log.warn('backup', 'imported settings wait: another Tessel is using the data folder, they are applied at the next start') // i18n-ignore
  else if (importApplied.error) log.warn('backup', `imported settings not applied: ${importApplied.error}`) // i18n-ignore
  else log.info('backup', `imported settings applied: ${importApplied.applied.length} file(s)${importApplied.failed.length ? `, ${importApplied.failed.length} failed` : ''}`) // i18n-ignore
}

// When this process started (the startup line in the log, pty:reconcile),
// when its code had run (a dev build just rebuilt is read slowly the first
// time: the antivirus checks the new file), when it held the instance lock
// with the app ready, and when it reached the terminal host.
const processStartedAt = Date.now() - Math.round(process.uptime() * 1000)
let mainCodeLoadedAt = 0
let runningAt = 0
let hostConnectedAt = 0

// How long each IPC handler holds this process (ipcTiming.js): a long one is
// named in the log, and in the stall reports below.
const ipcTiming = createIpcTiming({ log: (msg) => log.warn('app', `main process: ${msg}`) })

// This process's stalls in the log (loopLag.js), next to the terminal host's
// in pty-host.log: both at once point at the whole PC, one alone at it.
watchLoopLag({ log: (msg) => log.warn('app', `main process: ${msg}`), extra: () => ipcTiming.slowestRecent() })

// The window's page growing out of bounds, in the log with the project it
// shows (windowMemoryWatch.js; the name comes with each layout save).
let shownProject = ''
watchWindowMemory({
  pid: () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents.getOSProcessId() : 0),
  metrics: () => app.getAppMetrics(),
  log: (msg) => log.warn('window', msg),
  context: () => (shownProject ? `project shown: ${shownProject}` : '')
})

// Every IPC channel below (and the register*(ipcMain) modules') answers only
// the main window's own page, never a browser page or a frame (ipcGuard.js).
// Installed before the first channel is registered. The built-in browser's
// channels too (they check the window again themselves, browserGuest.js).
guardIpc(ipcMain, { isTrustedSender: mainFrameSender(() => mainWindow), log, measure: ipcTiming.measure })

// Kept for older call sites: everything it reports is an error.
function logCrashContext(message) {
  log.error('main', message)
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

// Discover shells that actually exist on this machine.
function discoverShells() {
  const candidates = []
  const sysRoot = process.env.SystemRoot || 'C:\\Windows'
  const pf = process.env.ProgramFiles || 'C:\\Program Files'

  const list = [
    {
      id: 'powershell',
      name: 'Windows PowerShell',
      file: join(sysRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      args: ['-NoLogo']
    },
    {
      id: 'pwsh',
      name: 'PowerShell 7',
      file: join(pf, 'PowerShell', '7', 'pwsh.exe'),
      args: ['-NoLogo']
    },
    { id: 'cmd', name: 'Command Prompt', file: join(sysRoot, 'System32', 'cmd.exe'), args: [] },
    {
      id: 'gitbash',
      name: 'Git Bash',
      file: join(pf, 'Git', 'bin', 'bash.exe'),
      args: ['--login', '-i']
    },
    { id: 'wsl', name: 'WSL', file: join(sysRoot, 'System32', 'wsl.exe'), args: [] }
  ]

  for (const s of list) {
    try {
      if (fs.existsSync(s.file)) candidates.push(s)
    } catch {
      /* ignore */
    }
  }
  // Fallback: always offer cmd even if the probe failed.
  if (!candidates.length) {
    candidates.push({ id: 'cmd', name: 'Command Prompt', file: 'cmd.exe', args: [] })
  }
  return candidates
}

let shellCache = null
function getShells() {
  if (!shellCache) shellCache = discoverShells()
  return shellCache
}
// Windows PowerShell left on its default script policy (Restricted): its
// panes run with RemoteSigned for themselves, so npm's commands (npm, claude,
// codex...) start there (psPolicy.js). Read as Tessel starts, before the
// first panes open.
readDefaultPolicy().then((relax) => {
  if (relax && relaxShell(getShells().find((s) => s.id === 'powershell')))
    log.info('shell', 'Windows PowerShell is on its default script policy (Restricted): its panes run with RemoteSigned for themselves, so npm, claude and codex can start')
})

// ---------------------------------------------------------------------------
// AI agent presets
// ---------------------------------------------------------------------------
// An "agent" is a CLI launched inside a normal shell pane (e.g. Claude Code).
// We detect which agent CLIs are actually on PATH so the UI can offer only the
// ones that will run, while still listing the rest as unavailable.
// Known agent CLIs. `install` lists the steps the Install button runs in a new
// pane when the agent isn't found on PATH (joined for the pane's shell).
const AGENT_PRESETS = [
  {
    id: 'claude',
    name: 'Claude Code',
    command: 'claude',
    accent: '#d97757',
    install: ['npm install -g @anthropic-ai/claude-code']
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    command: 'codex',
    accent: '#10a37f',
    install: ['npm install -g @openai/codex']
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    command: 'gemini',
    accent: '#4285f4',
    install: ['npm install -g @google/gemini-cli']
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    command: 'opencode',
    accent: '#e8e8e8',
    install: ['npm install -g opencode-ai']
  },
  {
    id: 'qwen',
    name: 'Qwen Code',
    command: 'qwen',
    accent: '#7c5cff',
    install: ['npm install -g @qwen-code/qwen-code']
  },
  {
    id: 'copilot',
    name: 'GitHub Copilot CLI',
    command: 'copilot',
    accent: '#8957e5',
    install: ['npm install -g @github/copilot']
  },
  {
    id: 'kimi',
    name: 'Kimi Code',
    command: 'kimi',
    accent: '#3b82f6',
    // Kimi Code's own installer (the pip kimi-cli is no longer maintained).
    ...AGENT_INSTALLS.kimi,
    // The old pip kimi-cli answers to "kimi" too (and only says it is no
    // longer maintained): found there, Kimi Code is not installed.
    notFrom: /[\\/](Python\d*[\\/]Scripts|local-packages[\\/][^\\/]+[\\/]Scripts)[\\/]kimi(\.exe)?$/i
  },
  {
    id: 'ollama',
    name: 'Ollama',
    command: 'ollama',
    accent: '#f5f5f5',
    install: ['winget install --id Ollama.Ollama -e']
  },
  {
    id: 'cline',
    name: 'Cline',
    command: 'cline',
    accent: '#6ea8fe',
    install: ['npm install -g cline']
  },
  {
    id: 'amp',
    name: 'Amp',
    command: 'amp',
    accent: '#f34e3f',
    install: ['npm install -g @ampcode/cli']
  },
  {
    id: 'cursor',
    name: 'Cursor CLI',
    // `agent` is also a Grok alias. Cursor keeps its distinctive CLI name.
    command: 'cursor-agent',
    accent: '#a3a3a3',
    ...AGENT_INSTALLS.cursor
  },
  {
    id: 'grok',
    name: 'Grok Build',
    command: 'grok',
    accent: '#b8b8b8',
    ...AGENT_INSTALLS.grok
  },
  {
    id: 'pi',
    name: 'Pi',
    command: 'pi',
    accent: '#cf7cdb',
    install: ['npm install -g --ignore-scripts @earendil-works/pi-coding-agent']
  },
  {
    id: 'droid',
    name: 'Factory Droid',
    command: 'droid',
    accent: '#f08050',
    install: ['npm install -g @factory/cli']
  },
  {
    id: 'crush',
    name: 'Crush',
    command: 'crush',
    accent: '#ff79c6',
    install: ['npm install -g @charmland/crush']
  },
  {
    id: 'goose',
    name: 'Goose',
    command: 'goose',
    accent: '#e4b65b',
    ...AGENT_INSTALLS.goose
  },
  {
    id: 'auggie',
    name: 'Auggie',
    command: 'auggie',
    accent: '#67c5ad',
    // Augment currently documents Windows through WSL, not native setup.
    ...AGENT_INSTALLS.auggie
  },
  {
    id: 'aider',
    name: 'Aider',
    command: 'aider',
    accent: '#14b014',
    ...AGENT_INSTALLS.aider
  },
  // More agents Orca knows (its catalog, MIT). Only installers we are sure
  // of (agentInstalls.js); the others: a link to their install page.
  {
    id: 'openclaude',
    name: 'OpenClaude',
    command: 'openclaude',
    accent: '#d9a077',
    ...AGENT_INSTALLS.openclaude
  },
  {
    id: 'kilo',
    name: 'Kilo Code',
    command: 'kilo',
    accent: '#f8f675',
    install: ['npm install -g @kilocode/cli']
  },
  {
    id: 'kiro',
    name: 'Kiro',
    command: 'kiro-cli chat --tui',
    accent: '#9046ff',
    ...AGENT_INSTALLS.kiro
  },
  {
    id: 'continue',
    name: 'Continue',
    command: 'cn',
    accent: '#be1fff',
    install: ['npm install -g @continuedev/cli']
  },
  {
    id: 'codebuff',
    name: 'Codebuff',
    command: 'codebuff',
    accent: '#56c271',
    install: ['npm install -g codebuff']
  },
  {
    id: 'vibe',
    name: 'Mistral Vibe',
    command: 'vibe',
    accent: '#fa520f',
    ...AGENT_INSTALLS.vibe
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    command: 'agy',
    accent: '#5b8def',
    ...AGENT_INSTALLS.antigravity
  },
  {
    id: 'rovo',
    name: 'Rovo Dev',
    command: 'rovo',
    accent: '#1868db',
    ...AGENT_INSTALLS.rovo
  },
  {
    id: 'hermes',
    name: 'Hermes',
    command: 'hermes --tui',
    accent: '#c9a86a',
    ...AGENT_INSTALLS.hermes
  },
  {
    id: 'devin',
    name: 'Devin',
    command: 'devin',
    accent: '#3fb68b',
    ...AGENT_INSTALLS.devin
  },
  {
    id: 'trae',
    name: 'Trae',
    command: 'traecli',
    accent: '#ff4d4f',
    ...AGENT_INSTALLS.trae
  },
  {
    id: 'zcode',
    name: 'ZCode',
    command: 'zcode',
    accent: '#6c8cff',
    ...AGENT_INSTALLS.zcode
  },
  {
    id: 'autohand',
    name: 'Autohand Code',
    command: 'autohand',
    accent: '#f59e0b',
    ...AGENT_INSTALLS.autohand
  },
  {
    id: 'commandcode',
    name: 'Command Code',
    command: 'command-code --trust',
    accent: '#e5e7eb',
    ...AGENT_INSTALLS.commandcode
  },
  {
    id: 'openclaw',
    name: 'OpenClaw',
    command: 'openclaw',
    accent: '#ef6b5b',
    ...AGENT_INSTALLS.openclaw
  },
  {
    id: 'omp',
    name: 'OMP',
    command: 'omp',
    accent: '#c04fd8',
    ...AGENT_INSTALLS.omp
  },
  {
    id: 'muse',
    name: 'Muse',
    // Skips its first-run "trust this folder?" question.
    command: 'muse --trust-workspace',
    accent: '#0668e1',
    ...AGENT_INSTALLS.muse
  },
  {
    id: 'opencode2',
    name: 'OpenCode 2',
    command: 'opencode2',
    accent: '#e8e8e8',
    ...AGENT_INSTALLS.opencode2
  },
  {
    id: 'mimocode',
    name: 'MiMo Code',
    command: 'mimo',
    accent: '#ff6900',
    ...AGENT_INSTALLS.mimocode
  },
  {
    id: 'primeagent',
    name: 'Prime Agent',
    command: 'prime-agent',
    accent: '#8b8bf5',
    ...AGENT_INSTALLS.primeagent
  },
  {
    id: 'ante',
    name: 'Ante',
    command: 'ante',
    accent: '#22c55e',
    ...AGENT_INSTALLS.ante
  },
  // Qoder CLI, Freebuff and DeepSeek Harness, after Orca's
  // src/renderer/src/lib/agent-catalog.tsx and src/shared/tui-agent-config.ts,
  // MIT, Copyright (c) 2026 Lovecast Inc.
  {
    id: 'qoder',
    name: 'Qoder CLI',
    // Its installer and its npm package both ship `qodercli`.
    command: 'qodercli',
    accent: '#2adb5c',
    ...AGENT_INSTALLS.qoder
  },
  {
    id: 'freebuff',
    name: 'Freebuff',
    command: 'freebuff',
    accent: '#e5e7eb',
    ...AGENT_INSTALLS.freebuff
  },
  {
    id: 'dsh',
    name: 'DeepSeek Harness',
    // The launcher of dsh's interactive profile (it runs dsh --profile dsh-tui).
    command: 'dsh-tui',
    accent: '#4d6bfe',
    ...AGENT_INSTALLS.dsh
  }
]

// PATH as it is *now* in the registry (machine + user), not as it was when
// Tessel started. Installing an agent, or fixing PATH, then works in new
// panes without restarting the app.
// Run a program without blocking the app (the window and terminals keep
// running while it works). -> { ok, stdout }
function runQuiet(file, args, opts = {}) {
  return new Promise((resolve) => {
    execFile(file, args, { windowsHide: true, ...opts }, (err, stdout) =>
      resolve({ ok: !err, stdout: String(stdout || '') })
    )
  })
}

let freshPath = null
async function readFreshPath() {
  if (process.platform !== 'win32') return process.env.PATH
  try {
    // UTF-8 output: by default PowerShell writes in the console code page
    // (cp850 on a French Windows) and folders with accents come out wrong.
    const script =
      "[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"
    const res = await runQuiet('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      timeout: 15000
    })
    const value = res.ok ? res.stdout.trim() : ''
    return value || null
  } catch {
    return null
  }
}

// Read once at start (in the background): until then, the PATH Tessel was
// started with.
const freshPathRead = readFreshPath().then((p) => {
  if (freshPath === null) freshPath = p || ''
})
// Plus the folders installers put commands in without adding them to PATH
// (pip with the Store Python, uv, pipx...: see toolDirs.js), looked up again
// when PATH is read again (after installing an agent).
let toolDirs = null
// Python's user scripts folder (where pip --user puts kimi, aider...), asked
// once in the background: python and the py launcher.
let pythonDirs = []
let pythonDirsRead = Promise.resolve()
if (process.platform === 'win32') {
  const ask = "import sysconfig, os; print(sysconfig.get_path('scripts', os.name + '_user'))"
  pythonDirsRead = Promise.all([runQuiet('python', ['-c', ask], { timeout: 15000 }), runQuiet('py', ['-3', '-c', ask], { timeout: 15000 })]).then(
    (res) => {
      pythonDirs = [...new Set(res.filter((r) => r.ok).map((r) => r.stdout.trim()).filter(Boolean))]
      toolDirs = null
    }
  )
}
function currentPath() {
  if (!toolDirs) toolDirs = extraToolDirs(process.env, os.homedir(), pythonDirs)
  return withToolDirs(freshPath || process.env.PATH || process.env.Path || '', toolDirs)
}

// process.env with PATH replaced by the fresh value (Windows env keys are
// case-insensitive, so replace whichever spelling is present).
// Environment for terminals and tools: without the variables of whatever
// agent session launched Tessel (see cleanEnv.js), with a fresh PATH.
function freshEnv() {
  const env = cleanEnv(process.env)
  const key = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'Path'
  env[key] = currentPath()
  return env
}

// notFrom: a copy found there does not count (the first one found is the
// one that runs). Lookups asked together share one where.exe
// (commandLookup.js): one process per agent froze the window at startup.
const whereFirst = createCommandLookup((names) => runQuiet('where.exe', names, { env: freshEnv(), timeout: 10000 }))
async function commandExists(bin, notFrom = null) {
  if (!bin || !/^[\w.@+-]+$/.test(bin)) return false
  const first = await whereFirst(bin)
  if (!first) return false
  return !(notFrom && notFrom.test(first))
}

function firstWord(command) {
  return (
    String(command || '')
      .trim()
      .split(/\s+/)[0] || ''
  )
}

let agentCache = null // a promise of the presets with 'available'
async function getAgents(custom = []) {
  // The first list waits for the PATH read from Windows: Tessel started from
  // a terminal opened before an agent was installed would otherwise not see
  // that agent until a manual refresh (its old PATH, kept in agentCache).
  if (freshPath === null) await freshPathRead
  if (!agentCache) {
    agentCache = Promise.all(
      AGENT_PRESETS.map(async (a) => ({
        id: a.id,
        name: a.name,
        command: a.command,
        accent: a.accent,
        // Only an install that passes its checks (agentInstalls.js) reaches
        // the window; else its install page, if it has one.
        ...checkInstall(a),
        available: await commandExists(firstWord(a.command), a.notFrom || null)
      }))
    )
  }
  const extra = await Promise.all(
    (Array.isArray(custom) ? custom : [])
      .filter((c) => c && c.id && c.name && c.command)
      .map(async (c) => ({
        id: String(c.id),
        name: String(c.name),
        command: String(c.command),
        accent: typeof c.accent === 'string' ? c.accent : '#8a93a6',
        custom: true,
        install: null,
        available: await commandExists(firstWord(c.command))
      }))
  )
  return [...(await agentCache), ...extra]
}
// The agent list, looked up as soon as this copy runs (at start, below)
// rather than when the window first asks: the window waits for it before it
// restores the layout, and its where.exe takes about 1.5 s for the 40-odd
// agent commands. Only once the PATH from Windows and Python's scripts
// folder are known, so the list is the one the window would have got.
let agentListReadyAt = 0
function warmAgentList() {
  Promise.all([freshPathRead, pythonDirsRead.catch(() => {})])
    .then(() => getAgents())
    .then(() => {
      if (!agentListReadyAt) agentListReadyAt = Date.now()
    })
    .catch(() => {})
}

function defaultShell() {
  const shells = getShells()
  return shells.find((s) => s.id === 'powershell') || shells[0]
}

function shouldUseConpty() {
  return process.env.TESSEL_USE_WINPTY !== '1'
}

function windowsBuildNumber() {
  const parts = os.release().split('.')
  return parts[2] ? Number(parts[2]) : undefined
}

// ---------------------------------------------------------------------------
// Workspace layout persistence
// ---------------------------------------------------------------------------
// The split-tree (structure, sizes, shell per pane, titles, broadcast flags) is
// saved to userData so the workspace reopens the way it was left. We persist the
// LAYOUT, not live process state: each pane is restored with a fresh PTY of the
// same shell (a PTY is a running process and cannot be serialized).
function layoutFile() {
  return join(app.getPath('userData'), 'workspace-layout.json')
}

// The layout survives a kill mid-write: saved through a temp file (the
// previous copy kept as .bak), and a damaged file falls back to that copy
// instead of starting over with an empty grid.
// A saved layout is an object (null, a number or a list is damage).
const isLayout = (d) => !!d && typeof d === 'object' && !Array.isArray(d)

ipcMain.handle('layout:load', () => {
  try {
    const res = readJsonSafe(layoutFile(), isLayout, { onLocked: 'backup' })
    // Held by another program even after retries: say so, with the previous
    // copy to show (the window never saves over the file this session).
    if (res.locked) {
      log.warn('app', 'layout: the file is in use by another program; showing the previous copy, not saving')
      return { locked: true, backup: res.data || null }
    }
    if (res.corrupt) logCrashContext(`layout:load: damaged layout kept as ${res.corrupt}`)
    if (res.from === 'backup') log.warn('app', 'layout: restored from the previous copy (the file was damaged)')
    return res.data
  } catch (err) {
    logCrashContext(`layout:load failed: ${err.message}`)
    // Unread is not empty: the window must not start blank and save over it.
    return { locked: true, backup: null }
  }
})

// A layout that came from elsewhere (settingsBackup.js applyPendingImport): the window starts
// nothing until a click, whatever its panes say, and says when it has saved them that way.
ipcMain.handle('layout:held', () => {
  try {
    return layoutHeld(app.getPath('userData'))
  } catch {
    return true
  }
})
ipcMain.handle('layout:heldDone', (event) => {
  if (fromMainWindow(event)) releaseLayoutHeld({ dir: app.getPath('userData') })
})

ipcMain.on('layout:save', (_evt, data) => {
  // Its remote projects are the only remote folders Files, Changes and the
  // editor may reach (remoteFs.js).
  if (isLayout(data)) remoteFs.setRoots(remoteRootsOfLayout(data))
  // Its local project folders (and a group's repositories) are the only ones whose worktrees are listed.
  if (isLayout(data)) worktreeList.setRoots(localRepoRootsOfLayout(data))
  // ...and the projects whose folder an agent may be pre-trusted in.
  if (isLayout(data)) agentFolderTrust.setRoots(chosenRootsOfLayout(data))
  // ...and, on SSH hosts, the remote projects whose folder Claude Code may be pre-trusted in.
  if (isLayout(data)) remoteAgentTrust.setRoots(remoteRootsOfLayout(data))
  // ...and the project it shows (named in the window's memory reports).
  if (isLayout(data)) {
    const w = Array.isArray(data.workspaces) ? data.workspaces[data.currentIndex] : null
    shownProject = w && typeof w.name === 'string' ? w.name.slice(0, 80) : ''
  }
  saveLayoutFile(data)
})
// The window sends a layout once: a save that failed (the disk full, the file
// held by another program) is tried again here, and said in the log.
let layoutRetry = null
function saveLayoutFile(data, tries = 0) {
  clearTimeout(layoutRetry)
  try {
    writeJsonSafe(layoutFile(), data, isLayout)
    if (tries) logCrashContext('layout:save written after a failure')
  } catch (err) {
    if (!tries) logCrashContext(`layout:save failed: ${(err && err.code) || (err && err.message)}`)
    if (tries < 20 && isLayout(data)) layoutRetry = setTimeout(() => saveLayoutFile(data, tries + 1), 3000)
  }
}

// ---------------------------------------------------------------------------
// Task-board persistence
// ---------------------------------------------------------------------------
// The kanban task board is stored in its own task-board.json (see
// taskBoardPersistence.js) so it never collides with workspace-layout.json.
// opts.withLedger: -> { tasks, appliedRequests } instead of the task list.
ipcMain.handle('taskboard:load', (_evt, opts) => {
  const withLedger = !!(opts && opts.withLedger)
  try {
    return withLedger ? loadBoard(app.getPath('userData')) : loadTasks(app.getPath('userData'))
  } catch (err) {
    logCrashContext(`taskboard:load failed: ${err.message}`)
    // Unread is not empty: the window shows nothing and saves nothing.
    return { locked: true, tasks: [], appliedRequests: [] }
  }
})

// The task list, or { tasks, appliedRequests } (saved together).
ipcMain.handle('taskboard:save', (_evt, board) => {
  try {
    if (Array.isArray(board)) saveTasks(app.getPath('userData'), board)
    else saveTasks(app.getPath('userData'), board && board.tasks, board && board.appliedRequests, board && board.deleted, board && board.history)
    return { ok: true }
  } catch (err) {
    logCrashContext(`taskboard:save failed: ${err.message}`)
    return { ok: false, error: err.message }
  }
})

// Activity of the agents (see src/shared/activity.js): its own activity.json,
// written atomically (temp file + rename) and kept bounded.
// The log is up to 20000 events (several MB): it travels as JSON text. Read,
// parsed and handed over as objects, it froze the window for a third of a
// second at startup (the main thread's read and parse, then the preload's
// copy of every object into the page); a string crosses at once, and the
// window parses and checks it (parseActivityText). opts.text: that form.
const activityFile = () => join(app.getPath('userData'), 'activity.json')
// The settled events are in activity-archive/<day>.jsonl (activityArchive.js);
// activity.json holds the recent ones. Both are handed over: { text: the
// live file, archive: the archived lines }, merged by the window.
let activityArchiveStore = null
const activityArchive = () => (activityArchiveStore ||= createActivityArchive(app.getPath('userData'), log))
ipcMain.handle('activity:load', async (_evt, opts) => {
  const asText = !!(opts && opts.text)
  let text = ''
  try {
    text = await fs.promises.readFile(activityFile(), 'utf8')
  } catch (err) {
    if (err.code !== 'ENOENT') log.warn('activity', `load failed: ${err.message}`)
  }
  const archive = await activityArchive().read()
  if (asText) return { text, archive }
  try {
    return mergeSavedActivity(text, archive).events
  } catch {
    return []
  }
})
// Settled events (a JSON list as text) appended to the archive. The window
// leaves them out of activity.json once this answered { ok: true }.
ipcMain.handle('activity:archive', async (_evt, events) => {
  if (typeof events !== 'string' || !isActivityText(events)) return { ok: false, error: 'not a list' } // i18n-ignore internal: the renderer's own data, never shown
  let list
  try {
    list = JSON.parse(events)
  } catch (err) {
    return { ok: false, error: err.message }
  }
  return activityArchive().append(Array.isArray(list) ? list.filter(isEvent) : [])
})
// events: the list, or the window's JSON text of it (already checked and
// trimmed there, see activityStore.js): written as is.
// Written without blocking (several MB: written synchronously it held the
// main process for 1.6 s): one write at a time (two never share the temp
// file), and only the newest text waits behind it (the saves in between are
// answered by that write: nothing piles up).
// Quitting: the newest text is written synchronously at will-quit; a rename
// of an older one that lands after it is followed by that newest text again,
// and a save arriving after will-quit is written synchronously.
let activityNext = null // the newest text waiting to be written
let activityWriting = null // the text being written now
let activityWaiters = [] // the saves the next write answers
let activityPumping = false
let activityQuitting = false
let activityQuitBody = null // the text will-quit wrote
function writeActivityNow(body) {
  const tmp = activityFile() + '.quit.tmp'
  fs.writeFileSync(tmp, body, 'utf8')
  fs.renameSync(tmp, activityFile())
}
app.on('will-quit', () => {
  activityQuitting = true
  const newest = activityNext !== null ? activityNext : activityWriting
  if (newest === null) return
  try {
    writeActivityNow(newest)
    activityQuitBody = newest
  } catch (err) {
    log.warn('activity', `save failed: ${err.message}`)
  }
})
async function pumpActivity() {
  activityPumping = true
  while (activityNext !== null && !activityQuitting) {
    const body = activityNext
    const waiters = activityWaiters
    activityNext = null
    activityWaiters = []
    activityWriting = body
    let res
    try {
      const tmp = activityFile() + '.tmp'
      await fs.promises.writeFile(tmp, body, 'utf8')
      if (!activityQuitting) await fs.promises.rename(tmp, activityFile())
      res = { ok: true }
    } catch (err) {
      log.warn('activity', `save failed: ${err.message}`)
      res = { ok: false, error: err.message }
    }
    activityWriting = null
    // will-quit ran meanwhile: its newest text stays the file's, even if this
    // older rename landed after it.
    if (activityQuitting && activityQuitBody !== null) {
      try {
        writeActivityNow(activityQuitBody)
      } catch {
        /* will-quit's own write stands */
      }
    }
    for (const done of waiters) done(res)
  }
  activityPumping = false
  // Saves left when quitting: written by will-quit (or not, then said so).
  const left = activityWaiters
  activityWaiters = []
  const res = activityQuitBody !== null ? { ok: true } : { ok: false, error: 'quitting' } // i18n-ignore internal
  for (const done of left) done(res)
}
ipcMain.handle('activity:save', (_evt, events) => {
  const text = typeof events === 'string' ? events : null
  if (text !== null && !isActivityText(text)) return { ok: false, error: 'not a list' } // i18n-ignore internal: the renderer's own data, never shown
  if (text === null && !Array.isArray(events)) return { ok: false, error: 'not a list' } // i18n-ignore internal: the renderer's own data, never shown
  let body
  try {
    body = text !== null ? text : JSON.stringify(trimEvents(events.filter(isEvent)))
  } catch (err) {
    log.warn('activity', `save failed: ${err.message}`)
    return { ok: false, error: err.message }
  }
  if (activityQuitting) {
    try {
      writeActivityNow(body)
      activityQuitBody = body
      return { ok: true }
    } catch (err) {
      log.warn('activity', `save failed: ${err.message}`)
      return { ok: false, error: err.message }
    }
  }
  activityNext = body
  return new Promise((resolve) => {
    activityWaiters.push(resolve)
    if (!activityPumping) void pumpActivity()
  })
})

// The notes view in Tessel: load (created from the template if missing) and
// save. A save carries the modification time it was based on; if the file
// changed since (an agent wrote in it), nothing is written and the current
// text comes back, so nobody's work is overwritten.
ipcMain.handle('notes:load', (_evt, opts = {}) => {
  // A Live Share host's project: its notes, from the host.
  if (lshareArg(opts)) return guestFs().loadNotes(opts || {})
  const res = ensureNotes(opts)
  if (!res.ok) return res
  try {
    return { ok: true, path: res.path, text: fs.readFileSync(res.path, 'utf8'), mtime: fs.statSync(res.path).mtimeMs }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
ipcMain.handle('notes:save', (_evt, opts = {}) => {
  if (lshareArg(opts)) return guestFs().saveNotes(opts || {})
  const res = ensureNotes({ dir: opts.dir, content: '' })
  if (!res.ok) return res
  try {
    const mtime = fs.statSync(res.path).mtimeMs
    if (Number.isFinite(opts.baseMtime) && Math.abs(mtime - opts.baseMtime) > 1) {
      return { ok: false, conflict: true, text: fs.readFileSync(res.path, 'utf8'), mtime }
    }
    const tmp = res.path + '.tmp'
    fs.writeFileSync(tmp, String(opts.text ?? ''), 'utf8')
    fs.renameSync(tmp, res.path)
    return { ok: true, path: res.path, mtime: fs.statSync(res.path).mtimeMs }
  } catch (err) {
    log.warn('notes', `save failed: ${err.message}`)
    return { ok: false, error: err.message }
  }
})

// The shared notes of a project, read for the Activity view (journal lines).
ipcMain.handle('notes:read', (_evt, dir) => {
  try {
    const file = join(String(dir || ''), '.tessel', 'notes.md')
    if (!isAbsolute(file) || !fs.existsSync(file)) return ''
    return fs.readFileSync(file, 'utf8').slice(0, 512 * 1024)
  } catch {
    return ''
  }
})

// ---------------------------------------------------------------------------
// IPC: terminal lifecycle
// ---------------------------------------------------------------------------
ipcMain.handle('shells:list', () => getShells())

// Folder picker for a workspace's project folder. Resolves to a path or null.
ipcMain.handle('dialog:pickFolder', async (_evt, opts = {}) => {
  if (!mainWindow) return null
  const res = await dialog.showOpenDialog(mainWindow, {
    title: opts.title || t('main.dialog.pickFolder', 'Choose a project folder'),
    defaultPath: opts.defaultPath && fs.existsSync(opts.defaultPath) ? opts.defaultPath : undefined,
    properties: ['openDirectory', 'createDirectory']
  })
  return res.canceled || !res.filePaths.length ? null : res.filePaths[0]
})

// Shared notes of the agents of a project: <project>/.tessel/notes.md.
// Created once from the renderer's template; an existing file (agents write
// in it) is never overwritten. Resolves to { ok, path, created } or
// { ok: false, error }.
function ensureNotes(opts = {}) {
  try {
    const dir = String(opts.dir || '')
    if (!isAbsolute(dir) || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
      return { ok: false, error: t('main.error.noProjectFolder', 'The project folder does not exist.') }
    }
    const folder = join(dir, '.tessel')
    const file = join(folder, 'notes.md')
    if (fs.existsSync(file)) return { ok: true, path: file, created: false }
    fs.mkdirSync(folder, { recursive: true })
    fs.writeFileSync(file, String(opts.content || ''), { flag: 'wx' })
    return { ok: true, path: file, created: true }
  } catch (err) {
    log.warn('notes', `notes file: ${err.message}`)
    return { ok: false, error: err.message }
  }
}
ipcMain.handle('notes:ensure', (_evt, opts) => ensureNotes(opts))

// Open the project notes for the user (created first if missing), in the app
// Windows associates with .md files, else Notepad.
ipcMain.handle('notes:open', async (_evt, opts) => {
  const res = ensureNotes(opts)
  if (!res.ok) return res
  const err = await shell.openPath(res.path)
  if (!err) return res
  // No app for .md files: Notepad. A failed start is reported through the
  // child's 'error' event, after spawn() returns, so wait for it.
  return new Promise((resolve) => {
    try {
      const child = spawn('notepad.exe', [res.path], { detached: true, stdio: 'ignore' })
      child.once('error', (e) => {
        log.warn('notes', `could not open ${res.path}: ${e.message}`)
        resolve({ ok: false, error: t('main.error.openNotes', 'Could not open the notes: {{error}}', { error: e.message }) })
      })
      child.once('spawn', () => {
        child.unref()
        resolve(res)
      })
    } catch (e) {
      resolve({ ok: false, error: e.message })
    }
  })
})

ipcMain.handle('app:homeDir', () => os.homedir())
// The language Windows itself is displayed in (e.g. fr-FR), used to pick a
// sensible default voice language. Not app.getSystemLocale(): that is the
// regional format (dates/numbers), which is often English even on a French
// Windows.
let windowsUiLanguage = null
ipcMain.handle('app:systemLocale', async () => {
  if (windowsUiLanguage !== null) return windowsUiLanguage
  windowsUiLanguage = ''
  if (process.platform === 'win32') {
    try {
      windowsUiLanguage = (
        await runQuiet(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-Command', '[Globalization.CultureInfo]::CurrentUICulture.Name'],
          { timeout: 10000 }
        )
      ).stdout.trim()
    } catch {
      windowsUiLanguage = ''
    }
  }
  if (!windowsUiLanguage) windowsUiLanguage = app.getLocale()
  log.info('voice', `windows display language: ${windowsUiLanguage}`)
  return windowsUiLanguage
})

// --- Logs ----------------------------------------------------------------------
// The interface reports its errors here (rate-limited, so a loop can't flood
// the disk).
let rendererLogBudget = { windowStart: Date.now(), count: 0 }
ipcMain.on('log:write', (_evt, entry = {}) => {
  const now = Date.now()
  if (now - rendererLogBudget.windowStart > 60000)
    rendererLogBudget = { windowStart: now, count: 0 }
  if (++rendererLogBudget.count > 60) return
  const level = ['debug', 'info', 'warn', 'error'].includes(entry.level) ? entry.level : 'info'
  log.write(level, 'ui', String(entry.message || '').slice(0, 6000))
})

ipcMain.handle('logs:open', () => shell.openPath(log.dir))

// The build's sub id (buildId.js): the version stays the release's, this goes up
// with every commit pushed.
// eslint-disable-next-line no-undef -- __TESSEL_BUILD__ is set by electron.vite.config.mjs
const buildId = createBuildId({ root: app.getAppPath(), packaged: app.isPackaged, baked: typeof __TESSEL_BUILD__ !== 'undefined' ? __TESSEL_BUILD__ : null })
ipcMain.handle('app:build', async () => {
  const b = await buildId.get().catch(() => null)
  return b ? { count: b.count, hash: b.hash, text: formatBuild(b) } : null
})
// Text to paste into a bug report: versions, system, and the recent log.
ipcMain.handle('logs:diagnostics', async () => {
  const build = formatBuild(await buildId.get().catch(() => null))
  const lines = [
    'Tessel diagnostics',
    `version: ${app.getVersion()}${build ? ` ${build}` : ''} (${app.isPackaged ? 'installed' : 'dev'})`,
    `electron ${process.versions.electron}, chrome ${process.versions.chrome}, node ${process.versions.node}`,
    `os: ${process.platform} ${os.release()} ${os.arch()}, ${Math.round(os.totalmem() / 1073741824)} GB RAM`,
    `terminals known to this window: ${ptyInfo.size}`,
    `log file: ${log.file}`,
    '',
    '--- recent log ---',
    log.tail(20000)
  ]
  return lines.join('\n')
})

// The tasks an agent set for itself for later (the Dashboard asks).
ipcMain.handle('agents:schedules', async (_evt, q = {}) => {
  try {
    if (q && q.remoteHostId != null) return await remoteSchedules.schedules({ hostId: q.remoteHostId, agent: q.agent, sessionId: q.sessionId })
    return await accountSessions.schedules(q || {})
  } catch (err) {
    log.warn('sessions', `schedules: ${err.message}`)
    return null
  }
})

// Agent session lookups, for resuming conversations when panes reopen.
// The sub-agents an agent pane's conversation started (title, time, tokens).
ipcMain.handle('agents:children', async (_evt, q = {}) => {
  try {
    return await agentChildrenOf(q)
  } catch (err) {
    log.warn('sessions', `children: ${err.message}`)
    return []
  }
})
// A pane's title from its conversation (Settings > Agents, automatic titles).
ipcMain.handle('sessions:title', async (_evt, q = {}) => {
  try {
    return await accountSessions.title(q)
  } catch (err) {
    log.warn('sessions', `title: ${err.message}`)
  }
  return ''
})
// A model picked in Tessel for one Claude Code pane: its /model must not
// become the default of every new session (see claudeDefaultModel.js).
ipcMain.handle('claude:holdDefaultModel', () => {
  holdClaudeDefaultModel()
})
ipcMain.handle('sessions:claudeExists', async (_evt, id, scope) => {
  try { return await accountSessions.claudeExists(id, scope) } catch { return false }
})
ipcMain.handle('sessions:findCodex', async (_evt, q = {}) => {
  try { return await accountSessions.find({ ...q, agent: 'codex' }) } catch { return null }
})
// Gemini: is there a conversation to resume? OpenCode, Cline, Copilot, Codex:
// the session a pane started (they choose its id), found after it starts.
ipcMain.handle('sessions:geminiExists', (_evt, id) => geminiSessionExists(id))
ipcMain.handle('sessions:qwenExists', (_evt, id) => qwenSessionExists(id))
// Resuming the other agents' conversations: null (start fresh), {} or
// { transcriptPath } (Pi). The command line is built in the renderer.
ipcMain.handle('sessions:resumeTarget', (_evt, q = {}) => {
  try {
    return resumeTarget({ agent: q && q.agent, sessionId: q && q.sessionId })
  } catch {
    return null
  }
})
// The conversation each agent pane is in now, as its hooks reported it
// (teamMcp/server.cjs reportSession): { paneId: { agent, sessionId, source, at } }.
const sessionsDir = () => join(app.getPath('appData'), 'tessel-team', 'sessions')
const agentStateDir = join(app.getPath('userData'), 'agent-status')
const usageStats = createUsageStatsTracker({ file: join(app.getPath('userData'), 'stats-usage.json') })
const agentStateStore = createAgentStateStore({
  dir: agentStateDir,
  onChange: (states) => {
    send('agents:state', states)
    void usageStats.observe(states).catch(() => {})
  }
})
// Chat agents (src/main/chat): Claude without a terminal, in its stream-json
// mode. Each chat is a pane of its own: its identity and team secret like a
// terminal pane's, its state reported here (no hooks), its team messages
// given as turns. In -p mode Claude runs the project's hooks and MCP servers
// without asking: Tessel asks once per folder first (chatTrust.js).
// The copies Tessel made from a project's own code (HEAD or a local branch):
// only those count as their project for a worker's chat (workerCopies.js).
const workerCopies = createWorkerCopies({ file: join(app.getPath('userData'), 'worker-copies.json') })
// Security questions (trust a folder, trust a repository) in Tessel's look:
// a window of their own that only the user answers, never Tessel's window or
// its pages (themedDialog.js; the native dialog if it cannot open).
let windowTheme = 'classic'
const themedMessageBox = createThemedDialog({
  BrowserWindow,
  ipcMain,
  dialog,
  preload: join(__dirname, '../preload/themedDialog.js'),
  getTheme: () => windowTheme,
  log
})
const chatTrust = createChatTrust({
  file: join(app.getPath('userData'), 'chat-trust.json'),
  ask: async ({ dir }) => {
    const opts = {
      type: 'warning',
      title: t('main.chat.trustTitle', 'Trust this folder for a chat agent?'),
      message: t('main.chat.trustMessage', 'A chat agent runs Claude, Codex or OpenCode in {{dir}} without its terminal: it then runs the hooks, plugins and MCP servers this folder sets up (.claude/settings.json, .mcp.json, .codex/config.toml, opencode.json, .opencode/) without asking.', { dir: String(dir).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 300) }),
      detail: t('main.chat.trustDetail', 'Trust it only if you know where this folder comes from. Agents Tessel starts here in a terminal then skip their own "trust this folder?" question too (Settings > Agents).'),
      buttons: [t('main.chat.trustYes', 'Trust this folder'), t('main.chat.trustNo', 'Cancel')],
      defaultId: 1,
      cancelId: 1,
      noLink: true
    }
    const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
    const res = win ? await themedMessageBox(win, opts) : await themedMessageBox(opts)
    return res.response === 0
  }
})
// The folder an agent starts in, pre-trusted in that agent's own settings
// (agentFolderTrust.js): only a project the user added, a folder trusted for
// chats, or a copy Tessel made from such a project's own code.
const agentFolderTrust = createAgentFolderTrust({ chatTrust, workerCopies, log })
// The OpenCode servers chat panes start, by PID: one a crash left behind is
// stopped at the next start (opencodeServers.js checks it is ours first).
const opencodePidsFile = join(app.getPath('userData'), 'opencode-chat', 'servers.json')
const opencodePids = createServerPidFile({ file: opencodePidsFile })
app.whenReady().then(() => {
  reapOpencodeServers({ file: opencodePidsFile, log })
    .then((stopped) => {
      if (stopped.length) log.info?.('chat', `stopped ${stopped.length} OpenCode server(s) left by an earlier run`)
    })
    .catch(() => {})
})
// Images attached to chat messages: Tessel's own copies (chat/chatImages.js).
const chatImages = createChatImages({ nativeImage, log })
chatImages.sweep()
// The chat's image viewer: Save as, and a copy to open in an image tab
// (chat/chatImageActions.js).
const chatImageActions = createChatImageActions({ dialog, getWindow: () => mainWindow, downloadsDir: () => app.getPath('downloads') })
chatImageActions.sweep()
chatImageActions.register(ipcMain)
// The usage indicator's live readings (usagePoller.js ingest), set once the
// usage service is registered below.
let usageLiveIngest = null
// Claude's skills on an SSH host, for its chats and chat views ("/" menu):
// listed there over the shared connection, never a sign-in (remoteSkills.js).
const remoteSkills = createRemoteSkills({ listSkills: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.listAgentSkills(hostId, q) : { ok: false }) })
const chatSessions = createChatSessions({
  dir: app.getPath('userData'),
  images: chatImages,
  send,
  onRateLimit: (event) => void usageLiveIngest?.(event)?.catch?.(() => {}),
  // Claude (stream-json), Codex (codex app-server, JSON-RPC) or OpenCode
  // (opencode serve: HTTP + SSE on 127.0.0.1 with a password of its own).
  createAdapter: (given) => {
    // What is connected through Tessel replaces the other vendors' connector for it in chats too.
    const off = given ? otherConnectorsOff(given.agent, tesselApps.connections.list().map((c) => c.service)) : []
    const opts = off.length ? { ...given, exeArgs: [...(given.exeArgs || []), ...off] } : given
    return (opts && opts.agent === 'codex' ? createCodexChat(opts) : opts && opts.agent === 'opencode' ? createOpencodeChat({ ...opts, pids: opencodePids, envPluginFile: join(app.getPath('userData'), 'opencode-chat', 'tessel-chat-env.js') }) : createClaudeChat(opts))
  },
  // The installed claude (the npm shim resolved to what it runs), as for
  // Tessel's headless calls.
  resolveClaude: async () => {
    const prog = await resolveProgram('claude')
    return prog ? { exe: prog.file, exeArgs: prog.pre || [], pathEnv: prog.path || null } : null
  },
  // Codex's npm shim runs `node codex.js`: the same, with app-server added by the adapter.
  resolveCodex: async () => {
    const prog = await resolveProgram('codex')
    return prog ? { exe: prog.file, exeArgs: prog.pre || [], pathEnv: prog.path || null } : null
  },
  // OpenCode's npm shim runs its native opencode.exe: that exe, started
  // directly (`serve` is added by the adapter).
  resolveOpencode: async () => {
    const prog = await resolveProgram('opencode')
    return prog ? { exe: prog.file, exeArgs: prog.pre || [], pathEnv: prog.path || null } : null
  },
  // As a terminal pane's: Tessel's clean environment, then Settings > Agents
  // variables and the provider account's (paneEnv checks them).
  env: { forPane: ({ extraEnv, accountEnv, unsetEnv }) => paneEnv(freshEnv(), { extraEnv, accountEnv, unsetEnv }) },
  team: { newSecret: newTeamSecret, setSecret: setTeamSecret, revokeSecret: revokeTeamSecret },
  state: agentStateStore,
  trust: chatTrust,
  // A worker's chat in a copy Tessel made from the project's own code counts
  // as that project (verified both ways by git's links). Any other worktree,
  // such as a pull request's copy, is trusted (or asked) like any folder.
  trustRoots: (cwd, opts) => workerCopies.trustRoots(cwd, opts),
  // A Codex chat in a trusted folder: Codex's own trust too, or a read-only
  // chat would ignore the project's .codex settings (agentFolderTrust.js).
  preTrust: (q) => agentFolderTrust.apply(q),
  // Where a resumed conversation's earlier history is read (its agent's own
  // transcript): the system Claude folder (a managed Claude account's
  // conversations are there too), the system Codex home or a managed Codex
  // account's, never another folder.
  transcriptHome: (agent, env) =>
    transcriptHomeFor(agent, env, {
      systemClaude: process.env.CLAUDE_CONFIG_DIR || join(os.homedir(), '.claude'),
      systemCodex: process.env.CODEX_HOME || join(os.homedir(), '.codex'),
      codexAccountsBase: join(app.getPath('userData'), 'codex-accounts'),
      claudeAccountsBase: join(app.getPath('userData'), 'claude-accounts')
    }),
  // Chats in a project on an SSH host: the agent runs there (remoteSpawn,
  // chat/remoteProcess.js), found where a terminal agent is (__t_agents);
  // its conversation files are read over the connection (remoteFs.js).
  remote: {
    available: () => remoteSpawnAvailable(),
    spawnFor: (q) => remoteSpawnFor(q),
    resolveAgent: async (agent, hostId) => {
      if (!remoteHosts.get(hostId)) return { error: t('main.remote.notFound', 'This remote host is no longer saved in Tessel.') }
      remoteFs.allow(hostId)
      const tools = await remoteFs.agentTools(hostId)
      if (!tools || tools.error) return { error: String((tools && tools.error) || 'failed') }
      const exe = agent === 'codex' ? tools.codex : tools.claude || tools.vscodeClaude
      return exe ? { exe } : null
    },
    readAgentFile: (hostId, q) => remoteFs.readAgentFile(hostId, q),
    // A chat on an account folder of the host (remoteAccounts.js): that
    // folder, made whole and checked there. -> { ok, name, dir } | { ok: false, error }
    // signedIn: the host's default account (only a folder signed in, else
    // the chat says so and starts on the host's own sign-in).
    accountFolder: async ({ hostId, agent, id, signedIn = false }) => {
      const res = await remoteAccounts.launchEnv(hostId, agent, id, { signedIn: signedIn === true })
      return res.ok ? { ok: true, name: res.name, dir: res.dir } : { ok: false, error: res.error }
    },
    // Claude's skills there (~/.claude/skills, the project's): listed over
    // the connection, read-only (chat/remoteSkills.js).
    skills: (q) => remoteSkills.skills(q),
    hostLabel: (hostId) => {
      const target = remoteHosts.get(hostId)
      return (target && target.label) || hostId
    }
  },
  log
})
chatSessions.register(ipcMain)
// Whether a chat can run on an SSH host in this build (the transport's
// remoteSpawn, chat/remoteProcess.js): asked before a terminal agent there is
// stopped to go on as a chat.
ipcMain.handle('chat:remoteAvailable', () => remoteSpawnAvailable())
// Read-only chat views of the agents without a chat protocol (Grok,
// OpenClaude, OMP): their session file, watched while the view is open.
// Search in what was said in the agents' conversations: a local index, off
// until the user turns it on; filled in the background by a process of its
// own, not while the window is hidden or minimized (sessionSearch/index.js).
function sessionSearchDir() {
  const userData = app.getPath('userData')
  const local = process.platform === 'win32' ? process.env.LOCALAPPDATA : ''
  return local && !process.env.TESSEL_USER_DATA ? join(local, basename(userData)) : userData
}
const sessionSearch = createSessionSearch({
  // Its index is local to this computer: under %LOCALAPPDATA% on Windows (not
  // the roaming profile), else in the data folder (a private folder there).
  dir: sessionSearchDir(),
  // Its own process: the index and the indexing never run in this one.
  fork: (dir) => utilityProcess.fork(join(__dirname, 'sessionSearchWorker.js'), [dir], { serviceName: 'Tessel session search' }),
  isPaused: () => !mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized() || !mainWindow.isVisible(),
  log
})
sessionSearch.register(ipcMain)
app.whenReady().then(() => sessionSearch.start())
// The PowerShell kept open for the process list (processTree.js): started a
// moment after Tessel, so the first terminal closed does not wait for it;
// closed with Tessel.
app.whenReady().then(() => {
  if (process.platform === 'win32') setTimeout(() => listProcessNames().catch(() => null), 8000).unref?.()
})
app.on('will-quit', () => stopProcessSnapshots())
app.on('will-quit', () => sessionSearch.close())
// Claude Code and Codex: the folder of the pane's account (resolved here from
// its id), and the session file its hooks reported (sessions/<pane>.json).
const transcriptViews = createTranscriptViews({
  send,
  log,
  homes: async (agent, accountId) => {
    const r = await accountSessions.roots({ agent, accountId })
    return (r && r[agent]) || null
  },
  sessionsDir: () => sessionsDir(),
  // A terminal agent on an SSH host: its file read over the connection.
  readAgentFile: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.readAgentFile(hostId, q) : { ok: false, error: 'unknown host' }) // i18n-ignore
})
transcriptViews.register(ipcMain)
app.on('will-quit', () => transcriptViews.closeAll())
// The Conversations tab: what you and each terminal agent said in its
// terminal, read from its conversation file (its account's folder for Claude
// Code and Codex, resolved here; a host's file over its connection).
// Live Share guests read their own copy of a shared project's (liveShare.js).
const terminalConversations = createTerminalConversations({
  log,
  homes: async (agent, accountId) => {
    const r = await accountSessions.roots({ agent, accountId })
    return (r && r[agent]) || null
  },
  sessionsDir: () => sessionsDir(),
  readAgentFile: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.readAgentFile(hostId, q) : { ok: false, error: 'unknown host' }), // i18n-ignore
  findAgentPrompt: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.findAgentPrompt(hostId, q) : { ok: false, error: 'unknown host' }) // i18n-ignore
})
terminalConversations.register(ipcMain)
// The same reader for Live Share guests (their history of a shared pane): a
// host's file on the guests' lane (remoteFs.js LANES), never in the host's
// own session.
const guestTerminalConversations = createTerminalConversations({
  log,
  homes: async (agent, accountId) => {
    const r = await accountSessions.roots({ agent, accountId })
    return (r && r[agent]) || null
  },
  sessionsDir: () => sessionsDir(),
  readAgentFile: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.readAgentFile(hostId, { ...q, lane: 'guest' }) : { ok: false, error: 'unknown host' }), // i18n-ignore
  findAgentPrompt: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.findAgentPrompt(hostId, { ...q, lane: 'guest' }) : { ok: false, error: 'unknown host' }) // i18n-ignore
})
// The skills a terminal agent's chat view lists ("/" menu): its project's
// (its open view's folder), the user's and its account's.
createTerminalSkills({
  views: transcriptViews,
  // Claude Code on an SSH host: its skills listed there (remoteSkills.js).
  remoteSkills: (q) => remoteSkills.skills(q),
  homes: async (agent, accountId) => {
    const r = await accountSessions.roots({ agent, accountId })
    return (r && r[agent]) || null
  }
}).register(ipcMain)
// Quitting kills the chat agents' process trees at once (before-quit below
// waits for it); this one only catches a quit that skipped before-quit.
app.on('will-quit', () => {
  void Promise.resolve(chatSessions.closeAll({ kill: true })).catch(() => {})
})
ipcMain.handle('statsUsage:summary', () => usageStats.summary())
ipcMain.handle('statsUsage:copyImage', (_event, bytes) => copyUsageImage(bytes, { nativeImage, clipboard }))

// --- Language (src/main/i18n.js) ---------------------------------------------
// The interface tells the main process the language it shows ('en', 'fr');
// until it does, Windows' display languages decide.
function systemLanguages() {
  try {
    const list = typeof app.getPreferredSystemLanguages === 'function' ? app.getPreferredSystemLanguages() : []
    return list && list.length ? list : [app.getLocale()]
  } catch {
    return []
  }
}
ipcMain.on('app:setUiLanguage', (_evt, language) => {
  setMainLanguage(typeof language === 'string' ? language : 'system', systemLanguages())
})
app.whenReady().then(() => {
  setMainLanguage('system', systemLanguages())
})

app.whenReady().then(() => {
  powerMonitor.on('suspend', () => { void usageStats.suspend() })
  powerMonitor.on('resume', () => { void usageStats.resume() })
  // Back from sleep: due automations are looked at now, not a minute later.
  powerMonitor.on('resume', () => automations.tick())
})

// ---------------------------------------------------------------------------
// Scheduled automations (src/main/automations.js): the scheduler runs here,
// only while Tessel is open; the window starts each run's pane and reports.
// ---------------------------------------------------------------------------
// A remote project's prompt file, written through its Files session
// (automationRemotePrompt.js), never typed into the host's login shell.
const remotePrompts = createRemotePromptWriter({
  // An automation the user scheduled on that project may sign in (a run's
  // pane on the host connects too).
  listDir: (q) => {
    remoteFs.allowPath(q && q.root)
    return remoteFs.listDir(q)
  },
  create: (q) => {
    remoteFs.allowPath(q && q.root)
    return remoteFs.create(q)
  },
  writeForEdit: (q) => {
    remoteFs.allowPath(q && q.file)
    return remoteFs.writeForEdit(q)
  },
  snapshot: () => remoteFs.snapshot()
})
const automations = createAutomations({
  dir: app.getPath('userData'),
  send,
  log,
  writeRemotePrompt: (q) => remotePrompts.write(q),
  clearRemotePrompt: (q) => remotePrompts.clear(q)
})
app.whenReady().then(() => automations.start())
app.on('will-quit', () => automations.stop())
ipcMain.handle('automations:list', () => automations.snapshot())
ipcMain.handle('automations:create', (_evt, input) => automations.create(input))
ipcMain.handle('automations:update', (_evt, id, input) => automations.update(String(id || ''), input || {}))
ipcMain.handle('automations:setEnabled', (_evt, id, enabled, confirmed, sig) => automations.setEnabled(String(id || ''), !!enabled, confirmed === true, typeof sig === 'string' ? sig : null))
ipcMain.handle('automations:remove', (_evt, id) => automations.remove(String(id || '')))
ipcMain.handle('automations:runNow', (_evt, id, confirmed, sig) => automations.runNow(String(id || ''), confirmed === true, typeof sig === 'string' ? sig : null))
ipcMain.handle('automations:status', (_evt, runId) => automations.status(String(runId || '')))
ipcMain.handle('automations:setSettings', (_evt, patch) => automations.setSettings(patch || {}))
ipcMain.handle('automations:markResult', (_evt, result) => automations.markResult(result || {}))
ipcMain.handle('automations:reconcile', (_evt, paneIds) => automations.reconcile(paneIds))
ipcMain.handle('automations:windowReady', () => {
  automations.setWindowReady(true)
  return automations.snapshot()
})
let scanningAgentStates = false
const agentStateTimer = setInterval(async () => {
  if (scanningAgentStates) return
  scanningAgentStates = true
  try { await agentStateStore.scan() } catch { /* next bounded scan retries */ }
  finally { scanningAgentStates = false }
}, 500)
agentStateTimer.unref()
app.on('will-quit', () => { clearInterval(agentStateTimer); void agentStateStore.dispose() })
// A Codex turn that ended without its Stop hook (an errored turn runs none):
// its own session rollout says so (codexTurnEnd.js). Only the CODEX_HOME the
// pane was started with, when it is the system home or a managed account's.
const codexTurnEnd = createCodexTurnEnd({
  store: agentStateStore,
  homeFor: (paneId, token) => {
    const info = ptyInfo.get(paneId)
    if (!info || !token || info.agentLaunchToken !== token) return null
    const home = info.agentCodexHome || process.env.CODEX_HOME || join(os.homedir(), '.codex')
    return allowedCodexHome(home, {
      systemHome: process.env.CODEX_HOME || join(os.homedir(), '.codex'),
      accountsBase: join(app.getPath('userData'), 'codex-accounts')
    }) ? home : null
  }
})
const codexTurnEndTimer = setInterval(() => { void codexTurnEnd().catch(() => {}) }, TURN_END_CHECK_MS)
codexTurnEndTimer.unref()
app.on('will-quit', () => clearInterval(codexTurnEndTimer))
ipcMain.handle('agents:states', () => agentStateStore.snapshot())
// Agent-state detection rules: the user's agent-state-rules.json over the
// built-in ones (agentStateRulesFile.js), watched, sent to the renderer.
const agentRulesFile = createAgentStateRulesFile({
  file: join(app.getPath('userData'), OVERRIDE_FILE_NAME),
  knownAgents: [...new Set([...KNOWN_AGENT_IDS, ...STATUS_PROVIDERS])],
  send: (payload) => send('agentRules:changed', payload),
  log
})
app.whenReady().then(() => agentRulesFile.start())
app.on('will-quit', () => agentRulesFile.stop())
ipcMain.handle('agentRules:get', () => agentRulesFile.current())
// Settings > Agents > Detection rules: "Open rules file" (made from the
// commented example when missing).
ipcMain.handle('agentRules:open', async () => {
  try {
    const file = agentRulesFile.ensureFile()
    agentRulesFile.reload()
    const error = await shell.openPath(file)
    return { ok: !error, error: error || null, file }
  } catch (err) {
    return { ok: false, error: err?.message || String(err), file: null }
  }
})
ipcMain.on('agents:screen', (_evt, q) => {
  if (!q || typeof q !== 'object') return
  void agentStateStore.observe(q.paneId, q.launchToken, { event: q.event, reset: q.reset, resetAt: q.resetAt, noLimit: q.noLimit === true }).catch(() => {})
})
// optIn: the agents whose status hooks the user turned on in Settings (only
// Cursor's are off by default), from the renderer: { cursor: true }.
const hookOptIn = (value) => ({ cursor: !!(value && typeof value === 'object' && value.cursor === true) })
// A new agent pane prepares its hooks twice a moment apart (agentStatusMemo.js).
const prepareStatusMemo = createStatusMemo({
  nodeOf: (env) => findNode({ env }),
  run: (provider, env, optIn) => prepareAgentStateHooks({ provider, env, optIn, source: teamServerSource, sharedDir: join(app.getPath('appData'), 'tessel-team') })
})
function prepareStatus(provider, env = process.env, optIn = {}) {
  return prepareStatusMemo(provider, env, hookOptIn(optIn))
}
ipcMain.handle('agents:prepareStatus', (_evt, provider, optIn) => prepareStatus(provider, process.env, optIn))
// Read without blocking: one file per agent pane, asked often, and once
// read synchronously it held the main process for half a second.
ipcMain.handle('sessions:reported', async () => {
  const dir = sessionsDir()
  const out = {}
  let names = []
  try {
    names = (await fs.promises.readdir(dir)).filter((n) => n.endsWith('.json'))
  } catch {
    return out
  }
  const texts = await Promise.all(names.map((n) => fs.promises.readFile(join(dir, n), 'utf8').catch(() => null)))
  names.forEach((n, i) => {
    try {
      if (texts[i] === null) return // being written: next time
      const r = JSON.parse(texts[i])
      if (r && typeof r.sessionId === 'string') {
        // The inbox key stays in this process (agents:inbox), and so does the
        // session file's path (transcriptView.js reads it here).
        const { inboxToken, transcriptPath, ...shown } = r
        out[n.slice(0, -5)] = { ...shown, inbox: !!(r.inbox && inboxToken) }
      }
    } catch {
      /* being written: next time */
    }
  })
  return out
})
// A message into a Claude Code session's own inbox (agentInbox.js), only
// for the conversation the pane is in now. -> { ok } or { ok: false, error }
ipcMain.handle('agents:inbox', (_evt, q = {}) =>
  postToInbox({ sessionsDir: sessionsDir(), paneId: q && q.paneId, sessionId: q && q.sessionId, text: q && q.text })
)
ipcMain.handle('sessions:find', async (_evt, q = {}) => {
  try {
    // A pane on an SSH host: its conversation is on the host, never in this computer's files.
    if (q && typeof q.hostId === 'string') {
      if (q.agent !== 'antigravity' || !remoteHosts.get(q.hostId)) return null
      return await remoteFs.findAntigravitySession(q.hostId, q)
    }
    return await accountSessions.find(q || {})
  } catch {
    return null
  }
})
ipcMain.handle('sessions:list', async (_evt, q = {}) => {
  try { return await accountSessions.list(q) } catch { return [] }
})
// One past conversation (Agent Session History, sessionDetails.js): its
// first prompt and latest turns, its transcript shown in the file manager,
// its deletion (to the Recycle Bin).
ipcMain.handle('sessions:details', async (_evt, q = {}) => {
  try {
    // A conversation on an SSH host (its history): read there, over the
    // connection, never a sign-in (chat/remoteTranscripts.js).
    if (q && typeof q.hostId === 'string') {
      if (!remoteHosts.get(q.hostId)) return { ok: false }
      return await remoteSessionDetails({ readAgentFile: (hostId, r) => remoteFs.readAgentFile(hostId, r), hostId: q.hostId, agent: q.agent, id: q.id })
    }
    return await accountSessions.details(q || {})
  } catch { return { ok: false } }
})
// A terminal agent starting on an SSH host: whether its conversation is on
// the host (Claude Code's transcript, a Codex rollout), to resume it or
// start with a new id; never this computer's transcripts. Never a sign-in
// (remoteFs.readAgentFile). -> true | false | null (can't tell: not
// connected, no answer in time)
// On the host's pane lane (remoteFs.js LANES: never behind its Files session).
// Asked early by a pane that opens (beside its other checks) and again when
// its start line is made: the same answer, one request.
const sessionExistsAsked = new Map() // host\nagent\nid -> { at, promise }
ipcMain.handle('remote:agentSessionExists', async (_evt, hostId, agent, id) => {
  try {
    if (typeof hostId !== 'string' || !remoteHosts.get(hostId)) return null
    if (agent === 'antigravity') return await remoteFs.antigravityConversationExists(hostId, id)
    const key = `${hostId}\n${agent}\n${id}`
    const hit = sessionExistsAsked.get(key)
    if (hit && Date.now() - hit.at < 20_000) return await hit.promise
    const promise = remoteTranscriptExists({ readAgentFile: (h, r) => remoteFs.readAgentFile(h, { ...r, lane: 'pane' }), hostId, agent, sessionId: id, timeoutMs: 8000 })
    if (sessionExistsAsked.size > 100) sessionExistsAsked.clear()
    sessionExistsAsked.set(key, { at: Date.now(), promise })
    const res = await promise
    // Only "it is there" is kept (a conversation is not removed in seconds;
    // one not there yet may be written any moment, and a null is not known).
    if (res !== true && sessionExistsAsked.get(key)?.promise === promise) sessionExistsAsked.delete(key)
    return res
  } catch {
    return null
  }
})
ipcMain.handle('sessions:revealLog', async (_evt, q = {}) => {
  try { return await accountSessions.reveal(q || {}, (p) => shell.showItemInFolder(p)) } catch { return { ok: false, error: 'failed' } }
})
ipcMain.handle('sessions:delete', async (_evt, q = {}) => {
  try { return await accountSessions.remove(q || {}, (p) => shell.trashItem(p)) } catch { return { ok: false, error: 'failed' } }
})
// An Antigravity IDE conversation continued in a new agy CLI conversation
// (antigravityIdeHistory.js): its history written to a prompt file in
// Tessel's own folder. -> { ok, file, dir, cwd } or { ok: false, error }
ipcMain.handle('sessions:agyContinue', (_evt, q = {}) => {
  try {
    return prepareAntigravityContinue({ id: q && q.id }, { outDir: join(app.getPath('userData'), 'agy-continue') })
  } catch {
    return { ok: false, error: 'failed' }
  }
})
// The model an agent pane uses (for its header), or null.
// A terminal agent on an SSH host: its conversation file there (never this
// PC's settings), read over the connection, throttled (remoteAgentModel.js).
const remoteModels = createRemoteModelReader({ readAgentFile: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.readAgentFile(hostId, q) : { ok: false }) })
ipcMain.handle('agents:model', async (_evt, q = {}) => {
  try {
    if (q && q.remoteHostId != null) return typeof q.remoteHostId === 'string' && remoteHosts.get(q.remoteHostId) ? await remoteAgentModel(q, remoteModels) : null
    // A Codex pane on a managed account: its conversations are in that
    // account's Codex home (resolved here from the account, never a path from
    // the window).
    const query = { ...(q || {}) }
    delete query.codexDir
    // That account unreadable (removed meanwhile): never the system's
    // ~/.codex instead; the pane keeps what it showed.
    if (query.agentId === 'codex' && typeof query.accountId === 'string') {
      const roots = await accountSessions.roots({ agent: 'codex', accountId: query.accountId }).catch(() => null)
      if (!roots || !roots.codex) return { keep: true }
      query.codexDir = roots.codex
    }
    // Read in the session list's process (sessionListWorker.js): every pane
    // asking at a start held the main process for 3.5 s. Not read there (no
    // answer in time while it lists every conversation at a start, or an
    // error): not "no model", so the pane keeps what it shows (its saved
    // model, its screen) instead of an empty header.
    let unread = false
    const read = (mq, home) =>
      sessionLister.call('agentModel', mq, home).catch(() => {
        unread = true
        return null
      })
    const found = await agentModelLive(query, os.homedir(), globalThis.fetch, read)
    return !found && unread ? { keep: true } : found
  } catch {
    return null
  }
})

// The sub-agents of a terminal agent on an SSH host (Claude Code, Codex): its
// conversation's files there, read over the connection, throttled and only
// what they added (remoteAgentChildren.js). Asked by its pane header while
// the pane is on screen, its sidebar row and a Live Share guest's header.
const onHost = (fn) => (hostId, q) => (remoteHosts.get(hostId) ? fn(hostId, q) : { ok: false, error: 'unknown host' }) // i18n-ignore
const remoteChildren = createRemoteChildren({
  listSubagentFiles: onHost((h, q) => remoteFs.listSubagentFiles(h, q)),
  readSubagentMetas: onHost((h, q) => remoteFs.readSubagentMetas(h, q)),
  readAgentFile: onHost((h, q) => remoteFs.readAgentFile(h, q)),
  listCodexChildren: onHost((h, q) => remoteFs.listCodexChildren(h, q))
})
const remoteSchedules = createRemoteSchedules({ readAgentFile: onHost((h, q) => remoteFs.readAgentFile(h, q)) })
// The same for a Live Share guest's header: on the guests' lane of the host
// (remoteFs.js LANES), never in the host's own session.
const guestOnHost = (fn) => onHost((h, q) => fn(h, { ...q, lane: 'guest' }))
const guestRemoteChildren = createRemoteChildren({
  listSubagentFiles: guestOnHost((h, q) => remoteFs.listSubagentFiles(h, q)),
  readSubagentMetas: guestOnHost((h, q) => remoteFs.readSubagentMetas(h, q)),
  readAgentFile: guestOnHost((h, q) => remoteFs.readAgentFile(h, q)),
  listCodexChildren: guestOnHost((h, q) => remoteFs.listCodexChildren(h, q))
})
// A pane's sub-agents: on its SSH host when it runs there (remoteHostId),
// else in this PC's files (in the home its conversation came from).
// guest: asked for a Live Share guest.
function agentChildrenOf(q = {}, { guest = false } = {}) {
  if (q && q.remoteHostId != null) return (guest ? guestRemoteChildren : remoteChildren).children({ hostId: q.remoteHostId, agent: q.agent, sessionId: q.sessionId })
  return accountSessions.children(q)
}

// The models each agent's CLI listed (Settings > Agents > Refresh models):
// the kept lists, and a probe run only when asked (agentModelList.js).
let modelLister = null
// The CLIs are started from a worker thread (spawnOffThread.js): Muse's binary
// held the main process for 7.1 s on its start.
const getModelLister = () => (modelLister ||= createModelLister(app.getPath('userData'), { resolve: resolveProgram, spawn: spawnOff }))
ipcMain.handle('agents:modelLists', () => {
  try {
    return getModelLister().list()
  } catch {
    return {}
  }
})
// The agent's program changed since its list was read (agentModelList.js
// changed(): its files looked at, nothing started).
ipcMain.handle('agents:modelListChanged', (_evt, agent) => {
  try {
    return typeof agent === 'string' && getModelLister().changed(agent)
  } catch {
    return false
  }
})
// The models an agent on an SSH host can run (Codex: its own catalog there,
// hostModelList.js): the kept lists, and one read again when a pane asks.
let hostModelLister = null
const getHostModelLister = () =>
  (hostModelLister ||= createHostModelLister(app.getPath('userData'), { read: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.readCodexModels(hostId, q) : { ok: false }) }))
ipcMain.handle('agents:hostModelLists', () => {
  try {
    return getHostModelLister().list()
  } catch {
    return {}
  }
})
ipcMain.handle('agents:refreshHostModels', async (_evt, q = {}) => {
  try {
    const res = await getHostModelLister().refresh(q)
    if (res.ok) log.info('models', `model list of ${res.key}: ${res.models.length} models`)
    return res
  } catch {
    return { ok: false, reason: 'failed' }
  }
})
ipcMain.handle('agents:probeModels', async (_evt, q = {}) => {
  const agent = q && typeof q.agent === 'string' ? q.agent : ''
  const command = q && typeof q.command === 'string' ? q.command.slice(0, 300) : ''
  try {
    const res = await getModelLister().probe(agent, command)
    log.info('models', `model list for ${agent}: ${res.ok ? `${res.models.length} models` : `${res.reason} ${res.detail || ''}`}`)
    return res
  } catch (err) {
    return { ok: false, reason: 'failed', detail: String((err && err.message) || err).slice(0, 300) }
  }
})

// Windows input languages, for choosing the voice typing language.
// Returns [{ tag: 'fr-CA', name: 'Français (Canada)', tip: '0C0C:00001009' }].
ipcMain.handle('app:inputLanguages', () => {
  if (process.platform !== 'win32') return []
  return new Promise((resolve) => {
    const script =
      '[Console]::OutputEncoding = [Text.Encoding]::UTF8; $list = Get-WinUserLanguageList; ConvertTo-Json -Compress -InputObject @(foreach ($l in $list) { [pscustomobject]@{ tag = $l.LanguageTag; name = $l.LocalizedName; tip = @($l.InputMethodTips)[0] } })'
    // Started from a worker thread (execFile here is spawnOffThread.js's):
    // starting PowerShell on the main thread once held it for 2.8 s.
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { windowsHide: true, timeout: 15000 },
      (err, stdout) => {
        if (err) return resolve([])
        try {
          const data = JSON.parse(String(stdout).trim() || '[]')
          resolve((Array.isArray(data) ? data : [data]).filter((l) => l && l.tag))
        } catch {
          resolve([])
        }
      }
    )
  })
})

// The mic's key, in every program (micShortcut.js): the window turns the mic
// on or off, as when the key is pressed in it.
const micShortcut = createMicShortcut({
  globalShortcut,
  pressed: () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('mic:pressed')
  }
})
ipcMain.handle('mic:key', (event, chord) => fromMainWindow(event) && micShortcut.set(chord))

// Voice typing: optionally switch this window's input language (Windows
// dictation listens in the active input language; it does not auto-detect),
// then press Win+H, which opens Windows' built-in dictation for the focused
// terminal. Speech is handled by Windows; nothing is recorded by this app.
ipcMain.handle('app:voiceTyping', (_evt, opts = {}) => {
  if (process.platform !== 'win32') return false
  const hkl = hklFromTip(opts && opts.tip)
  log.info('voice', `start dictation, language ${opts && opts.tip ? opts.tip : 'keyboard default'}`)
  const hwnd = mainWindow ? mainWindow.getNativeWindowHandle().readBigUInt64LE(0) : 0n
  const lines = [
    'Add-Type -Namespace SP -Name Win -MemberDefinition \'[DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, System.UIntPtr extra); [DllImport("user32.dll")] public static extern bool PostMessage(System.IntPtr hWnd, uint msg, System.IntPtr w, System.IntPtr l);\''
  ]
  if (hkl && hwnd) {
    // WM_INPUTLANGCHANGEREQUEST
    lines.push(`[void][SP.Win]::PostMessage([IntPtr]${hwnd}, 0x50, [IntPtr]0, [IntPtr]${hkl})`)
    lines.push('Start-Sleep -Milliseconds 250')
  }
  lines.push(
    '[SP.Win]::keybd_event(0x5B, 0, 0, [UIntPtr]::Zero)',
    '[SP.Win]::keybd_event(0x48, 0, 0, [UIntPtr]::Zero)',
    '[SP.Win]::keybd_event(0x48, 0, 2, [UIntPtr]::Zero)',
    '[SP.Win]::keybd_event(0x5B, 0, 2, [UIntPtr]::Zero)'
  )
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', lines.join('; ')],
      { windowsHide: true, timeout: 15000 },
      (err) => resolve(!err)
    )
  })
})

// Links (sign-in pages, docs) open in the user's normal browser. Only web and
// mail links are allowed.
function isSafeExternal(url) {
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(url).protocol)
  } catch {
    return false
  }
}
ipcMain.handle('app:openExternal', async (_evt, url) => {
  if (!isSafeExternal(url)) return false
  await shell.openExternal(url)
  return true
})
// The window's link router is listening (createWindow's window-open handler).
let windowLinksRouted = false
ipcMain.handle('links:ready', (event) => {
  if (mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents) windowLinksRouted = true
  return windowLinksRouted
})

// Keep the computer awake (Settings > Agents): the renderer says when, as
// it knows which agents are working. The screen may still turn off.
let keepAwakeId = null
ipcMain.handle('power:keepAwake', (_evt, on) => {
  if (on === true && keepAwakeId === null) keepAwakeId = powerSaveBlocker.start('prevent-app-suspension')
  if (on !== true && keepAwakeId !== null) {
    powerSaveBlocker.stop(keepAwakeId)
    keepAwakeId = null
  }
  return keepAwakeId !== null
})

// Multi-agent helpers: git worktrees and MCP server management.
const safe = (fn) => async (_evt, arg) => {
  try {
    return await fn(arg)
  } catch (err) {
    log.error('tools', err)
    return { ok: false, error: err.message }
  }
}
ipcMain.handle(
  'git:info',
  safe((cwd) => gitInfo(cwd))
)
// The sidebar's "other branches": the worktrees of an open project's
// repository (read-only, worktreeList.js).
const worktreeList = createWorktreeList()
ipcMain.handle(
  'git:worktrees',
  // A remote project's (its virtual root): over its host's signed-in session.
  safe((cwd) => (isRemotePath(cwd) ? remoteFs.gitWorktrees(cwd) : worktreeList.list(cwd)))
)
// Clean up worktrees: the git evidence of an open local project's other
// worktrees (read-only, worktreeCleanup.js); removing goes through review:remove.
// A task copy git unregistered while its folder stayed: remembered so its
// delete can be tried again, even after a restart (worktreeLeftover.js).
const worktreeLeftovers = createLeftoverStore({ file: join(app.getPath('userData'), 'worktree-leftovers.json') })
setLeftoverStore(worktreeLeftovers)
const worktreeCleanup = createWorktreeCleanup({ list: (cwd) => worktreeList.list(cwd), leftovers: worktreeLeftovers })
ipcMain.handle(
  'git:worktreeCleanupScan',
  safe((cwd) => (isRemotePath(cwd) ? { ok: false, error: 'remote' } : worktreeCleanup.scan(cwd)))
)
ipcMain.handle(
  'git:createWorktree',
  safe(async ({ cwd, label, options } = {}) => {
    const res = await createWorktree(cwd, label, options)
    // Recorded only when made from HEAD or a local branch (never a pinned
    // commit such as a pull request's head, nor a remote branch).
    if (res && res.ok) workerCopies.created({ path: res.path, project: res.root, baseKind: res.baseKind })
    return res
  })
)
const accountOptions = { userData: app.getPath('userData'), runLogin: createProviderLogin() }
// A remote project's GitHub form and Create PR: its repository named from
// its remote's URL, read on the host (remoteFs.js githubContext). A local
// folder that is no clone of one gets the repository chosen for it.
registerIssueServices({
  ipcMain,
  dir: join(app.getPath('userData'), 'linear'),
  safeStorage,
  github: createGithubService({
    remote: { isRemote: isRemotePath, context: (root) => remoteFs.githubContext(root) },
    chosen: createChosenRepos({ file: join(app.getPath('userData'), 'github-repos.json') })
  }),
  onPrCreated: (url) => usageStats.prCreated(url)
})
// Remote hosts over SSH (remoteHosts.js): Settings > SSH Hosts, the status bar.
const remoteHosts = createRemoteHosts({ dir: app.getPath('userData'), onChange: (states) => send('remoteHosts:state', states) })
// A remote project's Files / Changes session (remoteFs.js) counts as one of
// the host's connections: Disconnect ends it like a terminal.
const isRemoteFsPane = (id) => typeof id === 'string' && id.startsWith(REMOTE_FS_PREFIX)
// The shared ssh2 connection of each host (ssh/sshRemote.js): it lives in
// the terminal host (so remote terminals survive app restarts like local
// ones), reached through `host`, created further down (used lazily here).
const sshRemote = createSshRemote({
  host: {
    ensure: () => host.ensure(),
    request: (op, body, timeout) => host.request(op, body, timeout),
    send: (op, body) => host.send(op, body),
    get connected() {
      return host.connected
    },
    get features() {
      return host.features
    }
  },
  hosts: remoteHosts,
  send: (channel, payload) => send(channel, payload),
  log,
  t,
  sshExe: () => findSshExe()
})
registerRemoteHosts({
  ipcMain,
  service: remoteHosts,
  // (Disconnect or a removed host: the Files session and its lanes end.)
  killPane: (id) => (isRemoteFsPane(id) ? remoteFs.closePane(id, 'disconnect') : host.send('kill', { id })),
  closeFiles: (hostId, reason) => remoteFs.closeHost(hostId, reason),
  ssh: sshRemote
})
// Its passwords, passphrases and host key questions come through OpenSSH's
// npm run dev did not always leave the helper next to index.js (the build
// plugin only covers it reliably in packaged builds): in development Tessel
// builds it itself when it is missing, with the same script, in the
// background. Until then ssh asks in the terminal.
if (!app.isPackaged && process.platform === 'win32' && !askpassExePath(__dirname)) {
  const script = join(app.getAppPath(), 'scripts', 'build-askpass.mjs')
  if (fs.existsSync(script)) {
    execFile(
      process.execPath,
      [script, join(__dirname, 'tessel-askpass.exe')],
      { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, timeout: 120000 },
      (err) => {
        if (err) log.warn('ssh', `askpass helper not built: ${err.message}`)
        else log.info('ssh', 'askpass helper built for development')
      }
    )
  }
}
// The same for the tessel command's launcher (Settings > General > Tessel CLI).
if (!app.isPackaged && process.platform === 'win32' && !fs.existsSync(join(__dirname, 'tessel-cli.exe'))) {
  const script = join(app.getAppPath(), 'scripts', 'build-askpass.mjs')
  if (fs.existsSync(script)) {
    execFile(
      process.execPath,
      [script, '--cli', join(__dirname, 'tessel-cli.exe')],
      { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, timeout: 120000 },
      (err) => {
        if (err) log.warn('cli', `command launcher not built: ${err.message}`)
        else log.info('cli', 'command launcher built for development')
      }
    )
  }
}
// askpass channel (sshAskpass.js): only ssh can ask, the answer goes back to
// ssh's helper, never to the terminal. Never logged.
const sshAskpass = createSshAskpass({
  helperPath: () => askpassExePath(__dirname),
  // The pipe is served by the helper, with a DACL for this user only.
  netApi: createAskpassPipeHost({ exePath: () => askpassExePath(__dirname) }),
  send: (channel, payload) => send(channel, payload),
  // Ctrl+C when the user cancels (stops ssh); never an answer.
  // (A Files session has no terminal: cancelling ends it instead.)
  writePty: (id, data) => {
    if (!isRemoteFsPane(id)) host.send('write', { id, data })
  },
  onConnected: (id) => {
    remoteHosts.paneConnected(id)
    remoteAgentCheck.paneConnected(id)
  },
  onConnecting: (id) => remoteHosts.paneConnecting(id),
  onCancel: (id, hostId) => {
    if (isRemoteFsPane(id)) remoteFs.closePane(id, 'auth-cancelled')
    else if (hostId) remoteHosts.markDisconnecting(hostId)
  },
  log
})
// One answer path for both: askpass (system ssh) and ssh2 questions.
registerSshAskpass({
  ipcMain,
  broker: { submit: (req) => (sshRemote.isPane(req && req.paneId) ? sshRemote.submit(req) : sshAskpass.submit(req)) }
})
// A repository whose own git config runs programs (core.fsmonitor, filters,
// textconv, hooksPath, sshCommand): asked once whether to trust it, the
// answer kept per repository and settings (gitSafety.js); until then git
// runs with them off.
setGitTrust(
  createGitTrust({
    file: join(app.getPath('userData'), 'git-trust.json'),
    ask: async ({ name, where, risky }) => {
      const shown = risky
        .slice(0, 8)
        .map((r) => {
          const value = String(r.value).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 160)
          return r.key === 'hook' ? t('main.gitTrust.hook', 'hook: {{name}}', { name: value }) : `${r.key} = ${value}`
        })
        .join('\n')
      const opts = {
        type: 'warning',
        title: t('main.gitTrust.title', 'Trust this repository?'),
        message: where
          ? t('main.gitTrust.messageRemote', 'The git settings of {{repo}} on {{host}} run programs on that host when Tessel reads its status.', { repo: name, host: where })
          : t('main.gitTrust.message', 'The git settings of {{repo}} run programs on this computer when Tessel reads its status.', { repo: name }),
        detail: `${shown}${risky.length > 8 ? '\n…' : ''}\n\n${t('main.gitTrust.detail', 'Trust it only if you know where this folder comes from. Until then Tessel runs git with these settings turned off.')}`,
        buttons: [t('main.gitTrust.trust', 'Trust and run them'), t('main.gitTrust.dontTrust', 'Keep them off')],
        defaultId: 1,
        cancelId: 1,
        noLink: true
      }
      const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
      const res = win ? await themedMessageBox(win, opts) : await themedMessageBox(opts)
      return res.response === 0
    }
  })
)
// Files, Changes and the editor of remote projects (remoteFs.js): one ssh
// session per host, the same askpass dialog.
// tessel-host (host/daemon.ts): the programs of this build's release
// (resources/host; none in a plain checkout without them), put on a host at
// the first connection and serving its Files panel from then on.
const bundledHost = loadBundledHost(bundledHostDir({ packaged: app.isPackaged, resourcesPath: process.resourcesPath, appPath: app.getAppPath() }), { log: (text) => log.warn('remote-host', text) })
const remoteFs = createRemoteFs({ hosts: remoteHosts, askpass: sshAskpass, ssh: sshRemote, send: (channel, payload) => send(channel, payload), log, hostBundle: bundledHost })
registerRemoteFs({ ipcMain, service: remoteFs })
// Claude Code's folder trust on an SSH host, written there before its start
// line is typed (remoteAgent/remoteAgentFolderTrust.js): a saved remote
// project only, on a connection already signed in (never a sign-in).
const remoteAgentTrust = createRemoteAgentFolderTrust({
  run: (hostId, fn, args, opts) => remoteFs.accountCall(hostId, fn, args, opts),
  connected: (hostId) => remoteFs.connectedQuietly(hostId),
  // A pane of that host still signing in (the one being started): waited for briefly.
  connecting: (hostId) => {
    const s = remoteHosts.snapshot()[hostId]
    return !!(s && s.status === 'connecting')
  },
  homeOf: (hostId) => remoteFs.hostHome(hostId),
  loginDir: (hostId, agent) => remoteAccounts.loginDir(hostId, agent),
  // Its login shell's CLAUDE_CONFIG_DIR not read yet on this connection: read
  // now, in the background (never a sign-in), for the next start.
  learnLoginDir: (hostId) => remoteAccounts.detect(hostId),
  isSavedHost: (hostId) => !!remoteHosts.get(hostId),
  log
})
// ({ hostId, agentId, remotePath, hostAccount, enabled }) -> an outcome word
// (the window waits for it, at most a few seconds; it never throws).
ipcMain.handle('remoteAgents:preTrust', async (_evt, q) => {
  const o = q && typeof q === 'object' ? q : {}
  try {
    return await remoteAgentTrust.apply({ agentId: o.agentId, hostId: o.hostId, remotePath: o.remotePath, hostAccount: o.hostAccount === undefined ? null : o.hostAccount, enabled: o.enabled === true })
  } catch {
    return 'failed'
  }
})
// The saved remote projects (the layout on disk; each save updates them).
try {
  const saved = readJsonSafe(layoutFile(), isLayout)
  remoteFs.setRoots(remoteRootsOfLayout(saved && saved.data))
  remoteAgentTrust.setRoots(remoteRootsOfLayout(saved && saved.data))
  worktreeList.setRoots(localRepoRootsOfLayout(saved && saved.data))
  agentFolderTrust.setRoots(chosenRootsOfLayout(saved && saved.data))
} catch {
  /* none yet: the first save brings them */
}
app.on('will-quit', () => remoteFs.close())
// A remote project's path (ssh://…) in a call made for local files.
const remoteArg = (q) => (q && typeof q === 'object' ? isRemotePath(q.root) || isRemotePath(q.file) || isRemotePath(q.path) : isRemotePath(q))
// A Live Share host's project (lshare://…, liveShare/guestRouting.js): the
// same calls go to the host through this Tessel's Live Share session
// (liveShare/guestFs.js); a session not there answers that the host did not.
const offlineFs = createGuestFs({ request: () => Promise.reject(new Error('offline')) })
const guestFs = () => (liveShare && liveShare.guestFs) || offlineFs
// "Download…" of the file explorer (fileDownload.js): files and folders, local
// or remote; a folder's progress goes to the window.
const downloadFile = createFileDownload({ dialog, getWindow: () => mainWindow, downloadsDir: () => app.getPath('downloads'), remote: remoteFs, guest: guestFs, progress: (info) => send('explorer:progress', { kind: 'download', ...info }) })
// Files dropped from Windows onto a folder of the explorer (explorerImport.js).
const importPaths = createExplorerImport({ remote: remoteFs, progress: (info) => send('explorer:progress', { kind: 'import', ...info }) })
ipcMain.handle('explorer:import', safe((q) => importPaths(q || {})))
// A file dragged out to Windows (dragOut.js): a one-file address on 127.0.0.1.
const dragOut = createDragOut({ remote: remoteFs, guest: guestFs, session: () => (liveShare && liveShare.guestSession ? liveShare.guestSession() : 0) })
ipcMain.handle('explorer:dragOutPrepare', safe((q) => dragOut.prepare(q || {})))
ipcMain.on('explorer:dragOutRevoke', (_evt, url) => dragOut.revoke(url))
app.on('will-quit', () => dragOut.close())
ipcMain.handle('explorer:download', (_event, file) => downloadFile(file))
// Add a project (addProject.js): clone from a URL, create a new one, find the
// repositories in a folder.
registerAddProject({ ipcMain, service: createAddProject({ send: (channel, payload) => send(channel, payload) }) })
// Each Claude session runs on its own account's folder (claudeAccounts.js).
// An older version's account switch put an account's sign-in into the system
// Claude files; the system's own is put back once, when no Claude session
// that version started still runs (they all use the system folder).
const claudeAccounts = createClaudeAccounts({
  ...accountOptions,
  log,
  canMigrate: async () => (await oldClaudeSessions()).length === 0
})
const accounts = createProviderAccounts({
  claude: claudeAccounts,
  codex: createCodexAccounts(accountOptions)
})
// Each Claude account's subscription as Anthropic reports it now
// (claudePlanCheck.js, made once the usage reader is): what the window is
// shown of the accounts carries it, so a canceled plan is not shown as the
// one the login file still names.
let claudePlans = null
const shownAccounts = {
  ...accounts,
  list: async () => {
    const list = await accounts.list()
    return claudePlans ? claudePlans.decorate(list) : list
  }
}
// The agents' accounts on SSH hosts (remoteAgent/remoteAccounts.js): who
// each one is signed in with there (identity fields only), and the folders
// Tessel makes there for one account each, so a pane on the host runs on
// the account you choose. A change to a folder, or a sign-out, is asked
// here, in main (never on the window's word).
const remoteAccounts = createRemoteAccounts({
  // A change you asked for (a folder made, an agent started on it, removed)
  // only on a host already connected or with a terminal open on it: never
  // a sign-in to a saved host nobody is using.
  run: (hostId, fn, args, opts) => {
    if (!remoteHosts.get(hostId)) return { error: t('main.remote.notFound', 'This remote host is no longer saved in Tessel.') }
    if (opts && opts.user && !remoteFs.connectedQuietly(hostId) && !remoteHosts.panesOf(hostId).length) {
      const target = remoteHosts.get(hostId)
      return { notConnected: true, error: t('main.remoteFs.notConnected', '{{host}} is not connected. Use Connect to sign in.', { host: (target && target.label) || hostId }) }
    }
    return remoteFs.accountCall(hostId, fn, args, opts)
  },
  label: (hostId) => {
    const target = remoteHosts.get(hostId)
    return (target && target.label) || hostId
  },
  confirm: (q) => confirmRemoteAccount(q),
  stopPanes: (hostId, ids, login) => stopAccountPanes(hostId, ids, login),
  // A new folder gets the team tools and hooks from the shim's install.
  afterChange: (hostId) => {
    remoteShims.forget(hostId)
    return remoteShims.ensure(hostId)
  },
  // A host's Claude subscriptions checked (the host asks Anthropic itself):
  // the window reads the accounts again.
  onPlans: () => send('claudePlans:changed', {}),
  log
})
// The panes still running on a login that is about to be removed or signed
// out of (the window names them): their terminals on that host are ended,
// their chats closed (only the ones main sees on that host and account), and
// Tessel waits until they are gone (a running agent would write its sign-in
// back). login: { agent, account } (account null: the agent's own). -> { ok }
async function stopAccountPanes(hostId, ids, login = {}) {
  const onHost = new Set(remoteHosts.panesOf(hostId))
  const terms = ids.filter((id) => onHost.has(id))
  for (const id of terms) {
    remoteHosts.paneClosing(id)
    host.send('kill', { id })
  }
  await Promise.all(chatsOnLogin(chatSessions.list(), ids, { hostId, agent: login.agent, account: login.account }).map((paneId) => chatSessions.close({ paneId }).catch(() => null)))
  for (let i = 0; i < 40; i++) {
    const left = new Set(remoteHosts.panesOf(hostId))
    if (!terms.some((id) => left.has(id))) return { ok: true }
    await new Promise((r) => setTimeout(r, 250))
  }
  log.warn('remote-accounts', `panes on ${hostId} did not stop before a removal`) // i18n-ignore log
  return { ok: false }
}
async function confirmRemoteAccount({ kind, host, agent, email, panes = 0, keychain = false }) {
  const name = AGENT_PRESETS.find((a) => a.id === agent)?.name || agent
  const who = email || t('main.remoteAccounts.thisAccount', 'this account')
  const stopping = panes > 0 ? t('main.remoteAccounts.stopsPanes', panes === 1 ? 'One pane still runs on it: Tessel stops it first (it would write the sign-in back).' : '{{count}} panes still run on it: Tessel stops them first (they would write the sign-in back).', { count: panes }) : ''
  let opts
  if (kind === 'signOut') {
    opts = {
      type: 'warning',
      title: t('main.remoteAccounts.signOutTitle', 'Sign {{agent}} out on {{host}}?', { agent: name, host }),
      message: t('main.remoteAccounts.signOutMessage', '{{agent}} on {{host}} is signed in with {{account}} in its own folder. Signing out removes that sign-in from the host: every session there that is not on an account folder of Tessel’s will need to sign in again.', { agent: name, host, account: who }),
      detail: [stopping, keychain ? t('main.remoteAccounts.keychainStays', 'This is a Mac: Tessel removes the sign-in file only. The login Claude Code keeps in the macOS Keychain stays; sign out in Claude Code there (/logout) to remove it.') : ''].filter(Boolean).join('\n\n') || undefined,
      buttons: [t('main.remoteAccounts.signOut', 'Sign out on the host'), t('main.remoteAccounts.cancel', 'Cancel')]
    }
  } else if (kind === 'removeOrphan') {
    opts = {
      type: 'warning',
      title: t('main.remoteAccounts.removeOrphanTitle', 'Remove the sign-in left on {{host}}?', { host }),
      message: t('main.remoteAccounts.removeOrphanMessage', 'An agent that kept running after its account folder was removed wrote a sign-in for {{account}} ({{agent}}) back on {{host}}. Tessel removes that folder and its sign-in.', { account: who, host, agent: name }),
      detail: [stopping, agent === 'codex' ? t('main.remoteAccounts.keptCodex', 'Kept: its conversations (sessions and archived sessions) and its prompt history go to the host’s own Codex folder (~/.codex).') : t('main.remoteAccounts.keptClaude', 'Kept: its conversations are in the host’s own Claude folder already (~/.claude); its prompt history is added to the one there.')].filter(Boolean).join('\n\n'),
      buttons: [t('main.remoteAccounts.remove', 'Remove from this host'), t('main.remoteAccounts.cancel', 'Cancel')]
    }
  } else {
    opts = {
      type: 'warning',
      title: t('main.remoteAccounts.removeTitle', 'Remove {{account}} from {{host}}?', { account: who, host }),
      message: t('main.remoteAccounts.removeMessage', 'Tessel removes the folder it made on {{host}} for {{account}} ({{agent}}): its sign-in there goes with it. Panes on that account will need another account to start again.', { account: who, host, agent: name }),
      detail: [stopping, agent === 'codex' ? t('main.remoteAccounts.keptCodex', 'Kept: its conversations (sessions and archived sessions) and its prompt history go to the host’s own Codex folder (~/.codex).') : t('main.remoteAccounts.keptClaude', 'Kept: its conversations are in the host’s own Claude folder already (~/.claude); its prompt history is added to the one there.')].filter(Boolean).join('\n\n'),
      buttons: [t('main.remoteAccounts.remove', 'Remove from this host'), t('main.remoteAccounts.cancel', 'Cancel')]
    }
  }
  const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
  const res = win ? await themedMessageBox(win, { ...opts, defaultId: 1, cancelId: 1, noLink: true }) : await themedMessageBox({ ...opts, defaultId: 1, cancelId: 1, noLink: true })
  return res.response === 0
}
// Settings > Where you're signed in > Check, on a WSL distro that is not
// running: starting it is asked here.
async function confirmStartDistro(name) {
  const opts = {
    type: 'question',
    title: t('main.signedIn.startTitle', 'Start {{name}}?', { name }),
    message: t('main.signedIn.startMessage', 'The WSL distro {{name}} is not running. Tessel starts it to look at the agents’ sign-ins there (it keeps running until Windows stops it).', { name }),
    buttons: [t('main.signedIn.start', 'Start and check'), t('main.remoteAccounts.cancel', 'Cancel')],
    defaultId: 1,
    cancelId: 1,
    noLink: true
  }
  const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
  const res = win ? await themedMessageBox(win, opts) : await themedMessageBox(opts)
  return res.response === 0
}
const remoteAccountArgs = (q) => {
  const hostId = q && typeof q === 'object' && typeof q.hostId === 'string' && /^[\w-]{1,80}$/.test(q.hostId) && remoteHosts.get(q.hostId) ? q.hostId : null
  const agent = q && typeof q.agent === 'string' ? q.agent : null
  const id = q && typeof q.id === 'string' ? q.id : null
  const panes = q && Array.isArray(q.panes) ? q.panes.filter((p) => typeof p === 'string').slice(0, 50) : []
  return { hostId, agent, id, panes }
}
const noHost = () => ({ ok: false, error: t('main.remote.notFound', 'This remote host is no longer saved in Tessel.') })
// ({ hostId, fresh, relogin }) -> { ok, entries: [{ agent, scope, id, email, plan... }] } | { ok: false, notConnected?, error }
ipcMain.handle('remoteAccounts:detect', async (_evt, q) => {
  const { hostId } = remoteAccountArgs(q)
  if (!hostId) return noHost()
  return publicDetection(await remoteAccounts.detect(hostId, { fresh: !!(q && q.fresh === true), relogin: !!(q && q.relogin === true) }))
})
ipcMain.handle('remoteAccounts:create', async (_evt, q) => {
  const { hostId, agent } = remoteAccountArgs(q)
  if (!hostId) return noHost()
  const res = await remoteAccounts.create(hostId, agent)
  return res.ok ? { ok: true, id: res.id } : { ok: false, error: res.error, ...(res.notConnected ? { notConnected: true } : {}) }
})
// The words typed before the agent's command on the host (its folder).
// signedIn: only a folder signed in (a new pane on the host's default account).
ipcMain.handle('remoteAccounts:launchEnv', async (_evt, q) => {
  const { hostId, agent, id } = remoteAccountArgs(q)
  if (!hostId) return noHost()
  const res = await remoteAccounts.launchEnv(hostId, agent, id, { signedIn: !!(q && q.signedIn === true) })
  return res.ok ? { ok: true, prefix: res.prefix } : { ok: false, error: res.error, ...(res.missing ? { missing: true } : {}), ...(res.signedOut ? { signedOut: true } : {}) }
})
// panes: the window's panes still on that login (stopped first, after the yes).
ipcMain.handle('remoteAccounts:remove', async (_evt, q) => {
  const { hostId, agent, id, panes } = remoteAccountArgs(q)
  if (!hostId) return noHost()
  return remoteAccounts.remove(hostId, agent, id, { panes, orphan: !!(q && q.orphan === true) })
})
ipcMain.handle('remoteAccounts:signOut', async (_evt, q) => {
  const { hostId, agent, panes } = remoteAccountArgs(q)
  if (!hostId) return noHost()
  return remoteAccounts.signOut(hostId, agent, { panes })
})
// Which config folder each pane's agent really runs on there (its process's
// CLAUDE_CONFIG_DIR / CODEX_HOME, nothing else read), one pass for all the
// panes asked. ({ hostId, list: [{ paneId, agent }] })
ipcMain.handle('remoteAccounts:paneFolders', async (_evt, q) => {
  const { hostId } = remoteAccountArgs(q)
  if (!hostId) return noHost()
  const list = q && Array.isArray(q.list) ? q.list.slice(0, 50).map((p) => ({ paneId: p && typeof p.paneId === 'string' ? p.paneId : '', agent: p && typeof p.agent === 'string' ? p.agent : '' })) : []
  return remoteAccounts.paneFolders(hostId, list)
})
// "Copy account details": presence flags only. ({ hostId, agent, id, paneId })
ipcMain.handle('remoteAccounts:diagnose', async (_evt, q) => {
  const { hostId, agent, id } = remoteAccountArgs(q)
  if (!hostId) return noHost()
  return remoteAccounts.diagnose(hostId, agent, id, q && typeof q.paneId === 'string' ? q.paneId : null)
})
// Why a sign-in is never copied from this PC to a host (the sign-in dialog says it).
ipcMain.handle('remoteAccounts:copyPolicy', (_evt, agent) => copyRemotePolicy(agent))
// "Where you're signed in" (signedInPlaces.js): this PC, its WSL distros,
// the saved SSH hosts (each checked on its own, never a sign-in).
const signedInPlaces = createSignedInPlaces({
  accounts: shownAccounts,
  localSignIn: (() => {
    const sources = createUsageProviderSources({})
    return (provider) => sources.signIn(provider)
  })(),
  localOthers: () => copilotRows({ home: os.homedir() }),
  hosts: remoteHosts,
  connected: (hostId) => remoteFs.connectedQuietly(hostId),
  remoteAccounts,
  wsl:
    process.platform === 'win32'
      ? createWslAccounts({ wslExe: join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wsl.exe'), exists: (p) => fs.existsSync(p) })
      : null,
  confirmStart: (name) => confirmStartDistro(name),
  // A WSL distro's Claude subscriptions checked: the window reads them.
  onPlans: () => send('claudePlans:changed', {})
})
ipcMain.handle('signedIn:places', async () => {
  try {
    return await signedInPlaces.places()
  } catch {
    return { ok: false }
  }
})
ipcMain.handle('signedIn:scan', async (_evt, id, opts) => {
  try {
    return await signedInPlaces.scan(id, { fresh: !!(opts && opts.fresh === true), relogin: !!(opts && opts.relogin === true), start: !!(opts && opts.start === true) })
  } catch {
    return { ok: false }
  }
})
// The terminals the host ran when Tessel connected to it, and the processes
// that ended since: tells the Claude sessions an older version started.
let hostPtysAtConnect = []
const endedPtyPids = new Set()
async function oldClaudeSessions() {
  await host.ensure()
  return findOldClaudeSessions(hostPtysAtConnect, endedPtyPids)
}
// Settings > AI provider accounts (and the notice at startup): the switch
// still to be undone, and the sessions it waits for.
ipcMain.handle('accounts:claudeSwitch', async () => {
  try {
    if (!(await claudeAccounts.switchPending())) return { pending: false, panes: [] }
    const panes = await oldClaudeSessions()
    log.info('accounts', `Claude account switch: waiting for ${panes.length} session(s) started before the update`) // i18n-ignore log
    return { pending: true, panes }
  } catch (err) {
    log.warn('accounts', `Claude account switch: state unreadable (${err && err.message})`) // i18n-ignore log
    return { pending: false, panes: [], error: err && err.message }
  }
})
// Those sessions stopped together (the window starts each again on its
// account, conversation resumed), then the system's sign-in put back. Never
// stopped when it can't be undone (checked first). stopped: they were
// stopped (the window starts them again, whatever the result);
// snapshotInvalid: only giving the switch up is left.
ipcMain.handle('accounts:finishClaudeSwitch', async () => {
  let stopped = false
  try {
    log.info('accounts', 'Claude account switch: checking before the sessions stop') // i18n-ignore log
    const check = await claudeAccounts.checkSwitch()
    if (!check.ok) {
      log.warn('accounts', `Claude account switch: can't be undone (${check.error})`) // i18n-ignore log
      return { ok: false, error: check.error, snapshotInvalid: !!check.snapshotInvalid }
    }
    const ids = await oldClaudeSessions()
    log.info('accounts', `Claude account switch: stopping ${ids.length} session(s)`) // i18n-ignore log
    for (const id of ids) host.send('kill', { id })
    stopped = ids.length > 0
    for (let i = 0; i < 60 && (await oldClaudeSessions()).length; i++) await new Promise((r) => setTimeout(r, 250))
    const left = (await oldClaudeSessions()).length
    if (left) log.warn('accounts', `Claude account switch: ${left} session(s) did not stop`) // i18n-ignore log
    const res = { ...(await claudeAccounts.migrate()), stopped }
    log.info('accounts', 'Claude account switch: undone, the system sign-in is back') // i18n-ignore log
    return res
  } catch (err) {
    log.warn('accounts', `Claude account switch failed: ${err && err.message}`) // i18n-ignore log
    // pending: one of those sessions did not stop.
    return { ok: false, error: err && err.message, pending: !!(err && err.switchPending), stopped }
  }
})
// Its snapshot unusable: the switch given up (claudeAccounts discardSwitch),
// those sessions stopped first as well (they would write the old sign-in
// back); the window starts them again.
ipcMain.handle('accounts:discardClaudeSwitch', async () => {
  let stopped = false
  try {
    const ids = await oldClaudeSessions()
    for (const id of ids) host.send('kill', { id })
    stopped = ids.length > 0
    for (let i = 0; i < 60 && (await oldClaudeSessions()).length; i++) await new Promise((r) => setTimeout(r, 250))
    return { ...(await claudeAccounts.discardSwitch()), stopped }
  } catch (err) {
    return { ok: false, error: err && err.message, stopped }
  }
})
ipcMain.handle('accounts:list', safe(() => shownAccounts.list()))
// Live Share's copy of the host's usage (liveShare/shareUsage.js): the
// provider results below, their cache, and the local Codex readings (at most
// once a minute; accountUsage is made further down, read only once a guest
// follows it).
const shareUsage = createShareUsage({ localUsage: () => accountUsage.usage(), log })
// Settings > AI provider accounts: Gemini, OpenCode Go and MiniMax usage
// credentials, encrypted with the OS (providerCredentials.js). Also read by
// Settings > Context for Gemini's exact counts (the Gemini CLI login).
const providerCredentials = createProviderCredentials({ dir: join(app.getPath('userData'), 'provider-credentials'), safeStorage })
// Usage refresh: at startup, every 2 min (Settings) while the window is in use,
// on focus when older than 5 min, and from the chats' own rate-limit reports
// (usagePoller.js); results are pushed on providerUsage:update.
const providerUsage = registerProviderUsage({
  ipcMain,
  accounts,
  userData: app.getPath('userData'),
  log,
  listAgents: () => getAgents(),
  // Antigravity's usage: agy runs with the fresh PATH, like the panes.
  cliEnv: () => freshEnv(),
  send,
  getWindow: () => mainWindow,
  onLiveIngest: (ingest) => {
    usageLiveIngest = ingest
  },
  // Live Share: the host's usage for guests with the right, from these same
  // results and the refresh's cache (liveShare/shareUsage.js): never a
  // provider call of its own.
  onResult: (result) => shareUsage.onResult(result),
  onCache: (read) => shareUsage.setCache(read),
  credentials: providerCredentials,
  livePlan: (accountId) => claudePlans?.planOf(accountId),
  onNoSubscription: (accountId) => claudePlans?.noSubscription(accountId)
})
// Checked a couple of minutes after startup, then every few hours; when
// Settings > AI provider accounts opens; at once when Claude's usage is
// refused for want of a subscription. A change is pushed to the window.
claudePlans = createClaudePlanCheck({
  file: join(app.getPath('userData'), 'claude-plans.json'),
  accounts,
  usage: providerUsage,
  log,
  onChange: () => send('claudePlans:changed', {})
})
app.whenReady().then(() => claudePlans.start())
app.on('will-quit', () => claudePlans.stop())
ipcMain.handle('accounts:checkPlans', safe((opts) => claudePlans.checkAll({ force: !!(opts && opts.force === true) })))
// An agent's own turn said its Claude account is suspended, or usable again.
ipcMain.handle('accounts:markHold', safe((q) => claudePlans.mark(q?.accountId ?? null, { kind: q?.kind ?? null, at: q?.at })))
ipcMain.handle('accounts:loginStatus', safe((id) => accounts.loginStatus(id)))
ipcMain.handle('accounts:launchEnv', safe((query) => typeof query === 'string'
  ? accounts.launchEnv(query) : accounts.launchEnv(query?.provider, query?.accountId)))
// The past conversations list is read in its own process (it reads hundreds
// of transcript files; here it froze the window for 130-250 ms).
const sessionLister = createSessionLister({
  fork: () => utilityProcess.fork(join(__dirname, 'sessionListWorker.js'), [], { serviceName: 'Tessel session list' }),
  fallback: listSessions,
  // The other agent file readings done there (sessionListWorker.js METHODS),
  // read here as before when that process cannot answer.
  fallbacks: {
    agentModel: (q, home) => agentModel(q, home),
    children: (name, ...args) => readChildrenHere(name, ...args),
    // Never a whole conversation read in this process: nothing to show then.
    agentSchedules: () => [],
    findAgentSession: (q, home) => findAgentSession(q, home),
    findCodexSession: (q, home, now, root) => findCodexSession(q, home, now, root)
  },
  log
})
app.on('will-quit', () => sessionLister.close())
const accountSessions = createAccountSessions({
  accounts,
  listSessions: sessionLister.list,
  readChildren: (name, ...args) => sessionLister.call('children', name, ...args),
  readSchedules: (...args) => sessionLister.call('agentSchedules', ...args),
  readFind: (name, ...args) => sessionLister.call(name, ...args),
  sessionsDir
})
const accountUsage = createAccountUsage({ accounts, userData: app.getPath('userData') })
// Tokens, time and estimated cost of each job (task card) and pane session,
// from the agents' session files in every account's folder (jobCost.js).
let jobCostHomes = { at: 0, agentHomes: null }
async function jobCostHomeList(agent) {
  if (!jobCostHomes.agentHomes || Date.now() - jobCostHomes.at > 60000) {
    const agentHomes = { claude: new Set(), codex: new Set() }
    let rows = []
    try {
      rows = (await accounts.list()).providers || []
    } catch {
      rows = []
    }
    for (const a of ['claude', 'codex']) {
      const row = rows.find((r) => r.provider === a)
      const ids = [undefined, null, ...((row && row.accounts) || []).map((x) => x && x.id).filter(Boolean)]
      for (const accountId of ids) {
        try {
          const r = await accountSessions.roots({ agent: a, accountId })
          if (r && r[a]) agentHomes[a].add(r[a])
        } catch {
          // that account's folder is unknown
        }
      }
    }
    jobCostHomes = { at: Date.now(), agentHomes }
  }
  return [...(jobCostHomes.agentHomes[agent] || [])]
}
const jobCost = createJobCost({
  userDataDir: app.getPath('userData'),
  sessionsDir: () => sessionsDir(),
  homes: jobCostHomeList,
  isRemote: isRemotePath,
  send,
  // A terminal agent on an SSH host: its conversation file there, read over
  // the host's connection (never a sign-in).
  hostOfPane: (paneId) => {
    for (const h of remoteHosts.list()) if (remoteHosts.panesOf(h.id).includes(paneId)) return h.id
    return null
  },
  readAgentFile: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.readAgentFile(hostId, q) : { ok: false, error: 'unknown host' }), // i18n-ignore
  // A Claude session's sub-agent transcripts there (names and sizes only).
  listSubagentFiles: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.listSubagentFiles(hostId, q) : { ok: false, error: 'unknown host' }), // i18n-ignore
  log
})
jobCost.register(ipcMain)
app.on('will-quit', () => void jobCost.close())
ipcMain.handle('usage:get', safe(() => accountUsage.usage()))
// Claude Code's usage report from its own conversation files (tokens, estimated cost).
// Its parsed turns are kept between runs (transcripts can weigh gigabytes).
const claudeUsageReport = createClaudeUsageReport({
  cacheFile: join(app.getPath('userData'), 'claude-usage-cache-v1.json')
})
// What it has not saved yet, written at once (bounded: a few megabytes).
app.on('will-quit', () => {
  try {
    claudeUsageReport.flushSync()
  } catch (err) {
    log.error('usage', err)
  }
})
ipcMain.handle('usage:claudeReport', safe((query) => claudeUsageReport(query)))
// Codex's usage report from its own session files (tokens, requests).
ipcMain.handle('usage:codexReport', safe((query) => accountUsage.report(query)))
ipcMain.handle('review:info', safe(reviewInfo))
ipcMain.handle('review:diff', safe(reviewDiff))
ipcMain.handle('review:merge', safe(reviewMerge))
ipcMain.handle(
  'review:remove',
  safe(async (args) => {
    const res = await reviewRemove(args)
    // The copy is gone: so is its record (a new folder there is not it).
    if (args && typeof args.path === 'string' && args.path && (res?.ok || res?.copyRemoved || !fs.existsSync(args.path)))
      workerCopies.forget(args.path)
    return res
  })
)
ipcMain.handle('review:commit', safe(reviewCommit))
ipcMain.handle('review:push', safe(reviewPush))
// Source control (the Changes tab, after Orca's): status, stage, unstage,
// discard (untracked files to the Recycle Bin), commit, push, pull, and the
// two sides of a file's diff. Any folder in a repository: the project or a
// task's copy.
// A remote project's root (ssh://…) goes to the same operations run on its
// host (remoteFs.js).
const scmFor = (q) => pickFs(q, { local: scm, remote: remoteFs.scm, lshare: guestFs().scm })
ipcMain.handle('scm:status', safe((q) => scmFor(q).scmStatus(q || {})))
ipcMain.handle('scm:stage', safe((q) => scmFor(q).scmStage(q || {})))
ipcMain.handle('scm:unstage', safe((q) => scmFor(q).scmUnstage(q || {})))
ipcMain.handle('scm:discard', safe((q) => scmFor(q).scmDiscard(q || {}, (p) => shell.trashItem(p))))
ipcMain.handle('scm:commit', safe((q) => scmFor(q).scmCommit(q || {})))
ipcMain.handle('scm:push', safe((q) => scmFor(q).scmPush(q || {})))
ipcMain.handle('scm:pull', safe((q) => scmFor(q).scmPull(q || {})))
ipcMain.handle('scm:fetch', safe((q) => scmFor(q).scmFetch(q || {})))
ipcMain.handle('scm:sync', safe((q) => scmFor(q).scmSync(q || {})))
ipcMain.handle('scm:fileVersions', safe((q) => scmFor(q).scmFileVersions(q || {})))
// The branch against its base (Orca's branch context row), the Commits
// section and the files of one commit.
ipcMain.handle('scm:branchCompare', safe((q) => scmFor(q).scmBranchCompare(q || {})))
ipcMain.handle('scm:history', safe((q) => scmFor(q).scmHistory(q || {})))
ipcMain.handle('scm:commitFiles', safe((q) => scmFor(q).scmCommitFiles(q || {})))
// The explorer's Timeline (VS Code's): a file's commits, a commit's numbers
// and page, and the versions the editor kept at each save (Local History).
ipcMain.handle('scm:fileHistory', safe((q) => scmFor(q).scmFileHistory(q || {})))
ipcMain.handle('scm:commitInfo', safe((q) => scmFor(q).scmCommitInfo(q || {})))
// A commit hash in a chat, a terminal or a report: a commit of that pane's
// repository? (its link's hover and click, links/commitLinks.js). Only for
// a folder inside one the window has open (its projects, the side panel's
// folder, the task and pane worktree copies: scm:commitRoots), never a
// network share: a terminal's text names the folder, and a program can
// print any (shared/commitRoots.js).
const commitRootsByWindow = new Map() // webContents id -> [folder]
ipcMain.on('scm:commitRoots', (e, list) => {
  const id = e.sender.id
  if (!commitRootsByWindow.has(id)) e.sender.once('destroyed', () => commitRootsByWindow.delete(id))
  commitRootsByWindow.set(id, cleanCommitRoots(list))
})
ipcMain.handle('scm:resolveCommit', async (e, q) => {
  const root = q && q.root
  if (!commitRootAllowed(root, commitRootsByWindow.get(e.sender.id) || [])) return { ok: false }
  return safe((a) => scmFor(a).scmResolveCommit(a))(e, { root, commit: q.commit })
})
const localHistory = createLocalHistory({ dir: join(app.getPath('userData'), 'History') })
ipcMain.handle('localHistory:add', safe((q) => (isLsharePath(q && q.path) ? { ok: false } : localHistory.add(q || {}))))
// A Live Share host's file (lshare://…): its Local History is the host's
// (liveShare/guestFs.js); this computer keeps none of it.
ipcMain.handle('localHistory:list', safe((q) => (isLsharePath(q && q.path) ? guestFs().localHistoryList(q) : localHistory.list(q || {}))))
ipcMain.handle('localHistory:read', safe((q) => (isLsharePath(q && q.path) ? guestFs().localHistoryRead(q) : localHistory.read(q || {}))))
// A commit message written by an agent from the staged diff (Orca's Generate).
// The agents run on this machine: not for a remote project yet.
const commitMessageGeneration = createCommitMessageGeneration({ scm, runHeadless, cancelHeadless })
ipcMain.handle('scm:generate', safe(async (q) => {
  if (localOnlyFor('scm:generate', q)) return guestFs().localOnly()
  if (remoteArg(q)) return remoteFs.remoteOnly()
  return commitMessageGeneration.generate(q || {})
}))
ipcMain.handle('scm:cancelGenerate', safe(async (q) => {
  if (remoteArg(q) || lshareArg(q)) return { ok: false }
  return commitMessageGeneration.cancel(q || {})
}))
ipcMain.handle('lead:ensure', safe(ensureInbox))
ipcMain.handle('lead:take', safe(takeInbox))
ipcMain.handle('lead:remove', safe(removeInbox))
ipcMain.handle('channel:ensure', safe(ensureTeamChannel))
// The Tessel version goes with each message's sender (never the window's word).
ipcMain.handle('channel:poll', safe((q) => pollTeamChannel({ ...(q && typeof q === 'object' ? q : {}), tesselVersion: app.getVersion() })))
ipcMain.handle('channel:ack', safe(ackTeamDelivery))
ipcMain.handle('channel:hold', safe(holdTeamDelivery))
ipcMain.handle('channel:release', safe(releaseTeamDelivery))
// Delivered messages that left state.json (archive.jsonl): { dir, teamId, limit?, before? }.
ipcMain.handle('channel:archive', safe(readTeamArchive))
ipcMain.handle('channel:acks', safe(takeTeamAcks))
ipcMain.handle('team:notice', safe(addNotices))
// This window, among Tessel windows sharing a project's team folder: its
// data folder (the dev build and the installed app have different ones).
const TEAM_OWNER = crypto.createHash('sha1').update(app.getPath('userData').toLowerCase()).digest('hex').slice(0, 12)
ipcMain.handle('team:current', safe((args) => writeCurrentTeams({ ...args, owner: TEAM_OWNER })))
ipcMain.handle('team:retire', safe((args) => retireOldTeams({ ...args, owner: TEAM_OWNER })))
ipcMain.handle('team:tasks', safe(publishTeamTasks))
// Cards deleted on the board: out of every copy published in a project.
ipcMain.handle('team:forget-tasks', safe(forgetPublishedTasks))
ipcMain.handle('team:roster', safe(writeRoster))
ipcMain.handle('team:requests', safe(takeTeamRequests))
ipcMain.handle('team:requests-done', safe(finishTeamRequests))
ipcMain.handle('team:requests-release', safe(releaseTeamRequests))
ipcMain.handle('team:board-panes', safe((args) => writeBoardPanes({ ...args, owner: TEAM_OWNER })))
ipcMain.handle('team:message-status', safe(messageStatuses))
ipcMain.handle('team:tools-alive', safe(toolsAlive))
// Orchestration: answers to a coordinator's worker requests, the workers list.
ipcMain.handle('team:answer', safe(writeTeamAnswer))
ipcMain.handle('team:workers', safe(publishWorkers))

// A Codex config.toml Tessel is about to write, checked by Codex itself in a
// throwaway CODEX_HOME. -> { ok, error }
function validateCodexConfig(text) {
  const home = fs.mkdtempSync(join(os.tmpdir(), 'tessel-codex-check-'))
  fs.writeFileSync(join(home, 'config.toml'), text, 'utf8')
  const script = [
    "$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')",
    PS_QUIET_PRELUDE,
    `$env:CODEX_HOME = '${home.replace(/'/g, "''")}'`,
    // codex.cmd, not the npm codex.ps1 shim (it cannot run where scripts are
    // blocked); the arguments are plain words, safe through cmd.exe.
    '& (Get-Command -CommandType Application -Name codex | Select-Object -First 1).Source mcp list --json | Out-Null',
    'exit $LASTEXITCODE'
  ].join('; ')
  return new Promise((resolveCheck) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { windowsHide: true, timeout: 60000, env: cleanEnv(process.env) },
      (err, _out, stderr) => {
        try {
          // Codex ran in it: removed without going through a link it made.
          removeTreeSync(home)
        } catch {
          // a temp folder
        }
        const why = cleanPsOutput(stderr).split(/\r?\n/).find((l) => l.trim() && !/WARNING/.test(l)) || ''
        resolveCheck(err ? { ok: false, error: why.trim() || 'codex mcp list failed' } : { ok: true })
      }
    )
  })
}

// How each agent gets its team messages (teamHooksStatus.js), read-only.
ipcMain.handle(
  'team:hooksStatus',
  safe(async () => {
    return hooksStatus({
      sessionsDir: sessionsDir(),
      scriptPath: join(app.getPath('appData'), 'tessel-team', 'tessel-team-mcp.cjs'),
      configDirs: await hookConfigDirs(),
      states: agentStateStore.snapshot(),
      env: freshEnv()
    })
  })
)
// Where Claude Code's and Codex's hooks are (their account's folder, if any).
async function hookConfigDirs() {
  const codex = await accounts.sessionEnv('codex')
  const claude = await accounts.sessionEnv('claude')
  return {
    codex: codex.env?.CODEX_HOME || process.env.CODEX_HOME || join(os.homedir(), '.codex'),
    claude: claude.env?.CLAUDE_CONFIG_DIR || process.env.CLAUDE_CONFIG_DIR || join(os.homedir(), '.claude')
  }
}

// Settings > "Remove Tessel hooks": every hook, plugin and extension Tessel
// added to the agents (status and team messages), and the copies it kept of
// their files (<file>.before-tessel). Its MCP servers stay. They come back
// the next time Tessel sets up the team tools or starts one of these agents.
// -> { ok, changed: [file], errors: [message] }
ipcMain.handle(
  'team:removeHooks',
  safe(async () => {
    const changed = []
    const errors = []
    const env = freshEnv()
    for (const agent of STATUS_HOOK_AGENTS) {
      const r = removeStatusHooks(agent, { env })
      if (r.error) errors.push(r.error)
      else if (r.changed) changed.push(agent)
    }
    const team = await removeTeamHooks(os.homedir(), { configDirs: await hookConfigDirs() })
    changed.push(...team.changed)
    errors.push(...team.errors)
    if (changed.length) log.info('team', `Tessel hooks removed: ${changed.join('; ')}`)
    if (errors.length) log.error('team', `Tessel hooks removal: ${errors.join('; ')}`)
    return { ok: errors.length === 0, changed, errors }
  })
)

// Team tools for agents (background messages, never typed into terminals):
// the MCP server script, registered for Claude Code and Codex, plus Claude
// Code hooks. -> { ok, changed: [...], errors: [...] }
ipcMain.handle(
  'team:install',
  safe(async () => {
    // Shared by the dev build and the installed app (see teamInstall.js).
    const script = writeServerScript(join(app.getPath('appData'), 'tessel-team'), teamServerSource)
    const changed = []
    const errors = []
    // Hooks and MCP servers run node by its absolute path, never by name (a
    // node.exe in the project folder would run instead): none found, nothing
    // is set up.
    const node = findNode({ env: freshEnv() })
    if (!node) {
      log.error('team', 'team tools: no absolute node on PATH, nothing set up')
      let installed = teamServerSource
      try {
        installed = fs.readFileSync(script, 'utf8')
      } catch {
        // not readable: ours
      }
      return { ok: false, script, changed, errors: [noNodeError()], version: (/const VERSION = '([^']+)'/.exec(installed) || [])[1] || null }
    }
    // A path with a line break or NUL is never written into a settings file.
    if (unsafePath(script) || unsafePath(node)) {
      log.error('team', 'team tools: a path with a line break, nothing set up')
      return { ok: false, script, changed, errors: [t('main.hooks.badPath', 'The Tessel data folder or node has a line break in its path.')], version: null }
    }
    if (!claudeServerPresent(script, undefined, node)) {
      // Registered with another path (an older version, the other build):
      // replaced, since Claude Code refuses to add a name that exists.
      // The old entry is put back if the new one cannot be added, so Claude
      // Code is never left without the team tools.
      let before = null
      if (claudeServerExists()) {
        try {
          before = JSON.parse(fs.readFileSync(join(os.homedir(), '.claude.json'), 'utf8')).mcpServers[SERVER_NAME]
        } catch {
          before = null
        }
        await removeMcp({ agent: 'claude', name: SERVER_NAME, scope: 'user' })
      }
      const res = await addMcp({
        agent: 'claude',
        name: SERVER_NAME,
        transport: 'stdio',
        commandLine: `"${node}" "${script}"`,
        scope: 'user'
      })
      if (res.ok) changed.push(`Claude Code: MCP server ${SERVER_NAME}`)
      else {
        errors.push(`Claude Code: ${res.error}`)
        if (before && before.command) {
          const words = [before.command, ...(Array.isArray(before.args) ? before.args : [])]
          await addMcp({
            agent: 'claude',
            name: SERVER_NAME,
            transport: 'stdio',
            commandLine: words.map((w) => (/\s/.test(w) ? `"${w}"` : w)).join(' '),
            scope: 'user'
          })
        }
      }
    }
    // Its former name goes once the new one is there, so the tools are never listed twice, nor missing.
    if (claudeServerExists(undefined, OLD_SERVER_NAME) && claudeServerPresent(script, undefined, node)) {
      await removeMcp({ agent: 'claude', name: OLD_SERVER_NAME, scope: 'user' }).catch((err) => log.warn('team', `could not remove the former server name: ${err.message}`)) // i18n-ignore log
    }
    try {
      const r = installClaudeHooks(script, undefined, { node })
      if (r.error) errors.push(t('main.hooks.claudeFailed', 'Claude Code hooks: {{error}}', { error: r.error }))
      else if (r.changed) changed.push('Claude Code: hooks for team messages')
    } catch (err) {
      errors.push(t('main.hooks.claudeFailed', 'Claude Code hooks: {{error}}', { error: err.message }))
    }
    try {
      const r = await installCodexServer(script, validateCodexConfig, undefined, { node })
      if (r.error) errors.push(`Codex: ${r.error}`)
      else if (r.changed) changed.push(`Codex: MCP server ${SERVER_NAME}`)
    } catch (err) {
      errors.push(`Codex: ${err.message}`)
    }
    // Codex hooks: they tell Tessel the conversation Codex is in (after /new,
    // /resume, a restart), so it resumes that one. Only where Codex is installed.
    try {
      const codex = (await getAgents()).find((a) => a.id === 'codex')
      if (codex && codex.available) {
        const r = installCodexHooks(script, undefined, { node })
        if (r.error) errors.push(t('main.hooks.codexFailed', 'Codex hooks: {{error}}', { error: r.error }))
        else if (r.changed) changed.push('Codex: hooks (current conversation)')
      }
    } catch (err) {
      errors.push(t('main.hooks.codexFailed', 'Codex hooks: {{error}}', { error: err.message }))
    }
    // Grok Build: the team tools in its own config.toml (where it is installed).
    try {
      const grok = (await getAgents()).find((a) => a.id === 'grok')
      if (grok && grok.available) {
        const r = installGrokServer(script, undefined, { node })
        if (r.error) errors.push(`Grok Build: ${r.error}`)
        else if (r.changed) changed.push(`Grok Build: MCP server ${SERVER_NAME}`)
      }
    } catch (err) {
      errors.push(`Grok Build: ${err.message}`)
    }
    // Gemini CLI hooks: its conversation, and its team messages while it works
    // and when it finishes a turn (never typed). Only where it is installed.
    try {
      const gemini = (await getAgents()).find((a) => a.id === 'gemini')
      if (gemini && gemini.available) {
        const r = installGeminiHooks(script, undefined, { node })
        if (r.error) errors.push(t('main.hooks.geminiFailed', 'Gemini CLI hooks: {{error}}', { error: r.error }))
        else if (r.changed) changed.push('Gemini CLI: hooks (team messages, current conversation)')
      }
    } catch (err) {
      errors.push(t('main.hooks.geminiFailed', 'Gemini CLI hooks: {{error}}', { error: err.message }))
    }
    // Copilot CLI hooks, in their own file: the same, where it is installed.
    try {
      const copilot = (await getAgents()).find((a) => a.id === 'copilot')
      if (copilot && copilot.available) {
        const r = installCopilotHooks(script, undefined, { node })
        if (r.error) errors.push(t('main.hooks.copilotFailed', 'Copilot CLI hooks: {{error}}', { error: r.error }))
        else if (r.changed) changed.push('Copilot CLI: hooks (team messages, current conversation)')
      }
    } catch (err) {
      errors.push(t('main.hooks.copilotFailed', 'Copilot CLI hooks: {{error}}', { error: err.message }))
    }
    // OpenCode plugin: its conversation, messages after a tool, and when idle
    // (woken through its own API, never typed). Where it is installed.
    try {
      const opencode = (await getAgents()).find((a) => a.id === 'opencode')
      if (opencode && opencode.available) {
        const r = installOpencodePlugin(script, undefined, { node })
        if (r.error) errors.push(t('main.hooks.opencodeFailed', 'OpenCode plugin: {{error}}', { error: r.error }))
        else if (r.changed) changed.push('OpenCode: plugin (team messages, current conversation)')
      }
    } catch (err) {
      errors.push(t('main.hooks.opencodeFailed', 'OpenCode plugin: {{error}}', { error: err.message }))
    }
    try {
      const kimi = (await getAgents()).find((a) => a.id === 'kimi')
      if (kimi && kimi.available) {
        const r = await installKimiHooks(script, undefined, { node })
        if (r.error) errors.push(t('main.hooks.kimiFailed', 'Kimi Code hooks: {{error}}', { error: r.error }))
        else if (r.changed) changed.push('Kimi Code: hooks (team messages, current conversation)')
      }
    } catch {
      errors.push(t('main.hooks.kimiInstallIncomplete', 'Kimi Code hooks: installation could not be completed.'))
    }
    // Gemini CLI, Qwen Code, Copilot CLI, OpenCode, Cline, Kimi Code, Antigravity
    // CLI: in their settings file, for those installed here (a file Tessel
    // cannot read is left alone).
    for (const agent of JSON_AGENTS) {
      // Cursor's servers are listed and edited in Settings > MCP; the team
      // tools are not set up for it.
      if (agent === 'cursor') continue
      const preset = (await getAgents()).find((a) => a.id === agent)
      if (!preset || !preset.available) continue
      // A path Tessel writes into an agent's settings: one line, no NUL.
      if (unsafePath(script) || unsafePath(node)) {
        errors.push(`${preset.name}: ${t('main.hooks.badPath', 'The Tessel data folder or node has a line break in its path.')}`)
        continue
      }
      const r = setJsonAgentServer(agent, SERVER_NAME, teamToolsEntry(agent, script, node), undefined, { keepUser: true, replaces: OLD_SERVER_NAME })
      if (!r.ok) errors.push(`${preset.name}: ${r.error}`)
      else if (r.changed) changed.push(`${preset.name}: MCP server ${SERVER_NAME}`)
    }
    // The other half of Tessel's tools (the browser, terminals, connectors): before any agent starts.
    await setUpAppsTools().catch((err) => log.warn('team', `tessel_apps tools: ${err && err.message}`)) // i18n-ignore log
    // The task board rule in each installed agent's persistent memory
    // (CLAUDE.md, AGENTS.md...: read every session), see agentMemory.js.
    for (const preset of await getAgents()) {
      if (!preset.available || preset.custom) continue
      const r = writeBoardRule(preset.id)
      if (r.error) errors.push(t('main.hooks.memoryFailed', '{{agent}}: memory file {{file}}: {{error}}', { agent: preset.name, file: r.file, error: r.error }))
      else if (r.changed) changed.push(`${preset.name}: task board rule in ${r.file}`)
    }
    if (changed.length) log.info('team', `team tools set up: ${changed.join('; ')}`)
    if (errors.length) log.error('team', `team tools: ${errors.join('; ')}`)
    // The tools' version: an agent started with an older one is restarted
    // (in place, when quiet) to load the new tools.
    // The version agents run: the shared file's (another build may have put
    // a newer one there).
    let installed = teamServerSource
    try {
      installed = fs.readFileSync(script, 'utf8')
    } catch {
      // not readable: ours
    }
    const version = (/const VERSION = '([^']+)'/.exec(installed) || [])[1] || null
    return { ok: errors.length === 0, script, changed, errors, version }
  })
)
ipcMain.handle(
  'mcp:list',
  safe((cwd) => listMcp(cwd))
)
ipcMain.handle(
  'mcp:add',
  safe((spec) => addMcp(spec))
)
ipcMain.handle(
  'mcp:remove',
  safe((spec) => removeMcp(spec))
)
ipcMain.handle(
  'mcp:test',
  safe((ref) => testMcp(ref, freshEnv()))
)
ipcMain.handle(
  'mcp:testSpec',
  safe((spec) => testMcpSpec(spec, freshEnv()))
)
ipcMain.handle(
  'mcp:copy',
  safe((spec) => copyMcp(spec))
)
// Settings > Connections: signing a local server in to the user's account.
ipcMain.handle(
  'mcp:signInStart',
  safe(({ email, ...ref } = {}) => startSignIn(ref, { email }, { baseEnv: freshEnv() }))
)
ipcMain.handle(
  'mcp:signInStatus',
  safe((id) => signInStatus(id))
)
ipcMain.handle(
  'mcp:signInActive',
  safe(() => activeSignIns())
)
ipcMain.handle(
  'mcp:signInCancel',
  safe((id) => cancelSignIn(id))
)
ipcMain.handle(
  'mcp:signInState',
  safe((ref) => signInState(ref, { baseEnv: freshEnv() }))
)
app.on('will-quit', () => cancelAllSignIns())

// Settings > Tessel account: the optional sign-in to tesselcode.com. The dev copy has its
// own link, so that it never takes the installed copy's sign-in.
const APP_LINK_SCHEME = app.isPackaged ? 'tessel' : 'tessel-dev'
function showMainWindow() {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}
const tesselAccount = createTesselAccount({
  dir: join(app.getPath('userData'), 'tessel-account'),
  safeStorage,
  openExternal: (url) => shell.openExternal(url),
  scheme: APP_LINK_SCHEME,
  // Back from the web page: the window comes forward and shows who is signed in.
  onSignedIn: () => {
    showMainWindow()
    send('tesselAccount:signedIn')
    settingsSync.wake()
    // What someone else connected on this computer does not pass to them.
    tesselApps.connections.signedInAs(tesselAccount.userId()).catch((err) => log.warn('team', `tessel_apps sign-in: ${err && err.message}`)) // i18n-ignore log
  },
  onSignedOut: () => settingsSync.signedOut(),
  onDeleted: (userId) => settingsSync.accountDeleted(userId)
})
// Tessel's own connectors (tesselApps/): the first one connected sets the tools up for the agents.
const tesselApps = createTesselApps({
  dir: join(app.getPath('userData'), 'tessel-apps'),
  safeStorage,
  openExternal: (url) => shell.openExternal(url),
  signedRequest: (path, init) => tesselAccount.signedRequest(path, init),
  publicRequest: (path, init) => tesselAccount.publicRequest(path, init),
  ownerOf: () => tesselAccount.userId(),
  scheme: APP_LINK_SCHEME,
  accountUrl: ACCOUNT_URL,
  onChange: () => {
    send('tesselApps:changed', tesselApps.connections.view())
    retireOldGoogleServer().catch((err) => log.warn('team', `could not retire ${OLD_GOOGLE_SERVER}: ${err && err.message}`)) // i18n-ignore log
  }
})
let appsToolsSetUp = null
function agentsWithServer(name) {
  const agents = JSON_AGENTS.filter((agent) => jsonAgentHasServer(agent, name))
  if (claudeServerExists(undefined, name)) agents.push('claude')
  let codex = ''
  try {
    codex = fs.readFileSync(join(os.homedir(), '.codex', 'config.toml'), 'utf8')
  } catch {
    // no Codex settings
  }
  if (splitCodexConfig(codex, name).ours.trim()) agents.push('codex')
  return agents
}
const retireOldGoogle = createRetireOldGoogle({
  file: join(app.getPath('userData'), 'tessel-apps', 'old-google-retired.json'),
  replacement: APPS_SERVER_NAME,
  connected: () => tesselApps.connections.list().some((c) => c.service === 'google'),
  agentsWith: agentsWithServer,
  remove: (agent, name) => removeMcp({ agent, name, scope: 'user' })
})
async function retireOldGoogleServer() {
  await setUpAppsTools()
  const { removed, failed } = await retireOldGoogle.check()
  if (removed.length) log.info('team', `${OLD_GOOGLE_SERVER} replaced by tessel_apps for: ${removed.join(', ')}`) // i18n-ignore log
  for (const { agent, error } of failed) log.warn('team', `could not retire ${OLD_GOOGLE_SERVER} for ${agent}: ${error}`) // i18n-ignore log
}
// tessel_apps in each installed agent's settings, once a run. Agents already running get it when restarted.
function setUpAppsTools() {
  if (appsToolsSetUp) return appsToolsSetUp
  appsToolsSetUp = (async () => {
    const script = writeServerScript(join(app.getPath('appData'), 'tessel-team'), teamServerSource)
    const node = findNode({ env: freshEnv() })
    if (!node || unsafePath(script) || unsafePath(node)) throw new Error('no usable node') // i18n-ignore
    const done = []
    if (!claudeServerPresent(script, undefined, node, APPS_SERVER_NAME)) {
      await removeMcp({ agent: 'claude', name: APPS_SERVER_NAME, scope: 'user' }).catch(() => {})
      const res = await addMcp({ agent: 'claude', name: APPS_SERVER_NAME, transport: 'stdio', commandLine: `"${node}" "${script}" ${APPS_ARGS.join(' ')}`, scope: 'user' })
      if (res.ok) done.push('Claude Code') // i18n-ignore
    }
    const codex = await installCodexServer(script, validateCodexConfig, undefined, { node, name: APPS_SERVER_NAME, args: [...APPS_ARGS] })
    if (codex.changed) done.push('Codex') // i18n-ignore
    const presets = await getAgents()
    if (presets.find((a) => a.id === 'grok')?.available && installGrokServer(script, undefined, { node, name: APPS_SERVER_NAME, args: [...APPS_ARGS] }).changed) done.push('Grok Build') // i18n-ignore
    for (const agent of JSON_AGENTS) {
      if (agent === 'cursor') continue
      const preset = presets.find((a) => a.id === agent)
      if (!preset || !preset.available) continue
      const r = setJsonAgentServer(agent, APPS_SERVER_NAME, teamToolsEntry(agent, script, node, [...APPS_ARGS]), undefined, { keepUser: true })
      if (r.ok && r.changed) done.push(preset.name)
    }
    if (done.length) log.info('team', `tessel_apps tools set up for: ${done.join(', ')}`) // i18n-ignore log
  })()
  appsToolsSetUp.catch(() => {
    appsToolsSetUp = null
  })
  return appsToolsSetUp
}
// Agents installed since: set up at a start too, once the team tools had their turn with the files.
setTimeout(() => {
  setUpAppsTools().catch((err) => log.warn('team', `tessel_apps tools: ${err && err.message}`)) // i18n-ignore log
  // Google connected before: nothing else would look at it again.
  retireOldGoogleServer().catch((err) => log.warn('team', `could not retire ${OLD_GOOGLE_SERVER}: ${err && err.message}`)) // i18n-ignore log
}, 30000).unref?.()
ipcMain.handle(
  'tesselApps:view',
  safe(() => tesselApps.connections.view())
)
ipcMain.handle(
  'tesselApps:services',
  safe(() => tesselApps.connections.services())
)
ipcMain.handle(
  'tesselApps:connect',
  safe((service) => tesselApps.connections.connect(service))
)
ipcMain.handle(
  'tesselApps:cancel',
  safe(() => tesselApps.connections.cancel())
)
ipcMain.handle(
  'tesselApps:disconnect',
  safe(({ service, account } = {}) => tesselApps.connections.disconnect(service, account))
)
ipcMain.handle(
  'tesselAccount:status',
  safe((options) => tesselAccount.status(options))
)
ipcMain.handle(
  'tesselAccount:signIn',
  safe(() => tesselAccount.signIn())
)
ipcMain.handle(
  'tesselAccount:googleClient',
  safe(() => tesselAccount.googleClient())
)
ipcMain.handle(
  'tesselAccount:passwordLink',
  safe(() => tesselAccount.passwordLink())
)
ipcMain.handle(
  'tesselAccount:cancel',
  safe(() => tesselAccount.cancelSignIn())
)
ipcMain.handle(
  'tesselAccount:signOut',
  safe(async () => {
    // Connections were made for this account: not for whoever signs in next.
    await tesselApps.connections.disconnectAll().catch(() => {})
    return tesselAccount.signOut()
  })
)
ipcMain.handle(
  'tesselAccount:delete',
  safe(async () => {
    await tesselApps.connections.disconnectAll().catch(() => {})
    return tesselAccount.deleteAccount()
  })
)
app.on('will-quit', () => tesselAccount.close())

// Settings > Tessel account > Your settings everywhere (settingsSync.js): encrypted here, before
// it leaves. The phrase comes from the window once, in the one call that uses it.
const savedCustomAgents = () => {
  try {
    const list = readJsonSafe(layoutFile(), isLayout)?.data?.settings?.customAgents
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
const settingsSync = createSettingsSync({
  dir: join(app.getPath('userData'), 'tessel-account'),
  dataDir: app.getPath('userData'),
  safeStorage,
  account: tesselAccount,
  deviceName: os.hostname(),
  appVersion: app.getVersion(),
  getBuild: async () => formatBuild(await buildId.get()),
  // A terminal still running here comes back as it is, whatever the copy says.
  runningPanes: async () => {
    const res = await host.request('list', {}, 3000)
    return res && res.ok && Array.isArray(res.ids) ? res.ids : []
  },
  // The agents Tessel knows, with this computer's own command: a pane of one of them comes back as
  // that agent. A copy never says what a pane runs. Asked of this computer's own list of agents,
  // with those it added itself (never from the copy, which does not hold them).
  localAgents: async () =>
    (await getAgents(savedCustomAgents()))
      .filter((agent) => agent.command)
      .map((agent) => ({ id: agent.id, command: agent.command, name: agent.name, available: !!agent.available })),
  onChanged: (view) => send('tesselSync:changed', view),
  onNewer: (info) => send('tesselSync:newer', info),
  onAlert: (alert) => send('tesselSync:alert', alert),
  log: { info: (area, text) => log.info(area, text), warn: (area, text) => log.warn(area, text) }
})
const syncFromWindow = (run) => async (event, arg) => {
  if (!fromMainWindow(event)) return { error: 'failed' }
  try {
    return await run(arg)
  } catch (err) {
    // Never the message: nothing a phrase or a key went through is written down.
    log.warn('sync', `failed: ${(err && err.code) || (err && err.name) || 'error'}`) // i18n-ignore
    return { error: 'failed' }
  }
}
ipcMain.handle('tesselSync:status', syncFromWindow((options) => settingsSync.status(options)))
ipcMain.handle('tesselSync:peek', syncFromWindow(() => settingsSync.peek()))
ipcMain.handle('tesselSync:turnOn', syncFromWindow((q) => settingsSync.turnOn(q && q.phrase)))
ipcMain.handle('tesselSync:startOver', syncFromWindow((q) => settingsSync.startOver(q && q.phrase)))
ipcMain.handle('tesselSync:turnOff', syncFromWindow((q) => settingsSync.turnOff({ erase: !!(q && q.erase === true) })))
ipcMain.handle('tesselSync:syncNow', syncFromWindow(() => settingsSync.syncNow()))
ipcMain.handle('tesselSync:apply', syncFromWindow((q) => settingsSync.apply({ hostAddresses: q && q.hostAddresses === 'copy' ? 'copy' : 'keep', token: q && typeof q.token === 'string' ? q.token : null })))
ipcMain.handle('tesselSync:cancelApply', syncFromWindow(() => settingsSync.cancelApply()))
ipcMain.handle('tesselSync:keepMine', syncFromWindow(() => settingsSync.keepMine()))
ipcMain.handle('tesselSync:sendAgain', syncFromWindow(() => settingsSync.sendAgain()))
ipcMain.handle('tesselSync:sendSmaller', syncFromWindow(() => settingsSync.sendSmaller()))
ipcMain.handle('tesselSync:useCopyInstead', syncFromWindow(() => settingsSync.useCopyInstead()))
ipcMain.handle('tesselSync:earlier', syncFromWindow(() => settingsSync.earlier()))
ipcMain.handle('tesselSync:applyEarlier', syncFromWindow((q) => settingsSync.applyEarlier(q && q.version, { hostAddresses: q && q.hostAddresses === 'copy' ? 'copy' : 'keep', token: q && typeof q.token === 'string' ? q.token : null })))
// An installed Tessel has no launcher to start the next one: Electron does, once this one is
// gone. As with a development restart, the closing steps are skipped, so the terminal host and
// its terminals keep running and the next window reattaches to them. Only ever on a click.
ipcMain.handle('tesselSync:restart', (event) => {
  if (!fromMainWindow(event) || !app.isPackaged) return { ok: false, reason: 'refused' }
  try {
    app.releaseSingleInstanceLock()
    app.relaunch({ args: process.argv.slice(1).filter((arg) => !String(arg).toLowerCase().startsWith(`${APP_LINK_SCHEME}://`)) })
  } catch (err) {
    log.warn('sync', `restart failed: ${err.message}`) // i18n-ignore
    return { ok: false, reason: 'spawn' }
  }
  log.info('sync', 'restarting on the user\'s request, to apply settings from another computer') // i18n-ignore
  // The browser's pages first (browserGuest.js leavePages): this exit skips their leaving.
  const left = browserGuests.leaveAllPages()
  setTimeout(() => left.finally(() => app.exit(0)), 700)
  return { ok: true }
})
app.on('will-quit', () => settingsSync.close())

// Agent skills (the Skills window, skillsManager.js): listed per agent and
// scope, added from a folder or GitHub after a preview, removed to the
// Recycle Bin or deleted. A remote project has no local skill folders.
// Each listed skill gets its version history (skillHistory.js: a version
// kept whenever its content changed) and, added from GitHub, what the last
// update check said (skillUpdates.js).
const skillSources = createSkillSources(join(app.getPath('userData'), 'skill-sources.json'))
const skillHistory = createSkillHistory(join(app.getPath('userData'), 'skill-history'))
const skillUpdates = createSkillUpdates(join(app.getPath('userData'), 'skill-updates.json'), { sources: skillSources })
const skillCwd = (cwd) => (typeof cwd === 'string' && cwd && !isRemotePath(cwd) ? cwd : null)
const knownSkill = (q) => q && isSkillPath(q.dir, { cwd: skillCwd(q.cwd) })
const unknownSkill = () => ({ ok: false, error: t('main.skills.unknownFolder', 'This is not a skill folder Tessel knows.') })
ipcMain.handle(
  'skills:list',
  safe(async (arg) => {
    // The project folder, or { cwd, quiet } (a list right after another one).
    const q = arg && typeof arg === 'object' ? arg : { cwd: arg }
    dropStaleSources(skillSources)
    const listed = await listSkills({ cwd: skillCwd(q.cwd), sources: skillSources.all() })
    await skillHistory.annotate(listed.skills, { sources: skillSources, cached: !!q.quiet })
    skillUpdates.annotate(listed.skills)
    return { ...listed, updates: skillUpdates.status() }
  })
)
ipcMain.handle(
  'skills:checkUpdates',
  safe((q) => skillUpdates.check({ force: !!(q && q.force) }))
)
ipcMain.handle(
  'skills:history',
  safe((q) => (knownSkill(q) ? skillHistory.list(q.dir) : unknownSkill()))
)
ipcMain.handle(
  'skills:historyDiff',
  safe((q) => (knownSkill(q) ? skillHistory.diff(q.dir, String(q.id || '')) : unknownSkill()))
)
ipcMain.handle(
  'skills:restore',
  safe((q) => skillHistory.restore(q && q.dir, String((q && q.id) || ''), { cwd: skillCwd(q && q.cwd) }))
)
ipcMain.handle(
  'skills:fromFolder',
  safe((dir) => packageFromFolder(dir))
)
ipcMain.handle(
  'skills:fromGithub',
  safe((q) =>
    packageFromGithub((q && q.input) || '', {
      pick: q && typeof q.pick === 'string' ? q.pick : null,
      // The commit the list of skills was read at (one picked from it).
      commit: q && typeof q.commit === 'string' ? q.commit : null
    })
  )
)
ipcMain.handle(
  'skills:forUpdate',
  safe(async (dir) => {
    // The new version and, from the GitHub API (that repository only), what
    // changed since the installed one.
    const [pkg, changes] = await Promise.all([packageForUpdate(dir, skillSources), skillUpdates.changesFor(dir).catch(() => null)])
    return pkg && !pkg.candidates ? { ...pkg, changes } : pkg
  })
)
ipcMain.handle(
  'skills:install',
  safe((q) =>
    installSkill({ ...(q || {}), cwd: skillCwd(q && q.cwd), sources: skillSources, history: skillHistory, trash: (p) => shell.trashItem(p) })
  )
)
ipcMain.handle(
  'skills:remove',
  safe((q) =>
    removeSkill({ ...(q || {}), cwd: skillCwd(q && q.cwd), trash: (p) => shell.trashItem(p), sources: skillSources })
  )
)
ipcMain.handle(
  'skills:open',
  safe(async (q) => {
    const dir = q && q.dir
    if (!isSkillPath(dir, { cwd: skillCwd(q && q.cwd) })) return { ok: false, error: t('main.skills.unknownFolder', 'This is not a skill folder Tessel knows.') }
    const error = await shell.openPath(dir)
    return error ? { ok: false, error } : { ok: true }
  })
)

// Settings > Context (contextCost/): what each agent loads into its context
// before the user types (rules files, skills, MCP tools, Tessel's team tools)
// and its cost in tokens; also the token tags of the Skills and MCP pages
// (SkillTokenTag.vue, McpTokenTag.vue). Counted in a process of its own with
// the model's own tokenizer, or, for models with none, by the agent's own
// provider's count API, only when a page is opened or a button clicked. A
// sign-in (Claude Code's, Gemini CLI's) is used for that only when the user
// turned its switch on (each call says so: contextAuth); an API key in the
// environment only when no gateway base URL is set (contextCost/auth.js).
const claudeCountLogin = createProviderUsage({ accounts, log })
const geminiCountSources = createUsageProviderSources({ credentials: providerCredentials })
const contextSignIns = createSignIns()
async function claudeConfigDir() {
  const res = await accounts.sessionEnv('claude')
  return (res && res.ok && res.env && res.env.CLAUDE_CONFIG_DIR) || null
}
const countAuths = createCountAuths({
  env: () => freshEnv(),
  // The "env" of Claude's settings (a gateway's ANTHROPIC_BASE_URL there too):
  // the selected account's config folder, read again for each call, so that
  // no count (the Skills page's first one too) runs before it is known.
  claudeSettingsEnv: async (opts) => {
    const dir = await claudeConfigDir()
    return claudeSettingsEnvs({ configDirs: [...new Set([dir, join(os.homedir(), '.claude')].filter(Boolean))], cwd: (opts && opts.cwd) || null })
  },
  claudeLogin: () => claudeCountLogin.apiAuth('claude'),
  geminiLogin: () => geminiCountSources.auth('gemini')
})
const contextWorker = createCountWorker({
  fork: () => utilityProcess.fork(join(__dirname, 'contextCostWorker.js'), [], { serviceName: 'Tessel token counting' }),
  log
})
app.on('will-quit', () => contextWorker.close())
const contextFiles = createHfTokenizers({ dir: join(app.getPath('userData'), 'tokenizers'), log })
const contextApis = {
  anthropic: createAnthropicCounter({ log, auth: (opts) => countAuths.anthropic(opts) }),
  google: createGeminiCounter({ log, auth: (opts) => countAuths.google(opts) }),
  xai: createXaiCounter({ log, key: () => countAuths.xaiKey() }),
  openai: createResponsesCounter({ name: 'openai input_tokens', url: OPENAI_INPUT_TOKENS_URL, log, key: () => countAuths.openaiKey() }), // i18n-ignore
  ollama: createOllamaCounter()
}
const contextCost = createContextCost({
  userData: app.getPath('userData'),
  counter: createContextCounter({
    cache: createCountCache(join(app.getPath('userData'), 'context-cost', 'counts.json')),
    worker: contextWorker,
    apis: contextApis,
    files: contextFiles
  }),
  worker: contextWorker,
  files: contextFiles,
  apis: contextApis,
  listSkills: (q) => listSkills({ cwd: skillCwd(q && q.cwd) }),
  listMcp: (cwd) => listMcp(skillCwd(cwd) || undefined),
  testMcp: (ref, opts) => testMcp(ref, freshEnv(), undefined, opts),
  agentModel: (q) => agentModel(q),
  claudeDir: () => claudeConfigDir(),
  getPackage: (id) => getPackage(id),
  env: () => freshEnv(),
  log
})
// Every request says which sign-ins may count (turning one off stops the
// counts still running with it), whether to count over the network now
// (remote: the page was opened, or a click), and whether it comes from a
// pane card's hover (kept: no process started). The sign-ins go with the
// project folder, whose Claude settings may name a gateway (auth.js).
const contextQuery = (q) => {
  const o = q && typeof q === 'object' ? q : {}
  const agents = Array.isArray(o.agents) ? o.agents.slice(0, 40) : undefined
  const cwd = skillCwd(o.cwd)
  return { ...o, agents, cwd, remote: o.remote === true, kept: o.kept === true, confirmed: o.confirmed === true, auth: { ...contextSignIns.take(o), cwd } }
}
ipcMain.handle(
  'context:summary',
  safe((q) => contextCost.summary(contextQuery(q)))
)
ipcMain.handle(
  'context:skills',
  safe((q) => contextCost.skills(contextQuery(q)))
)
ipcMain.handle(
  'context:skillDetail',
  safe((q) => contextCost.skillDetail(contextQuery(q)))
)
ipcMain.handle(
  'context:skillPackage',
  safe((q) => contextCost.skillPackage(contextQuery(q)))
)
ipcMain.handle(
  'context:mcpMeasures',
  safe((q) => contextCost.mcpMeasures(contextQuery(q)))
)
ipcMain.handle(
  'mcp:measure',
  safe((q) => contextCost.measureMcp(contextQuery(q)))
)
ipcMain.handle(
  'context:tokenizers',
  safe(() => contextCost.tokenizers())
)
ipcMain.handle(
  'context:downloadTokenizer',
  safe((id) => contextCost.downloadTokenizer(String(id || '')))
)
ipcMain.handle(
  'context:removeTokenizer',
  safe((id) => contextCost.removeTokenizer(String(id || '')))
)
ipcMain.handle(
  'context:retry',
  safe(() => {
    contextCost.retry()
    return { ok: true }
  })
)

// The Antigravity CLI's plugins (the Skills window): listed, turned on or
// off and uninstalled with agy's own commands (agyPlugins.js).
ipcMain.handle(
  'agyPlugins:list',
  safe(() => listAgyPlugins(runAgentCommand))
)
ipcMain.handle(
  'agyPlugins:set',
  safe((q) => setAgyPlugin({ name: q && q.name, enabled: !!(q && q.enabled) }, runAgentCommand))
)
ipcMain.handle(
  'agyPlugins:remove',
  safe((q) => removeAgyPlugin({ name: q && q.name }, runAgentCommand))
)

// Muse Code's plugins, the same way with its own commands (musePlugins.js):
// its binary started directly, with Tessel's fresh PATH.
const musePlugins = createMusePlugins({ env: () => freshEnv() })
ipcMain.handle(
  'musePlugins:list',
  safe(() => musePlugins.list())
)
ipcMain.handle(
  'musePlugins:set',
  safe((q) => musePlugins.set({ name: q && q.name, enabled: !!(q && q.enabled) }))
)
ipcMain.handle(
  'musePlugins:remove',
  safe((q) => musePlugins.remove({ name: q && q.name }))
)

// "An agent needs you": native notification + taskbar flash. Clicking the
// notification brings the window forward and tells the renderer which pane.
ipcMain.on('app:notify', (_evt, { title, body, paneId } = {}) => {
  if (!mainWindow) return
  if (!mainWindow.isFocused()) mainWindow.flashFrame(true)
  if (!Notification.isSupported()) return
  const n = new Notification({ title: title || 'Tessel', body: body || '', silent: false })
  n.on('click', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
    send('app:focusPane', { paneId })
  })
  n.show()
  // Showing a notification can make Electron recreate its shortcut with its
  // own icon; put ours back right after.
  setTimeout(ensureDevShortcut, 3000)
})
ipcMain.handle('agents:list', (_evt, custom) => getAgents(custom))

// Agent CLI updates (agentUpdates.js): checked in the background a while
// after start, then every few hours (latest versions cached 6 h), and on
// demand. The window shows them in Settings > Agents and runs the updates.
const agentUpdates = createAgentUpdates({
  getAgents: () => getAgents(),
  which: (bin) => whichFresh(bin),
  shell: (line) =>
    process.platform === 'win32'
      ? runQuiet('cmd.exe', ['/d', '/s', '/c', line], { env: freshEnv(), timeout: 60000, maxBuffer: 8 * 1024 * 1024 })
      : runQuiet('sh', ['-c', line], { env: freshEnv(), timeout: 60000, maxBuffer: 8 * 1024 * 1024 }),
  runFile: (file, args) => runQuiet(file, args, { env: freshEnv(), timeout: 20000 }),
  cacheFile: join(app.getPath('userData'), 'agent-updates.json'),
  home: os.homedir(),
  registry: process.env.TESSEL_AGENT_REGISTRY || undefined,
  fakeFile: process.env.TESSEL_AGENT_UPDATES_FAKE || null,
  log: (level, message) => log[level === 'warn' ? 'warn' : 'info']('agents', message)
})
async function checkAgentUpdates(opts = {}) {
  const r = await agentUpdates.check(opts)
  const found = Object.values(r.agents || {}).filter((a) => a.update)
  log.info('agents', `update check: ${found.length ? found.map((a) => `${a.id} ${a.installed} -> ${a.latest}`).join(', ') : 'all up to date'}`)
  send('agentUpdates:changed', r)
  return r
}
ipcMain.handle('agentUpdates:status', () => agentUpdates.status())
// The latest version of agents found on an SSH host (hostAgentUpdates.js).
ipcMain.handle('agentUpdates:latestFor', (_evt, q = {}) => agentUpdates.latestFor(q && q.ids, { force: !!(q && q.force) }).catch(() => ({})))
ipcMain.handle('agentUpdates:check', (_evt, q = {}) =>
  checkAgentUpdates({ force: !!(q && q.force) }).catch((err) => ({ error: err.message, agents: {}, newlyFound: [] }))
)
// Agent updates run in the background here, not in a pane
// (agentUpdateRunner.js): same commands and environment as a pane's (the
// terminals' fresh environment, without Tessel's per-agent variables), output
// in the same install log. Each attempt (background or pane) goes to the
// update history shown in Settings > Agents (agentUpdateHistory.js).
const agentUpdateHistory = createUpdateHistory({
  file: join(app.getPath('userData'), 'agent-update-history.json'),
  log: (level, message) => log[level === 'warn' ? 'warn' : 'info']('agents', message)
})
function updateEnv() {
  const env = freshEnv()
  for (const key of Object.keys(env)) if (/^TESSEL_AGENT_/i.test(key)) delete env[key]
  return env
}
// TESSEL_AGENT_UPDATES_FAKE: nothing is ever started; each fake agent's
// `run` ({ output, exitCode, delayMs, hang }) is played instead.
function fakeRunOf(agentId) {
  try {
    const data = JSON.parse(fs.readFileSync(process.env.TESSEL_AGENT_UPDATES_FAKE, 'utf8'))
    const f = (data.agents || []).find((a) => a && a.id === agentId)
    return (f && f.run) || {}
  } catch {
    return {}
  }
}
const agentUpdateRunner = createUpdateRunner({
  spawn: process.env.TESSEL_AGENT_UPDATES_FAKE
    ? (file, args, opts) => fakeSpawn(() => fakeRunOf(agentUpdateRunner.busy()))(file, args, opts)
    : spawn,
  getEnv: updateEnv,
  logs: { start: (q) => installLogs.start(q), onData: (id, d) => installLogs.onData(id, d), end: (id, ok, r) => installLogs.end(id, ok, r) },
  // The tree this run started, by its PID (never by image name).
  killTree: (pid) =>
    process.platform === 'win32'
      ? execFile('taskkill.exe', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }, () => {})
      : process.kill(pid, 'SIGKILL'),
  cwd: os.homedir(),
  timeoutMs: Number(process.env.TESSEL_AGENT_UPDATE_TIMEOUT_MS) || undefined,
  log: (level, message) => log[level === 'warn' ? 'warn' : 'info']('agents', message)
})

// After an attempt: the version it now reports (a fresh check), then the
// history entry. -> { entry, row }
async function recordAgentUpdate({ agentId, name, from, to, ok, kind, detail, reason, file, via, auto }) {
  let row = null
  if (ok) {
    const r = await checkAgentUpdates({ force: false }).catch(() => null)
    row = r && r.agents ? r.agents[agentId] || null : null
  }
  const version = row && row.installed ? row.installed : ''
  // It ran fine but still reports the old version (another copy runs first).
  const same = ok && version && from && version === from
  const entry = agentUpdateHistory.add({
    agentId,
    name,
    at: Date.now(),
    ok: ok && !same,
    kind: ok ? (same ? 'same-version' : 'ok') : kind || 'failed',
    from,
    to,
    version,
    detail,
    reason,
    file,
    via,
    auto
  })
  log[entry && entry.ok ? 'info' : 'warn'](
    'agents',
    `update ${agentId} (${via}): ${entry ? entry.kind : '?'}${reason ? ` (${reason})` : ''}${file ? `, log ${file}` : ''}`
  )
  send('agentUpdates:history', agentUpdateHistory.get())
  return { entry, row }
}

// A pane's update ended (install log): classified from the end of its log.
function recordPaneUpdate(r) {
  const u = r.agentUpdate
  let kind = r.ok === true ? 'ok' : r.locked ? 'in-use' : 'failed'
  let detail = ''
  if (r.ok !== true && r.file) {
    try {
      const text = fs.readFileSync(r.file, 'utf8').slice(-64 * 1024)
      const c = classifyFailure({ output: text })
      kind = c.kind
      detail = c.detail
    } catch {
      /* no log: kind from the pane's own flag */
    }
  }
  const row = agentUpdates.status() && agentUpdates.status().agents ? agentUpdates.status().agents[u.agentId] : null
  return recordAgentUpdate({
    agentId: u.agentId,
    name: (row && row.name) || r.name,
    from: u.from,
    to: u.to,
    ok: r.ok === true,
    kind,
    detail,
    reason: r.reason,
    file: r.file,
    via: 'pane',
    auto: false
  })
}

ipcMain.handle('agentUpdates:history', () => agentUpdateHistory.get())
// Update one agent in the background. Its steps come from the last check
// (never from the window). Progress: 'agentUpdates:progress'
// { agentId, state: 'running' | 'succeeded' | 'failed', kind?, detail?, file? }.
// -> { ok, kind?, detail?, reason, file, locked?, version?, row? }
ipcMain.handle('agentUpdates:run', async (_evt, q = {}) => {
  const agentId = q && typeof q.agentId === 'string' ? q.agentId : ''
  const status = agentUpdates.status()
  const row = status && status.agents ? status.agents[agentId] : null
  if (!row || !Array.isArray(row.steps) || !row.steps.length) return { ok: false, kind: 'failed', reason: t('main.agentUpdate.noneKnown', 'no update known for this agent') }
  if (agentUpdateRunner.busy()) return { ok: false, kind: 'busy', reason: t('main.agentUpdate.otherBusy', 'another agent is being updated') }
  const from = row.installed || ''
  const to = row.latest || ''
  send('agentUpdates:progress', { agentId, state: 'running', from, to })
  const res = await agentUpdateRunner.run({ agentId, name: row.name, steps: row.steps })
  if (res.kind === 'busy') return res
  const { entry, row: after } = await recordAgentUpdate({
    agentId,
    name: row.name,
    from,
    to,
    ok: res.ok,
    kind: res.kind,
    detail: res.detail,
    reason: res.reason,
    file: res.file,
    via: 'background',
    auto: !!(q && q.auto)
  })
  send('agentUpdates:progress', {
    agentId,
    state: res.ok ? 'succeeded' : 'failed',
    kind: entry ? entry.kind : res.kind,
    detail: res.detail || '',
    file: res.file
  })
  return {
    ...res,
    ...(res.kind === 'in-use' ? { locked: true } : {}),
    ...(after ? { version: after.installed || '', row: after } : {})
  }
})
const AGENT_UPDATE_FIRST_MS = Number(process.env.TESSEL_AGENT_UPDATES_FIRST_MS) || 2 * 60 * 1000
const AGENT_UPDATE_EVERY_MS = 4 * 60 * 60 * 1000
const firstAgentCheck = setTimeout(() => checkAgentUpdates().catch(() => {}), AGENT_UPDATE_FIRST_MS)
if (firstAgentCheck.unref) firstAgentCheck.unref()
const agentCheckTimer = setInterval(() => checkAgentUpdates().catch(() => {}), AGENT_UPDATE_EVERY_MS)
if (agentCheckTimer.unref) agentCheckTimer.unref()

// Codex 0.157+ runs its tools through a shared background server (daemon) by
// default. In Tessel that breaks the team tools: the daemon does not get each
// pane's TESSEL_PANE_ID, and it closes stdio MCP servers right after a session
// starts ("Transport closed"). Codex started by Tessel runs without it
// (--no-daemon), when the installed Codex knows that option. Checked once.
// A Codex on an SSH host: its own --help says (the host's agent check,
// remoteAgentLaunch.js remoteCodexNoDaemon), never this computer's.
let codexNoDaemon = null
function codexSupportsNoDaemon() {
  if (!codexNoDaemon) {
    codexNoDaemon = new Promise((resolve) => {
      execFile(
        process.platform === 'win32' ? 'cmd.exe' : 'codex',
        process.platform === 'win32' ? ['/d', '/s', '/c', 'codex --help'] : ['--help'],
        { windowsHide: true, timeout: 20000, env: freshEnv() },
        (err, stdout) => {
          const knows = /--no-daemon\b/.test(String(stdout || ''))
          // Not installed yet, or too slow this time: asked again next time.
          if (!knows && err) codexNoDaemon = null
          resolve(knows)
        }
      )
    })
  }
  return codexNoDaemon
}
ipcMain.handle('agents:codex-no-daemon', () => codexSupportsNoDaemon())
// Which agent CLI runs inside each shell pane (started by hand in it).
ipcMain.handle('agents:detect', safe(detectAgents))
// Live ports of each workspace copy (sidebar plug, status bar), like Orca.
const portScanner = createPortScanner()
ipcMain.handle('ports:scan', safe((q) => portScanner.scan(q || {})))
// Stop Process never stops Tessel itself: none of its processes (main,
// renderers, GPU, utility, terminal host), nothing they run outside a
// terminal, nothing started from Tessel's executable or its folders.
ipcMain.handle(
  'ports:kill',
  safe((q) => {
    const hostPids = ptyHostPids()
    let metricPids = []
    try {
      metricPids = app.getAppMetrics().map((m) => m.pid)
    } catch {}
    return portScanner.kill(q || {}, {
      selfPids: [process.pid, ...metricPids, ...hostPids],
      terminalHostPids: hostPids,
      selfExe: process.execPath,
      appRoots: [dirname(process.execPath), app.getAppPath()]
    })
  })
)
// The status bar's Resource Manager: Tessel's processes and each terminal's
// process tree (Orca's memory collector).
const resourceCollector = createResourceCollector({ cpuCount: os.cpus().length })
ipcMain.handle(
  'resources:snapshot',
  safe((q) =>
    resourceCollector.snapshot({
      appMetrics: app.getAppMetrics(),
      ptys: Array.isArray(q && q.ptys) ? q.ptys.filter((t) => t && typeof t.id === 'string' && Number.isSafeInteger(t.pid)).slice(0, 500) : [],
      hostPids: ptyHostPids(),
      // Each browser page's processes: the popover says what each one uses.
      pages: browserGuests.pageProcesses()
    })
  )
)
// Which of these commands are on PATH (fresh PATH, so just-installed tools
// show up). Returns { bin: true|false }.
ipcMain.handle('tools:check', async (_evt, bins) => {
  const list = Array.isArray(bins) ? bins.slice(0, 50) : []
  const found = await Promise.all(list.map((b) => commandExists(b)))
  return Object.fromEntries(list.map((b, i) => [b, found[i]]))
})
// Full path of a command on the fresh PATH (null if missing).
async function whichFresh(bin) {
  const res = await runQuiet('where.exe', [bin], { env: freshEnv(), timeout: 10000 })
  if (!res.ok) return null
  return (
    res.stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean) || null
  )
}

function runFile(file, args) {
  return new Promise((resolve) => {
    execFile(
      file,
      args,
      { windowsHide: true, timeout: 20000, env: freshEnv() },
      (err, stdout, stderr) => resolve({ ok: !err, out: `${stdout || ''}\n${stderr || ''}` })
    )
  })
}

// What Tessel itself needs, checked on this machine (tesselNeeds.js).
ipcMain.handle(
  'tools:needs',
  safe(async () => {
    const [nodePath, gitPath, uvx, agentList] = await Promise.all([
      whichFresh('node'),
      whichFresh('git'),
      commandExists('uvx'),
      getAgents()
    ])
    const node = nodePath ? { path: nodePath, version: (await runFile(nodePath, ['--version'])).out.trim() } : null
    let git = null
    if (gitPath) {
      const name = await runFile(gitPath, ['config', '--global', 'user.name'])
      const email = await runFile(gitPath, ['config', '--global', 'user.email'])
      git = { path: gitPath, configured: !!(name.ok && name.out.trim() && email.ok && email.out.trim()) }
    }
    const claude = agentList.find((a) => a.id === 'claude' && a.available)
    // An npm launcher (claude.cmd): through cmd, on the fresh PATH.
    const claudeVersion = claude ? (await runFile('cmd.exe', ['/d', '/c', 'claude', '--version'])).out.trim() : null
    const scriptPath = join(app.getPath('appData'), 'tessel-team', 'tessel-team-mcp.cjs')
    let script = { exists: false }
    try {
      const text = fs.readFileSync(scriptPath, 'utf8')
      script = { exists: true, version: (/const VERSION = '([^']+)'/.exec(text) || [])[1] || null }
    } catch {
      /* not set up yet */
    }
    let hooks
    try {
      hooks = hooksStatus({ sessionsDir: sessionsDir(), scriptPath, env: freshEnv() })
    } catch (err) {
      hooks = { error: err.message }
    }
    return { ok: true, rows: assessNeeds({ node, git, uvx, agents: agentList, claudeVersion, script, hooks }) }
  })
)

// Setup status for tools that need a one-time step, so Tools only offers the
// step when it's still needed: GitHub CLI sign-in and git's name/email.
ipcMain.handle('tools:status', async () => {
  const status = {}
  const gh = await whichFresh('gh')
  if (gh) {
    const res = await runFile(gh, ['auth', 'status', '--hostname', 'github.com'])
    const m = /account\s+(\S+)/i.exec(res.out)
    status.gh = { signedIn: res.ok, account: res.ok && m ? m[1] : null }
  }
  const git = await whichFresh('git')
  if (git) {
    const name = await runFile(git, ['config', '--global', 'user.name'])
    const email = await runFile(git, ['config', '--global', 'user.email'])
    const n = name.ok ? name.out.trim() : ''
    const e = email.ok ? email.out.trim() : ''
    status.git = { configured: !!(n && e), name: n || null, email: e || null }
  }
  return status
})

ipcMain.handle('tools:refreshPath', async () => {
  freshPath = (await readFreshPath()) || freshPath // unread (a busy PC): the last one known
  toolDirs = null
  agentCache = null
  codexNoDaemon = null
  return true
})

// Re-read PATH and re-detect agents (after installing one).
ipcMain.handle('agents:refresh', async (_evt, custom) => {
  freshPath = (await readFreshPath()) || freshPath // unread (a busy PC): the last one known
  toolDirs = null
  agentCache = null
  codexNoDaemon = null // an agent just installed or updated
  return getAgents(custom)
})

// Clipboard (kept in the main process so it works regardless of renderer
// focus/permission quirks).
ipcMain.handle('clipboard:read', () => clipboard.readText())
ipcMain.handle('clipboard:hasImage', () =>
  clipboard.availableFormats().some((f) => f.startsWith('image/'))
)
// Save the clipboard image as a PNG and return its path, so it can be pasted
// into an agent as a file (instant, instead of the agent reading the
// clipboard itself). Files older than a day are removed.
// The built-in browser (browserGuest.js): its pages' rules, Design Mode
// (pick an element, screenshots saved next to pasted images).
// Settings > Browser > Agents use a separate browser session: the agents'
// way to a page (guestById) then gives only pages of their own session.
// Off until the window says what the setting is (its first report comes at start).
let agentBrowserSeparate = false
// What each site may use (microphone, camera, location, notifications, a
// shared screen): asked in the page's pane, kept per site (sitePermissions.js).
const SITE_PERMISSIONS_FILE = join(app.getPath('userData'), 'browser-site-permissions.json')
const sitePermissions = createSitePermissions({
  load: () => readJsonSafe(SITE_PERMISSIONS_FILE).data,
  save: (data) => writeJsonSafe(SITE_PERMISSIONS_FILE, data),
  send,
  log,
  agentControls: (id) => agentBrowser.isControlling(id),
  osAccess: (kind) => (typeof systemPreferences.getMediaAccessStatus === 'function' ? systemPreferences.getMediaAccessStatus(kind) : 'granted'),
  pages: () => webContents.getAllWebContents().filter((wc) => !wc.isDestroyed() && browserGuests.pageById(wc.id) && wc.session === browserGuests.browserSession(BROWSER_PARTITION)),
  screens: async () => {
    const found = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 200 }, fetchWindowIcons: true })
    return found.map((s) => ({
      id: s.id,
      kind: s.id.startsWith('screen:') ? 'screen' : 'window',
      name: String(s.name || '').slice(0, 200),
      thumbnail: s.thumbnail && !s.thumbnail.isEmpty() ? s.thumbnail.toDataURL() : '',
      icon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : '',
      source: { id: s.id, name: s.name }
    }))
  }
})
const browserGuests = createBrowserGuests({
  downloadsDir: () => app.getPath('downloads'),
  revealDownload: (file) => shell.showItemInFolder(file),
  agentControlsPage: (id) => agentBrowser.isControlling(id),
  agentActsOnPage: (id) => agentBrowser.isActing(id),
  sitePermissions,
  // print() only after the user's click or key (src/preload/pageGuard.js).
  pageGuardPreload: join(__dirname, '../preload/pageGuard.js'),
  agentSessionOnly: () => agentBrowserSeparate,
  getWindow: () => mainWindow,
  send,
  log,
  screenshotDir: PASTE_DIR,
  electron: { webContents, clipboard, nativeImage, session, Menu },
  // "Open Link in Default Browser" of a page's right-click menu (http(s)).
  openExternal: (url) => {
    if (isSafeExternal(url)) shell.openExternal(url).catch(() => {})
  },
  // Each page's console, for the agents' browser tools.
  onGuest: (guest) => agentBrowser.watchGuest(guest)
})
browserGuests.register(ipcMain)
// A page something secret may go into: never in a Live Share guest's window, never a page shared
// in Live Share, only in the browser's own sessions.
const privateBrowserPage = (guest) => !liveShare?.credentialsGuestSession() && !liveShare?.credentialsPageShared(guest.id) && !guest.isDestroyed() &&
  (guest.session === browserGuests.browserSession(BROWSER_PARTITION) || guest.session === browserGuests.browserSession(BROWSER_PARTITION_AGENT))
const passwordManager = registerPasswordManager({
  ipcMain, safeStorage, dialog, dataDir: app.getPath('userData'), getWindow: () => mainWindow,
  guestFor: (event, id) => browserGuests.guestFor(event, id),
  guestSessionActive: () => !!liveShare?.credentialsGuestSession(),
  allowedPage: privateBrowserPage
})
// Importing cookies from another browser into Tessel's browser session, so the
// user stays signed in to their sites in the built-in browser
// (src/main/cookieImport). Only counts and domain names leave the main
// process; no value is ever logged, returned or written to disk, and a copy of
// a cookie database is deleted right after it is read.
// Copies of a cookie database go in Tessel's own folder (deleted right after
// each read); copies an earlier run left behind go at start.
const COOKIE_COPY_DIR = join(app.getPath('userData'), 'cookie-import-tmp')
try {
  cleanStaleCopies([COOKIE_COPY_DIR, os.tmpdir()])
} catch {}
// A cookie file only from the path the picker below returned: the window
// gets a single-use token, never the path (cookieImport/fileTokens.js).
const cookieFileTokens = createFileTokens()
// When each profile was imported and what it gave (counts and dates only).
const cookieImportHistory = createImportHistory(join(app.getPath('userData'), 'cookie-imports.json'))
ipcMain.handle('browser:cookieSources', async (event) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return []
  try {
    return await listBrowsersForImport({ history: cookieImportHistory })
  } catch (err) {
    log.warn('cookie-import', `listing browsers failed: ${err && err.message}`)
    return []
  }
})
ipcMain.handle('browser:importCookies', async (event, opts) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return { ok: false, code: 'refused' }
  const o = opts && typeof opts === 'object' ? opts : {}
  try {
    const browsers = await detectBrowsersForImport()
    const browser = browsers.find((b) => b.id === o.browserId)
    const profile = browser && browser.profiles.find((p) => p.dir === o.profileDir)
    if (!browser || !profile) return { ok: false, code: 'not-found' }
    return await importFromProfile({
      browser,
      profile,
      session: browserGuests.browserSession(BROWSER_PARTITION),
      domainFilter: typeof o.domainFilter === 'string' ? o.domainFilter : '',
      history: cookieImportHistory,
      deps: { tmpRoot: COOKIE_COPY_DIR }
    })
  } catch (err) {
    log.warn('cookie-import', `import failed: ${err && err.code ? err.code : ''}`)
    return { ok: false, code: (err && err.code) || 'failed' }
  }
})
ipcMain.handle('browser:pickCookieFile', async (event) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return null
  const r = await dialog.showOpenDialog(mainWindow, {
    title: t('main.dialog.pickCookieFile', 'Import cookies from a file'),
    properties: ['openFile'],
    filters: [{ name: t('main.dialog.cookieFileFilter', 'Cookies (JSON, cookies.txt)'), extensions: ['json', 'txt'] }]
  })
  if (r.canceled || !r.filePaths.length) return null
  const token = cookieFileTokens.issue(r.filePaths[0])
  // A network share or a device path: refused (only a local file).
  if (!token) return { refused: true }
  return { token, name: basename(r.filePaths[0]) }
})
ipcMain.handle('browser:importCookieFile', async (event, opts) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return { ok: false, code: 'refused' }
  const o = opts && typeof opts === 'object' ? opts : {}
  // Only the path the picker returned, once.
  const filePath = cookieFileTokens.take(o.token)
  if (!filePath) return { ok: false, code: 'refused' }
  try {
    return await importFromFile({
      filePath,
      session: browserGuests.browserSession(BROWSER_PARTITION),
      domainFilter: typeof o.domainFilter === 'string' ? o.domainFilter : ''
    })
  } catch (err) {
    return { ok: false, code: (err && err.code) || 'failed' }
  }
})
ipcMain.handle('browser:clearImportedCookies', (event) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return { ok: false }
  // Only the main session's cookies (the user's imported logins live there).
  return browserGuests.clearData({ partition: BROWSER_PARTITION, cookiesOnly: true })
})
// Agents driving the browser's pages (agentBrowser.js): the browser_* tools
// of teamMcp/server.cjs, over the tessel command's pipe ('browser' below),
// each request signed by its pane's team secret.
// Off until the window says what the setting is (its first report comes at start).
let agentBrowserEnabled = false
const agentBrowser = createAgentBrowser({
  verify: (body, paneId) => verifyRequest(body, paneId, 'browser'),
  enabled: () => agentBrowserEnabled,
  ask: (method, params, opts) => cliBridge.ask(method, params, opts),
  guestById: (id) => browserGuests.guestById(id),
  login: (guest, id) => passwordManager.login(guest, id),
  recentMail: tesselApps.recentMail,
  pageAllowed: privateBrowserPage,
  mailReadAllowed: (pane) => agentTerminal.mayReadApp(pane, 'gmail'),
  downloads: (id, options, allowed) => {
    if (Object.hasOwn(options, 'saveAs')) return browserGuests.downloads.prepare(id, options.saveAs, options.owner, allowed)
    if (options.cancel) browserGuests.downloads.cancel(id, options.cancel)
    return browserGuests.downloads.list(id)
  },
  send,
  // Said when a page out of sight cannot be captured.
  windowState: () => (mainWindow && !mainWindow.isDestroyed() ? { minimized: mainWindow.isMinimized(), visible: mainWindow.isVisible() } : null),
  nativeImage,
  // Its own folder: only the latest agent screenshots are kept there.
  screenshotDir: join(PASTE_DIR, 'agent-browser'),
  log
})
// Settings > Agents > Let agents use the browser (the window says it at
// start and on each change).
ipcMain.handle('browser:agentSettings', (event, opts) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false
  agentBrowserEnabled = !!(opts && opts.enabled === true)
  const separate = !!(opts && opts.separateSession === true)
  // Turned off, or the session the agents may use changed: every page an
  // agent drives is let go now (before the change, so each can still be
  // reached and its debugger detached).
  if (!agentBrowserEnabled || separate !== agentBrowserSeparate) agentBrowser.releaseAll()
  agentBrowserSeparate = separate
  return true
})
// The Stop on a page's "Agent" badge.
ipcMain.handle('browser:agentStop', (event, id) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false
  return agentBrowser.stop(id)
})
// Agents running commands in terminals (agentTerminal.js): the terminal
// tools of teamMcp/server.cjs, over the tessel command's pipe ('terminal'
// below), each request signed by its pane's team secret.
// Off until the window says what the settings are (its first report comes at start).
let agentTerminalSettings = { enabled: false }
// Messages between agents of different projects: Tessel is the relay.
const agentRelay = createAgentRelay({ file: join(app.getPath('userData'), 'agent-relay.json'), warn: (m) => log.warn('agent-relay', m) })
ipcMain.handle('terminal:relayUnread', (event) => (mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents ? agentRelay.allUnread() : {}))
const agentTerminal = createAgentTerminal({
  verify: (body, paneId) => verifyRequest(body, paneId, 'terminal'),
  apps: tesselApps,
  settings: () => agentTerminalSettings,
  ask: (method, params, opts) => cliBridge.ask(method, params, opts),
  // A program running under a local shell (Settings' close confirmation does the same).
  busyOf: async (ids) => {
    const procs = await listProcessNames()
    if (!procs) return {}
    const out = {}
    for (const id of ids) {
      const pid = ptyInfo.get(id)?.pid
      if (Number.isInteger(pid) && pid > 0 && procs.some((p) => p.pid === pid)) out[id] = runningWork(procs, pid).length > 0
    }
    return out
  },
  send,
  logFile: join(app.getPath('userData'), 'agent-terminal.log'),
  outputDir: join(os.tmpdir(), 'tessel-terminal-output'),
  // tessel_logs: the agents read these files (agentLogs.js), nothing else.
  logDir: log.dir,
  relay: agentRelay,
  // Across a Live Share session (liveShare/shareRelay.js).
  relayOut: (message) => (liveShare ? liveShare.relayOut(message) : { ok: false, code: 'offline' }),
  log
})
// Settings > Agents > Terminals (the window says it at start and on each change).
ipcMain.handle('terminal:agentSettings', (event, opts) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false
  const o = opts && typeof opts === 'object' ? opts : {}
  const rulesOf = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {})
  const ws = {}
  for (const [k, v] of Object.entries(rulesOf(o.workspaceRules)).slice(0, 500)) if (typeof k === 'string' && k.length <= 2000) ws[k] = rulesOf(v)
  agentTerminalSettings = { enabled: o.enabled === true, autoApprove: o.autoApprove === true, ignoreDefaults: o.ignoreDefaults === true, userRules: rulesOf(o.userRules), workspaceRules: ws, yoloOwn: o.yoloOwn === true, relay: o.relay !== false, relayAsk: o.relayAsk !== false, relayMax: Number.isInteger(o.relayMax) && o.relayMax > 0 && o.relayMax <= 1000 ? o.relayMax : 30 }
  if (!agentTerminalSettings.enabled) agentTerminal.releaseAll()
  return true
})
// Agents moving panes to another sign-in account (agentAccounts.js): the
// account tools of teamMcp/server.cjs, over the tessel command's pipe
// ('accounts' below), each request signed by its pane's team secret; the
// window checks a switch, asks the user on a card and restarts the panes.
const agentAccounts = createAgentAccounts({
  verify: (body, paneId) => verifyRequest(body, paneId, 'accounts'),
  ask: (method, params, opts) => cliBridge.ask(method, params, opts),
  log
})
// The Stop on a terminal's "<agent> is using this terminal" badge.
ipcMain.handle('terminal:agentStop', (event, paneId) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false
  return agentTerminal.stop(paneId)
})
// "Allow again" after a Stop.
ipcMain.handle('terminal:agentAllow', (event, q) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false
  return agentTerminal.allowAgain(q && q.paneId, q && q.agentPane)
})
ipcMain.handle('clipboard:saveImage', () => {
  const img = clipboard.readImage()
  if (img.isEmpty()) return null
  const dir = PASTE_DIR
  fs.mkdirSync(dir, { recursive: true })
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000
  for (const f of fs.readdirSync(dir)) {
    try {
      if (fs.statSync(join(dir, f)).mtimeMs < dayAgo) fs.unlinkSync(join(dir, f))
    } catch {
      /* in use or gone */
    }
  }
  const file = join(dir, `image-${Date.now()}.png`)
  fs.writeFileSync(file, img.toPNG())
  return file
})
// The clipboard's image for an agent in a terminal on an SSH host: sent
// there (remoteFs.js pasteImage), its path on the host given back to be
// pasted. -> { ok, path } | { ok: false, error }
ipcMain.handle('clipboard:sendImageToHost', async (event, hostId) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return { ok: false, error: 'not allowed' } // i18n-ignore internal
  const img = clipboard.readImage()
  if (img.isEmpty()) return { ok: false, error: t('main.remoteFs.noImage', 'The clipboard has no image.') }
  return remoteFs.pasteImage(typeof hostId === 'string' ? hostId : '', img.toPNG())
})
// An image file for a terminal on an SSH host: one a Live Share guest
// pasted (saved here with the pasted images, by Tessel's own name), or an
// image file dropped on the pane. Always decoded and made a PNG again (its
// size checked first, a regular file only). Sent there, its path on the
// host given back. -> { ok, path } | { ok: false, error }
const HOST_IMAGE_BYTES = 20 * 1024 * 1024
ipcMain.handle('clipboard:sendImageFileToHost', async (event, hostId, file) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return { ok: false, error: 'not allowed' } // i18n-ignore internal
  const notImage = { ok: false, error: t('main.remoteFs.noImageFile', 'That file is not an image.') }
  const saved = isSavedPaste(file)
  if (!saved && !isImageFile(file)) return notImage
  let st
  try {
    st = await fs.promises.lstat(file)
  } catch {
    return notImage
  }
  if (!st.isFile()) return notImage
  if (st.size > HOST_IMAGE_BYTES) return { ok: false, error: t('main.remoteFs.imageTooBig', 'The image is too large to send (over 20 MB).') }
  if (saved) {
    // A PNG Tessel made itself (a paste saved from a decoded image, a guest's
    // checked and made again): sent as it is, its size read from its header.
    // Decoding and encoding it again here held the main process ~600 ms at
    // each paste.
    // One handle for the checks and the read (never a link followed where
    // the system can refuse it): what was checked is what is sent.
    let png
    let fh = null
    try {
      fh = await fs.promises.open(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0))
      const hs = await fh.stat()
      if (!hs.isFile()) return notImage
      if (hs.size > HOST_IMAGE_BYTES) return { ok: false, error: t('main.remoteFs.imageTooBig', 'The image is too large to send (over 20 MB).') }
      png = await fh.readFile()
    } catch {
      return notImage
    } finally {
      if (fh) await fh.close().catch(() => {})
    }
    const size = pngSize(png)
    if (!size) return notImage
    if (size.width * size.height > PASTE_LIMITS.pixels) return { ok: false, error: t('main.remoteFs.imageTooManyPixels', 'The image is too large to send (over 25 megapixels).') }
    return remoteFs.pasteImage(typeof hostId === 'string' ? hostId : '', png)
  }
  const img = nativeImage.createFromPath(file)
  if (img.isEmpty()) return notImage
  const size = img.getSize()
  if (size.width * size.height > PASTE_LIMITS.pixels) return { ok: false, error: t('main.remoteFs.imageTooManyPixels', 'The image is too large to send (over 25 megapixels).') }
  return remoteFs.pasteImage(typeof hostId === 'string' ? hostId : '', img.toPNG())
})
// [Image #N] clicked in a Claude Code pane: the image Tessel pasted, or the
// one in the pane's conversation, for Tessel's own viewer. -> { ok, file, src }
const IMAGE_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }
ipcMain.handle('images:get', async (_evt, q = {}) => {
  try {
    let file = q && isPastedImage(q.file) && fs.existsSync(q.file) ? q.file : null
    if (!file && q && typeof q.sessionId === 'string' && q.agent === 'codex') {
      // Codex: the image in the session's rollout (its account's own folder).
      const roots = await accountSessions.roots({ agent: 'codex', accountId: typeof q.accountId === 'string' ? q.accountId : null }).catch(() => null)
      const rollout = findTranscriptViewFile('codex', q.sessionId, undefined, { home: (roots && roots.codex) || null })
      if (rollout) file = await codexImageFile({ rollout, sessionId: q.sessionId, n: Number(q.n) })
    } else if (!file && q && typeof q.sessionId === 'string') file = await claudeImageFile({ sessionId: q.sessionId, n: Number(q.n) })
    if (!file) return { ok: false }
    const data = fs.readFileSync(file)
    if (data.length > 40 * 1024 * 1024) return { ok: false, error: t('main.error.imageTooLarge', 'The image is too large to show.') }
    const mime = IMAGE_MIME[file.split('.').pop().toLowerCase()] || 'image/png'
    return { ok: true, file, src: `data:${mime};base64,${data.toString('base64')}` }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
// "Open in viewer" from Tessel's image popup: the system's image app.
ipcMain.handle('images:openExternal', async (_evt, file) => {
  if (!isPastedImage(file) || !fs.existsSync(file)) return { ok: false }
  const err = await shell.openPath(file)
  return err ? { ok: false, error: err } : { ok: true }
})
// File references in a terminal (fileOpen.js): which exist, and opening one
// at its line in VS Code when installed, else in its default program.
// Never a sync stat here (fileOpen.js: a time limit per look); an SSH pane's
// paths (ssh://…) are looked up over its connection.
ipcMain.handle('files:resolve', (_evt, q = {}) => resolveFiles(q || {}, { remote: (paths) => remoteFs.statLinks(paths) }))
// The WSL distro a WSL pane runs (wsl.exe with no -d: the default one), for
// its terminal links (\\wsl.localhost\<distro>\…). Read once from the
// registry, like wsl.exe does. -> string | null
let wslDistroJob = null
ipcMain.handle('files:wslDistro', () => {
  if (!wslDistroJob) wslDistroJob = defaultWslDistro().then((name) => {
    if (!name) wslDistroJob = null
    return name
  })
  return wslDistroJob
})
ipcMain.handle('files:list', safe((root) => (lshareArg(root) ? guestFs().listProjectFiles(root) : listProjectFiles(root))))
ipcMain.handle('files:open', async (_evt, q = {}) => {
  const file = q && typeof q.file === 'string' ? q.file : ''
  if (localOnlyFor('files:open', file)) return guestFs().localOnly()
  if (isRemotePath(file)) return remoteFs.remoteOnly()
  // filesOpen.js: never a program, a script or a folder; the system's own
  // program only for media and documents. VS Code's launcher is a .cmd: a
  // path cmd could misread starts Code.exe directly instead (no shell).
  return openFileOutside(q || {}, {
    shell,
    openInCode: async (f, line, col) => {
      const found = await whereFirst('code')
      if (!found) return false
      const launch = codeLaunch(codeGotoArg(f, line, col), { codeCmd: codeCmdFor(found), env: freshEnv() })
      if (!launch) return false
      const res = await runQuiet(launch.file, launch.args, { env: launch.env, timeout: 20000 })
      return res.ok
    }
  })
})
// Paths named in the native chat (chatFileOpen.js): which exist (a bounded
// batch), and a folder or a media / document file opened with the system,
// re-checked here (local, absolute, never a program or a script).
ipcMain.handle('chatFiles:stat', (_evt, q = {}) => statChatPaths(q || {}))
ipcMain.handle('chatFiles:open', (_evt, q = {}) => openChatPath(q || {}, { shell }))
ipcMain.handle('chatFiles:reveal', (_evt, q = {}) => revealChatPath(q || {}, { shell }))
// The file explorer (explorer.js): folders, git status, a few changes, and a
// watch per project (the window is told when files change).
// A remote project (ssh://… root): the same operations on its host
// (remoteFs.js); delete goes to the host user's trash.
const explorerFor = (q) => pickFs(q, { local: explorer, remote: remoteFs, lshare: guestFs() })
ipcMain.handle('explorer:list', safe((q) => explorerFor(q).listDir(q || {})))
// Several folders in one call (one round trip to a remote host).
ipcMain.handle('explorer:listMany', safe((q) => explorerFor(q).listMany(q || {})))
ipcMain.handle('explorer:status', safe((q) => explorerFor(q).projectStatus(q || {})))
// A sparse checkout's folders, offered as the tree's root.
ipcMain.handle('explorer:sparse', safe((q) => explorerFor(q).sparseInfo(q || {})))
// Search the project: file names (also in folders not opened yet), or contents.
ipcMain.handle('explorer:searchNames', safe((q) => explorerFor(q).searchNames(q || {})))
// The sidebar's Markdown files of a project (projectDocs.js; a host's:
// remoteFs.js). Not a Live Share host's project.
const projectDocs = createProjectDocs({ env: () => freshEnv(), claudeDir: () => claudeConfigDir() })
ipcMain.handle('projectDocs:list', safe((q) => (lshareArg(q) ? { ok: false } : remoteArg(q) ? remoteFs.listDocs(q) : projectDocs.listDocs(q || {}))))
ipcMain.handle('explorer:searchContent', safe((q) => explorerFor(q).searchContent(q || {})))
ipcMain.handle('explorer:create', safe((q) => explorerFor(q).create(q || {})))
ipcMain.handle('explorer:rename', safe((q) => explorerFor(q).rename(q || {})))
// A row dragged onto another folder of the same project (not a Live Share project).
ipcMain.handle('explorer:move', safe((q) => (lshareArg(q) ? { ok: false, error: t('main.explorer.moveShared', 'Moving files is not available in a Live Share project.') } : remoteArg(q) ? remoteFs.move(q || {}) : explorer.move(q || {}))))
ipcMain.handle('explorer:trash', safe((q) => (lshareArg(q) ? guestFs().trash(q) : remoteArg(q) ? remoteFs.trash(q) : explorer.trash(q || {}, (p) => shell.trashItem(p)))))
ipcMain.handle('explorer:reveal', safe((q) => {
  if (localOnlyFor('explorer:reveal', q)) return guestFs().localOnly()
  if (remoteArg(q)) return remoteFs.remoteOnly()
  const p = q && explorer.inside(q.root, q.path)
  if (!p || !fs.existsSync(p)) return { ok: false, error: t('main.error.notFound', 'Not found.') }
  shell.showItemInFolder(p)
  return { ok: true }
}))
const explorerWatches = new Map() // root -> stop
ipcMain.handle('explorer:watch', (_evt, root) => {
  // A remote project is polled (nothing like a file watch reaches over ssh);
  // a Live Share host's is followed through the session (the host watches
  // it); one project watched at a time, local, remote or shared.
  if (isLsharePath(root)) {
    for (const stop of explorerWatches.values()) stop()
    explorerWatches.clear()
    remoteFs.unwatchRoots()
    return liveShare ? liveShare.guestWatchRoot(root) : { ok: false }
  }
  liveShare?.guestUnwatchRoots()
  if (isRemotePath(root)) {
    for (const stop of explorerWatches.values()) stop()
    explorerWatches.clear()
    return remoteFs.watchRoot(root)
  }
  remoteFs.unwatchRoots()
  if (typeof root !== 'string' || !isAbsolute(root) || !fs.existsSync(root)) return { ok: false }
  if (!explorerWatches.has(root)) {
    // One project watched at a time is enough (the one shown).
    for (const [r, stop] of explorerWatches) {
      stop()
      explorerWatches.delete(r)
    }
    explorerWatches.set(
      root,
      explorer.watchProject(root, (r, info) => {
        // The paths that changed (null: everything shown is read again).
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('explorer:changed', { root: r, paths: info ? info.paths : null, renamed: info ? info.renamed : null })
      })
    )
  }
  return { ok: true }
})
ipcMain.handle('explorer:unwatch', () => {
  for (const stop of explorerWatches.values()) stop()
  explorerWatches.clear()
  remoteFs.unwatchRoots()
  liveShare?.guestUnwatchRoots()
  return { ok: true }
})

// The file viewer (fileView.js): read a file to show it; a PDF in its own window.
ipcMain.handle('files:view', (_evt, file) => {
  if (lshareArg(file)) return guestFs().readForView(file)
  if (isRemotePath(file)) return remoteFs.remoteOnly()
  try {
    return readForView(file)
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
ipcMain.handle('files:viewImage', async (_evt, file, opts) => {
  try {
    if (lshareArg(file)) return await guestFs().readImage(file)
    const maxBytes = opts && Number.isSafeInteger(opts.maxBytes) ? opts.maxBytes : undefined
    return isRemotePath(file) ? await remoteFs.readImage(file) : readImageForView(file, { maxBytes })
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
// An HTML file opened as a real website (htmlPreviewServer.js): its address on
// a loopback server that serves the project's folder (an SSH project's files
// are read on its host). Not for a Live Share host's files.
const previewServer = createPreviewServer({
  log,
  remote: { previewRoot: (file) => remoteFs.previewRoot(file), read: (root, rel) => remoteFs.readPreview(root, rel) }
})
app.on('will-quit', () => previewServer.close())
ipcMain.handle('preview:url', async (event, q) => {
  // The window's own page (not a frame in it).
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame) return { ok: false, code: 'refused' }
  if (!q || typeof q !== 'object' || lshareArg(q.file)) return { ok: false, code: 'unsupported' }
  try {
    return await previewServer.register({ file: q.file, root: typeof q.root === 'string' ? q.root : '', text: typeof q.text === 'string' ? q.text : null, scripts: q.scripts === true })
  } catch (err) {
    return { ok: false, code: 'error', error: err.message }
  }
})
ipcMain.handle('files:openPdf', (_evt, file) =>
  localOnlyFor('files:openPdf', file) ? guestFs().localOnly() : isRemotePath(file) ? remoteFs.remoteOnly() : openPdfWindow(BrowserWindow, file, { icon: fs.existsSync(appIconPath()) ? appIconPath() : null, opened: pinWith })
)

// Tessel's code editor (editorFiles.js): read, write (atomic), the last
// committed version, and a watch on the open files (the window is told when
// one changes on disk; Tessel's own saves are not reported back).
const editorWatcher = createFileWatcher((change) => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('editor:changed', change)
})
// A file of a remote project (ssh://…): read and written on its host
// (remoteFs.js: size cap, conflict check, atomic replace there), watched by
// polling.
// A Live Share host's file (lshare://…): read and written on the host
// (guestFs.js: its size cap, the conflict check there), followed through
// the session.
ipcMain.handle('editor:read', safe((file) => pickFs(file, { local: { readForEdit }, remote: remoteFs, lshare: guestFs() }).readForEdit(file)))
ipcMain.handle('editor:stat', safe((file) => pickFs(file, { local: { statForEdit }, remote: remoteFs, lshare: guestFs() }).statForEdit(file)))
ipcMain.handle('editor:write', safe(async (q) => {
  if (lshareArg(q && q.file)) return guestFs().writeForEdit(q || {})
  if (remoteArg(q && q.file)) return remoteFs.writeForEdit(q || {})
  const res = await writeForEdit(q || {})
  if (res.ok) editorWatcher.noteWritten(q.file, res.sig)
  return res
}))
ipcMain.handle('editor:head', safe((file) => pickFs(file, { local: { headContent }, remote: remoteFs, lshare: guestFs() }).headContent(file)))
ipcMain.handle('editor:watch', safe((paths) => {
  const list = Array.isArray(paths) ? paths : []
  const remote = list.filter((p) => isRemotePath(p))
  const shared = list.filter((p) => isLsharePath(p))
  const count = editorWatcher.set(list.filter((p) => !isRemotePath(p) && !isLsharePath(p))) + remoteFs.watchFiles(remote) + (liveShare ? liveShare.guestWatchFiles(shared) : 0)
  return { ok: true, count }
}))
// Closing the window quits Tessel: the window asks first (closeGuard.js), for
// unsaved editor files (Save, Don't Save, Cancel) and for running agents and
// terminals (Settings > General). Quitting for an update was asked about
// beforehand; a Windows shutdown or a page that cannot answer is never held.
let appQuitting = false
const closeGuard = createCloseGuard({ isQuitting: () => appQuitting, log })
ipcMain.on('editor:closeAck', (event) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return
  closeGuard.ack()
})
ipcMain.on('editor:closeWindow', (event) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return
  closeGuard.allow(mainWindow)
})
ipcMain.on('clipboard:write', (_evt, text) => {
  if (typeof text === 'string' && text.length) clipboard.writeText(text)
})

// --- Terminals live in the terminal host (ptyHost.js) --------------------------
// so they survive app restarts, crashes and reloads.
const ptyInfo = new Map() // id -> { shellId, shellName, backend } for terminals this app knows

function hostToken() {
  const file = join(app.getPath('userData'), 'pty-host.token')
  try {
    const t = fs.readFileSync(file, 'utf8').trim()
    if (/^[0-9a-f]{64}$/.test(t)) return t
  } catch {
    /* create one */
  }
  const t = crypto.randomBytes(32).toString('hex')
  fs.mkdirSync(app.getPath('userData'), { recursive: true })
  fs.writeFileSync(file, t, { mode: 0o600 })
  return t
}

const hostPipe = pipeName(
  os.userInfo().username,
  process.env.TESSEL_PTYHOST_CHANNEL || (app.isPackaged ? 'app' : 'dev')
)

function hostPidFile() {
  return join(app.getPath('userData'), 'pty-host.pid')
}

// The terminal host's PID, as it wrote it ([] when unknown).
function ptyHostPids() {
  try {
    const pid = parseInt(fs.readFileSync(hostPidFile(), 'utf8'), 10)
    return pid > 0 ? [pid] : []
  } catch {
    return []
  }
}

// A host that holds the pipe but no longer answers (stuck while closing its
// terminals): ended so a new one can start. Only the PID the host wrote, and
// only if that process really is this build's terminal host (a PID can be
// reused by another program). -> true once it is gone.
async function endStuckHost() {
  if (process.platform !== 'win32') return false
  let pid = 0
  try {
    pid = parseInt(fs.readFileSync(hostPidFile(), 'utf8'), 10)
  } catch {
    log.error('pty', 'the stuck terminal host left no PID: end it in Task Manager (electron.exe running ptyHost.js)')
    return false
  }
  if (!(pid > 0) || pid === process.pid) return false
  const q = await runQuiet('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`
  ])
  const script = join(__dirname, 'ptyHost.js').toLowerCase()
  if (!q.stdout.toLowerCase().includes(script)) {
    log.error('pty', `the stuck terminal host is not PID ${pid} any more: not ending it`)
    return false
  }
  log.warn('pty', `ending the stuck terminal host (pid ${pid})`)
  await runQuiet('taskkill.exe', ['/PID', String(pid), '/T', '/F'])
  try {
    fs.rmSync(hostPidFile(), { force: true })
  } catch {
    /* rewritten by the next host */
  }
  await new Promise((r) => setTimeout(r, 500))
  return true
}

// Safety limit: never start more than 3 hosts a minute, whatever goes wrong.
const hostStarts = []
function startHost() {
  const now = Date.now()
  while (hostStarts.length && now - hostStarts[0] > 60000) hostStarts.shift()
  if (hostStarts.length >= 3) {
    log.error('pty', 'terminal host keeps failing to start; not trying again for a minute')
    return
  }
  hostStarts.push(now)
  const script = join(__dirname, 'ptyHost.js')
  log.info('pty', `starting terminal host (${script})`)
  const child = spawn(process.execPath, [script], {
    env: {
      ...cleanEnv(process.env),
      ELECTRON_RUN_AS_NODE: '1',
      TESSEL_PTYHOST_PIPE: hostPipe,
      TESSEL_PTYHOST_TOKEN: hostToken(),
      TESSEL_PTYHOST_PIDFILE: hostPidFile(),
      TESSEL_LOG_DIR: log.dir,
      // The SSH host keys the user accepts (ssh/hostKeyStore.js).
      TESSEL_SSH_HOSTKEYS: join(app.getPath('userData'), SSH_HOST_KEYS_FILE)
    },
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  })
  child.on('error', (err) => log.error('pty', `could not start terminal host: ${err.message}`))
  child.unref()
}

// Installs run from Tessel: their output is logged, their end told to the
// window (installLog.js).
const installLogs = createInstallLogs({
  dir: log.dir,
  appVersion: app.getVersion(),
  notify: (r) => {
    log[r.ok === false ? 'warn' : 'info']('install', `${r.name}: ${r.ok === true ? 'succeeded' : r.ok === false ? 'FAILED' : 'unknown'}${r.reason ? ` (${r.reason})` : ''}, log ${r.file}`)
    send('install:result', r)
    // An agent update run in a pane: its attempt goes to the update history.
    if (r.agentUpdate) recordPaneUpdate(r).catch(() => {})
  }
})
ipcMain.handle('install:logStart', (_evt, q = {}) => installLogs.start(q || {}))
ipcMain.handle('install:openLog', async (_evt, file) => {
  if (!installLogs.isLog(file)) return { ok: false, error: t('main.error.notInstallLog', 'Not an install log.') }
  const err = await shell.openPath(file)
  return err ? { ok: false, error: err } : { ok: true }
})
ipcMain.handle('install:showLog', (_evt, file) => {
  if (!installLogs.isLog(file)) return { ok: false }
  shell.showItemInFolder(file)
  return { ok: true }
})

const pendingData = new Map() // id -> string
let flushTimer = null
// Panes whose re-attach answer (their snapshot) is on its way to the window:
// their output waits here until it has gone (pty:attach), so the window gets
// the snapshot first and what followed it after, never the other way round
// (output sent first was replaced by the snapshot when it came, and lost).
// Counted: a page reloaded while it restored asks again for the same pane,
// and the first answer to go must not let the output pass the second.
const heldData = new Map() // id -> answers on their way
function holdData(id) {
  heldData.set(id, (heldData.get(id) || 0) + 1)
}
function flushData() {
  flushTimer = null
  for (const [id, data] of pendingData) {
    if (heldData.has(id)) continue
    send('pty:data', { id, data })
    pendingData.delete(id)
  }
}
// A pane's end that came while its re-attach answer was held: handled once
// that answer has gone (releaseData), so the window gets the snapshot, then
// the last output, then the end; the answer itself says it ended (pty:attach).
const heldExits = new Map() // id -> { exitCode, signal, pid }
function releaseData(id) {
  const left = (heldData.get(id) || 0) - 1
  if (left > 0) {
    heldData.set(id, left)
    return
  }
  heldData.delete(id)
  const ended = heldExits.get(id)
  if (ended) {
    heldExits.delete(id)
    // A turn later: the answer is sent first (as its promise settles).
    setTimeout(() => paneExited(id, ended.exitCode, ended.signal, ended.pid), 0)
    return
  }
  if (pendingData.has(id) && !flushTimer) flushTimer = setTimeout(flushData, 8)
}
function queueData(id, data) {
  pendingData.set(id, (pendingData.get(id) || '') + data)
  if (!flushTimer) flushTimer = setTimeout(flushData, 8)
}
// A terminal ended (the host's exit notice).
function paneExited(id, exitCode, signal, pid) {
  if (pid) endedPtyPids.add(pid)
  const info = ptyInfo.get(id)
  if (pid && info?.pid && pid !== info.pid) return // a delayed exit from the previous execution
  void agentStateStore.unregister(id, info?.agentLaunchToken).catch(() => {})
  revokeTeamSecret(id)
  installLogs.onExit(id, exitCode)
  sshAskpass.paneExited(id)
  remoteHosts.paneExited(id, exitCode)
  remoteAgentCheck.paneExited(id)
  flushData() // deliver the last output before the exit notice
  liveShare?.onPtyExit(id, exitCode)
  if (exitCode && info) {
    log.warn(
      'pty',
      `${info.shellName} ${id} exited with code ${exitCode}${signal ? ` (signal ${signal})` : ''}`
    )
  }
  send('pty:exit', { id, exitCode, signal, pid: pid || null })
}

// Live Share (liveShare.js): this Tessel's screen shared with guests, or the
// host's panes shown here when this Tessel joined a session.
let liveShare = null
// The terminal host is reached as soon as this copy runs (at start, below),
// usually before the window's page has loaded. What the connection tells the
// window waits for that page, which only listens once loaded: ssh's
// questions (asked again by the sync on connecting) and an agent's missing
// tools on a host. Terminal output does not wait: each pane's re-attach
// answer brings its screen, and its end. Only the first page is waited for.
let pageLoaded = false
let pageLoadedAt = 0
const beforePage = []
const WINDOW_EVENTS = new Set(['ssh-prompt', 'ssh-prompt-done', 'remote-tools'])
function afterPageLoad(fn) {
  if (pageLoaded) return fn()
  // Bounded: a page that never loads does not make this grow for good.
  if (beforePage.length < 500) beforePage.push(fn)
}
function pageDidLoad() {
  if (pageLoaded) return
  pageLoaded = true
  pageLoadedAt = Date.now()
  for (const fn of beforePage.splice(0)) {
    try {
      fn()
    } catch {
      /* one listener's failure never stops the others */
    }
  }
}

const host = createPtyClient({
  pipe: hostPipe,
  token: hostToken(),
  startHost,
  endStuckHost,
  log,
  // Output is batched per terminal (every ~8 ms) instead of one message per
  // chunk: a busy agent can print thousands of small chunks a second.
  onData: (id, data) => {
    installLogs.onData(id, data)
    queueData(id, data)
    liveShare?.onPtyData(id, data)
  },
  onExit: (id, exitCode, signal, pid) => {
    // Its re-attach answer is on its way: handled right after it (releaseData).
    if (heldData.has(id)) {
      heldExits.set(id, { exitCode, signal, pid })
      return
    }
    paneExited(id, exitCode, signal, pid)
  },
  // ssh2 connections, channels and questions (ssh/sshRemote.js).
  onEvent: (msg) => {
    const handle = () => {
      // The tunnel could not give a pane's agent its tools (remote-tools).
      if (msg && msg.op === 'remote-tools') return remoteToolsMissing(msg)
      sshRemote.onEvent(msg)
    }
    // Channels and connection states go on at once (the window reads the
    // states when it loads); what is shown in the window waits for its page.
    if (msg && WINDOW_EVENTS.has(msg.op)) afterPageLoad(handle)
    else handle()
  },
  onConnected: (h) => {
    if (!hostConnectedAt) hostConnectedAt = Date.now()
    hostPtysAtConnect = h && Array.isArray(h.ptys) ? h.ptys : []
    afterPageLoad(() => void sshRemote.onConnected())
  },
  onLost: () => {
    // What this connection said for the page is void with it.
    beforePage.length = 0
    sshRemote.onLost()
    if (quitting) return
    log.error('pty', 'lost the connection to the terminal host')
    // Its terminals are gone with it: tell the panes.
    for (const id of ptyInfo.keys()) {
      void agentStateStore.unregister(id).catch(() => {})
      sshAskpass.paneExited(id)
      remoteHosts.paneExited(id, -1)
      send('pty:exit', { id, exitCode: -1, signal: 0 })
    }
    ptyInfo.clear()
  }
})
liveShare = registerLiveShare({
  ipcMain,
  send,
  host,
  dataDir: app.getPath('userData'),
  queueData,
  sendExit: (id, exitCode) => {
    flushData()
    send('pty:exit', { id, exitCode, signal: 0, pid: null })
  },
  log,
  // A guest's delete on this computer goes to the Recycle Bin.
  trashItem: (p) => shell.trashItem(p),
  // Phase 2b: the host's usage (with the right), a pane's sub-agents, a
  // finished task's figures, the editor's Local History, for guests.
  usage: shareUsage,
  // A message from the other side of a session, for an agent of this computer:
  // kept like one from another project, and its agent told. The hourly limit
  // between two agents holds here too.
  relayIn: (to, message) => {
    if (agentTerminalSettings.relay === false) return false
    const max = Number(agentTerminalSettings.relayMax)
    if (!agentRelay.allowPair(message.from, to, max > 0 ? max : undefined)) return false
    agentRelay.add(to, message)
    send('terminal:relayUnread', { paneId: to, ...agentRelay.unread(to), message: { fromId: message.from, fromName: message.fromName, text: message.text } })
    return true
  },
  agentChildren: (q) => agentChildrenOf(q, { guest: true }),
  cardCosts: (ids) => jobCost.forCards(ids),
  localHistory,
  // A shared SSH project's files for guests, through this computer's SSH session.
  remoteFiles: remoteFs,
  // An image a guest pastes into a host's pane: read as a PNG on the guest's
  // side, checked and saved with the other pasted images on the host's.
  images: createPasteImages({ nativeImage, clipboard, dir: PASTE_DIR }),
  // Taken back once this is the only Tessel running (below).
  resume: false,
  // A kept share says its address on a public relay (ntfy.sh) each time it
  // changes, and a guest whose address went dead finds the new one there
  // (sealed and signed: liveShare/shareRendezvous.js).
  rendezvous: createRelay(),
  // The saved share and session (keys, invitation secrets) sealed with
  // DPAPI on disk.
  protect: {
    available: () => safeStorage.isEncryptionAvailable(),
    encrypt: (text) => safeStorage.encryptString(text).toString('base64'),
    decrypt: (text) => safeStorage.decryptString(Buffer.from(text, 'base64'))
  },
  // Phase 2c: a shared project's past conversations (masked there), what
  // its terminal agents said, and its browser pages (any of the browser's
  // sessions: the host's window lists them, checked against the share).
  sessionHistory: { list: (q) => accountSessions.list(q), details: (q) => accountSessions.details(q) },
  readTerminal: (q) => guestTerminalConversations.read(q),
  pageById: (id) => browserGuests.pageById(id),
  // The conversations guests watch (read only): a reader of their own, never
  // the window's chat views; no images or files (liveShare/shareChat.js).
  chatViews: (sendView) =>
    createTranscriptViews({
      send: sendView,
      log,
      // Up to 10 guests with 8 conversations each share these (two guests on
      // one pane share one view); past it the oldest is let go (liveShare.js
      // reopens it, within its limits).
      maxViews: 32,
      homes: async (agent, accountId) => {
        const r = await accountSessions.roots({ agent, accountId })
        return (r && r[agent]) || null
      },
      sessionsDir: () => sessionsDir(),
      // An agent on an SSH host: its file there, over the host's connection,
      // on the guests' own lane (remoteFs.js LANES): never in the host's session.
      readAgentFile: (hostId, q) => (remoteHosts.get(hostId) ? remoteFs.readAgentFile(hostId, { ...q, lane: 'guest' }) : { ok: false, error: 'unknown host' }), // i18n-ignore
      limits: { bytes: 2 * 1024 * 1024, events: 1000, text: 32 * 1024 }
    })
})
// A quit that skipped before-quit still ends the tunnel (cloudflared).
app.on('will-quit', () => liveShare?.stopAll())

// Agents on an SSH host (src/main/remoteAgent/REMOTE_AGENTS.md). The shim goes on each host
// once per app run, over the Files session; the team tools and hooks of the
// remote agent then reach the normal server.cjs, run here by the terminal
// host's tunnel with this environment. -> { remoteAgent?, launchToken?, warning? }
const remoteShims = createShimInstaller({
  install: (hostId, shim) => remoteFs.installAgentShim(hostId, shim),
  source: remoteShimSource,
  log: (text) => log.warn('remote-agent', text)
})
// Tessel's own tmux for a host without one (ssh/remoteTmux.js): the static
// copy shipped in resources/tmux (ssh/bundledTmux.js; none in a plain
// checkout: a host without tmux is then told so, as before), put in
// ~/.tessel-server/bin over the Files session before a persistent pane opens
// there, once per host per app run.
const bundledTmux = loadBundledTmux(bundledTmuxDir({ packaged: app.isPackaged, resourcesPath: process.resourcesPath, appPath: app.getAppPath() }), { log: (text) => log.warn('remote-tmux', text) })
const remoteTmux = createTmuxInstaller({
  bundle: bundledTmux,
  query: (hostId) => remoteFs.queryTmux(hostId),
  install: (hostId, copy) => remoteFs.installTmux(hostId, copy),
  connected: (hostId) => remoteFs.connectedQuietly(hostId),
  log: (text) => log.warn('remote-tmux', text)
})
// Like VS Code's server: the first terminal opened on a host in this run
// (once signed in) puts the shim there and looks for the agents installed
// there, in the background; the window hears remoteAgents:status and may
// ask again (remoteAgents:check, after installing one).
// Every built-in agent is looked for there, by its command (its first word,
// as on this computer): one request for all of them.
const REMOTE_AGENT_BINS = AGENT_PRESETS.map((a) => ({ id: a.id, bin: firstWord(a.command) })).filter((b) => BIN_NAME.test(b.bin))
const remoteAgentCheck = createRemoteAgentCheck({
  ensureShim: (hostId) => remoteShims.ensure(hostId),
  // With what is known of its Codex (codexKnownArg): that version's --help is not asked again.
  agentTools: (hostId, opts) => remoteFs.agentTools(hostId, [...REMOTE_AGENT_BINS.map((b) => b.bin), ...codexKnownArg(opts && opts.codexKnown)], { first: true }),
  agentBins: REMOTE_AGENT_BINS,
  label: (hostId) => {
    const target = remoteHosts.get(hostId)
    return (target && target.label) || hostId
  },
  send: (status) => send('remoteAgents:status', status),
  log: (text) => log.warn('remote-agent', text)
})
// The agent sessions on a saved host (history): only while it is
// connected (never a sign-in), with the shim brought to this version first.
// ({ hostId, limit }) -> { ok, sessions: [row + host] } | { ok: false, error, notConnected? }
ipcMain.handle('sessions:listRemote', async (_evt, req) => {
  const hostId = req && typeof req === 'object' ? req.hostId : null
  if (typeof hostId !== 'string' || !/^[\w-]{1,80}$/.test(hostId) || !remoteHosts.get(hostId)) return { ok: false, error: t('main.remote.notFound', 'This remote host is no longer saved in Tessel.') }
  if (!remoteFs.connectedQuietly(hostId)) return remoteFs.listAgentSessions(hostId, req.limit)
  const shim = await remoteShims.ensure(hostId)
  if (!shim.ok) return { ok: false, error: remoteShimWarning(shim.reason) }
  return remoteFs.listAgentSessions(hostId, req.limit)
})
// opts.fresh: the host itself (Check again, after an install), never the
// last check's answer.
ipcMain.handle('remoteAgents:check', async (_evt, hostId, opts) => {
  if (typeof hostId !== 'string' || !/^[\w-]{1,80}$/.test(hostId) || !remoteHosts.get(hostId)) return null
  return remoteAgentCheck.check(hostId, { fresh: !!(opts && typeof opts === 'object' && opts.fresh === true) })
})
function remoteShimWarning(reason) {
  if (reason === 'no-node') return t('main.remoteAgent.noNode', 'Node.js was not found on this host, so the agent there has no team tools or live status. Install Node.js 18 or newer on the host.')
  if (reason === 'old-node') return t('main.remoteAgent.oldNode', 'Node.js on this host is older than 18, so the agent there has no team tools or live status. Update Node.js on the host.')
  return t('main.remoteAgent.failed', 'Tessel could not set up its team tools on this host, so the agent there has no team tools or live status.')
}
// Why the agent on a host has no Tessel tools (remoteToolsReason.js), said
// in its pane with Retry. Never silent.
const remoteToolsReason = (reason, detail) => remoteToolsReasonText(t, reason, detail, { noNodeError })
// The terminal host's tunnel could not give pane msg.id's agent its tools
// ({ op: 'remote-tools', id, hostId, code }): said in that pane.
function remoteToolsMissing(msg) {
  const id = typeof msg.id === 'string' && /^[\w-]{1,80}$/.test(msg.id) ? msg.id : null
  if (!id) return
  const target = typeof msg.hostId === 'string' ? remoteHosts.get(msg.hostId) : null
  const code = REMOTE_TOOLS_CODES.has(msg.code) ? msg.code : 'failed'
  log.warn('remote-agent', `pane ${id}: no Tessel tools on ${msg.hostId}: ${code}`)
  send('remoteAgents:toolsMissing', { id, host: String((target && target.label) || msg.hostId || ''), reason: remoteToolsReason(code) })
}
async function prepareRemoteAgent({ id, target, remotePath, agentId, teamSecret }) {
  // The host's agent check, beside the shim install (the window asks for it
  // as soon as the terminal is there): both at once on the host's pane lane,
  // never one after the other. Only on a connection signed in already.
  if (agentId && remoteHosts.sharedConnected(target.id)) void Promise.resolve(remoteAgentCheck.check(target.id)).catch(() => null)
  const provider = REMOTE_AGENT_PROVIDERS.includes(agentId) ? agentId : null
  if (!provider) return {}
  const fail = (reason, detail) => ({ toolsReason: remoteToolsReason(reason, detail) })
  // A terminal host started by an older Tessel keeps running across app
  // restarts without the tunnel: nothing is set up, and the user is told.
  if (!host.features.remoteAgent) {
    log.warn('remote-agent', 'the terminal host is older than this Tessel: no team tools for the agent on the host')
    return fail('old-host')
  }
  const node = findNode({ env: freshEnv() })
  if (!node) return fail('local-node')
  // Not longer than SHIM_WAIT_MS (shimWait.js): the pane's shell does not wait
  // for an install stuck behind other work on the host; it goes on meanwhile.
  let shim = await waitForShim(remoteShims.ensure(target.id))
  // Installed when this agent was not there yet (it was skipped): again, now.
  if (shim.ok && shim.result && Array.isArray(shim.result.skipped) && shim.result.skipped.includes(provider)) {
    remoteShims.forget(target.id)
    shim = await waitForShim(remoteShims.ensure(target.id))
  }
  if (!shim.ok) return fail(shim.reason, shim.detail)
  // Still skipped (no settings of that agent there), or its files could not
  // be written: its MCP server and hooks are not registered on the host.
  if (shim.result && Array.isArray(shim.result.skipped) && shim.result.skipped.includes(provider)) {
    remoteShims.forget(target.id)
    return fail('skipped', provider)
  }
  const installError = remoteInstallErrorFor(shim.result, provider)
  if (installError) {
    remoteShims.forget(target.id)
    log.warn('remote-agent', `install on ${target.id}: ${installError}`)
    return fail('config', installError)
  }
  let script
  try {
    script = writeServerScript(join(app.getPath('appData'), 'tessel-team'), teamServerSource)
  } catch (err) {
    log.error('remote-agent', `team server script: ${err.message}`)
    return fail('failed', err.message)
  }
  // A remote project's team channel and board live on this computer (a pane
  // outside any project: the host's folder). server.cjs never looks for a
  // team anywhere else.
  const projectDir = remoteProjectDataDir(app.getPath('userData'), target.id, remotePath)
  try {
    fs.mkdirSync(projectDir, { recursive: true })
  } catch (err) {
    log.error('remote-agent', `data folder: ${err.message}`)
    return fail('failed', err.message)
  }
  const launchToken = crypto.randomBytes(16).toString('hex')
  // Only what server.cjs needs: the remote side drives that process
  // (remoteServerEnv); TESSEL_REMOTE tags its messages with the host and
  // keeps it to the project folder Tessel gave (its tools are all there).
  const env = remoteServerEnv(freshEnv(), {
    TESSEL_PANE_ID: String(id),
    TESSEL_TEAM_SECRET: teamSecret,
    TESSEL_RUNTIME_DIR: app.getPath('userData'),
    TESSEL_AGENT_PROVIDER: provider,
    TESSEL_AGENT_LAUNCH: launchToken,
    TESSEL_AGENT_STATE_DIR: agentStateDir,
    TESSEL_PROJECT_DIR: projectDir,
    TESSEL_REMOTE: '1',
    TESSEL_REMOTE_HOST: String(target.label || target.id).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 120)
  })
  return {
    launchToken,
    remoteAgent: { token: newRemoteToken(), instance: instanceName(basename(app.getPath('userData')), target.id, remoteInstallId()), provider, env, node, script }
  }
}
let installIdCache = null
const remoteInstallId = () => (installIdCache = installIdCache || readInstallId(join(app.getPath('userData'), 'remote-agent-id'), fs))
// The folder on this computer that holds a remote project's .tessel data
// (saved hosts only).
ipcMain.handle('remote:projectDataDir', (_evt, hostId, remotePath) => {
  if (typeof hostId !== 'string' || !/^ssh-[\w-]{1,60}$/.test(hostId) || !remoteHosts.get(hostId)) return null
  const checked = validateRemotePath(remotePath)
  if (checked.error) return null
  const dir = remoteProjectDataDir(app.getPath('userData'), hostId, checked.path)
  try {
    fs.mkdirSync(dir, { recursive: true })
  } catch {
    return null
  }
  return dir
})
// The signed-in user's home folder on a host (its $HOME), kept per host: a
// project saved as ~/… and a file named by its full path are the same
// folder (chat file links). Never a sign-in. -> { ok, home } | { ok: false }
ipcMain.handle('remote:home', async (_evt, hostId) => {
  if (typeof hostId !== 'string' || !/^ssh-[\w-]{1,60}$/.test(hostId) || !remoteHosts.get(hostId)) return { ok: false }
  try {
    const r = await remoteFs.hostHome(hostId)
    return r && r.ok ? { ok: true, home: r.home } : { ok: false, ...(r && r.notConnected ? { notConnected: true } : {}) }
  } catch {
    return { ok: false }
  }
})

ipcMain.handle('pty:create', async (_evt, opts = {}) => {
  const launchCancelled = () => ({
    ok: false,
    cancelled: true,
    error: t('main.remote.launchCancelled', 'The terminal was closed before ssh started.')
  })
  const { id, shellId, cols = 80, rows = 24, cwd, projectDir } = opts
  if (!id) throw new Error('pty:create requires an id') // i18n-ignore internal: programming error
  // Where the time goes when a pane opens: one line in the log ("[pane]",
  // paneOpenLine in paneTiming.js) once it is started.
  const paneT0 = Date.now()
  let paneMark = paneT0
  const paneSteps = []
  const paneStep = (name) => {
    const at = Date.now()
    paneSteps.push([name, at - paneMark])
    paneMark = at
  }
  // A Live Share guest's pane (liveShare.js guestPaneId) is the host's
  // terminal: never a shell of this computer under its id.
  if (/^pane-ls\d+-/.test(String(id))) return { ok: false, error: t('main.liveShare.notLocal', 'This pane belongs to a Live Share session: it cannot start a terminal on this computer.') }
  // A folder of a Live Share host's project is not on this computer.
  if (isLsharePath(cwd) || isLsharePath(projectDir) || isLsharePath(opts.remotePath)) return { ok: false, error: t('main.liveShare.lshareFolder', 'This folder is on a Live Share host’s computer: a terminal cannot start in it here.') }
  const shell = getShells().find((s) => s.id === shellId) || defaultShell()
  // A pane on a remote host: a shell channel on the host's shared ssh2
  // connection (in the terminal host), or, for a host that needs the system
  // ssh (ProxyJump, ProxyCommand…), ssh.exe with the argv built from the
  // saved host.
  if (opts.remoteHostId) {
    const startedAt = Date.now()
    const target = remoteHosts.get(String(opts.remoteHostId))
    if (!target) return { ok: false, error: t('main.remote.notFound', 'This remote host is no longer saved in Tessel.') }
    // A terminal opened on the host (a new pane, or Connect in a restored
    // one): its Files / Changes session may sign in too from now on.
    remoteFs.allow(target.id)
    // The user's own action: a sign-in they cancelled a moment ago may be asked again.
    if (remoteFs.userAllow) remoteFs.userAllow(target.id)
    const mode = await sshRemote.modeFor(target)
    paneStep('ssh mode')
    if (mode.mode === 'ssh2') return createSshPane(opts, target, mode.spec, shell, startedAt, { t0: paneT0, steps: paneSteps, mark: paneMark })
    // Closed while that was decided: nothing is started.
    if ((paneKills.get(id) || 0) >= startedAt) return launchCancelled()
  }
  let remote = opts.remoteHostId ? remoteHosts.launchFor(String(opts.remoteHostId)) : null
  if (remote && !remote.ok) return { ok: false, error: remote.error }
  // A project on that host (remoteProject.js): the terminal starts in its folder.
  if (remote && opts.remotePath) {
    remote = remoteProjectLaunch(remote, opts.remotePath)
    if (!remote.ok) return { ok: false, error: t('main.project.remotePathInvalid', 'This remote folder path is not valid. Use an absolute path like /home/user/project or ~/project.') }
  }
  const startDir = cwd && fs.existsSync(cwd) ? cwd : os.homedir()
  const useConpty = shouldUseConpty()
  const backend = useConpty ? 'conpty' : 'winpty'
  // Its agent's variables and its provider account's (see paneEnv.js).
  const env = paneEnv(freshEnv(), opts)
  paneStep('env')
  // The agents whose own hooks report their status (agentStateModel.js).
  const agentProvider = STATUS_PROVIDERS.includes(opts.agentId) ? opts.agentId : null
  const agentLaunchToken = agentProvider ? crypto.randomBytes(16).toString('hex') : null
  // The Codex home this launch reads and writes (its account's, if any): where
  // its session rollout is (codexTurnEnd.js).
  const agentCodexHome = agentProvider === 'codex'
    ? Object.entries(env).find(([key]) => key.toUpperCase() === 'CODEX_HOME')?.[1] || join(os.homedir(), '.codex')
    : null
  // This launch's team secret (teamAuth.js): the team tools MAC their
  // requests with it. Only in the pane's environment and in memory (here and
  // in the terminal host), never on disk or in a log.
  const teamSecret = newTeamSecret()
  const agentStartedAt = Date.now()
  // Do not let inherited Tessel identity bind a nested app to another launch.
  for (const key of Object.keys(env)) if (/^TESSEL_AGENT_|^TESSEL_TEAM_SECRET$/i.test(key)) delete env[key]
  let agentStatusWarning = null
  if (agentProvider) {
    const setup = await prepareStatus(agentProvider, env, opts.hookOptIn)
    if (!setup.ok) agentStatusWarning = setup.error
    paneStep('status hooks')
  }
  // The agent does not stop at "Do you trust this folder?" in a folder the
  // user chose in Tessel (agentFolderTrust.js decides which; never throws).
  if (opts.agentId && cwd === startDir) {
    await agentFolderTrust.apply({
      agentId: opts.agentId,
      cwd: startDir,
      env,
      enabled: opts.agentFolderTrust === true,
      remote: !!remote,
      wsl: shell.id === 'wsl' || /[\\/]wsl\.exe$/i.test(String(shell.file || ''))
    })
    paneStep('folder trust')
  }
  // ssh's questions go to Tessel's askpass helper (sshAskpass.js). 'fallback'
  // (old ssh, no helper): ssh asks in the terminal. 'cancelled': the pane was
  // closed or launched again meanwhile: ssh is not started at all.
  const launch = remote ? await sshAskpass.prepareLaunch(id, { hostId: remote.target.id, label: remote.name, sshExe: remote.file }) : null
  if (launch && launch.status === 'cancelled') return launchCancelled()
  if (launch) paneStep('askpass')
  const askpassEnv = launch && launch.status === 'ready' ? launch.env : null
  // This launch's own token: its success / failure touches only it.
  const askpassToken = askpassEnv ? askpassEnv.TESSEL_ASKPASS_TOKEN : undefined
  let res
  try {
    res = await host.request('create', {
      id,
      file: remote ? remote.file : shell.file,
      args: remote ? remote.args : shell.args,
      cwd: startDir,
      env: {
        ...env,
        // For the Tessel team tools (teamMcp/server.cjs): which pane this is,
        // and the project its team lives in.
        TESSEL_PANE_ID: String(id),
        TESSEL_TEAM_SECRET: teamSecret,
        // Where this Tessel's command pipe is described (cli-runtime.json):
        // the browser tools reach this Tessel, not another one.
        TESSEL_RUNTIME_DIR: app.getPath('userData'),
        ...(agentProvider ? { TESSEL_AGENT_PROVIDER: agentProvider, TESSEL_AGENT_LAUNCH: agentLaunchToken, TESSEL_AGENT_STATE_DIR: agentStateDir } : {}),
        ...(projectDir && isAbsolute(projectDir) && fs.existsSync(projectDir) ? { TESSEL_PROJECT_DIR: projectDir } : {}),
        ...(askpassEnv || {})
      },
      cols,
      rows,
      useConpty,
      // ConPTY is required for full-screen TUIs like Claude Code to redraw on
      // resize. Set TESSEL_USE_WINPTY=1 only as a fallback.
      // accountsPerSession: started by a version where each Claude session
      // has its own account folder (see oldClaudeSessions).
      meta: { shellId: shell.id, shellName: shell.name, backend, cwd: startDir, agentProvider, agentLaunchToken, agentStartedAt, agentCodexHome, teamSecret, remoteHostId: remote ? remote.target.id : null, accountsPerSession: true }
    })
  } catch (err) {
    res = { ok: false, error: err.message }
  }
  paneStep('terminal host')
  if (!res.ok) {
    if (askpassToken) sshAskpass.releasePane(id, askpassToken)
    log.error('pty', `failed to launch ${shell.name} (${shell.file}) in ${startDir}: ${res.error}`)
    return { ok: false, error: t('main.error.launchShell', 'Failed to launch {{shell}}: {{error}}', { shell: shell.name, error: res.error }) }
  }
  // Closed while the terminal was being created: end the ssh it started (the
  // kill went to the host before this terminal existed). Launched again
  // meanwhile: the newer launch owns the pane, left alone.
  if (launch) {
    const state = sshAskpass.launchState(id, launch.lease)
    if (state !== 'current') {
      if (askpassToken) sshAskpass.releasePane(id, askpassToken)
      if (state === 'released') host.send('kill', { id })
      return launchCancelled()
    }
  }
  ptyInfo.set(id, { shellId: shell.id, shellName: shell.name, backend, pid: res.pid, agentLaunchToken, agentCodexHome })
  // A relaunch replaces the previous secret: the old one is void.
  setTeamSecret(id, teamSecret)
  if (remote) {
    // "Connecting…" while ssh logs in (sshAskpass.js decides when it is
    // through); without askpass, connected at once as before.
    remoteHosts.paneStarted(id, remote.target.id, { connected: !askpassEnv })
    if (askpassToken) sshAskpass.paneStarted(id, askpassToken)
    // The host's shim and agents, once this ssh is signed in.
    if (askpassEnv) remoteAgentCheck.waitConnected(id, remote.target.id)
    else void remoteAgentCheck.hostStarted(remote.target.id)
  }
  if (agentProvider) {
    try { await agentStateStore.register({ paneId: id, provider: agentProvider, launchToken: agentLaunchToken, startedAt: agentStartedAt }) }
    catch { agentStatusWarning = t('main.agents.statusUnavailable', 'Agent status observations are unavailable.') }
  }
  paneStep('register')
  liveShare?.noteSize(id, cols, rows)
  // A pane restarted in place: Live Share guests get its new screen.
  liveShare?.paneStarted(id)
  try {
    log.info('pane', paneOpenLine(`${agentProvider || opts.agentId || 'shell'} ${remote ? 'ssh' : 'local'}`, id, Date.now() - paneT0, paneSteps))
  } catch {
    /* only a log line */
  }
  return {
    ok: true,
    shell: { id: shell.id, name: shell.name },
    backend,
    windowsBuild: windowsBuildNumber(),
    pid: res.pid,
    cwd: startDir,
    agentLaunchToken,
    agentStatusWarning,
    // An agent on a host opened with the system ssh: no tunnel for its
    // Tessel tools there (remoteAgent/REMOTE_AGENTS.md, v1), said in the pane.
    remoteToolsWarning: remote && REMOTE_AGENT_PROVIDERS.includes(opts.agentId) ? { host: String(remote.name || remote.target.id), reason: remoteToolsReason('system-ssh') } : null,
    remoteHost: remote ? { id: remote.target.id, label: remote.name } : null
  }
})

// A terminal on an SSH host over the shared ssh2 connection (the terminal
// host opens the shell channel; its questions come as ssh-prompt events).
// pty:kill times, so a pane closed while its ssh terminal was being created
// ends it (the kill reached the host before the terminal existed).
const paneKills = new Map() // id -> time

async function createSshPane(opts, target, spec, shell, startedAt, timing = null) {
  const t0 = timing ? timing.t0 : Date.now()
  let mark = timing ? timing.mark : t0
  const steps = timing ? timing.steps : []
  const step = (name) => {
    const at = Date.now()
    steps.push([name, at - mark])
    mark = at
  }
  const { id, cols = 80, rows = 24 } = opts
  let remotePath = null
  if (opts.remotePath) {
    const checked = validateRemotePath(opts.remotePath)
    if (checked.error) return { ok: false, error: t('main.project.remotePathInvalid', 'This remote folder path is not valid. Use an absolute path like /home/user/project or ~/project.') }
    remotePath = checked.path
  }
  // Also voids an askpass launch still being prepared for this pane.
  sshAskpass.releasePane(id)
  const startDir = os.homedir()
  const teamSecret = newTeamSecret()
  // An agent Tessel starts here gets the team tools and its status like a
  // local one (src/main/remoteAgent/REMOTE_AGENTS.md); without them it still starts.
  const agent = await prepareRemoteAgent({ id, target, remotePath, agentId: opts.agentId, teamSecret })
  if (opts.agentId) step('remote agent setup')
  // A session that survives a lost connection (on unless the host turns it
  // off): a host without tmux gets Tessel's own copy first, when its
  // connection is signed in already (the pane waits TMUX_WAIT_MS at most). A
  // first terminal on a host not connected yet opens plain, and the copy
  // goes there in the background once this pane's connection is up, for the
  // next terminal (its "no tmux" line says so).
  const persistent = target.persistentSessions !== false
  const tmux = persistent ? await remoteTmux.forPane(target.id) : null
  if (persistent) step('tmux')
  if ((paneKills.get(id) || 0) >= startedAt) return { ok: false, cancelled: true, error: t('main.remote.launchCancelled', 'The terminal was closed before ssh started.') }
  const agentProvider = agent.remoteAgent ? agent.remoteAgent.provider : null
  const agentLaunchToken = agent.launchToken || null
  const agentStartedAt = Date.now()
  let res
  try {
    res = await host.request('create', {
      id,
      file: 'ssh',
      args: [],
      cwd: startDir,
      env: {},
      cols,
      rows,
      ssh: { ...sshRemote.terminalRequest(target, spec, remotePath, tmux), ...(agent.remoteAgent ? { remoteAgent: agent.remoteAgent } : {}) },
      meta: { shellId: shell.id, shellName: shell.name, backend: 'ssh', cwd: startDir, agentProvider, agentLaunchToken, agentStartedAt, agentCodexHome: null, teamSecret, remoteHostId: target.id }
    })
  } catch (err) {
    res = { ok: false, error: err.message }
  }
  step('terminal host')
  if (!res.ok) {
    log.error('pty', `failed to open an ssh terminal on ${target.id}: ${res.error}`)
    return { ok: false, error: t('main.error.launchShell', 'Failed to launch {{shell}}: {{error}}', { shell: target.label, error: res.error }) }
  }
  if ((paneKills.get(id) || 0) >= startedAt) {
    host.send('kill', { id })
    return { ok: false, cancelled: true, error: t('main.remote.launchCancelled', 'The terminal was closed before ssh started.') }
  }
  ptyInfo.set(id, { shellId: shell.id, shellName: shell.name, backend: 'ssh', pid: null, agentLaunchToken, agentCodexHome: null })
  setTeamSecret(id, teamSecret)
  // The agent's status follows its hooks from the start, as a local pane's
  // does (above): this path left it to the window's later attach, and the
  // hook events of two ssh2 panes sat in the spool unmatched for hours
  // (2026-11-06).
  if (agentProvider) {
    try { await agentStateStore.register({ paneId: id, provider: agentProvider, launchToken: agentLaunchToken, startedAt: agentStartedAt }) }
    catch { /* the window shows unknown until an observation can be read */ }
    step('register')
  }
  remoteHosts.paneStarted(id, target.id, { ssh2: true })
  // The host's shim and agents (its shared connection: no new question).
  void remoteAgentCheck.hostStarted(target.id)
  // Tessel's tmux, the same way, when the pane could not wait for it.
  if (tmux && tmux.reason === 'not-connected') void remoteTmux.ensure(target.id)
  liveShare?.noteSize(id, cols, rows)
  // A pane restarted in place: Live Share guests get its new screen.
  liveShare?.paneStarted(id)
  try {
    log.info('pane', paneOpenLine(`${agentProvider || 'shell'} ssh2`, id, Date.now() - t0, steps))
  } catch {
    /* only a log line */
  }
  return {
    ok: true,
    shell: { id: shell.id, name: shell.name },
    backend: 'ssh',
    windowsBuild: windowsBuildNumber(),
    pid: null,
    cwd: startDir,
    agentLaunchToken,
    agentStatusWarning: null,
    // Its agent has no Tessel tools there: said in the pane, with Retry.
    remoteToolsWarning: agent.toolsReason ? { host: String(target.label || target.id), reason: agent.toolsReason } : null,
    remoteHost: { id: target.id, label: target.label }
  }
}

// The re-attaches since this process started, for the startup line in the
// log (pty:reconcile): how many, how long the host took, how much was sent,
// the longest an answer waited for its agent state.
const attachStats = { count: 0, hostMs: 0, slowest: 0, chars: 0, sent: 0, firstAt: 0, lastAt: 0, registerWait: 0 }

// Re-attach to a terminal that kept running in the host (after a restart,
// crash or reload). Returns its recent output to replay.
// opts.probe: only whether it still runs (a restart waiting for the old
// terminal to be gone): nothing replayed, its output left as it flows.
ipcMain.handle('pty:attach', async (_evt, id, opts) => {
  if (liveShare?.isGuestPane(id)) return liveShare.guestAttach(id)
  const probe = !!(opts && opts.probe === true)
  let res
  let held = false
  const asked = Date.now()
  try {
    // Output queued here but not sent yet is in the snapshot already: dropped
    // the moment the answer is read, before the output that follows it in the
    // same read (that output comes after the snapshot and is kept).
    res = probe
      ? await host.request('attach', { id, scrollback: 0, maxChars: 1 })
      : await host.request('attach', { id, maxChars: PANE_HISTORY_CHARS }, undefined, (reply) => {
          if (!reply || !reply.ok) return
          pendingData.delete(id)
          holdData(id)
          held = true
        })
  } catch (err) {
    return { ok: false, error: err.message }
  }
  if (!res.ok) return { ok: false }
  try {
    return await attached(id, res, asked, probe)
  } finally {
    // Its answer goes to the window now; its output follows it.
    if (held) releaseData(id)
  }
})
// How long a re-attach answer waits for its agent state to be registered: its
// output is held meanwhile (registration queues behind the store's scans).
const ATTACH_REGISTER_WAIT_MS = 2000
async function attached(id, res, asked, probe = false) {
  const answered = Date.now()
  if (!probe) {
    attachStats.count++
    attachStats.hostMs += answered - asked
    attachStats.slowest = Math.max(attachStats.slowest, answered - asked)
    attachStats.firstAt = attachStats.firstAt || asked
    attachStats.lastAt = answered
  }
  ptyInfo.set(id, { shellId: res.shellId, shellName: res.shellName, backend: res.backend, pid: res.pid, agentLaunchToken: res.agentLaunchToken, agentCodexHome: typeof res.agentCodexHome === 'string' ? res.agentCodexHome : null })
  // Still running since before: its team secret comes back from the host.
  if (res.exited) revokeTeamSecret(id)
  else setTeamSecret(id, res.teamSecret)
  if (res.remoteHostId && !res.exited) remoteHosts.paneStarted(id, res.remoteHostId, { ssh2: res.backend === 'ssh' })
  if (res.agentProvider && res.agentLaunchToken && !res.exited) {
    // Not longer than ATTACH_REGISTER_WAIT_MS: it then goes on by itself.
    let waited = null
    const registering = Date.now()
    try {
      await Promise.race([
        agentStateStore.register({ paneId: id, provider: res.agentProvider, launchToken: res.agentLaunchToken, startedAt: res.agentStartedAt }),
        new Promise((resolve) => (waited = setTimeout(resolve, ATTACH_REGISTER_WAIT_MS)))
      ])
    } catch {
      /* renderer shows unknown until an observation can be read */
    } finally {
      clearTimeout(waited)
      if (!probe) attachStats.registerWait = Math.max(attachStats.registerWait, Date.now() - registering)
    }
  }
  return {
    ok: true,
    shell: { id: res.shellId, name: res.shellName },
    backend: res.backend,
    windowsBuild: windowsBuildNumber(),
    pid: res.pid,
    cwd: res.cwd,
    // Ended while its answer was held (its notice follows the answer).
    exited: !!res.exited || heldExits.has(id),
    exitCode: heldExits.has(id) ? heldExits.get(id).exitCode : res.exitCode,
    buffer: probe ? '' : replayOf(res.buffer),
    agentLaunchToken: res.agentLaunchToken || null,
    remoteHostId: res.remoteHostId || null
  }
}
// One line in the log once the window has restored its layout: when this
// process's steps were done (its code, the instance lock, the agent list, the
// window's page), when the terminal host answered, the re-attaches, and the
// IPC handlers that held this process longest since it started (ipcTiming.js).
function logStartupMain() {
  const sec = (ms) => `${(ms / 1000).toFixed(1)} s`
  const mb = (n) => `${(n / 1048576).toFixed(1)} MB`
  // A step's time since this process started ('?': not done yet).
  const at = (t) => (t ? sec(t - processStartedAt) : '?')
  const a = attachStats
  const attach = a.count
    ? `${a.count} terminal(s) re-attached in ${sec(a.lastAt - a.firstAt)}, the first asked at ${at(a.firstAt)} (host ${Math.round(a.hostMs / a.count)} ms each on average, slowest ${a.slowest} ms; agent states waited for up to ${a.registerWait} ms; ${mb(a.chars)} of screens, ${mb(a.sent)} sent to the window)`
    : 'no terminal re-attached'
  const steps = `main code loaded at ${at(mainCodeLoadedAt)}, running at ${at(runningAt)} (instance lock, app ready), agent list at ${at(agentListReadyAt)}, page loaded at ${at(pageLoadedAt)}`
  const connected = hostConnectedAt ? `terminal host connected ${sec(hostConnectedAt - processStartedAt)} after start` : 'terminal host not connected'
  log.info('app', `startup: ${steps}; ${connected}; ${attach}; window restored ${sec(Date.now() - processStartedAt)} after start; IPC that held this process longest: ${ipcTiming.busiest(6) || 'none'}`)
}
// What the window keeps of a pane's output (ptyStore.js), so no more is sent:
// an older terminal host sends its whole history. Cut at a line start (never
// inside an escape sequence), so the window does not cut it again.
function replayOf(buffer) {
  const text = typeof buffer === 'string' ? buffer : ''
  const kept = trimBuffer(text, PANE_HISTORY_CHARS)
  attachStats.chars += text.length
  attachStats.sent += kept.length
  return kept
}

// After the interface restores its panes: close host terminals no pane uses.
let startupLogged = false
ipcMain.handle('pty:reconcile', async (_evt, liveIds = []) => {
  // The window restored its layout: this process's side of the start, once.
  if (!startupLogged) {
    startupLogged = true
    logStartupMain()
    // Also what waits for the window: it is the one who hears of a newer copy.
    settingsSync.start({ applied: !!(importApplied && importApplied.applied && importApplied.applied.length) })
  }
  let hello
  try {
    hello = await host.ensure()
  } catch {
    return 0
  }
  const keep = new Set(liveIds)
  let closed = 0
  // Every terminal the host really runs (an older host cannot tell: then
  // those known at connection, then those this app attached or created).
  let list = null
  try {
    const res = await host.request('list', {}, 3000)
    if (res && res.ok && Array.isArray(res.ids)) list = res.ids
  } catch {
    list = null
  }
  if (!list) list = hello && hello.ptys ? hello.ptys.map((p) => p.id) : [...ptyInfo.keys()]
  for (const id of list) {
    if (!keep.has(id)) {
      host.send('kill', { id })
      ptyInfo.delete(id)
      revokeTeamSecret(id)
      closed++
    }
  }
  if (closed) log.info('pty', `closed ${closed} terminal(s) no pane was using`)
  return closed
})

// A Live Share guest's pane (liveShare.js): typing goes to the host's
// terminal; its size follows the host's window, never this one.
ipcMain.on('pty:write', (_evt, { id, data }) => {
  if (liveShare?.isGuestPane(id)) return liveShare.guestWrite(id, data)
  host.send('write', { id, data })
})

// Reset Terminal: the host clears the modes in its own copy of the screen (an
// older host ignores the unknown op; the pane still resets itself).
ipcMain.on('pty:resetModes', (_evt, { id } = {}) => {
  if (liveShare?.isGuestPane(id)) return
  host.send('resetModes', { id })
})

ipcMain.on('pty:resize', (_evt, { id, cols, rows }) => {
  if (liveShare?.isGuestPane(id)) return
  if (cols > 0 && rows > 0) {
    host.send('resize', { id, cols, rows })
    liveShare?.noteSize(id, cols, rows)
  }
})

ipcMain.on('pty:kill', (_evt, { id }) => {
  // Closes it on the host, for everyone (nothing of this computer to end).
  if (liveShare?.isGuestPane(id)) return liveShare.guestKill(id)
  paneKills.set(id, Date.now())
  if (paneKills.size > 500) paneKills.delete(paneKills.keys().next().value)
  remoteHosts.paneClosing(id)
  // Also voids a launch still being prepared for it.
  sshAskpass.releasePane(id)
  host.send('kill', { id })
  ptyInfo.delete(id)
  revokeTeamSecret(id)
  agentTerminal.forgetPane(id)
  liveShare?.forgetPane(id)
})

// Settings > General, "Confirm before closing running terminals": is a
// program running under this terminal's shell? -> { running, names }, or
// { unknown: true } when it can't tell (the renderer then asks).
ipcMain.handle('pty:runningWork', async (_evt, id) => {
  if (!((typeof id === 'string' && id) || Number.isInteger(id))) return { unknown: true }
  // The host's terminal (Live Share): nothing of this computer runs there.
  if (liveShare?.isGuestPane(id)) return { running: false, names: [] }
  let pid = ptyInfo.get(id)?.pid
  if (!pid) {
    const a = await host.request('attach', { id }, 3000).catch(() => null)
    if (a && a.ok && a.exited) return { running: false, names: [] }
    pid = a && a.ok ? a.pid : null
  }
  if (!Number.isInteger(pid) || pid <= 0) return { unknown: true }
  const procs = await listProcessNames()
  if (!procs) return { unknown: true }
  if (!procs.some((p) => p.pid === pid)) return { running: false, names: [] }
  const names = runningWork(procs, pid)
  return { running: names.length > 0, names: [...new Set(names)].slice(0, 5) }
})

// Stop these terminals and wait for the real end of each one's processes
// (shell and everything under it), not just the host forgetting it: an
// agent update retries an install only once they released their files.
// See processTree.js for why the host's word is not enough.
// -> { ok: true } or { ok: false, stuck: [ids still running something] }
ipcMain.handle('pty:stopAndWait', async (_evt, { ids = [], timeoutMs = 15000 } = {}) => {
  // A Live Share guest's panes are the host's terminals: not stopped from here.
  const list = (Array.isArray(ids) ? ids : []).filter((id) => ((typeof id === 'string' && id) || Number.isInteger(id)) && !liveShare?.isGuestPane(id))
  const roots = {} // id -> shell pid
  for (const id of list) {
    let pid = ptyInfo.get(id)?.pid
    if (!pid) {
      const a = await host.request('attach', { id }, 5000).catch(() => null)
      pid = a && a.ok && !a.exited ? a.pid : null
    }
    if (Number.isInteger(pid) && pid > 0) roots[id] = pid
  }
  // Recorded before the stop: once the shell is gone, what it started can
  // no longer be traced back to it.
  const procs = Object.keys(roots).length ? await listProcesses() : []
  const trees = {}
  for (const [id, pid] of Object.entries(roots)) {
    trees[id] = procs ? treeOf(procs, [{ pid }]) : [{ pid, created: null }]
    if (!trees[id].length) delete trees[id] // already ended
  }
  for (const id of list) {
    host.send('kill', { id })
    ptyInfo.delete(id)
    revokeTeamSecret(id)
  }
  const res = await waitForExit({
    entries: Object.values(trees).flat(),
    // Still there after the host's own force-kill (1.5 s): what was left
    // under the shell (an agent that outlived it) is ended too.
    force: (left) => killPids(left),
    timeoutMs: Math.min(Math.max(Number(timeoutMs) || 15000, 1000), 60000)
  })
  if (res.ok) return { ok: true }
  const left = new Set(res.left.map((e) => e.pid))
  const stuck = Object.keys(trees).filter((id) => trees[id].some((e) => left.has(e.pid)))
  log.warn('pty', `terminal(s) ${Object.keys(trees).join(', ')} did not end: pid(s) ${[...left].join(', ')} still run`)
  // Only a process started under them since the stop is left: still theirs.
  return { ok: false, stuck: stuck.length ? stuck : Object.keys(trees) }
})

// Recent output saved when you close the app, shown again when panes reopen.
function scrollbackFile() {
  return join(app.getPath('userData'), 'scrollback.json')
}

ipcMain.handle('scrollback:load', () => {
  try {
    const data = JSON.parse(fs.readFileSync(scrollbackFile(), 'utf8'))
    fs.unlinkSync(scrollbackFile())
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
})

// Closing the app on purpose: save each terminal's recent output, then stop
// the host and its terminals. (A crash or a dev restart skips this, so the
// terminals keep running and the app re-attaches.)
let quitting = false
let shutdownDone = false
// What is kept of each terminal: its last 64 KB, from at most 1000 rows of
// history (about 650 rows of agent output fill 64 KB).
const SAVED_CHARS = 64 * 1024
const SAVED_ROWS = 1000
// Save every terminal's recent output for the next start.
async function saveScrollback() {
  try {
    // No host running (it stopped or crashed): nothing to save, and starting
    // an empty one would replace the output saved before.
    if (!(await host.connectIfRunning())) return
    // Only what is kept: the host serializes that much, not each terminal's
    // whole history (outputSave.js). An older host sends it all: cut here too.
    const res = await host.request('dump', { scrollback: SAVED_ROWS, maxChars: SAVED_CHARS }, 4000)
    const keep = {}
    for (const [id, text] of Object.entries(res.buffers || {})) {
      keep[id] = String(text).slice(-SAVED_CHARS)
    }
    if (!Object.keys(keep).length && fs.existsSync(scrollbackFile())) return
    const tmp = scrollbackFile() + '.tmp'
    fs.writeFileSync(tmp, JSON.stringify(keep))
    fs.renameSync(tmp, scrollbackFile())
  } catch (err) {
    log.warn('pty', `could not save terminal output: ${err.message}`)
  }
}

// Is the window on screen (shown, not minimized)?
function windowShown() {
  return !!mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized()
}
ipcMain.handle('window:shown', () => windowShown())

// Also every 30 s, and when Windows signs out or shuts down, so a reboot or
// power loss still leaves recent output to show next time.
setInterval(() => {
  if (host.connected && !quitting) saveScrollback()
}, 30000).unref()
app.on('session-end', () => {
  closeGuard.sessionEnding()
  log.info('app', 'Windows is signing out or shutting down: saving terminal output')
  saveScrollback()
})

async function shutdownTerminals({ keepShare = false } = {}) {
  quitting = true
  // Terminal output first: ending the sharing can wait on PowerShell (up to
  // 3 s, for a tunnel taken back after a restart).
  await saveScrollback()
  // Ends the sharing (guests told, cloudflared killed) or the joined session;
  // an update's restart keeps them for the next Tessel (liveShare.js).
  if (keepShare) liveShare?.suspend()
  else liveShare?.stopAll()
  // Only a host that runs is asked to stop (asking would start a new one).
  if (!(await host.connectIfRunning())) return
  try {
    await host.request('shutdown', {}, 4000)
  } catch {
    /* host already gone */
  }
}

// --- Updates (see updater.js) --------------------------------------------------
// Installing closes the app the same way as closing it on purpose (layout and
// terminal output saved, terminal host stopped so the installer can replace
// its files), and leaves a note so the next start can say what changed.
function updateNoteFile() {
  return join(app.getPath('userData'), 'update-installed.json')
}

// Told once a day that this copy was opened (installCount.js): the installed app only.
const installCount = createInstallCount({
  dir: app.getPath('userData'),
  version: app.getVersion(),
  available: app.isPackaged && process.platform === 'win32' && !process.env.TESSEL_USER_DATA,
  log: (text) => log.warn('update', text)
})
const updater = createUpdater({
  log,
  send,
  beforeInstall: async (version) => {
    fs.writeFileSync(updateNoteFile(), JSON.stringify({ from: app.getVersion(), to: version }))
    // Installing: the window closes without asking (the user chose to install).
    appQuitting = true
    // The chat agents too: before-quit skips its shutdown after this one.
    await Promise.allSettled([shutdownTerminals({ keepShare: true }), chatSessions.closeAll({ kill: true }), browserGuests.leaveAllPages()])
    shutdownDone = true
  },
  // The installer never started: back to a normal running app (the
  // terminals start again as panes restart or reattach).
  onInstallFailed: () => {
    liveShare?.unsuspend()
    shutdownDone = false
    quitting = false
    appQuitting = false
    try {
      fs.rmSync(updateNoteFile(), { force: true })
    } catch {
      // no note
    }
  }
})

// A development copy follows the repository: it says when GitHub has newer builds
// (devUpdate.js). Not run by an installed Tessel, which has the updater above.
const devUpdate = createDevUpdate({ root: app.getAppPath(), packaged: app.isPackaged, send, log })
const fromMainWindow = (event) => mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents
ipcMain.handle('devUpdate:status', (event) => (fromMainWindow(event) ? devUpdate.status : { state: 'disabled' }))
ipcMain.handle('devUpdate:check', (event) => (fromMainWindow(event) ? devUpdate.check() : { state: 'disabled' }))
ipcMain.handle('devUpdate:restartNeeded', (event) => (fromMainWindow(event) ? devUpdate.restartNeeded() : { needed: false, count: 0, files: [] }))
// "Restart now": the next Tessel starts after this one is gone. Like a crash or a
// Ctrl+C it skips the closing steps (the window saved its layout first), so the
// terminal host and every terminal, SSH session and agent in it keep running and
// the new window reattaches to them.
ipcMain.handle('devUpdate:restart', (event) => {
  if (!fromMainWindow(event) || app.isPackaged) return { ok: false, reason: 'refused' }
  const root = app.getAppPath()
  if (!fs.existsSync(join(root, 'launch.mjs'))) return { ok: false, reason: 'no-launcher' }
  try {
    // Let go of the instance lock now: the next Tessel (which may apply an import before
    // reading anything) must not find it held by a process that is only closing.
    app.releaseSingleInstanceLock()
    const cmd = devRestartCommand({ root, pid: process.pid })
    const child = spawn(cmd.file, cmd.args, cmd.options)
    child.on('error', (err) => log.warn('dev-update', `restart: the new Tessel did not start: ${err.message}`)) // i18n-ignore
    child.unref()
  } catch (err) {
    log.warn('dev-update', `restart failed: ${err.message}`) // i18n-ignore
    return { ok: false, reason: 'spawn' }
  }
  log.info('dev-update', 'restarting on the user\'s request: the next Tessel starts when this one is gone') // i18n-ignore
  // The browser's pages first (browserGuest.js leavePages): this exit skips their leaving.
  const left = browserGuests.leaveAllPages()
  setTimeout(() => left.finally(() => app.exit(0)), 700)
  return { ok: true }
})
// --- Export / import of the settings (settingsBackup.js) ---------------------
// The file dialogs are Electron's; the window only gets what the file holds, never a
// path it chose. An import is checked here, kept in memory under a token, and staged
// when the window confirms: it is put in place at the next start.
let backupInspected = null // { token, files }
ipcMain.handle('backup:export', async (event, { categories } = {}) => {
  if (!fromMainWindow(event)) return { ok: false, code: 'refused' }
  try {
    const built = await buildId.get().catch(() => null)
    const { bundle, included, missing } = buildBackup({ dir: app.getPath('userData'), categories, appVersion: app.getVersion(), build: formatBuild(built) })
    if (!included.length) return { ok: false, code: 'empty' }
    const res = await dialog.showSaveDialog(mainWindow, {
      title: t('main.backup.exportTitle', 'Save Tessel settings'),
      defaultPath: join(app.getPath('documents'), `tessel-settings-${new Date().toISOString().slice(0, 10)}.json`),
      filters: [{ name: t('main.backup.filter', 'Tessel settings'), extensions: ['json'] }]
    })
    if (res.canceled || !res.filePath) return { ok: false, code: 'cancelled' }
    writeFileAtomic(res.filePath, JSON.stringify(bundle))
    log.info('backup', `settings exported: ${included.map((c) => c.id).join(', ')}`) // i18n-ignore
    return { ok: true, path: res.filePath, included, missing }
  } catch (err) {
    log.warn('backup', `export failed: ${err.code || err.message}`) // i18n-ignore
    return { ok: false, code: err.code === 'too-big' ? 'too-big' : 'failed' }
  }
})
ipcMain.handle('backup:inspect', async (event) => {
  if (!fromMainWindow(event)) return { ok: false, code: 'refused' }
  try {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: t('main.backup.importTitle', 'Choose a Tessel settings file'),
      properties: ['openFile'],
      filters: [{ name: t('main.backup.filter', 'Tessel settings'), extensions: ['json'] }]
    })
    if (res.canceled || !res.filePaths.length) return { ok: false, code: 'cancelled' }
    const st = fs.statSync(res.filePaths[0])
    if (!st.isFile() || st.size > 150 * 1024 * 1024) return { ok: false, code: 'too-big' }
    const { files, summary } = inspectBackup(fs.readFileSync(res.filePaths[0], 'utf8'))
    backupInspected = { token: crypto.randomUUID(), files }
    // What was read is not kept for long if nothing is restored.
    const mine = backupInspected
    setTimeout(() => {
      if (backupInspected === mine) backupInspected = null
    }, 10 * 60 * 1000).unref()
    return { ok: true, token: backupInspected.token, summary }
  } catch (err) {
    backupInspected = null
    return { ok: false, code: err.code || 'failed' }
  }
})
ipcMain.handle('backup:apply', (event, { token, categories } = {}) => {
  if (!fromMainWindow(event)) return { ok: false, code: 'refused' }
  if (!backupInspected || typeof token !== 'string' || token !== backupInspected.token) return { ok: false, code: 'failed' }
  try {
    const r = stageImport({ dir: app.getPath('userData'), files: backupInspected.files, categories })
    backupInspected = null
    log.info('backup', `settings import staged: ${r.categories.join(', ')} (${r.count} file(s)), applied at the next start`) // i18n-ignore
    return { ok: true, count: r.count }
  } catch (err) {
    return { ok: false, code: err.code || 'failed' }
  }
})
ipcMain.handle('devUpdate:apply', (event) => (fromMainWindow(event) ? devUpdate.apply() : { ok: false, reason: 'refused' }))
ipcMain.handle('installCount:view', () => installCount.view())
ipcMain.handle('installCount:told', (event) => (fromMainWindow(event) ? installCount.told() : installCount.view()))
ipcMain.handle('installCount:set', (event, on) => (fromMainWindow(event) ? installCount.set(on) : installCount.view()))
ipcMain.handle('update:status', () => updater.status)
ipcMain.handle('update:check', () => updater.check())
ipcMain.handle('update:install', () => updater.install())
ipcMain.on('window:theme', (event, theme) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return
  if (typeof theme !== 'string') return
  windowTheme = theme.slice(0, 64)
  // See-through window: the buttons' strip stays clear, the page's own bar shows under it.
  mainWindow.setTitleBarOverlay({ ...titleBarColors(theme), ...(windowGlass ? { color: '#00000000' } : {}), height: 39 })
})
// After an update: { from, to } once, on the first start of the new version.
ipcMain.handle('update:justInstalled', () => {
  try {
    const note = JSON.parse(fs.readFileSync(updateNoteFile(), 'utf8'))
    fs.unlinkSync(updateNoteFile())
    return note && note.to === app.getVersion() ? note : null
  } catch {
    return null
  }
})

// Every webContents Electron creates (the window, the built-in browser's
// pages, the PDF viewer, DevTools): only Tessel's window may hold <webview>
// pages (browserGuest.js then checks which), and no page opens a window. The
// window and the browser's pages set their own window rule after this one,
// which replaces it (setWindowOpenHandler keeps the last handler).
app.on('web-contents-created', (_event, contents) => {
  contents.on('will-attach-webview', (event) => {
    if (!mainWindow || mainWindow.isDestroyed() || contents !== mainWindow.webContents) event.preventDefault()
  })
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
})

// ---------------------------------------------------------------------------
// Window
// ---------------------------------------------------------------------------
// The see-through window (Settings > Accessories, "Transparent window"): created
// transparent when it was asked for, so the pin's slider can fade its
// backgrounds while the text keeps all its opacity (setOpacity fades
// everything). Windows only makes a window transparent at its creation: a
// change takes effect at the next start.
function glassFile() {
  return join(app.getPath('userData'), 'window-glass.json')
}
function glassAsked() {
  try {
    return JSON.parse(fs.readFileSync(glassFile(), 'utf8')).on === true
  } catch {
    return false
  }
}
let windowGlass = false
const WINDOW_SIZE = { width: 1280, height: 800 }
function createWindow() {
  windowGlass = glassAsked()
  mainWindow = new BrowserWindow({
    ...WINDOW_SIZE,
    minWidth: 640,
    minHeight: 400,
    // See-through: nothing painted under the page, whose backgrounds fade.
    backgroundColor: windowGlass ? '#00000000' : '#101216',
    ...(windowGlass ? { transparent: true } : {}),
    title: 'Tessel',
    autoHideMenuBar: true,
    // Merge the title bar and our toolbar into one unified bar: hide the native
    // frame but overlay the Windows min/max/close buttons on top of our bar.
    // Taskbar/window icon. The installed app also gets it from the .exe; in dev
    // this replaces the default Electron icon.
    ...(fs.existsSync(appIconPath()) ? { icon: appIconPath() } : {}),
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: windowGlass ? '#00000000' : '#101216',
      symbolColor: '#d6d9df',
      height: 39
    },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // Lets the window mark itself as the dev build, and as see-through.
      additionalArguments: [...(app.isPackaged ? [] : ['--tessel-dev']), ...(windowGlass ? ['--tessel-glass'] : [])],
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      // The built-in browser's pages (<webview>): each one is checked and
      // locked down when it attaches (browserGuest.js).
      webviewTag: true,
      // A page's full screen (a video's) covers this window; the window
      // itself stays as it is (Electron would put it in full screen too).
      disableHtmlFullscreenWindowResize: true,
      // Tessel works while minimized or behind other windows: agents message
      // each other, get reminders, the board and the team map stay current.
      // Chromium's background throttling slowed its timers to about once a
      // minute after 5 minutes hidden, so a minimized window stopped the team
      // loop and agents were told their team was gone (2026-09-28).
      backgroundThrottling: false
    }
  })

  // Dev build: point the taskbar button at our icon explicitly.
  if (process.platform === 'win32' && !app.isPackaged && fs.existsSync(appIconPath())) {
    mainWindow.setAppDetails({
      appId: APP_ID,
      appIconPath: appIconPath(),
      appIconIndex: 0,
      relaunchDisplayName: 'Tessel (dev)'
    })
  }
  // Never open pages inside the app window: send them to the system browser
  // (OAuth sign-in, e.g. Gemini or Claude, only works there).
  // A web page a link of the window opens (a target="_blank" link in rendered
  // text) goes to the window's link router once it said it is there
  // (links:ready): it opens where every link does (Settings > Browser, the
  // built-in browser by default). Before that, and a mail address, the system's.
  windowLinksRouted = false
  mainWindow.webContents.on('did-navigate', () => {
    windowLinksRouted = false
  })
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (windowLinksRouted && /^https?:/i.test(url) && isSafeExternal(url)) mainWindow.webContents.send('links:open', url)
    else if (isSafeExternal(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  // The dev window's own server (electron.vite.config.mjs: 127.0.0.1, a port
  // checked free), never another program's on "localhost".
  // Only the dev build reads ELECTRON_RENDERER_URL: an installed Tessel always
  // loads its own page (a variable left in the environment, inherited from a
  // dev Tessel or set by anything else, made it load that address instead,
  // with the window's full rights).
  const devRendererUrl = !app.isPackaged && process.env.ELECTRON_RENDERER_URL ? process.env.ELECTRON_RENDERER_URL : null
  const devOrigin = (() => {
    try {
      return devRendererUrl ? new URL(devRendererUrl).origin : null
    } catch {
      return null
    }
  })()
  const isDevServerPage = (url) => {
    try {
      return !!devOrigin && new URL(url).origin === devOrigin
    } catch {
      return false
    }
  }
  mainWindow.webContents.on('will-navigate', (event, url) => {
    // The dev server's page only in the dev build (the installed app never
    // loads a page from the network: another local program could use that
    // port), at the exact address electron-vite started it on.
    if (url !== mainWindow.webContents.getURL() && !(!app.isPackaged && isDevServerPage(url))) {
      event.preventDefault()
      if (isSafeExternal(url)) shell.openExternal(url)
    }
  })
  // A link followed inside the HTML preview's frame: other pages of the site
  // load there; any other address never does, and nothing opens by itself (a
  // page could otherwise open tabs or the mail program in a loop): the
  // preview's bar says a link was held back and offers to open it. A frame
  // inside the page's own frames is stopped without a word.
  mainWindow.webContents.on('will-frame-navigate', (event) => {
    if (event.isMainFrame) return
    const url = event.url
    if (previewServer.isPreviewUrl(url) || /^(about:|data:|blob:)/i.test(url)) return
    event.preventDefault()
    const direct = event.frame && event.frame.parent === mainWindow.webContents.mainFrame
    if (direct && /^https?:/i.test(url) && isSafeExternal(url)) mainWindow.webContents.send('preview:blocked', { url })
  })
  // Permissions (camera, microphone, location, notifications...) for the
  // window's own page only (as before: granted); never for a frame inside it
  // (the HTML preview's page, or a frame of that page: srcdoc, data, blob).
  const isOwnPage = (url) => {
    try {
      const a = new URL(url)
      const own = new URL(mainWindow.webContents.getURL())
      return a.protocol === own.protocol && a.host === own.host
    } catch {
      return false
    }
  }
  // (No address given: as before, granted; only a foreign one is refused.)
  const foreignPage = (url) => !!url && !isOwnPage(url)
  mainWindow.webContents.session.setPermissionRequestHandler((_wc, _permission, callback, details) => callback(!foreignPage(details && details.requestingUrl)))
  mainWindow.webContents.session.setPermissionCheckHandler((_wc, _permission, requestingOrigin) => !foreignPage(requestingOrigin))
  browserGuests.attachToWindow(mainWindow)
  mainWindow.maximize()
  // Windows' snap layouts, which a transparent window is made without.
  if (windowGlass) {
    snapFrame.start()
    snapFrame.follow(mainWindow)
  }

  const win = mainWindow
  // The window's page, at start and when it is reloaded after a crash.
  const loadPage = () =>
    devRendererUrl ? win.loadURL(devRendererUrl) : win.loadFile(join(__dirname, '../renderer/index.html'))
  // Still loading after a minute: said in the log (on 2026-10-13 the window
  // waited 28 minutes on the dev server, blank, and nothing said so).
  const slowLoad = setTimeout(
    () => log.warn('window', `the page is still loading after 60 s (${devRendererUrl || 'renderer/index.html'})`),
    60000
  )
  loadPage().catch((err) => log.error('window', `the page did not load: ${err.message}`)).finally(() => clearTimeout(slowLoad))
  // Its listeners are there: what the terminal host said for it goes now.
  win.webContents.on('did-finish-load', pageDidLoad)
  // Click-through (the pinned window's toggle) ends with the page that asked
  // for it: a page loading again or gone never leaves the window unclickable.
  // Only the page itself: did-start-loading also came for a frame in it (an
  // HTML preview), which ended the mode while its button still said on.
  win.webContents.on('did-start-navigation', (details) => {
    if (!details || !details.isMainFrame || details.isSameDocument) return
    if (!win.isDestroyed()) win.setIgnoreMouseEvents(false)
    setClickThroughKeys(false)
  })
  win.webContents.on('render-process-gone', () => {
    if (!win.isDestroyed()) win.setIgnoreMouseEvents(false)
    setClickThroughKeys(false)
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logCrashContext(`renderer gone: reason=${details.reason} exitCode=${details.exitCode}`)
  })
  // A crashed page reloads on its own (rendererRecovery.js): the terminals
  // live in the terminal host, which a reload never touches, and the page
  // re-attaches them as it restores the layout. A crash loop or a PC out of
  // memory asks (Reload / Quit) instead. The native box: it needs no new page
  // process, which may be what failed.
  installRendererRecovery({
    win,
    loadPage,
    isQuitting: () => appQuitting || shutdownDone,
    showMessageBox: (parent, opts) => (parent.isDestroyed() ? dialog.showMessageBox(opts) : dialog.showMessageBox(parent, opts)),
    quit: () => app.quit(),
    log
  })

  mainWindow.webContents.on('responsive', () => {
    closeGuard.setUnresponsive(false)
    log.info('window', 'responsive again')
  })
  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) =>
    log.error('window', `failed to load ${url}: ${desc} (${code})`)
  )
  mainWindow.webContents.on('unresponsive', () => {
    closeGuard.setUnresponsive(true)
    logCrashContext('renderer unresponsive')
  })

  mainWindow.on('focus', () => {
    if (mainWindow) mainWindow.flashFrame(false)
  })
  // Minimized or hidden: told to the window. With background throttling off
  // (above), its page stays "visible" and keeps drawing at 60 frames a
  // second while minimized; the page uses this to pause what nobody sees
  // (windowVisibility.js), as Orca's window does with its visibility.
  for (const name of ['minimize', 'restore', 'hide', 'show']) mainWindow.on(name, () => send('window:shown', windowShown()))
  // The window asks before it closes (unsaved editor files, running agents
  // and terminals; see closeGuard.js). Never while the app is quitting (an
  // update asked already), Windows shuts down, or the page cannot answer.
  mainWindow.on('close', (event) => closeGuard.onClose(event, mainWindow))
  // Windows asks whether it may end the session: never refused (no
  // preventDefault), and the window then closes without asking.
  mainWindow.on('query-session-end', () => closeGuard.sessionEnding())
  mainWindow.on('session-end', () => closeGuard.sessionEnding())
  // A new page (reload) or a crashed one: a question it got is dropped.
  mainWindow.webContents.on('did-start-navigation', (details) => {
    if (details && details.isMainFrame && !details.isSameDocument) {
      closeGuard.pageGone()
      // A reloading page starts no run until it says it is ready again.
      automations.setWindowReady(false)
      cliBridge.windowGone()
    }
  })
  mainWindow.webContents.on('render-process-gone', () => {
    closeGuard.pageGone()
    automations.setWindowReady(false)
    cliBridge.windowGone()
  })
  // Pinned and Alt+Tab'd away: back on top once the other window has come in
  // front (pinGuardTick; the guard does the rest).
  mainWindow.on('blur', () => setTimeout(pinGuardTick, 150))
  mainWindow.on('closed', () => {
    guardPin(false)
    setClickThroughKeys(false)
    mainWindow = null
    automations.setWindowReady(false)
    cliBridge.windowGone()
  })
}

// Windows takes a taskbar button's icon from the Start menu shortcut that owns
// the app's taskbar id. In dev, Electron creates one itself ("Electron.lnk",
// with Electron's icon) the first time a notification is shown, and then the
// taskbar shows Electron's logo whatever the window's icon is. So the dev
// build keeps its own shortcut with our icon, and removes Electron's only when
// it carries our id (other Electron apps are left alone).
function ensureDevShortcut() {
  if (process.platform !== 'win32' || app.isPackaged) return false
  const icon = appIconPath()
  if (!fs.existsSync(icon)) return false
  const programs = join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')
  const details = {
    target: process.execPath,
    args: `"${app.getAppPath()}"`,
    cwd: app.getAppPath(),
    icon,
    iconIndex: 0,
    appUserModelId: APP_ID,
    description: 'Tessel (development build)'
  }
  let repaired = false
  const write = (file) => {
    try {
      shell.writeShortcutLink(file, fs.existsSync(file) ? 'replace' : 'create', details)
    } catch (err) {
      log.warn('app', `dev shortcut ${file} failed: ${err.message}`)
    }
  }
  write(join(programs, 'Tessel (dev).lnk'))
  // Left over from before the rename to Tessel.
  try {
    fs.rmSync(join(programs, 'Shell Panels (dev).lnk'), { force: true })
  } catch {
    /* best-effort */
  }
  // Electron (re)creates "Electron.lnk" with Electron's icon and our id each
  // time a notification is shown and the file is missing. Deleting it only
  // lasts until the next notification, so keep it, with our icon instead.
  const electronLnk = join(programs, 'Electron.lnk')
  try {
    if (fs.existsSync(electronLnk)) {
      const link = shell.readShortcutLink(electronLnk)
      const ours = String(link.appUserModelId || '').startsWith('com.jeanclaudetrottier.tessel')
      if (ours && link.icon !== icon) {
        write(electronLnk)
        repaired = true
      }
    } else {
      write(electronLnk)
    }
  } catch {
    /* unreadable: leave it */
  }
  if (repaired) {
    log.info('app', 'repaired the dev taskbar shortcut icon (Electron had reset it)')
    // Ask Windows to refresh its icon cache so the taskbar picks it up.
    try {
      spawn(join(process.env.WINDIR || 'C:\\Windows', 'System32', 'ie4uinit.exe'), ['-show'], {
        windowsHide: true,
        stdio: 'ignore'
      }).on('error', () => {})
    } catch {
      /* best-effort */
    }
  }
  return repaired
}

// --- The tessel command (Settings > General > Tessel CLI) ---------------------------
// cliServer.js: the pipe (current user only, served by the askpass helper), its
// token and the checks; cliBridge.js: what the window answers; cliInstall.js:
// tessel.cmd and the user PATH. What the command can do is listed in cliServer.js.
// The command's files with a secret (token, runtime file): this user only,
// with a Medium integrity label that refuses reads from low-integrity
// processes too (the helper's --protect mode; icacls as a fallback).
function restrictToUser(file) {
  if (process.platform !== 'win32') return
  const helper = askpassExePath(__dirname)
  const icacls = () =>
    execFile(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'icacls.exe'), [file, '/inheritance:r', '/grant:r', `${os.userInfo().username}:F`], { windowsHide: true, timeout: 15000 }, (err) => {
      if (err) log.warn('cli', `icacls: ${err.message}`)
    })
  if (!helper) return icacls()
  execFile(helper, ['--protect', file], { windowsHide: true, timeout: 15000, env: { SystemRoot: process.env.SystemRoot || 'C:\\Windows' } }, (err) => {
    if (!err) return
    log.warn('cli', `protect: ${err.code || err.message}`)
    icacls()
  })
}
const cliBridge = createCliBridge({ send })
ipcMain.handle('cli:ready', (event) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false
  cliBridge.setReady(true)
  return true
})
ipcMain.handle('cli:reply', (event, msg) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false
  return cliBridge.reply(msg)
})
function cliFocusWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) throw new CliError('no_window', t('main.cli.noWindow', 'Tessel’s window is not open.'))
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  // Windows keeps a background program from taking the focus: on top for a
  // moment brings the window to the front all the same. A window pinned on
  // top (the toolbar's pin) stays pinned.
  const pinned = mainWindow.isAlwaysOnTop()
  mainWindow.setAlwaysOnTop(true, pinned ? PIN_LEVEL : 'floating')
  mainWindow.focus()
  if (!pinned) mainWindow.setAlwaysOnTop(false)
}
// The pin, against windows that push it down: Alt+Tab to a game that makes
// itself topmost (full screen or borderless), another window put on top.
// While pinned, Tessel takes its place on top again when such a window covers
// it (pinWatch.js), without taking the focus (setAlwaysOnTop does not
// activate), so the window in front keeps the keyboard. Not over anything
// else: the screenshot tool, another program's menu. Where that helper does
// not run, right after losing the focus and then every PIN_GUARD_MS.
const PIN_LEVEL = 'screen-saver'
const PIN_GUARD_MS = 1500
let pinGuard = null
// Tessel's window for the helpers: Windows' number for it.
function mainWindowId() {
  const handle = mainWindow.getNativeWindowHandle()
  return handle.length >= 8 ? handle.readBigUInt64LE().toString() : String(handle.readUInt32LE())
}
const windowHelperLog = (level, text) => (level === 'warn' ? log.warn('window', text) : log.info('window', text))
const pinWatch = createPinWatch({ spawn, windowId: mainWindowId, onUnder: () => pinBackOnTop(), log: windowHelperLog })
// The see-through window's sizing frame, for Windows' snap layouts (createWindow).
const snapFrame = createSnapFrame({ spawn, windowId: mainWindowId, size: WINDOW_SIZE, log: windowHelperLog })
function pinGuardTick() {
  return pinWatch.ready() ? false : pinBackOnTop()
}
// Off then on: at the same level again, Windows left it under another window
// kept on top (tried; moveTop too). It is not moved, resized or activated.
function pinBackOnTop() {
  if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isAlwaysOnTop()) return false
  if (mainWindow.isMinimized() || !mainWindow.isVisible() || mainWindow.isFocused()) return false
  // One of Tessel's own windows is used (a PDF): never put over it.
  if (BrowserWindow.getFocusedWindow()) return false
  mainWindow.setAlwaysOnTop(false)
  mainWindow.setAlwaysOnTop(true, PIN_LEVEL)
  return true
}
// A separate window of Tessel's is pinned as the main one is.
function pinWith(win) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isAlwaysOnTop()) win.setAlwaysOnTop(true, PIN_LEVEL)
  else win.setAlwaysOnTop(false)
}
function guardPin(on) {
  if (pinGuard) clearInterval(pinGuard)
  pinGuard = null
  if (!on) {
    pinWatch.stop()
    return
  }
  pinWatch.start()
  pinGuard = setInterval(pinGuardTick, PIN_GUARD_MS)
  if (pinGuard.unref) pinGuard.unref()
}
// The toolbar's pin (Settings: alwaysOnTop): Tessel's window stays above every
// other window, until it is unpinned. -> whether it is on top now.
ipcMain.handle('window:setAlwaysOnTop', (event, on) => {
  if (!fromMainWindow(event)) return false
  if (on === true) mainWindow.setAlwaysOnTop(true, PIN_LEVEL)
  else mainWindow.setAlwaysOnTop(false)
  guardPin(on === true)
  // Tessel's separate windows (a PDF) too: they would stay under it.
  for (const w of BrowserWindow.getAllWindows()) if (w !== mainWindow && !w.isDestroyed() && !w.getParentWindow()) pinWith(w)
  return mainWindow.isAlwaysOnTop()
})
// The pinned window's see-through slider (Settings: pinOpacity): the whole
// window, text included, so never below 20% where it could no longer be read
// or found again. Anything not a number puts it back opaque. -> the opacity now.
const MIN_WINDOW_OPACITY = 0.2
ipcMain.handle('window:setOpacity', (event, value) => {
  if (!fromMainWindow(event)) return 1
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 1
  mainWindow.setOpacity(Math.min(1, Math.max(MIN_WINDOW_OPACITY, n)))
  return mainWindow.getOpacity()
})
// Settings > Accessories, "Transparent window": saved for the next start (the
// window is made see-through only when it is created). -> { active, asked }.
ipcMain.handle('window:setGlass', (event, on) => {
  if (fromMainWindow(event)) {
    try {
      fs.writeFileSync(glassFile(), JSON.stringify({ on: on === true }))
    } catch {
      /* not saved: asked stays as it was */
    }
  }
  return { active: windowGlass, asked: glassAsked() }
})
// The pinned window's click-through (the toolbar's toggle): clicks go to the
// window underneath, except where the page says the pointer is on its top bar;
// it says so again as the pointer moves (forward keeps the moves coming while
// the clicks pass through). -> whether clicks pass through now.
ipcMain.handle('window:setClickThrough', (event, on) => {
  if (!fromMainWindow(event)) return false
  mainWindow.setIgnoreMouseEvents(on === true, { forward: true })
  return on === true
})
// Clicks through Tessel, its keys: the window underneath has the keyboard (a
// game), so they are the system's while the mode is on (the renderer turns
// them on and off with it): Ctrl+- less visible, Ctrl++ (Ctrl+=, numpad +)
// more visible, Ctrl+0 back to opaque (not Esc: every program needs it, and
// Tessel's own search could not be closed). The window underneath does not get them
// meanwhile. -> the accelerators taken (one held by another app is left out).
const CLICK_THROUGH_KEYS = {
  less: ['CommandOrControl+-', 'CommandOrControl+numsub'],
  more: ['CommandOrControl+=', 'CommandOrControl+Plus', 'CommandOrControl+numadd'],
  reset: ['CommandOrControl+0', 'CommandOrControl+num0']
}
let clickThroughKeys = []
// And Ctrl+wheel from any window (wheelHook.js), up more visible, down less.
const wheelHook = createWheelHook({
  spawn,
  onStep: (step) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('window:pinOpacityKey', step)
  },
  log: (level, text) => (level === 'warn' ? log.warn('window', text) : log.info('window', text))
})
function setClickThroughKeys(on) {
  for (const accelerator of clickThroughKeys) globalShortcut.unregister(accelerator)
  clickThroughKeys = []
  if (!on || !mainWindow || mainWindow.isDestroyed()) {
    wheelHook.stop()
    return []
  }
  wheelHook.start()
  for (const [step, accelerators] of Object.entries(CLICK_THROUGH_KEYS)) {
    for (const accelerator of accelerators) {
      let taken
      try {
        taken = globalShortcut.register(accelerator, () => {
          if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('window:pinOpacityKey', step)
        })
      } catch {
        taken = false
      }
      if (taken) clickThroughKeys.push(accelerator)
    }
  }
  return clickThroughKeys.slice()
}
ipcMain.handle('window:setClickThroughKeys', (event, on) => {
  if (!fromMainWindow(event)) return []
  return setClickThroughKeys(on === true)
})
const cliHandlers = {
  ping: async () => ({ version: app.getVersion(), pid: process.pid }),
  focus: async () => {
    cliFocusWindow()
    return { focused: true }
  },
  open: async ({ path, line, col }) => {
    let st
    try {
      st = await fs.promises.stat(path)
    } catch {
      throw new CliError('not_found', t('main.cli.notFound', 'Not found: {{path}}', { path }))
    }
    const result = st.isDirectory()
      ? await cliBridge.ask('openProject', { path })
      : await cliBridge.ask('openFile', { path, line, col })
    cliFocusWindow()
    return result
  },
  new: async (params) => {
    if (params.cwd) {
      const st = await fs.promises.stat(params.cwd).catch(() => null)
      if (!st || !st.isDirectory()) params = { ...params, cwd: null }
    }
    const result = await cliBridge.ask('newPane', params)
    cliFocusWindow()
    return result
  },
  status: async () => ({ version: app.getVersion(), ...(await cliBridge.ask('status', {})) }),
  'task.add': async (params) => cliBridge.ask('addTask', params),
  usage: async () => accountUsage.usage(),
  browser: async (params, opts) => agentBrowser.handle(params, opts),
  terminal: async (params, opts) => agentTerminal.handle(params, opts),
  accounts: async (params, opts) => agentAccounts.handle(params, opts),
  'team-mgmt': async (params) => {
    const { pane, op, args = {}, auth } = params || {}
    const paneId = typeof pane === 'string' ? pane : ''
    // A pane this Tessel did not start (another Tessel's, or none): the agent
    // tries the next running Tessel.
    if (!paneId || !teamSecretOf(paneId)) throw new CliError('unknown_pane', 'This pane was not started by this Tessel.')
    // Signed by the pane's own secret (it has one before it is in any team):
    // no agent can make another pane a lead. Replays are refused.
    const v = verifyRequest({ op, args, auth }, paneId, 'team-mgmt')
    if (!v || v.unsigned) throw new CliError('unauthorized', 'This request is not signed by a pane Tessel started: restart the agent from Tessel.')
    if (v.error) throw new CliError(/no team secret/.test(v.error) ? 'unknown_pane' : 'unauthorized', `Refused: ${v.error}.`)
    // "create" and "bootstrap" are one thing: a team with the caller as lead.
    if (op !== 'bootstrap' && op !== 'create')
      throw new CliError('unknown_method', `Unknown team-mgmt op: ${String(op).slice(0, 40)}`)
    // The window creates the team: it owns the pane-to-team map and rewrites it
    // from its own state, so a team made here behind its back would be erased.
    // A failed window request must remain a failed request.
    const res = await cliBridge.ask('createTeam', { cwd: args.projectDir, teamName: args.teamName || '', pane: paneId })
    if (!res?.teamId || res.lead?.id !== paneId || !res.inbox)
      throw new CliError('failed', 'The team and its lead inbox could not be created.')
    return {
      text: `Team "${res.teamId}" is ready. You are its lead (num ${res.lead.num}) and your lead inbox is set up. Split the work with team_task_add, then start workers with team_worker_start.`,
      teamId: res.teamId,
      lead: res.lead,
      inbox: res.inbox
    }
  },
}
const cliServer = createCliServer({
  userData: app.getPath('userData'),
  netApi: createAskpassPipeHost({ exePath: () => askpassExePath(__dirname) }),
  handlers: cliHandlers,
  log,
  restrict: restrictToUser,
  info: () => ({ appVersion: app.getVersion(), locale: currentLocale() }),
  onDown: () => scheduleCliStart(5000)
})
let cliStartTimer = null
let cliStartTries = 0
function scheduleCliStart(delay) {
  if (process.platform !== 'win32' || appQuitting || cliStartTimer) return
  cliStartTimer = setTimeout(() => {
    cliStartTimer = null
    cliServer.start().then((ok) => {
      if (ok) cliStartTries = 0
      // The helper may still be building (dev) or blocked: try a few more times.
      else if (++cliStartTries < 10) scheduleCliStart(Math.min(60000, 3000 * cliStartTries))
    })
  }, delay)
}
app.on('will-quit', () => {
  if (cliStartTimer) clearTimeout(cliStartTimer)
  cliServer.stop()
})
// The runtime file tells the command the interface's language.
// A registered command gets it too, for its messages while Tessel is closed.
onLanguageChange(() => {
  cliServer.refreshInfo()
  try {
    cliInstaller.refresh()
  } catch {
    /* kept as it was */
  }
})

const cliInstaller = createCliInstaller({
  binDir: cliBinDir(process.env, os.homedir()),
  name: cliCommandName(app.isPackaged),
  launcher: () => cliLauncherPath(__dirname),
  config: () =>
    iniText({
      execPath: process.execPath,
      scriptPath: cliScriptPath(__dirname),
      userData: app.getPath('userData'),
      // The installed app is started by the command when needed; the dev
      // build is not (it needs electron-vite).
      appPath: app.isPackaged ? process.execPath : '',
      name: cliCommandName(app.isPackaged),
      lang: currentLocale()
    }),
  registry: createUserPathRegistry()
})
const fromWindow = (event) => !!mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents
ipcMain.handle('cli:installStatus', async (event) => {
  if (!fromWindow(event)) return null
  try {
    return { ok: true, status: await cliInstaller.status() }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
// Register / Remove: the window asks first (a confirmation dialog).
for (const [channel, fn] of [
  ['cli:install', () => cliInstaller.install()],
  ['cli:uninstall', () => cliInstaller.uninstall()]
]) {
  ipcMain.handle(channel, async (event) => {
    if (!fromWindow(event)) return { ok: false }
    try {
      const status = await fn()
      log.info('cli', `${channel === 'cli:install' ? 'registered' : 'removed'} ${cliInstaller.commandPath}`)
      return { ok: true, status }
    } catch (err) {
      log.warn('cli', `${channel}: ${err.message}`)
      return { ok: false, error: err.message }
    }
  })
}
ipcMain.handle('cli:reveal', (event) => {
  if (!fromWindow(event)) return false
  if (fs.existsSync(cliInstaller.commandPath)) shell.showItemInFolder(cliInstaller.commandPath)
  return true
})

// One running copy per data folder: two copies on the same data would
// overwrite each other's layout and saved output, so opening a second copy
// focuses the first instead. The installed app and the dev build have their
// own data folders (see DATA_DIR), so one of each can run side by side.
// (TESSEL_USER_DATA gives tests their own data, so they get their own lock.)
// In the dev build, electron-vite restarts the app on every code change and
// can start the new copy a moment before the old one has exited. The new copy
// then found the old one's lock and quit, and electron-vite (which stops when
// its app exits) stopped with it. So the dev build waits for the lock
// instead of giving up at once: a minute, and longer while the copy that
// holds it is still there (up to 10 min), since a stopped copy has once
// taken over two minutes to be gone. That copy: the PID written next to the
// data, else (a copy too old to write it) another main process of this same
// electron.exe, neither a helper nor the terminal host.
const INSTANCE_PID_FILE = join(app.getPath('userData'), 'instance.pid')
function otherMainProcess() {
  if (process.platform !== 'win32') return Promise.resolve(null)
  const exe = process.execPath.replace(/'/g, "''")
  const script = `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne ${process.pid} -and $_.ExecutablePath -eq '${exe}' -and $_.CommandLine -notmatch '--type=' -and $_.CommandLine -notmatch 'ptyHost' } | ForEach-Object { $_.ProcessId }` // i18n-ignore
  return new Promise((resolve) =>
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 15000 }, (err, out) =>
      resolve(err ? null : Number(String(out).trim().split(/\s+/)[0]) || null)
    )
  )
}
async function instanceHolder() {
  try {
    const pid = Number(fs.readFileSync(INSTANCE_PID_FILE, 'utf8').trim())
    if (pid !== process.pid && pidRunning(pid)) return pid
  } catch {
    /* no PID written: looked up below */
  }
  return otherMainProcess()
}
async function waitInstanceLock() {
  if (app.requestSingleInstanceLock()) return true
  if (app.isPackaged) return false
  // Started to hand a link to the running copy, which now has it: nothing to wait for.
  if (findAppLink(process.argv, APP_LINK_SCHEME)) return false
  const started = Date.now()
  log.info('app', 'waiting for the previous Tessel to exit (dev restart)')
  let holder = null
  let checked = 0
  for (;;) {
    await new Promise((r) => setTimeout(r, 250))
    if (app.requestSingleInstanceLock()) {
      log.info('app', `previous Tessel gone after ${((Date.now() - started) / 1000).toFixed(1)} s`)
      return true
    }
    const waited = Date.now() - started
    if (waited < 60000) continue
    if (Date.now() - checked >= 30000) {
      holder = await instanceHolder()
      checked = Date.now()
      if (holder) log.info('app', `still waiting for the previous Tessel (pid ${holder}) to exit: ${Math.round(waited / 1000)} s`)
    }
    if (!holder || waited >= 600000) return false
  }
}
async function acquireInstanceLock() {
  const got = await waitInstanceLock()
  if (got) {
    try {
      fs.writeFileSync(INSTANCE_PID_FILE, String(process.pid))
    } catch {
      /* only used to wait longer on a dev restart */
    }
  }
  return got
}

mainCodeLoadedAt = Date.now()
Promise.all([acquireInstanceLock(), app.whenReady()]).then(([gotInstanceLock]) => {
  if (!gotInstanceLock) {
    // Quit without touching the terminal host: it belongs to the running copy.
    log.info('app', 'another Tessel is already running: focusing it and exiting')
    shutdownDone = true
    app.quit()
    return
  }
  // The share or Live Share session a restart left: taken back now that
  // this copy holds the lock (a second copy never touches them).
  liveShare?.resume()
  // An older version's Claude account switch: undone now if none of the
  // sessions it started still runs (else the window offers to restart them).
  claudeAccounts.migrate().catch((err) => {
    if (err && err.switchPending) log.info('accounts', 'Claude account switch waits for the sessions started before the update') // i18n-ignore log
    else log.warn('accounts', `Claude account migration: ${err && err.message}`) // i18n-ignore log
  })
  app.on('second-instance', (_event, argv) => {
    showMainWindow()
    const link = findAppLink(argv, APP_LINK_SCHEME)
    if (link) {
      // A connection's way back, or else a sign-in's.
      tesselApps.connections
        .handleLink(link)
        .then((ours) => (ours ? null : tesselAccount.handleLink(link)))
        .catch(() => {})
    }
  })
  // Windows opens this copy for its links: the way back from logging in on the web page. The --
  // comes before the link: an app that hands a link over unencoded could otherwise add switches
  // of its own to this command line, and Chromium's can run a program. A test copy with its own
  // data folder leaves the link to the real one.
  if (app.isPackaged) app.setAsDefaultProtocolClient(APP_LINK_SCHEME, process.execPath, ['--'])
  else if (!process.env.TESSEL_USER_DATA) app.setAsDefaultProtocolClient(APP_LINK_SCHEME, process.execPath, [app.getAppPath(), '--'])
  log.info(
    'app',
    `started v${app.getVersion()} (${app.isPackaged ? 'installed' : 'dev'}) electron ${process.versions.electron} node ${process.versions.node} ${process.platform} ${os.release()} ${os.arch()}`
  )
  buildId.get().then((b) => b && log.info('app', `build ${formatBuild(b)}`)).catch(() => {})
  runningAt = Date.now()
  // The terminal host now, while the window loads, rather than at the
  // window's first re-attach (after its page, its agent list and its layout:
  // seconds later). Its hello, or its start when it is not running, is done
  // by then. What the connection says for the window waits for its page.
  host.ensure().catch((err) => log.warn('pty', `terminal host not reached at start: ${err.message}`))
  warmAgentList()
  ensureDevShortcut()
  createWindow()
  updater.start()
  installCount.start()
  devUpdate.start()
  // The tessel command's pipe; a registered command follows this Tessel.
  if (process.platform === 'win32') {
    scheduleCliStart(0)
    try {
      if (cliInstaller.refresh()) log.info('cli', `updated ${cliInstaller.commandPath}`)
    } catch (err) {
      log.warn('cli', `command not updated: ${err.message}`)
    }
  }
  // A model changed in an agent: its panes read it again (header).
  const stopModelWatch = watchModelFiles((agentId) => send('agents:modelChanged', agentId))
  app.on('will-quit', stopModelWatch)
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('child-process-gone', (_event, details) => {
  if (details.reason !== 'clean-exit')
    log.error(
      'app',
      `child process gone: ${details.type} ${details.reason} (exit ${details.exitCode})`
    )
})

app.on('before-quit', () => log.info('app', 'quitting'))

process.on('uncaughtException', (error) => {
  log.error('main', `uncaught exception: ${describe(error)}`)
})

process.on('unhandledRejection', (error) => {
  logCrashContext(`unhandledRejection: ${error && (error.stack || error.message || String(error))}`)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', (event) => {
  appQuitting = true
  if (shutdownDone) return
  event.preventDefault()
  shutdownDone = true
  Promise.allSettled([accounts.close(), usageStats.close(), shutdownTerminals(), chatSessions.closeAll({ kill: true }), settingsSync.flushAtQuit(), browserGuests.leaveAllPages()]).finally(() => app.quit())
})
