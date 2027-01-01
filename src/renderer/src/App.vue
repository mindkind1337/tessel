<script setup>
import { sidebarMaxWidth, RESIZE_COLLAPSE_BELOW, RESIZE_DOUBLE_CLICK_MS } from './layoutLimits'
import { beginLayoutDrag, frameFollower } from './layoutDrag'
import { ensureAgentNames, renameAgentName, resolveAgentAddress, agentProgramLabel } from '../../shared/agentNames'
import { ref, shallowRef, reactive, provide, watch, computed, nextTick, onMounted, onBeforeUnmount, toRaw } from 'vue'
import SplitNode from './components/SplitNode.vue'
import PaneGrid from './components/PaneGrid.vue'
import ViewTabs from './components/ViewTabs.vue'
import FloatingTerminal from './components/FloatingTerminal.vue'
import ProjectLauncher from './components/ProjectLauncher.vue'
import { allowDropRetry, droppedRemotePane, emptiedWorkspaceChoice, launcherAgents, launcherShells, projectOpenChoice, rememberedValue, remoteAgentFound } from './projectLauncher'
import { claudeStartChoice, codexResumes, hostMenuAgents, needsRemoteAgentCheck, remoteAgentLine, hostRunsAsRoot, hasClaudeYoloFlag, rootSafeClaudeArgs, rootRefusalWatcher, hostCodexNoDaemon, remoteCodexNoDaemon, codexNoDaemonRefusalWatcher } from './remoteAgentLaunch'
import { remoteInstallLine, remoteInstallPlan } from './remoteAgentInstalls'
import { hostUpdates, hostUpdateActions, hostUpdateRows, hostUpdateTold, hostInstalledVersion, remoteUpdatePlan, remoteUpdateLine, newerVersion, HOST_UPDATE_AGENTS } from './hostAgentUpdates'
import { createFloatingTerminal, isFloatingToggleKey } from './floatingTerminal'
import BrandIcon from './components/BrandIcon.vue'
import SidePanel from './components/SidePanel.vue'
import WorkspaceSidebar from './components/WorkspaceSidebar.vue'
import WorktreeCleanupDialog from './components/sidebar/WorktreeCleanupDialog.vue'
import StatusBar from './components/StatusBar.vue'
import { buildProjectCards, cardTargetPane, filterWithProject, portProbes, orderWorkspaces } from './sidebarModel'
import { listsChildren } from './agentChildrenFeed'
import { createProjectWorktrees } from './projectWorktrees'
import { prAgentTargets } from './prAgentTargets'
import { withWorktreePath } from './prAgentPrompts'
import { workspaceViews, viewKey, gridKey, groupGridKey, hasPaneGroups, paneGroupOf, shownPaneGroup, savedPaneGroups, paneGroupNote, cleanGroupNote, groupNoteKey, groupNoteStep, PANE_GROUP_ID, leafViewPath, isTabLeaf, addTabLeaf, gridLeafFor, pruneTree } from './paneViews'
import { isNearGrid, tileTree, withoutLeaves, savedGridModes, gridModeFields } from './paneGrid'
import { createPortScanner, browserUrlForPort, addressForPort } from './portScanner'
import { allowedBrowserUrl, BLANK_URL, displayUrl } from '../../shared/browserUrl'
import { channelHead, leadHead, reviewRequest, teammateHead, quoteLines } from '../../shared/tesselDelivery'
import { notePanes } from './paneSessionTrail'
import { notePaneHosts } from './paneHosts'
import LaunchMenu from './components/LaunchMenu.vue'
import { createAccountHold, RESTRICTED_URL } from './accountHold'
import { accountChoices, paneAccount, refreshAccountChoices, setOpenPanesSource } from './accountChoices'
import { limitClock, limitWhen as limitWhenOf, limitUntilEn, pickReplacement, leadLimitText, leadFreeText, handOverText, otherAccounts } from './limitFlow'
import { HOST_ACCOUNT_AGENTS, checkHostAccountsNow, defaultHostAccount, hostAccountChoice, hostAccountsOf, hostEntry, hostPaneFolder, refreshHostAccounts, setDefaultHostAccount, validHostAccount } from './hostAccounts'
import SettingsDialog from './components/SettingsDialog.vue'
import UpdateDialog from './components/UpdateDialog.vue'
import DevUpdateDialog from './components/DevUpdateDialog.vue'
import { devUpdateBadgeShown } from './devUpdateBadge'
import UpdateCard from './components/UpdateCard.vue'
import SshPasswordDialog from './components/remote/SshPasswordDialog.vue'
import { settings, loadSettings, DEFAULT_SETTINGS } from './settings'
import { glass, paintGlass, applyGlassAlpha } from './windowGlass'
import { createClickThrough } from './clickThrough'
import { effectiveAgent, agentEnabled, launchSignature, launchIsYolo, launchSessionValues, launchPermissions, sameFolder } from '../../shared/agentPrefs'
import { validPaneSessionOptions } from '../../shared/agentSessionOptions'
import { loadModelLists, modelsFor, paneModelsFor, hostModelsFor, withoutMissingModel, sentModelId, refreshModels, canProbeModels, rereadHostModelsSoon } from './agentModels'
import { THEMES } from './themes'
import McpDialog from './components/McpDialog.vue'
import SkillsDialog from './components/SkillsDialog.vue'
import CommandPalette from './components/CommandPalette.vue'
import SessionsDialog from './components/SessionsDialog.vue'
import { OWN_ID_AGENTS, FOUND_IN_FILES, resumeArgs, resumeLine, safeSessionId } from './agentResumeLine'
import { getPane } from './paneRegistry'
import { installChain, nodeStep, NVM_INSTALL_URL } from './shellChain'
import {
  agentStatus,
  attention,
  limits,
  approvals,
  applyAgentStates,
  getAgentState,
  agentStateKnown,
  agentTookMessage,
  turnEndedSince,
  managedAgentStatus,
  clearAgentStatus,
  clearAttention,
  setAttention,
  paneAgentState
} from './agentStatus'
import { detectApproval } from './agentLimit'
import { agentRulesReason, applyAgentStateRules } from './agentStateRules'
import { stableComputed } from './stableComputed'
import { activity, recordActivity, loadActivity, saveActivityNow, activityChanged, trimCount as activityTrimCount } from './activityStore'
import ActivityPanel from './components/ActivityPanel.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import GroupNoteDialog from './components/GroupNoteDialog.vue'
import CookieImportDialog from './components/CookieImportDialog.vue'
import LiveShareDialog from './components/LiveShareDialog.vue'
import LiveShareAsk from './components/LiveShareAsk.vue'
import HelpDialog from './components/HelpDialog.vue'
import { createLiveShareWindow, rightsText } from './liveShareWindow'
import { createLiveTalk } from './liveTalk'
import { isMicKey, micKeyChoosing, micKeyRefused, playMicSound } from './micKey'
import LiveSharePill from './components/LiveSharePill.vue'
import { guestsIn, typingGuestsIn, guestWhoWroteLast, personName, viaName, inviteName, joinedGuests, waitingGuests } from './liveShareAccess'
import { toastText as cookieImportToast } from './browser/cookieImportText'
import { askQuitRunning } from './quitConfirm'
import ImageViewer from './components/ImageViewer.vue'
import FileViewer from './components/FileViewer.vue'
import { fileKind, isViewed } from '../../shared/fileKinds'
import { remoteRoot, isRemotePath, parseRemotePath } from '../../shared/remotePath'
import { isLsharePath, lshareRoot } from '../../shared/liveSharePath'
import { localOnlyText, lshareAccess } from './liveShareGuestAccess'
import NotificationsMenu from './components/NotificationsMenu.vue'
import FileFinder from './components/FileFinder.vue'
import UsageMenu from './components/UsageMenu.vue'
import { acquirePassthrough, trackPointerDrag } from './browser/webviewPassthrough'
import { pageOf, pageGuests, viewPartition } from './browser/pageHost'
import { guestUrlTarget } from './liveShareGuestLinks'
import { paneDropZone, placeLeaf, sidePageFromLeaf, leafFromSidePage, saveSideBrowsers, restoreSideBrowsers, newSidePageId } from './browser/pageMove'
import { createAgentBrowserTargets, addPageNear, splitDirFor } from './browser/agentBrowserTargets'
import { inheritsAgentSession, inheritsGuestSession } from './browser/agentSession'
import { createAgentTerminalTargets, paneRunsYolo, placeNear, ownTerminalOf, MAX_OPEN_PANES } from './agentTerminal/agentTerminalTargets'
import { createAgentAccountTargets, AgentAccountError } from './agentAccounts'
import { onTerminalControl, onTerminalLog, forgetTerminal } from './agentTerminal/agentTerminalState'
import { rulesOfAction } from '../../shared/terminalRules'
import AgentCommandApproval from './components/AgentCommandApproval.vue'
import HostCommandsPanel from './components/HostCommandsPanel.vue'
import { createHostCommands } from './liveShareCommands'
import { otherConnectorsOff } from '../../shared/otherConnectors'
import AgentAccountApproval from './components/AgentAccountApproval.vue'
import AgentApprovalExpired from './components/AgentApprovalExpired.vue'
import { createGithubWatch } from './githubWatch'
import GitHubDialog from './components/GitHubDialog.vue'
import LinearDialog from './components/LinearDialog.vue'
import { createExternalIssueStarter } from './externalIssues'
import './issueDialogs.css'
import { addNotification, readForPane, playAlertSound } from './notificationsStore'
import { initRemoteHosts, setRemoteHostHandlers, remoteHostsState, hostShared, recentlyDisconnected } from './remoteHosts'
import { hostAddress } from './remoteHostDisplay'
import AddProjectDialog from './components/project/AddProjectDialog.vue'
import RemoteFolderDialog from './components/project/RemoteFolderDialog.vue'
import { cleanProjectName, checkRemoteFolder, checkLocalFolder, automationsToMove } from './projectFolder'
import { savedRemote, savedGroup } from './addProject'
import NotesPanel from './components/NotesPanel.vue'
import NewTaskDialog from './components/NewTaskDialog.vue'
import ReviewPanel from './components/ReviewPanel.vue'
import { parseLeadRequest, findTaskRef, leadGuide, memberGuide } from '../../shared/leadRequests'
import { workerLaunchArgs, wakeLaunchArgs, CHAT_RESULTS_POINTER } from '../../shared/orchestration'
import { createOrchestrator } from './orchestrator'
import { formatChatTranscript } from './chat/chatTranscript'
import { REMOTE_CHAT_VIEW_AGENTS, canShowChatView, chatViewTakesImages, isPastedImageCopy } from './chat/terminalChatBridge'
import { automationLaunchArgs, AUTOMATION_AGENTS, permissionFingerprint, quoteGlobArgs } from '../../shared/automations'
import { agyContinueLaunchArgs } from '../../shared/agyContinue'
import { createAutomationRunner, probeRunAgent } from './automationRunner'
import { createCliRequests, CliRequestError } from './cliRequests'
import { createLinkRouter, setLinkRouter, openTarget } from './links/openTarget'
import { requestCommitFocus } from './links/commitFocus'
import { setCommitRoots } from './links/commitLinks'
import { automationsState, applySnapshot as applyAutomations, subscribeAutomations } from './automationsStore'
import { trackAgent } from '../../shared/tracking'
import { pasteAndConfirm, turnStarting } from './deliver'
import { createTeamDelivery, relayPointerText } from './teamDelivery'
import { dropBuffer, exitOf, seedBuffer } from './ptyStore'
import { prefetchAttaches, terminalLeafIds } from './restoreAttach'
import { afterStartup, startupBegins, startupFinished } from './startupIdle'
import { paneOpenLine } from '../../shared/paneTiming'
import { tasks as boardTasks, setTasks, updateTask, removeTask, addTask, deletedTaskIds, addDeletedTasks, takeDeletedToPurge, cardOnBoard, beginBoardLoad, endBoardLoad, watchBoard } from './taskBoardStore'
import { toolbarFitPlan } from './toolbarFit'
import { usageScopeEntries, usageScopeRoots, rememberUsageCopies, loadUsageCopies, saveUsageCopies } from './usageStats'
import { createSaveScheduler } from './saveScheduler'
import { taskHistory, historyVersion, createHistorySync, setTaskHistory, backfillHistory, setHistoryDescriber } from './taskHistory'
import { restoredSideTab } from './sideTabs'
import { runSettingsTool } from './settingsTools'
import { paneModels, paneModelIds } from './paneModels'
import { savedPaneModel } from './paneLastModel'
import { buildSenderSnapshot, paneRemote, cleanSender } from './senderIdentity'
import { sleepBlocker, sleepsAtStart } from '../../shared/agentSleep'
import { updateBlocker, planUpdate, autoUpdateMoment } from '../../shared/agentUpdatePlan'
import { describeWaitingText } from './agentUpdateWhy'
import { stopThenRetry, stuckMessage } from './agentUpdateRetry'
import { updateFailureText, updateKindLabel } from './agentUpdateErrors'
import {
  docs as editorDocs,
  getDoc,
  dirtyOnlyIn,
  saveDocs,
  releaseOwner,
  getEditorPane,
  setEditorHooks,
  startDiskWatch,
  autoSaveSettingsChanged,
  recheckSharedDocs
} from './editor/documents'
import { openTab, validSavedFiles, samePath, fileName, docPathOf, diffTabPath } from './editor/editorTabs'
import { openEditorsOf } from './explorer/openEditors'
import { activeEditor, clearActiveEditor, editorPaneToFollow } from './editor/activeEditor'
import { localDiffLabel } from './explorer/timeline'
import { setNotesDelivery } from './notesDelivery'
import { unsafeMultilinePaste } from './pasteSafety'
import { t, intlLocale, currentLocale } from './i18n'
import { dedupeTeamNumbers } from './teamNumber.js'
import { localDataDir } from './projectDataDir.js'

const shells = ref([])
const agents = ref([])
// The agents offered in menus: not those turned off in Settings > Agents.
// The program a named agent runs ("Claude Code"), shown beside its name.
const programLabel = (pane) => agentProgramLabel(pane, agents.value)
const launchableAgents = computed(() => agents.value.filter((a) => agentEnabled(settings.agentPrefs, a.id)))
const selectedShell = ref(null)
// The saved layout is back (or the first one built): an empty project shows
// its launcher from then on, not "Starting...".
const layoutReady = ref(false)
// The saved task board is read further down the startup: the Tasks and Task
// history tabs say they are loading until then.
beginBoardLoad()
const broadcast = ref(false)

// --- Workspaces --------------------------------------------------------------
// Each workspace is an independent split tree with its own active pane. All
// workspaces stay mounted (hidden ones are invisible but keep their size), so
// switching never kills or resizes a running shell or agent.
const workspaces = ref([]) // [{ id, name, tree, activeId }]
// Panes whose sub-agents run now (TerminalPane reports its AgentChildren):
// they are at work even while the main agent waits for them.
const childrenRunning = reactive({})
function setChildrenRunning(id, n) {
  if (n > 0) childrenRunning[id] = n
  else delete childrenRunning[id]
}
// A workspace by its id, or null.
const wsById = (id) => workspaces.value.find((w) => w.id === id) || null
const currentWsId = ref(null)
const sidebarCollapsed = ref(false)
const sidebarWidth = ref(280) // Orca's default sidebar width

// Terminal font size lives in settings; zoomed with Ctrl+= / Ctrl+- / Ctrl+0.
const DEFAULT_FONT_SIZE = DEFAULT_SETTINGS.fontSize
const fontSize = computed({
  get: () => settings.fontSize,
  set: (v) => {
    settings.fontSize = v
  }
})
// Windows input languages that dictation can switch to (loaded at startup).
const voiceLanguages = ref([])
async function loadVoiceLanguages() {
  if (!window.shellApi.inputLanguages) return
  try {
    const list = (await window.shellApi.inputLanguages()) || []
    voiceLanguages.value = list.filter((l) => l && l.tip)
    // Not chosen yet: default to the language of your Windows region (fr-FR ->
    // a French input language), not whatever keyboard happens to be active.
    if (!settings.voiceTipChosen && !settings.voiceTip && window.shellApi.systemLocale) {
      const locale = String((await window.shellApi.systemLocale()) || '').toLowerCase()
      const prefix = locale.split('-')[0]
      const match =
        voiceLanguages.value.find((l) => l.tag.toLowerCase() === locale) ||
        voiceLanguages.value.find((l) => l.tag.toLowerCase().split('-')[0] === prefix)
      if (match) settings.voiceTip = match.tip
    }
  } catch {
    voiceLanguages.value = []
  }
}

// Short label for the mic button: "FR", "EN"... ("" = current keyboard language).
const voiceLabel = computed(() => {
  const l = voiceLanguages.value.find((x) => x.tip === settings.voiceTip)
  return l ? l.tag.slice(0, 2).toUpperCase() : ''
})
// Live talk (the pane's mic, liveTalk.js): made here, before the panes' context is.
const liveTalk = createLiveTalk({
  // Said, not typed: it does not wait for a line left in the input box, nor
  // for keys pressed before you spoke (deliverToAgent waits for both).
  deliver: (paneId, text) => {
    if (Date.now() - (lastUserKey[paneId] || 0) > 1000) {
      lastUserKey[paneId] = 0
      setDraft(paneId, false)
    }
    deliverToAgent(paneId, text, { source: 'you' })
  },
  exists: (paneId) => !!findLeaf(paneId),
  failed: () => showToast(t('app.voice.liveStopped', 'Live listening stopped. Click the microphone to start it again.'), { kind: 'error' })
})
const voiceName = computed(() => {
  const l = voiceLanguages.value.find((x) => x.tip === settings.voiceTip)
  return l ? l.name : t('app.voice.currentKeyboard', 'current keyboard language')
})

// Hovering a pane in a menu outlines it, so you can see which one you pick.
const highlightId = ref(null)
const settingsOpen = ref(false)
const githubOpen = ref(false)
const linearOpen = ref(false)
const githubBusy = ref(false)
const linearBusy = ref(false)
watch(githubOpen, (open) => {
  if (open) return
  githubBusy.value = false
  githubItem.value = null
})
watch(linearOpen, (open) => { if (!open) linearBusy.value = false })
const issueWorkspaceId = ref(null)
const issueWorkspace = computed(() => wsById(issueWorkspaceId.value))
const githubTaskContext = ref(null)
const githubItem = ref(null) // { kind, number }: the dialog opens on it
function openGitHub(task = null) {
  closeMenus()
  paletteOpen.value = false
  issueWorkspaceId.value = task?.wsId || currentWsId.value
  githubTaskContext.value = task?.worktree ? { cwd: task.worktree.path, base: task.worktree.baseBranch || '' } : null
  githubOpen.value = true
}
// New issues and pull requests of your GitHub account (githubWatch.js).
const githubWatch = createGithubWatch({
  projects: () => workspaces.value.filter((w) => w.cwd && !w.remote && !w.liveShare).map((w) => ({ wsId: w.id, cwd: w.cwd })),
  read: (cwd) => (window.shellApi.github?.watch ? window.shellApi.github.watch({ cwd }) : null),
  account: window.shellApi.github?.watchAccount ? () => window.shellApi.github.watchAccount() : null,
  enabled: () => settings.githubWatch !== false,
  announce: announceGithub
})
const githubFresh = computed(() => githubWatch.state.fresh)
// The Issues menu's line when it lists nothing new.
const githubState = computed(() => {
  const { checking, failed, followed, login, signedOut, missing } = githubWatch.state
  if (checking) return t('app.github.checking', 'Checking GitHub…')
  if (signedOut) return t('app.github.signedOut', 'Not signed in to GitHub')
  if (missing) return t('app.github.missing', 'GitHub CLI (gh) is not installed')
  if (failed) return t('app.github.failed', 'GitHub did not answer')
  if (login) return t('app.github.noneFor', 'Nothing new on GitHub · {{login}}', { login })
  return followed ? t('app.github.none', 'Nothing new on GitHub') : ''
})
// gh's own sign-in, in a new pane: a code to copy, then the browser. Without
// gh: Settings > Developer tools installs it.
function signInGitHub() {
  closeMenus()
  if (githubWatch.state.missing) return openSettingsAt('devtools')
  runFromSettings({ label: t('app.github.signIn', 'Sign in to GitHub'), command: 'gh auth login --hostname github.com --web' })
}
function openGitHubItem(found) {
  const item = githubWatch.find(found.url) || found
  if (!wsById(item.wsId)) {
    // Not a project open on this computer: its page on GitHub.
    closeMenus()
    githubWatch.seen(item.url)
    return openExternalUrl(item.url)
  }
  openGitHub({ wsId: item.wsId })
  githubItem.value = { kind: item.kind, number: item.number, title: item.title }
}
function openGitHubUrl(url) {
  const item = githubWatch.find(url)
  if (item) openGitHubItem(item)
  else openExternalUrl(url)
}
function announceGithub(repo, items) {
  if (settings.notificationsEnabled === false) return
  const [item] = items
  const title =
    items.length > 1
      ? t('app.github.newMany', '{{count}} issues and pull requests wait on {{repo}}', { count: items.length, repo })
      : item.kind === 'prs'
        ? t('app.github.newPr', '{{author}} opened a pull request on {{repo}}', { author: item.author, repo })
        : t('app.github.newIssue', '{{author}} opened an issue on {{repo}}', { author: item.author, repo })
  const body = items.slice(0, 3).map((i) => `#${i.number} ${i.title}`).join('\n') // i18n-ignore
  addNotification({ kind: 'github', title, body, url: item.url })
  playAlertSound(settings.alertSound, settings.notificationVolume)
  showToast(`${title}: ${items.length > 1 ? body.replaceAll('\n', ' · ') : body}`, { kind: 'attention', timeout: 12000, action: { label: t('app.common.show', 'Show'), run: () => openGitHubItem(item) } })
  nativeNotify({ title, body })
}
const githubWatchStart = setTimeout(() => githubWatch.check(), 20000)
const githubWatchTimer = setInterval(() => githubWatch.check(), 60000)
onBeforeUnmount(() => {
  clearTimeout(githubWatchStart)
  clearInterval(githubWatchTimer)
})
watch(() => settings.githubWatch, () => githubWatch.check())
function openLinear() {
  closeMenus()
  paletteOpen.value = false
  issueWorkspaceId.value = currentWsId.value
  linearOpen.value = true
}
const startLinkedIssue = createExternalIssueStarter({
  getWorkspace: () => issueWorkspace.value,
  hasWorkspace: (ws) => workspaces.value.includes(ws),
  agentAvailable: (id) => launchableAgents.value.some((a) => a.id === id && a.available !== false),
  startTask: (spec, opts) => startTask(spec, opts),
  github: window.shellApi.github,
  linear: window.shellApi.linear
})
async function prepareLinkedIssue(request) {
  const result = await startLinkedIssue(request)
  if (result.ok && result.paneId) focusPane(result.paneId)
  if (result.warning) showToast(result.warning, { kind: 'error', timeout: 10000 })
  return result
}
// "Fix failing checks" / "Resolve review comments" of a pull request: the
// agents already working on it (its task, or a copy on its branch) in the
// GitHub dialog's workspace, then its other agents in the project's main
// folder or worktrees (prAgentTargets.js).
function githubPrAgents(item) {
  const ws = issueWorkspace.value
  if (!ws) return []
  const key = gitKeyOf(ws)
  return prAgentTargets({
    agents: wsAgents(ws.id),
    cwd: ws.cwd,
    mainBranch: wsBranches[key] || '',
    worktrees: wsWorktrees[key] || [],
    number: item?.number,
    head: typeof item?.headRefName === 'string' ? item.headRefName : '',
    label: agentLabel,
    taskOf: (id) => {
      const task = taskOfPane(id)
      return task && task.wsId === ws.id ? task : null
    }
  })
}
// The user saw the prompt and picked the agent: an existing pane gets it as
// a message; a new agent starts as a task in its own copy of the PR.
async function sendGithubPrompt({ item, prompt, target } = {}) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 200000)
    return { ok: false, error: t('github.agent.invalidPrompt', 'The prompt is empty or too long.') }
  if (target?.kind === 'pane') {
    if (!githubPrAgents(item).some((a) => a.id === target.id))
      return { ok: false, error: t('github.agent.gone', 'That agent is no longer available. Choose another one.') }
    deliverToAgent(target.id, prompt, { source: 'you', scope: 'github', multilineSafe: true })
    focusPane(target.id)
    return { ok: true }
  }
  if (target?.kind === 'new')
    return prepareLinkedIssue({ provider: 'github', item, agentId: target.agentId, worktree: true, prompt })
  return { ok: false, error: t('github.agent.choose', 'Choose an agent.') }
}
const settingsSection = ref(null) // opens Settings scrolled to that section
// ...and to that part of it (an element id there, e.g. Where you're signed in).
const settingsAnchor = ref(null)
function openSettingsAt(section, anchor = null) {
  settingsSection.value = section
  settingsAnchor.value = typeof anchor === 'string' ? anchor : null
  settingsOpen.value = true
}
// Back from logging in on the web page: Settings shows who is signed in.
const stopAccountSignedIn = window.shellApi?.tesselAccount?.onSignedIn?.(() => openSettingsAt('tessel-account'))
// Newer settings from another computer: said once for each version, and the choice is on the page.
const stopSyncNewer = window.shellApi?.tesselSync?.onNewer?.((info) => {
  const text = info.device
    ? t('settings.tesselAccount.sync.newerToast', 'Newer settings from {{device}} are waiting. Nothing changes until you choose.', { device: info.device })
    : t('settings.tesselAccount.sync.newerToastUnknown', 'Newer settings are waiting. Nothing changes until you choose.')
  showToast(text, {
    timeout: 20000,
    action: { label: t('settings.tesselAccount.sync.newerToastAction', 'See them'), run: () => openSettingsAt('tessel-account') }
  })
})
// Something about the sync needs the person: it stays on screen until it is dismissed or dealt with,
// and comes back at each start while it lasts (settingsSync.js raiseAlert).
const stopSyncAlert = window.shellApi?.tesselSync?.onAlert?.((alert) => {
  const words = {
    erased: () => t('settings.tesselAccount.sync.alert.erased', 'Your settings copy is gone from the server. Nothing was sent. Choose what to do in Settings.'),
    saltChanged: () => t('settings.tesselAccount.sync.alert.saltChanged', 'Your settings copy was replaced with another phrase. Nothing goes up until you enter your phrase in Settings.'),
    shrunk: () => t('settings.tesselAccount.sync.alert.shrunk', 'Much of your setup is gone from this computer. Nothing was sent. Choose what to do in Settings.'),
    uploadsStopped: () => t('settings.tesselAccount.sync.alert.uploadsStopped', 'Your settings are no longer being uploaded: a file cannot be read. See Settings.')
  }[alert && alert.kind]
  if (!words) return
  showToast(words(), {
    kind: 'error',
    timeout: 24 * 3600 * 1000,
    action: { label: t('settings.tesselAccount.sync.newerToastAction', 'See them'), run: () => openSettingsAt('tessel-account') }
  })
})
onBeforeUnmount(() => stopAccountSignedIn?.())
onBeforeUnmount(() => stopSyncNewer?.())
onBeforeUnmount(() => stopSyncAlert?.())
// Markdown, diagrams, tables, JSON, images and PDFs open as editor tabs with
// Orca's view toggle (Preview | Source | Changes, Table, the picture, the PDF's
// pages). A PDF goes to its own window (Chromium's viewer) only when no
// workspace can hold an editor pane; the modal viewer (FileViewer.vue) is the
// same fallback for the rest.
const fileView = ref(null) // { file, label, line }
async function viewFile({ file, label = '', line = null, preview = true }) {
  if (!file) return
  if (fileKind(file) === 'pdf') {
    if (openInTesselEditor({ file, line: null, preview })) return
    // The PDF window reads a file of this computer: not a Live Share host's.
    if (isLsharePath(file)) return showToast(localOnlyText())
    const res = window.shellApi.openPdf ? await window.shellApi.openPdf(file).catch(() => null) : null
    if (!res || !res.ok) showToast(res && res.error ? t('app.file.openFailedWhy', 'Could not open {{file}}: {{error}}', { file: label || file, error: res.error }) : t('app.file.openFailed', 'Could not open {{file}}', { file: label || file }), { kind: 'error', timeout: 5000 })
    return
  }
  const ln = Number.isInteger(line) ? line : null
  if (openInTesselEditor({ file, line: ln, preview })) return
  fileView.value = { file, label, line: ln }
}
// Outside Tessel: VS Code at the line when installed, else the file's own program.
async function openExternally({ file, line, col }) {
  if (isLsharePath(file)) return showToast(localOnlyText())
  const res = await window.shellApi.openFile({ file, line: line || undefined, col: col || undefined }).catch(() => null)
  // Not a document or media and no VS Code: never another program, Tessel's editor.
  if (res && res.reason === 'editor' && openInTesselEditor({ file, line: line || null, col: col || null, preview: false })) return
  if (!res || !res.ok) showToast(res && res.error ? t('app.file.openFailedWhy', 'Could not open {{file}}: {{error}}', { file, error: res.error }) : t('app.file.openFailed', 'Could not open {{file}}', { file }), { kind: 'error', timeout: 5000 })
}

// --- Tessel's code editor (EditorPane.vue) --------------------------------------------
// A file opens in the workspace's editor pane (the active pane when it is
// one), as a preview tab when opened with one click (replaced by the next
// such file until edited); with no editor pane yet, a new one opens as a tab
// of its own above the panes (paneViews.js: no pane is split). The editor's
// tab comes up. line / col: shown centred, briefly highlighted.
let revealSeq = 0
function makeEditorLeaf(id = null) {
  return reactive({
    type: 'leaf',
    kind: 'editor',
    id: id || newId('pane'),
    title: t('app.pane.editor', 'Editor'),
    files: [],
    activePath: null,
    broadcast: false,
    reveal: null
  })
}
function openInTesselEditor({ file, line = null, col = null, preview = true, ws = currentWs.value } = {}) {
  if (!file || !ws) return null
  const active = ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
  // Never into a Live Share host's editor tabs (they are the host's list).
  const own = (l) => l.kind === 'editor' && !liveShare.isGuestLeaf(l)
  let leaf = active && own(active) ? active : null
  // The editor of the worktree you are looking at (its own grid).
  if (!leaf) forEachLeaf(ws.tree, (l) => !leaf && own(l) && sameView(l, active, ws) && (leaf = l))
  if (!leaf) {
    leaf = makeEditorLeaf()
    keepView(leaf, active, ws)
    ws.tree = addTabLeaf(ws.tree, leaf, makeSplit)
  }
  const res = openTab(leaf.files, leaf.activePath, file, {
    preview,
    previewTabs: settings.editorPreviewTabs,
    isDirty: (p) => !!(getDoc(p) && getDoc(p).dirty)
  })
  // A line in a Markdown, Mermaid or CSV file: its source, at that line.
  if (Number.isInteger(line) && line > 0 && ['markdown', 'mermaid', 'table'].includes(fileKind(file)))
    res.files = res.files.map((f) => (samePath(f.path, res.activePath) && !f.diff ? { ...f, mode: 'edit' } : f))
  leaf.files = res.files
  leaf.activePath = res.activePath
  leaf.reveal = {
    path: res.activePath,
    line: Number.isInteger(line) && line > 0 ? line : null,
    col: Number.isInteger(col) && col > 0 ? col : null,
    seq: ++revealSeq
  }
  selectWorkspace(ws.id)
  ws.activeId = leaf.id
  ws.view = leaf.id
  refitSoon()
  return leaf
}
// An agent pane: a terminal agent, or a chat agent (ChatPane.vue: Claude
// driven by the main process, no terminal). Both are team members, have a
// state, get messages; only a terminal agent is typed into or restarted.
function isAgentLeaf(leaf) {
  return !!leaf && (leaf.kind === 'agent' || leaf.kind === 'chat')
}
// --- Tessel's built-in browser (BrowserPane.vue) ---------------------------------------
// Panes without a terminal: an editor, a browser page, a chat agent.
function hasNoTerminal(leaf) {
  return !!leaf && (leaf.kind === 'editor' || leaf.kind === 'browser' || leaf.kind === 'chat')
}
function makeBrowserLeaf(id = null, url = BLANK_URL) {
  return reactive({
    type: 'leaf',
    kind: 'browser',
    id: id || newId('pane'),
    title: t('app.pane.browser', 'Browser'),
    url: allowedBrowserUrl(url) || BLANK_URL,
    // Chromium's zoom level of the page, set in the pane (Ctrl+= / Ctrl+-);
    // null: Settings' default (browserZoomLevel).
    zoom: null,
    // Bumped to put the keyboard in its address bar.
    focusAddress: 0,
    // The page makes sound now (BrowserPane: the main process says so); the
    // user muted it (its speaker clicked). Neither is saved.
    audible: false,
    muted: false,
    broadcast: false
  })
}
// A page opens in the workspace's browser pane (the active pane when it is
// one, else the first one); with none yet, or newPane, in a new one: a tab
// of its own above the panes (paneViews.js: no pane is split), which comes
// up. activate: false leaves the active pane and the tab on screen as they
// are (a link opened in the background from a page, like a browser's
// middle-click).
function openInBrowser({ url = BLANK_URL, ws = currentWs.value, newPane = false, focusAddress = false, activate = true, agentSession = false, guestSession = false } = {}) {
  if (!ws) return null
  const target = allowedBrowserUrl(url) || BLANK_URL
  const active = ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
  let leaf = null
  if (!newPane) {
    leaf = active && active.kind === 'browser' ? active : null
    if (!leaf) forEachLeaf(ws.tree, (l) => !leaf && l.kind === 'browser' && sameView(l, active, ws) && (leaf = l))
  }
  if (!leaf) {
    leaf = makeBrowserLeaf(null, target)
    // Opened from a page of the agents' separate session: stays in it.
    if (agentSession) leaf.agentSession = true
    // Opened by a Live Share guest's click (or from such a page): the
    // browser's guest session, none of your logins.
    if (guestSession) leaf.guestSession = true
    keepView(leaf, active, ws)
    ws.tree = addTabLeaf(ws.tree, leaf, makeSplit)
  } else if (target !== BLANK_URL) leaf.url = target
  if (focusAddress || target === BLANK_URL) leaf.focusAddress = (leaf.focusAddress || 0) + 1
  selectWorkspace(ws.id)
  if (activate || !ws.activeId) {
    ws.activeId = leaf.id
    ws.view = leaf.id
  }
  refitSoon()
  return leaf
}
// Each worktree of a project has its own grid of panes (paneViews.js): a
// pane opened from one stays in it.
function sameView(leaf, other, ws) {
  return !other || viewKey(leaf, ws.cwd) === viewKey(other, ws.cwd)
}
function keepView(leaf, from, ws) {
  // And in its group (paneViews.js; an editor or a browser is in all of them).
  if (from && !isTabLeaf(leaf) && !isTabLeaf(from)) leaf.paneGroup = paneGroupOf(ws, from) || undefined
  if (from && viewKey(from, ws.cwd)) leaf.viewPath = leafViewPath(from)
}
// A page in the system browser (http and https only, checked again by main).
function openExternalUrl(url) {
  Promise.resolve(window.shellApi.openExternal ? window.shellApi.openExternal(url) : false)
    .then((ok) => {
      if (!ok) showToast(t('app.port.browserFailed', 'Failed to open browser'), { kind: 'error' })
    })
    .catch(() => showToast(t('app.port.browserFailed', 'Failed to open browser'), { kind: 'error' }))
}
// --- One link router (links/openTarget.js) -------------------------------------------
// A file, folder, image, PDF, web page or mail address clicked on any
// surface does the same thing: the editor, the Files tab, the image viewer,
// the PDF window, the built-in browser (or the system one, Settings >
// Browser; Ctrl+click the other), the mail program.
const samePrefix = (p, root) => {
  if (!p || !root) return false
  const virtual = isRemotePath(root) || isLsharePath(root)
  const norm = (s) => {
    const v = String(s).replace(/[\\/]+/g, '/').replace(/\/+$/, '')
    return virtual ? v : v.toLowerCase()
  }
  const a = norm(p)
  const b = norm(root)
  return !!b && (a === b || a.startsWith(b + '/'))
}
// A folder shown in the side panel's Files tab, unfolded there; false when
// it is not in the project Files shows (the router then opens it elsewhere).
async function revealInFiles(path) {
  if (!samePrefix(path, sideRoot.value)) return false
  showSideTab('files')
  await nextTick()
  await nextTick()
  return !!(sidePanelRef.value && (await sidePanelRef.value.revealInFiles(path)))
}
// A commit link (links/commitLinks.js): the project its repository is in
// (the one shown first, else another open one: its folder, or one of its
// tasks' copies), that project's Changes tab, and the commit selected in
// its Commits section (links/commitFocus.js). false: no open project has it.
function wsRepoRoot(ws) {
  if (ws.remote) return remoteRoot(ws.remote.hostId, ws.remote.path)
  if (ws.liveShare) return lshareRoot(ws.liveShare.project)
  return ws.cwd
}
function wsHoldsRepo(ws, root) {
  if (!ws) return false
  if (ws === currentWs.value && samePrefix(root, sideRoot.value)) return true
  if (samePrefix(root, wsRepoRoot(ws))) return true
  return boardTasks.some((k) => k.wsId === ws.id && k.worktree && k.worktree.path && samePrefix(root, k.worktree.path))
}
function openCommit({ root, commit }) {
  const ws = wsHoldsRepo(currentWs.value, root) ? currentWs.value : workspaces.value.find((w) => wsHoldsRepo(w, root))
  if (!ws) return false
  if (ws.id !== currentWsId.value) selectWorkspace(ws.id)
  requestCommitFocus({ root, commit })
  showSideTab('changes')
  return true
}
function copyCommitHash(text) {
  if (!window.shellApi.writeClipboard) return false
  window.shellApi.writeClipboard(text)
  showToast(t('app.link.commitCopied', 'Copied {{hash}}', { hash: text }), { timeout: 2500 })
  return true
}
const linkRouter = createLinkRouter({
  openInEditor: ({ file, line, col, preview }) => openInTesselEditor({ file, line, col, preview }),
  viewFile: ({ file, label, line }) => viewFile({ file, label, line }),
  openPdf: ({ file, label }) => viewFile({ file, label }),
  readImage: (path) => (window.shellApi.viewImage ? window.shellApi.viewImage(path) : null),
  showImage: (img) => (imageView.value = img),
  imageCopy: (dataUrl) => (window.shellApi.chat && window.shellApi.chat.imageViewCopy ? window.shellApi.chat.imageViewCopy({ dataUrl }) : null),
  revealInFiles,
  openFolder: (path) => (window.shellApi.chatFiles && window.shellApi.chatFiles.open ? window.shellApi.chatFiles.open(path) : false),
  openCommit,
  copyText: copyCommitHash,
  urlMode: () => settings.linksOpenUrlsIn,
  // A new tab of the current project; a Live Share guest's project opens it
  // in the browser's guest session (none of your sign-ins).
  openUrlBuiltin: (url) => {
    const ws = currentWs.value
    if (!ws || !allowedBrowserUrl(url)) return null
    return openInBrowser({ url, ws, newPane: true, guestSession: liveShare.isGuestWs(ws) })
  },
  openUrlSystem: (url) => Promise.resolve(window.shellApi.openExternal ? window.shellApi.openExternal(url) : false),
  openMail: (url) => Promise.resolve(window.shellApi.openExternal ? window.shellApi.openExternal(url) : false),
  notOpened: ({ target, reason }) => {
    const what = target.path || target.url || ''
    if (target.kind === 'commit') return showToast(t('app.link.commitOutside', 'Commit {{hash}} is not in a project open in Tessel.', { hash: target.commit.slice(0, 12) }), { timeout: 5000 })
    if (reason === 'outside') showToast(t('app.link.outside', 'This folder is not in the project shown in Files: {{path}}', { path: what }), { timeout: 5000 })
    else showToast(t('app.link.failed', 'Could not open {{target}}', { target: what }), { kind: 'error', timeout: 5000 })
  }
})
setLinkRouter(linkRouter)
async function openImageTab(img) {
  if (!img) return
  const src = typeof img.src === 'string' && img.src.startsWith('data:image/') ? img.src : null
  const path = typeof img.file === 'string' && img.file ? img.file : null
  const opened = await linkRouter.open(src ? { src, path } : path || img.src, { label: img.title || '' }).catch(() => false)
  if (!opened && img.src) imageView.value = img
}
onBeforeUnmount(() => setLinkRouter(null))
// A link the window itself would open in a new window (a target="_blank"
// link in rendered text): the main process hands it here, to the router.
let stopWindowLinks = null
onMounted(() => {
  if (window.shellApi.links && window.shellApi.links.onOpen) stopWindowLinks = window.shellApi.links.onOpen((url) => openTarget(url))
})
onBeforeUnmount(() => stopWindowLinks && stopWindowLinks())
// A link in a Live Share host's terminal or conversation (liveShareGuestLinks.js):
// filtered as the host's pages are (secrets out, only the origin when one
// shows), opened in that Live Share session's own browser session, never in
// your signed-in one; "Open in my browser" (the toast's button) is your
// choice, with the same filtered address.
function openGuestUrl(raw, { fromId = null, session = null } = {}) {
  const link = guestUrlTarget(raw)
  if (!link) return showToast(t('liveShare.link.notWeb', 'Only web addresses open from a shared pane.'), { timeout: 4000 })
  if (link.local) return showToast(t('liveShare.link.localOnly', 'This address only works on the host’s computer or network: {{url}}', { url: link.url }), { timeout: 6000 })
  const ws = (fromId && wsOfLeaf(fromId)) || currentWs.value
  // No Live Share session known: the browser's guest session (none of your logins).
  const leaf = openInBrowser({ url: link.url, ws, newPane: true, activate: true, guestSession: !session })
  if (leaf && session) leaf.viewPartition = viewPartition(session)
  const text = link.trimmed
    ? t('liveShare.link.openedTrimmed', 'Opened in the Live Share browser (none of your logins), without the parts of the address that looked private.')
    : t('liveShare.link.opened', 'Opened in the Live Share browser (none of your logins).')
  showToast(text, { timeout: 6000, action: { label: t('liveShare.link.openMine', 'Open in my browser'), run: () => openExternalUrl(link.url) } })
}
// --- Chat agents (ChatPane.vue, src/main/chat) -----------------------------------------
// A Claude agent without a terminal: the main process runs claude in its
// stream-json mode; messages (yours, its team's) are turns of their own,
// never typed. Its state comes from the conversation itself.
const CHAT_AGENTS = ['claude', 'codex', 'opencode']
// Claude Code's modes that ask before acting (a pane in Manual keeps one).
const MANUAL_CLAUDE_MODES = ['default', 'acceptEdits', 'plan', 'dontAsk']
// The default title chats had before ("Claude (chat)"…): dropped on restore.
const OLD_CHAT_TITLE = /^\s*(claude|codex|opencode)\s*\(chat\)\s*$/i
const CHAT_AGENT_NAMES = { claude: 'Claude', codex: 'Codex', opencode: 'OpenCode' } // i18n-ignore product names
function makeChatLeaf({ id = null, agentId = 'claude', cwd = null, projectDir = null, sessionId = null, title = null, team = null } = {}) {
  const agent = CHAT_AGENTS.includes(agentId) ? agentId : 'claude'
  return reactive({
    type: 'leaf',
    kind: 'chat',
    id: id || newId('pane'),
    // The agent's name: the pane already shows it is a chat.
    title: title || CHAT_AGENT_NAMES[agent],
    agentId: agent,
    cwd,
    projectDir,
    // Its Claude conversation (resumed when Tessel opens it again).
    sessionId,
    model: null,
    effort: null,
    agentLaunchToken: null,
    team,
    broadcast: false
  })
}
// Each chat pane's status as its events say (starting, idle, working,
// approval, asleep, ended, crashed, signin, untrusted): for the sidebar.
const chatStatus = reactive({})
// Chats whose last turn was interrupted (App's chat events).
const chatInterrupted = reactive({})
// Chats whose background work (shells, sub-agents, monitors) still runs:
// the number of tasks, from their events (else the pane's own count).
const chatBackground = reactive({})
// Conversations recorded in the activity log (see "Conversations" below).
const sentForYouTexts = new Map() // paneId -> texts Tessel sent for you, not recorded again
const chatTurnsSeen = new Map() // paneId -> Set of user message ids recorded
const chatReplies = new Map() // paneId -> Map messageId -> text so far
function chatPaneState(leaf) {
  // What the events said, else the pane's own status (after a reload).
  const st = chatStatus[leaf.id] || leaf.liveStatus
  if (limits[leaf.id]) return 'limited'
  if (st === 'working') return 'working'
  if (st === 'approval') return 'approval'
  if (!st || st === 'starting') return 'unknown'
  // Its turn is over, its background work goes on.
  if (st === 'idle' && (chatBackground[leaf.id] ?? leaf.liveBackground ?? 0) > 0) return 'monitoring'
  if (st === 'idle' && chatInterrupted[leaf.id]) return 'interrupted'
  if (st === 'idle' || st === 'asleep') return attention[leaf.id] ? 'waiting' : 'ready'
  return 'stopped'
}
// A new chat agent next to the active pane (split to the right).
function openChatAgent({ ws = currentWs.value, agent = 'claude', accountId } = {}) {
  if (!ws) return null
  const active = ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
  // A project on an SSH host: the agent runs there, in the project's folder
  // (src/main/chat/remoteProcess.js); its folder is the virtual root.
  const hostRoot = ws.remote ? remoteRoot(ws.remote.hostId, ws.remote.path) : null
  if (ws.remote && agent === 'opencode') {
    showToast(t('app.chat.noOpencodeOnHost', 'OpenCode chats run on this computer only: open a terminal on the host to use OpenCode there.'), { kind: 'error' })
    return null
  }
  // Opened from a worktree's grid: the chat works in that copy.
  const copy = !hostRoot && active && viewKey(active, ws.cwd) ? active.worktree || { path: leafViewPath(active), branch: '' } : null
  const cwd = hostRoot || (copy && copy.path) || ws.cwd || (active && active.cwd) || null
  if (!cwd) {
    showToast(t('app.chat.needFolder', 'A chat agent works in a project folder on this computer: open one first.'), { kind: 'error' })
    return null
  }
  const leaf = makeChatLeaf({ agentId: agent, cwd, projectDir: hostRoot || ws.cwd || null })
  // The account chosen in the + menu (else the default one, when it opens).
  if (!hostRoot && (accountId === null || typeof accountId === 'string')) leaf.accountId = accountId
  // On an SSH host: the host's default account for that agent (Settings).
  if (hostRoot && HOST_ACCOUNT_AGENTS.includes(agent)) {
    const d = defaultHostAccount(ws.remote.hostId, agent)
    const e = d ? hostEntry(ws.remote.hostId, agent, d) : null
    // Known signed out there (its last check): the host's own sign-in, said.
    if (e && (e.state !== 'signed-in' || e.linked)) {
      leaf.hostAccount = null
      showToast(t('app.hostAccount.defaultFallback', 'The default account for {{agent}} on {{host}} cannot be used ({{error}}): it started on the host’s own sign-in.', { agent: agentById(agent)?.name || agent, host: remoteHostLabel(ws.remote.hostId), error: t('app.hostAccount.signedOutThere', 'signed out there') }), { kind: 'warning', timeout: 15000 })
    } else if (d) {
      leaf.hostAccount = d
      leaf.hostAccountFromDefault = true
    }
  }
  if (copy) leaf.worktree = { path: copy.path, branch: copy.branch || '' }
  const split = (orig) => reactive({ type: 'split', id: newId('split'), dir: 'row', sizes: [50, 50], children: [orig, leaf] })
  // Opened from an editor or a browser tab: in its grid, beside the terminal
  // or agent last used there (alone when it has none), on the Terminal tab.
  const anchor = isTabLeaf(active) ? gridLeafFor(ws, active) : active
  leaf.paneGroup = shownPaneGroup(ws) || undefined
  if (anchor) ws.tree = replaceNode(ws.tree, anchor.id, split)
  else ws.tree = ws.tree ? split(ws.tree) : leaf
  if (maximizedId.value && maximizedId.value !== leaf.id) maximizedId.value = null
  selectWorkspace(ws.id)
  ws.activeId = leaf.id
  ws.view = 'terminal'
  numberPanes()
  refitSoon()
  return leaf
}
// Opens (or resumes) a chat pane's Claude with what a Claude terminal would
// get now: permissions (Ask first / Yolo, its folder), model and effort,
// Settings > Agents variables and the provider account. Asked each time it
// opens: never the ones of a previous launch.
async function chatOpen(leaf, { askTrust = true } = {}) {
  const api = window.shellApi.chat
  if (!api || !leaf || leaf.kind !== 'chat') return { ok: false, code: 'failed' }
  // Came with a layout from elsewhere: only the person's first message starts it (ChatPane.vue).
  if (leaf.held === true) return { ok: false, code: 'held' }
  const agentId = CHAT_AGENTS.includes(leaf.agentId) ? leaf.agentId : 'claude'
  const agent = agentById(agentId) || { id: agentId, name: { claude: 'Claude Code', codex: 'Codex', opencode: 'OpenCode' }[agentId] } // i18n-ignore
  // OpenCode takes only a provider/model id.
  const chatModelFor = (model) => (agentId !== 'opencode' || !model || /^[A-Za-z0-9._-]{1,80}\/[A-Za-z0-9._:-]{1,120}$/.test(model) ? model : null)
  // A worker never runs with more than its coordinator did (maxPermissions).
  const narrowed = leaf.maxPermissions === 'manual'
  const permissions = narrowed ? 'manual' : launchPermissions(null, [leaf.projectDir, leaf.cwd], settings.yoloFolders, settings.agentPermissions)
  const sessionValues = launchSessionValues(null, settings.agentSessionOptions, agentId)
  const chatModels = paneModelsFor(agentId, isRemotePath(leaf.cwd))
  const launch = effectiveAgent(agent, settings.agentPrefs, permissions, null, chatModels)
  // A permission mode set in your own arguments (--permission-mode plan).
  const ownMode = agentId === 'claude' ? /--permission-mode[ =](default|acceptEdits|plan|auto|dontAsk)/.exec((launch && launch.args) || '') : null
  const extraEnv = launch && launch.env ? { ...launch.env } : {}
  let accountEnv = {}
  let unsetEnv = []
  if (window.shellApi.accounts && window.shellApi.accounts.launchEnv) {
    const acc = await window.shellApi.accounts.launchEnv(agentId, leaf.accountId).catch(() => null)
    if (!acc || acc.ok === false) return { ok: false, code: 'account', error: (acc && acc.error) || '' }
    if (Array.isArray(acc.unsetEnv)) {
      unsetEnv = acc.unsetEnv.filter((n) => typeof n === 'string')
      const drop = new Set(unsetEnv.map((n) => n.toUpperCase()))
      for (const k of Object.keys(extraEnv)) if (drop.has(k.toUpperCase())) delete extraEnv[k]
    }
    if (acc.env && typeof acc.env === 'object') accountEnv = { ...acc.env }
    leaf.accountId = typeof acc.accountId === 'string' ? acc.accountId : null
  }
  let res
  try {
    res = await api.open({
      paneId: leaf.id,
      agent: agentId,
      cwd: leaf.cwd,
      projectDir: leaf.projectDir,
      resumeId: leaf.sessionId || null,
      // The pane's own choice (its model picker) first, else Settings > Agents
      // (OpenCode: only a provider/model id, which is all it takes).
      // A Claude alias row: its exact model (fable -> claude-fable-5-2).
      model: chatModelFor(agentId === 'claude' ? sentModelId(chatModels, leaf.model || (sessionValues && sessionValues.model) || null) : leaf.model || (sessionValues && sessionValues.model) || null),
      effort: leaf.effort || (sessionValues && sessionValues.effort) || null,
      permissions,
      permissionMode: ownMode && !narrowed ? ownMode[1] : null,
      // The main process enforces the cap too (no bypass, no auto), also on
      // later mode switches; a worker's copy counts as its project only if
      // Tessel made it from the project's own code.
      ...(narrowed ? { maxPermissions: 'manual' } : {}),
      worker: leaf.worker === true,
      // A worker never asks: its folder is trusted already (its project), or it does not start.
      askTrust: askTrust && !leaf.worker,
      // Settings > Agents: a Codex chat's folder trusted in Codex too.
      agentFolderTrust: settings.agentFolderTrust !== false,
      // Settings > Agents: stopped after this many idle minutes (0: never).
      idleMinutes: Number.isInteger(settings.chatIdleMinutes) ? settings.chatIdleMinutes : 30,
      extraEnv,
      accountEnv,
      unsetEnv,
      // On an SSH host: the account folder its terminal ran on (checked in main);
      // the host's default account only when signed in there (else the
      // fallback below, as a terminal pane's).
      ...(isRemotePath(leaf.cwd) && validHostAccount(leaf.hostAccount) ? { hostAccount: leaf.hostAccount, ...(leaf.hostAccountFromDefault ? { hostAccountSignedIn: true } : {}) } : {})
    })
  } catch (err) {
    res = { ok: false, code: 'failed', error: err && err.message }
  }
  // The host's default account can't be used: the host's own sign-in, said.
  if (res && res.code === 'account' && leaf.hostAccountFromDefault) {
    const where = parseRemotePath(leaf.cwd)
    showToast(t('app.hostAccount.defaultFallback', 'The default account for {{agent}} on {{host}} cannot be used ({{error}}): it started on the host’s own sign-in.', { agent: agent.name || agentId, host: where ? remoteHostLabel(where.hostId) : '', error: res.error || t('app.common.unknownError', 'unknown error') }), { kind: 'warning', timeout: 15000 })
    leaf.hostAccount = null
    delete leaf.hostAccountFromDefault
    return chatOpen(leaf, { askTrust })
  }
  if (res && res.ok) {
    leaf.chatPermissions = permissions
    // For the header's mode choice: Yolo is offered only to a chat started in Yolo.
    leaf.chatLaunchYolo = permissions === 'yolo'
    leaf.chatPermissionMode = permissions === 'yolo' ? 'bypassPermissions' : ownMode && !narrowed ? ownMode[1] : 'default'
    if (res.sessionId) leaf.sessionId = res.sessionId
    if (res.launchToken) leaf.agentLaunchToken = res.launchToken
    if (res.model) leaf.model = res.model
    scheduleSave()
  }
  return res || { ok: false, code: 'failed' }
}
// A chat's model, effort or permission mode changed. The permissions it runs
// with follow each successful mode switch: a coordinator switched down to
// Manual starts its next workers in Manual.
async function chatSetOption(leaf, payload) {
  const api = window.shellApi.chat
  if (!api || !leaf || leaf.kind !== 'chat') return { ok: false }
  // A Claude alias row: its exact model (the pane keeps the row's id).
  const sent = leaf.agentId === 'claude' && typeof payload.model === 'string' ? { ...payload, model: sentModelId(paneModelsFor('claude', isRemotePath(leaf.cwd)), payload.model) } : payload
  const res = await api.setOption({ ...sent, paneId: leaf.id })
  if (res && res.ok && payload.permissionMode != null && (res.permissions === 'yolo' || res.permissions === 'manual')) {
    leaf.chatPermissions = res.permissions
    if (typeof res.permissionMode === 'string') leaf.chatPermissionMode = res.permissionMode
    scheduleSave()
  }
  return res
}
// A message for a chat agent (yours, a notice, a worker's brief): given to it
// as a turn by the main process (at once when idle, else after its turn).
function deliverToChat(leafId, text, meta = {}) {
  const api = window.shellApi.chat
  const origin = meta.source === 'you' ? 'user' : 'team'
  const done = (ok) => {
    logMessage(leafId, ok ? 'sent' : 'failed', text, meta)
    if (!ok) forgetSentForYou(leafId, text)
    if (ok && meta.onDelivered) meta.onDelivered()
    if (!ok && meta.onFailed) meta.onFailed()
  }
  if (!api) return done(false)
  // Logged above as your message: the chat's own 'user' event for it is
  // not recorded a second time (recordChatTurn).
  if (origin === 'user') sentForYou(leafId, text)
  const call = origin === 'user' ? api.send({ paneId: leafId, text }) : api.sendTeam({ paneId: leafId, messages: [{ id: newId('msg'), from: 'Tessel', text }] })
  Promise.resolve(call)
    .then((r) => done(!!(r && r.ok)))
    .catch(() => done(false))
}
// --- Orchestration workers as chat agents (orchestrator.js) ---------------------------
// A worker's chat: a pane of its own in its project (or its copy), opened in
// the background like a terminal worker (the pane you are in stays active),
// never with more permissions than its coordinator runs with, never asking to
// trust a folder (a copy counts as its project, trusted or not).
function coordinatorPermissions(coord) {
  if (!coord) return 'manual'
  if (coord.kind === 'chat') return coord.chatPermissions === 'yolo' ? 'yolo' : 'manual'
  return coord.launchYolo ? 'yolo' : 'manual'
}
async function openWorkerChat({ ws, agent, worktree, model, effort, coordinator }) {
  if (!ws || !workspaces.value.includes(ws) || ws.remote || !ws.cwd) return { error: t('app.chat.workerNoFolder', 'a chat worker needs a project folder on this computer'), code: 'failed' }
  const keep = ws.activeId
  const agentId = typeof agent === 'string' ? agent : agent && agent.id
  const leaf = makeChatLeaf({ agentId, cwd: worktree ? worktree.path : ws.cwd, projectDir: ws.cwd })
  leaf.worker = true
  leaf.model = model || null
  leaf.effort = effort || null
  if (worktree) leaf.worktree = worktree
  if (coordinatorPermissions(coordinator) !== 'yolo') leaf.maxPermissions = 'manual'
  // In its coordinator's group (paneViews.js).
  const group = backgroundGroup(ws, coordinator)
  leaf.paneGroup = group || undefined
  const back = holdScreen(ws)
  const target = roomyLeaf(ws, group)
  const split = (orig) => reactive({ type: 'split', id: newId('split'), dir: (target && target.dir) || 'row', sizes: [50, 50], children: [orig, leaf] })
  if (target && target.id) ws.tree = replaceNode(ws.tree, target.id, split)
  else ws.tree = ws.tree ? split(ws.tree) : leaf
  if (!keep && !back) showActive(ws, leaf.id)
  else if (keep && findLeaf(keep)) ws.activeId = keep
  else if (back) back()
  numberPanes()
  refitSoon()
  const res = await chatOpen(leaf, { askTrust: false })
  if (!res || !res.ok) {
    if (findLeaf(leaf.id)) closeLeaf(leaf.id, { force: true })
    return { error: (res && res.error) || (res && res.code) || '', code: (res && res.code) || 'failed' }
  }
  return leaf
}
// The first turn of a chat worker (the fixed start prompt): at once.
function sendChatTurn(paneId, text) {
  const api = window.shellApi.chat
  return api ? api.send({ paneId, text }).catch(() => ({ ok: false })) : Promise.resolve({ ok: false })
}
// team_worker_read for a chat worker: its conversation as text (no more than
// the chat pane itself shows).
async function readChat(paneId, lines) {
  const api = window.shellApi.chat
  if (!api || !findLeaf(paneId)) return null
  // Only the journal's end: enough events for the lines asked.
  const tail = Math.min(2000, Math.max(200, (Number(lines) || 60) * 8))
  const h = await api.history({ paneId, tail }).catch(() => null)
  if (!h || !h.ok) return null
  const events = (h.events || []).map((e) => (e && e.event ? e.event : e))
  return formatChatTranscript(events, lines)
}
// The file viewer's "Open in editor": Tessel's editor (a kept tab).
function openViewedInEditor({ file, line }) {
  fileView.value = null
  openInTesselEditor({ file, line, preview: false })
}
// A link in a viewed file: shown here too, or opened in the editor.
// A link in the modal viewer's Markdown: the link router (a PDF in its
// window, an image in the image viewer, text in the editor); binary files stay put.
function openFromViewer(file) {
  if (!isViewed(file) && fileKind(file) !== 'text') return
  if (!isViewed(file)) fileView.value = null
  linkRouter.open({ path: file })
}

// Closing editor files with unsaved changes: Save, Don't Save or Cancel.
// -> true when closing may go on (saved, or not wanted).
async function askEditorClose(paths) {
  if (!paths.length) return true
  const names = paths.map((p) => fileName(p))
  const answer = await askConfirm({
    title: t('app.unsaved.title', 'Unsaved changes'),
    text:
      paths.length === 1
        ? t('app.unsaved.one', '"{{name}}" has unsaved changes. Do you want to save before closing?', { name: names[0] })
        : t('app.unsaved.many', '{{count}} files have unsaved changes ({{names}}). Do you want to save them before closing?', { count: paths.length, names: `${names.slice(0, 4).join(', ')}${paths.length > 4 ? ', …' : ''}` }),
    confirmLabel: paths.length === 1 ? t('app.unsaved.save', 'Save') : t('app.unsaved.saveAll', 'Save all'),
    altLabel: t('app.unsaved.dontSave', "Don't Save")
  })
  if (answer === 'alt') return true
  if (answer !== true) return false
  return saveDocs(paths)
}
// Editor files with unsaved changes that closing these panes would lose: every
// pane still showing one is among them (two closing panes showing the same
// file lose it too), each file asked about once.
function dirtyEditorPaths(leaves) {
  const editors = leaves.filter((l) => l && l.kind === 'editor')
  const ids = editors.map((l) => l.id)
  const out = []
  for (const l of editors) {
    for (const p of dirtyOnlyIn(ids, (l.files || []).map((f) => docPathOf(f)))) if (!out.some((o) => samePath(o, p))) out.push(p)
  }
  return out
}
// The keyboard goes back to the active pane: its terminal, or its editor.
function focusActiveInput() {
  // The floating terminal shown with the keyboard: it keeps it (the grid's
  // active pane may be hidden under it).
  if (floating.hasKeyboard()) {
    const fta = document.querySelector('.floating-term.open .xterm-helper-textarea')
    if (fta) {
      fta.focus()
      return
    }
  }
  const id = activeId.value
  const ed = id ? getEditorPane(id) : null
  if (ed) {
    ed.focus()
    return
  }
  // A terminal agent shown as a chat: its composer, not the terminal behind it.
  const chatView = document.querySelector('.ws-layer:not(.hidden) .pane.active [data-test="terminal-chat-view"] [contenteditable="true"]')
  if (chatView) {
    chatView.focus()
    return
  }
  const ta = document.querySelector('.ws-layer:not(.hidden) .pane.active .xterm-helper-textarea')
  if (ta) {
    ta.focus()
    return
  }
  // A chat pane: its composer (voice typing types into it).
  const composer = document.querySelector('.ws-layer:not(.hidden) .pane.active[data-pane-kind="chat"] [contenteditable="true"]')
  if (composer) composer.focus()
}

// Jump to file (Ctrl+Shift+J): the current workspace's project files.
const finderOpen = ref(false)
function openFinder() {
  paletteOpen.value = false
  // Its files are on the remote host: nothing local to search.
  if (currentWs.value && currentWs.value.remote) {
    showToast(t('project.remote.unavailable', 'Not available for a remote project yet'))
    return
  }
  finderOpen.value = true
}
// Its folder: the workspace's project, else the active pane's folder.
function finderRoot() {
  if (currentWs.value && currentWs.value.cwd) return currentWs.value.cwd
  const leaf = activeId.value ? findLeaf(activeId.value) : null
  return (leaf && leaf.startDir) || null
}
function openFoundFile({ full, rel }) {
  if (isViewed(full)) return viewFile({ file: full, label: rel })
  openInTesselEditor({ file: full })
}
// Ctrl+Enter in Jump to file: the path into the active pane (quoted when it
// has spaces), e.g. to point an agent at it.
function insertFoundPath({ rel }) {
  const id = activeId.value
  const pane = id && getPane(id)
  if (!pane || !pane.paste) return
  pane.paste(/\s/.test(rel) ? `"${rel}"` : rel)
  focusPane(id)
}
// A quick command (Settings > Quick commands) into a pane: pasted as text
// (safe, bracketed when the program supports it), then Enter if asked.
function runQuickCommand(id, q) {
  const pane = getPane(id)
  if (!pane || !pane.paste) return
  if (q.enter) shellEnterAt[id] = Date.now()
  pane.paste(q.text)
  // An agent can take an Enter right after a paste as a new line (teamDelivery.js).
  if (q.enter) setTimeout(() => pane.submit && pane.submit(), findLeaf(id)?.kind === 'agent' ? 500 : 60)
  focusPane(id)
}
const mcpOpen = ref(false)
// The Skills window (SkillsDialog.vue): agent skills, listed, added, removed.
const skillsOpen = ref(false)
const sessionsOpen = ref(false)
// Launcher's "separate copy" (git worktree) option for agents.
const useWorktree = ref(false)
const worktreeState = reactive({ available: false, reason: null, checking: false })

// Where the launcher opens new panes: 'left' | 'right' | 'down'. Saved.
const placement = ref('right')
const launcher = reactive({ open: false, x: 0, y: 0, targetId: null })
const helpOpen = ref(false)
// The help dialog takes keyboard focus (its search box, so Esc reaches it,
// not the terminal) and hands it back to the active pane when it closes.
watch(helpOpen, (open) => {
  if (!open) nextTick(() => focusActiveInput())
})

// Small, non-blocking notices (errors, "agent is done", folder changes).
const toasts = ref([])
let toastSeq = 0
function showToast(text, opts = {}) {
  const id = ++toastSeq
  toasts.value.push({ id, text, kind: opts.kind || 'info', action: opts.action || null, actions: Array.isArray(opts.actions) ? opts.actions : [] })
  setTimeout(() => dismissToast(id), opts.timeout || 5000)
}
function dismissToast(id) {
  toasts.value = toasts.value.filter((t) => t.id !== id)
}
function runToastAction(t, action = t.action) {
  dismissToast(t.id)
  if (action) action.run()
}
const sidebarEl = ref(null)

// Confirmations in Tessel's own look (window.confirm ignores the theme).
// askConfirm({ title, text, confirmLabel, danger }) resolves to true / false.
// An image shown over Tessel ([Image #N] in a Claude Code pane): { src, title, file }
const imageView = ref(null)
const confirmState = ref(null)
// Import cookies from another browser (CookieImportDialog): opened from a
// browser pane's menu and from Settings > Browser.
const cookieImportOpen = ref(false)
// ifFree: only when no other question is open (null then: nothing asked;
// the open one is never replaced). focusCancel: Cancel has the focus.
function askConfirm(opts) {
  return new Promise((resolve) => {
    if (confirmState.value && opts && opts.ifFree) return resolve(null)
    if (confirmState.value) confirmState.value.resolve(false)
    confirmState.value = { ...opts, resolve }
  })
}
function answerConfirm(ok, checked) {
  const c = confirmState.value
  confirmState.value = null
  // An optional checkbox ("Don't ask again"): its state, before the answer.
  if (c && c.onCheck) c.onCheck(!!checked)
  if (c) c.resolve(ok === 'alt' ? 'alt' : !!ok)
}
provide('askConfirm', askConfirm)
// Settings > AI provider accounts' Restart Claude sessions button (finishClaudeSwitch).
provide('finishClaudeSwitch', () => finishClaudeSwitch(true))
const currentWs = computed(() => wsById(currentWsId.value))

// Teams: named, coloured groups of agents inside a workspace. Each member pane
// keeps its team id (leaf.team); saved with the layout.
const TEAM_COLORS = ['#e0a526', '#3fb6a8', '#c77dd6', '#5b9df5', '#e2724f', '#8fbf4f']
const teams = ref([]) // [{ id, name, color }]
// Panes whose last message was pasted but not seen taken: leafId -> { item }.
// Nothing else is pasted there until the user resolves it.
const unsent = reactive({})
// Team messages waiting to be read, per agent (shown in Sessions).
const teamUnread = reactive({})
// The user's own typing, per pane. Tessel never types into a pane where the
// user has a line in progress (typed, not sent yet) or typed a moment ago:
// what the user writes is the user's, and is never sent for them.
const userDraft = reactive({}) // leafId -> true while a typed line is not sent
const lastUserKey = {}
// Panes found running whose line state is not known (older layout).
const draftUnknown = {}
const USER_QUIET_MS = 8000
function noteUserInput(id, data) {
  const s = String(data || '')
  if (s.includes('\r')) shellEnterAt[id] = Date.now()
  // Terminal replies and arrow keys (ESC [ ..., ESC O ...) are not typing;
  // a paste the user makes (ESC [200~ ... ESC [201~) is.
  const pasted = s.startsWith('\x1b[200~')
  // Keys the user presses that edit the line without typing: Up/Down recall
  // an older entry into it, Delete removes text, so its state is unknown
  // again (the screen can prove it empty later); other navigation keys are
  // activity in that pane.
  if (/^\x1b(?:\[|O)[AB]$|^\x1b\[3~$/.test(s)) {
    lastUserKey[id] = Date.now()
    if (!userDraft[id]) setDraftUnknown(id)
    return
  }
  if (/^\x1b(?:\[|O)[CDHF]$|^\x1b\[[1-8]~$/.test(s)) {
    lastUserKey[id] = Date.now()
    return
  }
  // Other escape sequences (focus, colour and device replies the terminal
  // sends by itself) are not typing; Esc alone is (it clears).
  if (s.length > 1 && s.startsWith('\x1b') && !pasted) return
  if (pasted) {
    lastUserKey[id] = Date.now()
    setDraft(id, true)
    return
  }
  lastUserKey[id] = Date.now()
  if (/[\r\n]/.test(s)) setDraft(id, false)
  // Ctrl+C, Esc, Ctrl+U clear the line in the agent CLIs.
  else if (s === '\x03' || s === '\x1b' || s === '\x15') setDraft(id, false)
  else if (/[^\x00-\x1f\x7f]/.test(s)) setDraft(id, true)
}
// Recorded at once in this window's storage (before the key reaches the
// terminal), so a reload right after a keystroke still knows it.
const DRAFTS_KEY = 'tessel.userDrafts'
function readDrafts() {
  try {
    return JSON.parse(localStorage.getItem(DRAFTS_KEY) || '{}') || {}
  } catch {
    return {}
  }
}
function setDraft(id, on) {
  if (userDraft[id] === on && !draftUnknown[id]) return // already recorded
  userDraft[id] = on
  delete draftUnknown[id]
  const all = readDrafts()
  if (all[id] === on) return
  all[id] = on
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(all))
  } catch {
    // storage unavailable: the pane counts as unknown after a reload
  }
}
// The line may hold something again (history recalled, text deleted):
// unknown, also after a reload (the record is removed at once, before the
// key reaches the terminal).
function setDraftUnknown(id) {
  draftUnknown[id] = true
  const all = readDrafts()
  if (!(id in all)) return
  delete all[id]
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(all))
  } catch {
    // storage unavailable: unknown after a reload anyway
  }
}
// Someone writing right now, in a terminal, a chat or any field: an agent's card does not open over
// it. Keys, and input with no key (dictation); a line typed and not sent counts as well.
const WRITING_MS = 5000
let lastWriting = 0
function noteWriting(event) {
  if (event.type !== 'keydown' || String(event.key).length === 1 || event.key === 'Enter' || event.key === 'Backspace') lastWriting = Date.now()
}
for (const type of ['keydown', 'input', 'compositionupdate']) window.addEventListener(type, noteWriting, true)
onBeforeUnmount(() => {
  for (const type of ['keydown', 'input', 'compositionupdate']) window.removeEventListener(type, noteWriting, true)
})
function userWritingNow() {
  const id = activeId.value
  return Date.now() - Math.max(lastWriting, lastUserKey[id] || 0) < WRITING_MS || !!userDraft[id]
}
function userIsTyping(id) {
  return !!userDraft[id] || Date.now() - (lastUserKey[id] || 0) < USER_QUIET_MS
}


// `tree` and `activeId` always point at the current workspace, so the pane
// operations below work unchanged.
// Each workspace's grids, one per worktree (paneViews.js).
const paneViews = computed(() => Object.fromEntries(workspaces.value.map((w) => [w.id, workspaceViews(w)])))
const tree = computed({
  get: () => (currentWs.value ? currentWs.value.tree : null),
  set: (v) => {
    if (currentWs.value) currentWs.value.tree = v
  }
})
const activeId = computed({
  get: () => (currentWs.value ? currentWs.value.activeId : null),
  set: (v) => {
    if (currentWs.value) currentWs.value.activeId = v
  }
})

// --- Tabs above the panes (paneViews.js, ViewTabs.vue) --------------------------------
// When the worktree view on screen has an editor or a browser pane, tabs show
// above the panes: Terminal (the grid of terminals and agents), then each
// editor and browser, each alone in the whole room. ws.view: the tab chosen
// ('terminal' or a pane's id; shownTab decides from it and the active pane);
// ws.gridId: the terminal or agent last made active (where a pane opened from
// a tab goes, gridLeafFor).
function shownView(ws) {
  return ws ? (paneViews.value[ws.id] || []).find((v) => v.active) || null : null
}
function shownTabOf(ws) {
  const view = shownView(ws)
  return view ? view.shown : 'terminal'
}
// Show a tab of `ws`: 'terminal' (the terminal or agent last used there
// becomes the active pane) or an editor's or a browser's id.
// path: a file of that editor (its tab in the line): it becomes the
// editor's current file.
function showViewTab(ws, id, path = null) {
  if (!ws || !ws.tree) return
  // A group of panes (ViewTabs.vue: 'group:<id>'; the first one is 'terminal').
  if (hasPaneGroups(ws) && (id === 'terminal' || String(id).startsWith('group:'))) {
    const active = ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
    if (!active || !viewKey(active, ws.cwd)) return showPaneGroup(ws, id === 'terminal' ? '' : id.slice(6))
  }
  const before = shownTabOf(ws)
  if (path && id !== 'terminal') {
    const leaf = findLeafIn(ws.tree, id)
    if (leaf && leaf.kind === 'editor' && (leaf.files || []).some((f) => samePath(f.path, path))) {
      const pane = getEditorPane(id)
      if (pane && pane.activate) pane.activate(path)
      else leaf.activePath = path
    }
  }
  if (id === 'terminal') {
    const active = ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
    const target = isTabLeaf(active) ? gridReturnLeaf(ws, active) : null
    ws.view = 'terminal'
    if (target) ws.activeId = target.id
  } else {
    if (!isTabLeaf(findLeafIn(ws.tree, id))) return
    ws.view = id
    ws.activeId = id
  }
  focusAfterTabSwitch(ws, before)
}
// The terminal or agent the keyboard goes back to in `from`'s grid (an
// editor or a browser tab left): the one in full screen there (the one on
// screen), else the one last used (gridLeafFor). tree: where to look (the
// workspace's, or what is left of it).
function gridReturnLeaf(ws, from, tree = ws.tree) {
  const grid = gridLeafFor({ ...ws, tree }, from)
  const max = grid && maximizedId.value && ws.id === currentWsId.value ? findLeafIn(tree, maximizedId.value) : null
  return max && !isTabLeaf(max) && gridKey(ws, max) === gridKey(ws, grid) ? max : grid
}
// A tab's × (or a middle-click): a file of an editor closes in it (asked
// first when it has unsaved changes; its last file closes the editor), an
// editor or a browser closes.
function closeViewTab(id, path = null) {
  const pane = path ? getEditorPane(id) : null
  if (pane && pane.closeTab) pane.closeTab(path)
  else closeLeaf(id)
}
// A preview file's tab double-clicked: it stays open.
function keepViewTab(id, path) {
  const pane = path ? getEditorPane(id) : null
  if (pane && pane.pin) pane.pin(path)
}
// The keyboard follows a tab that came up (a pane's own focus ran while its
// tab was still hidden).
function focusAfterTabSwitch(ws, before) {
  if (ws.id !== currentWsId.value || shownTabOf(ws) === before) return
  refitSoon()
  nextTick(focusActiveInput)
}
// The Terminal tab of a view with no terminal or agent (only editor or
// browser tabs) is on screen: the launcher shows under the tabs. Not in a
// Live Share project (the host's panes only).
function emptyGridShown(ws) {
  const view = shownView(ws)
  return !!view && !view.grid && view.shown === 'terminal' && !liveShare.isGuestWs(ws)
}
// The tabs an editor or a browser pane draws in its header while it is on
// screen ({ leaves, shown }), by pane id.
const paneTabStrips = computed(() => {
  const out = {}
  for (const ws of workspaces.value)
    for (const view of paneViews.value[ws.id] || [])
      for (const leaf of view.tabs) out[leaf.id] = { leaves: view.tabs, shown: view.shown, groups: groupStrip(ws, view) }
  return out
})
// The line of tabs is always there, Terminal first (an editor or a browser
// closed: its tab goes), in a Live Share guest's project too: it holds the
// same tabs, and a guest's Terminal tab shows the host's panes only (the
// tab itself has no action beyond showing them).
const tabsAlways = (ws) => !!ws
// The last terminal or agent made active in each project (gridLeafFor).
watch(
  () => workspaces.value.map((w) => w.activeId),
  () => {
    for (const w of workspaces.value) {
      const leaf = w.activeId && w.tree ? findLeafIn(w.tree, w.activeId) : null
      if (!leaf || isTabLeaf(leaf)) continue
      w.gridId = leaf.id
      if (!hasPaneGroups(w)) continue
      w.gridIds = { ...w.gridIds, [gridKey(w, leaf)]: leaf.id }
      if (!viewKey(leaf, w.cwd)) w.paneGroups.shown = paneGroupOf(w, leaf)
    }
  }
)

// --- Groups of panes (paneViews.js) ---------------------------------------------------
// The terminals and agents of the project folder in groups of the user's own,
// one on screen at a time. Changing group only changes what is drawn: every
// pane stays in the tree, mounted and running (PaneGrid.vue).
// The group whose name is being typed in its tab: { wsId, id } or null.
const paneGroupEdit = ref(null)
const MAX_PANE_GROUPS = 20
const canGroupPanes = (ws) => !!ws && !liveShare.isGuestWs(ws)
// A project's groups, the first one first: [{ id, name }]. None made: [].
function paneGroupList(ws) {
  if (!hasPaneGroups(ws)) return []
  return [{ id: '', name: ws.paneGroups.main }, ...ws.paneGroups.list].map((g, i) => ({ id: g.id, name: g.name || t('app.paneGroups.defaultName', 'Group {{n}}', { n: i + 1 }) }))
}
// What the line of tabs shows of them (ViewTabs.vue): null where there can be
// none (a task copy's view, a Live Share host's project).
function groupStrip(ws, view) {
  if (!canGroupPanes(ws) || view.key !== ':main') return null
  const list = paneGroupList(ws)
  const shown = shownPaneGroup(ws)
  const panes = {}
  if (list.length)
    forEachLeaf(ws.tree, (leaf) => {
      if (isTabLeaf(leaf) || viewKey(leaf, ws.cwd)) return
      const g = (panes[paneGroupOf(ws, leaf)] ||= { count: 0, waiting: 0, working: 0 })
      const state = leaf.kind === 'chat' ? chatPaneState(leaf) : isAgentLeaf(leaf) ? paneState(leaf) : ''
      g.count++
      if (state === 'waiting' || state === 'approval') g.waiting++
      else if (state === 'working') g.working++
    })
  return { wsId: ws.id, shown, full: list.length >= MAX_PANE_GROUPS, list: list.map((g) => ({ ...g, note: paneGroupNote(ws, g.id), count: 0, waiting: 0, working: 0, ...panes[g.id] })) }
}
// Show a group: the pane last used there, or its launcher when it is empty.
function showPaneGroup(ws, id) {
  const before = `${shownTabOf(ws)}|${gridKey(ws, null)}`
  const active = ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
  const here = active && !isTabLeaf(active) && !viewKey(active, ws.cwd) && paneGroupOf(ws, active) === id
  if (!here) {
    ws.activeId = null
    ws.paneGroups.shown = id
    const target = gridLeafFor(ws, null)
    if (target) {
      // Full screen stays, on the pane you go to (as focusPane does).
      if (maximizedId.value && ws.id === currentWsId.value) maximizedId.value = target.id
      ws.activeId = target.id
    } else if (ws.id === currentWsId.value) maximizedId.value = null
  }
  ws.view = 'terminal'
  scheduleSave()
  if (ws.id !== currentWsId.value || before === `${shownTabOf(ws)}|${gridKey(ws, null)}`) return
  refitSoon()
  nextTick(focusActiveInput)
}
// A new group, empty (its launcher shows) or with a pane moved into it; its
// name is typed in its tab.
function newPaneGroup(ws = currentWs.value, paneId = null) {
  if (!canGroupPanes(ws) || !ws.tree || paneGroupList(ws).length >= MAX_PANE_GROUPS) return
  if (!hasPaneGroups(ws)) ws.paneGroups = { main: '', list: [], shown: '' }
  const id = newId('g')
  ws.paneGroups.list.push({ id, name: '' })
  if (paneId) movePaneToGroup(paneId, id)
  else {
    // From a task copy's view: the project folder's comes up.
    ws.activeId = null
    showPaneGroup(ws, id)
  }
  paneGroupEdit.value = { wsId: ws.id, id }
  scheduleSave()
}
function renamePaneGroup(ws, id, name) {
  paneGroupEdit.value = null
  if (!ws || !hasPaneGroups(ws) || name === null) return
  const clean = String(name).trim().slice(0, 60)
  if (id) {
    const g = ws.paneGroups.list.find((x) => x.id === id)
    if (g && clean) g.name = clean
  } else if (clean) ws.paneGroups.main = clean
  scheduleSave()
}
// A pane goes to another group of its project. It keeps its place in the
// tree and keeps running; both grids tile again unless arranged by hand. You
// stay in the group you are in, unless it was its last pane.
function movePaneToGroup(paneId, id) {
  const ws = wsOfLeaf(paneId)
  const leaf = ws && findLeafIn(ws.tree, paneId)
  if (!leaf || !canGroupPanes(ws) || isTabLeaf(leaf) || viewKey(leaf, ws.cwd) || paneGroupOf(ws, leaf) === id) return
  const from = gridKey(ws, leaf)
  const to = groupGridKey(id)
  const tiles = (key) => {
    const grid = pruneTree(ws.tree, inGridOf(ws, key))
    return canAutoTile(ws) && (!grid || grid.type === 'leaf' || autoTileActive(ws, key))
  }
  const retile = [from, to].filter(tiles)
  const wasActive = ws.activeId === paneId
  if (wasActive) ws.paneGroups.shown = paneGroupOf(ws, leaf)
  if (maximizedId.value === paneId) maximizedId.value = null
  leaf.paneGroup = id || undefined
  if (wasActive) {
    ws.activeId = null
    const next = gridLeafFor(ws, null)
    ws.activeId = next ? next.id : paneId
  }
  if (retile.includes(from)) tileWorkspace(ws, from)
  // Last in its new grid, as a new pane is.
  if (retile.includes(to)) {
    ws.tree = tileTree(withoutLeaves(ws.tree, new Set([paneId])), { inView: inGridOf(ws, to), extra: leaf, room: gridRoomSize(ws), makeSplit })
    setGridMode(ws, to, 'tiled')
  }
  refitSoon()
  scheduleSave()
}
// A group taken away: its panes go to the first one, nothing is closed.
function removePaneGroup(ws, id) {
  if (!ws || !hasPaneGroups(ws) || !ws.paneGroups.list.some((g) => g.id === id)) return
  const wasShown = shownPaneGroup(ws) === id
  const retile = canAutoTile(ws) && autoTileActive(ws, '')
  forEachLeaf(ws.tree, (leaf) => {
    if (leaf.paneGroup === id) leaf.paneGroup = undefined
  })
  if (wasShown) ws.paneGroups.shown = ''
  ws.paneGroups.list = ws.paneGroups.list.filter((g) => g.id !== id)
  if (ws.gridModes) delete ws.gridModes[groupGridKey(id)]
  if (!ws.activeId) {
    const next = gridLeafFor(ws, null)
    if (next) ws.activeId = next.id
  }
  if (retile) tileWorkspace(ws, '')
  // The last one gone: the project is as it was before there were any.
  if (!ws.paneGroups.list.length) ws.paneGroups = null
  refitSoon()
  scheduleSave()
}
// --- A group's instruction (paneViews.js) ---------------------------------------------
// Written once for a group (its tab's button), given to each of its agents:
// at once to those there, then to one that joins the group or starts a new
// conversation. A team member reads it with its team messages (never typed
// into its terminal); another agent has it typed once it is quiet.
const groupNoteEdit = ref(null) // { wsId, id, name, note, agents }
function toldGroupNote(v) {
  return v && typeof v === 'object' && typeof v.key === 'string' && v.key && v.key.length <= 120 ? { key: v.key, session: typeof v.session === 'string' ? v.session.slice(0, 80) : '' } : undefined
}
// The agents of a group (the project folder's: a task copy's are in none).
function groupAgents(ws, id) {
  const out = []
  if (ws && ws.tree)
    forEachLeaf(ws.tree, (leaf) => {
      if (isAgentLeaf(leaf) && !viewKey(leaf, ws.cwd) && paneGroupOf(ws, leaf) === id) out.push(leaf)
    })
  return out
}
function editGroupNote(ws, id) {
  if (!canGroupPanes(ws) || !hasPaneGroups(ws)) return
  const group = paneGroupList(ws).find((g) => g.id === id)
  if (!group) return
  groupNoteEdit.value = { wsId: ws.id, id, name: group.name, note: paneGroupNote(ws, id), agents: groupAgents(ws, id).length }
}
// Saved: every agent of the group hears it, also when the words did not
// change (the way to give it again by hand).
function saveGroupNote(text) {
  const edit = groupNoteEdit.value
  groupNoteEdit.value = null
  const ws = edit && wsById(edit.wsId)
  if (!ws || !canGroupPanes(ws) || !hasPaneGroups(ws)) return
  const note = cleanGroupNote(text)
  if (edit.id) {
    const g = ws.paneGroups.list.find((x) => x.id === edit.id)
    if (!g) return
    if (note) g.note = note
    else delete g.note
  } else if (note) ws.paneGroups.mainNote = note
  else delete ws.paneGroups.mainNote
  const agents = groupAgents(ws, edit.id)
  if (note) for (const leaf of agents) delete leaf.groupNoteTold
  scheduleSave()
  syncGroupNotes()
  if (note)
    showToast(
      agents.length === 1
        ? t('app.paneGroups.noteSentOne', 'Instruction saved for “{{name}}” and given to its agent.', { name: edit.name })
        : agents.length
          ? t('app.paneGroups.noteSent', 'Instruction saved for “{{name}}” and given to its {{count}} agents.', { name: edit.name, count: agents.length })
          : t('app.paneGroups.noteSaved', 'Instruction saved for “{{name}}”. Agents you open there will get it.', { name: edit.name }),
      { timeout: 4000 }
    )
  else showToast(t('app.paneGroups.noteRemoved', 'Instruction removed for “{{name}}”.', { name: edit.name }), { timeout: 4000 })
}
// What an agent's group asks of it now: { key, name, note } (key '' for none).
function wantedGroupNote(ws, leaf) {
  if (!canGroupPanes(ws) || !hasPaneGroups(ws) || viewKey(leaf, ws.cwd)) return { key: '', name: '', note: '' }
  const id = paneGroupOf(ws, leaf)
  const note = paneGroupNote(ws, id)
  return { key: groupNoteKey(id, note), name: paneGroupName(ws, leaf), note }
}
function groupNoteText(wanted) {
  // One line: never typed line by line into a terminal.
  const words = wanted.note.split(/\n+/).map((l) => l.trim()).filter(Boolean).join(' / ')
  return `[Tessel] Instruction from the user for the agents of the group of panes "${wanted.name}", yours. It replaces any earlier group instruction and holds until the user changes it; no answer is needed: ${words}` // i18n-ignore
}
const GROUP_NOTE_GONE = '[Tessel] The instruction the user gave your group of panes no longer holds (the user removed it, or moved you out of that group). No answer is needed.' // i18n-ignore
// Each agent whose group's instruction is not the one it was given hears it.
// One that sleeps, waits to be started or is out of usage hears it later.
function syncGroupNotes() {
  for (const ws of workspaces.value) {
    if (!ws.tree || liveShare.isGuestWs(ws)) continue
    forEachLeaf(ws.tree, (leaf) => {
      if (!isAgentLeaf(leaf) || leaf.sleeping || leaf.held || leaf.agentMissing || limits[leaf.id]) return
      const wanted = wantedGroupNote(ws, leaf)
      const step = groupNoteStep(leaf.groupNoteTold, wanted.key, leaf.sessionId)
      if (!step) return
      if (step.told) leaf.groupNoteTold = step.told
      else delete leaf.groupNoteTold
      scheduleSave()
      if (!step.say) return
      const text = step.say === 'set' ? groupNoteText(wanted) : GROUP_NOTE_GONE
      if (leaf.team && noticeAgents([leaf], text, leaf.team, { source: 'tessel', scope: 'group', teamId: leaf.team })) return
      // A new agent needs a moment to start (and may ask to trust the folder).
      const startedAt = Number(leaf.launchedAt) || 0
      deliverToAgent(leaf.id, text, { source: 'tessel', scope: 'group', waitIdle: true, notBefore: Date.now() - startedAt < 8000 ? startedAt + 8000 : 0 })
    })
  }
}
// What it depends on, as one string: a group's words, who is in it, each
// agent's conversation, and whether it can hear it now.
const groupNoteState = computed(() => {
  const out = []
  for (const ws of workspaces.value) {
    if (!ws.tree) continue
    forEachLeaf(ws.tree, (leaf) => {
      if (!isAgentLeaf(leaf)) return
      const key = wantedGroupNote(ws, leaf).key
      const told = leaf.groupNoteTold
      if (!key && !told) return
      out.push([leaf.id, key, leaf.sessionId || '', told ? `${told.key}@${told.session}` : '', leaf.sleeping ? 1 : 0, leaf.held ? 1 : 0, leaf.agentMissing ? 1 : 0, limits[leaf.id] ? 1 : 0].join('|'))
    })
  }
  return out.join('\n')
})
watch(groupNoteState, (now) => now && syncGroupNotes())

// The × of its tab: asked first.
async function askRemovePaneGroup(ws, id) {
  const list = paneGroupList(ws)
  const group = id && list.find((g) => g.id === id)
  if (!group) return
  const ok = await askConfirm({
    title: t('app.paneGroups.removeTitle', 'Remove the group “{{name}}”?', { name: group.name }),
    text: t('app.paneGroups.removeText', 'Nothing is closed: its terminals and agents keep running and go to “{{name}}”.', { name: list[0].name }),
    confirmLabel: t('app.paneGroups.removeConfirm', 'Remove the group')
  })
  if (ok === true) removePaneGroup(ws, id)
}
// A pane's group for a menu, a list or another agent: its name, '' for none.
function paneGroupName(ws, leaf) {
  if (!hasPaneGroups(ws) || !leaf || isTabLeaf(leaf) || viewKey(leaf, ws.cwd)) return ''
  const id = paneGroupOf(ws, leaf)
  return paneGroupList(ws).find((g) => g.id === id)?.name || ''
}
// Where a pane can go (its menu): null when it has no group to be in.
function paneGroupTargets(paneId) {
  const ws = wsOfLeaf(paneId)
  const leaf = ws && findLeafIn(ws.tree, paneId)
  if (!leaf || !canGroupPanes(ws) || isTabLeaf(leaf) || viewKey(leaf, ws.cwd)) return null
  const list = paneGroupList(ws)
  return { list: list.filter((g) => g.id !== paneGroupOf(ws, leaf)), full: list.length >= MAX_PANE_GROUPS }
}
// The group a pane opened in the background goes to: the one of the agent
// that asked for it, else the one on screen.
function backgroundGroup(ws, near) {
  const leaf = near && near.id ? findLeafIn(ws.tree, near.id) : null
  return leaf && !isTabLeaf(leaf) && !viewKey(leaf, ws.cwd) ? paneGroupOf(ws, leaf) : shownPaneGroup(ws)
}
// The pane with the most room in a group (in the whole project when that
// group is empty). -> largestLeaf's, or null.
function roomyLeaf(ws, group) {
  if (!ws.tree) return null
  return largestLeaf((hasPaneGroups(ws) && pruneTree(ws.tree, inGridOf(ws, groupGridKey(group)))) || ws.tree)
}
// An empty group is on screen (no active pane): puts it back after a pane was
// opened in the background. null when that is not what shows.
function holdScreen(ws) {
  if (!ws.tree || ws.activeId || !hasPaneGroups(ws)) return null
  const group = shownPaneGroup(ws)
  return () => {
    if (shownPaneGroup(ws) === group) return
    ws.activeId = null
    ws.paneGroups.shown = group
  }
}
// A pane opened with no active pane to go beside: the project's first one, or
// the first of an empty group. Never in place of the panes already there.
function addFirstPane(ws, leaf) {
  leaf.paneGroup = shownPaneGroup(ws) || undefined
  ws.tree = ws.tree ? makeSplit('row', [ws.tree, leaf], [50, 50]) : leaf
  showActive(ws, leaf.id)
}
// A pane in full screen in a group that is no longer shown would hide the
// one that is.
watch(
  () => (hasPaneGroups(currentWs.value) ? `${currentWsId.value}|${gridKey(currentWs.value, null)}|${maximizedId.value || ''}` : ''),
  (key) => {
    const ws = currentWs.value
    const max = key && maximizedId.value ? findLeafIn(ws.tree, maximizedId.value) : null
    if (max && !isTabLeaf(max) && !viewKey(max, ws.cwd) && paneGroupOf(ws, max) !== shownPaneGroup(ws)) maximizedId.value = null
  }
)

const initError = ref('')
const openMenu = ref(null) // toolbar dropdown: 'layout' | 'agents' | 'issues' | 'more' (a narrow window)
// Looking at the issues asks GitHub now, not at the next turn.
watch(openMenu, (menu) => {
  if (menu === 'issues' || menu === 'more') githubWatch.check(true)
})

// --- The toolbar's room (toolbarFit.js): measured whenever it or its two
// groups change size (a chip comes, the window narrows). The groups are
// measured with everything shown (the tight classes off for the read, back
// on before the frame paints), so a tight toolbar can widen again.
const toolbarEl = ref(null)
const tbLeftEl = ref(null)
const tbRightEl = ref(null)
const toolbarTight = ref(0)
const toolbarTightClass = computed(() => (toolbarTight.value ? { 'tb-tight-1': true, 'tb-tight-2': toolbarTight.value >= 2 } : null))
let toolbarFitObserver = null
function fitToolbar() {
  const bar = toolbarEl.value
  const left = tbLeftEl.value
  const right = tbRightEl.value
  if (!bar || !left || !right) return
  const was = toolbarTight.value
  bar.classList.remove('tb-tight-1', 'tb-tight-2')
  bar.dataset.over = '0'
  // The left group whole: in a narrow window it may shrink (style.css, a long
  // workspace name gives way), and with everything shown for this read the
  // right group squeezed it to nothing; measured at 0 px, the toolbar never
  // went tight enough and the command box lay over the brand's chips.
  const leftShrink = left.style.flexShrink
  left.style.flexShrink = '0'
  const style = getComputedStyle(bar)
  const avail = bar.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0) - 2 * (parseFloat(style.gap) || 0)
  // The separators, then each secondary button in order (toolbarFitPlan
  // hides only as many of the last ones as the room asks).
  let seps = 0
  for (const el of right.querySelectorAll('.toolbar-sep')) seps += el.getBoundingClientRect().width + 2
  const secondaries = Array.from(right.querySelectorAll(':scope > .tb-secondary'), (el) => el.getBoundingClientRect().width + 2)
  const more = right.querySelector('.tb-more')
  const plan = toolbarFitPlan({
    avail,
    left: left.getBoundingClientRect().width,
    right: right.getBoundingClientRect().width,
    seps,
    secondaries,
    more: more ? Math.max(28, more.getBoundingClientRect().width) : 28
  })
  left.style.flexShrink = leftShrink
  if (was >= 1) bar.classList.add('tb-tight-1')
  if (was >= 2) bar.classList.add('tb-tight-2')
  // style.css: the last `over` secondary buttons hidden (data-over).
  bar.dataset.over = String(plan.over)
  if (plan.level !== was) toolbarTight.value = plan.level
}
onMounted(() => {
  if (typeof ResizeObserver !== 'function') return
  toolbarFitObserver = new ResizeObserver(() => fitToolbar())
  for (const el of [toolbarEl.value, tbLeftEl.value, tbRightEl.value]) if (el) toolbarFitObserver.observe(el)
  fitToolbar()
})
onBeforeUnmount(() => {
  if (toolbarFitObserver) toolbarFitObserver.disconnect()
  toolbarFitObserver = null
})

// The top bar's buttons that are shown (Settings > Accessories hides the
// others). Broadcast and click-through stay while they are on: their button is
// how they are turned off.
const barShows = (id) => !settings.toolbarHidden.includes(id) || (id === 'broadcast' && broadcast.value) || (id === 'clickThrough' && clickThrough.value)
const barShowsAny = (...ids) => ids.some(barShows)
const barShowsPin = computed(() => barShows('pin') || (settings.alwaysOnTop && barShowsAny('opacity', 'clickThrough')))

const updateLabel = computed(() => t('app.toolbar.updateVersion', 'Update {{version}}', { version: updateStatus.value.version }))

const gridOptions = [
  { value: '1x2', label: '1 x 2' },
  { value: '2x1', label: '2 x 1' },
  { value: '2x2', label: '2 x 2' },
  { value: '3x2', label: '3 x 2' },
  { value: '3x3', label: '3 x 3' }
]

let counter = 0
function newId(prefix) {
  counter += 1
  return `${prefix}-${counter}-${Math.floor(Math.random() * 1e6)}`
}

// Which agents we can resume, and how. Claude Code, OpenClaude, Gemini and
// Qwen take the id we choose; the others choose theirs, found after they start
// (watchFoundSession) or reported by their hooks (agentResumeLine.js).
const RESUMABLE = ['claude', 'openclaude', 'codex', 'gemini', 'qwen', ...OWN_ID_AGENTS]
const FOUND_AFTER_START = ['codex', ...FOUND_IN_FILES]
function sessionKind(agent) {
  return agent && RESUMABLE.includes(agent.id) ? agent.id : null
}

function newUuid() {
  if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID()
  const b = window.crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// The command that starts an agent: a fresh conversation, or the pane's own
// previous one when `resume` is set and it exists.
// What a pane's agent starts without: the other vendors' connectors for what is connected through
// Tessel (otherConnectors.js), as words for its command line.
async function connectorsOffWords(agentId) {
  const connections = (await window.shellApi.tesselApps?.view().catch(() => null))?.connections
  const words = otherConnectorsOff(agentId, Array.isArray(connections) ? connections.map((c) => c.service) : [])
  return words.length ? ` ${words.join(' ')}` : ''
}
async function agentStartLine(agent, sessionId, resume, accountId, { known = false, hostId = null, hostNoDaemon = null } = {}) {
  // It goes into a command line: whatever cannot be an id never gets there.
  if (sessionId && !safeSessionId(sessionId)) sessionId = null
  const kind = sessionKind(agent)
  // A pane on an SSH host: its conversations are on the host, never in this
  // computer's transcripts. Asked there (never a sign-in): true / false, or
  // null when it can't be told (not connected, too slow, an agent the host
  // check doesn't know).
  const onHost = async (which) =>
    window.shellApi.remoteAgentSessionExists
      ? await window.shellApi.remoteAgentSessionExists(hostId, which, sessionId).then((v) => (typeof v === 'boolean' ? v : null), () => null)
      : null
  if (kind === 'claude' || kind === 'openclaude') {
    // Whether the conversation exists. If we can't check (older app
    // version), assume it does: resume it rather than reuse an id in use.
    // known: listed from an SSH host's own history (its transcript is there,
    // not on this computer).
    const exists = !sessionId
      ? false
      : known
        ? true
        : hostId
          ? kind === 'claude'
            ? await onHost('claude')
            : null
          : kind === 'openclaude'
            ? window.shellApi.agentResumeTarget
              ? !!(await window.shellApi.agentResumeTarget({ agent: kind, sessionId }).catch(() => null))
              : true
            : window.shellApi.claudeSessionExists
              ? await window.shellApi.claudeSessionExists(sessionId, accountId !== undefined ? { accountId } : undefined)
              : true
    // Resuming one that exists (or can't be told): --resume. No transcript
    // yet (you never messaged it): start fresh, same id. Not resuming one
    // that exists ("Resume agents" off), or can't tell: a new id, since
    // Claude Code refuses an id in use and the agent would not start.
    const choice = claudeStartChoice({ sessionId, resume, exists, newId: newUuid })
    const off = kind === 'claude' ? await connectorsOffWords('claude') : ''
    if (choice.resume) return { line: `${agent.command} --resume ${choice.id}${off}`, sessionId: choice.id, resumed: true } // i18n-ignore
    return { line: `${agent.command} --session-id ${choice.id}${off}`, sessionId: choice.id, resumed: false } // i18n-ignore
  }
  if (kind === 'codex') {
    // Without Codex's shared daemon: with it, the team tools lose the pane's
    // identity and are closed after start (see codexSupportsNoDaemon). On a
    // host: what the host's Codex knows (remoteAgentLaunch.js
    // remoteCodexNoDaemon), never this computer's.
    const noDaemon = hostId ? remoteCodexNoDaemon(hostNoDaemon) : !!(window.shellApi.codexNoDaemon && (await window.shellApi.codexNoDaemon().catch(() => false)))
    // No update check at start: its menu takes keystrokes (a reminder's
    // Enter chose "Update now" and Codex quit). Updates: Settings > Agents.
    const bare = ' -c check_for_update_on_startup=false'
    // What is connected through Tessel replaces OpenAI's connector for it, here or on a host.
    const own = (noDaemon ? ' --no-daemon' : '') + bare + (await connectorsOffWords('codex'))
    // On a host: its rollout there (gone: a fresh Codex rather than a resume
    // that fails); can't tell: resumed as here.
    const exists = sessionId && resume && hostId && !known ? await onHost('codex') : null
    const head = codexResumes({ sessionId, resume, exists }) ? `${agent.command} resume ${sessionId}` : agent.command // i18n-ignore
    // On a host, the same line without the flag it was given (bareLine): typed
    // instead if that host's Codex refuses it (createLeaf).
    const withBare = hostId && noDaemon ? { bareLine: head + bare } : {}
    if (head !== agent.command) return { line: head + own, sessionId, resumed: true, ...withBare }
    return { line: head + own, sessionId: null, resumed: false, ...withBare }
  }
  if (kind === 'gemini' || kind === 'qwen') {
    // Like Claude Code: resume if it was written to, else start with this id.
    // On a host: this computer's sessions say nothing; never an id reused.
    if (hostId) {
      const choice = claudeStartChoice({ sessionId, resume, exists: known ? true : null, newId: newUuid })
      if (choice.resume) return { line: `${agent.command} --resume ${choice.id}`, sessionId: choice.id, resumed: true } // i18n-ignore
      return { line: `${agent.command} --session-id ${choice.id}`, sessionId: choice.id, resumed: false } // i18n-ignore
    }
    if (sessionId && resume) {
      const check = kind === 'gemini' ? window.shellApi.geminiSessionExists : window.shellApi.qwenSessionExists
      const exists = check ? await check(sessionId).catch(() => false) : false
      if (exists) return { line: `${agent.command} --resume ${sessionId}`, sessionId, resumed: true } // i18n-ignore
    }
    const id = sessionId || newUuid()
    return { line: `${agent.command} --session-id ${id}`, sessionId: id, resumed: false } // i18n-ignore
  }
  // Antigravity on an SSH host: its conversation is there, so that is where it is asked for.
  // Not known (a slow answer): resumed all the same, as Claude Code and Codex are.
  const onThatHost = hostId && kind === 'antigravity' ? { agentResumeTarget: async () => ((await onHost('antigravity')) === false ? null : {}) } : null
  const args = sessionId && resume ? await resumeArgs(kind, sessionId, onThatHost || window.shellApi) : null
  if (args) return { line: resumeLine(kind, agent.command, args), sessionId, resumed: true }
  return { line: agent.command, sessionId: null, resumed: false }
}

// Codex, OpenCode, Cline and Copilot pick their own session id (so do Kimi,
// Droid, Grok, Pi, Antigravity, Devin and Cursor); find it from their session files after the pane starts (some only create it with your
// first message: looked for during 30 minutes), so the pane can resume it
// next time.
function watchFoundSession(leaf, kind) {
  // On an SSH host, only Antigravity is looked for this way, and there, not in this computer's
  // files (Claude Code picks its id, Codex's comes from its hooks).
  const hostId = leaf.remoteHostId || null
  if (hostId && kind !== 'antigravity') return
  const folder = hostId ? leaf.remotePath : leaf.startDir
  const find = window.shellApi.findAgentSession
    ? (q) => window.shellApi.findAgentSession({ ...q, agent: kind, ...(leaf.accountId !== undefined ? { accountId: leaf.accountId } : {}) })
    : kind === 'codex'
      ? window.shellApi.findCodexSession
      : null
  if (!find || !folder) return
  let tries = 0
  const tick = async () => {
    // On a host, a first message may come hours later: it keeps looking, less often.
    if (leaf.sessionId || !findLeaf(leaf.id) || leaf.agentId !== kind || ++tries > (hostId ? 450 : 120)) return
    const exclude = []
    forEachWsLeaf((l) => {
      if (l.sessionId) exclude.push(l.sessionId)
    })
    try {
      const id = await find({
        ...(hostId ? { hostId } : {}),
        cwd: folder,
        since: leaf.launchedAt,
        exclude,
        latest: !!leaf.launchGuessed,
        activeSince: leaf.launchGuessed ? leaf.attachedAt : 0
      })
      if (id) {
        leaf.sessionId = id
        return
      }
    } catch {
      /* try again */
    }
    setTimeout(tick, tries > 120 ? 120000 : 15000)
  }
  setTimeout(tick, 8000)
}

// The log line of a pane that opened (createLeaf): its steps and their time.
function logPaneOpened(kind, id, ms, steps) {
  if (window.shellApi.log) window.shellApi.log('info', `[pane] ${paneOpenLine(kind, id, ms, steps)}`) // i18n-ignore log
}

async function createLeaf(shellId, agent = null, cwd = null, worktree = null, opts = {}) {
  const projectDir = cwd
  if (worktree && worktree.path) cwd = worktree.path
  const id = opts.id || newId('pane')
  // Where the time goes when a pane opens: one line in the log when it is
  // started (logPaneOpened).
  const paneT0 = performance.now()
  let paneMark = paneT0
  const paneSteps = []
  const paneStep = (name) => {
    const at = performance.now()
    paneSteps.push([name, at - paneMark])
    paneMark = at
  }
  let res = null
  let attached = false
  let restoredText = ''
  // When its terminal's answer came (attach or create): an end heard after it
  // is its end, for a terminal with no process id (ptyStore.js exitOf).
  let answeredAt = null
  // Reopening a pane: its terminal may still be running in the terminal host
  // (after a restart, crash or reload). Re-attach and replay its output.
  // At startup the re-attach was asked ahead (opts.attaching, restoreAttach.js)
  // and its output seeded as its answer came.
  if (opts.id && (opts.attaching || window.shellApi.attachPty)) {
    try {
      const a = opts.attaching ? await opts.attaching : await window.shellApi.attachPty(opts.id)
      if (a && a.ok) {
        res = a
        attached = true
        if (!opts.attaching) seedBuffer(id, a.buffer)
        answeredAt = Number.isFinite(a.answeredAt) ? a.answeredAt : performance.now()
      }
    } catch {
      /* fall back to a new terminal */
    }
  }
  // Settings > Agents: its command, arguments and variables; and the account
  // chosen for it (Settings > AI provider accounts), when there is one.
  // Its model (and effort): the pane's own choice (new pane menu, pane menu >
  // Model), else the agent's default (Settings > Agents), else no flag.
  // A worker (orchestration) starts with the model its coordinator asked for:
  // its flags come from workerLaunchArgs (the one place for a worker's launch
  // options), and it becomes the pane's own choice for its restarts.
  const workerChoice =
    agent && opts.launchOptions
      ? validPaneSessionOptions({
          model: opts.launchOptions.model,
          ...(typeof opts.launchOptions.effort === 'string' && opts.launchOptions.effort ? { effort: opts.launchOptions.effort } : {})
        })
      : null
  let paneChoice = agent ? validPaneSessionOptions(opts.sessionOptions) || workerChoice : null
  let sessionValues = agent ? launchSessionValues(paneChoice, settings.agentSessionOptions, agent.id) : null
  let agentModels = agent ? paneModelsFor(agent.id, !!opts.remoteHostId) : null
  // Ask first or Yolo: the pane's own choice (pane menu > Restart in Yolo),
  // else Yolo in a Yolo folder, else Settings > Agents.
  const panePermissions = opts.permissions === 'manual' || opts.permissions === 'yolo' ? opts.permissions : null
  // An agent on an SSH host: the account folder Tessel made there that it
  // runs on (hostAccounts.js), or null: the agent's own sign-in there. The
  // pane's own (or a launcher's choice: accountId is that folder for a pane
  // on a host); none chosen: the host's default for that agent (Settings),
  // which falls back to the host's own sign-in, said, when it can't be used.
  const onHostAgent = !!(agent && opts.remoteHostId && HOST_ACCOUNT_AGENTS.includes(agent.id))
  const chosenHostAccount = onHostAgent ? hostAccountChoice(opts.hostAccount !== undefined ? opts.hostAccount : opts.accountId) : undefined
  let hostAccount = chosenHostAccount === undefined && onHostAgent ? defaultHostAccount(opts.remoteHostId, agent.id) : chosenHostAccount || undefined
  const hostAccountFromDefault = chosenHostAccount === undefined && !!hostAccount
  // On an SSH host whose own list is known (Codex): a model its agent there
  // does not list (an older version, another account) is not asked for, it
  // would refuse every message. Not the pane's own choice, not the default
  // of Settings, not a worker's: the host's own default runs.
  const hostModels = agent && opts.remoteHostId ? hostModelsFor(opts.remoteHostId, agent.id, hostAccount) : null
  const launchOptions = hostModels ? withoutMissingModel(opts.launchOptions, hostModels) : opts.launchOptions
  if (hostModels) {
    agentModels = hostModels
    paneChoice = validPaneSessionOptions(withoutMissingModel(paneChoice, hostModels))
    sessionValues = withoutMissingModel(launchSessionValues(paneChoice, settings.agentSessionOptions, agent.id), hostModels)
  }
  // A pane on an SSH host reopened when Tessel starts, its terminal gone (the
  // terminal host restarted): it does not connect by itself (no password
  // question nobody asked for). It keeps its place, name and conversation and
  // waits for Connect (or Enter) in the pane (connectLeaf), unless the host's
  // shared connection is already signed in: nothing to ask, it starts now.
  if (!attached && opts.lazyRemote && opts.remoteHostId && !hostShared(opts.remoteHostId)) {
    return reactive({
      type: 'leaf',
      id,
      shellId,
      shellName: shellId,
      title: agent ? agent.name : remoteHostLabel(opts.remoteHostId),
      kind: agent ? 'agent' : 'shell',
      agentId: agent ? agent.id : null,
      agentCommand: agent ? agent.command : null,
      accent: agent ? agent.accent : null,
      worktree: worktree && worktree.path ? { path: worktree.path, branch: worktree.branch } : null,
      backend: 'ssh',
      startDir: opts.startDir || null,
      sessionId: opts.sessionId || null,
      accountId: opts.accountId,
      ...(chosenHostAccount !== undefined ? { hostAccount: chosenHostAccount } : {}),
      launchedAt: opts.launchedAt || null,
      ...(paneChoice ? { sessionOptions: paneChoice } : {}),
      ...(panePermissions ? { permissions: panePermissions } : {}),
      ...(opts.permissionMode ? { permissionMode: opts.permissionMode } : {}),
      remoteHostId: opts.remoteHostId,
      remotePath: opts.remotePath || null,
      // What it printed last time: shown now, and again above the session
      // once it connects.
      restoredText: opts.savedOutput || '',
      savedText: opts.savedOutput || '',
      // How it starts on Connect (the folder and resume, as at restore).
      notConnected: { cwd: projectDir, resume: !!opts.resume },
      // Its agent was missing on the host: after Connect, started only when
      // the host says it is there now (else its card again).
      ...(opts.agentMissing && agent ? { agentMissing: { agent: agent.id, name: remoteAgentName(agent.id), resume: !!opts.resume } } : {}),
      broadcast: true
    })
  }
  const permissions = launchPermissions(panePermissions, [projectDir, cwd], settings.yoloFolders, settings.agentPermissions)
  // A Claude Code pane that asks first, with its mode (a chat continued in a
  // terminal): that mode, unless your own arguments set one.
  const permissionMode = agent && agent.id === 'claude' && permissions === 'manual' && MANUAL_CLAUDE_MODES.includes(opts.permissionMode) ? opts.permissionMode : null
  // What it runs with, flags included (for the signature and the header).
  // The first start of a pane from elsewhere: no Yolo flag, your own arguments included.
  const firstStart = { firstStart: opts.firstStart === true }
  const launchAll = agent ? effectiveAgent(agent, settings.agentPrefs, permissions, sessionValues, agentModels, firstStart) : null
  const launch = workerChoice ? effectiveAgent(agent, settings.agentPrefs, permissions, null, agentModels, firstStart) : launchAll
  // The model flags really added (none when your own arguments set them).
  const modelApplied = !!(launchAll && sessionValues && launchAll.args !== effectiveAgent(agent, settings.agentPrefs, permissions, null, null, firstStart).args)
  const extraEnv = launch ? { ...launch.env } : {}
  let unsetEnv = []
  // The account's own variables go separately, so they are never crowded out
  // by the agent's (at most 50 each).
  let accountEnv = {}
  // The pane keeps the account it started with (saved with the layout): a
  // restart or resume uses that one, not whichever is chosen now. null = the
  // system's own sign-in, chosen on purpose; undefined = not recorded (an
  // older layout, or a new pane): the account chosen now.
  let accountId = !opts.remoteHostId && (typeof opts.accountId === 'string' || opts.accountId === null) ? opts.accountId : undefined
  // The account can't be used: never started on another one without saying
  // so. A saved pane stays in the layout, with the reason and Retry.
  let refused = null
  // Install the system hook definition before a managed account mirrors it.
  // A status setup failure does not prevent the user's agent from launching.
  if (agent && !attached && window.shellApi.prepareAgentStatus) {
    const statusSetup = await window.shellApi.prepareAgentStatus(agent.id, { cursor: settings.cursorStatusHooks === true }).catch(() => null)
    if (statusSetup?.needsReview) showToast(t('app.codexHooks.updated', 'Codex status hooks were updated. Review them in /hooks to enable live status.'), { timeout: 10000 })
    paneStep('status hooks')
  }
  // An agent on an SSH host signs in there: no account of this computer.
  if (agent && !attached && !opts.remoteHostId && window.shellApi.accounts && window.shellApi.accounts.launchEnv) {
    let acc = null
    try {
      acc = await window.shellApi.accounts.launchEnv(agent.id, accountId)
    } catch (err) {
      acc = { ok: false, error: err && err.message }
    }
    if (!acc || acc.ok === false) {
      refused = t('app.account.refused', '{{agent}} was not started: its account could not be used ({{error}}). See Settings > AI provider accounts.', { agent: agent.name || agent.id, error: (acc && acc.error) || t('app.common.unknownError', 'unknown error') })
      if (!opts.keepOnFailure) {
        // Waiting for the sessions an older version started: restarted from here.
        showToast(refused, {
          kind: 'error',
          timeout: 15000,
          action: acc && acc.switchPending ? { label: t('settings.accounts.switchRestart', 'Restart Claude sessions'), run: () => finishClaudeSwitch(true) } : null
        })
        return null
      }
    } else {
      // What the account removes can't come back from the agent's own
      // variables (an ANTHROPIC_API_KEY there would override the account).
      if (Array.isArray(acc.unsetEnv)) {
        unsetEnv = acc.unsetEnv.filter((n) => typeof n === 'string')
        const drop = new Set(unsetEnv.map((n) => n.toUpperCase()))
        for (const k of Object.keys(extraEnv)) if (drop.has(k.toUpperCase())) delete extraEnv[k]
      }
      if (acc.env && typeof acc.env === 'object') accountEnv = { ...acc.env }
      accountId = typeof acc.accountId === 'string' ? acc.accountId : null
    }
    paneStep('account')
  }
  // An agent starting again (opts.restart: restartInPlace) on a host it is
  // connected to: the host's agent check and whether its conversation is
  // there are asked now, beside the terminal's creation (they need neither
  // it nor each other), all within REMOTE_START_BUDGET_MS rather than one
  // wait after the other.
  let earlyCommand = null
  // Whether its conversation is still on the host (main keeps the answer for
  // the start line's own ask): asked once, as early as the host can answer.
  let conversationAsked = false
  const askConversationEarly = () => {
    if (conversationAsked || !agent || !opts.remoteHostId || !opts.sessionId || opts.remoteSession === true || !window.shellApi.remoteAgentSessionExists) return
    const kind = sessionKind(agent)
    if (kind !== 'claude' && !(kind === 'codex' && opts.resume)) return
    conversationAsked = true
    window.shellApi.remoteAgentSessionExists(opts.remoteHostId, kind, opts.sessionId).catch(() => null)
  }
  if (!refused && !attached && opts.restart === true && agent && agent.command && !agent.custom && opts.remoteHostId && launch && launch.command === agent.command && hostShared(opts.remoteHostId)) {
    earlyCommand = remoteAgentCommand(opts.remoteHostId, agent.id, launch.command, { strict: !!opts.agentMissing, restore: true, deadline: paneT0 + REMOTE_START_BUDGET_MS })
    askConversationEarly()
  }
  if (refused) {
    res = { ok: false, error: refused }
  } else if (!attached) {
    try {
      res = await window.shellApi.createPty({ id, shellId, agentId: agent?.id, cols: 80, rows: 24, cwd, projectDir, extraEnv, accountEnv, unsetEnv, hookOptIn: { cursor: settings.cursorStatusHooks === true }, agentFolderTrust: settings.agentFolderTrust !== false, ...(opts.remoteHostId ? { remoteHostId: opts.remoteHostId } : {}), ...(opts.remoteHostId && opts.remotePath ? { remotePath: opts.remotePath } : {}) })
    } catch (err) {
      res = { ok: false, error: err && err.message }
    }
    answeredAt = performance.now()
    paneStep('create terminal')
    // The terminal stopped when the app closed: the pane shows what it last
    // printed above the new session (see TerminalPane).
    restoredText = res && res.ok ? opts.savedOutput || '' : ''
  }
  if (!res || !res.ok) {
    const msg = (res && res.error) || t('app.pane.startFailed', 'Could not start the terminal.')
    showToast(msg, { kind: 'error', timeout: 8000 })
    if (window.shellApi.log) window.shellApi.log('error', `pane ${id} could not start: ${msg}`)
    if (!opts.keepOnFailure) {
      initError.value = msg
      return null
    }
    // Reopening a saved pane: keep it in place so it isn't lost from the
    // layout; it shows the error and a Retry button.
    const failed = reactive({
      type: 'leaf',
      id,
      shellId,
      shellName: shellId,
      title: agent ? agent.name : shellId,
      kind: agent ? 'agent' : 'shell',
      agentId: agent ? agent.id : null,
      agentCommand: agent ? agent.command : null,
      accent: agent ? agent.accent : null,
      worktree: worktree && worktree.path ? { path: worktree.path, branch: worktree.branch } : null,
      backend: 'conpty',
      sessionId: opts.sessionId || null,
      accountId,
      ...(chosenHostAccount !== undefined ? { hostAccount: chosenHostAccount } : {}),
      ...(paneChoice ? { sessionOptions: paneChoice } : {}),
      ...(panePermissions ? { permissions: panePermissions } : {}),
      ...(permissionMode ? { permissionMode } : {}),
      remoteHostId: opts.remoteHostId || null,
      remotePath: (opts.remoteHostId && opts.remotePath) || null,
      failed: msg,
      broadcast: true
    })
    return failed
  }
  const leaf = reactive({
    type: 'leaf',
    id,
    shellId: res.shell.id,
    shellName: res.shell.name,
    title: agent ? agent.name : (res.remoteHost && res.remoteHost.label) || res.shell.name,
    kind: agent ? 'agent' : 'shell',
    agentId: agent ? agent.id : null,
    agentCommand: agent ? agent.command : null,
    accent: agent ? agent.accent : null,
    worktree: worktree && worktree.path ? { path: worktree.path, branch: worktree.branch } : null,
    backend: res.backend || 'winpty',
    windowsBuild: res.windowsBuild,
    pid: res.pid,
    startDir: res.cwd || cwd || null,
    sessionId: null,
    accountId,
    ...(hostAccount ? { hostAccount } : {}),
    // A terminal on a remote host (Settings > SSH Hosts): ssh runs in it.
    remoteHostId: opts.remoteHostId || res.remoteHostId || null,
    // ...in this folder of that host (a remote project).
    remotePath: (opts.remoteHostId && opts.remotePath) || null,
    agentLaunchToken: res.agentLaunchToken || null,
    // How it was launched (Settings > Agents), to show Yolo and whether a
    // restart is needed to apply changed settings.
    launchSig: !attached && launchAll ? launchSignature(launchAll) : null,
    launchYolo: !attached && launch ? launchIsYolo(agent.id, launch) : false,
    // The pane's own model choice (kept with the layout and for restarts).
    ...(paneChoice ? { sessionOptions: paneChoice } : {}),
    // Its own Ask first / Yolo choice (pane menu), for its restarts.
    ...(panePermissions ? { permissions: panePermissions } : {}),
    ...(permissionMode ? { permissionMode } : {}),
    // Started with a chosen model: the header shows it until the agent's
    // conversation answers after this start (its model or effort may differ:
    // what the conversation says is what runs).
    ...(!attached && modelApplied
      ? { modelChoice: { model: sessionValues.model, effort: typeof sessionValues.effort === 'string' ? sessionValues.effort : null, at: Date.now() } }
      : {}),
    launchedAt: Date.now(),
    teamTools: !attached && teamToolsReady,
    toolsVersion: !attached && teamToolsReady ? teamToolsVersion : null,
    // Ended already, or since its answer came (asked ahead at startup, it may
    // have ended before its pane was rebuilt: its end was kept, ptyStore.js).
    exitedAtStart: attached && (!!res.exited || !!exitOf(id, res.pid, answeredAt)),
    answeredAt,
    restoredText,
    broadcast: true
  })
  leaf.attached = attached
  if (res.agentStatusWarning) showToast(res.agentStatusWarning, { timeout: 10000 })
  // Its agent on an SSH host could not get the Tessel tools (team, board,
  // browser, terminal): said in the pane, with Retry, never silently.
  if (res.remoteToolsWarning) noteRemoteToolsMissing(leaf, res.remoteToolsWarning)
  if (attached) {
    // Still running: nothing to start. Keep the pane's conversation id, and
    // if Codex's id wasn't found yet, keep looking for it.
    leaf.sessionId = opts.sessionId || null
    if (opts.launchedAt) leaf.launchedAt = opts.launchedAt
    else {
      // Start time not recorded (older layout): take the latest session
      // from this folder in the last 12 hours.
      // Only a session you use from now on counts, so an unrelated older
      // conversation in the same folder is never picked by mistake.
      leaf.launchedAt = Date.now() - 12 * 3600 * 1000
      leaf.attachedAt = Date.now()
      leaf.launchGuessed = true
    }
    if (opts.startDir) leaf.startDir = opts.startDir
    if (FOUND_AFTER_START.includes(sessionKind(agent)) && !leaf.sessionId) watchFoundSession(leaf, agent.id)
    return leaf
  }
  // Launch the agent CLI once the shell has had a moment to print its prompt.
  // An agent on an SSH host (any of Tessel's own, started by its own
  // command): its install there (Claude: else VS Code's copy), checked first
  // when it was missing or never checked; none: nothing is typed, the pane
  // shows it (its "not installed" card: Install, Check again, Open a shell
  // instead, Cancel) and keeps its conversation id. A pane already missing
  // it (restored, reconnected) starts it only when the host says it is
  // there now. A command of your own (Settings > Agents) is typed as is.
  let launchCommand = launch && launch.command
  // Any other pane resuming a conversation on its host (Connect on a restored
  // pane): asked now that its terminal is there, beside the agent check.
  askConversationEarly()
  if (agent && agent.command && opts.remoteHostId && !agent.custom && launchCommand === agent.command) {
    if (typeof opts.onStartStep === 'function') opts.onStartStep('check')
    launchCommand = await (earlyCommand || remoteAgentCommand(opts.remoteHostId, agent.id, launchCommand, { strict: !!opts.agentMissing, restore: !!opts.id }))
    if (typeof paneStep === 'function') paneStep('host agent check')
    if (!launchCommand) {
      leaf.sessionId = opts.sessionId || null
      leaf.agentMissing = { agent: agent.id, name: remoteAgentName(agent.id), resume: !!opts.resume }
    }
  }
  // Claude Code refuses its Yolo flag as root and never starts: on a host
  // signed in as root it starts in Accept edits instead, and the pane says so
  // (remoteAgentLaunch.js). Codex has no such check.
  let launchArgs = (launch && launch.args) || ''
  if (agent && agent.id === 'claude' && launchCommand && opts.remoteHostId && hasClaudeYoloFlag(launchArgs) && remoteHostIsRoot(opts.remoteHostId, launchCommand)) {
    launchArgs = rootSafeClaudeArgs(launchArgs, permissionMode)
    noteRootNoYolo(leaf, opts.remoteHostId)
  }
  // On an account folder of the host: CLAUDE_CONFIG_DIR / CODEX_HOME before
  // its command (the folder made whole again first). It can't be used (gone,
  // changed outside Tessel, the host not answering): the agent is not started
  // on another account; the pane says why and keeps its shell.
  // The host's default account that can't be used (gone, signed out there,
  // checked as it starts): the host's own sign-in, said (never silently).
  let hostPrefix = ''
  if (agent && launchCommand && hostAccount) {
    const onlySignedIn = hostAccountFromDefault ? [{ signedIn: true }] : []
    const env = window.shellApi.remoteAccounts ? await window.shellApi.remoteAccounts.launchEnv(opts.remoteHostId, agent.id, hostAccount, ...onlySignedIn).catch(() => null) : null
    if (env && env.ok && typeof env.prefix === 'string') hostPrefix = env.prefix
    else if (hostAccountFromDefault) {
      hostAccount = undefined
      showToast(t('app.hostAccount.defaultFallback', 'The default account for {{agent}} on {{host}} cannot be used ({{error}}): it started on the host’s own sign-in.', { agent: agent.name || agent.id, host: remoteHostLabel(opts.remoteHostId), error: (env && env.error) || t('app.common.unknownError', 'unknown error') }), { kind: 'warning', timeout: 15000 })
    } else {
      launchCommand = null
      leaf.sessionId = opts.sessionId || null
      showToast(t('app.hostAccount.refused', '{{agent}} was not started on its account on this host: {{error}} Pane menu > Restart on… starts it on another one.', { agent: agent.name || agent.id, error: (env && env.error) || t('app.common.unknownError', 'unknown error') }), { kind: 'error', timeout: 15000 })
    }
    if (typeof paneStep === 'function') paneStep('host account')
  }
  // Started: the pane keeps the account it started on (its folder, or null:
  // the host's own sign-in), for its restarts; a later default changes it not.
  if (onHostAgent && launchCommand) leaf.hostAccount = hostAccount || null
  // Whether the host's Codex knows --no-daemon (its last check); null: not known.
  const codexDaemonKnown = agent && agent.id === 'codex' && opts.remoteHostId ? hostCodexNoDaemon(remoteAgentTools[opts.remoteHostId]) : null
  if (agent && agent.command && launchCommand) {
    if (opts.remoteHostId && typeof opts.onStartStep === 'function') opts.onStartStep('agent')
    // Claude Code on an SSH host does not stop at "Do you trust this folder?"
    // in a project you added: its trust is written there first, in the config
    // its account reads (main checks the project, the setting and that the
    // host is signed in; a few seconds at most, never a sign-in). Not done:
    // it asks, as before.
    if (agent.id === 'claude' && opts.remoteHostId && opts.remotePath && settings.agentFolderTrust !== false && window.shellApi.remoteAgents && window.shellApi.remoteAgents.preTrust) {
      await window.shellApi.remoteAgents.preTrust({ hostId: opts.remoteHostId, agentId: agent.id, remotePath: opts.remotePath, hostAccount: hostPrefix && hostAccount ? hostAccount : null, enabled: true }).catch(() => null)
      if (typeof paneStep === 'function') paneStep('folder trust')
    }
    const start = await agentStartLine({ ...agent, command: launchCommand }, opts.sessionId || null, !!opts.resume, accountId, {
      known: opts.remoteSession === true && !!opts.remoteHostId,
      hostId: opts.remoteHostId || null,
      // Whether the host's Codex knows --no-daemon (its last check).
      hostNoDaemon: codexDaemonKnown
    })
    leaf.sessionId = start.sessionId
    if (typeof paneStep === 'function') paneStep('start line')
    // Its arguments (or the Yolo flag) at the end: they work with resuming too.
    // A worker's launch options (model, effort, its first prompt) only on a
    // fresh start, through the one helper (src/shared/orchestration.js).
    const ownArgs = typeof (settings.agentPrefs[agent.id] || {}).args === 'string' ? settings.agentPrefs[agent.id].args : ''
    const workerOpts = launchOptions && start.resumed ? { model: launchOptions.model, effort: launchOptions.effort } : launchOptions
    const workerArgs = workerOpts ? workerLaunchArgs(agent.id, workerOpts, { ownArgs, models: agentModels }) : ''
    const extra = opts.remoteHostId ? quoteGlobArgs(workerArgs) : workerArgs
    if (opts.launchOptions) leaf.launchOptions = { model: opts.launchOptions.model || null, effort: opts.launchOptions.effort || null }
    // Relaunched by Tessel itself (opts.wake: resumed in place, restarted for
    // the team tools or an update, a dead pane resumed at start) while team
    // messages wait for it: its first prompt says so, on the command line
    // (nothing typed). Only when messages wait, never over a worker's own
    // first prompt, only with the team tools set up to read them, and only
    // while team wake-ups are on (checked before and after counting, and
    // again when the line is typed).
    let wakeArg = ''
    let waiting = 0
    if (opts.wake && settings.teamWakeUps && teamToolsReady && !(workerOpts && workerOpts.initialPrompt) && wakeLaunchArgs(agent.id, 1)) {
      waiting = await unreadAtLaunch(id, opts.wake.teamId)
      if (settings.teamWakeUps) wakeArg = wakeLaunchArgs(agent.id, waiting)
    }
    // A scheduled automation's run: its first prompt on the command line
    // (automationRunner.js), only on a fresh start.
    const automationArgs =
      opts.automationLaunch && !start.resumed ? automationLaunchArgs(agent.id, { ...opts.automationLaunch, shellId: res.shell && res.shell.id }) : ''
    if (opts.automationLaunch && !automationArgs && !start.resumed) {
      // Checked before the pane opened (the run then fails); never started without it.
      window.shellApi.killPty(id)
      return null
    }
    // An Antigravity IDE conversation continued in a new agy conversation:
    // its first prompt points at the history file (agyContinue.js).
    const continueArgs = opts.agyContinue && agent.id === 'antigravity' && !start.resumed ? agyContinueLaunchArgs(opts.agyContinue.file, res.shell && res.shell.id) : ''
    if (opts.agyContinue && !continueArgs) {
      window.shellApi.killPty(id)
      return null
    }
    const lineWith = (args, startLine = start.line) => {
      const permissionModeArg = permissionMode && !/--permission-mode\b/.test(args) ? ` --permission-mode ${permissionMode}` : '' // i18n-ignore
      return hostPrefix + (args ? `${startLine} ${args}` : startLine) + extra + automationArgs + continueArgs + permissionModeArg
    }
    const base = lineWith(launchArgs)
    setTimeout(() => {
      const withWake = !!wakeArg && !!settings.teamWakeUps
      const full = base + (withWake ? wakeArg : '')
      const line = opts.wrap ? opts.wrap(full) : full
      window.shellApi.writePty(id, `${line}\r`)
      // Safety net: started with the Yolo flag where root was not known (a host
      // with no saved user) and Claude Code refused it: started once more
      // without it, in Accept edits.
      if (opts.remoteHostId && hasClaudeYoloFlag(launchArgs)) {
        const safe = lineWith(rootSafeClaudeArgs(launchArgs, permissionMode)) + (withWake ? wakeArg : '')
        watchRootYoloRefusal(leaf, id, opts.wrap ? opts.wrap(safe) : safe)
      }
      // The same for a host's Codex not known to take --no-daemon, which
      // refuses it (older than 0.156, it has no daemon): its line without the
      // flag, never the install chain again (opts.wrap ran already).
      if (start.bareLine && codexDaemonKnown === null) watchCodexNoDaemonRefusal(leaf, id, opts.remoteHostId, lineWith(launchArgs, start.bareLine) + (withWake ? wakeArg : ''))
      // Recorded only when the prompt really went: it was this launch's reminder.
      if (withWake) {
        noteLaunchWake(id, opts.wake.gen || 0)
        if (window.shellApi.log) window.shellApi.log('info', `team tools: ${agent.name || agent.id} (${id}) relaunched with a first prompt for ${waiting} waiting message(s)`)
      }
    }, 600)
    if (FOUND_AFTER_START.includes(sessionKind(agent)) && !leaf.sessionId) watchFoundSession(leaf, agent.id)
  }
  try {
    logPaneOpened(`${agent ? agent.id : 'shell'} ${opts.remoteHostId ? 'ssh' : 'local'}`, id, performance.now() - paneT0, paneSteps)
  } catch {
    /* only a log line */
  }
  return leaf
}

function replaceNode(node, targetId, make) {
  if (!node) return null
  if (node.type === 'leaf') {
    if (node.id !== targetId) return node
    // A pane restarted, reconnected or turned into a chat stays in its group.
    const next = make(node)
    if (next && next.type === 'leaf' && next !== node && node.paneGroup) next.paneGroup = node.paneGroup
    // And what it was told of its group's instruction (syncGroupNotes).
    if (next && next.type === 'leaf' && next !== node && node.groupNoteTold && !next.groupNoteTold) next.groupNoteTold = node.groupNoteTold
    return next
  }
  return {
    ...node,
    children: node.children.map((c) => replaceNode(c, targetId, make))
  }
}

// The panes that stay keep their share of the room (the sizes follow the
// children; the removed one's share is spread over the others).
function removeLeaf(node, targetId) {
  if (!node) return null
  if (node.type === 'leaf') return node.id === targetId ? null : node
  const kept = []
  node.children.forEach((c, i) => {
    const k = removeLeaf(c, targetId)
    if (k) kept.push({ node: k, size: (node.sizes && node.sizes[i]) || 0 })
  })
  if (kept.length === 0) return null
  if (kept.length === 1) return kept[0].node
  const total = kept.reduce((t, k) => t + k.size, 0)
  const sizes = kept.map((k) => (total > 0 ? (k.size / total) * 100 : 100 / kept.length))
  return { ...node, children: kept.map((k) => k.node), sizes }
}

function forEachLeaf(node, fn) {
  if (!node) return
  if (node.type === 'leaf') fn(node)
  else node.children.forEach((c) => forEachLeaf(c, fn))
}

function forEachWsLeaf(fn) {
  workspaces.value.forEach((w) => forEachLeaf(w.tree, fn))
}

// The pane with this id in a tree, or null (stops at the first match).
function findLeafIn(node, id) {
  if (!node) return null
  if (node.type === 'leaf') return node.id === id ? node : null
  for (const c of node.children) {
    const found = findLeafIn(c, id)
    if (found) return found
  }
  return null
}

// The workspace whose tree contains a pane. Pane operations target the owning
// workspace, so an async PTY spawn still lands in the right place even if the
// user switched workspaces meanwhile.
function wsOfLeaf(leafId) {
  return workspaces.value.find((w) => findLeafIn(w.tree, leafId)) || null
}

function firstLeafId(node) {
  if (!node) return null
  if (node.type === 'leaf') return node.id
  for (const c of node.children) {
    const id = firstLeafId(c)
    if (id) return id
  }
  return null
}
// The pane a restored workspace opens on: the first one not asleep (opening
// a sleeping agent wakes it), else the first one.
function firstAwakeLeafId(node) {
  const awake = (n) => {
    if (!n) return null
    if (n.type === 'leaf') return n.sleeping ? null : n.id
    for (const c of n.children) {
      const id = awake(c)
      if (id) return id
    }
    return null
  }
  return awake(node) || firstLeafId(node)
}

// --- Workspace persistence -------------------------------------------------
// Serialize the live tree into a plain snapshot (no PTYs / pids / runtime ids).
function serializeNode(node) {
  if (!node) return null
  // A Live Share host's pane (another computer's terminal) is never saved.
  if (node.type === 'leaf' && node.backend === 'liveshare') return null
  // An editor pane: its tabs (no terminal).
  if (node.type === 'leaf' && node.kind === 'editor') {
    return {
      type: 'leaf',
      kind: 'editor',
      id: node.id,
      title: node.title || t('app.pane.editor', 'Editor'),
      num: node.num || null,
      paneName: node.paneName || undefined,
      files: (node.files || []).map((f) => ({ path: f.path, preview: !!f.preview })),
      activePath: node.activePath || null,
      viewPath: node.viewPath || undefined
    }
  }
  // A chat agent: its folder and Claude conversation (resumed on restore).
  if (node.type === 'leaf' && node.kind === 'chat') {
    return {
      type: 'leaf',
      kind: 'chat',
      id: node.id,
      title: node.title || null,
      num: node.num || null,
      paneName: node.paneName || undefined,
      agentId: CHAT_AGENTS.includes(node.agentId) ? node.agentId : 'claude',
      cwd: node.cwd || null,
      projectDir: node.projectDir || null,
      sessionId: node.sessionId || null,
      model: node.model || null,
      effort: node.effort || null,
      accountId: node.accountId,
      hostAccount: isRemotePath(node.cwd) ? hostAccountChoice(node.hostAccount) : undefined,
      team: node.team || null,
      worker: node.worker ? true : undefined,
      maxPermissions: node.maxPermissions === 'manual' ? 'manual' : undefined,
      worktree: node.worktree || undefined,
      paneGroup: node.paneGroup || undefined,
      groupNoteTold: toldGroupNote(node.groupNoteTold),
      // Came with a layout from elsewhere: not started until the person writes to it.
      held: node.held === true ? true : undefined
    }
  }
  // A browser pane: its page (no terminal).
  if (node.type === 'leaf' && node.kind === 'browser') {
    return {
      type: 'leaf',
      kind: 'browser',
      id: node.id,
      title: node.title || t('app.pane.browser', 'Browser'),
      num: node.num || null,
      paneName: node.paneName || undefined,
      url: allowedBrowserUrl(node.url) || BLANK_URL,
      zoom: Number.isFinite(node.zoom) ? node.zoom : null,
      viewPath: node.viewPath || undefined,
      agentSession: node.agentSession ? true : undefined,
      guestSession: node.guestSession ? true : undefined,
      hiddenFromGuests: node.hiddenFromGuests ? true : undefined
    }
  }
  if (node.type === 'leaf') {
    return {
      type: 'leaf',
      id: node.id,
      shellId: node.shellId,
      title: node.detected ? node.shellTitle || node.title : node.title,
      broadcast: node.broadcast !== false,
      // An agent started by hand in a shell is saved as that shell (it is
      // detected again after a restart if it still runs there).
      kind: node.detected ? 'shell' : node.kind || 'shell',
      agentId: node.detected ? null : node.agentId || null,
      agentCommand: node.agentCommand || null,
      accent: node.accent || null,
      // Its own zoom (Ctrl+= / Ctrl+-), a step from Settings' font size.
      fontZoom: Number.isInteger(node.fontZoom) && node.fontZoom ? node.fontZoom : undefined,
      worktree: node.worktree || null,
      sessionId: node.sessionId || null,
      // Left out when not recorded (see createLeaf); null is kept.
      accountId: node.detected ? undefined : node.accountId,
      // On an SSH host: the account folder it runs on there (none: the host's own sign-in).
      hostAccount: node.detected || !node.remoteHostId ? undefined : hostAccountChoice(node.hostAccount),
      remoteHostId: node.remoteHostId || undefined,
      remotePath: node.remotePath || undefined,
      // Asleep: restored asleep (no terminal) until you open it.
      sleeping: !node.detected && node.sleeping && Number.isFinite(node.sleeping.at) ? { at: node.sleeping.at, ...(node.sleeping.held === true ? { held: true } : {}) } : undefined,
      titleSet: node.detected ? undefined : node.titleSet || undefined,
      autoTitle: node.detected ? undefined : node.autoTitle || undefined,
      launchedAt: node.launchedAt || null,
      startDir: node.startDir || null,
      num: node.num || null,
      paneName: node.paneName || undefined,
      paneGroup: node.paneGroup || undefined,
      groupNoteTold: toldGroupNote(node.groupNoteTold),
      team: node.team || null,
      teamTools: !!node.teamTools,
      toolsVersion: node.toolsVersion || null,
      // Its own model choice (pane menu > Model), for the next start.
      sessionOptions: node.detected ? undefined : node.sessionOptions || undefined,
      permissions: node.detected ? undefined : node.permissions || undefined,
      worker: !node.detected && node.worker ? true : undefined,
      maxPermissions: !node.detected && node.worker && node.maxPermissions === 'manual' ? 'manual' : undefined,
      permissionMode: node.detected ? undefined : node.permissionMode || undefined,
      launchSig: node.detected ? undefined : node.launchSig || undefined,
      // The model its header showed (paneLastModel.js): shown at once after a
      // restart of Tessel while it still runs.
      lastModel: node.detected || node.kind !== 'agent' ? undefined : savedPaneModel(node.lastModel) || undefined,
      launchYolo: node.detected ? undefined : node.launchYolo || undefined,
      // Claude Code on a root host: started in Accept edits, not Yolo.
      rootNoYolo: node.detected ? undefined : node.rootNoYolo || undefined,
      // Shown as a chat over its terminal (TerminalPane's chat view).
      chatView: !node.detected && node.chatView ? true : undefined,
      // Its agent is not installed on its SSH host: its card comes back.
      agentMissing: !node.detected && node.agentMissing ? true : undefined
    }
  }
  const children = node.children.map(serializeNode)
  if (children.every(Boolean)) {
    return {
      type: 'split',
      dir: node.dir,
      sizes: node.sizes.slice(),
      children
    }
  }
  // Without the panes left out: the others share their room.
  const kept = children.map((c, i) => [c, Number(node.sizes[i]) || 0]).filter(([c]) => c)
  if (kept.length < 2) return kept.length ? kept[0][0] : null
  const total = kept.reduce((sum, [, size]) => sum + size, 0)
  return {
    type: 'split',
    dir: node.dir,
    sizes: kept.map(([, size]) => (total > 0 ? (size / total) * 100 : 100 / kept.length)),
    children: kept.map(([c]) => c)
  }
}

// Rebuild a live tree from a snapshot, spawning a fresh PTY per leaf.
// The worktree grid an editor or a browser pane was in (paneViews.js).
function validViewPath(v) {
  return typeof v === 'string' && v.length > 0 && v.length <= 1000
}
// attaching: the re-attaches asked ahead at startup (restoreAttach.js), or null.
async function deserializeNode(snap, cwd = null, attaching = null, startAsleep = false) {
  const node = await restoreNode(snap, cwd, attaching, startAsleep)
  // Its group of panes (paneViews.js), whatever kind of pane it is.
  if (node && node.type === 'leaf' && typeof snap.paneGroup === 'string' && PANE_GROUP_ID.test(snap.paneGroup)) node.paneGroup = snap.paneGroup
  if (node && node.type === 'leaf' && toldGroupNote(snap.groupNoteTold)) node.groupNoteTold = toldGroupNote(snap.groupNoteTold)
  return node
}
async function restoreNode(snap, cwd, attaching, startAsleep) {
  if (!snap) return null
  // An editor pane comes back with its tabs, without any terminal (a file
  // gone since shows its error in its tab).
  if (snap.type === 'leaf' && snap.kind === 'editor') {
    const files = validSavedFiles(snap.files)
    if (!files.length) return null
    const id = typeof snap.id === 'string' && /^pane-[\w-]+$/.test(snap.id) ? snap.id : null
    const leaf = makeEditorLeaf(id)
    if (typeof snap.title === 'string' && snap.title) leaf.title = snap.title.slice(0, 80)
    if (snap.paneName) leaf.paneName = snap.paneName
    if (Number.isInteger(snap.num) && snap.num > 0) leaf.num = snap.num
    leaf.files = files
    const active = files.find((f) => samePath(f.path, snap.activePath))
    leaf.activePath = (active || files[0]).path
    if (validViewPath(snap.viewPath)) leaf.viewPath = snap.viewPath
    return leaf
  }
  // A chat agent comes back with its conversation (resumed when it opens).
  if (snap.type === 'leaf' && snap.kind === 'chat') {
    const id = typeof snap.id === 'string' && /^pane-[\w-]+$/.test(snap.id) ? snap.id : null
    // A Claude or Codex id (hex and dashes), or an OpenCode one (ses_…).
    const sessionId = typeof snap.sessionId === 'string' && (/^[0-9a-f-]{8,64}$/i.test(snap.sessionId) || (snap.agentId === 'opencode' && /^ses_[A-Za-z0-9]{20,40}$/.test(snap.sessionId))) ? snap.sessionId : null
    const folder = (v) => (typeof v === 'string' && v.length <= 1000 ? v : null)
    if (!folder(snap.cwd)) return null
    const leaf = makeChatLeaf({ id, agentId: CHAT_AGENTS.includes(snap.agentId) ? snap.agentId : 'claude', cwd: folder(snap.cwd), projectDir: folder(snap.projectDir), sessionId, title: typeof snap.title === 'string' && !OLD_CHAT_TITLE.test(snap.title) ? snap.title.slice(0, 200) : null })
    if (snap.paneName) leaf.paneName = snap.paneName
    if (Number.isInteger(snap.num) && snap.num > 0) leaf.num = snap.num
    if (typeof snap.accountId === 'string' || snap.accountId === null) leaf.accountId = snap.accountId
    if (isRemotePath(leaf.cwd) && hostAccountChoice(snap.hostAccount) !== undefined) leaf.hostAccount = hostAccountChoice(snap.hostAccount)
    if (typeof snap.team === 'string') leaf.team = snap.team
    const flag = (v) => (typeof v === 'string' && /^[A-Za-z0-9._:[\]-]{1,60}$/.test(v) ? v : null)
    // OpenCode's models are provider/model.
    const opencodeModel = (v) => (snap.agentId === 'opencode' && typeof v === 'string' && /^[A-Za-z0-9._-]{1,80}\/[A-Za-z0-9._:-]{1,120}$/.test(v) ? v : null)
    leaf.model = flag(snap.model) || opencodeModel(snap.model)
    leaf.effort = flag(snap.effort)
    if (snap.worker === true) leaf.worker = true
    // A worker's cap (its coordinator asked first) is kept; any other chat
    // follows Settings again when Tessel starts (Yolo on: Yolo).
    if (snap.maxPermissions === 'manual' && snap.worker === true) leaf.maxPermissions = 'manual'
    if (snap.worktree && typeof snap.worktree === 'object' && typeof snap.worktree.path === 'string') leaf.worktree = snap.worktree
    if (snap.held === true || restoreHeld) leaf.held = true
    return leaf
  }
  // A browser pane comes back on its page (http(s) only).
  if (snap.type === 'leaf' && snap.kind === 'browser') {
    const id = typeof snap.id === 'string' && /^pane-[\w-]+$/.test(snap.id) ? snap.id : null
    const leaf = makeBrowserLeaf(id, typeof snap.url === 'string' ? snap.url : BLANK_URL)
    if (typeof snap.title === 'string' && snap.title) leaf.title = snap.title.slice(0, 200)
    if (snap.paneName) leaf.paneName = snap.paneName
    if (Number.isInteger(snap.num) && snap.num > 0) leaf.num = snap.num
    // Saved before the compact defaults, 0 was only the default: it follows
    // the new one.
    if (Number.isFinite(snap.zoom) && (snap.zoom !== 0 || settings.compactDefaults)) leaf.zoom = Math.max(-3, Math.min(5, snap.zoom))
    if (validViewPath(snap.viewPath)) leaf.viewPath = snap.viewPath
    if (snap.agentSession === true) leaf.agentSession = true
    if (snap.guestSession === true) leaf.guestSession = true
    if (snap.hiddenFromGuests === true) leaf.hiddenFromGuests = true
    return leaf
  }
  if (snap.type === 'leaf') {
    const agent =
      snap.kind === 'agent' && typeof snap.agentCommand === 'string' && snap.agentCommand
        ? {
            id: snap.agentId,
            name: snap.title || snap.agentId,
            command: snap.agentCommand,
            accent: snap.accent
          }
        : null
    let savedId = typeof snap.id === 'string' && /^pane-[\w-]+$/.test(snap.id) ? snap.id : null
    // One rule, whatever the pane says, for a layout that came from elsewhere
    // (an applied copy or backup; main says so): no agent and no terminal
    // starts until a click. Only a terminal that still runs here comes back
    // running, as it is.
    if (restoreHeld && !restoresAsleep(snap) && !restoresHeldTerminal(snap) && !(await runsStill(savedId, attaching))) {
      savedId = savedId || newId('pane')
      snap = { ...snap, id: savedId, sessionId: safeSessionId(snap.sessionId) ? snap.sessionId : null, sleeping: { at: snap.sleeping && Number.isFinite(snap.sleeping.at) ? snap.sleeping.at : Date.now(), held: true } }
    }
    // Start terminals asleep (Settings > General): at launch, a pane whose
    // terminal no longer runs comes back asleep too; one still running is
    // kept as it is.
    const asleepAtStart = startAsleep && sleepsAtStart(snap) && !(await runsStill(savedId, attaching))
    // An agent put to sleep stays asleep: its pane, conversation, account and
    // copy are kept, no terminal is started until you open it (Wake).
    if (agent && savedId && (restoresAsleep(snap) || asleepAtStart)) {
      const asleep = reactive({
        type: 'leaf',
        id: savedId,
        shellId: snap.shellId,
        shellName: snap.shellId,
        title: snap.title || agent.name,
        kind: 'agent',
        agentId: agent.id,
        agentCommand: agent.command,
        accent: agent.accent || null,
        worktree: snap.worktree && snap.worktree.path ? { path: snap.worktree.path, branch: snap.worktree.branch } : null,
        backend: 'conpty',
        startDir: typeof snap.startDir === 'string' ? snap.startDir : cwd,
        // None yet (asleep at launch): it starts a new conversation on Wake.
        sessionId: safeSessionId(snap.sessionId) ? snap.sessionId : null,
        accountId:
          snap.accountId === null || (typeof snap.accountId === 'string' && /^[\w.-]{1,80}$/.test(snap.accountId))
            ? snap.accountId
            : undefined,
        launchedAt: Number.isFinite(snap.launchedAt) ? snap.launchedAt : null,
        ...(hostAccountChoice(snap.hostAccount) !== undefined && typeof snap.remoteHostId === 'string' ? { hostAccount: hostAccountChoice(snap.hostAccount) } : {}),
        ...(validPaneSessionOptions(snap.sessionOptions) ? { sessionOptions: validPaneSessionOptions(snap.sessionOptions) } : {}),
        // Only a Yolo pin survives a restart of Tessel: an "ask first" pane
        // follows Settings again (Yolo on: every agent starts in Yolo).
        ...(snap.permissions === 'yolo' ? { permissions: 'yolo' } : {}),
        // A worker stays one, with its coordinator's cap.
        ...(snap.worker === true ? { worker: true, ...(snap.maxPermissions === 'manual' ? { maxPermissions: 'manual' } : {}) } : {}),
        restoredText: savedOutput[savedId] || '',
        sleeping: { at: snap.sleeping && Number.isFinite(snap.sleeping.at) ? snap.sleeping.at : Date.now(), ...((snap.sleeping && snap.sleeping.held === true) || restoreHeld ? { held: true } : {}) },
        // On its SSH host again when it wakes (its conversation is there).
        ...(typeof snap.remoteHostId === 'string' && /^ssh-[\w-]{1,60}$/.test(snap.remoteHostId) ? { remoteHostId: snap.remoteHostId } : {}),
        ...(typeof snap.remotePath === 'string' && snap.remotePath.length <= 1024 ? { remotePath: snap.remotePath } : {}),
        broadcast: snap.broadcast !== false,
        ...(snap.chatView === true ? { chatView: true } : {})
      })
      if (snap.paneName) asleep.paneName = snap.paneName
      if (Number.isInteger(snap.num) && snap.num > 0) asleep.num = snap.num
      if (snap.titleSet === true) asleep.titleSet = true
      if (typeof snap.autoTitle === 'string' && snap.autoTitle) asleep.autoTitle = snap.autoTitle.slice(0, 80)
      if (Number.isInteger(snap.fontZoom) && Math.abs(snap.fontZoom) <= 20) asleep.fontZoom = snap.fontZoom
      // Asleep, it stays in its team (else a reload took it out, and a team
      // whose members all slept was gone).
      if (typeof snap.team === 'string') asleep.team = snap.team
      if (snap.teamTools) asleep.teamTools = true
      if (typeof snap.toolsVersion === 'string') asleep.toolsVersion = snap.toolsVersion
      return asleep
    }
    // A terminal asleep at launch: its shell starts when you open it (Wake),
    // in the same folder, with what it showed last time.
    if (!agent && savedId && (asleepAtStart || restoresHeldTerminal(snap))) {
      const asleep = reactive({
        type: 'leaf',
        id: savedId,
        shellId: snap.shellId,
        shellName: snap.shellId,
        title: snap.title || snap.shellId,
        kind: 'shell',
        agentId: null,
        agentCommand: null,
        accent: null,
        worktree: snap.worktree && snap.worktree.path ? { path: snap.worktree.path, branch: snap.worktree.branch } : null,
        backend: 'conpty',
        startDir: typeof snap.startDir === 'string' ? snap.startDir : null,
        restoredText: savedOutput[savedId] || '',
        sleeping: { at: snap.sleeping && Number.isFinite(snap.sleeping.at) ? snap.sleeping.at : Date.now(), ...(restoresHeldTerminal(snap) ? { held: true } : {}) },
        // On its SSH host when it wakes.
        ...(typeof snap.remoteHostId === 'string' && /^ssh-[\w-]{1,60}$/.test(snap.remoteHostId) ? { remoteHostId: snap.remoteHostId } : {}),
        ...(typeof snap.remotePath === 'string' && snap.remotePath.length <= 1024 ? { remotePath: snap.remotePath } : {}),
        broadcast: snap.broadcast !== false
      })
      if (snap.paneName) asleep.paneName = snap.paneName
      if (Number.isInteger(snap.num) && snap.num > 0) asleep.num = snap.num
      if (snap.titleSet === true) asleep.titleSet = true
      if (typeof snap.autoTitle === 'string' && snap.autoTitle) asleep.autoTitle = snap.autoTitle.slice(0, 80)
      if (Number.isInteger(snap.fontZoom) && Math.abs(snap.fontZoom) <= 20) asleep.fontZoom = snap.fontZoom
      if (typeof snap.team === 'string') asleep.team = snap.team
      return asleep
    }
    const leaf = await createLeaf(snap.shellId, agent, cwd, snap.worktree || null, {
      id: savedId,
      ...(savedId && attaching && attaching.get(savedId) ? { attaching: attaching.get(savedId) } : {}),
      savedOutput: snap.id ? savedOutput[snap.id] || '' : '',
      sessionId: safeSessionId(snap.sessionId) ? snap.sessionId : null,
      accountId:
        snap.accountId === null || (typeof snap.accountId === 'string' && /^[\w.-]{1,80}$/.test(snap.accountId))
          ? snap.accountId
          : undefined,
      launchedAt: Number.isFinite(snap.launchedAt) ? snap.launchedAt : null,
      hostAccount: hostAccountChoice(snap.hostAccount),
      startDir: typeof snap.startDir === 'string' ? snap.startDir : null,
      sessionOptions: snap.sessionOptions,
      permissions: snap.permissions === 'yolo' ? 'yolo' : snap.worker === true && snap.maxPermissions === 'manual' ? 'manual' : undefined,
      permissionMode: typeof snap.permissionMode === 'string' ? snap.permissionMode : undefined,
      resume: settings.resumeAgents,
      remoteHostId: typeof snap.remoteHostId === 'string' && /^ssh-[\w-]{1,60}$/.test(snap.remoteHostId) ? snap.remoteHostId : undefined,
      remotePath: typeof snap.remotePath === 'string' && snap.remotePath.length <= 1024 ? snap.remotePath : undefined,
      // Its terminal gone: it waits for Connect instead of signing in now.
      lazyRemote: true,
      keepOnFailure: true,
      // Its agent was missing on the host: started only if the host says it
      // is there now, else its card again (never a failing command typed).
      ...(snap.agentMissing === true && agent ? { agentMissing: true } : {}),
      // A team member started again (its terminal was gone): team messages
      // waiting for it go in its first prompt (see createLeaf).
      ...(typeof snap.team === 'string' ? { wake: { teamId: snap.team, gen: 0 } } : {})
    })
    if (!leaf) return null
    if (snap.paneName) leaf.paneName = snap.paneName
    if (Number.isInteger(snap.num) && snap.num > 0) leaf.num = snap.num
    if (snap.worker === true && agent) {
      leaf.worker = true
      if (snap.maxPermissions === 'manual') leaf.maxPermissions = 'manual'
    }
    if (snap.teamTools) leaf.teamTools = true
    if (typeof snap.toolsVersion === 'string') leaf.toolsVersion = snap.toolsVersion
    // Still running since before: it keeps how it was launched.
    // Still running since before: its header shows the model it showed until
    // it is read again.
    if (leaf.attached && leaf.kind === 'agent' && savedPaneModel(snap.lastModel)) leaf.lastModel = savedPaneModel(snap.lastModel)
    if (leaf.attached && typeof snap.launchSig === 'string') {
      leaf.launchSig = snap.launchSig.slice(0, 20000)
      leaf.launchYolo = snap.launchYolo === true
      if (snap.rootNoYolo === true) {
        leaf.rootNoYolo = true
        leaf.launchYolo = false
      }
    }
    // Its terminal still running (the shell its agent was missing from):
    // its card again, with its conversation id.
    if (leaf.attached && snap.agentMissing === true && leaf.kind === 'agent' && leaf.remoteHostId && !leaf.agentMissing) {
      leaf.agentMissing = { agent: leaf.agentId, name: remoteAgentName(leaf.agentId), resume: !!settings.resumeAgents && !!leaf.sessionId }
    }
    if (snap.titleSet === true) leaf.titleSet = true
    if (typeof snap.autoTitle === 'string' && snap.autoTitle) leaf.autoTitle = snap.autoTitle.slice(0, 80)
    if (Number.isInteger(snap.fontZoom) && Math.abs(snap.fontZoom) <= 20) leaf.fontZoom = snap.fontZoom
    // Still running: its line is what was saved. Unknown (an older layout):
    // no automatic reminder until the user sends or clears a line there.
    // Still running: its line is what this window recorded; nothing
    // recorded = unknown (no automatic reminder until the user sends or
    // clears a line there). A new terminal starts with an empty line.
    if (leaf.attached) {
      const saved = readDrafts()[leaf.id]
      if (saved === true) userDraft[leaf.id] = true
      else if (saved !== false) draftUnknown[leaf.id] = true
    }
    if (snap.title) leaf.title = snap.title
    // An older version named the pane after its conversation: the agent's
    // name comes back (the conversation's title shows beside it).
    if (leaf.kind === 'agent' && !leaf.titleSet && leaf.autoTitle && leaf.title === leaf.autoTitle) {
      const preset = agents.value.find((a) => a.id === leaf.agentId)
      if (preset && preset.name) leaf.title = preset.name
    }
    leaf.broadcast = snap.broadcast !== false
    if (typeof snap.team === 'string') leaf.team = snap.team
    if (snap.chatView === true && leaf.kind === 'agent') leaf.chatView = true
    return leaf
  }
  const children = []
  for (const child of snap.children || []) {
    const built = await deserializeNode(child, cwd, attaching, startAsleep)
    if (built) children.push(built)
  }
  if (!children.length) return null
  if (children.length === 1) return children[0]
  const sizes =
    Array.isArray(snap.sizes) && snap.sizes.length === children.length
      ? snap.sizes.slice()
      : children.map(() => 100 / children.length)
  return reactive({ type: 'split', id: newId('split'), dir: snap.dir, sizes, children })
}

// The first start of a pane held since a layout came from elsewhere asks first, whatever its pin,
// Settings or a Yolo folder say: what it is, and where, may not be what those were decided for. The
// person chooses Yolo from its menu if they want it (restartWithPermissions).
const heldFirstStart = (leaf) => !!leaf && (leaf.held === true || (!!leaf.sleeping && leaf.sleeping.held === true))
function firstStartPermissions(leaf) {
  if (heldFirstStart(leaf)) return 'manual'
  // A worker keeps its coordinator's cap, unless the person chose Yolo for it.
  return leaf.permissions || (leaf.maxPermissions === 'manual' ? 'manual' : undefined)
}
// This start follows a layout from elsewhere (restoreOrSeedLayout asks main): see deserializeNode.
let restoreHeld = false
function holdRestore(held) {
  restoreHeld = !!held
}
// A saved agent put to sleep comes back asleep (no terminal) when it has
// its pane id and a conversation to resume. One held until a click needs no
// conversation, and what its id says changes nothing: it stays asleep, and an
// id that could add to a command line is dropped (deserializeNode).
function restoresAsleep(snap) {
  return (
    !!snap &&
    snap.kind === 'agent' &&
    !!snap.agentCommand &&
    typeof snap.id === 'string' &&
    /^pane-[\w-]+$/.test(snap.id) &&
    !!snap.sleeping &&
    Number.isFinite(snap.sleeping.at) &&
    (!!safeSessionId(snap.sessionId) || snap.sleeping.held === true)
  )
}
// A terminal held since a layout came from elsewhere: its shell starts when you click Wake.
function restoresHeldTerminal(snap) {
  return (
    !!snap &&
    snap.type === 'leaf' &&
    !['editor', 'chat', 'browser'].includes(snap.kind) &&
    !(snap.kind === 'agent' && typeof snap.agentCommand === 'string' && snap.agentCommand) &&
    typeof snap.id === 'string' &&
    /^pane-[\w-]+$/.test(snap.id) &&
    !!snap.sleeping &&
    Number.isFinite(snap.sleeping.at) &&
    snap.sleeping.held === true
  )
}
// Its terminal still runs in the terminal host (the answer asked ahead at
// startup, restoreAttach.js).
async function runsStill(id, attaching) {
  const asked = id && attaching ? attaching.get(id) : null
  if (!asked) return false
  try {
    const a = await asked
    return !!(a && a.ok)
  } catch {
    return false
  }
}
// A saved leaf whose terminal may still run in the terminal host: re-attached
// when it is restored (createLeaf), so asked ahead at startup.
function restoresTerminal(snap) {
  return (
    !!snap &&
    snap.type === 'leaf' &&
    !['editor', 'chat', 'browser'].includes(snap.kind) &&
    typeof snap.id === 'string' &&
    /^pane-[\w-]+$/.test(snap.id) &&
    !restoresAsleep(snap) &&
    !restoresHeldTerminal(snap)
  )
}

let persistReady = false
let saveTimer = null
function scheduleSave() {
  if (!persistReady) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(saveLayoutNow, 500)
}

// Write the layout right away (also used before an update restarts the app).
function saveLayoutNow() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  // A Live Share project (another computer's screen) is never saved.
  const saved = workspaces.value.filter((w) => !w.liveShare)
  if (!persistReady || !saved.length) return
  // JSON round-trip: IPC can only send plain data, and some values here
  // (custom agents, worktree info) are Vue reactive proxies.
  const snapshot = {
    version: 2,
    selectedShell: selectedShell.value,
    broadcast: broadcast.value,
    sidebarCollapsed: sidebarCollapsed.value,
    sidebarWidth: sidebarWidth.value,
    taskPanelWidth: taskPanelWidth.value,
    taskPanelOpen: taskPanelOpen.value,
    sidePanelTab: sideTab.value,
    sideBrowsers: saveSideBrowsers(sideBrowsers.value),
    currentIndex: Math.max(
      0,
      saved.findIndex((w) => w.id === currentWsId.value)
    ),
    placement: placement.value,
    teams: teams.value,
    settings: { ...settings },
    workspaces: saved.map((w) => ({
      id: w.id,
      name: w.name,
      cwd: w.cwd || null,
      ...(w.remote ? { remote: { hostId: w.remote.hostId, path: w.remote.path } } : {}),
      ...(w.group ? { group: { repos: w.group.repos.map((r) => ({ path: r.path, name: r.name })) } } : {}),
      ...(w.fromCopy === true ? { fromCopy: true } : {}),
      // Auto-tile: the grids arranged by hand (paneGrid.js).
      ...gridModeFields(w),
      // Its groups of panes (paneViews.js).
      ...(hasPaneGroups(w) ? { paneGroups: savedPaneGroups(w.paneGroups) } : {}),
      tree: serializeNode(w.tree)
    }))
  }
  try {
    const text = JSON.stringify(snapshot)
    // Many changes never reach the saved layout (a pane's process id, its
    // restart count, a team's poll state): the same snapshot is not written
    // again.
    if (text === lastLayoutText) return
    lastLayoutText = text
    window.shellApi.saveLayout(JSON.parse(text))
  } catch (err) {
    console.error('Could not save the layout', err)
  }
}
let lastLayoutText = ''

// --- Auto-tile (paneGrid.js): a new pane lays out the terminals and agents of
// its grid (its copy's, paneViews.js) again as an equal grid, the new one
// last. ws.gridModes: { [grid key]: 'manual' | 'tiled' }: 'manual' once that
// grid was arranged by hand (a divider moved, a split asked in a direction,
// a pane put at a place), 'tiled' once tiled; a grid not in it (an older
// layout) is tiled only when it already is a grid.
let lastRoomSize = { w: 1600, h: 900 }
function setGridMode(ws, key, mode) {
  if (!ws) return
  if (!ws.gridModes || typeof ws.gridModes !== 'object') ws.gridModes = {}
  ws.gridModes[key] = mode
}
// The room the grid has on screen (pixels); the last one seen when its tab is
// not on screen.
function gridRoomSize(ws) {
  try {
    const el = document.querySelector(`.ws-layer[data-ws="${CSS.escape(ws.id)}"] .view-layer:not(.hidden) .view-grid .view-room`) // i18n-ignore
    if (el && el.clientWidth > 50 && el.clientHeight > 50) lastRoomSize = { w: el.clientWidth, h: el.clientHeight }
  } catch {
    /* keep the last one */
  }
  return lastRoomSize
}
// Settings > Terminal, "Tile new panes in a grid"; never on a Live Share
// guest's screen (the host's layout).
function canAutoTile(ws) {
  return !!ws && !!settings.tileNewPanes && !liveShare.isGuestWs(ws)
}
// The terminals and agents of one grid of the project: its copy's (key:
// or group's: paneViews.js gridKey), editor and browser tabs aside.
const inGridOf = (ws, key) => (leaf) => !isTabLeaf(leaf) && gridKey(ws, leaf) === key
// The grid on screen (the active pane's copy).
function shownGridKey(ws) {
  const leaf = ws && ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
  return ws ? gridKey(ws, leaf) : ''
}
// Is this grid the tiled kind (false: arranged by hand)?
function autoTileActive(ws, key = shownGridKey(ws)) {
  const mode = ws.gridModes ? ws.gridModes[key] : null
  if (mode === 'manual') return false
  if (mode === 'tiled') return true
  return isNearGrid(pruneTree(ws.tree, inGridOf(ws, key)))
}
// The grid's panes (plus `extra`, last) as an equal grid, as square as the
// room allows. The panes keep running and stay mounted (PaneGrid.vue): only
// the tree changes.
function tileWorkspace(ws, key = shownGridKey(ws), extra = null) {
  const before = ws.tree
  ws.tree = tileTree(ws.tree, { inView: inGridOf(ws, key), extra, room: gridRoomSize(ws), makeSplit })
  if (ws.tree === before) return false
  setGridMode(ws, key, 'tiled')
  refitSoon()
  return true
}
// "Arrange panes in a grid" (the palette, a pane's menu): that pane's grid,
// else the one on screen, tiled now (order kept); new panes then tile too.
function arrangePanes(ws = currentWs.value, fromId = null) {
  if (!canArrangePanes(ws, fromId)) return
  const from = fromId ? findLeafIn(ws.tree, fromId) : null
  if (tileWorkspace(ws, from ? gridKey(ws, from) : shownGridKey(ws))) scheduleSave()
}
// Two panes or more in that grid, in a project of yours.
function canArrangePanes(ws, fromId = null) {
  if (!ws || !ws.tree || liveShare.isGuestWs(ws)) return false
  const from = fromId ? findLeafIn(ws.tree, fromId) : null
  if (from && isTabLeaf(from)) return false
  const key = from ? gridKey(ws, from) : shownGridKey(ws)
  let count = 0
  forEachLeaf(ws.tree, (leaf) => inGridOf(ws, key)(leaf) && count++)
  return count > 1
}

async function splitLeaf(
  leafId,
  dir,
  agent = null,
  shellId = selectedShell.value,
  worktree = null,
  opts = {}
) {
  const ws = wsOfLeaf(leafId) || currentWs.value
  // A Live Share project: a pane you split there opens on the host's
  // computer; anything else this computer would run (a tool, a session, an
  // SSH connection) is not opened there.
  if (liveShare.isGuestWs(ws)) {
    if (opts.onHost) liveShare.openOnHost(agent ? { kind: 'agent', agent: agent.id } : { kind: 'terminal' }, ws)
    else liveShare.notHere()
    return null
  }
  // Split from an editor or a browser tab (paneViews.js): the new pane goes
  // in that tab's grid, beside the terminal or agent last used there (alone
  // in the grid when it has none), and the Terminal tab comes up
  // (showActive).
  let besideAll = false
  const fromTab = ws ? findLeafIn(ws.tree, leafId) : null
  if (isTabLeaf(fromTab)) {
    const grid = gridLeafFor(ws, fromTab)
    if (grid) leafId = grid.id
    else besideAll = true
  }
  // A pane you open next to one in a worktree's grid works in that worktree
  // and stays in its grid (paneViews.js).
  if (opts.inheritView && !worktree && !opts.cwd && ws) {
    const from = findLeafIn(ws.tree, leafId)
    if (from && viewKey(from, ws.cwd)) worktree = from.worktree ? { path: from.worktree.path, branch: from.worktree.branch } : { path: leafViewPath(from), branch: '' }
  }
  // In the group of the pane it is split from (opts.group: in that one).
  const beside = !besideAll && ws ? findLeafIn(ws.tree, leafId) : null
  const group = !ws ? '' : typeof opts.group === 'string' ? opts.group : beside && !viewKey(beside, ws.cwd) ? paneGroupOf(ws, beside) : shownPaneGroup(ws)
  const leaf = await createLeaf(shellId, agent, opts.cwd || (ws && ws.cwd), worktree, wsLeafOpts(ws, opts))
  if (!leaf) return
  if (group) leaf.paneGroup = group
  if (!ws || !workspaces.value.includes(ws)) {
    // The workspace is gone meanwhile: do not leave its terminal running.
    window.shellApi.killPty(leaf.id)
    return
  }
  // Settings > Terminal, "Tile new panes in a grid": the panes of its grid
  // are laid out again as an equal grid, the new one last (paneGrid.js). A
  // grid arranged by hand keeps its shape: the largest pane is split along
  // its longer side. A split asked for in a direction (opts.exact: the
  // pane's menu, the split shortcuts, a side picked in the + menu) is made
  // as asked, and the layout is then the user's own.
  if (opts.exact) setGridMode(ws, gridKey(ws, leaf), 'manual')
  else if (canAutoTile(ws)) {
    const key = gridKey(ws, leaf)
    const grid = pruneTree(ws.tree, inGridOf(ws, key))
    // One pane (or none) is a grid whatever was done before.
    if (!grid || grid.type === 'leaf' || autoTileActive(ws, key)) {
      tileWorkspace(ws, key, leaf)
      showActive(ws, leaf.id)
      return leaf
    }
    const room = gridRoomSize(ws)
    const big = largestLeaf(grid, room.w, room.h)
    if (big && big.id) {
      leafId = big.id
      dir = big.dir
      opts = { ...opts, before: false }
      besideAll = false
    }
  }
  // The pane it was split from was closed meanwhile (or is a tab whose grid
  // is empty): the new pane goes next to what is there (or is the whole
  // workspace), never lost.
  if (besideAll || !findLeafIn(ws.tree, leafId)) {
    ws.tree = ws.tree
      ? reactive({ type: 'split', id: newId('split'), dir, sizes: [50, 50], children: opts.before ? [leaf, ws.tree] : [ws.tree, leaf] })
      : leaf
    showActive(ws, leaf.id)
    return leaf
  }
  ws.tree = replaceNode(ws.tree, leafId, (orig) =>
    reactive({
      type: 'split',
      id: newId('split'),
      dir,
      sizes: [50, 50],
      // opts.before: the new pane goes first (to the left / above).
      children: opts.before ? [leaf, orig] : [orig, leaf]
    })
  )
  showActive(ws, leaf.id)
  return leaf
}

// Settings > Git and > General: how task copies are named and where they go.
function worktreeSettings() {
  return {
    branchPrefix: settings.branchPrefix,
    branchPrefixCustom: settings.branchPrefixCustom,
    workspaceDir: settings.workspaceDir
  }
}

// Asks the main process what runs under a terminal's shell, at most 4 s (an
// unanswered probe is not proof it is idle: then Tessel asks, as Orca does).
function probeRunningWork(leafId) {
  const timeout = new Promise((resolve) => setTimeout(() => resolve({ unknown: true }), 4000))
  const ask = Promise.resolve(window.shellApi.ptyRunningWork(leafId))
    .then((r) => (r && typeof r === 'object' ? { running: !!r.running, unknown: !!r.unknown, names: Array.isArray(r.names) ? r.names : [] } : { unknown: true }))
    .catch(() => ({ unknown: true }))
  return Promise.race([ask, timeout]).then((r) => ({ names: [], ...r }))
}

function closeLeaf(leafId, opts = {}) {
  const ws = wsOfLeaf(leafId)
  const closing = findLeaf(leafId)
  const hadTeam = closing?.team || null
  const closingTitle = closing?.title || 'An agent' // i18n-ignore
  // An editor pane: unsaved files are asked about first; it has no terminal.
  if (closing && closing.kind === 'editor') {
    if (!opts.editorChecked) {
      const dirty = dirtyEditorPaths([closing])
      if (dirty.length) {
        askEditorClose(dirty).then((ok) => ok && closeLeaf(leafId, { ...opts, force: true, editorChecked: true }))
        return
      }
    }
    releaseOwner(leafId)
  }
  const isEditor = !!(closing && closing.kind === 'editor')
  // An editor or a browser pane: no terminal to stop.
  const noTerminal = hasNoTerminal(closing)
  // A tab of the host's (its editor tabs, one of its pages): hidden on your
  // screen only, never closed on the host's.
  if (closing && liveShare.isGuestLeaf(closing) && liveShare.isHostTab(closing)) {
    liveShare.hideHostTab(leafId)
    return
  }
  // A pane of a Live Share project is the host's: closing it asks the host
  // to close it on their computer, for everyone in the session (asked here
  // first), when the host lets you. It stays here until the host closed it.
  if (closing && liveShare.isGuestLeaf(closing) && liveShare.state.guest.state === 'joined') {
    // A host's pane in chat mode (shown here as a chat): the host's guests
    // can't ask to close it.
    if (closing.liveShare && closing.liveShare.terminal === false) return
    if (!liveShare.canClose()) return
    const name = closing.paneName || closing.title
    if (opts.force) return liveShare.requestClose(leafId, name)
    askConfirm({
      title: t('app.close.title', 'Close {{name}}?', { name }),
      text: t('liveShare.closeHostPane2', 'This pane runs on {{host}}’s computer: {{host}} is asked to close it there, for everyone in the session.', { host: liveShare.state.guest.host || '?' }),
      confirmLabel: t('app.close.confirm', 'Close'),
      danger: true
    }).then((ok) => ok && liveShare.requestClose(leafId, name))
    return
  }
  // Settings > General, "Confirm before closing running terminals" (Orca's):
  // an agent pane, or a terminal where a program runs under the shell.
  if (!opts.force && settings.confirmCloseAgent && ws) {
    const leaf = findLeafIn(ws.tree, leafId)
    if (leaf && isAgentLeaf(leaf)) {
      askConfirm({
        title: t('app.close.title', 'Close {{name}}?', { name: leaf.paneName || leaf.title }),
        text: t('app.close.agentText', 'The agent session will end. Its conversation can be resumed later from Agent sessions.'),
        confirmLabel: t('app.close.confirm', 'Close'),
        danger: true
      }).then((ok) => ok && closeLeaf(leafId, { ...opts, force: true }))
      return
    }
    if (leaf && !noTerminal && !opts.probed && window.shellApi.ptyRunningWork) {
      probeRunningWork(leafId).then((work) => {
        if (!findLeaf(leafId)) return // closed meanwhile
        if (!work.running && !work.unknown) return closeLeaf(leafId, { ...opts, probed: true })
        askConfirm({
          title: t('app.close.title', 'Close {{name}}?', { name: leaf.paneName || leaf.title }),
          text: work.unknown
            ? t('app.close.unknownWork', 'Tessel could not check whether a command is still running in it. Closing stops anything running.')
            : work.names.length === 1
              ? t('app.close.runningOne', '{{names}} is still running in it. Closing stops it.', { names: work.names.join(', ') })
              : t('app.close.runningMany', '{{names}} are still running in it. Closing stops them.', { names: work.names.join(', ') }),
          confirmLabel: t('app.close.confirm', 'Close'),
          danger: true
        }).then((ok) => ok && closeLeaf(leafId, { ...opts, force: true }))
      })
      return
    }
  }
  // A chat agent: its Claude ends (the conversation can be resumed later
  // from Agent sessions); the pane's own journal is deleted (forget).
  if (closing && closing.kind === 'chat' && window.shellApi.chat) window.shellApi.chat.close({ paneId: leafId, forget: true }).catch(() => {})
  if (closing && closing.kind === 'chat') {
    delete chatStatus[leafId]
    delete chatBackground[leafId]
  }
  if (!noTerminal) {
    window.shellApi.killPty(leafId)
    dropBuffer(leafId)
    forgetTerminal(leafId)
    agentTerminalTargets.forget(leafId)
    clearAgentStatus(leafId)
  }
  if (!ws) return
  if (maximizedId.value === leafId) maximizedId.value = null
  // An auto-tiled grid stays a grid without the pane (no hole, no strips).
  const closingGrid = closing && !isTabLeaf(closing) && canAutoTile(ws) ? gridKey(ws, closing) : null
  const retile = closingGrid !== null && autoTileActive(ws, closingGrid)
  const next = removeLeaf(ws.tree, leafId)
  if (next) {
    ws.tree = next
    if (retile) tileWorkspace(ws, closingGrid)
    // The pane on screen closed: the Terminal tab comes up (an editor or a
    // browser tab closed goes back to it), on the terminal or agent last
    // used in that grid (paneViews.js).
    if (ws.activeId === leafId) {
      const grid = gridReturnLeaf(ws, closing, next)
      // Its copy's grid has no terminal: a tab left in that copy keeps the
      // view there (its launcher shows under the tabs).
      let sameCopy = null
      // The last pane of its group: the group stays on screen, empty.
      const emptied = !grid && hasPaneGroups(ws) && !viewKey(closing, ws.cwd)
      if (emptied && !isTabLeaf(closing)) ws.paneGroups.shown = paneGroupOf(ws, closing)
      if (!grid && !emptied)
        forEachLeaf(next, (leaf) => {
          if (!sameCopy && viewKey(leaf, ws.cwd) === viewKey(closing, ws.cwd)) sameCopy = leaf
        })
      ws.activeId = grid ? grid.id : emptied ? null : sameCopy ? sameCopy.id : firstLeafId(next)
      ws.view = 'terminal'
    } else if (ws.view === leafId) ws.view = 'terminal'
  } else {
    ws.tree = null
    ws.activeId = null
    // Its last pane closed: the launcher (or a fresh terminal, when "When a
    // project opens" is a terminal).
    refillEmptiedWorkspace(ws)
  }
  if (hadTeam) {
    pruneTeams()
    // Its teammates hear it is gone, as with "Leave".
    if (teamById(hadTeam)) {
      recordActivity({
        type: 'team',
        action: 'closed',
        teamId: hadTeam,
        wsId: ws ? ws.id : null,
        name: teamById(hadTeam).name,
        detail: closingTitle
      })
      tellTeam(hadTeam, `${closingTitle} was closed and left the team.`) // i18n-ignore
    }
  }
}

// Arrange the workspace as an even grid. The panes already open are kept
// (still running, in their order) and fill the grid first; only the empty
// slots get a new shell. More panes than slots: rows are added, nothing is
// ever closed.
async function buildGrid(cols, rows, ws = currentWs.value) {
  if (!ws) return
  // The panes of the groups not on screen keep their layout (paneViews.js).
  const group = shownPaneGroup(ws)
  const elsewhere = (leaf) => hasPaneGroups(ws) && !isTabLeaf(leaf) && !viewKey(leaf, ws.cwd) && paneGroupOf(ws, leaf) !== group
  const gather = () => {
    const kept = []
    // The editor and browser panes stay tabs of their own (paneViews.js).
    const tabs = []
    forEachLeaf(ws.tree, (leaf) => {
      if (!elsewhere(leaf)) (isTabLeaf(leaf) ? tabs : kept).push(leaf)
    })
    return { kept, tabs }
  }
  // The new terminals start first, then the grid is made of what is open at
  // that moment: a pane opened, closed or moved meanwhile is not undone.
  const open = gather().kept.length
  const started = []
  for (let i = cols * Math.max(rows, Math.ceil(open / cols)) - open; i > 0; i--) {
    const leaf = await createLeaf(selectedShell.value, null, ws.cwd, null, wsLeafOpts(ws))
    if (leaf && group) leaf.paneGroup = group
    if (leaf) started.push(leaf)
  }
  if (!workspaces.value.includes(ws)) {
    for (const leaf of started) window.shellApi.killPty(leaf.id)
    return
  }
  const { kept, tabs } = gather()
  const rest = hasPaneGroups(ws) ? pruneTree(ws.tree, elsewhere) : null
  const cells = [...kept, ...started]
  const rowNodes = []
  while (cells.length) {
    const leaves = cells.splice(0, cols)
    rowNodes.push(
      reactive({
        type: 'split',
        id: newId('split'),
        dir: 'row',
        sizes: leaves.map(() => 100 / leaves.length),
        children: leaves
      })
    )
  }
  if (!rowNodes.length) return

  const root =
    rowNodes.length === 1
      ? rowNodes[0]
      : reactive({
          type: 'split',
          id: newId('split'),
          dir: 'col',
          sizes: rowNodes.map(() => 100 / rowNodes.length),
          children: rowNodes
        })

  const active = ws.activeId
  ws.tree = tabs.reduce((tree, tab) => addTabLeaf(tree, tab, makeSplit), rest ? makeSplit('row', [rest, root], [50, 50]) : root)
  // The pane you were in stays the active one; the grid comes up (an editor
  // or a browser was on screen: its first pane).
  if (!active || !findLeafIn(root, active)) ws.activeId = firstLeafId(root)
  ws.view = 'terminal'
  // An even grid is a grid: new panes tile again (each grid of the project
  // is judged by its shape again).
  if (rest) setGridMode(ws, groupGridKey(group), 'tiled')
  else ws.gridModes = {}
  maximizedId.value = null
  window.dispatchEvent(new Event('terminal-layout-change'))
}

// A terminal's own answer to a program's question (cursor position, device
// attributes, focus in/out): it goes back to that terminal only, never to
// the other panes.
const TERMINAL_REPLY = /^\x1b\[[?>]?[\d;]*[cRn]$|^\x1b\[[IO]$|^\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)$/

function routeInput(sourceId, data) {
  // Multi-write: only typing in a pane that takes part (its "write" box
  // ticked), in the workspace on screen, goes to every such pane.
  const source = findLeafIn(tree.value, sourceId)
  const fanOut = broadcast.value && source && source.broadcast && !TERMINAL_REPLY.test(String(data))
  if (fanOut) {
    forEachLeaf(tree.value, (leaf) => {
      if (!leaf.broadcast || hasNoTerminal(leaf)) return
      noteUserInput(leaf.id, data)
      window.shellApi.writePty(leaf.id, data)
    })
  } else {
    noteUserInput(sourceId, data)
    window.shellApi.writePty(sourceId, data)
  }
}

function setActive(id) {
  activeId.value = id
}

const maximizedId = ref(null)

// Live Share (liveShareWindow.js): your screen shared with guests, or a host's
// screen shown here as a Live Share project.
const liveShare = createLiveShareWindow({
  workspaces: () => workspaces.value,
  currentWs: () => currentWs.value,
  currentWsId: () => currentWsId.value,
  maximizedId: () => maximizedId.value,
  setMaximized: (id) => (maximizedId.value = id),
  makeWorkspace,
  selectWorkspace,
  removeWorkspace,
  // A guest's agent writes to an agent of yours: can that pane read it
  // (agentTerminalTargets.js), are messages between agents on, and your
  // answer on the approval card.
  relayIssue: (id) => agentTerminalTargets.relayIssue(id),
  relayOff: () => settings.agentTerminal === false || settings.agentRelay === false,
  askRelay: ({ request, guest, from, leaf, text }) => {
    const ws = workspaces.value.find((w) => findLeafIn(w.tree, leaf.id))
    const where = t('app.agentTerminal.local', 'this computer')
    return askAgentApproval({
      kind: 'relay',
      command: text,
      explanation: '',
      goal: '',
      info: null,
      disclaimers: [],
      actions: [],
      own: false,
      send: false,
      relay: { from: { name: from.name, project: from.project, where: t('app.agentTerminal.liveGuestWhere', 'Live Share guest {{guest}}', { guest }) }, to: { name: paneLabel(leaf), project: ws ? ws.name : '', where }, shared: false, live: 'in', guest },
      agentLabel: from.name,
      name: paneLabel(leaf),
      where,
      folder: '',
      project: ws ? ws.name : '',
      guests: [],
      fromGuest: null,
      cardId: `lsrelay:${request}` // i18n-ignore
    })
  },
  expireRelay: (request) => expireAgentApprovalById(`lsrelay:${request}`), // i18n-ignore
  listProject: (id, shown) => (settings.sidebarFilterRepoIds = filterWithProject(settings.sidebarFilterRepoIds, id, shown)),
  findLeaf,
  closeLeaf,
  launch: (spec, targetId, where) => launch(spec, targetId, where),
  selectedShell: () => selectedShell.value,
  seedBuffer,
  dropBuffer,
  showToast,
  isAgentLeaf,
  probeRunningWork,
  killPty: (id) => window.shellApi.killPty(id),
  hasAgent: (id) => !!agentById(id),
  // The agents guests may ask for: the ones the "+" menu offers here.
  // With each agent's models (the "Agents guests may use" lists; a guest's
  // menu when you limit them).
  agentList: () => launchableAgents.value.filter((a) => a.available !== false).map((a) => ({ id: a.id, name: a.name || a.id, models: modelsFor(a.id).map((m) => ({ id: m.id, label: m.label || m.id })) })),
  agentModels: (id) => modelsFor(id),
  agentName: (id) => (agentById(id) || {}).name || null,
  activePaneId: () => activeId.value,
  layoutReady: () => layoutReady.value,
  // Phase 2c: each browser pane's page (its webContents id once ready), and
  // a shared project's activity for the guests who follow it.
  pageGuest: (id) => (Number.isSafeInteger(pageGuests[id]) ? pageGuests[id] : null),
  // The side panel's pages (they go with the shared project on screen).
  sidePages: () => sideBrowsers.value,
  activityOf: (wsId) => projectActivity(wsId),
  activityRev: () => activity.length,
  // This computer's board, for guests: read (each shared project's cards)
  // and changed when a guest with the right asks (liveShareWindow.js checks).
  // A card a guest added or renamed, an answer it gave: marked with its name,
  // so what agents read says it came from a Live Share guest.
  taskBoard: {
    tasks: () => boardTasks,
    add: ({ title, wsId, guest }) => {
      const card = addTask({ title, wsId })
      if (guest) updateTask(card.id, { guestBy: String(guest).slice(0, 40) })
      return card
    },
    move: (id, column) => updateTask(id, { column }),
    rename: (id, title, guest) => updateTask(id, { title, ...(guest ? { guestBy: String(guest).slice(0, 40) } : {}) }),
    remove: (id) => removeTask(id),
    answer: (id, reply, guest) => resolveDecision(id, reply, { guest }),
    // A card with its own copy (a guest's ✕, once you chose to look at it):
    // your usual delete, Cancel first, which deletes that copy and its branch
    // with it; stands() says whether the guest's request still holds.
    removeWithCopy: (id, who, stands) => deleteTask(id, { askedBy: who, stands })
  },
  // Each shared project's panes as their headers show them, its finished
  // tasks, and whether the Task history tab is on screen (a guest's: the
  // host's history is read while it is).
  paneAgents: (wsId) => liveSharePaneRows(wsId),
  historyRecords: () => taskHistory,
  historyShown: () => taskPanelOpen.value && sideTab.value === 'taskHistory',
  // Panes of this computer left in a Live Share project when it ends: a
  // project of their own, so nothing running is lost.
  adoptLeaves: (leaves) => {
    const ws = makeWorkspace(t('liveShare.keptPanes', 'Kept from Live Share'))
    ws.tree = leaves.length === 1 ? leaves[0] : makeSplit('row', leaves, leaves.map(() => 100 / leaves.length))
    ws.activeId = leaves[0].id
    workspaces.value.push(ws)
    settings.sidebarFilterRepoIds = filterWithProject(settings.sidebarFilterRepoIds, ws.id, true)
  }
})
// The Live Share dialog: open, and where it opens (its tab, its Share
// section, a project's "Who has access…").
const liveShareOpen = ref(false)
const liveShareAt = reactive({ tab: 'share', section: 'overview', project: null })
// The projects you can share (a Live Share project is someone else's).
const shareableProjects = computed(() => workspaces.value.filter((w) => !w.liveShare).map((w) => ({ id: w.id, name: w.name, noFiles: !w.remote && !(typeof w.cwd === 'string' && w.cwd), ssh: !!w.remote, host: w.remote ? remoteHostLabel(w.remote.hostId) : '', sshPath: w.remote && typeof w.remote.path === 'string' ? w.remote.path : '' })))
// "Add a project" on a join ask: shared now; the card is told how it went.
function shareFromAsk(id, done) {
  Promise.resolve(liveShare.setShared(id, true)).then(
    (ok) => typeof done === 'function' && done(!!ok),
    () => typeof done === 'function' && done(false)
  )
}
// The projects you share, by name (a guest asking to join gets the ones you tick).
const sharedProjectList = computed(() => liveShare.sharedWss().map((w) => ({ id: w.id, name: w.name })))
// What the sidebar's project menus need: Share in / Remove from Live Share.
const sidebarLiveShare = computed(() => ({
  sharing: liveShare.state.host.state === 'sharing',
  shared: liveShare.sharedIds(),
  guest: workspaces.value.filter((w) => w.liveShare).map((w) => w.id)
}))
const liveHostOn = computed(() => ['preparing', 'starting', 'checking', 'sharing'].includes(liveShare.state.host.state))
const liveGuestOn = computed(() => ['joined', 'reconnecting'].includes(liveShare.state.guest.state))
// A pane's name (what a guest is watching), for Live Share.
function paneTitle(id) {
  const leaf = id ? findLeaf(id) : null
  return leaf ? leaf.paneName || leaf.title || leaf.shellName || '' : ''
}
// Live Share in the top bar (LiveSharePill): you share projects (host), or
// you are in someone's session (guest).
const livePill = computed(() => {
  const host = liveShare.state.host
  if (liveHostOn.value) {
    const cur = currentWs.value
    const presence = host.presence || []
    const at = (gid, key) => presence.filter((p) => (p.guests || []).some((g) => g.id === gid && g[key])).map((p) => paneTitle(p.id)).filter(Boolean)
    // The invitation Copy invite code copies: the first one (made with the
    // share) while it still lets people in, else the first live one (an
    // expired one stays "live" until main's next tidy-up: never that one).
    const now = Date.now()
    const live = (host.invites || []).filter((inv) => inv && inv.state === 'live' && inv.code && !(Number.isFinite(inv.expiresAt) && inv.expiresAt <= now))
    const inv = live.find((x) => x.root) || live[0] || null
    const waitingList = waitingGuests(host).map((g) => ({ id: g.id, name: personName(g), code: g.code || null }))
    return {
      mode: 'host',
      starting: host.state !== 'sharing',
      // A share starting again by itself, and when it tries next (it could
      // not yet).
      restarting: !!host.restarting,
      retryAt: host.retry && Number.isFinite(host.retry.at) ? host.retry.at : null,
      since: Number.isFinite(host.since) ? host.since : null,
      relay: !(host.settings && host.settings.rendezvous === false),
      guests: joinedGuests(host).map((g) => ({ id: g.id, name: personName(g), via: viaName(g.invite), rights: g.rights || null, watching: at(g.id, 'watching'), typing: at(g.id, 'typing') })),
      waiting: Math.max(liveShare.state.asks.filter((a) => a.kind === 'join').length, waitingList.length),
      waitingList,
      invite: inv ? { id: inv.id, label: inviteName(inv), code: inv.code } : null,
      projects: sharedProjectList.value.map((p) => ({ ...p, here: !!cur && p.id === cur.id, people: guestsIn(host, p.id).map((g) => ({ id: g.id, name: personName(g) })) })),
      current: cur && !liveShare.isGuestWs(cur) ? { id: cur.id, name: cur.name, shared: liveShare.isShared(cur.id) } : null
    }
  }
  const guest = liveShare.state.guest
  if (liveGuestOn.value) {
    return {
      mode: 'guest',
      reconnecting: guest.state !== 'joined',
      // Reconnecting: how many tries, and whether the relay is asked.
      retry: guest.state === 'reconnecting' && guest.retry ? { tries: guest.retry.tries || 0, lookup: !!guest.retry.lookup } : null,
      host: guest.host || '?',
      rights: guest.state === 'joined' ? rightsText(guest.rights) : '',
      grant: guest.state === 'joined' ? guest.rights || null : null,
      code: guest.code || null,
      projects: workspaces.value.filter((w) => liveShare.isGuestWs(w)).map((w) => ({ id: w.id, name: w.name, here: w.id === currentWsId.value })),
      // The host's project on screen: whether your screen follows the
      // host's, and the task copy the host looks at.
      follow: guest.state === 'joined' ? liveShare.followInfo(currentWs.value) : null
    }
  }
  return null
})
// The pill's ways: a project (yours or the host's), a project in or out of
// the share, a section of the dialog, Stop (asked when someone is in), Leave.
function livePillGoto(id) {
  if (typeof id === 'string' && workspaces.value.some((w) => w.id === id)) selectWorkspace(id)
}
// The host's projects open here, for the Live Share dialog's Join tab: their
// names, the one on screen, and whether your screen follows the host's.
const liveGuestProjects = computed(() =>
  liveGuestOn.value
    ? workspaces.value.filter((w) => liveShare.isGuestWs(w)).map((w) => ({ id: w.id, name: w.liveShare.projectName || w.name, here: w.id === currentWsId.value, follow: liveShare.followInfo(w) }))
    : []
)
// A host's project from the Join tab: shown (the dialog closes); Follow host
// there makes your screen follow the host's again.
function liveGuestGoto(id) {
  if (typeof id !== 'string' || !workspaces.value.some((w) => w.id === id)) return
  liveShareOpen.value = false
  selectWorkspace(id)
}
function liveGuestFollow(id) {
  const ws = workspaces.value.find((w) => w.id === id)
  if (ws) liveShare.followHost(ws)
}
// The pill's Copy invite code: the whole code on the clipboard.
async function livePillCopyInvite(inv) {
  if (!inv || typeof inv.code !== 'string' || !inv.code) return
  try {
    if (window.shellApi && window.shellApi.writeClipboard) await window.shellApi.writeClipboard(inv.code)
    else await navigator.clipboard.writeText(inv.code)
  } catch {
    showToast(t('liveShare.share.copyFailed', 'Could not copy to the clipboard.'), { kind: 'error' })
  }
}
// Asked first while anyone is in or waiting for an answer, like the dialog's
// Stop: guests waiting would be turned away without the host knowing.
async function liveShareStop() {
  const n = joinedGuests(liveShare.state.host).length
  const waiting = waitingGuests(liveShare.state.host).length
  if (n || waiting) {
    const ok = await askConfirm({
      title: t('liveShare.stop.title', 'Stop Live Share?'),
      text: n
        ? n === 1
          ? t('liveShare.stop.text', '{{count}} person is disconnected, and every invitation code stops working. Trusted people stay trusted.', { count: 1 })
          : t('liveShare.stop.text', '{{count}} people are disconnected, and every invitation code stops working. Trusted people stay trusted.', { count: n })
        : t('liveShare.stop.textWaiting', '{{count}} waiting for your answer will be turned away, and every invitation code stops working. Trusted people stay trusted.', { count: waiting }),
      confirmLabel: t('liveShare.stop.confirm', 'Stop sharing'),
      danger: true
    })
    if (!ok) return
  }
  window.shellApi?.liveShare?.stop()
}
async function liveShareLeave() {
  const ok = await askConfirm({
    title: t('liveShare.leave.title', 'Leave the Live Share session?'),
    text: t('liveShare.leave.text', 'You stop seeing {{host}}’s panes. To come back, ask {{host}} for an invite code.', { host: liveShare.state.guest.host || '?' }),
    confirmLabel: t('liveShare.leave.confirm', 'Leave'),
    danger: true
  })
  if (ok) liveShare.leave()
}
// Opens the Live Share dialog: its Join tab, a Share section, or a project's
// people.
function openLiveShare(where = null) {
  liveShare.prepareShare()
  const section = typeof where === 'string' ? where : 'overview'
  liveShareAt.tab = section === 'join' || (section === 'overview' && liveShare.state.guest.state === 'joined' && !liveHostOn.value) ? 'join' : 'share'
  liveShareAt.section = section === 'join' ? 'overview' : section
  liveShareAt.project = null
  liveShareOpen.value = true
}
function openLiveShareAccess(projectId) {
  openLiveShare('access')
  liveShareAt.project = typeof projectId === 'string' ? projectId : null
}
onMounted(() => liveShare.init())
// The accounts a session can start on (launchers, pane headers), and the panes
// on each one (Settings warns before removing an account they use).
setOpenPanesSource(() => {
  const out = []
  forEachWsLeaf((l) => {
    if (l.kind === 'agent' || l.kind === 'chat') out.push({ agentId: l.agentId, accountId: l.accountId })
  })
  return out
})
// Settings > Where you're signed in: the agent panes open now (where each
// runs and on which account), and Switch (Restart on that account).
// The agents' account tools (agentAccounts.js) use the same list, with each
// pane's project.
function accountPaneList() {
  const out = []
  for (const ws of workspaces.value) {
    const project = String(ws.name || '')
    const wsId = ws.id
    forEachLeaf(ws.tree, (l) => {
      if (l.kind === 'chat') {
        // A chat on an SSH host: its login there (never switched from here).
        const onHost = isRemotePath(l.cwd) ? parseRemotePath(l.cwd) : null
        if (onHost) out.push({ id: l.id, kind: 'chat', name: l.paneName || l.title || l.agentId, agentId: l.agentId, remoteHostId: onHost.hostId, hostAccount: l.hostAccount, accountId: l.accountId, project, wsId })
        return
      }
      if (l.kind !== 'agent' || !l.agentCommand || l.notConnected) return
      out.push({ id: l.id, kind: 'agent', name: l.paneName || l.title || l.agentId, agentId: l.agentId, remoteHostId: l.remoteHostId || null, hostAccount: l.hostAccount, accountId: l.accountId, detected: !!l.detected, project, wsId })
    })
  }
  return out
}
provide('accountPanes', {
  list: accountPaneList,
  switchTo: (leafId, accountId) => restartOnAccount(leafId, accountId)
})
onMounted(() => refreshAccountChoices())
onBeforeUnmount(() => liveShare.dispose())

function toggleMaximize(id) {
  // An editor or a browser tab fills the room already (paneViews.js).
  if (maximizedId.value !== id && isTabLeaf(findLeaf(id))) return
  maximizedId.value = maximizedId.value === id ? null : id
}

// Make a pane the active one in its workspace, on its tab (paneViews.js): an
// editor or a browser shows its own, a terminal or an agent the Terminal tab.
// In the workspace on screen, a maximized pane of the grid gives its place
// to a terminal or an agent: full screen stays, on the new pane.
function showActive(ws, id) {
  ws.activeId = id
  const tab = isTabLeaf(findLeafIn(ws.tree, id))
  ws.view = tab ? id : 'terminal'
  if (!tab && ws.id === currentWsId.value && maximizedId.value && maximizedId.value !== id) maximizedId.value = id
}

// --- Agent Task Board (kanban side panel) ----------------------------------
const taskPanelOpen = ref(false)
// The task board's width: dragged by its left edge (double-click: back to
// the default), saved with the layout.
const TASK_PANEL_DEFAULT = 330
const TASK_PANEL_MIN = 260
const taskPanelWidth = ref(TASK_PANEL_DEFAULT)
const taskResizing = ref(false)
// The width asked for is kept (taskPanelWidth); what is shown always leaves
// the terminals at least 420 px next to the workspace sidebar, also when the
// window or the sidebar changes size later. No fixed ceiling: on a wide or
// ultrawide screen it may take all the rest.
const winWidth = ref(window.innerWidth)
const onWinResize = () => (winWidth.value = window.innerWidth)
window.addEventListener('resize', onWinResize)
onBeforeUnmount(() => window.removeEventListener('resize', onWinResize))
// Any menu, list or popup open: the toolbar (a window-drag area, whose clicks
// Windows keeps) takes clicks, so a click there closes it like anywhere else.
// Lists always on screen are not popups (the explorer's Open Editors: else
// the window could no longer be moved or maximized by its bar).
const POPUP_SELECTOR =
  '[role="menu"], [role="listbox"]:not(.osb-list):not(.open-editors-list), .ctx-menu, .toolbar-menu, .notif-menu, [data-reka-popper-content-wrapper], [data-radix-popper-content-wrapper]'
let popupFrame = 0
function checkPopups() {
  popupFrame = 0
  // Only a popup that is drawn counts: one kept in the page hidden or empty
  // (a popper wrapper left behind) must not stop the toolbar from moving the
  // window.
  const open = Array.from(document.querySelectorAll(POPUP_SELECTOR)).some(el => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
  })
  if (document.body.classList.contains('popup-open') === open) return
  document.body.classList.toggle('popup-open', open)
  clicks.refresh()
}
const popupObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => {
  if (!popupFrame) popupFrame = requestAnimationFrame(checkPopups)
})
onMounted(() => popupObserver && popupObserver.observe(document.body, { childList: true, subtree: true }))
onBeforeUnmount(() => popupObserver && popupObserver.disconnect())

function clampTaskPanel(w) {
  const side = sidebarCollapsed.value ? 52 : sidebarWidth.value
  const max = Math.max(TASK_PANEL_MIN, winWidth.value - side - 420)
  return Math.round(Math.min(max, Math.max(TASK_PANEL_MIN, w)))
}
const taskPanelShown = computed(() => clampTaskPanel(taskPanelWidth.value))
// The same style object until the width changes: while its edge is dragged
// the panel's width is its own inline style (startTaskResize), and a new
// object on any re-render of the window would put the old width back for a
// frame.
const taskPanelStyle = computed(() => ({ flexBasis: taskPanelShown.value + 'px' }))
watch(taskPanelShown, () => window.dispatchEvent(new Event('terminal-layout-change')))
let taskResizeLastDown = 0
function startTaskResize(e) {
  if (e.button !== 0) return
  e.preventDefault()
  const now = Date.now()
  if (now - taskResizeLastDown < RESIZE_DOUBLE_CLICK_MS) {
    taskResizeLastDown = 0
    taskPanelWidth.value = TASK_PANEL_DEFAULT
    window.dispatchEvent(new Event('terminal-layout-change'))
    return
  }
  taskResizeLastDown = now
  // The handle sits beside the panel (outside its clip, like the sidebar's).
  const aside = e.currentTarget.parentElement.nextElementSibling
  const right = aside.getBoundingClientRect().right
  taskResizing.value = true
  let wantsClose = false
  // The panel follows the pointer through its own style, once a frame; its
  // width (which redraws Tessel's whole window) is set when it is let go,
  // and the terminals fit their new size then (layoutDrag.js), exactly like
  // the sidebar's edge (WorkspaceSidebar.vue). Setting it
  // on every pointer move (up to 250 a second) redrew the window each time,
  // and the page beside it lagged behind; a page follows by its own
  // ResizeObserver (BrowserPane.vue).
  const endDrag = beginLayoutDrag()
  const follow = frameFollower((px) => (aside.style.flexBasis = `${px}px`))
  // Its tabs keep their width meanwhile, against the window's edge (cut, or
  // with room beside them), and are laid out once at the new width: a board
  // of a few hundred cards, a long conversation, a file tree or a page laid
  // out again on every frame held the drag to some 20 frames a second.
  const content = aside.querySelector(':scope > .side-panel')
  const contentWidth = content ? content.getBoundingClientRect().width : 0
  if (contentWidth > 0) {
    content.style.width = `${contentWidth}px`
    content.style.alignSelf = 'flex-end'
  }
  const move = (ev) => {
    const raw = right - ev.clientX
    // Dragged this far shut, it closes when let go (the sidebar collapses).
    wantsClose = raw < RESIZE_COLLAPSE_BELOW
    follow.set(clampTaskPanel(raw))
  }
  const up = () => {
    const width = follow.finish()
    if (contentWidth > 0) {
      content.style.width = ''
      content.style.alignSelf = ''
    }
    // Closed, it keeps the width it had (it opens again at it); else the new
    // one is set once.
    if (wantsClose) taskPanelOpen.value = false
    else if (width != null) taskPanelWidth.value = width
    taskResizing.value = false
    nextTick(endDrag)
  }
  // Keeps the pointer even outside the window or over a browser page, so
  // letting go there still ends the resize (browser/webviewPassthrough.js).
  trackPointerDrag(e, { onMove: move, onEnd: up })
}

// Looked up through an index: the sidebar asks it for every pane each time an
// agent's state moves, and the board holds well over a thousand cards (a find
// through all of them for each pane cost a tenth of the window's time).
const activeTaskByPane = computed(() => {
  const byPane = new Map()
  for (const t of boardTasks) if (t.paneId && (t.column === 'doing' || t.column === 'review') && !byPane.has(t.paneId)) byPane.set(t.paneId, t)
  return byPane
})

// Live list of agent panes, handed to the board so a task can be assigned to
// one. Walks the same tree the terminals render from, so it recomputes only when
// the tree structure or a pane title/accent changes.
// Agent panes a task on the current workspace's board can be assigned to.
const agentPanes = stableComputed(() => {
  const out = []
  forEachLeaf(tree.value, (leaf) => {
    if (isAgentLeaf(leaf)) {
      out.push({
        id: leaf.id,
        num: leaf.num || null, paneName: leaf.paneName,
        title: leaf.paneName || leaf.title,
        agentId: leaf.agentId,
        accent: leaf.accent,
        track: trackOf(leaf.id),
        // At its usage limit: { reset, resetAt, when } (its cards in Doing say
        // so, and offer to give them to another agent).
        limit: limits[leaf.id] ? { ...limits[leaf.id], when: limitClock(limits[leaf.id]) } : null
      })
    }
  })
  return out
})

// Who finished a card and where, for its record in the task history
// (taskHistory.js): its pane's name and agent, its workspace's name.
setHistoryDescriber((card) => {
  const periods = Array.isArray(card.workPeriods) ? card.workPeriods : []
  const paneId = card.paneId || [...periods].reverse().map((p) => p && p.paneId).find(Boolean) || null
  const owner = paneId ? wsOfLeaf(paneId) : null
  const leaf = owner ? findLeafIn(owner.tree, paneId) : null
  const ws = workspaces.value.find((w) => w.id === card.wsId) || owner
  return {
    agentName: leaf ? leaf.paneName || leaf.title || null : null,
    agentKind: leaf ? leaf.agentId || null : null,
    project: ws ? ws.name || null : null
  }
})

// --- The right side panel (SidePanel.vue): Files, Changes, Tasks, Agents tabs ------
// taskPanelOpen: the panel is shown; sideTab: the tab it shows.
const sideTab = ref('tasks')
// The web pages opened with the side panel's + ([{ id, url, title, zoom }],
// a tab each, saved with the layout (browser/pageMove.js); a page loads when
// its tab is first shown).
const sideBrowsers = ref([])
const sidePanelRef = ref(null)
// The panel over the whole workspace (its tab bar's Fullscreen button, Esc
// restores it). Not saved: Tessel always starts with the panes in view.
const sideFullscreen = ref(false)
watch(sideFullscreen, () => nextTick(() => window.dispatchEvent(new Event('terminal-layout-change'))))
watch(taskPanelOpen, (open) => {
  if (!open) sideFullscreen.value = false
})
const explorerOpen = computed(() => taskPanelOpen.value && sideTab.value === 'files')
const taskBoardShown = computed(() => taskPanelOpen.value && sideTab.value === 'tasks')
// Show a tab; the same tab again (its shortcut or button) closes the panel.
function toggleSideTab(tab) {
  if (taskPanelOpen.value && sideTab.value === tab) taskPanelOpen.value = false
  else {
    sideTab.value = tab
    taskPanelOpen.value = true
  }
  nextTick(() => window.dispatchEvent(new Event('terminal-layout-change')))
}
// Show a tab, never closing the panel.
function showSideTab(tab) {
  sideTab.value = tab
  if (!taskPanelOpen.value) {
    taskPanelOpen.value = true
    nextTick(() => window.dispatchEvent(new Event('terminal-layout-change')))
  }
}
// The right sidebar, shown or hidden, on the tab it showed last.
function toggleRightPanel() {
  taskPanelOpen.value = !taskPanelOpen.value
  nextTick(() => window.dispatchEvent(new Event('terminal-layout-change')))
}
function closeSidePanel() {
  taskPanelOpen.value = false
  nextTick(() => window.dispatchEvent(new Event('terminal-layout-change')))
}
function toggleExplorer() {
  toggleSideTab('files')
}
// A file from the explorer or the changes. Second argument: a line (a
// content search result) or { keep } (a double-click keeps its tab).
// Markdown, images... open in the viewer; code in Tessel's editor (one click:
// a preview tab).
function openExplorerFile(file, arg = null) {
  const line = Number.isInteger(arg) ? arg : null
  const keep = !!(arg && typeof arg === 'object' && arg.keep)
  if (isViewed(file)) viewFile({ file, line, preview: !keep })
  else openInTesselEditor({ file, line, preview: !keep })
}
// A file of Source Control (the Changes tab): its diff, in its own editor tab
// ("name (diff)" / "name (staged diff)"), like Orca's openDiff.
// A file of a commit (area 'commit', its commit id): that commit's change, read-only.
// A file committed on the branch (area 'branch'): its merge base `base` -> `commit`, read-only.
// A version Local History kept (area 'local', its id `local`, kept at
// `localTime`; the explorer's Timeline): that version -> the file, editable.
function openScmDiff({ root, rel, oldRel = null, area, status = null, file, preview = true, line = null, commit = null, base = null, local = null, localTime = null } = {}) {
  if (!root || !rel || !file || !['staged', 'unstaged', 'untracked', 'commit', 'branch', 'local'].includes(area)) return null
  if ((area === 'commit' || area === 'branch') && !/^[0-9a-f]{7,64}$/.test(String(commit || ''))) return null
  if (area === 'branch' && !/^[0-9a-f]{7,64}$/.test(String(base || ''))) return null
  if (area === 'local' && !/^[a-z0-9]{6,32}$/.test(String(local || ''))) return null
  const path = diffTabPath(file, area, area === 'local' ? local : commit, base)
  const leaf = openInTesselEditor({ file: path, line: Number.isInteger(line) ? line : null, preview })
  if (!leaf) return null
  const extra =
    area === 'commit' ? { commit } : area === 'branch' ? { commit, base } : area === 'local' ? { local, localTime: Number.isFinite(localTime) ? localTime : null } : {}
  leaf.files = leaf.files.map((f) =>
    samePath(f.path, path) ? { ...f, mode: f.mode === 'rich' ? 'rich' : 'diff', diff: { root, rel, oldRel: oldRel || null, area, status, full: file, ...extra } } : f
  )
  return leaf
}
// An agent's edit from the chat (its tool card, the turn's changed files): its
// before and after in their own diff tab ("name (agent edit)"), read-only.
// original / modified: the file's whole text before and now, or the edit's
// own snippets (snippet: true) when the file no longer holds what it wrote.
function openAgentDiff({ file, original = '', modified = '', snippet = false, key = '', line = null } = {}) {
  if (typeof file !== 'string' || !file || typeof original !== 'string' || typeof modified !== 'string') return null
  const path = diffTabPath(file, 'agent', /^[a-z0-9]{1,16}$/.test(String(key)) ? key : 'edit')
  const leaf = openInTesselEditor({ file: path, line: Number.isInteger(line) && line > 0 ? line : null, preview: true })
  if (!leaf) return null
  leaf.files = leaf.files.map((f) =>
    samePath(f.path, path) ? { ...f, mode: f.mode === 'rich' ? 'rich' : 'diff', diff: { root: null, rel: null, area: 'agent', full: file, original, modified, snippet: !!snippet } } : f
  )
  return leaf
}
// "Review all" under an agent's turn: its task's Review when it works in a
// worktree copy, else Source Control on its folder (the pane made active, so
// the Changes tab shows that pane's copy).
function reviewPaneChanges(paneId) {
  const leaf = paneId ? findLeaf(paneId) : null
  if (!leaf) return false
  const task = taskOfPane(paneId) || boardTasks.find((t) => t.paneId === paneId && t.worktree && t.column !== 'done')
  if (task && task.worktree) {
    openReview(task.id)
    return true
  }
  const ws = wsOfLeaf(paneId)
  if (ws && ws.id !== currentWsId.value) selectWorkspace(ws.id)
  setActive(paneId)
  showSideTab('changes')
  return true
}
// "Create PR" from Source Control: GitHub's pull request form for that folder.
function openCreatePr({ cwd, taskId = null } = {}) {
  const task = taskId ? boardTasks.find((t) => t.id === taskId) : null
  if (task && task.worktree) return openGitHub(task)
  closeMenus()
  paletteOpen.value = false
  issueWorkspaceId.value = currentWsId.value
  githubTaskContext.value = cwd ? { cwd, base: '' } : null
  githubOpen.value = true
}
// A path can go into the active pane when it is a terminal.
const canInsertPath = computed(() => {
  const l = activeId.value ? findLeaf(activeId.value) : null
  return !!l && !hasNoTerminal(l)
})
function terminalHere(dir) {
  // A Live Share host's folder: not on this computer.
  if (isLsharePath(dir)) return showToast(localOnlyText())
  // A folder of a remote project: a terminal on its host, in that folder.
  if (isRemotePath(dir)) {
    const p = parseRemotePath(dir)
    if (p) openPaneBelow(selectedShell.value, null, { remoteHostId: p.hostId, remotePath: p.path })
    return
  }
  openPaneBelow(selectedShell.value, null, { cwd: dir })
}

// The side panel's folder: the project's, or for a project on an SSH host its
// virtual root (ssh://…), which Files, Changes and the editor read over SSH
// (src/main/remoteFs.js).
// What the Files header calls a Live Share project: its name (the root ends in the host's raw project id).
const sideRootTitle = computed(() => {
  const ws = currentWs.value
  return ws && ws.liveShare && typeof ws.name === 'string' ? ws.name : ''
})
const sideRoot = computed(() => {
  const ws = currentWs.value
  if (!ws) return null
  if (ws.remote) return remoteRoot(ws.remote.hostId, ws.remote.path)
  // A Live Share host's project: its virtual root (lshare://…), which Files,
  // Changes and the editor read from the host (main's guestFs.js).
  if (ws.liveShare) return lshareRoot(ws.liveShare.project)
  // A worktree's grid on screen (paneViews.js): Files and Changes show that
  // copy, not the project folder.
  const active = ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
  if (active && viewKey(active, ws.cwd)) return leafViewPath(active)
  return ws.cwd
})
// The folders commit links may ask git about (links/commitLinks.js, checked
// again in main): the open projects, the side panel's folder, the task and
// pane worktree copies. A folder a terminal reports outside them never is.
watch(
  () => {
    const out = []
    for (const ws of workspaces.value) {
      const r = wsRepoRoot(ws)
      if (r) out.push(r)
      forEachLeaf(ws.tree, (l) => l.worktree && l.worktree.path && out.push(l.worktree.path))
    }
    if (sideRoot.value) out.push(sideRoot.value)
    for (const k of boardTasks) if (k.worktree && k.worktree.path) out.push(k.worktree.path)
    return [...new Set(out.filter((p) => typeof p === 'string' && p))].join('\n')
  },
  (list) => setCommitRoots(list ? list.split('\n') : []),
  { immediate: true }
)
// A Live Share host gave the edit right in one of its projects: the files of
// it open read-only are read again (editable now, unless the host says no).
watch(
  () => Object.keys(lshareAccess).filter((p) => lshareAccess[p].edit && lshareAccess[p].state === 'ok').join('\n'),
  (now, before) => {
    const had = new Set(String(before || '').split('\n'))
    for (const project of now.split('\n')) if (project && !had.has(project)) recheckSharedDocs(project)
  }
)
// The Tasks tab of a Live Share host's project: the host's board (a source,
// liveShareWindow.js taskSource), never this computer's.
const sideTaskSource = computed(() => {
  const ws = currentWs.value
  return ws && ws.liveShare ? liveShare.taskSource(ws.liveShare.project) : null
})
// Its Task history tab: the host's finished tasks (costs in dollars only
// with "See my usage").
const sideHistorySource = computed(() => {
  const ws = currentWs.value
  return ws && ws.liveShare ? liveShare.historySource(ws.liveShare.project) : null
})
// A host's task branch opened from its board's Review: read only.
const guestReview = computed(() => liveShare.reviewSource())
// ...its Agents tab: the host's past conversations of it; its Conversations
// tab (and the Activity panel): the host's activity of it.
const sideSessionSource = computed(() => {
  const ws = currentWs.value
  return ws && ws.liveShare ? liveShare.sessionSource(ws.liveShare.project) : null
})
const sideActivitySource = computed(() => {
  const ws = currentWs.value
  return ws && ws.liveShare ? liveShare.activitySource(ws.liveShare.project) : null
})
// A project's activity for Live Share guests who follow it: its own events,
// its panes' and its teams' (newest last), with its teams' names.
function projectActivity(wsId) {
  const ws = wsById(wsId)
  if (!ws) return { events: [], teams: [] }
  const panes = new Set()
  forEachLeaf(ws.tree, (l) => panes.add(l.id))
  const own = teams.value.filter((tm) => teamWsId(tm.id) === wsId)
  const teamIds = new Set(own.map((tm) => tm.id))
  const events = []
  for (let i = activity.length - 1; i >= 0 && events.length < 600; i--) {
    const e = activity[i]
    if (!e || e.scope === 'relay') continue // between projects: never for a guest
    if (e.wsId === wsId || (e.wsId == null && ((e.paneId && panes.has(e.paneId)) || (e.teamId && teamIds.has(e.teamId))))) events.push(toRaw(e))
  }
  return { events: events.reverse(), teams: own.map((tm) => ({ id: tm.id, name: tm.name, color: tm.color || null })) }
}
const sideRemote = computed(() => {
  const ws = currentWs.value
  return ws && ws.remote ? { hostId: ws.remote.hostId, host: remoteHostLabel(ws.remote.hostId), path: ws.remote.path } : null
})
// The Files tab's "Open Editors" (VS Code's): the workspace's open files (its
// editor panes' tabs) and web pages; a click shows one, its × closes it.
function diffTabLabel(f) {
  const name = fileName(docPathOf(f))
  if (f.diff.area === 'commit') return t('editor.tab.commitDiff', '{{name}} ({{commit}})', { name, commit: String(f.diff.commit || '').slice(0, 7) })
  if (f.diff.area === 'staged') return t('editor.tab.stagedDiff', '{{name}} (staged diff)', { name })
  if (f.diff.area === 'local') return localDiffLabel(name, f.diff.localTime)
  if (f.diff.area === 'agent') return t('editor.tab.agentDiff', '{{name}} (agent edit)', { name })
  return t('editor.tab.diff', '{{name}} (diff)', { name })
}
const openEditors = computed(() => {
  const ws = currentWs.value
  if (!ws) return []
  const leaves = []
  forEachLeaf(ws.tree, (l) => leaves.push(l))
  return openEditorsOf({ leaves, activeId: ws.activeId, root: sideRoot.value, isDirty: (p) => !!(getDoc(p) && getDoc(p).dirty), label: diffTabLabel })
})
// The explorer's Outline and Timeline show the project on screen: another
// project comes up, they follow its editor in use (its active pane when an
// editor, else its first editor pane), or show none, never a file of the
// project left behind.
function followProjectEditor() {
  const ws = currentWs.value
  if (!ws) return
  const { keep, pick } = editorPaneToFollow(ws, activeEditor.paneId, { findLeafIn, forEachLeaf })
  if (activeEditor.paneId && !keep) clearActiveEditor(activeEditor.paneId)
  if (!pick || pick.id === activeEditor.paneId) return
  const id = pick.id
  nextTick(() => {
    const pane = getEditorPane(id)
    if (pane && pane.publish) pane.publish()
  })
}
watch(currentWsId, followProjectEditor)

function activateOpenEditor(ed) {
  if (!ed || !findLeaf(ed.paneId)) return
  focusPane(ed.paneId)
  const pane = ed.kind === 'file' ? getEditorPane(ed.paneId) : null
  if (pane && pane.activate) pane.activate(ed.tabPath)
}
function closeOpenEditor(ed) {
  if (!ed || !findLeaf(ed.paneId)) return
  if (ed.kind === 'page') return closeLeaf(ed.paneId)
  const pane = getEditorPane(ed.paneId)
  if (pane && pane.closeTab) pane.closeTab(ed.tabPath)
}
function saveAllEditors() {
  const paths = [...new Set(openEditors.value.filter((e) => e.dirty).map((e) => e.path))]
  if (paths.length) saveDocs(paths)
}
// Close all: every open file (each asks about its unsaved edits); the web
// pages stay (they are panes of their own).
async function closeAllEditors() {
  for (const ed of openEditors.value.filter((e) => e.kind === 'file')) {
    const pane = getEditorPane(ed.paneId)
    if (pane && pane.closeTab) await pane.closeTab(ed.tabPath)
  }
}
// The main process reads files only below the remote projects of the saved
// layout, and lists worktrees and pre-trusts agents only in its local project
// folders: a project added, removed or moved to another folder is saved at
// once (not after the usual short delay), so its Files tab can read the new
// folder right away and the old one is no longer reachable.
watch(
  () =>
    workspaces.value
      .map((w) => (w.remote ? remoteRoot(w.remote.hostId, w.remote.path) : w.liveShare ? '' : w.cwd || ''))
      .filter(Boolean)
      .join('\n'),
  () => saveLayoutNow()
)
function insertPathInPane(text) {
  const id = activeId.value
  const pane = id && getPane(id)
  if (!pane || !pane.paste) return
  pane.paste(text)
  focusPane(id)
}

// The task board: the side panel's Tasks tab (Ctrl+Shift+K). Opening/closing
// the panel changes the terminal area's width — toggleSideTab nudges panes to
// refit with the same event PaneGrid dispatches on a divider drag.
function toggleTaskPanel() {
  toggleSideTab('tasks')
}

// Pane ids are re-minted on every launch (serializeNode drops the id;
// deserializeNode spawns fresh PTYs with new ids), so a persisted task.paneId
// from a previous session points at a pane that no longer exists. After
// hydrating, null any assignment whose pane isn't in the live tree so the board
// never shows a task pinned to a dead pane.
function reconcileTaskPanes() {
  const liveIds = new Set()
  forEachWsLeaf((leaf) => liveIds.add(leaf.id))
  const wsIds = new Set(workspaces.value.map((w) => w.id))
  const fallback = currentWsId.value || (workspaces.value[0] && workspaces.value[0].id)
  for (const task of boardTasks) {
    // Each workspace has its own board. Tasks saved before that (or whose
    // workspace is gone) go to their pane's workspace, else the current one,
    // so none disappears.
    if (!task.wsId || !wsIds.has(task.wsId)) {
      const owner = task.paneId && wsOfLeaf(task.paneId)
      updateTask(task.id, { wsId: owner ? owner.id : fallback })
    }
    if (task.paneId && !liveIds.has(task.paneId)) updateTask(task.id, { paneId: null })
  }
}

// Debounced task persistence — mirrors scheduleSave() for the workspace layout,
// but targets B2's separate taskboard store. Snapshot to plain objects so the
// Vue reactive proxy is stripped before the IPC structured clone.
// Board requests from agents already applied ("<team>/<file>"), saved in the
// board's file with the cards (see syncTeamBoard).
const appliedRequests = new Set()
// With the ids of the cards deleted (taskBoardStore.js): a deleted card is
// never written back, even by a copy of the board from before its deletion.
// Copied from the plain objects under Vue's proxies (copying through the
// proxies was four times slower), and the history (1.3 MB, changed only when
// a card is finished or its figures are read) only when it changed since the
// last save: otherwise the main process keeps the one it has.
const historySync = createHistorySync()
function boardToSave() {
  const out = { tasks: JSON.parse(JSON.stringify(toRaw(boardTasks))), appliedRequests: [...appliedRequests], deleted: deletedTaskIds() }
  const pending = historySync.pending()
  if (pending) {
    out.history = pending.history
    out.historyVersion = pending.version
  }
  return out
}

// Every board save goes here: none while the saved board could not be read
// (locked at start), so it is never overwritten. A save that failed (the
// file held by another program, the history refused) is tried again a few
// seconds later: the change it carried may be the last one before closing.
// Failing again, it waits twice as long each time, up to a minute.
let boardRetryMs = 5000
function boardSaveFailed() {
  taskSave.retry(boardRetryMs)
  boardRetryMs = Math.min(60000, boardRetryMs * 2)
}
function saveBoard() {
  if (boardLocked) return Promise.resolve({ ok: false, error: t('app.board.lockedAtStart', 'The saved board could not be read at start.') })
  const board = boardToSave()
  const saving = window.shellApi.taskBoard.save(board)
  const sent = board.history ? board.historyVersion : null
  Promise.resolve(saving).then(
    (res) => {
      historySync.settle(sent, res)
      if (res && res.ok !== false) boardRetryMs = 5000
      else boardSaveFailed()
    },
    () => {
      historySync.settle(sent, null)
      boardSaveFailed()
    }
  )
  purgePublishedCards()
  return saving
}

// Cards deleted on the board leave every copy published for the agents at
// once (each team's and each workspace board's tasks.json in every project),
// also a board nobody republishes any more: no agent keeps seeing a card
// that is gone.
function purgePublishedCards() {
  const api = window.shellApi.team
  if (!api || !api.forgetTasks) return
  const ids = takeDeletedToPurge()
  if (!ids.length) return
  const dirs = new Set()
  for (const ws of workspaces.value) if (ws.cwd && !ws.remote) dirs.add(ws.cwd)
  for (const team of teams.value) {
    const dir = channelDir(team)
    if (dir) dirs.add(dir)
  }
  // Republished from the board as it is now, whatever was published before.
  for (const k of Object.keys(boardSigs)) delete boardSigs[k]
  for (const dir of dirs) api.forgetTasks({ dir, ids }).catch(() => {})
}
// Saved 500 ms after the last change, at the latest 5 s after the first one
// waiting (saveScheduler.js).
const taskSave = createSaveScheduler(() => saveBoard(), { quietMs: 500, maxWaitMs: 5000 })
const scheduleTaskSave = taskSave.schedule
let stopBoardWatch = null // the board's watchers, set up once it is loaded

// --- Updates ------------------------------------------------------------------
// The main process downloads new versions in the background (updater.js); the
// toolbar shows a button once one is ready, and installing restarts the app
// with every pane reopened where it was.
// The dev build marks itself in the toolbar (yellow logo + "(dev)"), so it
// can't be mistaken for the installed app when both are around.
const isDev = !!window.shellApi.isDev
// The build's sub id (buildId.js), read again when the window is looked at
// again: a development Tessel follows the repository as it moves.
const build = ref(null)
async function readBuild() {
  try {
    build.value = (window.shellApi.build && (await window.shellApi.build())) || null
  } catch {
    /* no sub id shown */
  }
}
readBuild()
window.addEventListener('focus', readBuild)
// The window often keeps the focus while the repository moves (a pull in a pane,
// a merge by an agent, a renderer-only change that reloads nothing): a dev copy
// reads it again every 15 s and when the page is shown again.
if (isDev) {
  const buildTimer = setInterval(readBuild, 15000)
  onBeforeUnmount(() => clearInterval(buildTimer))
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && readBuild())
}
// A development copy: GitHub has newer builds (src/main/devUpdate.js). A yellow
// button next to "dev" opens the list; it is the same on every dev copy.
const devUpdate = ref({ state: 'disabled' })
const devUpdateOpen = ref(false)
// The background code changed on disk since this app started: it does not
// restart by itself (launch.mjs), a banner says so and the user restarts.
const devRestart = ref({ needed: false, count: 0, files: [] })
const devRestartOpen = ref(false)
async function readDevRestart() {
  const api = window.shellApi.devUpdate
  if (!isDev || !api || !api.restartNeeded) return
  try {
    const r = await api.restartNeeded()
    if (r && typeof r.needed === 'boolean') devRestart.value = r
  } catch {
    /* nothing shown */
  }
}
const devUpdateShown = computed(() => isDev && (devUpdate.value.state === 'available' || devUpdate.value.state === 'updated'))
const devUpdateBadge = computed(() => isDev && devUpdateBadgeShown(devUpdate.value, devRestart.value.needed))
// "Restart now": editor files are asked about first, everything is written, then
// the main process starts the next Tessel and leaves (terminals keep running).
// Settings > General > Backup: what is on disk is what is exported, so the window
// writes its latest state first.
provide('saveBeforeBackup', async () => {
  saveLayoutNow()
  await saveActivityNow({ closing: false })
  if (taskSave.cancel()) {
    try {
      await saveBoard()
    } catch {
      /* the file on disk is exported */
    }
  }
})
provide('restartApp', (resolve) => restartDevNow(resolve))
async function restartDevNow(resolve) {
  const dirty = Object.values(editorDocs)
    .filter((d) => d.dirty)
    .map((d) => d.path)
  if (dirty.length && !(await askEditorClose(dirty))) return resolve({ ok: false, reason: 'cancelled' })
  saveLayoutNow()
  await saveActivityNow({ closing: true })
  if (taskSave.cancel()) {
    try {
      await saveBoard()
    } catch {
      /* best-effort */
    }
  }
  let r = { ok: false, reason: 'spawn' }
  try {
    r = await (isDev ? window.shellApi.devUpdate.restart() : window.shellApi.tesselSync.restart())
  } catch {
    /* said in the dialog */
  }
  resolve(r)
}
function copyDevUpdateCommand(text) {
  if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {})
}
async function applyDevUpdate(resolve) {
  let r = { ok: false, reason: 'merge' }
  try {
    r = await window.shellApi.devUpdate.apply()
  } catch {
    /* said in the dialog */
  }
  resolve(r)
  readBuild()
}
function initDevUpdate() {
  const api = window.shellApi.devUpdate
  if (!isDev || !api) return
  api.onStatus((s) => {
    devUpdate.value = s || { state: 'disabled' }
    readBuild() // an update just brought in new commits
  })
  api.status().then((s) => (devUpdate.value = s || { state: 'disabled' })).catch(() => {})
}
initDevUpdate()
readDevRestart()
window.addEventListener('focus', readDevRestart)
const devRestartTimer = isDev ? setInterval(readDevRestart, 60000) : null
onBeforeUnmount(() => devRestartTimer && clearInterval(devRestartTimer))
const updateStatus = ref({ state: 'disabled' })
const updateOpen = ref(false)
const updateInstalling = ref(false)
// This version's GitHub release page ("Release notes" on the update card).
const updateReleaseUrl = computed(() =>
  updateStatus.value.version ? `https://github.com/mindkind1337/tessel/releases/tag/v${updateStatus.value.version}` : '' // i18n-ignore
)
let unsubUpdate = null

function paneCount() {
  let n = 0
  forEachWsLeaf(() => n++)
  return n
}

async function checkForUpdates() {
  if (!window.shellApi.update) return
  updateStatus.value = await window.shellApi.update.check()
}

async function installUpdate() {
  if (updateInstalling.value) return
  // The app restarts: unsaved editor files are asked about first.
  const dirty = Object.values(editorDocs)
    .filter((d) => d.dirty)
    .map((d) => d.path)
  if (dirty.length && !(await askEditorClose(dirty))) return
  updateInstalling.value = true
  // Write everything now instead of waiting for the debounced saves.
  saveLayoutNow()
  await saveActivityNow({ closing: true })
  if (taskSave.cancel()) {
    try {
      await saveBoard()
    } catch {
      /* best-effort */
    }
  }
  const ok = await window.shellApi.update.install()
  if (!ok) {
    updateInstalling.value = false
    showToast(t('app.update.notReady', 'The update is not ready to install yet.'), { kind: 'error' })
  }
}

// Before the first count of this installation (main's installCount.js), once.
async function tellInstallCount() {
  const api = window.shellApi.installCount
  const state = api && (await api.view())
  if (!state || !state.available || !state.on || state.told) return
  showToast(t('app.installCount.notice', 'Tessel now counts its installations: once a day it sends a random number, its version and that of Windows. No name, project or file.'), {
    timeout: 30000,
    actions: [
      { label: t('app.installCount.turnOff', 'Turn off'), run: () => api.set(false) },
      { label: t('app.installCount.ok', 'OK'), run: () => {} }
    ]
  })
  await api.told()
}

async function initUpdates() {
  const api = window.shellApi.update
  if (!api) return
  unsubUpdate = api.onStatus((s) => {
    // A ready update shows Orca's "Update Available" card (UpdateCard.vue).
    updateStatus.value = s
  })
  updateStatus.value = await api.status()
  const done = await api.justInstalled()
  if (done) {
    showToast(t('app.update.done', 'Updated to Tessel {{version}}. Your panes were restored.', { version: done.to }), {
      timeout: 8000
    })
  }
}

function renameAgent(id, name) {
    const leaf = findLeaf(id)
    if (!leaf || !isAgentLeaf(leaf)) return false
    const panes = []
    forEachWsLeaf((pane) => panes.push(pane))
    const error = renameAgentName(panes, id, name)
    if (error) {
      showToast(error === 'taken'
        ? t('app.agentName.taken', 'Another agent already uses "{{name}}". Choose a different name.', { name: String(name).trim() })
        : t('app.agentName.invalid', 'Choose a name of 1-60 characters, without line breaks, # or @ prefixes, or reserved team addresses.'), { kind: 'error' })
      return false
    }
    return true
  }

provide('panelCtx', {
  // The floating terminal is shown with the keyboard: a grid pane that
  // mounts (a reload, a crash recovery) does not take it.
  floatingHasKeyboard: () => floating.hasKeyboard(),
  renameAgent,
  broadcast,
  activeId,
  maximizedId,
  shells,
  // The agents' names, for a pane's hover card (its agent under its name).
  agents,
  selectedShell,
  routeInput,
  // The pane's own menu (split right / down): made as asked.
  splitLeaf: (id, dir, agent = null, shellId = selectedShell.value, worktree = null, opts = {}) => splitLeaf(id, dir, agent, shellId, worktree, { ...opts, exact: true }),
  closeLeaf,
  // The pane's menu: tile the panes of its grid.
  arrangePanes: (id) => arrangePanes(wsOfLeaf(id), id),
  // Groups of panes: the pane menu's, and what their tabs do (ViewTabs.vue).
  paneGroupTargets,
  movePaneToGroup: (paneId, id) => (id === null ? newPaneGroup(wsOfLeaf(paneId), paneId) : movePaneToGroup(paneId, id)),
  paneGroupEdit,
  editPaneGroup: (wsId, id) => (paneGroupEdit.value = { wsId, id }),
  newPaneGroup: (wsId) => newPaneGroup(wsById(wsId)),
  renamePaneGroup: (wsId, id, name) => renamePaneGroup(wsById(wsId), id, name),
  removePaneGroup: (wsId, id) => askRemovePaneGroup(wsById(wsId), id),
  editGroupNote: (wsId, id) => editGroupNote(wsById(wsId), id),
  canArrangePanes: (id) => canArrangePanes(wsOfLeaf(id), id),
  restartLeaf,
  restartWithPermissions,
  restartOnAccount,
  signInOnHost,
  verifyHostAccount,
  resolveHostAccountMismatch,
  checkHostAccount,
  setHostAccountDefault,
  copyAccountDetails,
  // Chat <-> terminal (the same conversation).
  // Asked while the agent works: done when its turn ends (never interrupted).
  switchToChat: (id) => requestSwitch(id, 'chat'),
  switchToTerminal: (id) => requestSwitch(id, 'terminal'),
  // Live Share, as a guest: your own view of a host's agent pane (its chat or
  // its terminal, on your screen only), and its conversation, read only.
  liveShareView: (id, view) => liveShare.setGuestView(id, view),
  // ...and the text size of a host's terminal in its pane (on your screen only).
  liveShareTextSize: (id, size) => liveShare.setGuestTextSize(id, size),
  liveShareChatSource: (id) => liveShare.chatSource(id),
  // ...a host pane's model, effort and state as its header shows them on the
  // host, and its sub-agents (asked of the host).
  liveSharePaneAgent: (id) => liveShare.paneAgent(id),
  liveShareChildrenSource: (id) => liveShare.childrenSource(id),
  // Live Share, as the host: the guests reading a pane's conversation now,
  // and who watches, types in or reads each pane (LiveSharePresence).
  liveShareReaders: (id) => liveShare.readersOf(id),
  liveSharePresence: (id) => liveShare.presenceOf(id),
  liveShareSharesPane: (id) => liveShare.sharesPane(id),
  // ...a page of a shared project: "Hide this page from guests". As a guest:
  // a host's page here (your own browser on its address: "Follow host" on
  // it; an address only the host's side opens: its note).
  liveSharePageShare: (id) => liveShare.pageShare(id),
  setLiveSharePageHidden: (id, hidden) => liveShare.setPageHidden(id, hidden),
  liveShareFollowPage: (id) => liveShare.followPage(id),
  liveShareApprovePage: (id) => liveShare.approvePage(id),
  setLiveSharePageShared: (id, on) => liveShare.setPageShared(id, on),
  liveSharePageNote: (id) => liveShare.pageNote(id),
  // A pane following a Live Share host made active: it leaves the keyboard
  // where it is.
  liveShareQuietFocus: (id) => liveShare.quietFocus(id),
  // A terminal agent's chat view (nothing restarts): what you write there,
  // and its agent's real end (back to the terminal).
  sendFromChatView: (id, text, callbacks) => sendFromChatView(id, text, callbacks),
  chatViewEnded: (id) => chatViewEnded(id),
  // A line typed in a pane's terminal (nothing is typed over it).
  paneUserTyping: (id) => userIsTyping(id),
  // A message of Tessel's being typed into it, or waiting to be (keys of the
  // chat view's mode picker wait for it).
  paneDelivering: (id) => delivering.has(id) || !!(pendingMessages[id] && pendingMessages[id].length) || !!unsent[id] || teamPointer.inFlight(id) || relayPointer.inFlight(id),
  pendingSwitch: (id) => pendingSwitch[id] || null,
  toggleYoloFolder,
  permissionsOf,
  paneFolder: (leaf) => paneFolders(leaf)[0] || null,
  // A pane by its id, in any workspace (or null): the Conversations tab, task
  // cards and the activity log resolve a message's paths against its pane.
  findLeaf: (id) => (typeof id === 'string' && id ? findLeaf(id) : null),
  // An SSH host, for a message's file links on it (useMessageLinks.js):
  // its name, whether it is still saved and whether Tessel is connected to
  // it (nothing signs in from a link).
  remoteHostState: (hostId) => remoteHostState(hostId),
  wakeLeaf: (id) => wakeLeaf(id),
  // A restored remote pane waiting for Connect.
  connectLeaf: (id) => connectLeaf(id),
  // Its agent not installed on its SSH host (the pane's card).
  installMissingAgent: (id) => installMissingAgent(id),
  recheckMissingAgent: (id) => recheckMissingAgent(id),
  missingAgentShell: (id) => missingAgentShell(id),
  missingAgentInstallable: (id) => missingAgentInstallable(id),
  setActive,
  toggleMaximize,
  // The tabs above the panes, drawn in the header of the editor or browser
  // on screen (ViewTabs.vue); a click there shows another tab.
  paneTabs: (id) => paneTabStrips.value[id] || null,
  selectViewTab: (fromId, id, path) => showViewTab(wsOfLeaf(fromId), id, path),
  closeViewTab,
  keepViewTab,
  fontSize,
  notifyAgentDone,
  notifyAgentLimit,
  terminalBell,
  openLauncherAt,
  beginPaneDrag,
  otherPanes,
  sendToPane,
  highlightId,
  voiceTyping,
  voiceTypingIn,
  liveTalk: liveTalk.live,
  toggleLiveTalk,
  voiceLanguages,
  voiceLabel,
  voiceName,
  teamById,
  leaveTeam,
  setTeamLead,
  teamLead,
  taskOfPane,
  trackOf,
  setChildrenRunning,
  unsent,
  resolveUnsent,
  agentReportedDone,
  automationTurnDone,
  copied: (what) => showToast(t('app.toast.copied', '{{what}} copied.', { what }), { timeout: 2000 }),
  toast: (text, opts) => showToast(text, opts),
  // An image a pane shows (a pasted [Image #N], a chat's link): an editor
  // tab through the link router, the lightbox when no tab can show it.
  showImage: (img) => openImageTab(img),
  viewFile: (f) => viewFile(f),
  // A link in a Live Share host's pane (a guest's window): filtered, in the Live Share browser.
  openGuestUrl: (url, opts) => openGuestUrl(url, opts),
  // A file:line link into Tessel's editor ({ file, line, col }).
  openInEditor: (q) => openInTesselEditor(q),
  // An agent's edit in an editor diff tab, and a pane's changes reviewed (the chat's file cards).
  openAgentDiff: (q) => openAgentDiff(q),
  reviewPaneChanges: (id) => reviewPaneChanges(id),
  // Any link (a file, folder, image, PDF, web page, mail address): the one
  // router, so it opens the same way from every surface (links/openTarget.js).
  openTarget: (target, opts) => linkRouter.open(target, opts),
  // The built-in browser: the active ports, a page in the system browser.
  browserPorts: () => browserPorts(),
  // A link a page opens in a new pane (middle-click, Ctrl+click, its menu),
  // in the workspace of the pane it came from, next to it.
  // A page of the agents' separate session opens its new panes in that session.
  // A Live Share guest's click (guestSession), or a page of the guest
  // session, opens its new panes in the guest session.
  openBrowserPane: (url, { fromId = null, activate = false, guestSession = false } = {}) => {
    const ws = (fromId && wsOfLeaf(fromId)) || currentWs.value
    const from = fromId && ws ? findLeafIn(ws.tree, fromId) : null
    const guest = guestSession === true || inheritsGuestSession(from)
    const leaf = openInBrowser({ url, ws, newPane: true, activate, agentSession: !guest && inheritsAgentSession(from), guestSession: guest })
    // A link from a Live Share host's page shown here: its own view session too.
    if (leaf && from && typeof from.viewPartition === 'string') leaf.viewPartition = from.viewPartition
    return leaf
  },
  // A chat agent pane: open or resume its Claude (asks to trust its folder
  // the first time), and the permissions it runs with.
  chatOpen: (leaf, opts) => chatOpen(leaf, opts),
  chatSetOption: (leaf, payload) => chatSetOption(leaf, payload),
  // What the chat runs with now (its mode switches included), else what it would start with.
  // A chat whose last turn was interrupted (its header shows it too).
  chatInterrupted: (id) => !!chatInterrupted[id],
  chatPermissions: (leaf) =>
    leaf && (leaf.chatPermissions === 'yolo' || leaf.chatPermissions === 'manual')
      ? leaf.chatPermissions
      : launchPermissions(null, [leaf && leaf.projectDir, leaf && leaf.cwd], settings.yoloFolders, settings.agentPermissions),
  openExternal: (url) => openExternalUrl(url),
  // Import cookies from another browser (the browser pane's menu).
  openCookieImport: () => {
    cookieImportOpen.value = true
  },
  // Tessel's shortcuts pressed in an editor pane (it keeps them from Monaco).
  appShortcut: (e) => onKey(e, { fromEditor: true })
})

function splitActive(dir) {
  if (activeId.value) splitLeaf(activeId.value, dir, null, selectedShell.value, null, { inheritView: true, onHost: true, exact: true })
}

function closeActive() {
  if (activeId.value) closeLeaf(activeId.value)
}

function toggleBroadcast() {
  broadcast.value = !broadcast.value
}

// The toolbar's pin: Tessel's window stays above every other window. Saved
// with the settings, so it comes back pinned at the next launch.
function toggleAlwaysOnTop() {
  settings.alwaysOnTop = !settings.alwaysOnTop
}
watch(
  () => settings.alwaysOnTop,
  (on) => {
    if (window.shellApi.setAlwaysOnTop) window.shellApi.setAlwaysOnTop(!!on)
    // Made see-through from the next start: its top bar then never fades.
    if (on) settings.glassWindow = true
  },
  { immediate: true }
)
// While pinned, the slider beside the pin makes the whole window see-through
// (settings.pinOpacity, 20%..100%); unpinned, it is opaque again.
const pinOpacityPercent = computed(() => Math.round((Number(settings.pinOpacity) || 1) * 100))
function setPinOpacity(percent) {
  const n = Number(percent)
  if (Number.isFinite(n)) settings.pinOpacity = Math.min(100, Math.max(20, Math.round(n))) / 100
}
// A step of the pinned window's opacity, from click-through's keys (Ctrl+-,
// Ctrl++, Ctrl+0: back to opaque) or Ctrl+wheel: 'less' | 'more' | 'reset'.
const PIN_OPACITY_STEP = 10
function stepPinOpacity(step) {
  if (!settings.alwaysOnTop) return
  if (step === 'reset') setPinOpacity(100)
  else if (step === 'more' || step === 'less') {
    // Settings > Accessories; the constant when none is set.
    const by = Number(settings.pinOpacityStep) || PIN_OPACITY_STEP
    setPinOpacity(pinOpacityPercent.value + (step === 'more' ? by : -by))
  }
}
// Pinned: Ctrl+wheel anywhere in Tessel sets its opacity (up, more visible),
// before a terminal scrolls or the page zooms. The chat in use keeps its own
// (its text size): this listener is asked first, so the chat says so on itself.
function pinOpacityWheel(e) {
  if (!settings.alwaysOnTop || !e.ctrlKey || e.altKey || e.metaKey || !e.deltaY || e.defaultPrevented) return
  if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-ctrl-wheel="own"]')) return
  e.preventDefault()
  e.stopPropagation()
  stepPinOpacity(e.deltaY < 0 ? 'more' : 'less')
}
let offPinOpacityKey = null
onMounted(() => {
  window.addEventListener('wheel', pinOpacityWheel, { capture: true, passive: false })
  if (window.shellApi.onPinOpacityKey) offPinOpacityKey = window.shellApi.onPinOpacityKey(stepPinOpacity)
})
onBeforeUnmount(() => {
  window.removeEventListener('wheel', pinOpacityWheel, { capture: true })
  if (offPinOpacityKey) offPinOpacityKey()
  offPinOpacityKey = null
})
// Only the backgrounds of a see-through window fade (windowGlass.js: two CSS
// variables, and the browser glides), never the whole window: the text and the
// top bar keep all their opacity. Every change restyles the whole page (some
// 120 ms here), so one a frame at most, the latest asked. A window not made
// see-through yet (before the first pin's restart) stays opaque, and says so.
let shownOpacity = null
let opacityFrame = 0
let restartAskedAt = 0
const RESTART_ASK_MS = 20000
const pinOpacityTarget = () => (settings.alwaysOnTop ? Number(settings.pinOpacity) || 1 : 1)
function showOpacity(value) {
  // Once: a page loaded again in a window an older Tessel had faded whole.
  if (shownOpacity === null && window.shellApi.setWindowOpacity) window.shellApi.setWindowOpacity(1)
  shownOpacity = value
  if (glass.active) {
    glass.alpha = value
    applyGlassAlpha()
  } else if (value < 1) askGlassRestart()
}
function askGlassRestart() {
  if (Date.now() - restartAskedAt < RESTART_ASK_MS) return
  restartAskedAt = Date.now()
  showToast(t('app.toolbar.glassRestart', 'Restart Tessel once to see through it. Your terminals and agents keep running.'), {
    timeout: RESTART_ASK_MS,
    action: {
      label: t('app.toolbar.glassRestartNow', 'Restart'),
      run: () =>
        restartDevNow((r) => {
          if (!r.ok && r.reason !== 'cancelled') showToast(t('app.toolbar.glassRestartFailed', 'Tessel could not restart by itself: close it and open it again.'), { kind: 'error' })
        })
    }
  })
}
function easeOpacity() {
  if (shownOpacity === null || typeof requestAnimationFrame !== 'function') {
    showOpacity(pinOpacityTarget())
    return
  }
  if (opacityFrame) return
  opacityFrame = requestAnimationFrame(() => {
    opacityFrame = 0
    showOpacity(pinOpacityTarget())
  })
}
watch(pinOpacityTarget, easeOpacity, { immediate: true })
// The theme's colours read again once it is applied (a palette theme sets
// them when the page starts).
onMounted(() => {
  if (glass.active) paintGlass()
})
onBeforeUnmount(() => {
  if (opacityFrame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(opacityFrame)
  opacityFrame = 0
})
// Another theme: the faded backgrounds are painted again from its colours.
watch(
  () => settings.theme,
  () => {
    if (glass.active) paintGlass()
  }
)
// Pinned once: the window is created see-through from its next start, so the
// slider fades the backgrounds and never the top bar.
watch(
  () => settings.glassWindow,
  (on) => {
    if (on && window.shellApi.setWindowGlass) window.shellApi.setWindowGlass(true)
  },
  { immediate: true }
)
// The pinned window's click-through (the toggle beside the pin, not saved:
// every start takes its clicks): clicks go to the window underneath, except on
// the top bar and its menus (clickThrough.js), judged as the pointer moves.
const clickThrough = ref(false)
const clicks = createClickThrough({
  setPass: (pass) => {
    if (window.shellApi.setClickThrough) window.shellApi.setClickThrough(pass)
  },
  open: clickThroughBusy
})
// A menu or a dialog is open (the search, the settings): Tessel takes every
// click then, so one beside it closes it as usual.
function clickThroughBusy() {
  return !!openMenu.value || dialogOpen() || document.body.classList.contains('popup-open') || !!document.querySelector('[aria-modal="true"]')
}
onMounted(() => watch(() => !!openMenu.value || dialogOpen(), () => clicks.refresh(), { flush: 'post' }))
function toggleClickThrough() {
  clickThrough.value = !clickThrough.value
}
// Its keys, only while it is on; Settings > Accessories turns them off, and the
// window underneath (a game) then keeps them.
function clickThroughKeys() {
  if (window.shellApi.setClickThroughKeys) window.shellApi.setClickThroughKeys(clickThrough.value && settings.clickThroughKeys !== false)
}
watch(
  () => settings.clickThroughKeys,
  () => {
    if (clickThrough.value) clickThroughKeys()
  }
)
watch(clickThrough, (on) => {
  // Its keys (Ctrl+-, Ctrl++, Ctrl+0) work from the window underneath too.
  clickThroughKeys()
  clicks.set(on)
})
// Unpinned: Tessel takes its clicks again.
watch(
  () => settings.alwaysOnTop,
  (on) => {
    if (!on) clickThrough.value = false
  }
)
onBeforeUnmount(() => {
  clicks.set(false)
  if (window.shellApi.setClickThroughKeys) window.shellApi.setClickThroughKeys(false)
})

function applyGrid(v) {
  if (!v) return
  const [cols, rows] = v.split('x').map(Number)
  closeMenus()
  buildGrid(cols, rows)
}

function toggleMenu(name) {
  launcher.open = false
  openMenu.value = openMenu.value === name ? null : name
}

// --- Command palette (Ctrl+Shift+P, or the search box in the toolbar) ------------
const paletteOpen = ref(false)
const paletteCommands = ref([])

function openPalette() {
  closeMenus()
  paletteCommands.value = buildCommands()
  paletteOpen.value = true
}

function togglePalette() {
  if (paletteOpen.value) paletteOpen.value = false
  else openPalette()
}

// Everything the palette can do, built fresh each time it opens.
function buildCommands() {
  const cmds = []
  const add = (group, title, run, extra = {}) =>
    cmds.push({ id: `${group}:${cmds.length}`, group, title, run, ...extra })

  for (const s of shells.value) {
    add(t('app.cmd.group.new', 'New'), t('app.cmd.newNamed', 'New {{name}}', { name: s.name }), () => launch({ kind: 'shell', id: s.id }), {
      shortcut: s.id === selectedShell.value ? 'Ctrl+Shift+T' : ''
    })
  }
  for (const a of launchableAgents.value.filter((x) => x.available)) {
    add(t('app.cmd.group.new', 'New'), t('app.cmd.newNamed', 'New {{name}}', { name: a.name }), () => launch({ kind: 'agent', id: a.id }), { hint: t('app.cmd.aiAgent', 'AI agent') })
    // More than one account signed in (a project on this computer, not a
    // Live Share guest's): one per account.
    if (!(currentWs.value && (currentWs.value.remote || liveShare.isGuestWs(currentWs.value))))
      for (const c of accountChoices(a.id))
        add(t('app.cmd.group.new', 'New'), t('app.cmd.newOnAccount', 'New {{name}} on {{account}}', { name: a.name, account: c.name }), () => launch({ kind: 'agent', id: a.id, accountId: c.id }), {
          hint: c.title
        })
  }
  add(t('app.cmd.group.new', 'New'), t('app.cmd.newWorkspace', 'New workspace'), createWorkspace, { shortcut: 'Ctrl+Shift+N' })
  add(t('app.cmd.group.new', 'New'), t('project.cmd.addProject', 'Add a project…'), openAddProject)
  if (currentWs.value && (currentWs.value.cwd || currentWs.value.remote))
    add(t('app.cmd.group.new', 'New'), t('app.cmd.newChat', 'New Claude agent (chat)'), () => openChatAgent(), {
      hint: t('app.cmd.newChatHint', 'Claude without a terminal: team messages reach it as turns of their own')
    })
  if (currentWs.value && (currentWs.value.cwd || currentWs.value.remote))
    add(t('app.cmd.group.new', 'New'), t('app.cmd.newChatCodex', 'New Codex agent (chat)'), () => openChatAgent({ agent: 'codex' }), {
      hint: t('app.cmd.newChatCodexHint', 'Codex without a terminal: team messages reach it as turns of their own')
    })
  // Only when OpenCode is installed.
  if (currentWs.value && currentWs.value.cwd && !currentWs.value.remote && agentById('opencode') && agentById('opencode').available !== false)
    add(t('app.cmd.group.new', 'New'), t('app.cmd.newChatOpencode', 'New OpenCode agent (chat)'), () => openChatAgent({ agent: 'opencode' }), {
      hint: t('app.cmd.newChatOpencodeHint', 'OpenCode without a terminal: team messages reach it as turns of their own')
    })
  if (currentWs.value)
    add(t('app.cmd.group.new', 'New'), t('app.cmd.newBrowser', 'New browser pane'), () => openInBrowser({ newPane: true, focusAddress: true }), {
      hint: t('app.cmd.newBrowserHint', 'A web page next to your terminals (your dev server, docs)')
    })

  // The project on screen (never a Live Share guest's: it is its host's).
  if (currentWs.value && !liveShare.isGuestWs(currentWs.value)) {
    const wsId = currentWs.value.id
    const projectGroup = t('app.cmd.group.project', 'Project')
    add(projectGroup, t('app.cmd.renameProject', 'Rename project…'), () => sidebarEl.value && sidebarEl.value.openRenameDialog(wsId))
    add(projectGroup, t('app.cmd.changeProjectFolder', 'Change project folder…'), () => setWorkspaceFolder(wsId))
  }

  const layout = t('app.cmd.group.layout', 'Layout')
  add(layout, t('app.cmd.splitRight', 'Split right'), () => splitActive('row'), { shortcut: 'Ctrl+Shift+E' })
  add(layout, t('app.cmd.splitDown', 'Split down'), () => splitActive('col'), { shortcut: 'Ctrl+Shift+O' })
  if (canArrangePanes(currentWs.value))
    add(layout, t('app.cmd.arrangeGrid', 'Arrange panes in a grid'), () => arrangePanes(), {
      hint: t('app.cmd.arrangeGridHint', 'Equal panes, as square as the room allows; new panes then tile too')
    })
  if (canGroupPanes(currentWs.value) && currentWs.value.tree) {
    const ws = currentWs.value
    add(layout, t('app.paneGroups.new', 'New group of panes'), () => newPaneGroup(ws))
    for (const g of paneGroupList(ws)) add(layout, t('app.paneGroups.goTo', 'Go to group: {{name}}', { name: g.name }), () => showPaneGroup(ws, g.id))
  }
  for (const o of gridOptions) add(layout, t('app.cmd.evenGrid', 'Even grid {{grid}}', { grid: o.label }), () => applyGrid(o.value))
  if (activeId.value) {
    const id = activeId.value
    add(layout, t('app.cmd.maximize', 'Maximize or restore the active pane'), () => toggleMaximize(id))
    // Reset Terminal (TerminalPane): only a mounted terminal pane can do it.
    if (getPane(id)?.resetInputModes)
      add(layout, t('app.cmd.resetTerminal', 'Reset the active terminal'), () => getPane(id)?.resetInputModes(), {
        hint: t('app.cmd.resetTerminalHint', 'Turns off modes a program left on; it keeps running')
      })
    // A terminal agent's chat view (nothing restarts: TerminalPane).
    const leaf = findLeaf(id)
    if (leaf && canShowChatView(leaf))
      add(layout, leaf.chatView ? t('pane.menu.switchToTerminalView', 'Switch to terminal view') : t('pane.menu.switchToChatView', 'Switch to chat view'), () => {
        leaf.chatView = !leaf.chatView || undefined
      })
    // A Claude or Codex terminal on an SSH host: on in a chat pane there.
    if (leaf && leaf.kind === 'agent' && leaf.remoteHostId && !leaf.detected && leaf.sessionId && REMOTE_CHAT_VIEW_AGENTS.includes(leaf.agentId))
      add(layout, t('pane.menu.continueOnHost', 'Continue in a chat pane (on the host)'), () => requestSwitch(id, 'chat'))
  }
  add(layout, t('app.cmd.closeActive', 'Close the active pane'), closeActive, { shortcut: 'Ctrl+Shift+W' })
  add(layout, sidebarCollapsed.value ? t('app.cmd.showSidebar', 'Show the sidebar') : t('app.cmd.hideSidebar', 'Hide the sidebar'), toggleSidebar)
  add(layout, floating.state.open ? t('app.cmd.hideFloating', 'Hide the floating terminal') : t('app.cmd.showFloating', 'Show the floating terminal'), toggleFloating, {
    shortcut: 'Ctrl+`',
    hint: t('app.cmd.floatingHint', "A terminal over the workspace, in the project's folder; it keeps running when hidden")
  })
  add(layout, settings.alwaysOnTop ? t('app.cmd.unpinWindow', 'Unpin Tessel (no longer above other windows)') : t('app.cmd.pinWindow', 'Pin Tessel above other windows'), toggleAlwaysOnTop, {
    hint: t('app.cmd.pinWindowHint', 'Tessel stays in front of every other window, even when you click elsewhere')
  })

  const agentsGroup = t('app.cmd.group.agents', 'Agents')
  add(agentsGroup, t('app.cmd.resumeSession', 'Resume a past conversation'), openSessions, {
    hint: t('app.cmd.resumeSessionHint', 'Reopen a past agent conversation')
  })
  add(agentsGroup, taskPanelOpen.value && sideTab.value === 'dashboard' ? t('app.cmd.hideAgentDashboard', 'Hide Agent Dashboard') : t('app.cmd.showAgentDashboard', 'Show Agent Dashboard'), () => toggleSideTab('dashboard'), {
    hint: t('app.cmd.agentDashboardHint', 'Every agent of every project at a glance')
  })
  add(agentsGroup, taskPanelOpen.value && sideTab.value === 'history' ? t('app.cmd.hideSessionHistory', 'Hide past conversations') : t('app.cmd.showSessionHistory', 'Show past conversations'), () => toggleSideTab('history'), {
    hint: t('app.cmd.sessionHistoryHint', 'Browse, search and resume past agent conversations')
  })
  add(agentsGroup, taskPanelOpen.value && sideTab.value === 'conversations' ? t('conversations.cmd.hide', 'Hide Conversations') : t('conversations.cmd.show', 'Show Conversations'), () => toggleSideTab('conversations'), {
    hint: t('conversations.cmd.hint', 'What the agents of a team said to each other and to you')
  })
  add(agentsGroup, taskPanelOpen.value && sideTab.value === 'taskHistory' ? t('taskHistory.cmd.hide', 'Hide Task history') : t('taskHistory.cmd.show', 'Show Task history'), () => toggleSideTab('taskHistory'), {
    hint: t('taskHistory.cmd.hint', 'Finished tasks with their time, tokens and estimated cost')
  })
  add(agentsGroup, t('app.cmd.mcp', 'MCP servers'), () => (mcpOpen.value = true), { hint: t('app.cmd.mcpHint', 'Give agents extra tools') })
  add(agentsGroup, t('app.cmd.skills', 'Skills'), () => (skillsOpen.value = true), { hint: t('app.cmd.skillsHint', 'See, add and remove agent skills') })
  add(agentsGroup, t('app.cmd.installTools', 'Install tools'), openTools, { hint: t('app.cmd.installToolsHint', 'Git, Node.js and the other tools agents use') })
  add(agentsGroup, t('app.cmd.checkAgentUpdates', 'Check for agent updates'), () => checkAgentUpdates({ force: true }), {
    hint: t('app.cmd.checkAgentUpdatesHint', 'Newer versions of your installed agent CLIs')
  })
  if (agentUpdateCount.value) {
    add(agentsGroup, t('app.cmd.updateAgents', 'Update agents ({{count}})', { count: agentUpdateCount.value }), () => openSettingsAt('agents'), {
      hint: t('app.cmd.updateAgentsHint', 'Settings > Agents: update, then resume each conversation')
    })
  }
  add(agentsGroup, broadcast.value ? t('app.cmd.broadcastOff', 'Turn broadcast off') : t('app.cmd.broadcastOn', 'Turn broadcast on'), toggleBroadcast, {
    shortcut: 'Ctrl+Shift+B'
  })
  add(
    agentsGroup,
    taskBoardShown.value ? t('app.cmd.hideBoard', 'Hide the task board') : t('app.cmd.showBoard', 'Show the task board'),
    toggleTaskPanel,
    {
      shortcut: 'Ctrl+Shift+K'
    }
  )

  // Quick commands (Settings > Quick commands): sent to the active pane
  // (a terminal: an editor pane takes no command).
  if (activeId.value && findLeaf(activeId.value) && !hasNoTerminal(findLeaf(activeId.value))) {
    const id = activeId.value
    for (const q of settings.quickCommands || []) {
      add(t('app.cmd.group.quick', 'Quick commands'), t('app.cmd.runQuick', 'Run: {{name}}', { name: q.name }), () => runQuickCommand(id, q), {
        hint: q.text.length > 60 ? `${q.text.slice(0, 60)}…` : q.text
      })
    }
  }
  const files = t('app.cmd.group.files', 'Files')
  add(files, explorerOpen.value ? t('app.cmd.hideExplorer', 'Hide the file explorer') : t('app.cmd.showExplorer', 'Show the file explorer'), toggleExplorer, {
    shortcut: 'Ctrl+Shift+X',
    hint: t('app.cmd.explorerHint', "The project's files, with their git status")
  })
  add(files, taskPanelOpen.value && sideTab.value === 'changes' ? t('app.cmd.hideScm', 'Hide Source Control') : t('app.cmd.showScm', 'Show Source Control'), () => toggleSideTab('changes'), {
    shortcut: 'Ctrl+Shift+G',
    hint: t('app.cmd.scmHint', 'Stage, commit, push; review diffs and send notes to an agent')
  })
  add(files, t('app.cmd.jumpToFile', 'Jump to a file…'), openFinder, {
    shortcut: 'Ctrl+Shift+J',
    hint: t('app.cmd.jumpToFileHint', "Find a file of this workspace's project by a few letters")
  })
  add(t('app.cmd.group.quick', 'Quick commands'), t('app.cmd.editQuick', 'Add or edit quick commands'), () => openSettingsAt('quick-commands'), {
    hint: t('app.cmd.editQuickHint', 'Text you send to a pane in two keystrokes')
  })
  add(t('app.cmd.group.settings', 'Settings'), t('app.cmd.stats', 'Stats & Usage'), () => openSettingsAt('stats'), { hint: t('app.cmd.statsHint', 'Token analytics, daily usage, models, projects and conversations') })

  add(t('app.cmd.group.task', 'Task'), t('app.cmd.newTask', 'New task…'), openNewTask, { hint: t('app.cmd.newTaskHint', 'Give an agent a task, in its own copy of the project') })
  if (currentWs.value && currentWs.value.cwd && !currentWs.value.remote && window.shellApi.worktreeCleanupScan) {
    const wsId = currentWs.value.id
    add(t('app.cmd.group.task', 'Task'), t('app.cmd.cleanupWorktrees', 'Clean up worktrees…'), () => openWorktreeCleanup(wsId), {
      hint: t('app.cmd.cleanupWorktreesHint', "Remove this project's merged or inactive worktrees, with their git state")
    })
  }
  add(t('app.cmd.group.task', 'Task'), t('app.cmd.automations', 'Automations'), () => openSettingsAt('automations'), {
    hint: t('app.cmd.automationsHint', 'Run an agent task on a schedule while Tessel is open')
  })
  const issues = t('app.cmd.group.issues', 'Issues')
  add(issues, t('app.cmd.github', 'GitHub issues and pull requests'), () => openGitHub(), { hint: t('app.cmd.githubHint', 'Browse, create, check and start a task from GitHub') })
  add(issues, t('app.cmd.linear', 'Linear issues'), openLinear, { hint: t('app.cmd.linearHint', 'Assigned issues, teams, states and new agent tasks') })
  const activeTask = activeId.value ? taskOfPane(activeId.value) : null
  if (activeTask?.worktree) add(issues, t('app.cmd.createPr', 'Create a GitHub pull request from this task copy'), () => openGitHub(activeTask))
  if (currentWs.value) {
    const wsId = currentWs.value.id
    const wsGroup = t('app.cmd.group.workspace', 'Workspace')
    add(wsGroup, t('app.cmd.messageAll', 'Message every agent in this workspace'), () => startWsMessage(wsId), {
      hint: t('app.cmd.messageAllHint', 'One message, sent to each agent (never to plain shells)')
    })
    add(wsGroup, t('app.cmd.activity', 'Activity of the agents'), () => openActivity('workspace'), {
      hint: t('app.cmd.activityHint', 'Messages, approvals, limits and working time')
    })
    add(wsGroup, t('app.cmd.notes', 'Project notes'), () => openNotesView(wsId), {
      hint: t('app.cmd.notesHint', 'Read or edit the notes the agents of this workspace share')
    })
    add(wsGroup, t('app.cmd.notesExternal', 'Open project notes in a text editor'), () => openProjectNotes(wsId))
    add(wsGroup, t('app.cmd.shareNotes', 'Share project notes with the agents'), () => shareProjectNotes(wsId), {
      hint: t('app.cmd.shareNotesHint', 'Tell each agent where the notes are')
    })
  }

  for (const theme of THEMES) {
    if (theme.id !== settings.theme) {
      add(t('app.cmd.group.theme', 'Theme'), t('app.cmd.theme', 'Theme: {{name}}', { name: theme.label }), () => (settings.theme = theme.id), { hint: theme.description })
    }
  }

  add('Tessel', t('app.cmd.settings', 'Settings'), () => (settingsOpen.value = true), { shortcut: 'Ctrl+,' })
  add('Tessel', t('app.cmd.help', 'Keyboard shortcuts and help'), () => (helpOpen.value = true), { shortcut: 'F1' })
  if (updateStatus.value.state === 'ready') {
    add('Tessel', t('app.cmd.installUpdate', 'Install update {{version}}', { version: updateStatus.value.version }), () => (updateOpen.value = true))
  } else {
    add('Tessel', t('app.cmd.checkUpdates', 'Check for updates'), checkForUpdates)
  }
  add('Tessel', t('app.cmd.openLogs', 'Open the logs folder'), openLogs)
  add('Tessel', t('app.cmd.copyDiagnostics', 'Copy diagnostics'), copyDiagnostics)

  for (const w of workspaces.value) {
    if (w.id !== currentWsId.value) {
      add(t('app.cmd.group.goWorkspace', 'Go to workspace'), w.name, () => selectWorkspace(w.id), { hint: w.cwd || '' })
    }
  }
  for (const w of workspaces.value) {
    forEachLeaf(w.tree, (leaf) => {
      add(t('app.cmd.group.goPane', 'Go to pane'), paneLabel(leaf), () => focusPane(leaf.id), {
        hint: workspaces.value.length > 1 ? w.name : leaf.shellName || ''
      })
    })
  }
  return cmds
}

// Run a toolbar menu command and close the menu.
function menuAction(fn) {
  closeMenus()
  fn()
}

function agentById(id) {
  return agents.value.find((a) => a.id === id) || null
}

// Open a terminal (kind 'shell') or an agent next to `targetId`, per the
// chosen placement. Agents run inside the default shell.
// installOnHost: picked as "Install…" on an SSH project (the agent missing
// there): its pane opens with its "not installed" card and its install is
// asked right away; installed by hand since, it simply starts.
// side: the place picked in the + menu ('auto': into the grid, Settings >
// Terminal; 'left' | 'right' | 'down': made as asked); none: the placement.
async function launch({ kind, id, sessionOptions = null, accountId, installOnHost = false, side = null }, targetId = activeId.value, where = placement.value) {
  // The account it starts on, chosen in the + menu (else the default one).
  const account = accountId === null || typeof accountId === 'string' ? { accountId } : {}
  const exact = side ? side !== 'auto' : where !== placement.value
  if (side && side !== 'auto') where = side
  closeMenus()
  // In a Live Share project: a terminal or an agent opens on the host's
  // computer (its own install and settings), and shows here from there.
  const shareWs = (targetId && wsOfLeaf(targetId)) || currentWs.value
  if (liveShare.isGuestWs(shareWs)) {
    if (kind === 'agent' || kind === 'shell') liveShare.openOnHost(kind === 'agent' ? { kind: 'agent', agent: id, ...(sessionOptions && typeof sessionOptions.model === 'string' ? { model: sessionOptions.model } : {}) } : { kind: 'terminal' }, shareWs)
    else showToast(t('liveShare.onlyTerminals', 'In a Live Share project, only terminals and agents can be opened (on the host’s computer).'), { timeout: 6000 })
    return
  }
  // A chat agent (Claude): a pane of its own next to the active one.
  if (kind === 'browser') {
    openInBrowser({ ws: (targetId && wsOfLeaf(targetId)) || currentWs.value, newPane: true, focusAddress: true })
    return
  }
  if (kind === 'chat') {
    const baseWs = (targetId && wsOfLeaf(targetId)) || currentWs.value
    openChatAgent({ ws: baseWs, agent: CHAT_AGENTS.includes(id) ? id : 'claude', ...account })
    return
  }
  const agent = kind === 'agent' ? agentById(id) : null
  // On an SSH host, Tessel's agents go by what the host has (checked again
  // as they start), not by this computer's install.
  const hostWs = (targetId && wsOfLeaf(targetId)) || currentWs.value
  const onHostAgent = !!(agent && hostWs && hostWs.remote && !agent.custom)
  if (kind === 'agent' && (!agent || (agent.available === false && !onHostAgent))) return
  const shellId = kind === 'shell' ? id : selectedShell.value

  // Optionally give the agent its own git worktree + branch.
  let worktree = null
  const baseWs = (targetId && wsOfLeaf(targetId)) || currentWs.value
  // Worktree creation yields to navigation. Keep the launch's project and host,
  // rather than borrowing whichever workspace is active when it finishes.
  const launchCwd = baseWs ? baseWs.cwd : null
  const launchRemote = baseWs && baseWs.remote ? { ...baseWs.remote } : null
  const launchViewId = currentWs.value && currentWs.value.id
  if (agent && useWorktree.value && worktreeState.available && baseWs && baseWs.cwd) {
    const res = await window.shellApi.createWorktree(baseWs.cwd, agent.id, worktreeSettings())
    if (!res || !res.ok) {
      showToast((res && res.error) || t('app.worktree.createFailed', 'Could not create a separate copy.'), {
        kind: 'error',
        timeout: 8000
      })
      return
    }
    worktree = { path: res.path, branch: res.branch }
    showToast(
      t('app.worktree.created', '{{agent}} works on branch {{branch}} in {{path}}. When it is done, merge it from the main folder with: git merge {{branch}}', { agent: agent.name, branch: res.branch, path: res.path }),
      { timeout: 12000 }
    )
  }

  if (where === 'workspace') {
    const ws = makeWorkspace(
      agent ? agent.name.replace(/\s+(CLI|Code)$/i, '') : nextWorkspaceName()
    )
    ws.cwd = launchCwd
    ws.remote = launchRemote
    workspaces.value.push(ws)
    if (currentWs.value && currentWs.value.id === launchViewId) selectWorkspace(ws.id)
    const leaf = await createLeaf(shellId, agent, ws.cwd, worktree, wsLeafOpts(ws, { sessionOptions, ...account }))
    if (leaf) {
      ws.tree = leaf
      showActive(ws, leaf.id)
    }
    offerHostInstall(leaf, installOnHost)
    return
  }

  const ws = (targetId && wsOfLeaf(targetId)) || currentWs.value
  if (targetId && ws && ws.tree) {
    const leaf = await splitLeaf(targetId, where === 'down' ? 'col' : 'row', agent, shellId, worktree, { before: where === 'left', sessionOptions, inheritView: true, ...(exact ? { exact: true } : {}), ...account })
    offerHostInstall(leaf, installOnHost)
    return
  }
  if (!ws) return
  const leaf = await createLeaf(shellId, agent, ws.cwd, worktree, wsLeafOpts(ws, { sessionOptions, ...account }))
  if (leaf) {
    addFirstPane(ws, leaf)
  }
  offerHostInstall(leaf, installOnHost)
}
// Picked as "Install…": the pane shows its card; its install asked now.
function offerHostInstall(leaf, asked) {
  if (asked && leaf && leaf.agentMissing) installMissingAgent(leaf.id)
}

// Agents: built-in list from the main process plus your own (settings), with
// availability checked against the current PATH.
async function loadAgents(refresh = false) {
  const custom = settings.customAgents.map((a) => ({ ...a }))
  try {
    const fn =
      refresh && window.shellApi.refreshAgents
        ? window.shellApi.refreshAgents
        : window.shellApi.listAgents
    const list = await fn(custom)
    if (Array.isArray(list)) {
      const before = new Set(agents.value.filter((a) => a.available).map((a) => a.id))
      agents.value = list
      // An agent installed since the team tools were set up (Install button,
      // or by hand): set them up again so it gets them, and the board rule in
      // its memory, without restarting Tessel.
      if (teamToolsReady && list.some((a) => a.available && !a.custom && !before.has(a.id))) {
        teamToolsReady = false
        installTeamToolsOnce()
      }
    }
  } catch {
    /* keep the previous list */
  }
}

// Open a new pane below the active one (or as the workspace's only pane).
async function openPaneBelow(shellId, agent = null, opts = {}) {
  const ws = currentWs.value
  if (!ws) return null
  // What this computer runs never opens in a Live Share project.
  if (liveShare.isGuestWs(ws)) {
    liveShare.notHere()
    return null
  }
  if (activeId.value && ws.tree) return splitLeaf(activeId.value, 'col', agent, shellId, null, { inheritView: true, ...opts })
  const leaf = await createLeaf(shellId, agent, ws.cwd, null, wsLeafOpts(ws, opts))
  if (leaf) addFirstPane(ws, leaf)
  return leaf
}

// Remote hosts (remoteHosts.js): Connect opens a terminal pane running ssh
// on the host; Manage Remote Hosts opens Settings > SSH Hosts.
setRemoteHostHandlers({
  connect: async (target) => {
    settingsOpen.value = false
    return !!(await openPaneBelow(selectedShell.value, null, { remoteHostId: target.id }))
  },
  openSettings: () => openSettingsAt('ssh')
})
initRemoteHosts()

// --- Add a project (components/project/AddProjectDialog.vue) ----------------
// The sidebar's "Add project" opens it; it hands back the projects to make:
// a local folder, a clone, a new project, several repositories (separately or
// as one group), or a folder on an SSH host.
const addProjectOpen = ref(false)
function openAddProject() {
  closeMenus()
  paletteOpen.value = false
  addProjectOpen.value = true
}
function remoteHostLabel(hostId) {
  const target = remoteHostsState.targets.find((x) => x.id === hostId)
  return target ? target.label || target.host : hostId
}
// -> { label, saved, connected } (connecting counts: its files can be asked for).
function remoteHostState(hostId) {
  const target = remoteHostsState.targets.find((x) => x.id === hostId)
  const s = remoteHostsState.states[hostId]
  return { label: target ? target.label || target.host : hostId, saved: !!target, connected: !!target && (hostShared(hostId) || !!(s && (s.status === 'connected' || s.status === 'connecting'))) }
}
// user@host:port of a saved host and its login, for the sidebar card's
// folder line (the saved record only: no password, no key path).
function remoteHostWho(hostId) {
  const target = remoteHostsState.targets.find((x) => x.id === hostId)
  return target ? { address: hostAddress(target, { port: true }), user: target.username || '' } : {}
}
function sameProject(ws, spec) {
  if (spec.remote) return !!(ws.remote && ws.remote.hostId === spec.remote.hostId && ws.remote.path === spec.remote.path)
  return !ws.remote && !!ws.cwd && !!spec.cwd && samePath(ws.cwd, spec.cwd)
}
async function addProjects({ projects, source } = {}) {
  addProjectOpen.value = false
  const list = Array.isArray(projects) ? projects : []
  let firstId = null
  let added = 0
  for (const spec of list) {
    const existing = workspaces.value.find((w) => sameProject(w, spec))
    if (existing) {
      firstId = firstId || existing.id
      if (list.length === 1) showToast(t('project.toast.alreadyAdded', 'Project already added'))
      continue
    }
    const ws = makeWorkspace(String(spec.name || '').slice(0, 80) || nextWorkspaceName())
    if (spec.remote) ws.remote = { hostId: spec.remote.hostId, path: spec.remote.path }
    else ws.cwd = spec.cwd || null
    if (spec.group && Array.isArray(spec.group.repos)) ws.group = { repos: spec.group.repos.map((r) => ({ path: r.path, name: r.name })) }
    workspaces.value.push(ws)
    firstId = firstId || ws.id
    // An empty filter means all projects. Materialize that selection before
    // adding the new project so previously visible projects stay visible.
    settings.sidebarFilterRepoIds = settings.sidebarFilterRepoIds.length
      ? [...new Set([...settings.sidebarFilterRepoIds, ws.id])]
      : workspaces.value.map((project) => project.id)
    added++
    // No shell nobody asked for: the launcher, or what Settings > Agents
    // "When a project opens" says.
    await seedNewWorkspace(ws)
  }
  if (firstId) selectWorkspace(firstId)
  if (!added) return
  if (source === 'clone') showToast(t('project.toast.cloned', 'Repository cloned'))
  else if (source === 'create') showToast(t('project.toast.created', 'Project created'))
  else if (source === 'remote') showToast(t('project.toast.remoteAdded', 'Project added on SSH host'))
  else if (added > 1) showToast(t('project.toast.imported', '{{count}} projects added', { count: added }))
}

// An npm install in WSL may first install Node.js with nvm, its installer
// downloaded from GitHub (shellChain.js nodeStep): shown and asked first, like
// a vendor's installer. -> true to go on.
async function confirmWslNode(label, steps, shellId) {
  if (shellId !== 'wsl' || !steps.some((s) => /^npm\s/i.test(String(s || '').trim()))) return true
  const ok = await askConfirm({
    title: t('app.install.wslNodeTitle', 'Install {{agent}} in WSL?', { agent: label }),
    text: t('app.install.wslNodeText', "If Node.js is not installed in WSL, Tessel first installs it with nvm: this downloads nvm's installer from GitHub and runs it in WSL, in your home folder (no password asked). Only continue if you trust it."),
    code: nodeStep('wsl'),
    details: [{ label: t('app.install.confirmSource', 'Source'), value: NVM_INSTALL_URL }],
    confirmLabel: t('app.install.confirmRun', 'Install')
  })
  return ok === true
}

// Run a command (or steps) in a new terminal pane (installs, setup). `shell`
// forces a shell, e.g. PowerShell for commands written in PowerShell syntax.
async function runInPane({ label, command, steps, shell }) {
  closeMenus()
  const shellId = shell && shells.value.some((s) => s.id === shell) ? shell : selectedShell.value
  if (!(await confirmWslNode(label, steps || [command], shellId))) return
  // Installs run on this computer, also from a remote project.
  const leaf = await openPaneBelow(shellId, null, { local: true })
  if (!leaf) return
  leaf.title = label
  const list = steps || [command]
  const line = installChain(list, null, shellId)
  await startInstallLog(leaf.id, label, shellId, list, null)
  setTimeout(() => window.shellApi.writePty(leaf.id, `${line}\r`), 700)
  showToast(t('app.install.running', '{{label}} is running below. Tessel tells you when it has finished.', { label }), {
    timeout: 7000
  })
}

// Installs are logged (<logs>/installs) and their end told here: success,
// or a failure with its log to open (and attach to a bug report).
const installRuns = {} // paneId -> { label, agent }
async function startInstallLog(paneId, label, shellId, steps, agent) {
  installRuns[paneId] = { label, agent }
  if (!window.shellApi.installLogStart) return
  try {
    await window.shellApi.installLogStart({ paneId, name: label, shell: shellId, steps })
  } catch {
    /* no log this time: the install still runs */
  }
}
function onInstallResult(r) {
  const run = installRuns[r.paneId]
  if (!run) return
  delete installRuns[r.paneId]
  if (run.update) {
    onAgentUpdateResult(run.update, r)
      .catch((err) => logUpdate('error', `${run.label}: ${err && err.message}`))
      .finally(() => startQueuedUpdate())
    // Updated: its pane closes by itself a moment later (the result is in the
    // toast, the notifications and the log). Failed: it stays, with the error.
    if (r.ok === true) {
      const paneId = r.paneId
      setTimeout(() => {
        const leaf = findLeaf(paneId)
        if (leaf && leaf.kind !== 'agent' && !userIsTyping(paneId)) closeLeaf(paneId, { force: true })
      }, 5000)
    }
    return
  }
  loadAgents(true)
  // Installed by its vendor's installer: its command is not on that pane's
  // PATH yet, so it starts in a new pane, when asked.
  if (r.ok === true && run.offerStart && run.agent) {
    const id = run.agent.id
    showToast(t('app.install.installedStart', '{{label}} is installed.', { label: run.label }), {
      timeout: 15000,
      action: { label: t('app.install.start', 'Start it'), run: () => loadAgents(true).then(() => launch({ kind: 'agent', id })) }
    })
    return
  }
  if (r.ok === true) {
    showToast(run.agent ? t('app.install.installedStarting', '{{label}} is installed and starting.', { label: run.label }) : t('app.install.finished', '{{label}} finished.', { label: run.label }), { timeout: 6000 })
    return
  }
  const reason = r.reason ? ` (${r.reason})` : ''
  showToast(
    r.ok === false
      ? t('app.install.failed', '{{label}} failed{{reason}}. The log shows what went wrong; attach it to a bug report.', { label: run.label, reason })
      : t('app.install.unfinished', '{{label}} did not finish{{reason}}. The log shows what went wrong; attach it to a bug report.', { label: run.label, reason }),
    {
    kind: 'error',
    timeout: 30000,
    action: r.file ? { label: t('app.common.openLog', 'Open log'), run: () => window.shellApi.openInstallLog(r.file) } : null
  })
}
const stopInstallResults = window.shellApi.onInstallResult ? window.shellApi.onInstallResult(onInstallResult) : null
onBeforeUnmount(() => stopInstallResults && stopInstallResults())

// Install an agent, then start it in the same pane once the install succeeds.
// An install that is not a plain npm or winget one (the vendor's script
// from the internet, pip) is shown first, exactly as it runs, and runs only
// once the user agrees (main checked its source: agentInstalls.js).
async function installAgent(agent) {
  if (!agent || !agent.install) return
  closeMenus()
  if (agent.installConfirm) return installAgentConfirmed(agent)
  const shellId = selectedShell.value
  // Install first; start the agent (with its session) only if that succeeds.
  const install = [].concat(agent.install)
  if (!(await confirmWslNode(agent.name, install, shellId))) return
  const leaf = await openPaneBelow(shellId, agent, {
    wrap: (startLine) => installChain(install, startLine, shellId)
  })
  if (!leaf) return
  await startInstallLog(leaf.id, agent.name, shellId, install, agent)
  showToast(t('app.install.agent', 'Installing {{agent}}. It starts in the new pane when the install finishes.', { agent: agent.name }), {
    timeout: 7000
  })
}
async function installAgentConfirmed(agent) {
  const install = [].concat(agent.install)
  // Written for one shell (PowerShell for `irm | iex`): only that one runs it.
  const shellId = agent.installShell || selectedShell.value
  const shell = shells.value.find((s) => s.id === shellId)
  if (!shell) {
    showToast(t('app.install.noShell', '{{agent}} installs with {{shell}}, which is not on this computer.', { agent: agent.name, shell: shellId }), { kind: 'error', timeout: 8000 })
    return
  }
  const ok = await askConfirm({
    title: t('app.install.confirmTitle', 'Install {{agent}}?', { agent: agent.name }),
    text: t('app.install.confirmText', "This downloads {{agent}}'s installer from the internet and runs it on this computer, in a new {{shell}} pane. It comes from its vendor: only continue if you trust it.", { agent: agent.name, shell: shell.name }),
    code: install.join('\n'),
    details: [
      { label: t('app.install.confirmShell', 'Shell'), value: shell.name },
      { label: t('app.install.confirmSource', 'Source'), value: agent.installSource || '' }
    ],
    confirmLabel: t('app.install.confirmRun', 'Install')
  })
  if (ok !== true) return
  // Its own pane, with the install log and the result toast; the agent is
  // not started there (see onInstallResult).
  const leaf = await openPaneBelow(shellId, null, { local: true })
  if (!leaf) return
  leaf.title = agent.name
  await startInstallLog(leaf.id, agent.name, shellId, install, agent)
  if (installRuns[leaf.id]) installRuns[leaf.id].offerStart = true
  setTimeout(() => window.shellApi.writePty(leaf.id, `${installChain(install, null, shellId)}\r`), 700)
  showToast(t('app.install.agentScript', 'Installing {{agent}} below. Tessel tells you when it has finished.', { agent: agent.name }), { timeout: 7000 })
}

// --- Sessions -----------------------------------------------------------------
// sessionId -> paneId for conversations already open in a pane.
const openSessionIds = computed(() => {
  const map = {}
  forEachWsLeaf((l) => {
    if (l.sessionId) map[l.sessionId] = l.id
  })
  return map
})

// Reopen a past conversation in a new pane, in the folder it ran in.
async function resumeSession(s) {
  sessionsOpen.value = false
  // Antigravity: an IDE conversation is continued in a new CLI one. A search
  // result names no origin: the main process tells (not found among the IDE's
  // conversations: a CLI one, resumed as usual).
  if (s && s.agent === 'antigravity' && (await continueAgyFromIde(s)) !== 'not-ide') return
  // Only an agent of the catalog, by its id (a session list or a search index
  // never names a command to run), with a session id of the expected shape.
  const agent = s && agentById(s.agent)
  if (!agent || !safeSessionId(s.id)) return
  const ws = currentWs.value
  if (!ws) return
  // A Codex session of a managed account resumes in that account (null: the
  // system's own sign-in).
  // A conversation listed from an SSH host (its history, sessions:listRemote)
  // resumes there, in its own folder on that host.
  const remote = typeof s.host === 'string' && s.host && typeof s.cwd === 'string' && s.cwd.startsWith('/') && remoteHostsState.targets.some((h) => h.id === s.host)
  const opts = remote
    ? { cwd: null, sessionId: s.id, resume: true, remoteHostId: s.host, remotePath: s.cwd, remoteSession: true }
    : { cwd: s.cwd || null, sessionId: s.id, resume: true, ...(s.accountId === null || typeof s.accountId === 'string' ? { accountId: s.accountId } : {}) }
  if (activeId.value && ws.tree) {
    await splitLeaf(
      activeId.value,
      placement.value === 'down' ? 'col' : 'row',
      agent,
      selectedShell.value,
      null,
      { ...opts, before: placement.value === 'left' }
    )
  } else {
    const leaf = await createLeaf(selectedShell.value, agent, opts.cwd, null, opts)
    if (leaf) addFirstPane(ws, leaf)
  }
}

// An Antigravity IDE conversation: the agy CLI cannot resume it, so a new
// agy conversation starts in its folder from its history (the main process
// writes it to a prompt file, antigravityIdeHistory.js). Always on this
// computer, where the file is.
// -> 'not-ide' when it is not one of the IDE's conversations.
async function continueAgyFromIde(s) {
  const ide = s.origin === 'ide'
  if (!ide && s.origin) return 'not-ide'
  const agent = agentById('antigravity')
  if (!agent || !safeSessionId(s.id) || !window.shellApi.prepareAgyContinue) return ide ? null : 'not-ide'
  const ws = currentWs.value
  if (!ws) return null
  const prep = await window.shellApi.prepareAgyContinue({ id: s.id }).catch(() => null)
  if (!ide && (!prep || prep.error === 'not-found')) return 'not-ide'
  if (!prep || !prep.ok) {
    showToast(t('sessionHistory.agyContinue.failed', "Couldn't read this Antigravity IDE conversation."), { kind: 'error' })
    return null
  }
  // Its folder unknown (the IDE does not always record it): the folder a new
  // pane opens in.
  const opts = { cwd: prep.cwd || s.cwd || null, local: true, agyContinue: { file: prep.file } }
  let leaf = null
  if (activeId.value && ws.tree) {
    leaf = await splitLeaf(activeId.value, placement.value === 'down' ? 'col' : 'row', agent, selectedShell.value, null, { ...opts, before: placement.value === 'left' })
  } else {
    leaf = await createLeaf(selectedShell.value, agent, opts.cwd, null, opts)
    if (leaf) addFirstPane(ws, leaf)
  }
  if (!leaf) showToast(t('sessionHistory.agyContinue.startFailed', "Couldn't start Antigravity CLI for this conversation."), { kind: 'error' })
  return leaf
}

function openSessions() {
  closeMenus()
  sessionsOpen.value = true
}

function closeSessions() {
  sessionsOpen.value = false
  nextTick(() => {
    focusActiveInput()
  })
}

// --- Voice typing ----------------------------------------------------------------
// Pick a language from a pane's mic menu, remember it, and start dictation.
function voiceTypingIn(paneId, tip) {
  settings.voiceTip = tip || ''
  settings.voiceTipChosen = true
  voiceTyping(paneId)
}
// A text field the caller focused in that pane (a chat's composer) keeps the
// keyboard: voice typing types where it is, never into the terminal behind.
function editableIn(paneId, el) {
  if (!el || !el.isConnected || !paneId) return false
  const pane = el.closest && el.closest('.pane')
  if (!pane || pane.getAttribute('data-pane-id') !== paneId) return false
  if (el.classList && el.classList.contains('xterm-helper-textarea')) return false
  return el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'INPUT'
}
async function voiceTyping(paneId) {
  const before = document.activeElement
  if (paneId) focusPane(paneId)
  await nextTick()
  if (editableIn(paneId, before)) before.focus()
  else focusActiveInput()
  if (!window.shellApi.voiceTyping) {
    showToast(t('app.voice.restart', 'Restart Tessel to enable voice typing, or press Win+H.'), { kind: 'error' })
    return
  }
  const ok = await window.shellApi.voiceTyping({ tip: settings.voiceTip || null })
  if (!ok)
    showToast(t('app.voice.failed', 'Could not start voice typing. Press Win+H to start it yourself.'), { kind: 'error' })
}

// Install tools: Settings > Developer tools (it was a window of its own).
function openTools() {
  closeMenus()
  openSettingsAt('devtools')
}

// The pane's mic: live talk with its agent (liveTalk.js), else Windows voice typing.
// The window reloaded while the mic was on: it goes on listening.
onMounted(() => setTimeout(() => liveTalk.resume(), 3000))
onBeforeUnmount(() => liveTalk.leave())
async function toggleLiveTalk(paneId) {
  const leaf = findLeaf(paneId)
  if (leaf && isAgentLeaf(leaf) && (await liveTalk.toggle(paneId))) return
  voiceTyping(paneId)
}
// The mic's key (Settings > Voice typing): off wherever it listens, else on
// for the active pane.
function micKeyPressed() {
  if (liveTalk.live.paneId) liveTalk.stop()
  else if (activeId.value && !dialogOpen()) toggleLiveTalk(activeId.value)
}
// The same key from any program (micShortcut.js). With another one in front it
// only starts live talk, never Windows dictation, which would type there.
let lastMicKey = 0
async function micKeyAnywhere() {
  const now = Date.now()
  const held = now - lastMicKey < 600 // the key held down repeats (Windows: first after 500 ms)
  lastMicKey = now
  if (held) return
  if (document.hasFocus()) return micKeyPressed()
  if (liveTalk.live.paneId) return liveTalk.stop()
  const leaf = activeId.value && findLeaf(activeId.value)
  if (!leaf || !isAgentLeaf(leaf) || !(await liveTalk.toggle(leaf.id))) playMicSound(false)
}
let offMicKey = null
onMounted(() => (offMicKey = window.shellApi.onMicKey ? window.shellApi.onMicKey(micKeyAnywhere) : null))
onBeforeUnmount(() => offMicKey && offMicKey())
watch(
  () => (settings.micKeyEverywhere && !micKeyChoosing.value ? settings.micKey : ''),
  async (chord) => {
    if (!window.shellApi.setMicKey) return // Tessel started before this was added
    const given = await window.shellApi.setMicKey(chord)
    if (!micKeyChoosing.value) micKeyRefused.value = !!chord && !given
  },
  { immediate: true }
)
watch(
  () => liveTalk.live.state,
  (state, before) => {
    if (document.hasFocus()) return
    if (state === 'off') playMicSound(false)
    else if (before === 'starting') playMicSound(true)
  }
)

// The New menu's "Install agents or add your own": Settings > Agents, with
// the agents not installed unfolded.
function openAgentInstalls() {
  closeMenus()
  openSettingsAt('agents', 'set-agents-missing')
}

// Ctrl+Shift+T: the default agent (Settings > Agents) when one is set, is
// installed and not turned off; else the default shell.
function newDefaultTerminal() {
  const a = settings.defaultAgent ? agentById(settings.defaultAgent) : null
  if (a && a.available !== false && agentEnabled(settings.agentPrefs, a.id)) launch({ kind: 'agent', id: a.id })
  else launch({ kind: 'shell', id: selectedShell.value })
}

function openLauncherAt(rect, targetId = null) {
  closeMenus()
  launcher.targetId = targetId || activeId.value
  launcher.x = rect.left
  launcher.y = rect.bottom + 6
  launcher.open = true
  checkWorktree()
  // Pick up agents installed since last time (re-reads PATH).
  loadAgents(true)
}

let worktreeCheck = 0
async function checkWorktree() {
  // Only the last asked answers (another project may be chosen meanwhile).
  const mine = ++worktreeCheck
  worktreeState.checking = false
  const ws = (launcher.targetId && wsOfLeaf(launcher.targetId)) || currentWs.value
  worktreeState.available = false
  if (!ws || !ws.cwd) {
    worktreeState.reason = t('app.worktree.needFolder', 'Set a project folder on this workspace to use this')
    return
  }
  if (!window.shellApi.gitInfo) {
    worktreeState.reason = t('app.worktree.restart', 'Restart Tessel to enable this')
    return
  }
  worktreeState.checking = true
  try {
    const info = await window.shellApi.gitInfo(ws.cwd)
    if (mine !== worktreeCheck) return
    if (!info || !info.isRepo)
      worktreeState.reason = (info && info.error) || t('app.worktree.notRepo', 'The project folder is not a git repository')
    else if (!info.hasCommits) worktreeState.reason = t('app.worktree.noCommits', 'Make a first git commit to use this')
    else {
      worktreeState.available = true
      worktreeState.reason = null
    }
  } catch {
    if (mine === worktreeCheck) worktreeState.reason = t('app.worktree.checkFailed', 'Could not check the project')
  } finally {
    if (mine === worktreeCheck) worktreeState.checking = false
  }
}

// Other panes in the same workspace, for "send to" / "ask to review".
function otherPanes(paneId) {
  const ws = wsOfLeaf(paneId)
  const out = []
  if (!ws) return out
  forEachLeaf(ws.tree, (l) => {
    // Editor panes take no text from a terminal.
    if (l.id !== paneId && !hasNoTerminal(l)) {
      out.push({
        id: l.id,
        num: l.num || null, paneName: l.paneName,
        title: l.paneName || l.title,
        agent: l.kind === 'agent',
        kind: l.kind === 'agent' ? l.agentId : l.shellId,
        accent: l.kind === 'agent' ? l.accent : null,
        where: paneWhere(l.id),
        branch: l.worktree ? l.worktree.branch : null
      })
    }
  })
  return out.sort((a, b) => (a.num || 99) - (b.num || 99))
}

// The grid on screen: the current workspace's, of the worktree you look at,
// its tab on screen (the grid under the tabs, or an editor or a browser).
const VISIBLE_GRID = '.ws-layer:not(.hidden) > .view-layer:not(.hidden) > .view-pane:not(.hidden) > .view-room'

// Where a pane sits in the visible layout, in words ("top left", "right").
function paneWhere(paneId) {
  const layer = document.querySelector(VISIBLE_GRID)
  const el = layer && layer.querySelector(`.pane[data-pane-id="${paneId}"]`) // i18n-ignore
  if (!layer || !el) return ''
  // In a group that is not on screen: that group's name.
  if (el.closest('.pane-tile.hidden')) return paneGroupName(wsOfLeaf(paneId), findLeaf(paneId))
  const L = layer.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  if (r.width >= L.width - 4 && r.height >= L.height - 4) return t('app.where.full', 'full')
  const fx = (r.left + r.width / 2 - L.left) / L.width
  const fy = (r.top + r.height / 2 - L.top) / L.height
  const v = r.height >= L.height - 4 ? '' : fy < 0.4 ? 'top' : fy > 0.6 ? 'bottom' : 'middle'
  const h = r.width >= L.width - 4 ? '' : fx < 0.4 ? 'left' : fx > 0.6 ? 'right' : 'center'
  // In the app's language (shown in the pane menus).
  const words = {
    top: t('app.where.top', 'top'),
    bottom: t('app.where.bottom', 'bottom'),
    middle: t('app.where.middle', 'middle'),
    left: t('app.where.left', 'left'),
    right: t('app.where.right', 'right'),
    center: t('app.where.center', 'center')
  }
  return [v, h].filter(Boolean).map((w) => words[w]).join(' ')
}

// Short label for a pane, like "#2 Claude Code".
function paneLabel(leaf) {
  return leaf ? `${leaf.paneName || leaf.title}` : ''
}

function reviewPrompt(fromLeaf, ws) {
  const dir = (fromLeaf && fromLeaf.worktree && fromLeaf.worktree.path) || (ws && ws.cwd)
  // Sent to an agent: stays English.
  const who = fromLeaf ? fromLeaf.title : 'another agent' // i18n-ignore
  const where = dir ? ` in ${dir}` : '' // i18n-ignore
  const branch = fromLeaf && fromLeaf.worktree ? ` (branch ${fromLeaf.worktree.branch})` : '' // i18n-ignore
  // Its words are shared (src/shared/tesselDelivery.js): the Conversations
  // tab knows it in the reviewer's own conversation file.
  return reviewRequest(who, where, branch)
}

// Hand text from one pane to another. 'selection' pastes without pressing
// Enter; 'review' pastes a review request and submits it.
function sendToPane(fromId, toId, mode, text = '') {
  const target = getPane(toId)
  if (!target) return
  shellEnterAt[toId] = Date.now()
  const ws = wsOfLeaf(fromId)
  const to = findLeaf(toId)
  if (mode === 'review' && to && to.kind === 'agent') {
    // Like every message to an agent: not over a line being typed there, not
    // during an approval, and Enter confirmed (deliver.js).
    const from = findLeaf(fromId)
    deliverToAgent(toId, reviewPrompt(from, ws), { source: 'you', scope: 'review', from: from ? from.paneName || from.title : null })
  } else if (mode === 'review') {
    target.paste(reviewPrompt(findLeaf(fromId), ws))
    setTimeout(() => target.submit(), 150)
  } else {
    target.paste(text)
  }
  if (ws) showActive(ws, toId)
  if (to)
    showToast(
      mode === 'review' ? t('app.send.askedReview', 'Asked {{pane}} to review.', { pane: paneLabel(to) }) : t('app.send.sent', 'Sent to {{pane}}.', { pane: paneLabel(to) }),
      {
        timeout: 2500
      }
    )
}

function toggleLauncher(e) {
  openMenu.value = null
  if (launcher.open) {
    launcher.open = false
    return
  }
  openLauncherAt(e.currentTarget.getBoundingClientRect())
}

function openLauncherCentered() {
  openLauncherAt({ left: window.innerWidth / 2 - 170, bottom: 80 })
}

function onLauncherLaunch(item) {
  const target = launcher.targetId
  launcher.open = false
  // An agent missing on the project's host: its pane, with its card, and
  // its install there (asked first); installed by hand since: it starts.
  if (item && item.kind === 'install') {
    const ws = (target && wsOfLeaf(target)) || currentWs.value
    if (ws && ws.remote) launch({ kind: 'agent', id: item.id, installOnHost: true, side: item.side || null }, target)
    return
  }
  launch(item, target)
}
// The "+" menu's Auto place (Settings > Terminal, "Tile new panes in a
// grid"): 'grid' (the panes tile again), 'largest' (a grid arranged by hand:
// the pane with the most room is split), '' (not here: setting off, a Live
// Share project).
const launcherAutoPlace = computed(() => {
  if (!launcher.open) return ''
  const ws = (launcher.targetId && wsOfLeaf(launcher.targetId)) || currentWs.value
  if (!canAutoTile(ws)) return ''
  const target = launcher.targetId && ws.tree ? findLeafIn(ws.tree, launcher.targetId) : null
  const key = target ? gridKey(ws, target) : shownGridKey(ws)
  const grid = pruneTree(ws.tree, inGridOf(ws, key))
  return !grid || grid.type === 'leaf' || autoTileActive(ws, key) ? 'grid' : 'largest'
})
// The "+" menu's agents: on an SSH project, as found on its host
// (remoteAgentLaunch.js hostMenuAgents: a missing one shows as Install…).
const launchMenuAgents = computed(() => {
  const ws = (launcher.targetId && wsOfLeaf(launcher.targetId)) || currentWs.value
  const remote = !!(ws && ws.remote)
  return hostMenuAgents(launchableAgents.value, { remote, status: remote ? remoteAgentTools[ws.remote.hostId] || null : null })
})
// In a Live Share project: the host's shell and agents (null: this
// computer's menu, or a host from before that list).
const launchMenuHost = computed(() => {
  const ws = (launcher.targetId && wsOfLeaf(launcher.targetId)) || currentWs.value
  return liveShare.hostMenu(ws)
})
// Its account choice: for a project on this computer (a host has its own sign-in).
const launchMenuLocal = computed(() => {
  const ws = (launcher.targetId && wsOfLeaf(launcher.targetId)) || currentWs.value
  return !(ws && ws.remote) && !liveShare.isGuestWs(ws)
})

const launcherTargetTitle = computed(() => {
  const id = launcher.targetId
  if (!id) return null
  let title = null
  forEachWsLeaf((l) => {
    if (l.id === id) title = l.paneName || l.title
  })
  return title
})

function closeMcp() {
  mcpOpen.value = false
  nextTick(() => {
    focusActiveInput()
  })
}
function closeSkills() {
  skillsOpen.value = false
  nextTick(() => {
    focusActiveInput()
  })
}

function openLogs() {
  if (window.shellApi.openLogs) window.shellApi.openLogs()
  else showToast(t('app.logs.restart', 'Restart Tessel to enable logs.'), { kind: 'error' })
}

async function copyDiagnostics() {
  if (!window.shellApi.diagnostics) {
    showToast(t('app.diagnostics.restart', 'Restart Tessel to enable diagnostics.'), { kind: 'error' })
    return
  }
  const text = await window.shellApi.diagnostics()
  window.shellApi.writeClipboard(text)
  showToast(t('app.diagnostics.copied', 'Diagnostics copied. Paste them into your message.'), { timeout: 4000 })
}

// The dialog gives focus back to what had it before (terminal or button).
function closeSettings() {
  settingsOpen.value = false
  settingsSection.value = null
  settingsAnchor.value = null
}

// The status bar (its Resource Manager and Ports popovers open from Settings).
const statusBarRef = ref(null)
// Runs fn with the status bar, shown first when it is hidden (the popovers
// open above it).
function withStatusBar(fn) {
  if (!settings.statusBarVisible) settings.statusBarVisible = true
  nextTick(() => statusBarRef.value && fn(statusBarRef.value))
}

// Settings' "Windows and tools" rows (settingsTools.js): Settings closes,
// then the window, panel or tool opens, as from the palette or the toolbar.
const settingsToolActions = {
  tools: () => openTools(),
  dashboard: () => showSideTab('dashboard'),
  history: () => showSideTab('history'),
  tasks: () => showSideTab('tasks'),
  taskHistory: () => showSideTab('taskHistory'),
  changes: () => showSideTab('changes'),
  newTask: () => openNewTask(),
  activity: () => openActivity('workspace'),
  notes: () => {
    if (currentWs.value) openNotesView(currentWs.value.id)
    else showToast(t('settings.tools.noProject', 'Open a project first.'), { kind: 'error' })
  },
  conversations: () => showSideTab('conversations'),
  liveShare: () => openLiveShare(),
  liveShareSettings: () => openLiveShare('settings'),
  files: () => showSideTab('files'),
  cleanupWorktrees: () => {
    const ws = currentWs.value
    if (ws && ws.cwd && !ws.remote && window.shellApi.worktreeCleanupScan) openWorktreeCleanup(ws.id)
    else showToast(t('settings.tools.cleanupNeedsProject', 'Open a project on this computer first: worktrees are cleaned up one project at a time.'), { kind: 'error' })
  },
  github: () => openGitHub(),
  linear: () => openLinear(),
  floating: () => {
    if (!floating.state.open) toggleFloating()
  },
  ports: () => withStatusBar((bar) => bar.openPorts()),
  browser: () => openInBrowser({ newPane: true, focusAddress: true }),
  help: () => (helpOpen.value = true),
  logs: () => openLogs(),
  diagnostics: () => copyDiagnostics(),
  resources: () => withStatusBar((bar) => bar.openResources())
}
function openFromSettings(id) {
  closeSettings()
  runSettingsTool(id, settingsToolActions)
}
// A command of Settings' Skills or MCP servers page (a skill's setup, a
// server's sign-in): Settings closes so its new pane is seen.
function runFromSettings(job) {
  closeSettings()
  runInPane(job)
}

function setDefaultShell(id) {
  selectedShell.value = id
  const shell = shells.value.find((s) => s.id === id)
  if (shell) showToast(t('app.shell.default', '{{name}} is now the default shell.', { name: shell.name }))
}

// A restored pane on an SSH host waiting for Connect (see createLeaf): its
// terminal starts now, in the same pane (same id, place, name, team and
// conversation). Signing in asks what it must, once (the dialog), as for a
// new pane. -> true when it started.
const connectingLeaves = new Set()
async function connectLeaf(leafId) {
  const old = findLeaf(leafId)
  if (!old || !old.notConnected || !old.remoteHostId || connectingLeaves.has(leafId) || !wsOfLeaf(leafId)) return false
  connectingLeaves.add(leafId)
  old.connecting = true
  try {
    const agent =
      old.kind === 'agent' && old.agentCommand
        ? { id: old.agentId, name: old.title, command: old.agentCommand, accent: old.accent }
        : null
    const fresh = await createLeaf(old.shellId, agent, old.notConnected.cwd, old.worktree, {
      id: leafId,
      savedOutput: old.savedText || '',
      sessionId: old.sessionId || null,
      accountId: old.accountId,
      hostAccount: old.hostAccount,
      launchedAt: old.launchedAt || null,
      startDir: old.startDir || null,
      sessionOptions: old.sessionOptions,
      permissions: old.permissions || (old.maxPermissions === 'manual' ? 'manual' : undefined),
      permissionMode: old.permissionMode,
      resume: old.notConnected.resume,
      remoteHostId: old.remoteHostId,
      remotePath: old.remotePath || undefined,
      keepOnFailure: true,
      ...(old.agentMissing ? { agentMissing: true } : {}),
      ...(typeof old.team === 'string' ? { wake: { teamId: old.team, gen: 0 } } : {})
    })
    // Could not start (said in a toast): it stays as it was, Connect again.
    if (!fresh || fresh.failed) return false
    const ws = wsOfLeaf(leafId)
    if (!ws || findLeaf(leafId) !== old) {
      // Closed while it was starting: do not leave its terminal running.
      window.shellApi.killPty(leafId)
      return false
    }
    Object.assign(fresh, {
      title: old.title,
      broadcast: old.broadcast,
      num: old.num,
      paneName: old.paneName,
      team: old.team,
      // A new terminal component: the saved output is shown above the session.
      gen: (old.gen || 0) + 1,
      // A worker stays one, with its coordinator's cap; its own zoom stays too.
      ...(old.worker ? { worker: true } : {}),
      ...(old.maxPermissions === 'manual' ? { maxPermissions: 'manual' } : {}),
      ...(Number.isInteger(old.fontZoom) ? { fontZoom: old.fontZoom } : {}),
      ...(old.titleSet ? { titleSet: true } : {}),
      ...(old.autoTitle ? { autoTitle: old.autoTitle } : {}),
      ...(old.teamTools ? { teamTools: true } : {}),
      ...(typeof old.toolsVersion === 'string' ? { toolsVersion: old.toolsVersion } : {})
    })
    setDraft(leafId, false)
    ws.tree = replaceNode(ws.tree, leafId, () => fresh)
    return true
  } finally {
    connectingLeaves.delete(leafId)
    old.connecting = false
  }
}
// The host's shared connection is signed in (another pane connected, or a
// remote project's Files): its restored panes start too, nothing to ask.
watch(
  () => {
    const ids = []
    forEachWsLeaf((l) => {
      if (l.notConnected && l.remoteHostId && hostShared(l.remoteHostId)) ids.push(l.id)
    })
    return ids.join('|')
  },
  (key) => {
    if (key) for (const id of key.split('|')) connectLeaf(id)
  }
)

// Replace a pane with a fresh process of the same kind, in the same spot.
const restartingLeaves = new Set()
async function restartLeaf(leafId) {
  let ws = wsOfLeaf(leafId)
  if (!ws) return
  let old = findLeafIn(ws.tree, leafId)
  // An editor pane has no process to restart; a Live Share pane's runs on
  // the host's computer.
  if (!old || hasNoTerminal(old) || liveShare.isGuestLeaf(old)) return
  // Not connected yet (a restored remote pane): Restart connects it.
  if (old.notConnected) {
    await connectLeaf(leafId)
    return
  }
  // An agent keeps its pane id: its team messages, lead role, tasks and
  // inbox stay addressed to it.
  if (old.kind === 'agent' && old.agentCommand) {
    if (restartingLeaves.has(leafId)) return // already restarting
    // Restart follows Settings like a restart of Tessel does: an "ask first"
    // pin is dropped (Restart asking first in the pane menu sets it again).
    if (old.permissions === 'manual') delete old.permissions
    const ok = await restartInPlace(leafId, { resume: settings.resumeAgents })
    // Never a new id for an agent (its messages would stay addressed to the
    // old one): if its old terminal would not stop, say so and leave it.
    if (ok === false && findLeaf(leafId) === old)
      showToast(t('app.restart.failed', '{{name}} could not be restarted: its terminal did not stop. Try again.', { name: old.title }), { kind: 'error', timeout: 8000 })
    return
  }
  const agent =
    old.kind === 'agent' && old.agentCommand
      ? { id: old.agentId, name: old.title, command: old.agentCommand, accent: old.accent }
      : null
  const fresh = await createLeaf(old.shellId, agent, old.startDir || ws.cwd, old.worktree, {
    sessionId: old.sessionId,
    accountId: old.accountId,
    sessionOptions: old.sessionOptions,
    permissions: old.permissions,
    permissionMode: old.permissionMode,
    resume: settings.resumeAgents,
    ...(old.remoteHostId ? { remoteHostId: old.remoteHostId } : {}),
    ...(old.remoteHostId && old.remotePath ? { remotePath: old.remotePath } : {})
  })
  if (!fresh) return
  // Closed, or moved to another workspace, while it was starting.
  const now = wsOfLeaf(leafId)
  if (!now || findLeaf(leafId) !== old) {
    window.shellApi.killPty(fresh.id)
    return
  }
  ws = now
  fresh.title = old.title
  if (old.titleSet) fresh.titleSet = true
  if (old.autoTitle && fresh.sessionId === old.sessionId) fresh.autoTitle = old.autoTitle
  fresh.broadcast = old.broadcast
  fresh.paneName = old.paneName
  if (Number.isInteger(old.fontZoom)) fresh.fontZoom = old.fontZoom
  if (old.num) fresh.num = old.num
  if (old.team && teamById(old.team)) {
    fresh.team = old.team
    const team = teamById(old.team)
    if (team.leadId === leafId) team.leadId = fresh.id
  }
  for (const t of boardTasks) if (t.paneId === leafId) updateTask(t.id, { paneId: fresh.id })
  ws.tree = replaceNode(ws.tree, leafId, () => fresh)
  if (ws.activeId === leafId) ws.activeId = fresh.id
  if (maximizedId.value === leafId) maximizedId.value = fresh.id
  window.shellApi.killPty(leafId)
  dropBuffer(leafId)
  clearAgentStatus(leafId)
}

// --- Panes on an SSH host after a dropped connection ---------------------------
// A pane on an SSH host whose connection dropped (ssh ended with 255) waits
// for the host again, like a pane restored after a restart: same place, name,
// team and conversation, what it showed kept above. Once the host is signed
// in again (Connect in one pane, or the shared connection back by itself),
// the watch after connectLeaf reopens all of them together: a shell in its folder, an
// agent resuming its conversation. Never a pane closed or a host
// disconnected on purpose; at most DROP_RETRIES times in a few minutes.
const dropRetries = {}
function waitForHostAgain(leafId, { exitCode, pid = null } = {}) {
  const old = findLeaf(leafId)
  if (!old || restartingLeaves.has(leafId) || connectingLeaves.has(leafId) || switchingLeaves.has(leafId)) return false
  if (!droppedRemotePane(old, { exitCode, pid, userDisconnected: recentlyDisconnected(old.remoteHostId) })) return false
  const now = Date.now()
  const retry = allowDropRetry(dropRetries[leafId], now)
  dropRetries[leafId] = retry.times
  if (!retry.ok) return false
  const ws = wsOfLeaf(leafId)
  if (!ws) return false
  let shown = ''
  try {
    const pane = getPane(leafId)
    shown = pane && pane.screenText ? String(pane.screenText(200) || '') : ''
  } catch {
    shown = ''
  }
  const waiting = reactive({
    type: 'leaf',
    id: old.id,
    shellId: old.shellId,
    shellName: old.shellName,
    title: old.title,
    kind: old.kind,
    agentId: old.agentId || null,
    agentCommand: old.agentCommand || null,
    accent: old.accent || null,
    worktree: old.worktree || null,
    backend: 'ssh',
    startDir: old.startDir || null,
    sessionId: old.sessionId || null,
    accountId: old.accountId,
    ...(old.hostAccount !== undefined ? { hostAccount: old.hostAccount } : {}),
    launchedAt: old.launchedAt || null,
    ...(old.sessionOptions ? { sessionOptions: old.sessionOptions } : {}),
    ...(old.permissions ? { permissions: old.permissions } : {}),
    ...(old.permissionMode ? { permissionMode: old.permissionMode } : {}),
    remoteHostId: old.remoteHostId,
    remotePath: old.remotePath || null,
    restoredText: shown,
    savedText: shown,
    // An agent resumes its conversation (it knows its id); a shell starts
    // again in its folder on the host.
    notConnected: { cwd: null, resume: old.kind === 'agent' && !!old.sessionId },
    // Its agent missing there: never typed blindly once it reconnects.
    ...(old.agentMissing ? { agentMissing: { ...old.agentMissing, checking: false, installing: null } } : {}),
    broadcast: old.broadcast,
    // A worker stays one, with its coordinator's cap; its own zoom stays too.
    ...(old.worker ? { worker: true } : {}),
    ...(old.maxPermissions === 'manual' ? { maxPermissions: 'manual' } : {}),
    ...(Number.isInteger(old.fontZoom) ? { fontZoom: old.fontZoom } : {}),
    ...(old.num ? { num: old.num } : {}),
    ...(old.paneName ? { paneName: old.paneName } : {}),
    ...(typeof old.team === 'string' ? { team: old.team } : {}),
    ...(old.titleSet ? { titleSet: true } : {}),
    ...(old.autoTitle ? { autoTitle: old.autoTitle } : {}),
    ...(old.teamTools ? { teamTools: true } : {}),
    ...(typeof old.toolsVersion === 'string' ? { toolsVersion: old.toolsVersion } : {}),
    // A new terminal component: it shows the "not connected" state.
    gen: (old.gen || 0) + 1,
    droppedAt: now
  })
  ws.tree = replaceNode(ws.tree, leafId, () => waiting)
  return true
}
let offDropExit = null
onMounted(() => {
  if (window.shellApi.onExit) offDropExit = window.shellApi.onExit((e) => e && waitForHostAgain(e.id, { exitCode: e.exitCode, pid: e.pid }))
})
onBeforeUnmount(() => offDropExit && offDropExit())

// Pane menu > Restart on <account>: a Claude Code pane goes on with the same
// conversation on another account (conversations are shared between
// accounts; a Codex account keeps its own, so Codex panes don't offer it).
// On an SSH host (accountId: an account folder there, null: the host's own
// sign-in): Claude Code goes on with its conversation too (the folders share
// it, remoteAccounts.sh); Codex starts a new one (its conversations are
// each account's own).
async function restartOnAccount(leafId, accountId) {
  const leaf = findLeaf(leafId)
  if (!leaf || leaf.kind !== 'agent' || !leaf.agentCommand || restartingLeaves.has(leafId)) return
  let ok
  if (leaf.remoteHostId) {
    if (!HOST_ACCOUNT_AGENTS.includes(leaf.agentId) || !(accountId === null || validHostAccount(accountId))) return
    ok = await restartInPlace(leafId, { resume: leaf.agentId === 'claude', hostAccount: accountId === null ? null : accountId })
    refreshHostAccounts(leaf.remoteHostId, { fresh: true })
  } else {
    if (leaf.agentId !== 'claude' || !(accountId === null || typeof accountId === 'string')) return
    ok = await restartInPlace(leafId, { resume: true, accountId })
  }
  if (ok === false && findLeaf(leafId) === leaf)
    showToast(t('app.restart.failed', '{{name}} could not be restarted: its terminal did not stop. Try again.', { name: leaf.paneName || leaf.title }), { kind: 'error', timeout: 8000 })
  // What happened, for an agent's account tool (true: restarted; null: it
  // could not start again, already said).
  return ok
}

// A pane on an SSH host: which config folder its agent really runs on (its
// process's CLAUDE_CONFIG_DIR / CODEX_HOME there, the host's panes asked
// together). A folder its layout names but it does not run on (a pane
// restored or reattached without a relaunch, one started before account
// folders) is never changed behind your back: the pane asks (Update / Keep,
// leaf.hostAccountMismatch, not saved). Changed at once only when the host
// was sure (one folder for all its agent processes, one Tessel knows or the
// host's own sign-in) and the saved account is not signed in there.
// -> the host's answer, or null
async function verifyHostAccount(leafId) {
  const leaf = findLeaf(leafId)
  if (!leaf || leaf.kind !== 'agent' || !leaf.remoteHostId || leaf.notConnected || !HOST_ACCOUNT_AGENTS.includes(leaf.agentId)) return null
  const hostId = leaf.remoteHostId
  const res = await hostPaneFolder(hostId, leaf.agentId, leafId).catch(() => null)
  if (!res || !res.ok || findLeaf(leafId) !== leaf || leaf.remoteHostId !== hostId) return res
  // No agent process now, mixed or unknown evidence, a folder Tessel does
  // not know: nothing said, nothing changed.
  const runs = res.found !== 'yes' ? undefined : typeof res.folderId === 'string' ? res.folderId : res.own === true ? null : undefined
  if (runs === undefined) return res
  const saved = typeof leaf.hostAccount === 'string' ? leaf.hostAccount : null
  if (runs === saved) {
    delete leaf.hostAccountMismatch
    return res
  }
  const known = hostAccountsOf(hostId)
  const savedEntry = known && known.at ? hostEntry(hostId, leaf.agentId, saved ?? undefined) : undefined
  if (known && known.at && (!savedEntry || savedEntry.state !== 'signed-in')) {
    if (window.shellApi.log) window.shellApi.log('info', `remote accounts: pane ${leafId} runs on ${runs || 'the host’s own sign-in'}; its saved account (${saved || 'none'}) is not signed in there: followed`) // i18n-ignore log
    delete leaf.hostAccountMismatch
    leaf.hostAccount = runs
    scheduleSave()
    return res
  }
  // Kept once for this folder: not asked again for it.
  if (leaf.hostAccountKept !== runs) leaf.hostAccountMismatch = { runs }
  return res
}
// The pane's notice: Update (the pane's account becomes the one its agent
// runs on, saved with the layout) or Keep (the saved one stays, its next
// restart starts there).
function resolveHostAccountMismatch(leafId, update) {
  const leaf = findLeaf(leafId)
  const m = leaf && leaf.hostAccountMismatch
  if (!m) return
  delete leaf.hostAccountMismatch
  if (update) {
    leaf.hostAccount = m.runs
    delete leaf.hostAccountKept
    scheduleSave()
  } else leaf.hostAccountKept = m.runs
}
// Pane menu > Check account again: the host asked now (past the cache and
// the back-off), and the folder its agent runs on checked.
async function checkHostAccount(leafId) {
  const leaf = findLeaf(leafId)
  if (!leaf || !leaf.remoteHostId) return
  // Asked by you: a folder kept before is asked about again.
  delete leaf.hostAccountKept
  await Promise.all([checkHostAccountsNow(leaf.remoteHostId), verifyHostAccount(leafId)])
}
// Pane menu > Make this the default on <host>: new panes of this agent there
// start on this pane's account (its folder, or the host's own sign-in).
function setHostAccountDefault(leafId) {
  const leaf = findLeaf(leafId)
  if (!leaf || !leaf.remoteHostId || !HOST_ACCOUNT_AGENTS.includes(leaf.agentId)) return
  const id = typeof leaf.hostAccount === 'string' ? leaf.hostAccount : null
  setDefaultHostAccount(leaf.remoteHostId, leaf.agentId, id)
  const e = hostEntry(leaf.remoteHostId, leaf.agentId, id ?? undefined)
  const who = (e && (e.email || (e.plan ? e.plan : ''))) || (id ? t('app.hostAccount.thisAccount', 'this account') : t('app.hostAccount.ownSignIn', 'the host’s own sign-in'))
  showToast(t('app.hostAccount.defaultSet', 'New {{agent}} panes on {{host}} now start on {{account}}.', { agent: agentById(leaf.agentId)?.name || leaf.agentId, host: remoteHostLabel(leaf.remoteHostId), account: who }), { timeout: 8000 })
}
// Pane menu > Copy account details: presence flags only (which sign-in files
// exist on the host, how its agent was started), for you to share.
async function copyAccountDetails(leafId) {
  const leaf = findLeaf(leafId)
  const api = window.shellApi.remoteAccounts
  if (!leaf || !leaf.remoteHostId || !api || !api.diagnose) return
  const id = typeof leaf.hostAccount === 'string' ? leaf.hostAccount : undefined
  const res = await api.diagnose(leaf.remoteHostId, leaf.agentId, id, leafId).catch(() => null)
  const host = hostAccountsOf(leaf.remoteHostId)
  const e = hostEntry(leaf.remoteHostId, leaf.agentId, id)
  const def = defaultHostAccount(leaf.remoteHostId, leaf.agentId)
  const lines = [
    // A diagnostic to share, kept in English (like a log).
    'Tessel account details (no secrets)', // i18n-ignore
    `agent: ${leaf.agentId}`, // i18n-ignore
    `pane account: ${id ? `folder ${id}` : 'host own sign-in'}`, // i18n-ignore
    `host default: ${def ? `folder ${def}` : 'host own sign-in'}`, // i18n-ignore
    `last check: ${host && host.at ? new Date(host.at).toISOString() : 'never'}`, // i18n-ignore
    `entry: ${e ? `${e.scope} ${e.state}, email ${e.email ? 'known' : 'unknown'}, plan ${e.plan ? 'known' : 'unknown'}` : 'none'}` // i18n-ignore
  ]
  if (res && res.ok && res.flags) for (const [k, v] of Object.entries(res.flags)) lines.push(`${k}: ${v}`)
  else lines.push(`host: ${(res && res.notConnected && 'not connected') || 'not answered'}`) // i18n-ignore
  try {
    await window.shellApi.writeClipboard(lines.join('\n'))
    showToast(t('app.hostAccount.detailsCopied', 'Account details copied (yes / no only: no token, no email).'), { timeout: 6000 })
  } catch {
    showToast(t('app.hostAccount.detailsNotCopied', 'The account details could not be copied.'), { kind: 'error' })
  }
}

// Pane menu > Sign in to another account on <host>: Tessel makes a new
// account folder there and opens the agent in it next to this pane, where
// you sign in with the agent's own login (its link or device code). Once
// signed in, Restart on… lists it for every pane of that agent on the host.
async function signInOnHost(leafId) {
  const leaf = findLeaf(leafId)
  const api = window.shellApi.remoteAccounts
  if (!leaf || leaf.kind !== 'agent' || !leaf.remoteHostId || !HOST_ACCOUNT_AGENTS.includes(leaf.agentId) || !api) return
  const res = await api.create(leaf.remoteHostId, leaf.agentId).catch(() => null)
  if (!res || !res.ok) {
    showToast(t('app.hostAccount.createFailed', 'Could not prepare a new account on this host: {{error}}', { error: (res && res.error) || t('app.common.unknownError', 'unknown error') }), { kind: 'error', timeout: 10000 })
    return
  }
  const agent = { id: leaf.agentId, name: agentById(leaf.agentId)?.name || leaf.title, command: leaf.agentCommand, accent: leaf.accent }
  const fresh = await splitLeaf(leafId, 'row', agent, leaf.shellId, null, { hostAccount: res.id, remoteHostId: leaf.remoteHostId, ...(leaf.remotePath ? { remotePath: leaf.remotePath } : {}), inheritView: true })
  if (fresh) showToast(t('app.hostAccount.signInHint', 'Sign in to the other account in the new pane. Then Restart on… in a pane’s menu switches it to that account.'), { timeout: 12000 })
  refreshHostAccounts(leaf.remoteHostId, { fresh: true })
}

// Per-session Claude accounts: an older version's account switch put an
// account's sign-in into the system Claude folder, which every Claude
// session it started uses. The switch is undone once none of them runs:
// they stop together, the system's own sign-in is put back, then each
// starts again on its account, its conversation resumed.
// asked: from the button (Settings, the notice): every outcome is said;
// false at startup (nothing to say when there is nothing to do).
let claudeSwitchBusy = false
async function finishClaudeSwitch(asked = true) {
  const api = window.shellApi.accounts
  if (!api || !api.claudeSwitch) {
    if (asked) showToast(t('app.account.switchUnavailable', 'Restart Tessel to finish switching to per-session accounts.'), { kind: 'error', timeout: 10000 })
    return
  }
  if (claudeSwitchBusy) {
    if (asked) showToast(t('app.account.switchBusy', 'The Claude sessions are already being restarted.'), { timeout: 6000 })
    return
  }
  claudeSwitchBusy = true
  if (asked && window.shellApi.log) window.shellApi.log('info', 'Claude account switch: restart asked in the window')
  try {
    const state = await api.claudeSwitch().catch((err) => ({ pending: false, error: err && err.message }))
    if (!state || !state.pending) {
      if (asked)
        showToast(
          state && state.error
            ? t('app.account.switchFailed', 'The Claude account switch could not be finished: {{error}}', { error: state.error })
            : t('app.account.switchNothing', 'Each Claude session already runs on its own account.'),
          { kind: state && state.error ? 'error' : 'info', timeout: 8000 }
        )
      return
    }
    const ids = (state.panes || []).filter((id) => findLeaf(id))
    if (asked) showToast(t('app.account.switchStarting', 'Restarting the Claude sessions ({{count}})…', { count: (state.panes || []).length }), { timeout: 8000 })
    const res = (await api.finishClaudeSwitch().catch((err) => ({ ok: false, error: err && err.message }))) || { ok: false }
    // Stopped: started again whatever happened (a start tries the switch
    // once more, or says why it can't).
    if (res.ok || res.stopped) for (const id of ids) if (findLeaf(id)) await restartInPlace(id, { resume: true })
    if (res.ok) {
      showToast(t('app.account.switchDone', 'The Claude sessions started again, each on its own account.'), { timeout: 8000 })
      refreshAccountChoices()
      return
    }
    // Only when its snapshot can't be used: offered to give the switch up.
    showToast(t('app.account.switchFailed', 'The Claude account switch could not be finished: {{error}}', { error: res.error || t('app.common.unknownError', 'unknown error') }), {
      kind: 'error',
      timeout: 20000,
      action: res.snapshotInvalid
        ? {
            label: t('app.account.switchKeep', 'Give up the old sign-in'),
            run: async () => {
              const kept = (await api.discardClaudeSwitch().catch((err) => ({ ok: false, error: err && err.message }))) || { ok: false }
              if (kept.ok || kept.stopped) for (const id of ids) if (findLeaf(id)) await restartInPlace(id, { resume: true })
              if (kept.signedOut)
                showToast(t('app.account.switchSignedOut', 'The system is now signed out of Claude (its old sign-in could not be restored). Sign in again in a terminal with claude /login.'), { timeout: 15000 })
              else if (!kept.ok)
                showToast(t('app.account.switchFailed', 'The Claude account switch could not be finished: {{error}}', { error: kept.error || t('app.common.unknownError', 'unknown error') }), { kind: 'error', timeout: 12000 })
              refreshAccountChoices()
            }
          }
        : null
    })
  } finally {
    claudeSwitchBusy = false
  }
}
// At startup: the switch still to be undone. Sessions that version started
// still run: offered to restart them; none: undone now.
async function checkClaudeSwitch() {
  const api = window.shellApi.accounts
  const state = api && api.claudeSwitch ? await api.claudeSwitch().catch(() => null) : null
  if (!state || !state.pending) return
  const count = (state.panes || []).length
  if (!count) return finishClaudeSwitch(false)
  showToast(
    t('app.account.switchWaiting', '{{count}} Claude sessions started before the update still use the system sign-in. Restart them so each runs on its own account (conversations resumed).', { count }),
    { timeout: 60000, action: { label: t('app.account.switchRestart', 'Restart them'), run: () => finishClaudeSwitch() } }
  )
}

// Pane menu > Restart in Yolo / Restart asking first: the pane keeps that
// choice (for its next restarts too) and restarts, its conversation resumed.
async function restartWithPermissions(leafId, mode) {
  const leaf = findLeaf(leafId)
  if (!leaf || leaf.kind !== 'agent' || !leaf.agentCommand || !['manual', 'yolo'].includes(mode)) return
  if (restartingLeaves.has(leafId)) return
  leaf.permissions = mode
  // The person just chose: that is what it starts with.
  if (leaf.sleeping && leaf.sleeping.held === true) leaf.sleeping = { at: leaf.sleeping.at }
  // Always resumed (whatever Settings > Agents > Resume says): the point is
  // to carry on the same conversation with the other mode.
  const ok = await restartInPlace(leafId, { resume: true })
  if (ok === false && findLeaf(leafId) === leaf)
    showToast(t('app.restart.failed', '{{name}} could not be restarted: its terminal did not stop. Try again.', { name: leaf.paneName || leaf.title }), { kind: 'error', timeout: 8000 })
}
// The folders a pane counts as working in, for Yolo folders: its project
// (the workspace's folder), where it started, its task copy.
function paneFolders(leaf) {
  const ws = leaf ? wsOfLeaf(leaf.id) : null
  return [ws && ws.cwd, leaf && leaf.startDir, leaf && leaf.worktree && leaf.worktree.path].filter(Boolean)
}
// The permission mode a pane would start with now (for "Restart to apply").
function permissionsOf(leaf) {
  return launchPermissions(leaf && leaf.permissions, paneFolders(leaf), settings.yoloFolders, settings.agentPermissions)
}
// Pane menu > Yolo in this folder: agents started there (or in a folder
// inside it) always start in Yolo. Panes already running are not changed.
function toggleYoloFolder(dir) {
  if (!dir) return
  const list = settings.yoloFolders || []
  settings.yoloFolders = list.some((f) => sameFolder(f, dir)) ? list.filter((f) => !sameFolder(f, dir)) : [...list, dir]
}

function restartActive() {
  if (activeId.value) restartLeaf(activeId.value)
}

// Bring a pane (in any workspace) to the front and focus it.
function focusPane(paneId) {
  const ws = wsOfLeaf(paneId)
  if (!ws) return
  // A pane is maximized (full screen): the one you go to takes its place, in
  // this worktree's grid, another's, or another workspace (whose switch
  // restores the pane first).
  const wasMax = !!maximizedId.value
  selectWorkspace(ws.id)
  // Its tab comes up (paneViews.js): its own for an editor or a browser,
  // else the Terminal tab, where full screen moves to it.
  const before = shownTabOf(ws)
  const tab = isTabLeaf(findLeafIn(ws.tree, paneId))
  ws.view = tab ? paneId : 'terminal'
  if (wasMax && !tab && maximizedId.value !== paneId) maximizedId.value = paneId
  ws.activeId = paneId
  clearAttention(paneId)
  readForPane(paneId)
  // An editor pane: the keyboard goes to its editor (a terminal pane
  // focuses itself when it becomes active, again once its tab is up).
  if (getEditorPane(paneId)) nextTick(() => getEditorPane(paneId) && getEditorPane(paneId).focus())
  else focusAfterTabSwitch(ws, before)
}

// An entry in the notification inbox (toolbar bell), with its sound
// (Settings > Notifications: off with Enable Notifications, at its Volume).
function inboxNote(kind, title, body, paneId) {
  addNotification({ kind, title, body, paneId })
  if (settings.notificationsEnabled !== false) playAlertSound(settings.alertSound, settings.notificationVolume)
}

// A Windows notification (Settings > Notifications): only with Enable
// Notifications and Windows notifications on; while Tessel is in front only
// when Suppress While Focused is off.
function wantsNative() {
  return (
    !!window.shellApi.notify &&
    settings.notificationsEnabled !== false &&
    settings.desktopNotifications !== false &&
    (!document.hasFocus() || settings.notifySuppressWhenFocused === false)
  )
}
function nativeNotify(payload) {
  if (wantsNative()) window.shellApi.notify(payload)
}

// An agent finished a stretch of work while you were elsewhere.
function notifyAgentDone(node) {
  const ws = wsOfLeaf(node.id)
  const inWs = ws && workspaces.value.length > 1
  const message = managedAgentStatus(node)
    ? t('app.notify.finishedResponse', '{{name}} finished a response', { name: node.title })
    : t('app.notify.finishedWaiting', '{{name}} finished and is waiting for you', { name: node.title })
  const wsLine = ws ? t('app.notify.workspace', 'Workspace: {{name}}', { name: ws.name }) : ''
  inboxNote('done', message, wsLine, node.id)
  if (document.hasFocus() && settings.inAppAlerts)
    showToast(
      managedAgentStatus(node)
        ? inWs
          ? t('app.notify.finishedResponseIn', '{{name}} finished a response in {{ws}}.', { name: node.title, ws: ws.name })
          : t('app.notify.finishedResponseDot', '{{name}} finished a response.', { name: node.title })
        : inWs
          ? t('app.notify.finishedWaitingIn', '{{name}} finished and is waiting for you in {{ws}}.', { name: node.title, ws: ws.name })
          : t('app.notify.finishedWaitingDot', '{{name}} finished and is waiting for you.', { name: node.title }),
      {
        kind: 'attention',
        timeout: 8000,
        action: { label: t('app.common.show', 'Show'), run: () => focusPane(node.id) }
      }
    )
  nativeNotify({
    title: t('app.notify.waiting', '{{name}} is waiting for you', { name: node.title }),
    body: wsLine,
    paneId: node.id
  })
}

// A program rang the terminal bell (BEL) in a pane (Settings > Notifications,
// Terminal Bell, off by default). Nothing when its workspace is on screen and
// Suppress While Focused is on; one per pane every 5 s.
const bellAt = new Map()
function terminalBell(node) {
  if (!node || settings.notificationsEnabled === false || !settings.notifyTerminalBell) return
  const ws = wsOfLeaf(node.id)
  const visible = !!ws && ws.id === currentWsId.value && document.hasFocus()
  if (visible && settings.notifySuppressWhenFocused !== false) return
  const now = Date.now()
  if (now - (bellAt.get(node.id) || 0) < 5000) return
  bellAt.set(node.id, now)
  const title = ws ? t('app.bell.titleIn', 'Bell in {{ws}}', { ws: ws.name }) : t('app.bell.title', 'Bell in workspace')
  const body = t('app.bell.body', '{{name}} · Attention requested', { name: node.title })
  inboxNote('attention', title, body, node.id)
  if (document.hasFocus() && settings.inAppAlerts)
    showToast(t('app.bell.toast', '{{name}}: bell.', { name: node.title }), { kind: 'attention', timeout: 6000, action: { label: t('app.common.show', 'Show'), run: () => focusPane(node.id) } })
  nativeNotify({ title, body, paneId: node.id })
}

// Settings > Notifications, "Send Test Notification": always shown, with the
// alert sound.
function sendTestNotification() {
  if (window.shellApi.notify)
    window.shellApi.notify({ title: t('app.notify.testTitle', 'Tessel notifications are on'), body: t('app.notify.testBody', 'This is a test notification from Tessel.') })
  playAlertSound(settings.alertSound, settings.notificationVolume)
  showToast(window.shellApi.notify ? t('app.notify.testSent', 'Test notification sent') : t('app.notify.unsupported', 'Notifications are not supported on this system'), { timeout: 3000 })
}

// Alt+Arrow: move focus to the nearest pane in that direction.
function moveFocus(dir) {
  const layer = document.querySelector(VISIBLE_GRID)
  if (!layer || !activeId.value) return
  const panes = [...layer.querySelectorAll('.pane[data-pane-id]')].filter((el) => !el.closest('.pane-tile.hidden')).map((el) => ({
    id: el.dataset.paneId,
    r: el.getBoundingClientRect()
  }))
  const cur = panes.find((p) => p.id === activeId.value)
  if (!cur) return
  const cx = (r) => r.left + r.width / 2
  const cy = (r) => r.top + r.height / 2
  let best = null
  let bestScore = Infinity
  for (const p of panes) {
    if (p.id === cur.id) continue
    const { r } = p
    let ok = false
    let dist = 0
    let off = 0
    if (dir === 'left') {
      ok = r.right <= cur.r.left + 2
      dist = cur.r.left - r.right
      off = Math.abs(cy(r) - cy(cur.r))
    } else if (dir === 'right') {
      ok = r.left >= cur.r.right - 2
      dist = r.left - cur.r.right
      off = Math.abs(cy(r) - cy(cur.r))
    } else if (dir === 'up') {
      ok = r.bottom <= cur.r.top + 2
      dist = cur.r.top - r.bottom
      off = Math.abs(cx(r) - cx(cur.r))
    } else {
      ok = r.top >= cur.r.bottom - 2
      dist = r.top - cur.r.bottom
      off = Math.abs(cx(r) - cx(cur.r))
    }
    if (!ok) continue
    const score = dist * 4 + off
    if (score < bestScore) {
      bestScore = score
      best = p
    }
  }
  if (best) activeId.value = best.id
}

// --- Drag a pane by its header to rearrange -----------------------------------
// Drop on a pane edge to place it on that side, on the middle to swap the two,
// or on a workspace in the sidebar to move it there. A browser pane also goes
// to the right side panel (one of its web tabs), and a web tab of the panel
// comes to the grid the same way (browser/pageMove.js).
const paneDrag = reactive({
  active: false,
  srcId: null,
  // The side panel's web page dragged from its tab (srcId is then its id).
  fromSide: false,
  // A browser pane of the grid: the side panel takes it.
  browser: false,
  title: '',
  kind: '',
  x: 0,
  y: 0,
  target: null, // { kind: 'pane', id, zone } | { kind: 'ws', id } | { kind: 'edge', id, zone } | { kind: 'side' }
  zoneRect: null,
  label: ''
})
const DRAG_THRESHOLD = 6

function findLeaf(id) {
  for (const w of workspaces.value) {
    const found = findLeafIn(w.tree, id)
    if (found) return found
  }
  return null
}

function beginPaneDrag(srcId, e) {
  const leaf = findLeaf(srcId)
  if (!leaf) return
  trackPaneDrag(e, () => {
    paneDrag.srcId = srcId
    paneDrag.fromSide = false
    paneDrag.browser = leaf.kind === 'browser'
    paneDrag.title = leaf.paneName || leaf.title
    paneDrag.kind = leaf.kind === 'agent' ? leaf.agentId : hasNoTerminal(leaf) ? '' : leaf.shellId
  })
}

// A web tab of the side panel dragged onto the grid (SidePanel.vue's tab bar).
function beginSidePageDrag(pageId, e) {
  const page = sideBrowsers.value.find((b) => b.id === pageId)
  if (!page) return
  trackPaneDrag(e, () => {
    paneDrag.srcId = pageId
    paneDrag.fromSide = true
    paneDrag.browser = true
    paneDrag.title = page.title || displayUrl(page.url) || t('sidePanelAdd.newPage', 'New page')
    paneDrag.kind = ''
    // The panel over the whole workspace would hide the grid.
    sideFullscreen.value = false
  })
}

// The pointer followed from a press (e) until it is let go: past a few pixels
// it is a drag (start() names what moves), the drop zones follow it.
function trackPaneDrag(e, start) {
  const startX = e.clientX
  const startY = e.clientY
  // Browser pages let the pointer through until the drag ends.
  const releasePages = acquirePassthrough()
  const move = (ev) => {
    // The button was let go where the window did not see it.
    if (ev.pointerType === 'mouse' && ev.buttons === 0) return cancel()
    if (!paneDrag.active) {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return
      paneDrag.active = true
      start()
      maximizedId.value = null
      closeMenus()
      document.body.classList.add('pane-dragging')
    }
    paneDrag.x = ev.clientX
    paneDrag.y = ev.clientY
    updateDropTarget(ev.clientX, ev.clientY)
  }
  const stopListening = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    window.removeEventListener('blur', cancel)
    window.removeEventListener('keydown', esc, true)
    releasePages()
  }
  const up = () => {
    stopListening()
    if (paneDrag.active && paneDrag.target) {
      if (paneDrag.fromSide) moveSidePageToGrid(paneDrag.srcId, paneDrag.target)
      else if (paneDrag.target.kind === 'side') moveBrowserToSide(paneDrag.srcId)
      else movePane(paneDrag.srcId, paneDrag.target)
    }
    endPaneDrag()
  }
  // Cancelled (the window lost focus, the pointer was taken): nothing moves.
  const cancel = () => {
    stopListening()
    endPaneDrag()
  }
  const esc = (ev) => {
    if (ev.key !== 'Escape') return
    ev.preventDefault()
    ev.stopPropagation()
    cancel()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
  window.addEventListener('blur', cancel)
  window.addEventListener('keydown', esc, true)
}

function endPaneDrag() {
  paneDrag.active = false
  paneDrag.srcId = null
  paneDrag.fromSide = false
  paneDrag.browser = false
  paneDrag.target = null
  paneDrag.zoneRect = null
  document.body.classList.remove('pane-dragging')
}

function updateDropTarget(x, y) {
  paneDrag.target = null
  paneDrag.zoneRect = null
  const els = document.elementsFromPoint(x, y)
  // The right side panel: its web pages take a browser pane (a page dragged
  // from it drops nowhere there).
  const sideEl = els.find((el) => el.classList && el.classList.contains('task-panel'))
  if (sideEl) {
    if (paneDrag.browser && !paneDrag.fromSide) {
      const r = sideEl.getBoundingClientRect()
      paneDrag.target = { kind: 'side' }
      paneDrag.zoneRect = { left: r.left, top: r.top, width: r.width, height: r.height }
      paneDrag.label = t('app.drag.toSidePanel', 'Open in the side panel')
    }
    return
  }
  const wsEl = els.find((el) => el.dataset && el.dataset.wsDropId)
  if (wsEl) {
    const id = wsEl.dataset.wsDropId
    const src = wsOfLeaf(paneDrag.srcId)
    if (id && (!src || src.id !== id)) {
      const ws = wsById(id)
      const r = wsEl.getBoundingClientRect()
      paneDrag.target = { kind: 'ws', id }
      paneDrag.zoneRect = { left: r.left, top: r.top, width: r.width, height: r.height }
      paneDrag.label = ws ? t('app.drag.moveTo', 'Move to {{ws}}', { ws: ws.name }) : t('app.drag.moveToWorkspace', 'Move to workspace')
    }
    return
  }
  // A group's tab above the panes: the pane goes to that group; the + there:
  // to a new one. Not an editor or a browser (they are in every group).
  const groupEl = els.find((el) => el.dataset && el.dataset.groupDrop !== undefined)
  if (groupEl) {
    const src = paneDrag.fromSide ? null : findLeaf(paneDrag.srcId)
    const ws = src && wsOfLeaf(src.id)
    const id = groupEl.dataset.groupDrop === 'new' ? null : groupEl.dataset.groupDrop
    if (!ws || !paneGroupTargets(src.id) || paneGroupOf(ws, src) === id) return
    const r = groupEl.getBoundingClientRect()
    paneDrag.target = { kind: 'group', id }
    paneDrag.zoneRect = { left: r.left, top: r.top, width: r.width, height: r.height }
    paneDrag.label = id === null ? t('app.paneGroups.dropNew', 'Move to a new group') : t('app.drag.moveTo', 'Move to {{ws}}', { ws: paneGroupList(ws).find((g) => g.id === id)?.name || '' })
    return
  }
  // Near an outer edge of the workspace: the pane takes that whole side
  // (across the top, down the left…), not just one pane's half.
  const edge = workspaceEdgeAt(x, y)
  if (edge) {
    paneDrag.target = { kind: 'edge', id: edge.wsId, zone: edge.side }
    paneDrag.zoneRect = edge.rect
    paneDrag.label = {
      top: t('app.drag.edgeTop', 'Place across the top'),
      bottom: t('app.drag.edgeBottom', 'Place across the bottom'),
      left: t('app.drag.edgeLeft', 'Place down the left side'),
      right: t('app.drag.edgeRight', 'Place down the right side')
    }[edge.side]
    return
  }
  const paneEl = els.find(
    (el) => el.classList && el.classList.contains('pane') && el.closest('.ws-layer:not(.hidden)')
  )
  if (!paneEl || paneEl.dataset.paneId === paneDrag.srcId) return
  const r = paneEl.getBoundingClientRect()
  // A page from the side panel has nothing to swap with: a side, always.
  const zone = paneDropZone((x - r.left) / r.width, (y - r.top) / r.height, { center: !paneDrag.fromSide })
  const half = { width: r.width / 2, height: r.height / 2 }
  const rect = {
    left: { left: r.left, top: r.top, width: half.width, height: r.height },
    right: { left: r.left + half.width, top: r.top, width: half.width, height: r.height },
    top: { left: r.left, top: r.top, width: r.width, height: half.height },
    bottom: { left: r.left, top: r.top + half.height, width: r.width, height: half.height },
    center: { left: r.left + 8, top: r.top + 8, width: r.width - 16, height: r.height - 16 }
  }[zone]
  const title = paneEl.querySelector('.pane-title')
  const other = title ? title.textContent.trim() : t('app.drag.thisPane', 'this pane')
  paneDrag.target = { kind: 'pane', id: paneEl.dataset.paneId, zone }
  paneDrag.zoneRect = rect
  paneDrag.label =
    zone === 'center'
      ? t('app.drag.swap', 'Swap with {{pane}}', { pane: other })
      : zone === 'top'
        ? t('app.drag.above', 'Place above {{pane}}', { pane: other })
        : zone === 'bottom'
          ? t('app.drag.below', 'Place below {{pane}}', { pane: other })
          : zone === 'left'
            ? t('app.drag.leftOf', 'Place left of {{pane}}', { pane: other })
            : t('app.drag.rightOf', 'Place right of {{pane}}', { pane: other })
}

function mapLeaves(node, fn) {
  if (!node) return node
  if (node.type === 'leaf') return fn(node)
  return { ...node, children: node.children.map((c) => mapLeaves(c, fn)) }
}

// Take a pane out of its workspace; an emptied workspace shows the launcher
// (or gets a fresh shell, see refillEmptiedWorkspace).
function detachLeaf(ws, leafId) {
  const next = removeLeaf(ws.tree, leafId)
  // Its group's next pane, when the project has groups (paneViews.js).
  const beside = next && hasPaneGroups(ws) && ws.activeId === leafId ? gridLeafFor({ ...ws, tree: next }, findLeafIn(ws.tree, leafId)) : null
  ws.tree = next
  if (ws.activeId === leafId) ws.activeId = beside ? beside.id : next ? firstLeafId(next) : null
  if (!next) refillEmptiedWorkspace(ws)
}

// The band along the visible workspace's outer edge where a dropped pane
// takes that whole side (any pane, from any place in the layout).
const EDGE_BAND = 28
function workspaceEdgeAt(x, y) {
  const layer = document.querySelector(VISIBLE_GRID)
  const ws = currentWs.value
  if (!layer || !ws || !ws.tree || ws.tree.type !== 'split') return null
  const r = layer.getBoundingClientRect()
  if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null
  const d = { left: x - r.left, right: r.right - x, top: y - r.top, bottom: r.bottom - y }
  const side = Object.keys(d).reduce((a, b) => (d[a] <= d[b] ? a : b))
  if (d[side] > EDGE_BAND) return null
  const band = { width: r.width / 3, height: r.height / 3 }
  const rect = {
    top: { left: r.left, top: r.top, width: r.width, height: band.height },
    bottom: { left: r.left, top: r.bottom - band.height, width: r.width, height: band.height },
    left: { left: r.left, top: r.top, width: band.width, height: r.height },
    right: { left: r.right - band.width, top: r.top, width: band.width, height: r.height }
  }[side]
  return { wsId: ws.id, side, rect }
}

function movePane(srcId, target) {
  agentTerminalTargets.touch(srcId)
  const srcWs = wsOfLeaf(srcId)
  const src = findLeaf(srcId)
  if (!srcWs || !src) return
  // A Live Share project shows the host's layout: no pane moves in, out or
  // around in it (a host's pane is not a terminal of this computer).
  const dstWsOf = target.kind === 'ws' || target.kind === 'edge' ? wsById(target.id) : wsOfLeaf(target.id)
  if (liveShare.isGuestWs(srcWs) || liveShare.isGuestWs(dstWsOf) || liveShare.isGuestLeaf(src)) {
    showToast(t('liveShare.noMove', 'A Live Share project follows the host’s layout: its panes do not move, and no pane moves into it.'), { timeout: 5000 })
    return
  }
  // Put by hand at a place of a grid (a swap keeps the grid): the layout is
  // the user's own now.
  if (target.kind === 'edge' || (target.kind === 'pane' && target.zone !== 'center')) {
    setGridMode(srcWs, gridKey(srcWs, src), 'manual')
    if (dstWsOf) setGridMode(dstWsOf, gridKey(dstWsOf, src), 'manual')
  }
  // On a group's tab, or on the + beside them (a new group).
  if (target.kind === 'group') {
    if (target.id === null) newPaneGroup(srcWs, srcId)
    else movePaneToGroup(srcId, target.id)
    return
  }

  if (target.kind === 'ws') {
    const dst = wsById(target.id)
    if (!dst || dst === srcWs) return
    // Auto-tile: its grid closes up as after a close, and it joins the
    // other project's grid as a new pane does.
    const fromGrid = !isTabLeaf(src) && canAutoTile(srcWs) ? gridKey(srcWs, src) : null
    const retile = fromGrid !== null && autoTileActive(srcWs, fromGrid)
    detachLeaf(srcWs, srcId)
    if (retile && srcWs.tree) tileWorkspace(srcWs, fromGrid)
    // Into the group last on screen there.
    src.paneGroup = shownPaneGroup(dst) || undefined
    const toGrid = !isTabLeaf(src) && canAutoTile(dst) ? gridKey(dst, src) : null
    const dstGrid = toGrid !== null && dst.tree ? pruneTree(dst.tree, inGridOf(dst, toGrid)) : null
    const anchor = dst.activeId || firstLeafId(dst.tree)
    if (toGrid !== null && (!dstGrid || dstGrid.type === 'leaf' || autoTileActive(dst, toGrid))) {
      tileWorkspace(dst, toGrid, src)
    } else {
      dst.tree = !dst.tree
        ? src
        : replaceNode(dst.tree, anchor, (orig) =>
            reactive({
              type: 'split',
              id: newId('split'),
              dir: 'row',
              sizes: [50, 50],
              children: [orig, src]
            })
          )
    }
    selectWorkspace(dst.id)
    dst.activeId = srcId
    refitSoon()
    return
  }

  if (target.kind === 'edge') {
    const dst = wsById(target.id)
    if (!dst) return
    detachLeaf(srcWs, srcId)
    dst.tree = placeLeaf(dst.tree, target, src, { makeSplit })
    dst.activeId = srcId
    refitSoon()
    return
  }

  const dstWs = wsOfLeaf(target.id)
  const dstLeaf = findLeaf(target.id)
  if (!dstWs || !dstLeaf || target.id === srcId) return

  if (target.zone === 'center') {
    if (dstWs === srcWs) {
      srcWs.tree = mapLeaves(srcWs.tree, (l) =>
        l.id === srcId ? dstLeaf : l.id === target.id ? src : l
      )
    } else {
      srcWs.tree = mapLeaves(srcWs.tree, (l) => (l.id === srcId ? dstLeaf : l))
      dstWs.tree = mapLeaves(dstWs.tree, (l) => (l.id === target.id ? src : l))
      if (srcWs.activeId === srcId) srcWs.activeId = target.id
    }
    dstWs.activeId = srcId
    refitSoon()
    return
  }

  detachLeaf(srcWs, srcId)
  dstWs.tree = placeLeaf(dstWs.tree, target, src, { makeSplit }) || dstWs.tree
  dstWs.activeId = srcId
  refitSoon()
}

const makeSplit = (dir, children, sizes) => reactive({ type: 'split', id: newId('split'), dir, sizes, children })

// The pages agents drive now (their webContents ids; the main process says
// when one starts and stops, src/main/agentBrowser.js).
const agentDrivenGuests = new Set()
let offAgentControl = null
onMounted(() => {
  const api = window.shellApi.browser
  if (!api || typeof api.onAgentControl !== 'function') return
  offAgentControl = api.onAgentControl((ev) => {
    if (!ev || ev.webContentsId == null) return
    if (ev.active) agentDrivenGuests.add(ev.webContentsId)
    else agentDrivenGuests.delete(ev.webContentsId)
  })
})
onBeforeUnmount(() => offAgentControl && offAgentControl())
// A page put to sleep from the Resource Manager (its process ends next), or
// not after all: noted on the page itself, here rather than in its pane,
// which may be being built again just then (BrowserPane.vue reads it).
let offPageAsleep = null
onMounted(() => {
  const api = window.shellApi.browser
  if (!api || typeof api.onAsleep !== 'function') return
  offPageAsleep = api.onAsleep((ev) => {
    if (!ev || !Number.isSafeInteger(ev.webContentsId)) return
    const id = Object.keys(pageGuests).find((k) => pageGuests[k] === ev.webContentsId)
    if (!id) return
    let node = sideBrowsers.value.find((b) => b.id === id) || null
    for (const ws of workspaces.value) if (!node) node = findLeafIn(ws.tree, id)
    if (!node) return
    node.asleep = ev.asleep === true
    node.asleepAt = Date.now()
  })
})
onBeforeUnmount(() => offPageAsleep && offPageAsleep())

// A browser pane dropped on the side panel: one of its web tabs now, shown;
// the pane leaves the grid. The page opens again there on its address (see
// browser/pageMove.js). No agent may drive a side panel page: one that was
// driving this one lets go (its view is destroyed with the pane) and no
// longer finds it in its page list.
function moveBrowserToSide(srcId) {
  const ws = wsOfLeaf(srcId)
  const leaf = findLeaf(srcId)
  if (!ws || !leaf || leaf.kind !== 'browser') return
  const live = pageOf(srcId)
  const driven = !!leaf.openedBy || !!(live && live.guestId != null && agentDrivenGuests.has(live.guestId))
  const page = sidePageFromLeaf(leaf, newSidePageId(sideBrowsers.value), {
    blankUrl: BLANK_URL,
    defaultTitle: t('app.pane.browser', 'Browser')
  })
  if (maximizedId.value === srcId) maximizedId.value = null
  detachLeaf(ws, srcId)
  sideBrowsers.value = [...sideBrowsers.value, page]
  showSideTab(page.id)
  if (driven) showToast(t('app.drag.agentReleased', 'Moved to the side panel: agents can no longer drive this page.'), { timeout: 5000 })
  refitSoon()
}

// A web tab of the side panel dropped on the grid: a browser pane at the drop
// zone (beside a pane, along a side of the grid, or in a workspace of the
// sidebar); the tab leaves the panel. A new pane: opened by no agent, in the
// worktree grid of the pane it lands by.
function moveSidePageToGrid(pageId, target) {
  const page = sideBrowsers.value.find((b) => b.id === pageId)
  if (!page) return
  const ws = target.kind === 'pane' ? wsOfLeaf(target.id) : wsById(target.id)
  if (!ws) return
  if (liveShare.isGuestWs(ws)) {
    showToast(t('liveShare.noMove', 'A Live Share project follows the host’s layout: its panes do not move, and no pane moves into it.'), { timeout: 5000 })
    return
  }
  const anchorId = target.kind === 'pane' ? target.id : ws.activeId && findLeafIn(ws.tree, ws.activeId) ? ws.activeId : firstLeafId(ws.tree)
  const anchor = anchorId ? findLeafIn(ws.tree, anchorId) : null
  // Hidden from guests when it never said, while that project is shared.
  const leaf = leafFromSidePage(page, (url) => makeBrowserLeaf(null, url), { hiddenDefault: liveShare.isShared(ws.id) })
  keepView(leaf, anchor, ws)
  const next = placeLeaf(ws.tree, target, leaf, { anchorId, makeSplit })
  if (!next) return
  ws.tree = next
  // Its tab goes (the panel shows the tab it showed before).
  if (sidePanelRef.value) sidePanelRef.value.closeBrowser(pageId)
  else sideBrowsers.value = sideBrowsers.value.filter((b) => b.id !== pageId)
  if (ws.id !== currentWsId.value) selectWorkspace(ws.id)
  // A tab of its own above the grid (paneViews.js), on screen.
  ws.activeId = leaf.id
  ws.view = leaf.id
  refitSoon()
}

// Ctrl+= / Ctrl+- / Ctrl+0: the selected terminal only (its own step from the
// font size in Settings); a chat zooms itself (its own keys, when focused).
function zoom(delta) {
  const leaf = activeId.value ? findLeaf(activeId.value) : null
  // A terminal agent shown as its chat view zooms the chat (its own keys).
  if (!leaf || hasNoTerminal(leaf) || leaf.chatView) return
  const size = Math.min(28, Math.max(8, fontSize.value + (leaf.fontZoom || 0) + delta))
  leaf.fontZoom = delta === 0 ? 0 : size - fontSize.value
}

// --- Workspace actions -------------------------------------------------------
function makeWorkspace(name) {
  // remote: a project on an SSH host ({ hostId, path }, cwd stays null: no
  // local folder). group: the repositories of a folder imported as a group
  // ({ repos: [{ path, name }] }, cwd is their parent folder).
  return reactive({ id: newId('ws'), name, tree: null, activeId: null, cwd: null, remote: null, group: null })
}

// A new pane in `ws`: on a remote project, a terminal on its host, in its
// folder (remoteProject.js builds the ssh command). A host chosen on purpose
// (Connect on a remote host) is kept as it is.
function wsLeafOpts(ws, opts = {}) {
  if (!ws || !ws.remote || opts.remoteHostId || opts.local) return opts
  return { ...opts, remoteHostId: ws.remote.hostId, remotePath: ws.remote.path }
}

// --- An empty project: the launcher (projectLauncher.js, ProjectLauncher.vue) --
// A project with no pane asks which program to start instead of opening a
// shell by itself. What it offers in `ws`: the agents (on an SSH host, the
// ones found there), the shells.
function launcherContext(ws) {
  const remote = !!(ws && ws.remote)
  return {
    agents: agents.value,
    shells: shells.value,
    selectedShell: selectedShell.value,
    remote,
    remoteStatus: remote ? remoteAgentTools[ws.remote.hostId] || null : null,
    enabled: (id) => agentEnabled(settings.agentPrefs, id)
  }
}
// Also the Terminal tab of a grid with no terminal or agent left (only
// editor or browser tabs): there under the tabs (emptyGridShown).
const launcherWs = computed(() => {
  const ws = currentWs.value
  return layoutReady.value && ws && (!ws.tree || emptyGridShown(ws)) ? ws : null
})
const launcherProps = computed(() => {
  const ws = launcherWs.value
  if (!ws) return null
  const ctx = launcherContext(ws)
  return {
    name: ws.name,
    cwd: ws.remote ? null : ws.cwd || null,
    remote: ws.remote ? { hostId: ws.remote.hostId, host: remoteHostLabel(ws.remote.hostId), path: ws.remote.path } : null,
    agents: launcherAgents(ctx),
    shells: launcherShells(ctx),
    hostConnected: !!(ws.remote && hostShared(ws.remote.hostId))
  }
})
// Start the choice (the launcher's, or the setting's) in the empty project
// `ws`. -> the new pane, or null.
async function startInEmptyWorkspace(ws, choice) {
  if (!ws || !choice || !workspaces.value.includes(ws)) return null
  if (choice.kind === 'browser') return openInBrowser({ ws, newPane: true, focusAddress: true })
  if (choice.kind === 'session') {
    selectWorkspace(ws.id)
    await resumeSession(choice.session)
    return ws.tree ? findLeafIn(ws.tree, ws.activeId) : null
  }
  // An agent missing on the host (shown as Install…): its pane, with its
  // card, and its install there once you confirm; installed by hand since:
  // started.
  if (choice.kind === 'install') {
    if (!ws.remote) return null
    const leaf = await startInEmptyWorkspace(ws, { kind: 'agent', id: choice.id })
    offerHostInstall(leaf, true)
    return leaf
  }
  if (choice.kind !== 'agent' && choice.kind !== 'terminal') return null
  const agent = choice.kind === 'agent' ? agentById(choice.id) : null
  if (choice.kind === 'agent' && !agent) return null
  const shellId = choice.kind === 'terminal' && choice.shellId && shells.value.some((s) => s.id === choice.shellId) ? choice.shellId : selectedShell.value
  // The account chosen in the launcher (else the default one).
  const account = agent && !ws.remote && (choice.accountId === null || typeof choice.accountId === 'string') ? { accountId: choice.accountId } : agent && ws.remote && hostAccountChoice(choice.accountId) !== undefined ? { hostAccount: hostAccountChoice(choice.accountId) } : {}
  // The empty grid of a task copy (only its editors or browsers left): the
  // new pane works in that copy (paneViews.js).
  const from = ws.tree && ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
  const worktree = from && viewKey(from, ws.cwd) ? { path: leafViewPath(from), branch: '' } : null
  // Or the empty group on screen (asked before the wait: you may change group).
  const group = shownPaneGroup(ws)
  const leaf = await createLeaf(shellId, agent, ws.cwd, worktree, wsLeafOpts(ws, account))
  if (!leaf) return null
  if (!workspaces.value.includes(ws)) {
    window.shellApi.killPty(leaf.id)
    return null
  }
  // Something opened there meanwhile (a pane dropped, a second pick), or
  // only editor or browser tabs are there: next to it.
  if (group) leaf.paneGroup = group
  ws.tree = ws.tree ? reactive({ type: 'split', id: newId('split'), dir: 'row', sizes: [50, 50], children: [ws.tree, leaf] }) : leaf
  ws.activeId = leaf.id
  ws.view = 'terminal'
  return leaf
}
// A new project (added, created, cloned, on an SSH host): what "When a
// project opens" says (Settings > Agents), else nothing: the launcher shows.
// Nothing connects to an SSH host until something is chosen.
async function seedNewWorkspace(ws) {
  const choice = projectOpenChoice(settings.projectOpen, launcherContext(ws))
  if (choice) await startInEmptyWorkspace(ws, choice)
}
// A project whose last pane closed (or moved away): the launcher, or a fresh
// terminal as before when "When a project opens" is a terminal.
function refillEmptiedWorkspace(ws) {
  // A Live Share project shows the host's panes only.
  if (liveShare.isGuestWs(ws)) return
  const choice = emptiedWorkspaceChoice(settings.projectOpen, { shells: shells.value, remote: !!ws.remote })
  if (!choice) return
  const shellId = choice.shellId || selectedShell.value
  createLeaf(shellId, null, ws.cwd, null, wsLeafOpts(ws)).then((leaf) => {
    if (!leaf) return
    // A pane was dropped here meanwhile: keep it, drop this new shell.
    if (ws.tree || !workspaces.value.includes(ws)) {
      window.shellApi.killPty(leaf.id)
      return
    }
    ws.tree = leaf
    ws.activeId = leaf.id
  })
}
// Picked in the launcher: started, and kept for new projects when asked.
async function pickFromLauncher(choice, { remember = false } = {}) {
  const ws = launcherWs.value
  if (!ws) return
  if (remember) {
    const value = rememberedValue(choice, { remote: !!ws.remote })
    if (value) {
      settings.projectOpen = value
      showToast(t('launcher.remembered', 'New projects will start this way. Change it in Settings > Agents.'))
    }
  }
  await startInEmptyWorkspace(ws, choice)
}

function folderName(path) {
  if (!path) return ''
  const parts = path.replace(/[\\/]+$/, '').split(/[\\/]/)
  return parts[parts.length - 1] || path
}

// Choose the folder new panes in a workspace start in.
async function setWorkspaceFolder(id) {
  const ws = wsById(id)
  if (!ws) return
  // A Live Share project is its host's: only they move its folder.
  if (liveShare.isGuestWs(ws)) {
    showToast(t('project.remote.folder.guest', 'A Live Share project belongs to its host: only they can change it.'), { kind: 'error' })
    return
  }
  // A remote project's folder is on its host: picked there (the host's
  // folders, over its signed-in session), never on this computer's disk.
  if (ws.remote) {
    if (!remoteHostState(ws.remote.hostId).saved) {
      showToast(t('project.remote.folder.hostGone', 'This remote host is no longer saved in Tessel.'), { kind: 'error' })
      return
    }
    remoteFolder.value = { wsId: ws.id, busy: false, error: '' }
    return
  }
  if (!window.shellApi.pickFolder) {
    showToast(t('app.folder.restart', 'Restart Tessel to enable project folders.'), { kind: 'error' })
    return
  }
  // Unsaved edits of this project keep their save path (the old folder): not now.
  if (projectHasDirtyEditor(ws)) {
    showToast(t('project.remote.folder.dirty', 'Save or close this project’s unsaved files first: they would no longer be saved after the folder changes.'), { kind: 'error' })
    return
  }
  const picked = await window.shellApi.pickFolder({
    title: t('app.folder.pickTitle', 'Project folder for "{{name}}"', { name: ws.name }),
    defaultPath: ws.cwd || undefined
  })
  if (!picked) return
  await applyLocalFolder(ws, picked)
}
function projectHasDirtyEditor(ws) {
  const leaves = []
  forEachLeaf(ws.tree, (l) => leaves.push(l))
  return dirtyEditorPaths(leaves).length > 0
}
// The folder picked for a project on this computer: it must exist and be a
// folder (main looks), not be a root or system folder, nor another project's
// (checkLocalFolder). The project stays itself (id, name, panes, tasks,
// team): its files, changes, git, Live Share root, new panes, agents and the
// saved layout all follow ws.cwd; panes already open stay where they are.
async function applyLocalFolder(ws, picked) {
  let checked
  try {
    const api = window.shellApi && window.shellApi.addProject
    checked = api && api.checkFolder ? await api.checkFolder(picked) : { ok: false, error: t('app.folder.restart', 'Restart Tessel to enable project folders.') }
  } catch (err) {
    checked = { ok: false, error: (err && err.message) || '' }
  }
  // Closed, removed, shared as a guest's or moved on meanwhile.
  if (!workspaces.value.includes(ws) || ws.remote || liveShare.isGuestWs(ws)) return false
  let home = ''
  try {
    home = (window.shellApi.homeDir && (await window.shellApi.homeDir())) || ''
  } catch {
    home = ''
  }
  const verdict = checkLocalFolder({ ws, checked, workspaces: workspaces.value, home })
  if (verdict.error) {
    showToast(verdict.error, { kind: verdict.same ? 'info' : 'error' })
    return false
  }
  if (verdict.confirmHome) {
    const ok = await askConfirm({
      title: t('project.remote.folder.homeTitle', 'Use the whole home folder?'),
      text: t('project.remote.folder.homeText', '{{path}} holds all of that user’s files. Its files, changes and agents would work on all of it. Choose a project folder inside it if you can.', { path: verdict.path }),
      confirmLabel: t('project.remote.folder.homeOk', 'Use this folder')
    })
    if (ok !== true || !workspaces.value.includes(ws) || ws.remote || liveShare.isGuestWs(ws)) return false
  }
  // Edits opened while the dialog was up.
  if (projectHasDirtyEditor(ws)) {
    showToast(t('project.remote.folder.dirty', 'Save or close this project’s unsaved files first: they would no longer be saved after the folder changes.'), { kind: 'error' })
    return false
  }
  const old = ws.cwd
  // A chat agent started in the old folder restarts in the new one.
  forEachLeaf(ws.tree, (l) => {
    if (old && l.cwd === old) l.cwd = verdict.path
  })
  ws.cwd = verdict.path
  // A folder imported with the repositories inside it: those were the old folder's.
  ws.group = null
  if (isDefaultWorkspaceName(ws.name)) ws.name = folderName(verdict.path)
  // The old folder's worktrees and branch are not shown for the project any more.
  if (old && old !== ws.cwd && !workspaces.value.some((w) => w.cwd === old)) {
    delete wsWorktrees[old]
    delete wsBranches[old]
  }
  showToast(t('app.folder.set', 'New panes in {{name}} will open in {{folder}}', { name: ws.name, folder: verdict.path }))
  return true
}

// The folder dialog of a remote project (RemoteFolderDialog.vue): the folder
// chosen is listed on the host first (it exists, is a folder, can be read),
// then kept. The project stays itself (id, name, panes, tasks, team): its
// files, changes, git, new panes, agents and the saved layout all follow
// ws.remote; panes already open stay where they are.
const remoteFolder = ref(null) // { wsId, busy, error }
const remoteFolderWs = computed(() => (remoteFolder.value ? wsById(remoteFolder.value.wsId) : null))
function closeRemoteFolder() {
  remoteFolder.value = null
}
async function chooseRemoteFolder(picked) {
  const state = remoteFolder.value
  const ws = remoteFolderWs.value
  if (!state || !ws || !ws.remote || state.busy) return
  // Unsaved edits of this project keep their save path (the old folder): not now.
  const leaves = []
  forEachLeaf(ws.tree, (l) => leaves.push(l))
  if (dirtyEditorPaths(leaves).length) {
    state.error = t('project.remote.folder.dirty', 'Save or close this project’s unsaved files first: they would no longer be saved after the folder changes.')
    return
  }
  state.busy = true
  state.error = ''
  const hostId = ws.remote.hostId
  let browsed
  try {
    const api = window.shellApi && window.shellApi.remoteFs
    browsed = api && api.browse ? await api.browse(hostId, picked) : { ok: false, error: t('app.folder.restart', 'Restart Tessel to enable project folders.') }
  } catch (err) {
    browsed = { ok: false, error: (err && err.message) || '' }
  }
  // Closed, removed or moved on meanwhile.
  if (remoteFolder.value !== state || !workspaces.value.includes(ws) || !ws.remote || ws.remote.hostId !== hostId) return
  const checked = checkRemoteFolder({ ws, picked, browsed, workspaces: workspaces.value })
  if (checked.error) {
    state.busy = false
    state.error = checked.error
    return
  }
  // The folder of one user (/home/me): asked first.
  if (checked.confirmHome) {
    const ok = await askConfirm({
      title: t('project.remote.folder.homeTitle', 'Use the whole home folder?'),
      text: t('project.remote.folder.homeText', '{{path}} holds all of that user’s files. Its files, changes and agents would work on all of it. Choose a project folder inside it if you can.', { path: checked.path }),
      confirmLabel: t('project.remote.folder.homeOk', 'Use this folder')
    })
    if (remoteFolder.value !== state || !workspaces.value.includes(ws) || !ws.remote) return
    if (ok !== true) {
      state.busy = false
      return
    }
  }
  const from = ws.remote.path
  if (!applyRemoteFolder(ws, checked.path)) {
    state.busy = false
    return
  }
  remoteFolder.value = null
  showToast(t('app.folder.set', 'New panes in {{name}} will open in {{folder}}', { name: ws.name, folder: checked.path }))
  moveAutomations({ wsId: ws.id, hostId, from, to: checked.path })
}
// One that cannot follow says so where it is listed, when it next comes due: its project is not found.
async function moveAutomations(move) {
  const api = window.shellApi && window.shellApi.automations
  if (!api || !api.list || !api.update) return
  try {
    const snapshot = await api.list()
    for (const { id, input } of automationsToMove(snapshot && snapshot.automations, move)) {
      const res = await api.update(id, input)
      if (res && res.ok === false && window.shellApi.log) window.shellApi.log('warn', `automation not moved with its project: ${id}: ${res.error}`) // i18n-ignore log
    }
  } catch (err) {
    if (window.shellApi.log) window.shellApi.log('warn', `automations not moved with their project: ${err && err.message}`) // i18n-ignore log
  }
}
function applyRemoteFolder(ws, path) {
  if (!ws.remote || liveShare.isGuestWs(ws)) return false
  // The panes that were started in the old folder start in the new one when
  // they restart (and after a reboot): they would else open in the old folder
  // while the Files panel and git follow the new one. A pane running now keeps
  // its program where it is.
  const from = ws.remote.path
  const hostId = ws.remote.hostId
  forEachLeaf(ws.tree, (l) => {
    if (l.remoteHostId === hostId && l.remotePath === from) l.remotePath = path
  })
  // A new object, so everything watching ws.remote (git, roots, the layout) sees it.
  ws.remote = { hostId, path }
  return true
}

// "Workspace 3", in the interface's language.
function defaultWorkspaceName(n) {
  return t('app.ws.defaultName', 'Workspace {{n}}', { n })
}
// A name Tessel gave (in English or in the interface's language), not the user.
function isDefaultWorkspaceName(name) {
  if (/^Workspace \d+$/.test(name)) return true // i18n-ignore
  const [pre, post] = defaultWorkspaceName('\u0001').split('\u0001')
  const mid = name.startsWith(pre) && name.endsWith(post) ? name.slice(pre.length, name.length - post.length) : ''
  return /^\d+$/.test(mid)
}
// list: the projects to count (the open ones by default).
function nextWorkspaceName(list = workspaces.value) {
  const taken = new Set(list.map((w) => w.name))
  let n = list.length + 1
  while (taken.has(defaultWorkspaceName(n))) n++
  return defaultWorkspaceName(n)
}

function refitSoon() {
  nextTick(() => window.dispatchEvent(new Event('terminal-layout-change')))
}

function selectWorkspace(id) {
  if (id === currentWsId.value) return
  maximizedId.value = null
  closeMenus()
  currentWsId.value = id
  refitSoon()
}

async function createWorkspace() {
  const ws = makeWorkspace(nextWorkspaceName())
  ws.cwd = currentWs.value ? currentWs.value.cwd : null
  ws.remote = currentWs.value && currentWs.value.remote ? { ...currentWs.value.remote } : null
  workspaces.value.push(ws)
  settings.sidebarFilterRepoIds = settings.sidebarFilterRepoIds.length
    ? [...new Set([...settings.sidebarFilterRepoIds, ws.id])]
    : workspaces.value.map((project) => project.id)
  selectWorkspace(ws.id)
  // Put the new workspace's name straight into edit mode.
  nextTick(() => sidebarEl.value && sidebarEl.value.startRename(ws.id))
  await seedNewWorkspace(ws)
}

function renameWorkspace(id, name) {
  const ws = wsById(id)
  // A Live Share project's name is its host's.
  if (!ws || liveShare.isGuestWs(ws)) return
  const clean = cleanProjectName(name)
  if (clean) ws.name = clean
}

// Projects arranged in the sidebar (dragged, or Alt+Up/Down): the workspaces
// take that order, saved with the layout.
function reorderWorkspaces(ids) {
  const next = orderWorkspaces(workspaces.value, ids)
  if (next.every((w, i) => w === workspaces.value[i])) return
  workspaces.value.splice(0, workspaces.value.length, ...next)
}

function removeWorkspace(id, confirmed = false, editorChecked = false) {
  const idx = workspaces.value.findIndex((w) => w.id === id)
  if (idx < 0) return
  const ws = workspaces.value[idx]
  // A Live Share project: closing one leaves the session (the host's panes
  // keep running there); every project of the host goes away when the
  // session has ended.
  if (liveShare.isGuestWs(ws) && !confirmed && liveShare.state.guest.state === 'joined' && liveShare.state.guest.session === ws.liveShare.session) {
    liveShare.leave()
    return
  }
  // Its editor panes' unsaved files are asked about first.
  if (!editorChecked) {
    const leaves = []
    forEachLeaf(ws.tree, (l) => leaves.push(l))
    const dirty = dirtyEditorPaths(leaves)
    if (dirty.length) {
      askEditorClose(dirty).then((ok) => ok && removeWorkspace(id, confirmed, true))
      return
    }
  }
  let count = 0
  forEachLeaf(ws.tree, () => count++)
  const wsTasks = boardTasks.filter((t) => t.wsId === id)
  const lost = []
  if (count) lost.push('panes')
  if (wsTasks.length) lost.push('tasks')
  const panesText =
    count === 1 ? t('app.ws.deletePanesOne', 'Its 1 pane will be closed') : t('app.ws.deletePanes', 'Its {{count}} panes will be closed', { count })
  const tasksText =
    wsTasks.length === 1 ? t('app.ws.deleteTasksOne', 'its 1 task deleted') : t('app.ws.deleteTasks', 'its {{count}} tasks deleted', { count: wsTasks.length })
  const what =
    count && wsTasks.length
      ? t('app.ws.deleteBoth', '{{panes}} and {{tasks}}.', { panes: panesText, tasks: tasksText })
      : count
        ? `${panesText}.`
        : wsTasks.length === 1
          ? t('app.ws.deleteOnlyTasksOne', 'Its 1 task deleted.')
          : t('app.ws.deleteOnlyTasks', 'Its {{count}} tasks deleted.', { count: wsTasks.length })
  // Settings > General, "Ask Before Deleting Workspaces" (unsaved files are
  // still asked about above).
  if (lost.length && !confirmed && settings.confirmDeleteWorkspace !== false) {
    askConfirm({
      title: t('app.ws.deleteTitle', 'Delete "{{name}}"?', { name: ws.name }),
      text: what,
      confirmLabel: t('app.common.delete', 'Delete'),
      danger: true
    }).then((ok) => ok && removeWorkspace(id, true, true))
    return
  }
  for (const t of wsTasks) removeTask(t.id)
  forEachLeaf(ws.tree, (leaf) => {
    if (hasNoTerminal(leaf)) {
      if (leaf.kind === 'editor') releaseOwner(leaf.id)
      if (leaf.kind === 'chat' && window.shellApi.chat) window.shellApi.chat.close({ paneId: leaf.id, forget: true }).catch(() => {})
      return
    }
    window.shellApi.killPty(leaf.id)
    dropBuffer(leaf.id)
    clearAgentStatus(leaf.id)
  })
  workspaces.value.splice(idx, 1)
  if (!workspaces.value.length) {
    currentWsId.value = null
    createWorkspace()
    return
  }
  if (currentWsId.value === id) {
    const next = workspaces.value[Math.min(idx, workspaces.value.length - 1)]
    currentWsId.value = null
    selectWorkspace(next.id)
  }
}

function cycleWorkspace(step) {
  const list = workspaces.value
  if (list.length < 2) return
  const i = list.findIndex((w) => w.id === currentWsId.value)
  selectWorkspace(list[(i + step + list.length) % list.length].id)
}

// The sidebar's new width: once, when its edge is let go (it follows the
// pointer by its own style meanwhile, WorkspaceSidebar.vue), or a reset.
// Its resize-end then refits the panes.
function resizeSidebar(w) {
  sidebarWidth.value = w
}

function toggleSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value
  refitSoon()
}

// Names are global and persistent; workspace numbers remain hidden legacy aliases.
function numberPanes() {
  if (numberPanes.running) return
  numberPanes.running = true
  try {
  const all = []
  forEachWsLeaf((leaf) => all.push(leaf))
  ensureAgentNames(all)
  for (const ws of workspaces.value) {
    const used = new Set()
    const need = []
    forEachLeaf(ws.tree, (l) => {
      // Only terminals and chats get a number (#n): a browser or an editor
      // is never an agent you address.
      if (l.kind === 'browser' || l.kind === 'editor') {
        if (l.num) delete l.num
        return
      }
      if (Number.isInteger(l.num) && l.num > 0 && !used.has(l.num)) used.add(l.num)
      else need.push(l)
    })
    let n = 1
    for (const l of need) {
      while (used.has(n)) n++
      l.num = n
      used.add(n)
    }
  }
  } finally { numberPanes.running = false }
}

watch(
  () =>
    workspaces.value
      .map((w) => {
        const ids = []
        forEachLeaf(w.tree, (l) => ids.push(`${l.id}:${l.num || 0}:${l.kind}:${l.paneName || ""}`))
        return ids.join(',')
      })
      .join('|'),
  numberPanes,
  { immediate: true, flush: 'sync' }
)

// The sidebar's projects (Orca's logic, see sidebarModel.js): each workspace
// with its folder's git branch, its task copies and every pane (agent or
// terminal) with its live state.
const wsBranches = reactive({}) // ws.cwd (or a remote project's virtual root) -> git branch ('' when not a repo)
// Each project's git worktrees (its "other branches" in the sidebar), read
// when the branches are and only while the window is visible.
const wsWorktrees = reactive({}) // ws.cwd (or virtual root) -> [{ path, branch, head, isMain, locked, prunable, self? }]
// A project on an SSH host is keyed by its virtual root (ssh://…): its
// branch comes with its worktrees, read over the host's session only when
// it is already signed in (src/main/remoteFs.js gitWorktrees); a host not
// connected keeps what was last shown.
const gitKeyOf = (w) => (w.remote ? remoteRoot(w.remote.hostId, w.remote.path) : w.cwd)
const projectWorktrees = createProjectWorktrees({
  list: async (key) => {
    if (!window.shellApi.gitWorktrees) return null
    const res = await window.shellApi.gitWorktrees(key)
    if (isRemotePath(key) && res && res.ok) {
      const branch = res.repo ? res.branch || '' : ''
      if (wsBranches[key] !== branch) wsBranches[key] = branch
    }
    return res
  },
  store: wsWorktrees
})
function onVisibleWorktrees() {
  projectWorktrees.shown()
}

// Settings > Statistics & usage, "Tessel projects" scope: every local
// project's folder (each repository of a group), its git worktrees and the
// task and pane copies, each counted under its project. The copies seen are
// remembered (usageStats.js): one merged and removed since still counts.
const usageScopeNow = computed(() => {
  const panes = []
  for (const ws of workspaces.value)
    forEachLeaf(ws.tree, (leaf) => {
      if (leaf.worktree?.path) panes.push({ path: leaf.worktree.path, workspace: ws })
    })
  return usageScopeEntries({ workspaces: workspaces.value, worktrees: wsWorktrees, tasks: boardTasks, panes })
})
const usageCopiesSeen = shallowRef(loadUsageCopies())
watch(
  usageScopeNow,
  (entries) => {
    const next = rememberUsageCopies(usageCopiesSeen.value, entries)
    if (next === usageCopiesSeen.value) return
    usageCopiesSeen.value = next
    saveUsageCopies(next)
  },
  { immediate: true }
)
const usageWorktreePaths = computed(() => usageScopeRoots(usageScopeNow.value, usageCopiesSeen.value))
document.addEventListener('visibilitychange', onVisibleWorktrees)
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisibleWorktrees))
// A host that signs in (a remote project's Files, a terminal, Add a
// project): its projects' branches are read now.
const remoteReady = new Set()
let offRemoteBranches = null
onMounted(() => {
  const api = window.shellApi.remoteFs
  if (!api || !api.onActivity) return
  offRemoteBranches = api.onActivity((a) => {
    if (!a || typeof a.hostId !== 'string') return
    const ready = a.state === 'ready' || a.state === 'busy'
    if (!ready) {
      remoteReady.delete(a.hostId)
      return
    }
    if (remoteReady.has(a.hostId)) return
    remoteReady.add(a.hostId)
    if (workspaces.value.some((w) => w.remote && w.remote.hostId === a.hostId)) refreshBranches()
  })
})
onBeforeUnmount(() => offRemoteBranches && offRemoteBranches())

// Agents on an SSH host (src/main/remoteAgent/REMOTE_AGENTS.md): when a host
// connects, main puts Tessel's helper there and says which agent CLIs it
// has (every built-in agent, by its command). Claude Code missing: offered
// once per host and run, with a button that runs its official installer in
// a new pane on that host (it then shows its sign-in link there).
// Any agent missing when a pane starts it there: the pane's card, with its
// install (remoteAgentInstalls.js has each one's install for a host).
const remoteAgentOffered = new Set()
// Reactive: an empty SSH project's launcher lists the agents found there.
const remoteAgentTools = reactive({}) // hostId -> the last agent check (remoteAgents:status)
let offRemoteAgents = null
function onRemoteAgentsStatus(st) {
  if (!st || typeof st.hostId !== 'string') return
  if (!st.error) remoteAgentTools[st.hostId] = st
  noteHostAgentVersions(st)
  if (st.claude || st.vscodeClaude || remoteAgentOffered.has(st.hostId)) return
  // A partial check (the login shell ran out of time) does not say it is missing.
  if (st.error || st.partial || (st.shim && st.shim !== 'ok')) return
  remoteAgentOffered.add(st.hostId)
  offerAgentInstall(st.hostId, 'claude', st.label)
}
function remoteAgentName(id) {
  const a = agentById(id)
  return (a && a.name) || (id === 'codex' ? 'Codex CLI' : id === 'claude' ? 'Claude Code' : id) // i18n-ignore
}
// Agent `id` is not on the host: a toast whose button shows the official
// install command and runs it there once you confirm.
function offerAgentInstall(hostId, id, label) {
  const plan = hostInstallPlan(hostId, id)
  if (!plan || !plan.command) return
  const host = label || remoteHostLabel(hostId)
  const agent = remoteAgentName(id)
  const text =
    id === 'claude'
      ? t('app.remoteAgents.noClaude', 'Claude Code is not installed on {{host}}. Install it there to run Claude on this host from Tessel.', { host })
      : t('app.remoteAgents.noAgent', '{{agent}} is not installed on {{host}}, so it was not started. Install it there to run it on this host from Tessel.', { agent, host })
  showToast(text, {
    timeout: 30000,
    action: {
      label: id === 'claude' ? t('app.remoteAgents.install', 'Install Claude Code') : t('app.remoteAgents.installAgent', 'Install {{agent}}', { agent }),
      run: () => installAgentOnHost(hostId, id)
    }
  })
}
// The command that starts agent `id` on the host (remoteAgentLine): asked
// again first when it was missing (installed since?) or never checked while
// the host is connected; null when it is not there.
const REMOTE_CHECK_MS = 15000
// A new pane waits for the host's agent check this long at most: unknown, its
// agent is started anyway (a restored pane that must know waits REMOTE_CHECK_MS).
const REMOTE_LAUNCH_CHECK_MS = 4000
// A pane starting again on a host it is connected to: its checks run beside
// the terminal's creation, and all of it gets this long, counted from the
// start (then its agent starts anyway, with the pane's note if its tools
// are not there).
const REMOTE_START_BUDGET_MS = 10000
// opts.strict: only when the host says it is there (a pane already missing
// it never types it on a check that failed or was too slow).
// Claude Code's Yolo as root (createLeaf): whether the host's sessions run as
// root (its saved user, its agent check, the agent found in /root).
function remoteHostIsRoot(hostId, command = '') {
  const target = remoteHostsState.targets.find((x) => x.id === hostId)
  return hostRunsAsRoot({ username: target && target.username, status: remoteAgentTools[hostId], command })
}
// The pane started in Accept edits instead of Yolo: never shown as Yolo, and
// a short note in it, once per pane.
const rootNoYoloNoted = new Set()
function noteRootNoYolo(leaf, hostId) {
  leaf.launchYolo = false
  leaf.rootNoYolo = true
  if (rootNoYoloNoted.has(leaf.id)) return
  rootNoYoloNoted.add(leaf.id)
  leaf.rootNoYoloNote = t('app.remoteAgents.rootNoYolo', 'Claude Code refuses Yolo as root: started in Accept edits mode. Use a non-root account on {{host}} for Yolo.', {
    host: remoteHostLabel(hostId)
  })
  if (window.shellApi.log) window.shellApi.log('info', `pane ${leaf.id}: Claude Code on ${hostId} runs as root, started in acceptEdits instead of Yolo`)
}
// The agent on a host has no Tessel tools (main: remoteToolsReason): its
// note in the pane ("Tessel tools are not connected on <host>: <reason>"),
// with Retry (a restart in place, prepared again) and Close.
function noteRemoteToolsMissing(leaf, warning) {
  const host = (warning && warning.host) || remoteHostLabel(leaf.remoteHostId)
  const reason = (warning && warning.reason) || t('app.common.unknownError', 'unknown error')
  leaf.remoteToolsNote = t('app.remoteAgents.toolsNotConnected', 'Tessel tools are not connected on {{host}}: {{reason}}', { host, reason })
  if (window.shellApi.log) window.shellApi.log('warn', `pane ${leaf.id}: Tessel tools not connected on ${leaf.remoteHostId}: ${reason}`)
}
// The safety net: Claude Code refused its Yolo flag in pane `id` (root not
// known before): `retry` (the same line without it) typed once, and the note.
const ROOT_REFUSAL_WATCH_MS = 60000
function watchRootYoloRefusal(leaf, id, retry) {
  if (!window.shellApi.onData) return
  const refused = rootRefusalWatcher()
  let off = null
  const stop = () => {
    if (off) off()
    off = null
  }
  off = window.shellApi.onData(({ id: paneId, data }) => {
    if (paneId !== id || !refused(data)) return
    stop()
    const now = findLeaf(id)
    if (now && now !== leaf) return // replaced meanwhile (restarted)
    noteRootNoYolo(leaf, leaf.remoteHostId)
    // Claude Code exits on it: its shell's prompt comes back first.
    setTimeout(() => window.shellApi.writePty(id, `${retry}\r`), 400)
  })
  setTimeout(stop, ROOT_REFUSAL_WATCH_MS)
}
// A host's Codex not known to take --no-daemon, in pane `id`: its output
// watched a few seconds (remoteAgentLaunch.js codexNoDaemonRefusalWatcher).
// Refused (clap's whole message, before Codex's own screen): `retry` (the
// same line without the flag) typed once the shell is back (the refusal ends
// that Codex at once; its prompt follows), and the host asked again for its
// Codex (its --help: never decided from what a screen shows). Codex's screen
// starting, or the time running out: nothing more is watched.
const CODEX_REFUSAL_WATCH_MS = 8000
const CODEX_RETRY_QUIET_MS = 400
function watchCodexNoDaemonRefusal(leaf, id, hostId, retry) {
  if (!window.shellApi.onData) return
  const feed = codexNoDaemonRefusalWatcher()
  let off = null
  let quiet = null
  const stop = () => {
    if (off) off()
    off = null
  }
  const typeAgain = () => {
    stop()
    const now = findLeaf(id)
    if (now && now !== leaf) return // replaced meanwhile (restarted)
    if (window.shellApi.log) window.shellApi.log('info', `pane ${id}: the Codex on ${hostId} refused --no-daemon (older than 0.156, no daemon there): started again without it`)
    window.shellApi.writePty(id, `${retry}\r`)
    void askHostAgents(hostId, { fresh: true })
  }
  off = window.shellApi.onData(({ id: paneId, data }) => {
    if (paneId !== id) return
    // Refused: typed once the shell has printed its prompt (no output for a moment).
    if (quiet) {
      clearTimeout(quiet)
      quiet = setTimeout(typeAgain, CODEX_RETRY_QUIET_MS)
      return
    }
    const seen = feed(data)
    if (seen === 'started') stop()
    else if (seen === 'refused') quiet = setTimeout(typeAgain, CODEX_RETRY_QUIET_MS)
  })
  setTimeout(() => {
    if (!quiet) stop()
  }, CODEX_REFUSAL_WATCH_MS)
  // A shell that never goes quiet after it: nothing typed.
  setTimeout(() => {
    clearTimeout(quiet)
    stop()
  }, CODEX_REFUSAL_WATCH_MS + 5000)
}
// opts.deadline (performance.now() time): a restart's check waits until then
// at most (REMOTE_START_BUDGET_MS), not the full REMOTE_CHECK_MS.
async function remoteAgentCommand(hostId, id, command, { strict = false, restore = false, deadline = 0 } = {}) {
  let st = remoteAgentTools[hostId]
  if (needsRemoteAgentCheck(id, st, { connected: hostShared(hostId) }))
    st = (await askHostAgents(hostId, { newPane: !strict && !restore, ...(restore && !strict && deadline ? { deadline } : {}) })) || st
  if (strict && remoteAgentFound(id, st) !== true) return null
  return remoteAgentLine(id, st, command)
}
// How agent `id` installs on the host (remoteAgentInstalls.js), from what
// the host's last check found there (npm, its folder, curl, snap...).
function hostInstallPlan(hostId, id) {
  const st = remoteAgentTools[hostId]
  return remoteInstallPlan(agentById(id) || { id }, (st && st.host) || null)
}
// Whether the card of pane `leafId` can install its agent (else it opens
// the agent's install page).
function missingAgentInstallable(leafId) {
  const leaf = findLeaf(leafId)
  if (!leaf || !leaf.agentMissing || !leaf.remoteHostId) return true
  const plan = hostInstallPlan(leaf.remoteHostId, leaf.agentMissing.agent)
  return !(plan && plan.docsUrl && !plan.command)
}
// Install agent `id` on the host: its exact command shown, then run in a new
// pane there (it shows its own output and questions, a sudo password too).
// Nothing runs before you click Install. No automatic install known for it:
// its install page opens instead.
// opts.forLeafId: installed for that pane's "not installed" card: the pane
// opens under it, and its shell ending with 0 (the install worked) checks
// the host again and starts the agent there (missingAgentInstallExit).
// -> the install pane, or null.
async function installAgentOnHost(hostId, id, { forLeafId = null } = {}) {
  const plan = hostInstallPlan(hostId, id)
  if (!plan) return null
  const agent = remoteAgentName(id)
  const host = remoteHostLabel(hostId)
  if (plan.error) {
    showToast(t('app.remoteAgents.noDownload', 'Neither curl nor wget is installed on {{host}}, so {{agent}} cannot be downloaded there. Install one of them on the host first.', { agent, host }), { kind: 'error', timeout: 12000 })
    return null
  }
  if (!plan.command) {
    if (plan.docsUrl) {
      openExternalUrl(plan.docsUrl)
      showToast(t('app.remoteAgents.installPage', 'Tessel has no automatic install of {{agent}} for {{host}}: its install page is open in your browser.', { agent, host }), { timeout: 10000 })
    }
    return null
  }
  const command = remoteInstallLine(id, plan.command, { pane: !!forLeafId })
  const details = [{ label: t('app.install.confirmSource', 'Source'), value: plan.source }]
  if (plan.node)
    details.push({ label: 'Node.js', value: t('app.remoteAgents.nodeNote', 'Not on the host, or too old for {{agent}}: installed first with nvm, in your home folder (no password asked). nvm comes from {{url}}', { agent, url: NVM_INSTALL_URL }) })
  if (plan.sudo) details.push({ label: 'sudo', value: t('app.remoteAgents.sudoNote', 'This installer uses sudo: the host asks for your password, and your account there must be allowed to use sudo.') })
  if (plan.alt)
    details.push({ label: t('app.remoteAgents.snapLabel', 'Or with snap'), value: t('app.remoteAgents.snapNote', '{{command}}: a community package, not from the vendor; it needs sudo (your password, and your account allowed to use it).', { command: plan.alt.command }) })
  const ok = await askConfirm({
    title: t('app.remoteAgents.installTitle', 'Install {{agent}} on {{host}}?', { agent, host }),
    text: t('app.remoteAgents.installText', 'Tessel opens a terminal on the host and runs this official install command there:'),
    code: command,
    details,
    altLabel: plan.alt ? t('app.remoteAgents.installSnap', 'Install with snap (sudo)') : '',
    confirmLabel: t('app.remoteAgents.installConfirm', 'Install')
  })
  if (ok !== true && !(ok === 'alt' && plan.alt)) return null
  const line = ok === 'alt' ? remoteInstallLine(id, plan.alt.command, { pane: !!forLeafId }) : command
  const ws = workspaces.value.find((w) => w.remote && w.remote.hostId === hostId)
  const opts = ws ? { remoteHostId: hostId, remotePath: ws.remote.path } : { remoteHostId: hostId }
  const waiting = forLeafId ? findLeaf(forLeafId) : null
  if (waiting && waiting.remotePath) opts.remotePath = waiting.remotePath
  const leaf = waiting ? await splitLeaf(forLeafId, 'col', null, selectedShell.value, null, opts) : await openPaneBelow(selectedShell.value, null, opts)
  if (!leaf) return null
  if (waiting && waiting.agentMissing && findLeaf(forLeafId) === waiting) {
    missingAgentInstalls[leaf.id] = forLeafId
    waiting.agentMissing.installing = leaf.id
  }
  // Typed while the remote shell starts: the terminal host keeps it for it.
  window.shellApi.writePty(leaf.id, line + '\r')
  return leaf
}

// --- Claude Code and Codex behind on an SSH host (hostAgentUpdates.js) -------
// The host's check says which version it runs; the latest one is asked of
// main (the npm registry, kept a few hours). A newer one is told once, with
// the update as its button. Nothing is updated before you click.
async function noteHostAgentVersions(st, { force = false, announce = true } = {}) {
  if (!st || st.error || typeof st.hostId !== 'string' || !st.host) return
  const hostId = st.hostId
  const before = hostUpdates.hosts[hostId]
  // A check that ran out of time says less than the last one: that one stays.
  if (st.partial && before) return
  const was = before ? hostInstalledVersion('codex', before.st) : null
  hostUpdates.hosts[hostId] = { label: st.label || remoteHostLabel(hostId), st }
  // Another Codex there: its model list is read again (agentModels.js).
  const is = hostInstalledVersion('codex', st)
  if (was && is && was !== is) rereadHostModelsSoon(hostId)
  const ids = HOST_UPDATE_AGENTS.filter((id) => hostInstalledVersion(id, st))
  const api = window.shellApi.agentUpdates
  if (!ids.length || !api || !api.latestFor) return
  const latest = await api.latestFor({ ids, force }).catch(() => null)
  if (!latest) return
  for (const id of ids) if (typeof latest[id] === 'string') hostUpdates.latest[id] = latest[id]
  for (const row of hostUpdateRows()) {
    if (row.hostId !== hostId || !row.update) continue
    // Claude Code's native build updates itself (and may follow a slower
    // channel than npm's latest): its row in Settings, no toast.
    const plan = remoteUpdatePlan(row.id, st)
    // Seen in Settings (Check for updates): told.
    if (hostUpdateTold(hostId, row.id, row.latest) || !announce || (plan && plan.kind === 'native')) continue
    const vars = { agent: remoteAgentName(row.id), host: row.label, installed: row.installed, latest: row.latest }
    if (row.plan) {
      showToast(t('app.hostUpdate.available', '{{agent}} on {{host}} is at {{installed}}: {{latest}} is out.', vars), {
        kind: 'attention',
        timeout: 30000,
        action: { label: t('app.hostUpdate.updateAction', 'Update on the host…'), run: () => updateAgentOnHost(hostId, row.id) }
      })
    } else {
      showToast(t('app.hostUpdate.availableManual', '{{agent}} on {{host}} is at {{installed}}: {{latest}} is out. Update it there the way it was installed.', vars), { kind: 'attention', timeout: 20000 })
    }
  }
}
// Settings > Agents, Check for updates: the hosts' versions too (the hosts
// connected now are asked again, the latest versions read again).
async function checkHostAgentUpdates() {
  if (hostUpdates.checking) return
  hostUpdates.checking = true
  try {
    // The registry asked once, for every host.
    const api = window.shellApi.agentUpdates
    if (api && api.latestFor) await api.latestFor({ ids: HOST_UPDATE_AGENTS, force: true }).catch(() => null)
    await Promise.all(
      Object.keys(hostUpdates.hosts).map(async (hostId) => {
        const st = hostShared(hostId) ? await askHostAgents(hostId, { fresh: true }) : null
        await noteHostAgentVersions(st || hostUpdates.hosts[hostId].st, { announce: false })
      })
    )
  } finally {
    hostUpdates.checking = false
  }
}
// Update agent `id` on the host: its exact command shown, then run in a new
// pane there (its output and questions show, a sudo password too). Nothing
// runs before you click Update. -> the update's pane, or null.
const hostUpdatePanes = {} // update pane id -> { hostId, id, from }
async function updateAgentOnHost(hostId, id) {
  const st = remoteAgentTools[hostId]
  const agent = remoteAgentName(id)
  const host = remoteHostLabel(hostId)
  const plan = remoteUpdatePlan(id, st)
  const line = plan ? remoteUpdateLine(plan.command) : null
  if (!line) {
    showToast(t('app.hostUpdate.noPlan', 'Tessel does not know how {{agent}} was installed on {{host}}: update it there the way it was installed.', { agent, host }), { timeout: 10000 })
    return null
  }
  const from = hostInstalledVersion(id, st)
  const to = hostUpdates.latest[id] || ''
  const details = [{ label: t('app.install.confirmSource', 'Source'), value: plan.source }]
  if (from && to) details.push({ label: t('app.hostUpdate.versionLabel', 'Version'), value: `${from} → ${to}` }) // i18n-ignore
  if (plan.sudo) details.push({ label: 'sudo', value: t('app.hostUpdate.sudoNote', '{{agent}} is in a folder of the system there: the host asks for your password, and your account there must be allowed to use sudo.', { agent }) })
  details.push({ label: t('app.hostUpdate.panesLabel', 'Panes'), value: t('app.hostUpdate.panesNote', 'Panes already running {{agent}} on this host keep their version until you restart them.', { agent }) })
  const ok = await askConfirm({
    title: t('app.hostUpdate.title', 'Update {{agent}} on {{host}}?', { agent, host }),
    text: t('app.hostUpdate.text', 'Tessel opens a terminal on the host and runs this command there:'),
    code: line,
    details,
    confirmLabel: t('app.hostUpdate.confirm', 'Update')
  })
  if (ok !== true) return null
  const ws = workspaces.value.find((w) => w.remote && w.remote.hostId === hostId)
  const leaf = await openPaneBelow(selectedShell.value, null, ws ? { remoteHostId: hostId, remotePath: ws.remote.path } : { remoteHostId: hostId })
  if (!leaf) return null
  hostUpdatePanes[leaf.id] = { hostId, id, from, kind: plan.kind }
  // Typed while the remote shell starts: the terminal host keeps it for it.
  window.shellApi.writePty(leaf.id, line + '\r')
  return leaf
}
// The update's pane ended: with 0 (it worked) the host is asked its versions
// again, and its Codex model list read again a little later.
async function hostUpdateExit(paneId, exitCode) {
  const job = hostUpdatePanes[paneId]
  if (!job) return false
  delete hostUpdatePanes[paneId]
  if (exitCode !== 0) return false
  const st = await askHostAgents(job.hostId, { fresh: true })
  const now = st ? hostInstalledVersion(job.id, st) : null
  const vars = { agent: remoteAgentName(job.id), host: remoteHostLabel(job.hostId), version: now || '' }
  if (now && (!job.from || newerVersion(now, job.from))) {
    showToast(t('app.hostUpdate.done', '{{agent}} on {{host}} is now at {{version}}. Restart its panes there to use it.', vars), { timeout: 12000 })
  } else if (!st) {
    showToast(t('app.hostUpdate.unknown', 'The update of {{agent}} ended. {{host}} did not answer since: its version shows at the next connection.', vars), { timeout: 12000 })
  } else if (now && (job.kind === 'native' || job.kind === 'standalone')) {
    showToast(t('app.hostUpdate.sameNative', '{{agent}} on {{host}} stays at {{version}}: its own updater found nothing newer for it.', vars), { timeout: 12000 })
  } else if (now) {
    showToast(t('app.hostUpdate.same', 'The update ended, but {{host}} still runs {{agent}} {{version}}: another copy may come first on its PATH.', vars), { kind: 'attention', timeout: 15000 })
  }
  if (job.id === 'codex') rereadHostModelsSoon(job.hostId)
  return true
}
hostUpdateActions.run = (hostId, id) => updateAgentOnHost(hostId, id)
hostUpdateActions.check = () => checkHostAgentUpdates()

// --- An agent missing on its SSH host: its pane's card ----------------------
// createLeaf typed nothing (leaf.agentMissing: { agent, name, resume,
// checking, notFound, installing }); TerminalPane shows the card over the
// pane's shell on the host, with Install, Check again, Open a shell instead,
// Cancel (the pane closes).
const missingAgentInstalls = {} // install pane id -> the waiting pane's id
// The host's agents, asked now (at most REMOTE_CHECK_MS). opts.fresh: the
// host itself, never main's check of a few seconds ago (Check again, after
// an install). -> its status, or null.
async function askHostAgents(hostId, { fresh: anew = false, newPane = false, deadline = 0 } = {}) {
  const waitMs = deadline ? Math.max(1000, deadline - performance.now()) : newPane ? REMOTE_LAUNCH_CHECK_MS : REMOTE_CHECK_MS
  const api = window.shellApi.remoteAgents
  if (!api || !api.check) return null
  let timer = null
  const fresh = await Promise.race([
    (anew ? api.check(hostId, { fresh: true }) : api.check(hostId)).catch(() => null),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), waitMs)
    })
  ])
  clearTimeout(timer)
  if (fresh && !fresh.error) remoteAgentTools[hostId] = fresh
  if (fresh && !fresh.error) noteHostAgentVersions(fresh)
  return fresh && !fresh.error ? fresh : null
}
// Check again: the host asked; there now: the agent starts in this pane (its
// conversation id kept). -> true when it started.
async function recheckMissingAgent(leafId) {
  const leaf = findLeaf(leafId)
  const missing = leaf && leaf.agentMissing
  if (!missing || !leaf.remoteHostId || missing.checking || leaf.notConnected) return false
  missing.checking = true
  missing.notFound = false
  missing.unsure = false
  let found = null
  try {
    const st = await askHostAgents(leaf.remoteHostId, { fresh: true })
    found = remoteAgentFound(missing.agent, st)
  } finally {
    missing.checking = false
  }
  if (findLeaf(leafId) !== leaf || leaf.agentMissing !== missing) return false
  // Not there: said so. No answer, or a partial one (the host too slow):
  // unknown, to check again; never started on it.
  if (found !== true) {
    if (found === false) missing.notFound = true
    else missing.unsure = true
    return false
  }
  // Its shell is replaced by the agent, same pane (restartInPlace keeps its
  // id, number, team and conversation).
  const ok = await restartInPlace(leafId, { resume: !!missing.resume })
  if (ok === false && findLeaf(leafId) === leaf)
    showToast(t('app.restart.failed', '{{name}} could not be restarted: its terminal did not stop. Try again.', { name: leaf.paneName || leaf.title }), { kind: 'error', timeout: 8000 })
  return ok
}
// Install: the same confirm and install pane as the toast's, under this pane.
async function installMissingAgent(leafId) {
  const leaf = findLeaf(leafId)
  const missing = leaf && leaf.agentMissing
  if (!missing || !leaf.remoteHostId || leaf.notConnected) return null
  return installAgentOnHost(leaf.remoteHostId, missing.agent, { forLeafId: leafId })
}
// The install pane ended: with 0 (it worked) the host is checked again and
// the agent started in the waiting pane when it is there now.
function missingAgentInstallExit(paneId, exitCode) {
  const waitingId = missingAgentInstalls[paneId]
  if (!waitingId) return false
  delete missingAgentInstalls[paneId]
  const leaf = findLeaf(waitingId)
  if (!leaf || !leaf.agentMissing) return false
  if (leaf.agentMissing.installing === paneId) leaf.agentMissing.installing = null
  if (exitCode !== 0) return false
  recheckMissingAgent(waitingId)
  return true
}
// Open a shell instead: the pane becomes a plain shell on the host (its shell
// is already running there); what waited to be typed to the agent is not.
function missingAgentShell(leafId) {
  const leaf = findLeaf(leafId)
  if (!leaf || !leaf.agentMissing) return false
  delete leaf.agentMissing
  leaf.kind = 'shell'
  leaf.agentId = null
  leaf.agentCommand = null
  leaf.accent = null
  leaf.sessionId = null
  if (!leaf.titleSet) leaf.title = remoteHostLabel(leaf.remoteHostId)
  if (pendingMessages[leafId]) {
    for (const item of pendingMessages[leafId]) failDelivery(item)
    delete pendingMessages[leafId]
  }
  return true
}
let offMissingAgentExit = null
onMounted(() => {
  if (window.shellApi.onExit)
    offMissingAgentExit = window.shellApi.onExit((e) => {
      if (!e) return
      missingAgentInstallExit(e.id, e.exitCode)
      hostUpdateExit(e.id, e.exitCode)
    })
})
onBeforeUnmount(() => offMissingAgentExit && offMissingAgentExit())
onMounted(() => {
  const api = window.shellApi.remoteAgents
  if (api && api.onStatus) offRemoteAgents = api.onStatus(onRemoteAgentsStatus)
  if (api && api.onToolsMissing) offRemoteToolsMissing = api.onToolsMissing(onRemoteToolsMissing)
})
onBeforeUnmount(() => {
  if (offRemoteAgents) offRemoteAgents()
  if (offRemoteToolsMissing) offRemoteToolsMissing()
})
// The terminal host could not give a pane's agent its tools on the host (its
// socket or environment there): the pane's note. It may come before the
// pane exists (its terminal still being created): looked for again a few
// times.
let offRemoteToolsMissing = null
function onRemoteToolsMissing(msg, tries = 0) {
  if (!msg || typeof msg.id !== 'string') return
  const leaf = findLeaf(msg.id)
  if (leaf && leaf.remoteHostId && !leaf.notConnected) {
    noteRemoteToolsMissing(leaf, { host: typeof msg.host === 'string' ? msg.host : '', reason: typeof msg.reason === 'string' ? msg.reason : '' })
    return
  }
  if (tries < 10) setTimeout(() => onRemoteToolsMissing(msg, tries + 1), 1000)
}
// One pass at a time: asked again during one (the window's focus going back
// and forth), one more follows it.
let branchesRunning = false
let branchesAgain = false
async function refreshBranches() {
  if (branchesRunning) {
    branchesAgain = true
    return
  }
  branchesRunning = true
  try {
    do {
      branchesAgain = false
      await readBranches()
    } while (branchesAgain)
  } finally {
    branchesRunning = false
  }
}
async function readBranches() {
  const cwds = [...new Set(workspaces.value.map((w) => w.cwd).filter(Boolean))]
  const remotes = [...new Set(workspaces.value.filter((w) => w.remote).map(gitKeyOf).filter(Boolean))]
  // A group's repositories too (each one's copies, for the usage statistics).
  const repos = workspaces.value.flatMap((w) =>
    !w.remote && w.group && Array.isArray(w.group.repos) ? w.group.repos.map((r) => r && r.path).filter((p) => typeof p === 'string' && p) : []
  )
  projectWorktrees.refresh([...new Set([...cwds, ...repos]), ...remotes])
  for (const key of Object.keys(wsBranches)) if (isRemotePath(key) && !remotes.includes(key)) delete wsBranches[key]
  if (!window.shellApi.gitInfo) return
  for (const cwd of cwds) {
    try {
      const info = await window.shellApi.gitInfo(cwd)
      const branch = info && info.isRepo && info.branch && info.branch !== 'HEAD' ? info.branch : ''
      if (wsBranches[cwd] !== branch) wsBranches[cwd] = branch
    } catch {
      // next time
    }
  }
}
// Not while the layout is restored: each project coming back changed the list
// and read every project's branch again (78 reads for 12 projects, three git
// runs each, while the terminals were re-attached). Once restored, one pass.
watch(
  () => (layoutReady.value ? workspaces.value.map((w) => gitKeyOf(w) || '').join('|') : null),
  (key) => key !== null && refreshBranches(),
  { immediate: true }
)
function onWindowFocusBranches() {
  refreshBranches()
}
window.addEventListener('focus', onWindowFocusBranches)
onBeforeUnmount(() => window.removeEventListener('focus', onWindowFocusBranches))

// When you were last in each pane (Orca's "Recent" order).
const paneActivityAt = reactive({})
watch(
  () => activeId.value,
  (id) => {
    if (id) paneActivityAt[id] = Date.now()
  },
  { immediate: true }
)

// A Live Share host's pane in its guest's sidebar and Dashboard: what the
// host's header shows of it (liveShareWindow.js paneAgent), never this
// computer's state of it. Its team is the host's (by name: its id means
// nothing here), its task copy by branch; nothing here can sleep it.
function hostPaneRow(h) {
  const agent = h.kind === 'agent' || h.kind === 'chat'
  return {
    kind: agent ? h.kind : 'shell',
    agentId: h.agentId || null,
    state: agent ? h.state || 'ready' : 'ready',
    sleeping: !!h.sleeping,
    ...(h.kind === 'chat' ? { chatStatus: null, model: null, effort: null, headerModel: h.model || null } : {}),
    attention: !!h.attention,
    reset: h.reset || '',
    held: false,
    typingHold: false,
    teamUnread: 0,
    toolsDown: false,
    team: null,
    teamName: h.team ? h.team.name : null,
    lead: !!(h.team && h.team.lead),
    workerOf: null,
    task: agent ? h.task || null : null,
    track: null,
    pid: null,
    copyBranch: h.copy ? h.copy.branch : '',
    since: h.since || 0,
    sessionId: null,
    liveShare: true
  }
}
// The same panes the other way round: a shared project's panes as this
// computer's headers show them, for its guests (liveShareWindow.js
// paneAgents; main keeps where each agent's conversation is, and sends
// guests the rest).
function liveSharePaneRows(wsId) {
  const p = sidebarProjects.value.find((x) => x.id === wsId)
  if (!p) return []
  const home = workspaces.value.find((w) => w.id === wsId)
  const local = !!home && !home.remote
  return p.panes
    .filter((x) => !x.liveShare)
    .map((x) => {
      const agent = x.kind === 'agent' || x.kind === 'chat'
      const team = x.team ? teamById(x.team) : null
      return {
        id: x.id,
        kind: agent ? x.kind : 'shell',
        agentId: x.agentId,
        model: agent ? x.headerModel || paneModels[x.id] || '' : '',
        // Host-only, for guests' agents rules: the ids its model is known by
        // (each source that says it), and its shell's process on this
        // computer (main looks at what really runs under it).
        modelIds: x.kind === 'chat' ? (x.model ? [x.model] : []) : agent ? paneModelIds[x.id] || [] : [],
        pid: x.kind === 'agent' && Number.isInteger(x.pid) ? x.pid : null,
        local: local && !/wsl/i.test(x.shellId || ''),
        state: agent ? x.state : null,
        sleeping: !!x.sleeping,
        since: x.since || 0,
        task: x.task || '',
        attention: !!x.attention,
        reset: x.reset || '',
        team: team ? { name: team.name || '', lead: !!x.lead } : null,
        copy: x.copyPath ? { branch: x.copyBranch || '' } : null,
        children: x.kind === 'agent' && x.sessionId && listsChildren(x.agentId) ? { agent: x.agentId, sessionId: x.sessionId, ...(x.accountId !== undefined ? { accountId: x.accountId } : {}), ...(x.remoteHostId ? { remoteHostId: x.remoteHostId } : {}) } : null
      }
    })
}
const sidebarProjects = stableComputed(() =>
  workspaces.value.map((w) => {
    const panes = []
    forEachLeaf(w.tree, (leaf) => {
      // A chat agent is listed like any agent (no terminal: no process, no ports).
      if (hasNoTerminal(leaf) && leaf.kind !== 'chat') return
      const chat = leaf.kind === 'chat'
      const task = taskOfPane(leaf.id)
      const tracked = trackedState[leaf.id]
      // A Live Share host's pane: the host's own view of it.
      const host = leaf.backend === 'liveshare' ? liveShare.paneAgent(leaf.id) : null
      panes.push({
        id: leaf.id,
        num: leaf.num || 0, paneName: leaf.paneName, agentLabel: programLabel(leaf),
        kind: leaf.kind || 'shell',
        title: leaf.paneName || leaf.title || leaf.shellName || t('app.pane.terminal', 'Terminal'),
        agentId: leaf.agentId || null,
        shellId: leaf.shellId || null,
        accent: leaf.accent || null,
        state: chat ? chatPaneState(leaf) : paneState(leaf),
        sleeping: chat ? (chatStatus[leaf.id] || leaf.liveStatus) === 'asleep' : !!leaf.sleeping,
        ...(chat ? { chatStatus: chatStatus[leaf.id] || leaf.liveStatus || null, model: leaf.model || null, effort: leaf.effort || leaf.shownEffort || null, headerModel: leaf.headerModel || null } : {}),
        attention: !!attention[leaf.id],
        reset: limits[leaf.id] ? limitClock(limits[leaf.id]) : '',
        held: !!pendingMessages[leaf.id],
        typingHold: !!pendingMessages[leaf.id] && !!userDraft[leaf.id],
        teamUnread: teamUnread[leaf.id] || 0,
        toolsDown: !!toolsDown[leaf.id],
        team: leaf.team || null,
        lead: !!(leaf.team && teamById(leaf.team)?.leadId === leaf.id),
        // A worker of a coordinator (orchestration): linked to it.
        workerOf: workerOfRow(leaf),
        task: isAgentLeaf(leaf) ? task?.title || null : null,
        track: isAgentLeaf(leaf) ? trackOf(leaf.id) : null,
        pid: Number.isInteger(leaf.pid) ? leaf.pid : null,
        copyPath: leaf.worktree && leaf.worktree.path ? leaf.worktree.path : null,
        copyBranch: leaf.worktree ? leaf.worktree.branch || '' : '',
        // Asleep: since it was put to sleep (kept across restarts), not since
        // its last state, whose clock starts again with each Tessel start.
        since: leaf.sleeping && Number.isFinite(leaf.sleeping.at) ? leaf.sleeping.at : tracked && tracked.since ? tracked.since : 0,
        activityAt: paneActivityAt[leaf.id] || 0,
        isActive: leaf.id === w.activeId,
        focused: w.id === currentWsId.value && leaf.id === activeId.value,
        sessionId: leaf.sessionId || null,
        // An agent on an SSH host (its conversation file is there).
        remoteHostId: leaf.remoteHostId || null,
        ...(leaf.accountId !== undefined ? { accountId: leaf.accountId } : {}),
        ...(host ? hostPaneRow(host) : {})
      })
    })
    const copies = boardTasks
      .filter((t) => t.wsId === w.id && t.worktree && t.worktree.path && !t.mergedAt)
      .map((t) => ({ path: t.worktree.path, branch: t.worktree.branch || '', title: t.title, taskId: t.id }))
    return {
      id: w.id,
      name: w.name,
      cwd: w.cwd || null,
      branch: (gitKeyOf(w) && wsBranches[gitKeyOf(w)]) || '',
      panes,
      copies,
      worktrees: (gitKeyOf(w) && wsWorktrees[gitKeyOf(w)]) || [],
      // Its folder's Markdown files line (not a Live Share host's project).
      docsRoot: liveShare.isGuestWs(w) ? null : gitKeyOf(w) || null,
      ...(w.remote ? { remote: { host: remoteHostLabel(w.remote.hostId), path: w.remote.path, ...remoteHostWho(w.remote.hostId) } } : {}),
      ...(w.group ? { repoCount: w.group.repos.length } : {}),
      // Live Share: the project you share ('host', with who is connected
      // there), or the host's in their session ('guest'); nothing on a
      // project that is not shared.
      ...(liveShare.isGuestWs(w)
        ? { live: 'guest' }
        : liveHostOn.value && liveShare.isShared(w.id)
          ? { live: 'host', liveGuests: guestsIn(liveShare.state.host, w.id).map((g) => ({ id: g.id, name: personName(g) })) }
          : {})
    }
  })
)

// The Conversations tab's memory of each terminal agent's conversations while
// Tessel runs (an earlier one of its pane, a pane closed since): noted as
// they change (src/renderer/src/paneSessionTrail.js). Watched once mounted:
// the panes' list reads state set up further down.
onMounted(() =>
  watch(
    () =>
      sidebarProjects.value
        .map((p) => p.panes.map((x) => (x.kind === 'agent' && x.sessionId ? `${p.id}:${x.id}:${x.agentId}:${x.sessionId}:${x.title}:${x.remoteHostId || ''}:${x.accountId ?? ''}` : '')).join(',')) // i18n-ignore
        .join('|'),
    () => notePanes(sidebarProjects.value),
    { immediate: true }
  )
)
// The SSH host each pane works on, kept after it closes (paneHosts.js): a
// message's file links open on a host only when it is the one seen here.
function allLeaves() {
  const out = []
  for (const ws of workspaces.value) forEachLeaf(ws.tree, (l) => out.push(l))
  return out
}
onMounted(() =>
  watch(
    () =>
      allLeaves()
        .map((l) => (l.remoteHostId || isRemotePath(l.cwd) ? `${l.id}:${l.remoteHostId || ''}:${l.remotePath || ''}:${l.cwd || ''}` : ''))
        .join('|'),
    () => notePaneHosts(allLeaves()),
    { immediate: true }
  )
)

// Live ports of each workspace (Orca's scanner: every 30 s while visible).
const portScanner = createPortScanner({ getProbes: () => portProbes(sidebarProjects.value) })
const probeSignature = computed(() =>
  portProbes(sidebarProjects.value)
    .map((p) => `${p.id}:${p.pids.join(',')}`)
    .join('|')
)
onMounted(() => portScanner.start(() => probeSignature.value))
// Tessel's shortcuts pressed while a browser page has the keyboard: the page
// would keep them, the main process sends them here (browserGuest.js).
let offBrowserKeys = null
onMounted(() => {
  const api = window.shellApi.browser
  if (!api || !api.onShortcut) return
  offBrowserKeys = api.onShortcut((e) => {
    if (!e || e.action !== 'app' || typeof e.key !== 'string') return
    onKey({ key: e.key, code: typeof e.code === 'string' ? e.code : '', ctrlKey: !!e.ctrl, shiftKey: !!e.shift, altKey: false, metaKey: false, target: document.body, preventDefault() {}, stopPropagation() {} })
  })
})
onBeforeUnmount(() => offBrowserKeys && offBrowserKeys())
onBeforeUnmount(() => portScanner.stop())

function cardByKey(key) {
  for (const p of sidebarProjects.value) {
    const card = buildProjectCards(p).find((c) => c.key === key)
    if (card) return card
  }
  return null
}

// A port's Open: its page in Tessel's browser (the system browser when no
// project is open).
function openPort(port) {
  const url = browserUrlForPort(port)
  if (currentWs.value) openInBrowser({ url })
  else openExternalUrl(url)
}
// The active ports for a browser pane's Ports menu: the current project's
// first, then the others', then the rest of this computer's.
function browserPorts() {
  const out = []
  const seen = new Set()
  const push = (port, label) => {
    const url = browserUrlForPort(port)
    if (seen.has(url)) return
    seen.add(url)
    out.push({ id: port.id || url, url, port: port.port, processName: port.processName || '', label })
  }
  const cur = currentWsId.value
  const projects = [...sidebarProjects.value].sort((a, b) => (b.id === cur) - (a.id === cur))
  for (const p of projects) {
    for (const card of buildProjectCards(p)) for (const port of portScanner.state.byCard[card.key] || []) push(port, `${p.name} / ${card.title}`)
  }
  for (const port of portScanner.state.external || []) push(port, '')
  return out
}
function copyPort(port) {
  const address = addressForPort(port)
  if (window.shellApi.writeClipboard) window.shellApi.writeClipboard(address)
  showToast(t('app.toast.copiedValue', 'Copied {{value}}', { value: address }))
}
async function stopPort(port) {
  const res = await portScanner.kill(port)
  if (res && res.ok) showToast(res.alreadyExited ? t('app.port.alreadyExited', 'The process on {{port}} had already exited', { port: port.port }) : t('app.port.stopped', 'Stopped process on {{port}}', { port: port.port }))
  else showToast((res && res.reason) || t('app.port.stopFailed', 'Failed to stop the process.'), { kind: 'error' })
}

// A workspace card with no pane (a task copy whose agent was closed, or the
// project folder): a terminal opens there.
async function openCard({ wsId, path, isMain }) {
  const ws = wsById(wsId)
  if (!ws) return
  selectWorkspace(ws.id)
  // The first pane of an empty project. Something opened there while it
  // started: next to it. The project closed: its terminal goes too.
  const placeFirst = (leaf) => {
    if (!leaf) return
    if (wsById(wsId) !== ws) {
      window.shellApi.killPty(leaf.id)
      return
    }
    ws.tree = ws.tree ? reactive({ type: 'split', id: newId('split'), dir: 'row', sizes: [50, 50], children: [ws.tree, leaf] }) : leaf
    showActive(ws, leaf.id)
  }
  // One of a remote project's other branches (a worktree on its host): a
  // terminal on that host, in that folder.
  if (ws.remote && !isMain) {
    const at = parseRemotePath(path)
    if (!at || at.hostId !== ws.remote.hostId) return
    const opts = { remoteHostId: ws.remote.hostId, remotePath: at.path }
    if (!ws.tree) {
      placeFirst(await createLeaf(selectedShell.value, null, null, null, opts))
      return
    }
    await splitLeaf(ws.activeId || largestLeaf(ws.tree).id, 'row', null, selectedShell.value, null, { ...opts, group: shownPaneGroup(ws) })
    return
  }
  const task = !isMain ? boardTasks.find((t) => t.wsId === ws.id && t.worktree && t.worktree.path === path) : null
  // One of the project's other branches (a git worktree with no task): its
  // pane is in that copy, so it gets its card like any copy with panes.
  const listed = !isMain && !task && ws.cwd ? (wsWorktrees[ws.cwd] || []).find((x) => samePath(x.path, path)) : null
  const worktree = task
    ? { path: task.worktree.path, branch: task.worktree.branch }
    : listed
      ? { path: listed.path, branch: listed.branch || '' }
      : null
  // The project folder's card of an empty project: its launcher (or what
  // "When a project opens" says).
  if (!ws.tree && isMain) {
    await seedNewWorkspace(ws)
    return
  }
  if (!ws.tree) {
    placeFirst(await createLeaf(selectedShell.value, null, isMain ? ws.cwd : path, worktree, isMain ? wsLeafOpts(ws) : {}))
    return
  }
  await splitLeaf(ws.activeId || largestLeaf(ws.tree).id, 'row', null, selectedShell.value, worktree, { group: shownPaneGroup(ws), ...(isMain ? {} : { cwd: path }) })
}
function activateCardByKey(key) {
  const card = cardByKey(key)
  if (!card) return
  const target = cardTargetPane(card)
  if (target) focusPane(target)
  else openCard({ wsId: card.projectId, path: card.path, isMain: card.isMain })
}

function markPanesRead(ids) {
  for (const id of ids || []) {
    clearAttention(id)
    readForPane(id)
  }
}
function markPaneUnread(id) {
  if (findLeaf(id)) setAttention(id)
}
// "Sleep" from the sidebar: agents whose conversation can be resumed, and
// terminals on this computer, stop their terminal now (opening the pane
// resumes the agent, or starts a new shell in the same folder under what the
// old one showed). The pane you are in stays awake, unless it is the one pane
// asked for (its own menu): then it sleeps and stays asleep on screen until
// you leave it and come back, or press Wake (sleptWhileOpen).
const sleptWhileOpen = new Set()
function sleepPanes(ids) {
  const skipped = []
  let slept = 0
  let shells = 0
  for (const id of ids || []) {
    const leaf = findLeaf(id)
    const shell = !!leaf && (!leaf.kind || leaf.kind === 'shell')
    if (!leaf || (leaf.kind !== 'agent' && !shell) || leaf.sleeping || leaf.notConnected || leaf.agentMissing || restartingLeaves.has(id)) continue
    if (liveShare.isGuestLeaf(leaf)) continue
    const ws = wsOfLeaf(id)
    const here = !!ws && ws.id === currentWsId.value && id === activeId.value
    if (here && ids.length !== 1) {
      skipped.push(t('app.sleep.activePane', '{{pane}} (the pane you are in)', { pane: paneLabel(leaf) }))
      continue
    }
    // Woken, it starts a shell on this computer (wakeShell): not one on an SSH host.
    if (shell && leaf.remoteHostId) {
      skipped.push(t('app.sleep.remoteShell', '{{pane}} (a terminal on an SSH host)', { pane: paneLabel(leaf) }))
      continue
    }
    if (!shell && (!sessionKind({ id: leaf.agentId }) || !safeSessionId(leaf.sessionId))) {
      skipped.push(t('app.sleep.notResumable', '{{pane}} (its conversation cannot be resumed)', { pane: paneLabel(leaf) }))
      continue
    }
    if (shell) {
      // What it shows now, above the new shell it gets when woken.
      try {
        const pane = getPane(id)
        leaf.restoredText = pane && pane.screenText ? String(pane.screenText(200) || '').replace(/\r?\n/g, '\r\n') : ''
      } catch {
        leaf.restoredText = ''
      }
    }
    // On screen: the watch that wakes the pane you open leaves this one asleep.
    if (here) sleptWhileOpen.add(id)
    putToSleep(leaf, 'from the sidebar')
    slept++
    if (shell) shells++
  }
  if (skipped.length) showToast(t('app.sleep.staysAwake', 'Stays awake: {{list}}.', { list: skipped.join(', ') }), { timeout: 7000 })
  else if (slept && shells)
    showToast(
      slept === 1
        ? t('app.sleep.paneAsleepOne', '1 pane asleep. Open it to wake it.')
        : t('app.sleep.panesAsleep', '{{count}} panes asleep. Open one to wake it.', { count: slept })
    )
  else if (slept)
    showToast(
      slept === 1
        ? t('app.sleep.asleepOne', '1 agent asleep. Open a pane to wake it.')
        : t('app.sleep.asleep', '{{count}} agents asleep. Open a pane to wake it.', { count: slept })
    )
}
// A Markdown file of the sidebar: its project comes up, the file in its editor.
function openProjectDoc(wsId, file) {
  const ws = wsById(wsId)
  if (!ws || !file) return
  if (ws.id !== currentWsId.value) selectWorkspace(ws.id)
  openInTesselEditor({ file, ws })
}
function copyText(text) {
  if (!text) return
  if (window.shellApi.writeClipboard) window.shellApi.writeClipboard(text)
  showToast(t('app.toast.copiedValue', 'Copied {{value}}', { value: text }))
}
function revealFolder(path) {
  if (!path || !window.shellApi.explorer || !window.shellApi.explorer.reveal) return
  window.shellApi.explorer
    .reveal({ root: path, path })
    .then((res) => {
      if (res && res.ok === false) showToast(t('app.file.openFailedWhy', 'Could not open {{file}}: {{error}}', { file: path, error: res.error || t('app.common.notFound', 'not found') }), { kind: 'error' })
    })
    .catch(() => {})
}

// Every open agent's state, for the activity log and the Activity view.
// One subscription supplies the whole app. A slow initial snapshot must not
// overwrite an update already received while IPC was awaiting the response.
let agentStateRevision = 0
// A Claude account Anthropic suspended, as its agents say it: kept for the
// account, and said once (accountHold.js).
const followAccountHold = createAccountHold({
  findLeaf,
  mark: (accountId, report) => window.shellApi.accounts?.markHold?.(accountId, report)?.catch?.(() => {}),
  announce: (node, kind) => {
    const name = paneAccount('claude', node.accountId)?.name
    const pane = node.paneName || node.title || ''
    const text =
      kind === 'disabled'
        ? t('app.account.disabled', 'Anthropic disabled the organization of the Claude account of {{who}}: its agents cannot work. Contact its admin or Claude support.', { who: name || pane })
        : t('app.account.hold', 'Anthropic suspended the Claude account of {{who}}: its agents cannot work.', { who: name || pane })
    showToast(text, {
      kind: 'error',
      timeout: 20000,
      ...(kind === 'hold' ? { action: { label: t('app.account.holdDetails', 'See details or appeal'), run: () => openExternalUrl(RESTRICTED_URL) } } : {})
    })
  }
})
const offAgentState = window.shellApi.onAgentState?.((states) => {
  agentStateRevision++
  applyAgentStates(states)
  followAccountHold(states)
})
if (window.shellApi.agentStates) {
  const revision = agentStateRevision
  window.shellApi.agentStates().then((states) => {
    if (revision !== agentStateRevision) return
    applyAgentStates(states)
    followAccountHold(states)
  }).catch(() => {})
}
onBeforeUnmount(() => offAgentState?.())

// The agent-state detection rules: the built-in ones, or the user's
// agent-state-rules.json over them (main reads and watches the file). A file
// with an error is ignored: said once per error (Settings > Agents says it too).
let agentRulesRevision = 0
let agentRulesWarned = ''
function useAgentRules(payload) {
  const status = applyAgentStateRules(payload)
  if (status.state !== 'invalid') agentRulesWarned = ''
  else if (agentRulesReason(t) !== agentRulesWarned) {
    agentRulesWarned = agentRulesReason(t)
    showToast(t('app.agentRules.invalid', 'Agent detection rules file ignored ({{reason}}): the built-in rules stay in use.', { reason: agentRulesWarned }), { kind: 'error', timeout: 10000 })
  }
}
const offAgentRules = window.shellApi.agentRules?.onChanged((payload) => {
  agentRulesRevision++
  useAgentRules(payload)
})
if (window.shellApi.agentRules) {
  const revision = agentRulesRevision
  window.shellApi.agentRules.get().then((payload) => {
    if (revision === agentRulesRevision) useAgentRules(payload)
  }).catch(() => {})
}
onBeforeUnmount(() => offAgentRules?.())
const agentStates = computed(() => {
  const out = {}
  for (const ws of workspaces.value) {
    forEachLeaf(ws.tree, (leaf) => {
      if (!isAgentLeaf(leaf)) return
      addAgentState(out, leaf, ws.id)
    })
  }
  return out
})
function addAgentState(out, leaf, wsId) {
  const managed = managedAgentStatus(leaf)
  const observed = managed ? getAgentState(leaf.id, leaf.agentLaunchToken) : null
  let state = observed?.state || (managed ? 'unknown' : 'idle')
  if (leaf.sleeping) state = 'sleeping'
  else if (approvals[leaf.id]) state = 'approval'
  else if (limits[leaf.id]) state = 'limited'
  else if (agentStatus[leaf.id] === 'busy') state = 'working'
  out[leaf.id] = {
    state,
    ...(observed ? { source: observed.source, confirmed: observed.confirmed, since: observed.since } : {}),
    title: leaf.paneName || leaf.title || t('app.pane.agent', 'Agent'),
    agentId: leaf.agentId || null,
    reset: limits[leaf.id] ? limitClock(limits[leaf.id]) : '',
    wsId,
    teamId: leaf.team || null
  }
}

// --- Agent tracking -----------------------------------------------------------
// For each agent: its state and since when (trackedState), its task, and
// whether it looks stuck (src/shared/tracking.js). A clock ticks every 20 s;
// time the computer slept is not counted as observed time.
const trackedState = reactive({}) // leafId -> { state, since, sinceStart }
const appStartedAt = Date.now()

// After a restart or reload, a pane found in the state the saved log last
// recorded for it takes that state's real start back (an approval waiting
// 9 min before the reload still shows 9 min), also when the state is only
// detected a little after startup (an approval prompt shows once its
// terminal redraws). Each logged state keeps its real start in its event
// (`since`), so this holds across any number of reloads. When it cannot be
// restored, a time that began before startup shows as a minimum ("+").
const RESTORE_WINDOW_MS = 60000
let activityLoaded = false
const lastStateEvent = {} // leafId -> the logged event of its current state

// Each pane's last state logged before startup, found in one pass over the
// plain log (not one pass through Vue's proxies per pane: with 20000 events
// and a dozen agents that froze startup). Events logged since have later
// times, so the index only changes when old events leave the log.
let savedStates = null
let savedStatesTrim = -1
function savedStateBefore(id) {
  if (!savedStates || savedStatesTrim !== activityTrimCount()) {
    savedStates = new Map()
    savedStatesTrim = activityTrimCount()
    for (const e of toRaw(activity)) {
      if (e.type !== 'agent.state' || !(e.t < appStartedAt)) continue
      const last = savedStates.get(e.paneId)
      if (!last || e.t > last.t) savedStates.set(e.paneId, e)
    }
  }
  return savedStates.get(id) || null
}

// The saved start is taken back once per pane at most, and never after the
// pane has been seen working in this session: from then on its states are
// new episodes, timed from when they are seen.
const restoreDone = {} // leafId -> true

function restoreSince(id) {
  const t = trackedState[id]
  if (!t || !activityLoaded || restoreDone[id]) return
  const prev = savedStateBefore(id)
  if (prev && prev.state === t.state) {
    restoreDone[id] = true
    t.since = prev.since || prev.t
    t.sinceStart = false
    if (lastStateEvent[id]) {
      lastStateEvent[id].since = t.since
      activityChanged(lastStateEvent[id])
    }
  }
}

function hydrateTracking() {
  activityLoaded = true
  for (const id of Object.keys(trackedState)) restoreSince(id)
}
const clock = ref(Date.now())
let lastTick = Date.now()
const clockTimer = setInterval(() => {
  const now = Date.now()
  const slept = now - lastTick - 20000
  if (slept > 60000) {
    const moved = []
    for (const [id, t] of Object.entries(trackedState)) {
      t.since += slept
      if (lastStateEvent[id]) {
        lastStateEvent[id].since = t.since
        moved.push(lastStateEvent[id])
      }
    }
    activityChanged(...moved)
    // The time on a task does not grow while asleep either.
    for (const t of boardTasks) if (t.column === 'doing' && t.doingSince) t.doingSince += slept
  }
  lastTick = now
  clock.value = now
}, 20000)
onBeforeUnmount(() => clearInterval(clockTimer))

function trackOf(leafId) {
  const tracked = trackedState[leafId]
  if (!tracked) return null
  const info = agentStates.value[leafId]
  // Waiting for its running sub-agents is not being quiet.
  const state = childrenRunning[leafId] && (tracked.state === 'idle' || tracked.state === 'unknown') ? 'working' : tracked.state
  return trackAgent(
    {
      state,
      since: tracked.since,
      sinceStart: tracked.sinceStart,
      reset: info ? info.reset : '',
      // Its last turn completed normally (hooks saw it answer, not an error
      // or an interruption): idle then means it waits for you.
      answered: !!(info && info.state === 'idle' && info.reason === 'ready' && info.turnCompletedAt)
    },
    taskOfPane(leafId),
    clock.value,
    t
  )
}

// One notice per episode when an agent needs you (level 'alert'); a new
// episode starts once it has recovered.
const alertedAgents = new Set()
const agentAlerts = computed(() => {
  const out = []
  forEachWsLeaf((leaf) => {
    if (!isAgentLeaf(leaf)) return
    const t = trackOf(leaf.id)
    if (t && t.level === 'alert')
      out.push({ id: leaf.id, key: `${leaf.id}:${t.kind}:${t.taskId}`, title: paneLabel(leaf), reason: t.reason })
  })
  return out
})
watch(agentAlerts, (list) => {
  const now = new Set(list.map((a) => a.key))
  for (const key of [...alertedAgents]) if (!now.has(key)) alertedAgents.delete(key)
  for (const a of list) {
    if (alertedAgents.has(a.key)) continue
    alertedAgents.add(a.key)
    inboxNote('alert', t('app.notify.needsYou', '{{name}} needs you', { name: a.title }), a.reason, a.id)
    showToast(t('app.notify.reason', '{{name}}: {{reason}}', { name: a.title, reason: a.reason }), { kind: 'attention', timeout: 12000, action: { label: t('app.common.show', 'Show'), run: () => focusPane(a.id) } })
  }
})

// Log state changes. A burst of work shorter than 3 s (typing echoes, a
// redraw) is not logged, so the log shows real stretches of work.
const loggedState = {}
const workingTimers = {}
function logState(id, info, state) {
  if (loggedState[id] === state) return
  loggedState[id] = state
  // The tracking clock follows logged states only, so a short burst (a
  // pasted message echoing, a redraw) does not restart it.
  // Seen working: whatever it does next is observed from the start.
  if (state === 'working' || info?.confirmed) restoreDone[id] = true
  const early = Date.now() - appStartedAt < RESTORE_WINDOW_MS && !restoreDone[id]
  if (state === 'closed') {
    delete trackedState[id]
    delete lastStateEvent[id]
  } else trackedState[id] = {
    state,
    since: info?.confirmed && Number.isFinite(info.since) ? info.since : Date.now(),
    sinceStart: early && !info?.confirmed
  }
  recordActivity({
    type: 'agent.state',
    paneId: id,
    agent: info ? { title: info.title, agentId: info.agentId } : null,
    state,
    reset: info && state === 'limited' ? info.reset : undefined,
    wsId: info ? info.wsId : null,
    teamId: info ? info.teamId : null,
    since: state === 'closed' ? undefined : trackedState[id].since
  })
  if (state !== 'closed') {
    lastStateEvent[id] = activity[activity.length - 1]
    if (early) restoreSince(id)
  }
}
watch(
  agentStates,
  (now, before = {}) => {
    for (const [id, info] of Object.entries(now)) {
      if (before[id] && before[id].state === info.state) continue
      clearTimeout(workingTimers[id])
      if (info.state === 'working' && loggedState[id] !== 'working' && !(info.confirmed && info.source === 'hook')) {
        workingTimers[id] = setTimeout(() => {
          if (agentStates.value[id]?.state === 'working') logState(id, agentStates.value[id], 'working')
        }, 3000)
      } else {
        logState(id, info, info.state)
      }
    }
    for (const id of Object.keys(before)) {
      if (!now[id]) {
        clearTimeout(workingTimers[id])
        logState(id, before[id], 'closed')
        delete loggedState[id]
      }
    }
  },
  { immediate: true }
)

// Automatic titles (Settings > Agents): Claude Code and Codex panes are named
// after their conversation. Looked for every 20 s until found, then every
// 5 min (a /rename changes it).
const titleCheckedAt = new Map()
async function refreshAutoTitles() {
  if (!settings.autoTitles || !window.shellApi.sessionTitle || document.visibilityState !== 'visible') return
  const now = Date.now()
  const due = []
  forEachWsLeaf((l) => {
    if (l.kind !== 'agent' || l.titleSet || !l.sessionId || !['claude', 'codex'].includes(l.agentId)) return
    const wait = l.autoTitle ? 5 * 60 * 1000 : 0
    if (now - (titleCheckedAt.get(l.id) || 0) >= wait) due.push(l)
  })
  for (const l of due) {
    titleCheckedAt.set(l.id, now)
    try {
      const t = await window.shellApi.sessionTitle({
        agent: l.agentId,
        sessionId: l.sessionId,
        ...(l.accountId !== undefined ? { accountId: l.accountId } : {})
      })
      if (typeof t === 'string' && t && t !== l.autoTitle) l.autoTitle = t.slice(0, 80)
    } catch {
      /* next time */
    }
  }
}
const autoTitleTimer = setInterval(refreshAutoTitles, 20 * 1000)
onBeforeUnmount(() => clearInterval(autoTitleTimer))

// Keep the computer awake (Settings > Agents): always, or while an agent works.
const wantAwake = computed(
  () =>
    settings.keepAwake === 'on' ||
    (settings.keepAwake === 'agents' && Object.values(agentStates.value).some((a) => a.state === 'working'))
)
watch(
  wantAwake,
  (on) => {
    if (window.shellApi.keepAwake) window.shellApi.keepAwake(on).catch(() => {})
  },
  { immediate: true }
)

// --- Activity view -------------------------------------------------------------
const activityOpen = ref(false)
const activityScope = ref('workspace') // 'workspace' | 'team:<id>' | 'all'

// What the Activity view can show: this workspace, one of its teams, or all.
// A scope's panes include agents closed since (found through the log).
const activityScopes = computed(() => {
  const ws = currentWs.value
  const out = []
  if (ws) {
    out.push({ value: 'workspace', label: t('app.notify.workspace', 'Workspace: {{name}}', { name: ws.name }), wsId: ws.id, teamId: null, notesDir: (!ws.liveShare && ws.cwd) || null })
  }
  // A Live Share project: the host's project and its teams, nothing of yours.
  if (ws && ws.liveShare) {
    const src = sideActivitySource.value
    for (const team of (src && src.teams) || []) out.push({ value: 'team:' + team.id, label: t('app.activity.team', 'Team: {{name}}', { name: team.name }), wsId: null, teamId: team.id, notesDir: null })
    return out
  }
  for (const team of teams.value) {
    const home = wsById(teamWsId(team.id)) || ws
    out.push({ value: 'team:' + team.id, label: t('app.activity.team', 'Team: {{name}}', { name: team.name }), wsId: null, teamId: team.id, notesDir: (home && home.cwd) || null })
  }
  out.push({ value: 'all', label: t('app.activity.all', 'All workspaces'), wsId: null, teamId: null, notesDir: (ws && ws.cwd) || null })
  return out
})

// A Live Share project: the host's activity of it (followed while the
// panel is open), only its own scope.
const activityEvents = computed(() => (activityOpen.value && sideActivitySource.value ? sideActivitySource.value.events : activity))
watch(
  () => (activityOpen.value && currentWs.value && currentWs.value.liveShare ? currentWs.value.liveShare.project : null),
  (project, before) => {
    if (before) liveShare.activitySource(before)?.follow(false)
    if (project) liveShare.activitySource(project)?.follow(true)
  }
)

function openActivity(scope = 'workspace') {
  closeMenus()
  activityScope.value = scope
  activityOpen.value = true
}

// --- Messages to agents ------------------------------------------------------------
// An agent showing an approval prompt: typing into it could answer it, so a
// message waits until the prompt is gone.
function awaitingApproval(leafId) {
  const pane = getPane(leafId)
  return !!(pane && pane.screenText && detectApproval(pane.screenText(20), findLeaf(leafId)?.agentId))
}

// Messages waiting for an agent to be free: leafId -> [text].
const pendingMessages = reactive({})
// Panes a message is being pasted into and confirmed right now.
const delivering = new Set()
// Team mail for terminal agents: a pointer typed when the agent is idle
// (src/renderer/src/teamDelivery.js): text, then Enter apart, one flight per
// pane, a watermark, a bounded retry. The rules of when it may type are
// pointerBlocked's (near typeWake).
const teamUnreadIds = {} // leafId -> ids of its unread team messages (as far as the poll lists them)
const teamPointer = createTeamDelivery({
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h),
  unread: (id) => ({ count: teamUnread[id] || 0, ids: teamUnreadIds[id] || null }),
  blocked: (id, { phase, ownPointer } = {}) => pointerBlocked(id, ownPointer) || (phase === 'write' && relayPointer.state(id)?.flying ? 'a relayed message pointer is being typed there' : ''),
  userTypedSince: (id, at) => (lastUserKey[id] || 0) > at,
  getPane: (id) => {
    const leaf = findLeaf(id)
    return leaf && !leaf.sleeping && !leaf.notConnected ? getPane(id) || null : null
  },
  inputEmpty: (id) => (findLeaf(id)?.agentId === 'codex' ? inputShownEmpty(id) : null),
  // Cursor Agent keeps typed text as an editable prompt: Enter stays the user's.
  noSubmit: (id) => findLeaf(id)?.agentId === 'cursor',
  generation: (id) => {
    const leaf = findLeaf(id)
    return leaf ? `${leaf.gen || 0}:${leaf.agentLaunchToken || ''}` : null
  },
  label: (id) => {
    const leaf = findLeaf(id)
    return `${leaf ? paneLabel(leaf) : 'pane'} (${id})`
  },
  log: (level, text) => {
    if (window.shellApi.log) window.shellApi.log(level, `team delivery: ${text}`)
  },
  onPointed: (id) => {
    const w = wakeState[id]
    if (w) {
      w.woken = true
      w.wokenAt = Date.now()
    }
  }
})
onBeforeUnmount(() => teamPointer.dispose())
// Messages from agents of other projects (src/main/agentRelay.js): the same
// pointer rules, its own text. A solo agent has no team poll to wake it: the
// waiting ones are tried every few seconds.
const relayUnread = Object.create(null) // leafId -> { count, ids, senders }
const relayChatPointed = Object.create(null) // chat leafId -> Set of message ids it was told about
const relayPointer = createTeamDelivery({
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h),
  unread: (id) => relayUnread[id] || { count: 0, ids: null },
  // Team mail goes first, but only for a new pointer: Enter on one already typed
  // always goes, or each would wait for the other. Not when the team's pointer gave up.
  userTypedSince: (id, at) => (lastUserKey[id] || 0) > at,
  blocked: (id, { phase, retry, ownPointer } = {}) => {
    const why = pointerBlocked(id, ownPointer)
    if (why) return why
    if (settings.agentTerminal === false) return 'terminal tools are off in Settings (project_inbox would be refused)'
    const team = teamPointer.state(id)
    if (phase === 'write' && (team?.flying || (!retry && teamUnread[id] && !team?.gaveUp))) return 'team messages go first'
    return ''
  },
  getPane: (id) => {
    const leaf = findLeaf(id)
    return leaf && !leaf.sleeping && !leaf.notConnected ? getPane(id) || null : null
  },
  inputEmpty: (id) => (findLeaf(id)?.agentId === 'codex' ? inputShownEmpty(id) : null),
  noSubmit: (id) => findLeaf(id)?.agentId === 'cursor',
  generation: (id) => {
    const leaf = findLeaf(id)
    return leaf ? `${leaf.gen || 0}:${leaf.agentLaunchToken || ''}` : null
  },
  label: (id) => {
    const leaf = findLeaf(id)
    return `${leaf ? paneLabel(leaf) : 'pane'} (${id})`
  },
  log: (level, text) => {
    if (window.shellApi.log) window.shellApi.log(level, `relay delivery: ${text}`)
  },
  pointerText: (id) => relayPointerText(relayUnread[id]?.senders, relayUnread[id]?.count)
})
function onRelayUnread(ev) {
  if (!ev || typeof ev.paneId !== 'string') return
  if (ev.count > 0) relayUnread[ev.paneId] = { count: ev.count, ids: Array.isArray(ev.ids) ? ev.ids : null, senders: ev.senders }
  else delete relayUnread[ev.paneId]
  // What the agents say to each other stays in sight of the user (the activity
  // log), never of a Live Share guest (scope 'relay': projectActivity skips it).
  if (ev.message) logMessage(ev.paneId, 'sent', ev.message.text, { source: 'agent', from: ev.message.fromName, scope: 'relay' })
  pointRelay(ev.paneId)
}
// A pane not there yet (still being restored) is tried again by the timer.
function pointRelay(id) {
  const leaf = findLeaf(id)
  if (!leaf) return
  if (leaf.kind === 'chat') return pointRelayChat(id)
  relayPointer.notify(id)
}
// A chat takes a pointer as a message of its own, once for what is new.
function pointRelayChat(id) {
  const u = relayUnread[id]
  if (!u) {
    delete relayChatPointed[id]
    return
  }
  const api = window.shellApi.chat
  if (!settings.teamWakeUps || settings.agentTerminal === false || !api || !api.sendTeam) return
  const seen = relayChatPointed[id] || (relayChatPointed[id] = new Set())
  const ids = u.ids || []
  if (!ids.some((m) => !seen.has(m))) return
  Promise.resolve(api.sendTeam({ paneId: id, messages: [{ id: newId('msg'), from: 'Tessel', text: relayPointerText(u.senders, u.count) }] }))
    .then((r) => {
      if (r && r.ok !== false) for (const m of ids) seen.add(m)
    })
    .catch(() => {})
}
const relayTimer = setInterval(() => {
  for (const id of Object.keys(relayUnread)) pointRelay(id)
}, 5000)
onBeforeUnmount(() => {
  clearInterval(relayTimer)
  relayPointer.dispose()
})

// Ask the user what happened to an unconfirmed message, then go on.
// The question about an unconfirmed message: Enter pressed and not seen
// taken, or never pressed (an image that did not attach, the user's keys or
// an approval came first).
function unsentText(item, who) {
  const message = `${item.text.slice(0, 160)}${item.text.length > 160 ? '…' : ''}`
  if (item.stoppedBefore === 'image')
    return t('app.unsent.imageText', 'Tessel pasted a message with images into the input box of {{who}}, but an image did not show there as [Image #N], so Enter was not pressed: "{{message}}". Look at its input box. To send it as it is there, press Enter in the terminal yourself, then choose "It was sent". To start over, clear its input box first, then choose "Send again".', { who, message })
  if (item.stoppedBefore === 'noEnter')
    return t('app.unsent.noEnterText', 'Tessel pasted a message into the input box of {{who}} but did not press Enter (keys were typed there, or it asked for approval meanwhile): "{{message}}". Look at its input box. If the message is still there, press Enter in the terminal yourself, then choose "It was sent". To start over, clear its input box first, then choose "Send again".', { who, message })
  return t('app.unsent.text', 'Tessel pasted a message and pressed Enter, but {{who}} did not visibly take it: "{{message}}". Look at its input box. If the message is still there, press Enter in the terminal yourself, then choose "It was sent". If it is gone and was not received, choose "Send again".', { who, message })
}

async function resolveUnsent(id) {
  const u = unsent[id]
  if (!u) return
  focusPane(id)
  const leaf = findLeaf(id)
  const who = leaf ? leaf.paneName || leaf.title : t('app.unsent.theAgent', 'the agent')
  const answer = await askConfirm({
    title: t('app.unsent.title', 'Did {{who}} get the message?', { who }),
    text: unsentText(u.item, who),
    confirmLabel: t('app.unsent.wasSent', 'It was sent'),
    altLabel: t('app.unsent.sendAgain', 'Send again')
  })
  if (!unsent[id] || unsent[id] !== u) return
  const meta = u.item.meta || {}
  if (answer === true) {
    if (!(await unsentWasSent(id, u))) {
      showToast(t('app.unsent.recordFailed', 'Tessel could not record that. Try again.'), { kind: 'error' })
      return
    }
  } else if (answer === 'alt') {
    // A channel message is released on disk and delivered again by the
    // channel; anything else is queued again here.
    const handled = meta.onRetry ? await meta.onRetry() : false
    if (handled === null) {
      showToast(t('app.unsent.recordFailed', 'Tessel could not record that. Try again.'), { kind: 'error' })
      return
    }
    if (unsent[id] === u) delete unsent[id]
    if (!handled) requeueDelivery(id, u.item)
  } else return
  flushPending()
}
let pendingTimer = null

// meta: { source: 'you' | 'tessel', scope: 'team' | 'workspace' | 'notes' |
// 'team-change', teamId } for the activity log.
function deliverToAgent(leafId, text, meta = {}) {
  // Sent by you: what the agent asks next comes from you (Live Share: guestWhoWroteLast).
  if (meta.source === 'you' || (meta.source === 'user' && meta.scope !== 'wake')) shellEnterAt[leafId] = Date.now()
  // A chat agent: nothing is typed; the main process gives it a turn.
  if (findLeaf(leafId)?.kind === 'chat') return deliverToChat(leafId, text, meta)
  const item = { text, meta, held: false }
  if (!pendingMessages[leafId]) pendingMessages[leafId] = []
  pendingMessages[leafId].push(item)
  flushPending()
  const queued = !!pendingMessages[leafId]?.includes(item)
  item.held = queued
  logMessage(leafId, queued ? 'held' : 'sent', text, meta)
  // Held behind a message not confirmed yet: said, with the way to resolve it.
  if (queued && unsent[leafId] && Date.now() - (unsent[leafId].heldToldAt || 0) > 15000) {
    unsent[leafId].heldToldAt = Date.now()
    const leaf = findLeaf(leafId)
    showToast(t('app.unsent.held', 'Waiting to send to {{name}}: first say whether its previous message was received.', { name: leaf ? leaf.paneName || leaf.title : t('app.unsent.theAgent', 'the agent') }), {
      kind: 'attention',
      timeout: 15000,
      action: { label: t('app.unsent.check', 'Check'), run: () => resolveUnsent(leafId) }
    })
  }
  return item
}

// A pane joined (teamId) or left (null) a team.
function logMembership(leaf, teamId) {
  if (!leaf || !isAgentLeaf(leaf)) return
  recordActivity({
    type: 'agent.team',
    paneId: leaf.id,
    agent: agentInfo(leaf),
    teamId: teamId || null,
    wsId: wsOfLeaf(leaf.id)?.id || null
  })
}

// The workspace a team works in (its first member's).
function teamWsId(teamId) {
  const m = teamMembers(teamId)[0]
  return (m && wsOfLeaf(m.id)?.id) || currentWsId.value || null
}

function agentInfo(leaf) {
  return leaf ? { title: leaf.paneName || leaf.title || t('app.pane.agent', 'Agent'), agentId: leaf.agentId || null } : null
}

// Who sends from this pane, as Tessel sees it (src/renderer/src/senderIdentity.js):
// its header's model, session, host, copy, team and card. Never read from
// the message, so the record cannot be faked by the agent writing it.
function senderSnapshotOf(leaf, team = null) {
  if (!leaf) return null
  const ws = wsOfLeaf(leaf.id)
  const teamId = (team && team.id) || leaf.team || null
  const card = taskOfPane(leaf.id)
  const onHost = paneRemote(leaf)
  return buildSenderSnapshot(leaf, {
    agentName: leaf.agentId ? programLabel(leaf) : '',
    model: paneModels[leaf.id] || leaf.headerModel || '',
    host: onHost ? { label: remoteHostLabel(onHost.hostId), address: remoteHostWho(onHost.hostId).address || '' } : null,
    branch: ws && gitKeyOf(ws) ? wsBranches[gitKeyOf(ws)] || '' : '',
    teamId,
    lead: !!(teamId && teamById(teamId)?.leadId === leaf.id),
    card: card ? { id: card.id, title: card.title } : null
  })
}
// Each member's sender snapshot, given to the channel with each poll: it is
// recorded with the messages it takes in from their outboxes.
function channelSenders(team) {
  const out = {}
  for (const l of teamMembers(team.id)) {
    const s = senderSnapshotOf(l, team)
    if (s) out[l.id] = s
  }
  return out
}

function logMessage(leafId, status, text, meta = {}) {
  const leaf = findLeaf(leafId)
  recordActivity({
    type: 'message',
    paneId: leafId,
    agent: agentInfo(leaf),
    status,
    source: meta.source || 'you',
    from: meta.from || null,
    scope: meta.scope || 'workspace',
    teamId: meta.teamId || null,
    wsId: wsOfLeaf(leafId)?.id || null,
    ...(meta.sender ? { sender: meta.sender } : {}),
    preview: String(text || '')
      .replace(/\s+/g, ' ')
      .slice(0, 160),
    text: String(text || '').slice(0, 8000)
  })
}

// Paste each queued message and press Enter, except into panes that are
// asking for approval: those are tried again every 2 seconds.
function flushPending() {
  let waiting = false
  for (const id of Object.keys(pendingMessages)) {
    // The pane became a chat (Open as chat): what waited for its terminal
    // goes to the chat. A picture (a terminal's file path) cannot: said.
    const asChat = findLeaf(id)
    if (asChat && asChat.kind === 'chat') {
      for (const item of pendingMessages[id]) {
        if (item.meta && typeof item.meta.guard === 'function' && !item.meta.guard()) continue
        if (item.meta && Array.isArray(item.meta.images) && item.meta.images.length) failDelivery(item)
        else deliverToChat(id, item.text, item.meta || {})
      }
      delete pendingMessages[id]
      continue
    }
    const pane = getPane(id)
    if (!pane || !findLeaf(id)) {
      // Its terminal remounting (a layout change, its chat view) is back in
      // a moment: its messages wait for it a little, never dropped at once.
      const leaf = findLeaf(id)
      const first = pendingMessages[id][0]
      if (leaf && !leaf.sleeping && first) {
        first.paneMissingSince = first.paneMissingSince || Date.now()
        if (Date.now() - first.paneMissingSince < 30000) {
          waiting = true
          continue
        }
      }
      for (const item of pendingMessages[id]) failDelivery(item)
      delete pendingMessages[id]
      continue
    }
    // Its terminal is back: a later remount waits its own 30 s again.
    for (const item of pendingMessages[id]) delete item.paneMissingSince
    // Restarting, or going to a chat: its terminal is about to go, nothing
    // is typed into it (the message waits for the pane that comes back).
    if (restartingLeaves.has(id) || switchingLeaves.has(id)) {
      waiting = true
      continue
    }
    // Its agent is not installed on its host (its card): nothing is typed
    // into the bare shell; it waits for the agent to start there.
    if (asChat && asChat.agentMissing) {
      waiting = true
      continue
    }
    if (awaitingApproval(id)) {
      waiting = true
      continue
    }
    // A task for an agent that is still starting: wait until its first
    // screen is up and it is quiet.
    const first = pendingMessages[id][0]
    const m = first && first.meta
    if (m && (m.notBefore || m.waitIdle)) {
      // (The started turn is looked at first: it must see the agent work.)
      if ((m.waitIdle && nextTurnStarting(id)) || (m.notBefore && Date.now() < m.notBefore) || agentStatus[id] === 'busy') {
        waiting = true
        continue
      }
    }
    // One message per pane at a time: it is pasted, Enter is pressed, and
    // Tessel watches the agent take it (src/renderer/src/deliver.js) before
    // the next one goes.
    // The user is typing there: wait until the line is sent or cleared.
    if (delivering.has(id) || unsent[id] || userIsTyping(id) || teamPointer.inFlight(id) || relayPointer.inFlight(id)) {
      waiting = true
      continue
    }
    const item = pendingMessages[id].shift()
    if (pendingMessages[id].length) waiting = true
    else delete pendingMessages[id]
    // Notes (page text, code): never typed line by line into a terminal
    // without bracketed paste, where each line would run as a command.
    if (item.meta && item.meta.multilineSafe && unsafeMultilinePaste(item.text, pane)) {
      failDelivery(item)
      continue
    }
    delivering.add(id)
    const deps = {
      getPane: (pid) => (findLeaf(pid) ? getPane(pid) : null),
      isBusy: (pid) => agentStatus[pid] === 'busy',
      awaitingApproval,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      waitIdle: !!(item.meta && item.meta.waitIdle),
      userTyping: userIsTyping,
      guard: item.meta && item.meta.guard ? item.meta.guard : null,
      // From a terminal agent's chat view: its images, or a slash command.
      images: item.meta && Array.isArray(item.meta.images) ? item.meta.images : null,
      command: item.meta && item.meta.command ? item.meta.command : null,
      // Its own hooks: a turn opened or ended since Enter (a fast answer, a
      // question asked at once) is the message taken.
      taken: (pid, at) => agentTookMessage(pid, findLeaf(pid)?.agentLaunchToken, at),
      submitted: (enter) => (item.entered = enter),
      // Stopped before Enter (an image that never showed in its input).
      stopped: (why) => (item.stoppedBefore = why)
    }
    item.entered = null
    item.stoppedBefore = null
    // A channel message is marked in flight on disk first; if that is
    // refused, it is not typed now ('refused').
    Promise.resolve(item.meta && item.meta.beforePaste ? item.meta.beforePaste() : true)
      .catch(() => false)
      .then((ok) => (ok ? pasteAndConfirm(id, item.text, deps) : 'refused'))
      .catch(() => 'unconfirmed')
      .then((result) => {
        delivering.delete(id)
        if (result === 'confirmed') {
          // A turn it starts now: the next message that waits for a quiet
          // agent waits for that turn too, even before it shows it works.
          if (item.entered && !item.entered.wasBusy && !(item.meta && item.meta.command)) turnPending[id] = { at: item.entered.at, sawBusy: false }
          if (item.held) logMessage(id, 'delivered', item.text, item.meta)
          if (item.meta && item.meta.onDelivered) item.meta.onDelivered()
        } else if (result === 'requeue') {
          // Not typed now (the user came back, or it is no longer needed). A
          // message that would be stale later is dropped instead of waiting.
          if (item.meta && item.meta.dropIfNotNow) {
            if (item.meta.onDropped) item.meta.onDropped()
          } else requeueDelivery(id, item)
        } else if (result === 'refused') {
          if (item.meta && item.meta.onRefused) item.meta.onRefused()
        } else if (result === 'unconfirmed') {
          // Pasted, but the agent did not visibly take it: not acknowledged,
          // not pasted again blindly, and nothing else goes to this pane (it
          // would land on the draft) until the user says what happened.
          logMessage(id, 'unconfirmed', item.text, item.meta)
          unsent[id] = { item, at: Date.now() }
          if (item.meta && item.meta.onUncertain) item.meta.onUncertain()
          watchUnsent(id, unsent[id], item.entered)
          const leaf = findLeaf(id)
          if (item.stoppedBefore === 'image') {
            const name = leaf ? leaf.paneName || leaf.title : t('app.unsent.theAgent', 'the agent')
            showToast(t('app.unsent.imageToast', 'An image did not attach in {{name}}: the message was not sent (Enter not pressed). Check its input box.', { name }), {
              kind: 'attention',
              timeout: 15000,
              action: { label: t('app.unsent.check', 'Check'), run: () => resolveUnsent(id) }
            })
          } else showToast(leaf ? t('app.unsent.toast', 'A message to {{name}} may not have been sent. Check its input box.', { name: leaf.paneName || leaf.title }) : t('app.unsent.toastAgent', 'A message to an agent may not have been sent. Check its input box.'), {
            kind: 'attention',
            timeout: 15000,
            action: { label: t('app.unsent.check', 'Check'), run: () => resolveUnsent(id) }
          })
        } else {
          failDelivery(item)
        }
        if (result !== 'requeue') flushPending()
      })
  }
  clearTimeout(pendingTimer)
  pendingTimer = waiting ? setTimeout(flushPending, 2000) : null
}

// The turn a delivered message started, until it is seen ending (see
// deliver.js turnStarting): leafId -> { at, sawBusy }.
const turnPending = {}
function nextTurnStarting(id) {
  const p = turnPending[id]
  if (!p) return false
  const leaf = findLeaf(id)
  const wait = turnStarting(p, { busy: agentStatus[id] === 'busy', endedAt: leaf ? turnEndedSince(id, leaf.agentLaunchToken) : null })
  if (!wait) delete turnPending[id]
  return wait
}

function failDelivery(item) {
  if (item.meta && item.meta.onFailed) item.meta.onFailed()
}

function requeueDelivery(id, item) {
  if (!pendingMessages[id]) pendingMessages[id] = []
  pendingMessages[id].unshift(item)
  clearTimeout(pendingTimer)
  pendingTimer = setTimeout(flushPending, 2000)
}

// A message from a terminal agent's chat view still waiting to be typed (its
// card above the composer, after Orca's queued-message cards, MIT, Copyright
// (c) 2026 Lovecast Inc.): edit, delete or send now. state: { typing,
// cancelled }, set by its guard right before the paste. A deleted message is
// never typed: out of the queue, or, caught between the queue and the paste,
// refused by its guard and dropped. -> each { ok } | { ok: false, code: 'gone' }
function heldDelivery(leafId, item, state) {
  const queued = () => (pendingMessages[leafId] ? pendingMessages[leafId].indexOf(item) : -1)
  const gone = { ok: false, code: 'gone' }
  return {
    remove() {
      const i = queued()
      if (i >= 0) {
        pendingMessages[leafId].splice(i, 1)
        if (!pendingMessages[leafId].length) delete pendingMessages[leafId]
        return { ok: true }
      }
      if (state.typing) return gone
      state.cancelled = true
      item.meta.dropIfNotNow = true
      return { ok: true }
    },
    edit(text) {
      if (queued() < 0 || typeof text !== 'string' || !text.trim()) return gone
      item.text = text
      return { ok: true }
    },
    // Typed as soon as the pane allows, ahead of the others and without
    // waiting for the turn's end.
    sendNow() {
      const i = queued()
      if (i < 0) return gone
      pendingMessages[leafId].splice(i, 1)
      pendingMessages[leafId].unshift(item)
      item.meta.waitIdle = false
      flushPending()
      return { ok: true }
    }
  }
}

// An unconfirmed message known sent after all (the user says so, or its
// agent's hooks do): recorded first (false: not recorded, still held).
async function unsentWasSent(id, u) {
  const meta = u.item.meta || {}
  const ok = meta.confirmSent ? await meta.confirmSent() : true
  if (!ok) return false
  if (unsent[id] === u) delete unsent[id]
  if (u.item.held) logMessage(id, 'delivered', u.item.text, meta)
  if (!meta.confirmSent && meta.onDelivered) meta.onDelivered()
  return true
}

// Its agent's hooks can tell a little later that it took an unconfirmed
// message (a turn opened or ended since its Enter): then it is sent, the
// question goes away and the messages held behind it go on. Never typed
// again from here.
function watchUnsent(id, u, entered) {
  if (!entered || entered.wasBusy) return
  const until = Date.now() + 2 * 60 * 1000
  const check = () => {
    if (unsent[id] !== u) return
    const leaf = findLeaf(id)
    if (leaf && agentTookMessage(id, leaf.agentLaunchToken, entered.at)) {
      unsentWasSent(id, u).then((ok) => ok && flushPending()).catch(() => {})
      return
    }
    if (leaf && Date.now() < until) setTimeout(check, 1000)
  }
  setTimeout(check, 1000)
}

// --- Tasks ------------------------------------------------------------------------
// A task is a card of the workspace's board: title, instructions, the agent
// pane doing it (paneId), and its own copy of the project when it has one
// (worktree: { path, branch, baseBranch, root }). Columns: todo, doing,
// review, done.
const newTaskOpen = ref(false)

async function openNewTask() {
  closeMenus()
  if (!currentWs.value) return
  await checkWorktree()
  newTaskOpen.value = true
}

// Agent kinds that can be started, for the dialog.
const taskAgentKinds = computed(() =>
  launchableAgents.value
    .filter((a) => a.available !== false)
    .map((a) => ({ id: a.id, name: a.name, accent: a.accent || null }))
)

// Agents already open in this workspace, for the dialog.
const taskOpenAgents = computed(() =>
  (currentWs.value ? wsAgents(currentWs.value.id) : []).map((l) => ({
    id: l.id,
    num: l.num || 0, paneName: l.paneName,
    title: l.paneName || l.title || t('app.pane.agent', 'Agent'),
    agentId: l.agentId || null,
    accent: l.accent || null,
    state: paneState(l),
    reset: limits[l.id] ? limitClock(limits[l.id]) : '',
    task: taskOfPane(l.id)?.title || null
  }))
)

// Why an open agent cannot take a new task now, or '' if it can (English:
// it goes to a team lead; busyReasonText says it to the person).
function busyReason(leaf) {
  const task = taskOfPane(leaf.id)
  if (task) return `already on "${task.title}"` // i18n-ignore
  if (limits[leaf.id]) return 'at its usage limit' // i18n-ignore
  if (approvals[leaf.id]) return 'waiting for your approval' // i18n-ignore
  if (agentStatus[leaf.id] === 'busy') return 'working on something else' // i18n-ignore
  return ''
}
function busyReasonText(leaf) {
  if (!leaf) return t('app.task.busy.gone', 'gone')
  const task = taskOfPane(leaf.id)
  if (task) return t('app.task.busy.onTask', 'already on "{{title}}"', { title: task.title })
  if (limits[leaf.id]) return t('app.task.busy.limit', 'at its usage limit')
  if (approvals[leaf.id]) return t('app.task.busy.approval', 'waiting for your approval')
  if (agentStatus[leaf.id] === 'busy') return t('app.task.busy.working', 'working on something else')
  return ''
}

// The task a pane is working on or waiting to have reviewed.
function taskOfPane(paneId) {
  if (!paneId) return null
  return activeTaskByPane.value.get(paneId) || null
}

function taskPrompt(task, ws) {
  const wt = task.worktree
  // Sent to the agent: stays English.
  const where = wt
    ? `You work in your own copy of the project: ${wt.path} (${wt.branch ? `git branch ${wt.branch}` : 'its own git branch'}, made from ${wt.baseBranch || 'the main branch'}). ` + // i18n-ignore
      'Commit your work on that branch (git add the files you changed, then git commit). Do not merge it and do not push: the user reviews and merges it. ' + // i18n-ignore
      'In your last commit message, list the checks you ran (tests, build) and their results. ' + // i18n-ignore
      'If the project needs its dependencies installed, install them in this copy (for example npm ci); never link them to another folder.' // i18n-ignore
    : `You work directly in the project folder ${(ws && ws.cwd) || ''}. Other agents may work there too: check .tessel/notes.md before editing shared files.` // i18n-ignore
  const lead = task.teamId ? teamLead(task.teamId) : null
  const tm = task.teamId ? teamById(task.teamId) : null
  const box = tm && task.paneId && channelBoxes[tm.id] ? channelBoxes[tm.id][task.paneId] : null
  const team = tm
    ? `You are in team "${tm.name}"` + // i18n-ignore
      (lead ? `, led by ${paneLabel(lead)}: it gave you this task and reviews your work when you finish. Ask it if something is unclear.` : '.') + // i18n-ignore
      (box ? `\n${box.guide}` : '') +
      '\n\n'
    : ''
  return (
    `[Tessel task] ${task.title}\n\n` + // i18n-ignore
    (task.guestBy ? `(This card's title was written by ${task.guestBy}, a Live Share guest, not the user.)\n\n` : '') + // i18n-ignore
    (task.copiedFrom ? `(This card's words came from a copy of the settings made on ${task.copiedFrom}, not typed here by the user.)\n\n` : '') + // i18n-ignore
    (task.brief ? `${task.brief}\n\n` : '') +
    team +
    `${where}\n\n` +
    'When the task is complete and checked, end your last message with a line that contains only the words TASK and COMPLETE joined by an underscore, and nothing else on that line.' // i18n-ignore
  )
}

// opts (for a team lead): { ws, roomy: open the agent by splitting the
// workspace's largest pane (not the active one),
// teamId: the team the task belongs to (a new agent joins it) }.
// -> { task, leaf } or { error }.
async function startTask(spec, opts = {}) {
  newTaskOpen.value = false
  const ws = opts.ws || currentWs.value
  if (!ws || !spec || !spec.title) return { error: 'no workspace' }
  if (opts.expectedCwd && (!workspaces.value.includes(ws) || ws.cwd !== opts.expectedCwd)) return { error: t('app.task.folderChanged', 'The workspace folder changed. No agent was started.') }
  // Taking a card nobody is doing any more (a lead's "revive"): keep the card
  // that is already there instead of minting a second one for the same work,
  // so the stranded one stops costing the team a slot (LEAD_MAX_ACTIVE).
  const existing = spec.cardId ? boardTasks.find((t) => t.id === spec.cardId) : null
  if (spec.cardId && (!existing || existing.column === 'done'))
    return { error: `no card "${spec.cardId}" to take back` } // i18n-ignore
  const task = existing || addTask({ title: spec.title, wsId: ws.id })
  updateTask(task.id, {
    brief: spec.brief || '',
    column: 'doing',
    reviewerId: spec.reviewerId || null,
    startedAt: Date.now(),
    doingSince: Date.now(),
    teamId: opts.teamId || null
  })

  let leaf = null
  let fresh = false
  if (spec.agent.kind === 'pane') {
    leaf = findLeaf(spec.agent.id)
    const why = leaf ? busyReason(leaf) : 'gone'
    // A card taken back (revive) stays on the board, in To do; a new one goes.
    const giveUp = () => (existing ? updateTask(task.id, { column: 'todo' }) : removeTask(task.id))
    if (why) {
      giveUp()
      showToast(t('app.task.cannotTake', '{{name}} cannot take this task: {{why}}.', { name: leaf ? leaf.paneName || leaf.title : t('app.task.thatAgent', 'That agent'), why: busyReasonText(leaf) }), { kind: 'error', timeout: 7000 })
      return { error: `${leaf ? paneLabel(leaf) : 'that agent'} cannot take it: ${why}` } // i18n-ignore
    }
    // An agent that works in a copy of the project does the card there: the
    // card keeps that copy (its prompt, review and branch). A card that has
    // its own copy goes only to the agent in that copy.
    const norm = (p) => String(p || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
    const samePath = (a, b) => norm(a) === norm(b)
    const own = existing && existing.worktree && existing.worktree.path ? existing.worktree : null
    const copy = leaf.worktree && leaf.worktree.path ? leaf.worktree : null
    if (own && !(copy && samePath(own.path, copy.path))) {
      giveUp()
      showToast(t('app.task.otherCopy', '{{name}} cannot take this task: its folder is not the card’s copy.', { name: leaf.paneName || leaf.title }), { kind: 'error', timeout: 7000 })
      return { error: `${paneLabel(leaf)} cannot take it: it works in another folder than the card's copy (${own.path})` } // i18n-ignore
    }
    if (copy && !own) updateTask(task.id, { worktree: { path: copy.path, branch: copy.branch || '', baseBranch: copy.baseBranch || null, root: copy.root || ws.cwd } })
  } else {
    const agent = agentById(spec.agent.id)
    if (!agent) {
      removeTask(task.id)
      showToast(t('app.task.agentUnavailable', 'That agent is not available.'), { kind: 'error' })
      return { error: 'that agent kind is not available' }
    }
    let worktree = null
    if (spec.isolated) {
      const res = await window.shellApi.createWorktree(ws.cwd, spec.title, { ...(spec.worktreeOptions || {}), ...worktreeSettings() })
      // The copy exists even when its setup script failed: said, never undone.
      if (res && res.ok) warnSetup(res.setup)
      if (res && res.ok && res.copyEnvResult && res.copyEnvResult.error)
        showToast(t('app.task.envFailed', 'The copy is ready, but its .env files were not all copied: {{error}}.', { error: res.copyEnvResult.error }), { kind: 'error', timeout: 9000 })
      if (!res || !res.ok) {
        updateTask(task.id, { column: 'todo' })
        showToast(t('app.task.copyFailed', 'Could not make a separate copy: {{error}}. The task stays in To do.', { error: (res && res.error) || t('app.common.unknownError', 'unknown error') }), {
          kind: 'error',
          timeout: 9000
        })
        return { error: `could not make a separate copy: ${(res && res.error) || 'unknown error'}` } // i18n-ignore
      }
      worktree = { path: res.path, branch: res.branch, baseBranch: res.baseBranch || null, root: res.root || ws.cwd }
      updateTask(task.id, spec.briefWorktree ? { worktree, brief: withWorktreePath(spec.brief || '', res.path) } : { worktree })
    }
    if (opts.expectedCwd && (!workspaces.value.includes(ws) || ws.cwd !== opts.expectedCwd)) {
      updateTask(task.id, { column: 'todo' })
      return { error: t('app.task.folderChangedKept', 'The workspace folder changed. The task and any prepared copy were kept in To do; no agent was started.') }
    }
    // A lead's agent goes in the lead's group (paneViews.js).
    const lead = opts.teamId ? teamLead(opts.teamId) : null
    const group = backgroundGroup(ws, lead)
    const back = opts.teamId ? holdScreen(ws) : null
    const roomy = opts.roomy || !ws.activeId ? roomyLeaf(ws, group) : null
    const target =
      roomy && roomy.id ? roomy.id : ws.activeId && findLeaf(ws.activeId) ? ws.activeId : null
    // A lead's agent (opts.teamId) starts in the background: the pane you are
    // in, and one maximized, stay as they were.
    const keep = ws.activeId
    const max = maximizedId.value
    leaf = target
      ? await splitLeaf(target, roomy ? roomy.dir : 'row', agent, selectedShell.value, worktree, { group })
      : await createLeaf(selectedShell.value, agent, ws.cwd, worktree, wsLeafOpts(ws))
    if (leaf && !target) addFirstPane(ws, leaf)
    if (leaf && opts.teamId) {
      if (keep && findLeaf(keep)) ws.activeId = keep
      else if (back) back()
      if (max && maximizedId.value === leaf.id) maximizedId.value = findLeaf(max) ? max : null
    }
    fresh = true
  }
  if (!leaf) {
    updateTask(task.id, { column: 'todo' })
    showToast(t('app.task.startFailed', 'Could not start the agent. The task stays in To do.'), { kind: 'error' })
    return { error: 'could not start the agent' }
  }
  // A new agent started by a lead joins its team (told in the task itself).
  if (fresh && opts.teamId && teamById(opts.teamId)) {
    const before = teamMembers(opts.teamId)
    leaf.team = opts.teamId
    logMembership(leaf, opts.teamId)
    await syncChannel(teamById(opts.teamId), { quiet: [leaf.id] })
    tellAgents(before, `[Tessel] Team "${teamById(opts.teamId).name}": ${paneLabel(leaf)} joined the team.`, opts.teamId) // i18n-ignore
  }
  updateTask(task.id, { paneId: leaf.id })
  const started = boardTasks.find((x) => x.id === task.id)
  recordActivity({
    type: 'task',
    action: 'started',
    taskId: task.id,
    title: task.title,
    paneId: leaf.id,
    agent: agentInfo(leaf),
    wsId: ws.id,
    branch: started.worktree ? started.worktree.branch : null
  })
  shellEnterAt[leaf.id] = Date.now()
  deliverToAgent(leaf.id, taskPrompt(started, ws), {
    source: 'tessel',
    scope: 'task',
    // A new agent needs a moment to start (and may ask to trust the folder).
    notBefore: fresh ? Date.now() + 6000 : 0
  })
  if (!taskPanelOpen.value) showSideTab('tasks')
  showToast(
    started.worktree
      ? t('app.task.startedOnBranch', '{{name}} started "{{title}}" on branch {{branch}}.', { name: leaf.paneName || leaf.title, title: task.title, branch: started.worktree.branch })
      : t('app.task.started', '{{name}} started "{{title}}".', { name: leaf.paneName || leaf.title, title: task.title }),
    { timeout: 5000 }
  )
  return { task: started, leaf }
}

// An agent printed the task signal: its card goes to Review.
function agentReportedDone(paneId) {
  const task = boardTasks.find((t) => t.paneId === paneId && t.column === 'doing')
  if (!task) return
  const leaf = findLeaf(paneId)
  updateTask(task.id, { column: 'review', doneAt: Date.now() })
  const lead = leaf && leaf.team ? teamLead(leaf.team) : null
  recordActivity({
    type: 'task',
    action: 'review',
    taskId: task.id,
    title: task.title,
    paneId,
    agent: agentInfo(leaf),
    wsId: task.wsId,
    detail: lead && lead.id !== paneId ? t('app.task.leadReviewsDetail', '{{lead}} (lead) reviews it first', { lead: lead.paneName || lead.title }) : ''
  })
  if (lead && lead.id !== paneId) {
    updateTask(task.id, { leadReview: 'pending', teamId: task.teamId || leaf.team })
    noticeAgents([lead], leadReviewPrompt(task, leaf), leaf.team, { source: 'tessel', scope: 'lead', teamId: leaf.team })
    showToast(t('app.task.finishedLead', '{{name}} finished "{{title}}". {{lead}} (lead) reviews it first.', { name: leaf.paneName || leaf.title, title: task.title, lead: lead.paneName || lead.title }), { timeout: 6000 })
    return
  }
  showToast(t('app.task.finished', '{{name}} finished "{{title}}". It is ready for your review.', { name: leaf ? leaf.paneName || leaf.title : t('app.task.anAgent', 'An agent'), title: task.title }), {
    kind: 'attention',
    timeout: 10000,
    action: task.worktree
      ? { label: t('app.task.review', 'Review'), run: () => openReview(task.id) }
      : { label: t('app.common.show', 'Show'), run: () => focusPane(paneId) }
  })
  // Optional second opinion from another agent.
  const reviewer = task.reviewerId && findLeaf(task.reviewerId)
  if (reviewer) {
    deliverToAgent(reviewer.id, reviewPrompt(leaf, wsOfLeaf(paneId)), {
      source: 'tessel',
      scope: 'task',
      waitIdle: true
    })
  }
}

// --- Review and merge ------------------------------------------------------------
// A task in Review opens ReviewPanel: its branch's files, commits and diff,
// then Merge, Request changes or Discard.
const reviewTaskId = ref(null)
const reviewTask = computed(() => (reviewTaskId.value && boardTasks.find((t) => t.id === reviewTaskId.value)) || null)
const reviewAgentLabel = computed(() => {
  const leaf = reviewTask.value && findLeaf(reviewTask.value.paneId)
  return leaf ? paneLabel(leaf) : ''
})

function openReview(taskId) {
  closeMenus()
  if (boardTasks.some((t) => t.id === taskId)) reviewTaskId.value = taskId
}

function taskEvent(task, action, detail = '', by = null) {
  const leaf = findLeaf(task.paneId)
  recordActivity({
    type: 'task',
    action,
    taskId: task.id,
    title: task.title,
    paneId: task.paneId || null,
    agent: leaf ? agentInfo(leaf) : { title: t('app.unsent.theAgent', 'the agent') },
    wsId: task.wsId,
    branch: task.worktree ? task.worktree.branch : null,
    detail,
    by
  })
}

// Back to the agent, with the task: the card returns to Doing until it
// signals again.
function sendBackToAgent(task, text, action, detail, by = null) {
  const leaf = findLeaf(task.paneId)
  if (!leaf) {
    showToast(t('app.task.agentClosed', 'The agent of this task was closed. Start a new task instead.'), { kind: 'error' })
    return false
  }
  const wt = task.worktree
  deliverToAgent(
    leaf.id,
    `[Tessel review] ${task.title}\n\n${text}\n\n` + // i18n-ignore
      (wt ? `Work in ${wt.path} on branch ${wt.branch}, commit the changes there (say which checks you ran in the commit message), and do not merge. ` : '') + // i18n-ignore
      'When it is done and checked, end your last message with a line that contains only the words TASK and COMPLETE joined by an underscore.', // i18n-ignore
    by ? { source: 'lead', scope: 'task', from: by } : { source: 'you', scope: 'task' }
  )
  // Back in Doing: a new period starts.
  updateTask(task.id, { column: 'doing', leadReview: null, doingSince: Date.now() })
  taskEvent(task, action, detail, by)
  reviewTaskId.value = null
  showToast(t('app.task.sentBack', 'Sent to {{name}}. "{{title}}" is back in Doing.', { name: leaf.paneName || leaf.title, title: task.title }), { timeout: 5000 })
  return true
}

// Close the task's agent and delete its copy (after a merge, or to discard).
async function removeTaskCopy(task, force) {
  const wt = task.worktree
  if (!wt) return { ok: true }
  if (task.paneId && findLeaf(task.paneId)) {
    closeLeaf(task.paneId, { force: true })
    // Let its terminal release the folder.
    await new Promise((r) => setTimeout(r, 800))
  }
  return window.shellApi.review.remove({ root: wt.root, path: wt.path, branch: wt.branch, target: wt.baseBranch || 'main', force })
}

// Clean up worktrees (the project menu, the command palette): the dialog
// shows a project's other worktrees with their git state; each one removed
// has its panes closed first, then goes through review:remove (which unlinks
// junctions before git deletes anything).
const cleanupWsId = ref(null)
// Asked again while open (the palette over it): a new dialog, scanned again.
const cleanupSeq = ref(0)
const cleanupProject = computed(() => (cleanupWsId.value && sidebarProjects.value.find((p) => p.id === cleanupWsId.value)) || null)
const cleanupTasks = computed(() => boardTasks.filter((x) => cleanupWsId.value && x.wsId === cleanupWsId.value))
function openWorktreeCleanup(wsId) {
  const ws = wsById(wsId)
  if (!ws || !ws.cwd || ws.remote) return
  cleanupSeq.value++
  cleanupWsId.value = wsId
}
function scanWorktreeCleanup(cwd) {
  return window.shellApi.worktreeCleanupScan(cwd)
}
async function removeCleanupWorktree(row, { root, defaultBranch }) {
  const open = (row.paneIds || []).filter((id) => findLeaf(id))
  for (const id of open) closeLeaf(id, { force: true })
  // Let their terminals release the folder.
  if (open.length) await new Promise((r) => setTimeout(r, 800))
  const res = await window.shellApi.review.remove({ root, path: row.path, branch: row.branch, target: defaultBranch, force: !!row.force })
  // The task's copy is gone: its card stays, without a copy.
  if (res && res.ok && row.taskId) updateTask(row.taskId, { worktree: null })
  return res
}
function onWorktreesCleaned() {
  refreshBranches()
}

// ✕ on a card: asked first. A task working in its own copy of the project
// also has that copy and branch deleted (with its agent closed), so nothing
// is left behind with no way to merge it; the dialog says what is lost.
// askedBy: a Live Share guest's name, when the guest asked for it (said
// first, Cancel has the focus, never over another open question; the card
// must still be there and the guest's request still hold once you answer:
// stands()). -> true (deleted), false (not), null (another question was open).
async function deleteTask(taskId, { askedBy = null, stands = null } = {}) {
  const task = boardTasks.find((t) => t.id === taskId)
  if (!task) return false
  const wt = task.worktree && !task.mergedAt ? task.worktree : null
  const leaf = task.paneId ? findLeaf(task.paneId) : null
  const text = wt
    ? leaf
      ? t('app.task.deleteCopyAgent', '{{name}} closes, and its copy ({{path}}) and branch {{branch}} are deleted with any work not merged yet. To keep the work, open Review and merge it first. This cannot be undone.', { name: leaf.paneName || leaf.title, path: wt.path, branch: wt.branch })
      : t('app.task.deleteCopy', 'its copy ({{path}}) and branch {{branch}} are deleted with any work not merged yet. To keep the work, open Review and merge it first. This cannot be undone.', { path: wt.path, branch: wt.branch })
    : t('app.task.deleteCard', 'The card is removed from the board.')
  const ok = await askConfirm({
    title: t('app.task.deleteTitle', 'Delete "{{title}}"?', { title: task.title }),
    text: askedBy ? `${t('app.task.guestAsksDelete', '{{name}} asks to delete this task (Live Share).', { name: askedBy })} ${text}` : text,
    confirmLabel: t('app.common.delete', 'Delete'),
    danger: !!wt,
    ...(askedBy ? { focusCancel: true, ifFree: true } : {})
  })
  if (ok === null) {
    showToast(t('app.task.guestAskBusy', 'Answer the open question first, then look at the request again.'), { timeout: 5000 })
    return null
  }
  if (!ok) return false
  if (askedBy && (!boardTasks.some((x) => x.id === task.id) || (typeof stands === 'function' && !stands()))) {
    showToast(t('liveShare.toast.deleteAskGone', 'That request no longer stands: nothing was deleted.'), { timeout: 5000 })
    return false
  }
  if (wt) {
    const rm = await removeTaskCopy(task, true)
    if (!rm || !rm.ok) {
      showToast(t('app.task.cardKept', 'The card was kept: its copy could not be deleted ({{error}}).', { error: (rm && rm.error) || t('app.common.unknownError', 'unknown error') }), { kind: 'error', timeout: 9000 })
      return false
    }
  }
  removeTask(task.id)
  return true
}
provide('deleteTask', deleteTask)

// Several cards at once (Done > Select): one question for all; the copies
// with work not merged are named in it and deleted like with ✕. A card whose
// copy cannot be deleted is kept.
async function deleteTasks(taskIds) {
  const list = (taskIds || []).map((id) => boardTasks.find((t) => t.id === id)).filter(Boolean)
  if (!list.length) return false
  const withCopy = list.filter((t) => t.worktree && !t.mergedAt)
  const ok = await askConfirm({
    title: list.length === 1 ? t('app.task.deleteManyTitleOne', 'Delete 1 task?') : t('app.task.deleteManyTitle', 'Delete {{count}} tasks?', { count: list.length }),
    text: withCopy.length
      ? withCopy.length === 1
        ? t('app.task.deleteManyCopyOne', '1 of them still has its own copy of the project ({{branches}}): it is deleted with any work not merged yet. This cannot be undone.', { branches: withCopy.map((task) => task.worktree.branch).join(', ') })
        : t('app.task.deleteManyCopy', '{{count}} of them still have their own copy of the project ({{branches}}): they are deleted with any work not merged yet. This cannot be undone.', { count: withCopy.length, branches: withCopy.map((task) => task.worktree.branch).join(', ') })
      : t('app.task.deleteCards', 'The cards are removed from the board.'),
    confirmLabel: t('app.common.delete', 'Delete'),
    danger: withCopy.length > 0
  })
  if (!ok) return false
  const kept = []
  for (const task of list) {
    if (task.worktree && !task.mergedAt) {
      const rm = await removeTaskCopy(task, true)
      if (!rm || !rm.ok) {
        kept.push(task.title)
        continue
      }
    }
    removeTask(task.id)
  }
  if (kept.length) {
    showToast(t('app.task.keptMany', 'Kept {{count}}: their copy could not be deleted ({{titles}}).', { count: kept.length, titles: kept.join(', ') }), { kind: 'error', timeout: 9000 })
  } else {
    showToast(list.length === 1 ? t('app.task.deletedOne', 'Deleted 1 task.') : t('app.task.deleted', 'Deleted {{count}} tasks.', { count: list.length }), { timeout: 4000 })
  }
  return true
}
provide('deleteTasks', deleteTasks)

const reviewActions = {
  createPr() {
    const task = reviewTask.value
    if (!task?.worktree) return
    reviewTaskId.value = null
    openGitHub(task)
  },
  requestChanges(text) {
    const task = reviewTask.value
    if (task) sendBackToAgent(task, `Changes requested by the user:\n${text}`, 'changes', // i18n-ignore
       text.length > 80 ? text.slice(0, 80) + '…' : text)
  },
  resolveConflicts(info) {
    const task = reviewTask.value
    if (!task || !info) return
    sendBackToAgent(
      task,
      `Your branch ${info.branch} conflicts with ${info.target} in: ${info.conflicts.join(', ')}. ` + // i18n-ignore
        `Merge ${info.target} into your branch (git merge ${info.target}), resolve the conflicts keeping both intents, run the checks again, and commit.`, // i18n-ignore
      'resolve',
      info.conflicts.join(', ')
    )
  },
  async merge(info, { cleanup } = {}) {
    const task = reviewTask.value
    if (!task || !info || !info.ok) return false
    const leaf = findLeaf(task.paneId)
    const ok = await askConfirm({
      title: t('app.merge.title', 'Merge "{{title}}" into {{target}}?', { title: task.title, target: info.target }),
      text:
        t('app.merge.text', '{{commits}} and {{files}} from {{branch}} go into {{target}} in {{repo}}.', {
          commits: info.commits.length === 1 ? t('app.merge.commitOne', '1 commit') : t('app.merge.commits', '{{count}} commits', { count: info.commits.length }),
          files: info.files.length === 1 ? t('app.merge.fileOne', '1 file') : t('app.merge.files', '{{count}} files', { count: info.files.length }),
          branch: info.branch,
          target: info.target,
          repo: info.repo
        }) +
        (cleanup
          ? ' ' +
            (leaf
              ? t('app.merge.cleanupAgent', 'Then {{name}} closes and its copy and branch are deleted.', { name: leaf.paneName || leaf.title })
              : t('app.merge.cleanup', 'Then its copy and branch are deleted.'))
          : ''),
      confirmLabel: t('app.merge.confirm', 'Merge')
    })
    if (!ok) return false
    const res = await window.shellApi.review.merge({
      root: task.worktree.root,
      path: task.worktree.path,
      branch: task.worktree.branch,
      target: info.target,
      title: task.title,
      expectHead: info.head
    })
    if (!res || !res.ok) {
      showToast(t('app.merge.failed', 'Not merged: {{error}}', { error: (res && res.error) || t('app.common.unknownError', 'unknown error') }), { kind: 'error', timeout: 9000 })
      return false
    }
    updateTask(task.id, { column: 'done', mergedAt: Date.now(), mergeSha: res.sha })
    taskEvent(task, 'merged', res.commits === 1 ? t('app.merge.detailOne', '1 commit into {{target}}', { target: info.target }) : t('app.merge.detail', '{{count}} commits into {{target}}', { count: res.commits, target: info.target }))
    reviewTaskId.value = null
    let note = ''
    if (cleanup) {
      const rm = await removeTaskCopy(task, false)
      if (rm && rm.ok) updateTask(task.id, { paneId: null })
      else note = ' ' + t('app.merge.copyKept', 'Its copy was kept: {{error}}.', { error: (rm && rm.error) || t('app.merge.couldNotRemove', 'could not remove it') })
    }
    showToast(t('app.merge.done', 'Merged "{{title}}" into {{target}}.', { title: task.title, target: info.target }) + note, { kind: note ? 'error' : undefined, timeout: note ? 9000 : 5000 })
    return true
  },
  async discard(info) {
    const task = reviewTask.value
    if (!task || !task.worktree) return false
    const leaf = findLeaf(task.paneId)
    const n = info && info.ok ? info.commits.length : 0
    const ok = await askConfirm({
      title: t('app.discard.title', 'Discard "{{title}}"?', { title: task.title }),
      text: t('app.discard.text', '{{who}}its copy ({{path}}) and branch {{branch}} are deleted{{commits}}. This cannot be undone.', {
        who: leaf ? t('app.discard.closes', '{{name}} closes, and ', { name: leaf.paneName || leaf.title }) : '',
        path: task.worktree.path,
        branch: task.worktree.branch,
        commits: n ? (n === 1 ? t('app.discard.commitOne', ', with its 1 unmerged commit') : t('app.discard.commits', ', with its {{count}} unmerged commits', { count: n })) : ''
      }),
      confirmLabel: t('app.discard.confirm', 'Discard'),
      danger: true
    })
    if (!ok) return false
    const rm = await removeTaskCopy(task, true)
    if (!rm || !rm.ok) {
      showToast(t('app.discard.failed', 'Could not delete the copy: {{error}}', { error: (rm && rm.error) || t('app.common.unknownError', 'unknown error') }), { kind: 'error', timeout: 9000 })
      return false
    }
    taskEvent(task, 'discarded', task.worktree.branch)
    reviewTaskId.value = null
    removeTask(task.id)
    showToast(t('app.discard.done', 'Discarded "{{title}}".', { title: task.title }), { timeout: 5000 })
    return true
  },
  markDone() {
    const task = reviewTask.value
    if (!task) return
    updateTask(task.id, { column: 'done' })
    taskEvent(task, 'done')
    reviewTaskId.value = null
  },
  focusAgent() {
    const task = reviewTask.value
    reviewTaskId.value = null
    if (task && task.paneId) focusPane(task.paneId)
  },
  // A changed file of the task's copy, in Tessel's editor (at its first
  // change); the review closes so the editor is in view.
  openInEditor({ file, line = null } = {}) {
    if (typeof file !== 'string' || !file) return false
    reviewTaskId.value = null
    return !!openInTesselEditor({ file, line: Number.isInteger(line) && line > 0 ? line : null, preview: false })
  },
  // A task done in the project folder: its changes are the project's, shown
  // in the Changes tab (list, diffs, review notes) like Orca's review.
  openChanges() {
    const task = reviewTask.value
    reviewTaskId.value = null
    if (task && task.wsId && workspaces.value.some((w) => w.id === task.wsId)) selectWorkspace(task.wsId)
    showSideTab('changes')
  }
}

// Review notes from Source Control / a diff tab (Orca's "Send notes to"):
// the agents of the current workspace, and delivery through their message
// queue: never typed while the agent works or waits for an approval,
// confirmed when it takes the message; the notes are then cleared.
function noteTargetState(state) {
  // Monitoring: its turn ended (only its background work runs), it takes messages.
  if (state === 'ready' || state === 'monitoring') return t('app.notes.state.ready', 'Ready')
  if (state === 'working') return t('app.notes.state.working', 'Working: sent when it is free')
  if (state === 'waiting') return t('app.notes.state.waiting', 'Waiting for you')
  if (state === 'limited') return t('app.notes.state.limited', 'At its usage limit')
  if (state === 'unknown') return t('app.notes.state.starting', 'Starting')
  return ''
}
setNotesDelivery({
  targets() {
    return (currentWs.value ? wsAgents(currentWs.value.id) : []).map((l) => {
      const state = paneState(l)
      const task = taskOfPane(l.id)
      return {
        id: l.id,
        label: l.paneName || l.title || t('app.pane.agent', 'Agent'),
        stateLabel: noteTargetState(state),
        disabledReason: state === 'approval' ? t('app.notes.needsPermission', 'Agent needs permission') : '',
        hint: task ? t('app.notes.workingOn', 'Working on "{{title}}"', { title: task.title }) : ''
      }
    })
  },
  send(paneId, text, { onDelivered, onFailed } = {}) {
    const leaf = findLeaf(paneId)
    if (!leaf || !text) {
      showToast(t('app.notes.terminalGone', 'Terminal is no longer available'), { kind: 'error' })
      return
    }
    // Several lines into a terminal without bracketed paste: each line could
    // run as a shell command (notes quote code and page text). Refused.
    if (unsafeMultilinePaste(text, getPane(leaf.id))) {
      showToast(
        t('app.notes.noBracketedPaste', 'This terminal would run each line as a command: the agent is not ready for a multi-line message.'),
        { kind: 'error', timeout: 8000 }
      )
      if (onFailed) onFailed()
      return
    }
    showToast(t('app.notes.sending', 'Sending notes...'), { timeout: 3000 })
    deliverToAgent(leaf.id, text, {
      source: 'you',
      scope: 'notes',
      waitIdle: true,
      // Checked again when it is typed: the agent may have gone back to its
      // shell while the notes waited.
      multilineSafe: true,
      onDelivered: () => {
        // A task waiting for review goes back to Doing: its agent works again.
        const task = taskOfPane(leaf.id)
        if (task && task.column === 'review') updateTask(task.id, { column: 'doing', leadReview: null, doingSince: Date.now() })
        showToast(t('app.notes.sent', 'Notes sent.'), { timeout: 3000 })
        if (onDelivered) onDelivered()
      },
      onFailed: () => {
        showToast(t('app.notes.failed', 'The notes could not be sent to {{name}}.', { name: leaf.paneName || leaf.title }), { kind: 'error' })
        if (onFailed) onFailed()
      }
    })
  }
})

// The agents (not plain shells) of a workspace.
function wsAgents(wsId) {
  const ws = wsById(wsId)
  const out = []
  if (ws) forEachLeaf(ws.tree, (l) => isAgentLeaf(l) && out.push(l))
  return out
}

function agentLabel(l) {
  return `${l.paneName || l.title}${l.paneName || l.agentId ? ` (${programLabel(l)})` : ''}`
}

// --- Team lead -------------------------------------------------------------------
// A team may have one lead: an agent that splits the work, gives tasks to its
// teammates (or starts new agents), and reviews what they finish before the
// user merges it. It acts through JSON files in its own inbox folder
// (src/main/leadInbox.js, src/shared/leadRequests.js); it cannot merge,
// discard or close anything.
const LEAD_MAX_ACTIVE = 6

function teamLead(teamId) {
  const team = teamById(teamId)
  const leaf = team && team.leadId ? findLeaf(team.leadId) : null
  return leaf && leaf.team === teamId ? leaf : null
}

function teamDir(teamId) {
  const m = teamMembers(teamId)[0]
  return wsDataDir(m && wsOfLeaf(m.id))
}

// The folder holding a workspace's .tessel data (team channel, board): its
// project folder (projectDataDir.js: where its agents started when it has
// none), or for a project on an SSH host a folder on this computer
// (src/main/remoteAgent/REMOTE_AGENTS.md), asked of main once and kept.
const remoteDataDirs = reactive({}) // ssh:// root -> local folder | null
function wsDataDir(ws) {
  if (!ws) return null
  if (!ws.remote) {
    const leaves = []
    if (!ws.cwd) forEachLeaf(ws.tree, (l) => leaves.push(l))
    return localDataDir(ws, leaves)
  }
  const key = remoteRoot(ws.remote.hostId, ws.remote.path)
  if (!(key in remoteDataDirs)) {
    remoteDataDirs[key] = null
    const ask = window.shellApi.remoteProjectDataDir
    if (ask) ask(ws.remote.hostId, ws.remote.path).then((dir) => (remoteDataDirs[key] = typeof dir === 'string' ? dir : null), () => {})
  }
  return remoteDataDirs[key]
}

function inboxPathFor(dir, token) {
  const sep = dir.includes('\\') ? '\\' : '/'
  return [dir.replace(/[\\/]+$/, ''), '.tessel', 'team', token].join(sep)
}

function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
}

// Make leafId the lead of its team, or (leafId null) leave the team without one.
// Lead changes of a team run one after the other: two quick changes would
// both see the same "old" lead, and the first new lead would never be told
// it no longer leads.
const leadChanges = {} // teamId -> the change running now
function setTeamLead(teamId, leafId) {
  closeMenus()
  const run = (leadChanges[teamId] || Promise.resolve()).then(() => changeTeamLead(teamId, leafId))
  leadChanges[teamId] = run.catch(() => {})
  return run
}

async function changeTeamLead(teamId, leafId) {
  const team = teamById(teamId)
  if (!team) return
  const old = teamLead(teamId)
  const dir = teamDir(teamId)
  const leaf = leafId ? findLeaf(leafId) : null
  if (leaf && old && old.id === leaf.id) return
  if (leaf && (!isAgentLeaf(leaf) || leaf.team !== teamId)) return
  if (leaf && !dir) {
    showToast(t('app.lead.needFolder', 'Set a project folder on this workspace first: the lead works from it.'), { kind: 'error' })
    return
  }
  // The new lead's inbox first: if it cannot be made, nothing changes.
  let box = null
  if (leaf) {
    box = await assignLeadInbox(team, leaf)
    // It left the team (or the team is gone) meanwhile: not the lead.
    if (box && (!teamById(teamId) || !findLeaf(leaf.id) || findLeaf(leaf.id).team !== teamId)) {
      dropInbox(team, leaf.id, dir)
      return
    }
    if (!box) {
      // Not the lead after all: the poll tells it about the channel instead.
      if (team.channelTold) delete team.channelTold[leaf.id]
      showToast(t('app.lead.inboxFailed', "Could not make {{name}}'s inbox, so it is not the lead. Check that the project folder can be written to.", { name: leaf.paneName || leaf.title }), {
        kind: 'error',
        timeout: 8000
      })
      return
    }
  }
  team.leadId = leaf ? leaf.id : null
  // Still in the team after the wait: its inbox stays, for messages only.
  if (old && findLeaf(old.id) && findLeaf(old.id).team === teamId) {
    await assignInbox(team, old)
    tellAgents([old], `[Tessel] You no longer lead the team "${team.name}". Your inbox now takes messages only.`, teamId) // i18n-ignore
  }
  if (!leaf) {
    handOffLeadReviews(teamId)
    if (old) {
      recordActivity({ type: 'team', action: 'lead-removed', teamId, wsId: teamWsId(teamId), name: team.name, detail: old.title })
      tellAgents(teamMembers(teamId).filter((l) => l.id !== old.id), `[Tessel] Team "${team.name}": ${paneLabel(old)} no longer leads the team.`, teamId) // i18n-ignore
    }
    return
  }
  recordActivity({ type: 'team', action: 'lead', teamId, wsId: teamWsId(teamId), name: team.name, detail: leaf.paneName || leaf.title })
  tellAgents([leaf], `[Tessel] ${box.guide}`, teamId)
  tellAgents(
    teamMembers(teamId).filter((l) => l.id !== leaf.id),
    `[Tessel] Team "${team.name}": ${paneLabel(leaf)} now leads the team. It may give you tasks; when you finish one, it reviews your work first.`, // i18n-ignore
    teamId
  )
  showToast(t('app.lead.nowLeads', '{{name}} now leads {{team}}.', { name: leaf.paneName || leaf.title, team: team.name }), { timeout: 4000 })
  handOffLeadReviews(teamId, leaf)
}

// Every team member has its own inbox folder (.tessel/team/<random>/): an
// agent writes a JSON file there to message a teammate, the team or its lead,
// and Tessel delivers it into their terminal. The lead also gives tasks and
// reviews through it. -> { path, guide }, or null when there is no project
// folder or the folder could not be made (then nobody is told about it).
async function assignInbox(team, leaf, guideFn = null) {
  const dir = teamDir(team.id)
  if (!dir || !window.shellApi.lead) return null
  const token = reserveInbox(team, leaf)
  const path = inboxPathFor(dir, token)
  const lead = teamLead(team.id)
  const guide = guideFn
    ? guideFn(path)
    : memberGuide({
        teamName: team.name,
        inbox: path,
        me: paneLabel(leaf),
        members: teamMembers(team.id).filter((l) => l.id !== leaf.id).map(agentLabel),
        lead: lead && lead.id !== leaf.id ? paneLabel(lead) : null
      })
  let res = null
  inboxesBeingMade.add(token)
  try {
    res = await window.shellApi.lead.ensure({ dir, token, guide })
  } catch (err) {
    res = { ok: false, error: err.message }
  } finally {
    inboxesBeingMade.delete(token)
  }
  if (!res || !res.ok) {
    // Forget the token (even one reserved earlier): the poll makes it again.
    if (team.inboxes && team.inboxes[leaf.id] === token) delete team.inboxes[leaf.id]
    return null
  }
  return { path, guide }
}

// The lead's inbox, with the lead's guide (tasks, reviews, messages).
async function assignLeadInbox(team, leaf) {
  const mates = teamMembers(team.id).filter((l) => l.id !== leaf.id)
  const boxes = await syncChannel(team, { quiet: [leaf.id] })
  const outbox = boxes && boxes[leaf.id] ? boxes[leaf.id].outbox : null
  return assignInbox(team, leaf, (inbox) =>
    leadGuide({
      teamName: team.name,
      inbox,
      outbox,
      members: mates.map(agentLabel),
      kinds: taskAgentKinds.value.map((a) => a.id)
    })
  )
}

// The lead lost its inbox (folder deleted, or it could not be made): made
// again by the poll, at most every 30 s, and the lead told the new path.
const leadInboxRetry = {} // teamId -> time of the next try
async function restoreLeadInbox(team, leaf) {
  if (Date.now() < (leadInboxRetry[team.id] || 0)) return
  leadInboxRetry[team.id] = Date.now() + 30000
  const box = await assignLeadInbox(team, leaf)
  if (!box || team.leadId !== leaf.id) return
  delete leadInboxRetry[team.id]
  tellAgents([leaf], `[Tessel] Your lead inbox was made again. ${box.guide}`, team.id) // i18n-ignore
}

// Inbox folders being made right now: the poll leaves them alone.
const inboxesBeingMade = new Set()

// The inbox token of a member, made at once (no folder yet), so two callers
// never make two.
function reserveInbox(team, leaf) {
  if (!team.inboxes) team.inboxes = {}
  if (!team.inboxes[leaf.id]) team.inboxes[leaf.id] = randomToken()
  return team.inboxes[leaf.id]
}

function dropInbox(team, leafId, dir = teamDir(team.id)) {
  const token = team.inboxes && team.inboxes[leafId]
  if (!token) return
  if (dir && window.shellApi.lead) window.shellApi.lead.remove({ dir, token })
  delete team.inboxes[leafId]
}

// The pane with the most room in a layout, and the direction to split it in
// (side by side when it is wider than tall, on a 16:9 screen).
function largestLeaf(node, w = 1.78, h = 1) {
  if (!node) return { id: null, area: 0, dir: 'row' }
  if (node.type !== 'split') return { id: node.id, area: w * h, dir: w >= h ? 'row' : 'col' }
  let best = null
  node.children.forEach((c, i) => {
    const f = (node.sizes && node.sizes[i] ? node.sizes[i] : 100 / node.children.length) / 100
    const r = node.dir === 'row' ? largestLeaf(c, w * f, h) : largestLeaf(c, w, h * f)
    if (!best || r.area > best.area) best = r
  })
  return best
}

// Reviews a lead had not done yet go to the new lead, or else to the user.
function handOffLeadReviews(teamId, newLead = null) {
  const pending = boardTasks.filter((t) => t.teamId === teamId && t.column === 'review' && t.leadReview === 'pending')
  for (const task of pending) {
    const worker = findLeaf(task.paneId)
    if (newLead && worker && newLead.id !== worker.id) {
      noticeAgents([newLead], leadReviewPrompt(task, worker), teamId, { source: 'tessel', scope: 'lead', teamId })
      continue
    }
    updateTask(task.id, { leadReview: null })
    showToast(t('app.lead.noLeadReview', '"{{title}}" is ready for your review: its team has no lead any more.', { title: task.title }), {
      kind: 'attention',
      timeout: 10000,
      action: task.worktree ? { label: t('app.task.review', 'Review'), run: () => openReview(task.id) } : { label: t('app.common.show', 'Show'), run: () => focusPane(task.paneId) }
    })
  }
}

function leadReviewPrompt(task, worker) {
  const wt = task.worktree
  const where = wt
    ? `in its own copy ${wt.path} (branch ${wt.branch}, from ${wt.baseBranch || 'main'}). See the changes with: git -C "${wt.path}" log ${wt.baseBranch || 'main'}..HEAD and git -C "${wt.path}" diff ${wt.baseBranch || 'main'}...HEAD` // i18n-ignore
    : 'in the project folder (see git status and git diff there)' // i18n-ignore
  return (
    `[Tessel] ${paneLabel(worker)} finished the task "${task.title}" (task id ${task.id}) ${where}.\n` + // i18n-ignore
    'Review it: correctness, scope, tests. Do not edit its files. Then write to your lead inbox either ' + // i18n-ignore
    `{"action":"approve","task":"${task.id}","note":"..."} or {"action":"changes","task":"${task.id}","text":"what to fix"}.` // i18n-ignore
  )
}

// Carry out one request from a lead; returns the line to answer it with.
async function runLeadRequest(team, lead, req) {
  const ws = wsOfLeaf(lead.id)
  const member = (num) => teamMembers(team.id).find((l) => l.num === num && l.id !== lead.id) || null
  if (req.action === 'task') {
    const active = boardTasks.filter((t) => t.teamId === team.id && (t.column === 'doing' || t.column === 'review')).length
    // Answers to a lead (an agent): English.
    if (active >= LEAD_MAX_ACTIVE) return `Not started "${req.title}": the team already has ${active} tasks in progress (limit ${LEAD_MAX_ACTIVE}).` // i18n-ignore
    let spec
    if (req.num != null || (req.name && resolveAgentAddress(teamMembers(team.id), req.name))) {
      const m = req.name ? resolveAgentAddress(teamMembers(team.id), req.name) : member(req.num)
      if (!m) return `Not started "${req.title}": unknown agent. Valid names: ${teamMembers(team.id).map((m) => m.paneName).join(", ")}.` // i18n-ignore
      spec = { title: req.title, brief: req.brief, agent: { kind: 'pane', id: m.id }, isolated: false }
    } else {
      // A lead on an SSH host (or in a project there) never starts agents on
      // this computer (src/main/remoteAgent/REMOTE_AGENTS.md).
      if (lead.remoteHostId || (ws && ws.remote)) return `Not started "${req.title}": a lead on an SSH host can only give tasks to its teammates, not start new agents.` // i18n-ignore
      const kind = taskAgentKinds.value.find((a) => a.id === req.kind)
      if (!kind) return `Not started "${req.title}": unknown agent kind "${req.kind}". Use one of: ${taskAgentKinds.value.map((a) => a.id).join(', ')}.` // i18n-ignore
      if (req.ownCopy) {
        const info = ws && ws.cwd ? await window.shellApi.gitInfo(ws.cwd) : null
        if (!info || !info.isRepo || !info.hasCommits) {
          const why = !ws || !ws.cwd ? 'the workspace has no project folder' : !info || !info.isRepo ? 'the project folder is not a git repository' : 'the repository has no commits yet'
          return `Not started "${req.title}": ${why}, so the new agent cannot have its own copy. Add "own_copy": false to let it work in the project folder.` // i18n-ignore
        }
      }
      spec = { title: req.title, brief: req.brief, agent: { kind: 'new', id: kind.id }, isolated: req.ownCopy }
    }
    const res = await startTask(spec, { ws, roomy: true, teamId: team.id })
    if (!res || res.error) return `Not started "${req.title}": ${(res && res.error) || 'unknown error'}.` // i18n-ignore
    return `Started "${req.title}" (task id ${res.task.id}) with ${paneLabel(res.leaf)}${res.task.worktree ? ` on branch ${res.task.worktree.branch}` : ''}.` // i18n-ignore
  }
  if (req.action === 'message') return runMemberMessage(team, lead, req)
  if (req.action === 'revive') {
    // A card nobody is doing: its agent's pane closed. Look among the cards
    // that are in progress, not only the ones in review, because that is where
    // a stranded card sits.
    const inProgress = boardTasks.filter((t) => t.teamId === team.id && (t.column === 'doing' || t.column === 'review'))
    const found = findTaskRef(inProgress, req.task)
    const stranded = found.task
    if (!stranded) {
      if (found.error) return `Not taken back: ${found.error}.` // i18n-ignore
      return (
        `No task of your team is stranded under "${req.task}".` + // i18n-ignore
        (inProgress.length ? ` In progress: ${inProgress.map((t) => `${t.id} "${t.title}"`).join(', ')}.` : '') // i18n-ignore
      )
    }
    // Only take back what nobody is doing: a live teammate already on the card
    // means it is not stranded, and taking it would move work under them.
    const live = teamMembers(team.id)
    const addr = String(stranded.assignee || '').trim()
    const legacy = /^#(\d{1,3})$/.exec(addr)
    const owned = addr ? (legacy ? live.some((m) => m.num === Number(legacy[1])) : live.some((m) => (m.paneName || '') === addr)) : false
    if (owned) return `Not taken back: ${stranded.id} "${stranded.title}" is already being done.` // i18n-ignore
    let spec
    if (req.num != null || (req.name && resolveAgentAddress(teamMembers(team.id), req.name))) {
      const m = req.name ? resolveAgentAddress(teamMembers(team.id), req.name) : member(req.num)
      if (!m) return `Not taken back "${req.title}": unknown agent. Valid names: ${teamMembers(team.id).map((m) => m.paneName).join(', ')}.` // i18n-ignore
      spec = { title: stranded.title, brief: req.brief || stranded.brief, agent: { kind: 'pane', id: m.id }, isolated: false, cardId: stranded.id }
    } else {
      if (lead.remoteHostId || (ws && ws.remote)) return `Not taken back "${req.title}": a lead on an SSH host can only give tasks to its teammates.` // i18n-ignore
      const kind = taskAgentKinds.value.find((a) => a.id === req.kind)
      if (!kind) return `Not taken back "${req.title}": unknown agent kind "${req.kind}". Use one of: ${taskAgentKinds.value.map((a) => a.id).join(', ')}.` // i18n-ignore
      if (req.ownCopy) {
        const info = ws && ws.cwd ? await window.shellApi.gitInfo(ws.cwd) : null
        if (!info || !info.isRepo || !info.hasCommits) {
          const why = !ws || !ws.cwd ? 'the workspace has no project folder' : !info || !info.isRepo ? 'the project folder is not a git repository' : 'it has no commits yet'
          return `Not taken back "${req.title}": ${why}, so the new agent cannot have its own copy. Add "own_copy": false to let it work in the project folder instead.` // i18n-ignore
        }
      }
      spec = { title: stranded.title, brief: req.brief || stranded.brief, agent: { kind: 'new', id: kind.id }, isolated: req.ownCopy, cardId: stranded.id }
    }
    const res = await startTask(spec, { ws, roomy: true, teamId: team.id })
    if (!res || res.error) return `Not taken back "${stranded.title}": ${(res && res.error) || 'unknown error'}.` // i18n-ignore
    return `Took back "${stranded.title}" (task id ${res.task.id}) with ${paneLabel(res.leaf)}${res.task.worktree ? ` on branch ${res.task.worktree.branch}` : ''}.` // i18n-ignore
  }
  const inReview = boardTasks.filter((t) => t.teamId === team.id && t.column === 'review')
  const found = findTaskRef(inReview, req.task)
  const task = found.task
  if (!task) {
    if (found.error) return `Not done: ${found.error}.` // i18n-ignore
    return (
      `No task of your team waits for review under "${req.task}".` + // i18n-ignore
      (inReview.length ? ` In review: ${inReview.map((t) => `${t.id} "${t.title}"`).join(', ')}.` : '') // i18n-ignore
    )
  }
  if (req.action === 'approve') {
    updateTask(task.id, { leadReview: 'approved', leadNote: req.text || '' })
    taskEvent(task, 'approved', req.text, lead.title)
    showToast(t('app.lead.approved', '{{lead}} (lead) approved "{{title}}". It is ready for you to merge.', { lead: lead.paneName || lead.title, title: task.title }), {
      kind: 'attention',
      timeout: 10000,
      action: task.worktree ? { label: t('app.task.review', 'Review'), run: () => openReview(task.id) } : { label: t('app.common.show', 'Show'), run: () => focusPane(task.paneId) }
    })
    return `Approved "${task.title}". The user was told it is ready to merge.` // i18n-ignore
  }
  const ok = sendBackToAgent(task, `Your lead ${paneLabel(lead)} asks for changes:\n${req.text}`, 'changes', req.text.slice(0, 80), lead.title) // i18n-ignore
  return ok ? `Sent your changes for "${task.title}" back to its agent.` : `The agent of "${task.title}" was closed.` // i18n-ignore
}

// A message from one team member to others (to: "#3", "team" or "lead").
// Delivered straight into their terminals; '' when it went through.
const MESSAGE_BUDGET = { max: 30, perMs: 10 * 60 * 1000 }
const sentLog = {}
function runMemberMessage(team, from, req) {
  const now = Date.now()
  const log = (sentLog[from.id] = (sentLog[from.id] || []).filter((t) => now - t < MESSAGE_BUDGET.perMs))
  if (log.length >= MESSAGE_BUDGET.max) return 'Not sent: too many messages in the last 10 minutes. Wait a little.' // i18n-ignore
  const others = teamMembers(team.id).filter((l) => l.id !== from.id && isAgentLeaf(l))
  const lead = teamLead(team.id)
  const to =
    req.to === 'team'
      ? others
      : req.to === 'lead'
        ? others.filter((l) => lead && l.id === lead.id)
        : others.filter((l) => req.name ? resolveAgentAddress(others, req.name) === l : l.num === req.num)
  if (!to.length) {
    if (req.to === 'team') return 'Nobody else is in your team yet.' // i18n-ignore
    if (req.to === 'lead') return 'Your team has no lead.' // i18n-ignore
    return `Unknown agent. Teammates: ${others.map(paneLabel).join(', ') || 'none'}.` // i18n-ignore
  }
  log.push(now)
  const isLead = lead && lead.id === from.id
  const head = isLead ? leadHead(paneLabel(from)) : teammateHead(paneLabel(from), team.name)
  const meta = { source: isLead ? 'lead' : 'agent', scope: 'team', teamId: team.id, from: from.paneName || from.title, sender: senderSnapshotOf(from, team), waitIdle: true }
  const skipped = []
  for (const l of to) {
    if (limits[l.id]) {
      logMessage(l.id, 'skipped', req.text, meta)
      skipped.push(paneLabel(l))
    } else noticeAgents([l], `${head} ${quoteLines(req.text)}`, team.id, meta)
  }
  return skipped.length ? `Not delivered to ${skipped.join(', ')}: usage limit reached.` : '' // i18n-ignore
}

// Every few seconds: take each team member's requests and carry them out.
let teamPolling = false
// Nothing runs on teams until the layout and the board are restored: an early
// round would see no members (lead "removed", inboxes dropped) and publish an
// empty team list for the MCP tools.
let teamsReady = false

// Watchdog: a round that never ends (a call that never answers) would stop
// all team work for good. A round older than 2 minutes is left behind (it
// can no longer block: rounds are numbered) and a new one starts; the log
// says at which step it was stuck.
const TEAM_ROUND_STUCK_MS = 2 * 60 * 1000
let teamRound = 0
let teamRoundStart = 0
let teamStep = ''
// A round the watchdog replaced must not change anything when its stuck call
// finally answers (it would apply old results over newer ones): every step
// checks it is still the current round after each wait.
function roundGone(round) {
  return round !== teamRound
}
function teamStepIs(what, team) {
  teamStep = team ? `${what} (${team.name})` : what
}

async function pollTeams() {
  if (!teamsReady || !window.shellApi.lead) return
  if (teamPolling) {
    const stuck = Date.now() - teamRoundStart
    if (stuck < TEAM_ROUND_STUCK_MS) return
    if (window.shellApi.log)
      window.shellApi.log('error', `team loop: a round was stuck for ${Math.round(stuck / 1000)} s at "${teamStep}"; starting a new one`)
  }
  const round = ++teamRound
  teamPolling = true
  teamRoundStart = Date.now()
  teamStepIs('start')
  try {
    for (const team of [...teams.value]) {
      const dir = teamDir(team.id)
      if (team.leadId && !teamLead(team.id)) {
        // The lead was closed or left the team.
        team.leadId = null
        recordActivity({ type: 'team', action: 'lead-removed', teamId: team.id, wsId: teamWsId(team.id), name: team.name })
        tellTeam(team.id, 'The team has no lead any more.') // i18n-ignore
        handOffLeadReviews(team.id)
      }
      const members = teamMembers(team.id).filter((l) => isAgentLeaf(l))
      // Orchestration: closed or silent workers, the queue, the workers list.
      teamStepIs('workers', team)
      try {
        orchestrator.tick(team, teams.value)
      } catch (err) {
        if (window.shellApi.log) window.shellApi.log('error', `orchestration: ${err && err.message}`)
      }
      // Inboxes of agents no longer in the team go away.
      for (const id of Object.keys(team.inboxes || {})) {
        if (!members.some((m) => m.id === id) && !inboxesBeingMade.has(team.inboxes[id])) dropInbox(team, id, dir)
      }
      if (!dir) {
        // The channel keeps its own folder (channelDir): still deliver.
        teamStepIs('channel set-up', team)
        await syncChannel(team)
        if (roundGone(round)) return
        teamStepIs('channel delivery', team)
        await deliverChannel(team, members, round)
        if (roundGone(round)) return
        continue
      }
      for (const m of members) {
        const token = team.inboxes && team.inboxes[m.id]
        if (token && inboxesBeingMade.has(token)) continue
        // Plain members message through the team channel; only the lead
        // (and members told about an inbox before) have one.
        if (!token) {
          if (team.leadId === m.id) await restoreLeadInbox(team, m)
          continue
        }
        teamStepIs('inbox', team)
        // Taken = removed from disk: from here on they are carried out and
        // answered even if the watchdog replaces this round (nothing else
        // would ever do them).
        const res = await window.shellApi.lead.take({ dir, token })
        // Its folder is gone (deleted by hand?): make it again next round.
        if (res && res.ok && res.missing) {
          // Only if it is still that inbox (a new one may be being made).
          if (team.inboxes[m.id] === token && !inboxesBeingMade.has(token)) delete team.inboxes[m.id]
          continue
        }
        if (!res || !res.ok || !res.items.length) continue
        const leaf = findLeaf(m.id)
        if (!leaf || leaf.team !== team.id) continue
        const isLead = team.leadId === leaf.id
        const answers = []
        for (const item of res.items) {
          const req = item.error ? { ok: false, error: item.error } : parseLeadRequest(item.data)
          if (!req.ok) answers.push(`${item.file}: not done, ${req.error}.`) // i18n-ignore
          else if (req.action === 'message') answers.push(runMemberMessage(team, leaf, req))
          else if (!isLead) answers.push(`${item.file}: only the team lead can use "${req.action}". Send a message instead.`) // i18n-ignore
          else answers.push(await runLeadRequest(team, leaf, req))
        }
        const text = answers.filter(Boolean)
        if (!text.length) continue
        noticeAgents([leaf], text.map((a) => `[Tessel] ${a}`).join('\n'), team.id, {
          source: 'tessel',
          scope: 'lead',
          teamId: team.id
        })
        if (roundGone(round)) return
      }
      teamStepIs('channel set-up', team)
      await syncChannel(team)
      if (roundGone(round)) return
      teamStepIs('channel delivery', team)
      await deliverChannel(team, members, round)
      if (roundGone(round)) return
    }
    teamStepIs('team tools check')
    await checkTeamTools(round)
    if (roundGone(round)) return
    teamStepIs('workspace boards')
    await syncSoloBoards(round)
    if (roundGone(round)) return
    // The team tools (messages and the task board) are set up as soon as
    // an agent CLI is here (Claude Code, Codex, Gemini, Qwen, Copilot,
    // OpenCode), not only once a team exists: an agent
    // working alone uses the board too.
    if (agents.value.some((a) => MCP_AGENT_IDS.includes(a.id) && a.available)) installTeamToolsOnce()
    // Agents of a team started before the current tools: restarted (once
    // per round, it looks at every team itself).
    if (teams.value.length) restartForTeamTools()
    teamStepIs('team map')
    await publishCurrentTeams()
  } finally {
    // A round left behind by the watchdog does not end the current one.
    if (round === teamRound) teamPolling = false
  }
}

// current.json per project: which agent is in which team now (the team
// tools trust only this). A project whose teams are all gone gets an empty
// map, and its old channels are retired.
const teamDirsSeen = new Set()
const publishedTeams = new Map() // dir -> { sig, at } of the last publish
const PUBLISH_AGAIN_MS = 20 * 1000
async function publishCurrentTeams({ strict = false } = {}) {
  if (!window.shellApi.team) return
  const byDir = {}
  // Open projects too: after a reload with no team left, a project's old
  // map is still cleaned up.
  for (const ws of workspaces.value) {
    const dir = wsDataDir(ws)
    if (dir) teamDirsSeen.add(dir)
  }
  for (const team of teams.value) {
    const dir = channelDir(team)
    if (!dir) continue
    teamDirsSeen.add(dir)
    const panes = (byDir[dir] = byDir[dir] || {})
    for (const l of teamMembers(team.id)) if (isAgentLeaf(l) && l.num) panes[l.id] = { team: team.id, num: l.num, paneName: l.paneName }
  }
  for (const dir of teamDirsSeen) {
    // The same map and teams as the last round, seen a moment ago: nothing to
    // write. Each round (every 2.5 s) otherwise made the main process read
    // the team files of every project, whose state files are large. Still
    // repeated every PUBLISH_AGAIN_MS: it keeps this window's file fresh and
    // finds a team another window retired.
    const liveTeamIds = teams.value.filter((t) => channelDir(t) === dir).map((t) => t.id)
    const sig = JSON.stringify([byDir[dir] || {}, liveTeamIds])
    const seen = publishedTeams.get(dir)
    if (!strict && seen && seen.sig === sig && Date.now() - seen.at < PUBLISH_AGAIN_MS) continue
    // Remembered only once written (a failure or an error writes again next round).
    publishedTeams.delete(dir)
    const at = Date.now()
    const cur = await window.shellApi.team.current({ dir, panes: byDir[dir] || {} })
    if (strict && !cur?.ok) throw new CliRequestError('failed', cur?.error || t('app.cli.teamMapFailed', 'The team map could not be saved.'))
    // Retired by another Tessel window that did not know about it yet: set
    // up again on the next round.
    for (const id of (cur && cur.lost) || []) {
      delete channelSigs[id]
      delete channelBoxes[id]
    }
    const res = await window.shellApi.team.retire({ dir, liveTeamIds: teams.value.filter((t) => channelDir(t) === dir).map((t) => t.id) })
    if (strict && !res?.ok) throw new CliRequestError('failed', res?.error || t('app.cli.teamMapFailed', 'The team map could not be saved.'))
    // Anything lost, retired or failed: the next round writes again.
    if (cur?.ok && res?.ok && !(cur.lost || []).length && !(res.retired || []).length) publishedTeams.set(dir, { sig, at })
    // A retired channel is set up again from scratch if its team comes back
    // (Undo after Ungroup): forget what this session knew about it.
    for (const id of (res && res.retired) || []) {
      delete channelSigs[id]
      delete channelBoxes[id]
    }
  }
}

// --- Team channel ------------------------------------------------------------------
// Durable messages between teammates (src/main/teamChannel.js, by Codex): each
// agent has an outbox folder; a message waits on disk until it has been pasted
// into its recipient's terminal, then Tessel acknowledges it (and the sender
// gets a receipt). Unacknowledged messages come back after a restart.
const channelBoxes = {} // teamId -> { leafId: { outbox, guide } }
const channelSigs = {} // teamId -> membership last sent to ensure()
const channelQueued = new Set() // deliveries queued in this session

// Keep the channel's members in step with the team; tell members about a new
// outbox (except `quiet` ones, told another way).
// The channel's folder is fixed the first time: the first member leaving or
// moving to another workspace must not hide messages still waiting.
function channelDir(team) {
  if (!team.channelDir) team.channelDir = teamDir(team.id) || null
  return team.channelDir
}

async function syncChannel(team, opts = {}) {
  if (!team || !window.shellApi.channel) return null
  const dir = channelDir(team)
  if (!dir) return null
  const members = teamMembers(team.id).filter((l) => isAgentLeaf(l) && l.num)
  const sig = members.map((m) => `${m.id}:${m.num}:${m.paneName}:${programLabel(m)}`).join('|')
  if (channelSigs[team.id] !== sig || !channelBoxes[team.id]) {
    const res = await window.shellApi.channel.ensure({
      dir,
      teamId: team.id,
      members: members.map((m) => ({ id: m.id, num: m.num, paneName: m.paneName, title: programLabel(m) || 'Agent' }))
    })
    if (!res || !res.ok) return null
    channelSigs[team.id] = sig
    channelBoxes[team.id] = Object.fromEntries(res.outboxes.map((o) => [o.id, { outbox: o.outbox, guide: o.guide }]))
  }
  const boxes = channelBoxes[team.id]
  if (!team.channelTold) team.channelTold = {}
  for (const m of members) {
    const box = boxes[m.id]
    if (!box || team.channelTold[m.id] === box.outbox) continue
    // Out of usage: tellAgents (and the welcome) skip it; it is told on a
    // later round, once the limit is over.
    if (limits[m.id]) continue
    team.channelTold[m.id] = box.outbox
    if (opts.quiet && opts.quiet.includes(m.id)) continue
    if (!TEAM_MESSAGES_IN_TERMINALS) continue
    tellAgents([m], `[Tessel] Team "${team.name}": talk to your teammates directly through the team channel, not through the user.\n${box.guide}`, team.id) // i18n-ignore
  }
  for (const id of Object.keys(team.channelTold)) if (!boxes[id]) delete team.channelTold[id]
  return boxes
}

async function ackChannel(dir, teamId, d, key, tries = 0) {
  let res = null
  try {
    res = await window.shellApi.channel.ack({ dir, teamId, id: d.id, toId: d.toId })
  } catch {
    res = null
  }
  if (res && res.ok) return
  if (tries < 5) setTimeout(() => ackChannel(dir, teamId, d, key, tries + 1), 3000)
  // Still failing: let a later poll deliver it again (a duplicate is better
  // than a lost message).
  else channelQueued.delete(key)
}

let teamToolsReady = false
// Team members whose team tools are not connected: the tools say they run
// every 30 s (teamMcp/server.cjs, .tessel/agents/<pane>.json). An agent of a
// team with no such sign for a minute after it started gets a warning on its
// row and a message once; both go when the tools are back.
const MCP_AGENT_IDS = ['claude', 'codex', 'gemini', 'qwen', 'copilot', 'opencode', 'cline', 'antigravity', 'muse']
// The agents the host's shim gives Tessel's tools (main: REMOTE_AGENT_PROVIDERS).
const REMOTE_TOOLS_AGENTS = ['claude', 'codex', 'antigravity']
const toolsDown = reactive({}) // paneId -> true
const toolsWarned = new Set()
let toolsCheckAt = 0
async function checkTeamTools(round) {
  if (!window.shellApi.team || !window.shellApi.team.toolsAlive || !teamToolsReady) return
  if (Date.now() < toolsCheckAt) return
  toolsCheckAt = Date.now() + 20000
  const inTeam = new Set()
  for (const team of teams.value) {
    const members = teamMembers(team.id).filter((l) => l.kind === 'agent' && MCP_AGENT_IDS.includes(l.agentId))
    if (!members.length) continue
    // Where each tool writes: the project folder it was given (its
    // workspace's, or the folder it started in).
    const byDir = {}
    for (const m of members) {
      inTeam.add(m.id)
      for (const d of new Set([channelDir(team), wsOfLeaf(m.id)?.cwd, m.startDir].filter(Boolean))) (byDir[d] = byDir[d] || []).push(m.id)
    }
    const alive = new Set()
    for (const [dir, ids] of Object.entries(byDir)) {
      const res = await window.shellApi.team.toolsAlive({ dir, ids, launches: launchTokens(ids) })
      if (roundGone(round)) return
      for (const id of ids) if (toolsRanSince(res, id, findLeaf(id))) alive.add(id)
    }
    for (const m of members) {
      // Started with older tools (before they said they run): cannot tell;
      // it is restarted with the new ones anyway.
      if (m.teamTools && m.toolsVersion !== teamToolsVersion) {
        delete toolsDown[m.id]
        continue
      }
      const young = Date.now() - (m.restartedAt || m.launchedAt || 0) < 60000
      if (alive.has(m.id)) {
        delete toolsDown[m.id]
        toolsWarned.delete(m.id)
      } else if (!young && !toolsDown[m.id]) {
        toolsDown[m.id] = true
        if (!toolsWarned.has(m.id)) {
          toolsWarned.add(m.id)
          showToast(t('app.team.toolsDown', '{{pane}}: its team tools (tessel_team) are not connected, so it cannot read or send team messages. Restart it (right-click its pane, Restart).', { pane: paneLabel(m) }), {
            kind: 'attention',
            timeout: 15000,
            action: { label: t('app.common.restart', 'Restart'), run: () => restartLeaf(m.id) }
          })
          if (window.shellApi.log) window.shellApi.log('info', `team tools: ${paneLabel(m)} (${m.id}) has no connected tessel_team server`)
        }
      }
    }
  }
  // Not in a team any more: no warning.
  for (const id of Object.keys(toolsDown)) if (!inTeam.has(id)) delete toolsDown[id]
  await checkRemoteAgentTools(round)
}

// Its team tools ran since this launch: running now (their file is fresh), or,
// for an agent on an SSH host, they ran after it started. Its tools stop when
// the link is idle (30 min) or drops, and its shim (tessel-shim.cjs 1.4+)
// opens them again on its next call: server.cjs keeps their file there.
// Tools of another launch of the same pane (started again in place) never
// count: their file says which launch they belong to (sameLaunch). A file
// from older tools that does not say which launch (tools still running from
// before an update, or an agent idle since): Tessel cannot tell, so it is
// never reported as missing; only no file at all, or one of another launch.
function toolsRanSince(res, id, leaf) {
  if (!res || !res.ok || !leaf) return false
  const same = res.sameLaunch ? res.sameLaunch[id] : null
  if (same === false) return false
  if (res.alive && res.alive[id]) return true
  const at = leaf.remoteHostId && res.seen ? res.seen[id] : null
  if (!Number.isFinite(at)) return false
  return same === true || same === null
}
// Each pane's launch token, for toolsAlive to tell its launch's tools.
function launchTokens(ids) {
  const out = {}
  for (const id of ids) {
    const leaf = findLeaf(id)
    if (leaf && typeof leaf.agentLaunchToken === 'string' && leaf.agentLaunchToken) out[id] = leaf.agentLaunchToken
  }
  return out
}
// An agent on an SSH host whose tessel_team server never connected since it
// started (Codex's startup timeout, a stale shim, no link when it started):
// every such pane, in a team or not, gets the pane's note with Retry, since
// the agent would otherwise silently fall back to curl or Playwright on the
// server instead of Tessel's browser. Two checks in a row (about 40 s) before
// the note, so a slow start is not reported; the note goes by itself once
// its tools connect (a sign-in finished first).
// Per pane object: a pane started again in place is a new one (its count and
// note start over).
const remoteToolsMisses = new WeakMap() // leaf -> consecutive checks without its tools
const remoteToolsNoted = new WeakSet() // leaves whose note this check put
async function checkRemoteAgentTools(round) {
  const byDir = {}
  const seen = new Set()
  forEachWsLeaf((l) => {
    if (l.kind !== 'agent' || !l.remoteHostId || !REMOTE_TOOLS_AGENTS.includes(l.agentId)) return
    if (l.sleeping || l.notConnected || l.failed || l.detected) return
    if (l.teamTools && l.toolsVersion !== teamToolsVersion) return // older tools: cannot tell
    if (Date.now() - (l.restartedAt || l.launchedAt || 0) < 60000) return
    const dir = wsDataDir(wsOfLeaf(l.id))
    if (!dir) return
    seen.add(l.id)
    ;(byDir[dir] = byDir[dir] || []).push(l.id)
  })
  const alive = new Set()
  for (const [dir, ids] of Object.entries(byDir)) {
    const res = await window.shellApi.team.toolsAlive({ dir, ids, launches: launchTokens(ids) })
    if (roundGone(round)) return
    for (const id of ids) if (toolsRanSince(res, id, findLeaf(id))) alive.add(id)
  }
  for (const id of seen) {
    const leaf = findLeaf(id)
    if (!leaf) continue
    if (alive.has(id)) {
      remoteToolsMisses.delete(leaf)
      // Any note goes, this check's or the launch's (tunnel-timeout, failed):
      // the tools ran since, so it is false now (the shim relinks by itself).
      remoteToolsNoted.delete(leaf)
      delete leaf.remoteToolsNote
      continue
    }
    const misses = (remoteToolsMisses.get(leaf) || 0) + 1
    remoteToolsMisses.set(leaf, misses)
    if (misses < 2 || leaf.remoteToolsNote) continue
    const host = remoteHostLabel(leaf.remoteHostId)
    leaf.remoteToolsNote = t('app.remoteAgents.toolsNotRunning', 'Tessel tools are not connected on {{host}}: this agent has no Tessel browser or team tools, so it may use the server for web pages instead. Retry restarts it with them.', { host })
    remoteToolsNoted.add(leaf)
    if (window.shellApi.log) window.shellApi.log('warn', `pane ${id}: tessel_team not connected on ${leaf.remoteHostId} (no proof of life), note shown`)
  }
}

// Agents started by hand in a shell pane (`claude` typed in PowerShell):
// Tessel looks at what runs under the pane's shell after Enter is pressed
// there (for a minute), and every few seconds while such an agent runs. The
// pane then works as an agent pane (status, teams, board) and goes back to
// being a shell when the agent quits. Checked once for every shell pane at
// startup (an agent may still run from before).
const shellEnterAt = {} // paneId -> last Enter pressed there
const windowStartedAt = Date.now() // shellEnterAt knows nothing from before this
const shellCheckedAt = {} // paneId -> last check of what runs under its shell
const SHELL_EAGER_MS = 12000
let detectBusy = false
let detectedAtStart = false
const DETECTED_EVERY_MS = 20000
let lastDetectedCheck = 0
async function detectShellAgents() {
  if (!teamsReady || detectBusy || !window.shellApi.detectAgents) return
  const now = Date.now()
  const shells = {}
  const watched = {}
  // An agent already recognised is only watched to see it exit: every 20 s
  // (each check lists the processes through PowerShell), not every 4 s.
  const checkDetected = now - lastDetectedCheck >= DETECTED_EVERY_MS
  forEachWsLeaf((l) => {
    if (!l.pid) return
    // After Enter in a shell: every 4 s for the first 12 s (an agent starts
    // within a few seconds), then every 12 s until a minute has passed. Each
    // check starts PowerShell, which costs a lot on Windows (Orca checks
    // Windows panes less often for the same reason:
    // src/renderer/src/components/terminal-pane/agent-process-inspection-cost.ts,
    // MIT, Copyright (c) 2026 Lovecast Inc.).
    const sinceEnter = now - (shellEnterAt[l.id] || 0)
    const afterEnter =
      sinceEnter < 60000 && (sinceEnter < SHELL_EAGER_MS || now - (shellCheckedAt[l.id] || 0) >= SHELL_EAGER_MS)
    const watch = (l.detected && checkDetected) || (l.kind !== 'agent' && (!detectedAtStart || afterEnter))
    if (watch) {
      shells[l.id] = l.pid
      watched[l.id] = l
      if (l.kind !== 'agent') shellCheckedAt[l.id] = now
    }
  })
  detectedAtStart = true
  if (checkDetected && Object.values(watched).some((l) => l.detected)) lastDetectedCheck = now
  if (!Object.keys(shells).length) return
  detectBusy = true
  try {
    const res = await window.shellApi.detectAgents({ shells })
    if (!res || !res.ok) return
    for (const [id, agentId] of Object.entries(res.agents || {})) {
      const l = findLeaf(id)
      if (!l || l !== watched[id]) continue // closed or replaced meanwhile
      // Its command line (the model may be in it: ollama run <model>, --model).
      const cmd = res.commands && typeof res.commands[id] === 'string' ? res.commands[id].slice(0, 2000) : null
      if (agentId && l.detectedCommand !== cmd) l.detectedCommand = cmd
      if (agentId && !l.detected && l.kind !== 'agent') becomeAgent(l, agentId)
      else if (agentId && l.detected && l.agentId !== agentId) becomeAgent(l, agentId)
      else if (!agentId && l.detected) becomeShell(l)
      // Started by hand with its skip-approvals option (claude
      // --dangerously-skip-permissions...): the red Yolo ring, as when Tessel
      // starts it in Yolo.
      if (agentId && l.detected) {
        const yolo = launchIsYolo(agentId, { args: cmd || '' })
        if (!!l.launchYolo !== yolo) l.launchYolo = yolo
      }
    }
  } finally {
    detectBusy = false
  }
}
function becomeAgent(leaf, agentId) {
  const preset = agents.value.find((a) => a.id === agentId)
  if (!leaf.detected) leaf.shellTitle = leaf.title
  leaf.detected = true
  leaf.kind = 'agent'
  leaf.agentId = agentId
  leaf.accent = (preset && preset.accent) || null
  leaf.title = (preset && preset.name) || agentId
  leaf.teamTools = teamToolsReady
  leaf.toolsVersion = teamToolsReady ? teamToolsVersion : null
  if (window.shellApi.log) window.shellApi.log('info', `detected ${leaf.title} started by hand in pane ${leaf.id}`)
}
function becomeShell(leaf) {
  leaf.kind = 'shell'
  leaf.agentId = null
  leaf.accent = null
  leaf.title = leaf.shellTitle || leaf.title
  leaf.detected = false
  delete leaf.shellTitle
  delete leaf.sessionOptions
  delete leaf.modelChoice
  delete leaf.detectedCommand
  delete leaf.launchYolo
  clearAgentStatus(leaf.id)
}
const detectTimer = setInterval(detectShellAgents, 4000)
onBeforeUnmount(() => clearInterval(detectTimer))

// The team tools' version now (server.cjs VERSION), once they are set up.
let teamToolsVersion = null
// Started with the team tools as they are now (an older version: restarted).
// Only a new tools API (the first two numbers of their version: new or
// changed tools) restarts agents; a fix (third number) is picked up by the
// next hook run or tool start without restarting anyone.
const toolsApi = (v) => String(v || '').split('.').slice(0, 2).join('.')
function hasCurrentTools(leaf) {
  return !!leaf.teamTools && (!teamToolsVersion || toolsApi(leaf.toolsVersion) === toolsApi(teamToolsVersion))
}

// The conversation each agent is really in, as its hooks report it (after
// /clear, /resume, a new conversation...): the pane follows it, so a restart
// or a reopened Tessel resumes that one, never the id found at launch.
const safeReportedId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{6,80}$/.test(id)
// paneId -> the conversation whose Claude Code inbox its hooks reported
// (agentInbox.js): reminders go there, never typed into the terminal.
const agentInboxes = {}
const inboxDownAt = {} // paneId -> when posting to its inbox last failed
async function followReportedSessions() {
  if (!window.shellApi.reportedSessions) return
  let reports = null
  try {
    reports = await window.shellApi.reportedSessions()
  } catch {
    return
  }
  if (!reports) return
  forEachWsLeaf((leaf) => {
    const r = reports[leaf.id]
    if (!r || leaf.kind !== 'agent' || r.agent !== leaf.agentId || !safeReportedId(r.sessionId)) {
      delete agentInboxes[leaf.id]
      return
    }
    // A report older than this pane's start belongs to an earlier agent in it
    // (its inbox is gone with it).
    if (leaf.launchedAt && r.at < leaf.launchedAt - 5000) {
      delete agentInboxes[leaf.id]
      return
    }
    if (r.inbox) agentInboxes[leaf.id] = r.sessionId
    else delete agentInboxes[leaf.id]
    if (r.sessionId === leaf.sessionId) return
    if (window.shellApi.log) window.shellApi.log('info', `${paneLabel(leaf)} (${leaf.id}) is now in conversation ${r.sessionId} (${r.source || 'reported'})`)
    leaf.sessionId = r.sessionId
  })
}
const sessionFollowTimer = setInterval(followReportedSessions, 5000)
onBeforeUnmount(() => clearInterval(sessionFollowTimer))
// The team tools are set up for Claude Code and Codex once a team exists
// (MCP server "tessel_team" + Claude Code hooks; listed in the MCP dialog).
let teamToolsNextTry = 0
let teamToolsBusy = false
let teamToolsFailed = ''
async function installTeamToolsOnce() {
  if (teamToolsReady || teamToolsBusy || Date.now() < teamToolsNextTry || !window.shellApi.installTeamTools) return
  teamToolsBusy = true
  let res = null
  try {
    res = await window.shellApi.installTeamTools()
  } catch (err) {
    res = { ok: false, errors: [err.message] }
  } finally {
    teamToolsBusy = false
  }
  if (res && res.ok) {
    teamToolsReady = true
    teamToolsVersion = res.version || null
    if (res.changed && res.changed.some((c) => c.includes('MCP server')))
      showToast(t('app.team.toolsReady', 'Team messages now go in the background, never into your terminals (MCP servers: tessel_team).'), { timeout: 10000 })
    return
  }
  // Not (fully) set up: say so once per failure, and try again in 5 minutes.
  teamToolsNextTry = Date.now() + 5 * 60 * 1000
  const why = (res && res.errors && res.errors[0]) || 'unknown error'
  if (why !== teamToolsFailed) {
    teamToolsFailed = why
    showToast(t('app.team.toolsFailed', 'Team messages are not set up yet: {{why}} Tessel will try again in 5 minutes.', { why }), { kind: 'error', timeout: 12000 })
  }
}

// Agents started before the team tools were set up do not have them (an
// agent CLI loads its MCP servers when it starts). Tessel restarts each one
// once, in place (same pane, number, team and task, conversation resumed),
// only when it is quiet, not waiting for an approval, and not in use.
// opts.resume: resume the conversation (default: when it has one);
// opts.forTools: restarted to load the team tools (it has them afterwards);
// opts.accountId: started on that account instead of its own (null: the
// system's sign-in); opts.hostAccount, on an SSH host: on that account
// folder there (undefined: the host's own sign-in).
// false: its terminal did not stop; null: it could not start again (the
// reason was already shown).
async function restartInPlace(leafId, opts = {}) {
  // One restart at a time per pane (the automatic one and the user's).
  if (restartingLeaves.has(leafId)) return false
  restartingLeaves.add(leafId)
  // An agent on an SSH host: it can take a few seconds there (its tools,
  // the agent check), so the pane says what it is doing meanwhile
  // (TerminalPane start-note; gone when the new terminal replaces it).
  const old = findLeaf(leafId)
  const onHost = !!(old && old.kind === 'agent' && old.remoteHostId && !old.notConnected)
  const onStartStep = (step) => {
    if (!onHost || findLeaf(leafId) !== old) return
    const host = remoteHostLabel(old.remoteHostId)
    const agent = old.title || old.agentId
    old.startNote =
      step === 'agent'
        ? t('app.remoteAgents.startingAgent', 'Starting on {{host}}… starting {{agent}}', { host, agent })
        : step === 'check'
          ? t('app.remoteAgents.startingCheck', 'Starting on {{host}}… checking {{agent}} there', { host, agent })
          : t('app.remoteAgents.startingTools', 'Starting on {{host}}… setting up tools', { host })
  }
  onStartStep('tools')
  try {
    return await restartInPlaceNow(leafId, onHost ? { ...opts, onStartStep } : opts)
  } finally {
    restartingLeaves.delete(leafId)
    if (onHost) delete old.startNote
  }
}

async function restartInPlaceNow(leafId, opts) {
  const old = findLeaf(leafId)
  if (!wsOfLeaf(leafId) || !old || old.kind !== 'agent' || !old.agentCommand) return false
  // A restored remote pane not connected yet: only Connect starts it (on
  // its host), never a restart here.
  if (old.notConnected) return false
  window.shellApi.killPty(leafId)
  // Wait until its terminal is really gone, so the new one gets the same id.
  let gone = false
  for (let i = 0; i < 40 && !gone; i++) {
    await new Promise((r) => setTimeout(r, 250))
    const a = await window.shellApi.attachPty(leafId, { probe: true }).catch(() => null)
    gone = !a || !a.ok
    if (!gone) window.shellApi.killPty(leafId)
  }
  // The pane was closed meanwhile: nothing to restart.
  if (!gone || findLeaf(leafId) !== old) return false
  dropBuffer(leafId)
  clearAgentStatus(leafId)
  const agent = { id: old.agentId, name: old.title, command: old.agentCommand, accent: old.accent }
  // Where it was started (a Codex conversation is found by its folder).
  const fresh = await createLeaf(old.shellId, agent, old.startDir || (wsOfLeaf(leafId) || {}).cwd, old.worktree, {
    id: leafId,
    sessionId: old.sessionId,
    accountId: 'accountId' in opts ? opts.accountId : old.accountId,
    // On an SSH host: its account folder there (opts.hostAccount undefined:
    // the host's own sign-in).
    hostAccount: 'hostAccount' in opts ? opts.hostAccount : old.hostAccount,
    sessionOptions: old.sessionOptions,
    permissions: firstStartPermissions(old),
    permissionMode: heldFirstStart(old) ? undefined : old.permissionMode,
    firstStart: heldFirstStart(old),
    resume: !!old.sessionId && opts.resume !== false,
    // On its SSH host again (its conversation is there), in its folder.
    ...(old.remoteHostId ? { remoteHostId: old.remoteHostId } : {}),
    ...(old.remoteHostId && old.remotePath ? { remotePath: old.remotePath } : {}),
    // Team messages waiting for it: its first prompt says so (see createLeaf).
    wake: { teamId: old.team || null, gen: (old.gen || 0) + 1 },
    // Its checks on an SSH host beside the terminal's creation, in one budget;
    // what it does, said in the pane meanwhile.
    restart: true,
    onStartStep: opts.onStartStep
  })
  if (!fresh) return null
  if (findLeaf(leafId) !== old) {
    // Closed while it was starting: do not leave its terminal running.
    window.shellApi.killPty(leafId)
    return false
  }
  Object.assign(fresh, {
    title: old.title,
    ...(old.titleSet ? { titleSet: true } : {}),
    ...(old.autoTitle && fresh.sessionId === old.sessionId ? { autoTitle: old.autoTitle } : {}),
    broadcast: old.broadcast,
    num: old.num, paneName: old.paneName,
    team: old.team,
    gen: (old.gen || 0) + 1,
    // A worker stays one, with its coordinator's cap; its own zoom stays too.
    ...(old.worker ? { worker: true } : {}),
    ...(old.maxPermissions === 'manual' ? { maxPermissions: 'manual' } : {}),
    ...(Number.isInteger(old.fontZoom) ? { fontZoom: old.fontZoom } : {}),
    restartedAt: Date.now(),
    // Its chat view stays (a restart or a wake is not the agent ending).
    ...(old.chatView ? { chatView: true } : {})
  })
  if (opts.forTools) {
    fresh.teamTools = true
    fresh.toolsVersion = teamToolsVersion
  }
  // A new terminal: its input line is empty (a draft typed in the old one is
  // gone), so reminders and restarts are not held back by it.
  setDraft(leafId, false)
  // The workspace it is in now (it may have been moved during the wait).
  const ws = wsOfLeaf(leafId)
  if (!ws) {
    window.shellApi.killPty(leafId)
    return false
  }
  ws.tree = replaceNode(ws.tree, leafId, () => fresh)
  return true
}

// --- Chat <-> terminal (pane menu > Open as chat, chat header > Open in terminal) ------
// The same conversation goes on in the other kind of pane: same pane id (its
// number, team, lead role, cards and messages stay addressed to it), same
// folder, model and effort, resumed by its id. Only one side runs it at a
// time: the old side is stopped before the new one resumes. Never more
// permissions: a pane that asked first keeps asking first.
// Chat <-> terminal while the agent works: the other side would stop it
// mid-turn, so the switch waits for the end of its turn (checked every
// second). Asked again while it waits: cancelled.
const pendingSwitch = reactive({}) // leafId -> 'chat' | 'terminal'
function switchBusy(leaf) {
  const st = leaf.kind === 'chat' ? chatPaneState(leaf) : paneState(leaf)
  return st === 'working' || st === 'approval'
}
const monitoringSwitch = {} // leaf id -> { to, at }: the first click on a pane with background tasks
function requestSwitch(leafId, to) {
  const leaf = findLeaf(leafId)
  if (!leaf) return false
  const name = leaf.paneName || leaf.title
  if (pendingSwitch[leafId] === to) {
    delete pendingSwitch[leafId]
    showToast(t('app.switch.cancelled', '{{name}} stays as it is.', { name }), { timeout: 4000 })
    return false
  }
  // Watching background tasks (a dev server, a sub-agent): the switch stops
  // its process and them with it. Said first; a second click goes anyway.
  const state = leaf.kind === 'chat' ? chatPaneState(leaf) : paneState(leaf)
  if (state === 'monitoring') {
    const asked = monitoringSwitch[leafId]
    if (!(asked && asked.to === to && Date.now() - asked.at < 10000)) {
      monitoringSwitch[leafId] = { to, at: Date.now() }
      showToast(t('app.switch.background', '{{name}} still has background tasks running: switching stops them. Click again to switch anyway.', { name }), { kind: 'warning', timeout: 8000 })
      return false
    }
    delete monitoringSwitch[leafId]
  }
  if (!switchBusy(leaf)) {
    delete pendingSwitch[leafId]
    return to === 'terminal' ? switchToTerminal(leafId) : switchToChat(leafId)
  }
  pendingSwitch[leafId] = to
  showToast(
    to === 'terminal'
      ? t('app.switch.waitTerminal', '{{name}} moves to a terminal when its turn ends (click again to cancel).', { name })
      : t('app.switch.waitChat', '{{name}} moves to a chat when its turn ends (click again to cancel).', { name }),
    { timeout: 6000 }
  )
  return false
}
const pendingSwitchTimer = setInterval(() => {
  for (const [id, to] of Object.entries(pendingSwitch)) {
    const leaf = findLeaf(id)
    const from = to === 'terminal' ? 'chat' : 'agent'
    if (!leaf || leaf.kind !== from) {
      delete pendingSwitch[id]
      continue
    }
    if (switchBusy(leaf)) continue
    delete pendingSwitch[id]
    if (to === 'terminal') switchToTerminal(id)
    else switchToChat(id)
  }
}, 1000)
onBeforeUnmount(() => clearInterval(pendingSwitchTimer))

async function switchToTerminal(leafId) {
  const old = findLeaf(leafId)
  if (!old || old.kind !== 'chat' || switchingLeaves.has(leafId)) return false
  const agent = agentById(old.agentId)
  // A chat on an SSH host goes on in a terminal there (its own install is
  // looked for there by the remote agent launch, not on this computer).
  const onHost = isRemotePath(old.cwd) ? parseRemotePath(old.cwd) : null
  if (isRemotePath(old.cwd) && !onHost) return false
  if (!agent || (!onHost && agent.available === false) || !agent.command) {
    showToast(t('app.switch.noAgent', '{{name}} is not available in a terminal here.', { name: old.agentId }), { kind: 'error' })
    return false
  }
  if (!old.sessionId) {
    showToast(t('app.switch.noSession', 'This chat has no conversation to continue yet.'), { kind: 'error' })
    return false
  }
  switchingLeaves.add(leafId)
  try {
    // Stopped first; its journal stays until the terminal is there (a
    // terminal that does not start leaves the chat as it was, to reopen).
    if (window.shellApi.chat) await window.shellApi.chat.close({ paneId: leafId }).catch(() => {})
    clearAgentStatus(leafId)
    const ws = wsOfLeaf(leafId)
    if (!ws || findLeaf(leafId) !== old) return false
    const sessionOptions = validPaneSessionOptions({ model: old.model || undefined, ...(old.effort ? { effort: old.effort } : {}) })
    // On a host: the agent launch there, in the chat's folder, resuming the
    // conversation by its id (its file is the host's, never looked up here).
    const where = onHost
      ? [null, null, { remoteHostId: onHost.hostId, remotePath: onHost.path, remoteSession: true, ...(hostAccountChoice(old.hostAccount) !== undefined ? { hostAccount: hostAccountChoice(old.hostAccount) } : {}) }]
      : [old.cwd || ws.cwd, old.worktree || null, { accountId: old.accountId }]
    const fresh = await createLeaf(selectedShell.value, agent, where[0], where[1], {
      id: leafId,
      sessionId: old.sessionId,
      ...where[2],
      ...(sessionOptions ? { sessionOptions } : {}),
      // The terminal follows Settings (Yolo, Yolo folders) like a new one;
      // a chat known to ask first, or a worker capped by its coordinator,
      // keeps asking first, and so does the first start of a chat from elsewhere.
      ...(old.chatPermissions === 'manual' || old.maxPermissions === 'manual' || heldFirstStart(old) ? { permissions: 'manual' } : {}),
      ...(heldFirstStart(old) ? { firstStart: true } : {}),
      // Claude Code: the chat's own mode (Ask, Accept edits, Plan), never
      // its default for new sessions (which may be auto).
      ...(old.agentId === 'claude' ? { permissionMode: heldFirstStart(old) ? 'default' : old.chatPermissionMode || 'default' } : {}),
      resume: true,
      wake: { teamId: old.team || null, gen: 1 }
    })
    if (!fresh) {
      showToast(t('app.switch.terminalFailed', 'The terminal did not start: the chat stays as it was.'), { kind: 'error' })
      return false
    }
    if (findLeaf(leafId) !== old) {
      window.shellApi.killPty(leafId)
      return false
    }
    Object.assign(fresh, { num: old.num, paneName: old.paneName, team: old.team, broadcast: false, restartedAt: Date.now() })
    // A worker stays one, with its coordinator's cap (back in a chat it applies again).
    if (old.worker) fresh.worker = true
    if (old.maxPermissions === 'manual') fresh.maxPermissions = 'manual'
    const now = wsOfLeaf(leafId)
    if (!now) {
      window.shellApi.killPty(leafId)
      return false
    }
    now.tree = replaceNode(now.tree, leafId, () => fresh)
    scheduleSave()
    // Its journal goes now: the conversation goes on in the terminal.
    if (window.shellApi.chat) await window.shellApi.chat.close({ paneId: leafId, forget: true }).catch(() => {})
    return true
  } finally {
    switchingLeaves.delete(leafId)
  }
}
async function switchToChat(leafId) {
  const old = findLeaf(leafId)
  if (!old || old.kind !== 'agent' || !CHAT_AGENTS.includes(old.agentId) || !old.sessionId || old.detected) return false
  // OpenCode's chat resumes its own session ids only (ses_…).
  if (old.agentId === 'opencode' && !/^ses_[A-Za-z0-9]{20,40}$/.test(old.sessionId)) return false
  if (switchingLeaves.has(leafId) || restartingLeaves.has(leafId)) return false
  const ws = wsOfLeaf(leafId)
  if (!ws) return false
  // An agent on an SSH host: its chat runs there too, in the folder its
  // terminal started in (Claude finds its conversation by that folder).
  // Checked before its terminal is stopped: a chat that cannot run there
  // leaves the terminal as it is.
  let hostRoot = null
  if (old.remoteHostId) {
    if (old.agentId === 'opencode') {
      showToast(t('app.chat.noOpencodeOnHost', 'OpenCode chats run on this computer only: open a terminal on the host to use OpenCode there.'), { kind: 'error' })
      return false
    }
    hostRoot = remoteRoot(old.remoteHostId, old.remotePath || '~')
    if (!hostRoot) return false
    const available = window.shellApi.chat && window.shellApi.chat.remoteAvailable ? await window.shellApi.chat.remoteAvailable().catch(() => false) : false
    if (!available) {
      showToast(t('app.switch.remoteChatUnavailable', 'Chats on an SSH host are not available in this version of Tessel yet: {{name}} stays in its terminal.', { name: old.paneName || old.title }), { kind: 'error', timeout: 8000 })
      return false
    }
    if (!hostShared(old.remoteHostId)) {
      showToast(t('app.switch.hostNotConnected', '{{host}} is not connected: {{name}} stays in its terminal.', { host: remoteHostLabel(old.remoteHostId), name: old.paneName || old.title }), { kind: 'error', timeout: 8000 })
      return false
    }
    if (findLeaf(leafId) !== old || switchingLeaves.has(leafId) || restartingLeaves.has(leafId)) return false
  }
  switchingLeaves.add(leafId)
  try {
    // Its terminal must be gone before the chat resumes the conversation.
    window.shellApi.killPty(leafId)
    let gone = false
    for (let i = 0; i < 40 && !gone; i++) {
      await new Promise((r) => setTimeout(r, 250))
      const a = await window.shellApi.attachPty(leafId, { probe: true }).catch(() => null)
      gone = !a || !a.ok
      if (!gone) window.shellApi.killPty(leafId)
    }
    if (!gone || findLeaf(leafId) !== old) {
      if (!gone) showToast(t('app.switch.stillRunning', '{{name}} could not be opened as a chat: its terminal did not stop. Try again.', { name: old.title }), { kind: 'error', timeout: 8000 })
      return false
    }
    dropBuffer(leafId)
    clearAgentStatus(leafId)
    const now = wsOfLeaf(leafId)
    if (!now) return false
    const leaf = makeChatLeaf({
      id: leafId,
      agentId: old.agentId,
      cwd: hostRoot || old.startDir || (old.worktree && old.worktree.path) || now.cwd,
      projectDir: hostRoot ? (now.remote && now.remote.hostId === old.remoteHostId ? remoteRoot(now.remote.hostId, now.remote.path) : null) || hostRoot : now.cwd || null,
      sessionId: old.sessionId,
      team: old.team || null
    })
    leaf.num = old.num
    leaf.paneName = old.paneName
    leaf.accountId = old.accountId
    // On an SSH host's account folder: the chat runs on it too.
    if (hostRoot && hostAccountChoice(old.hostAccount) !== undefined) leaf.hostAccount = hostAccountChoice(old.hostAccount)
    if (old.worktree) leaf.worktree = old.worktree
    const choice = old.modelChoice || old.sessionOptions || null
    if (choice && choice.model) leaf.model = choice.model
    if (choice && typeof choice.effort === 'string') leaf.effort = choice.effort
    // The chat follows Settings (Yolo, Yolo folders) like any new chat, as
    // a restart does; only a pane you set to ask first, a worker capped by
    // its coordinator, or the first start of a pane from elsewhere, keeps asking.
    if (old.permissions === 'manual' || old.maxPermissions === 'manual' || heldFirstStart(old)) leaf.maxPermissions = 'manual'
    // A worker stays one (its cap is kept across a Tessel restart only for a worker).
    if (old.worker) leaf.worker = true
    now.tree = replaceNode(now.tree, leafId, () => leaf)
    scheduleSave()
    return true
  } finally {
    switchingLeaves.delete(leafId)
  }
}
const switchingLeaves = new Set()

// --- A terminal agent's chat view (TerminalPane: pane menu > Switch to chat view) ---
// The agent keeps running in its terminal; the pane only shows its
// conversation as a chat over it (leaf.chatView, saved with the layout).
// What you write there reaches the terminal as any message of yours does
// (deliverToAgent: held during an approval or while a line is typed there).
// images: Tessel's copies of the attached images (their paths pasted
// first); command: 'paste' | 'type' (a slash command: typed, Enter, done).
// A message (not a command) waits for the end of the agent's turn as a card
// (onQueued(controls): heldDelivery's; onTyped(): its paste starts).
function sendFromChatView(leafId, text, { onDelivered, onFailed, onQueued, onTyped, images, command } = {}) {
  shellEnterAt[leafId] = Date.now()
  const leaf = findLeaf(leafId)
  const files = Array.isArray(images) ? images : []
  if (!leaf || leaf.kind !== 'agent' || !leaf.chatView || leaf.sleeping || !files.every(isPastedImageCopy) || (files.length && !chatViewTakesImages(leaf.agentId)) || (command && command !== 'paste' && command !== 'type')) {
    if (onFailed) onFailed()
    return false
  }
  const state = { typing: false, cancelled: false }
  const guard = () => {
    if (state.cancelled) return false
    state.typing = true
    if (onTyped) onTyped()
    return true
  }
  const held = command ? {} : { waitIdle: true, guard }
  const item = deliverToAgent(leafId, text, { source: 'you', onDelivered, onFailed, onDropped: onFailed, ...held, ...(files.length ? { images: files } : {}), ...(command ? { command } : {}) })
  if (item && !command && onQueued) onQueued(heldDelivery(leafId, item, state))
  return true
}
// Its agent really ended (not stopped by a restart, a wake, a sleep or a
// switch here): the pane shows its terminal again.
function chatViewEnded(leafId) {
  const leaf = findLeaf(leafId)
  if (!leaf || !leaf.chatView || leaf.sleeping || restartingLeaves.has(leafId) || switchingLeaves.has(leafId)) return false
  delete leaf.chatView
  return true
}

// --- Agent sleep (Settings > Agents, after Orca's) ---------------------------------
// An agent idle for a while (its conversation saved, not in a team, nothing
// typed in it, not the pane you are in) has its terminal stopped to free
// memory; its pane stays, marked asleep. Opening the pane wakes it: the agent
// starts again in the same pane and resumes its conversation. Checked every
// minute; a pane must qualify twice in a row (a minute apart).
const SLEEP_TICK_MS = 60 * 1000
const sleepCandidates = {} // leafId -> signature seen at the last check
function sleepSignature(leaf) {
  const t = trackedState[leaf.id]
  return `${leaf.sessionId}|${t ? t.since : ''}|${lastUserKey[leaf.id] || 0}`
}
const sleepWhy = {} // leafId -> why it stays awake ('' when it may sleep)
// -> '' when this pane may sleep now, else why not.
function canSleep(leaf, ws, now) {
  const info = agentStates.value[leaf.id]
  const t = trackedState[leaf.id]
  return sleepBlocker({
    leaf: { ...leaf, inTeam: !!(leaf.team && teamById(leaf.team)) },
    resumable: !!sessionKind({ id: leaf.agentId }) && safeSessionId(leaf.sessionId),
    state: info ? info.state : null,
    // Only a state the agent's own hooks confirmed (never one estimated
    // from its screen): stopping a terminal needs that proof.
    confirmed: !!(leaf.agentLaunchToken && agentStateKnown(leaf.id, leaf.agentLaunchToken)),
    trackedState: t ? t.state : null,
    since: t ? t.since : NaN,
    lastKey: lastUserKey[leaf.id] || 0,
    draft: !!(userDraft[leaf.id] || draftUnknown[leaf.id]),
    // The pane you are in (the shown workspace's active pane) stays awake,
    // even with Tessel in the background (opening a pane is what wakes it).
    active: ws.id === currentWsId.value && leaf.id === activeId.value,
    restarting: restartingLeaves.has(leaf.id),
    minutes: settings.agentSleepMinutes,
    now
  })
}
async function sleepTick() {
  if (!settings.agentSleep) {
    for (const k of Object.keys(sleepCandidates)) delete sleepCandidates[k]
    return
  }
  const now = Date.now()
  for (const ws of workspaces.value) {
    forEachLeaf(ws.tree, (leaf) => {
      const why = canSleep(leaf, ws, now)
      // Why an agent stays awake, in the log when it changes (agents only).
      if (leaf.kind === 'agent' && sleepWhy[leaf.id] !== why) {
        sleepWhy[leaf.id] = why
        if (why && window.shellApi.log) window.shellApi.log('info', `agent sleep: ${paneLabel(leaf)} stays awake: ${why}`)
      }
      if (why) {
        delete sleepCandidates[leaf.id]
        return
      }
      const sig = sleepSignature(leaf)
      if (sleepCandidates[leaf.id] === sig) {
        delete sleepCandidates[leaf.id]
        putToSleep(leaf)
      } else sleepCandidates[leaf.id] = sig
    })
  }
}
function putToSleep(leaf, why = `idle ${settings.agentSleepMinutes} min`) { // i18n-ignore
  // Not connected (a restored remote pane): nothing runs, nothing to stop.
  // A Live Share pane runs on the host's computer.
  if (leaf.notConnected || leaf.agentMissing || liveShare.isGuestLeaf(leaf)) return
  leaf.sleeping = { at: Date.now() }
  window.shellApi.killPty(leaf.id)
  if (window.shellApi.log) window.shellApi.log('info', `agent sleep: ${paneLabel(leaf)} asleep (${why})`)
}
// Opening a sleeping pane (or its Wake button): the same pane, the
// conversation resumed.
async function wakeLeaf(leafId) {
  sleptWhileOpen.delete(leafId)
  const leaf = findLeaf(leafId)
  if (!leaf || !leaf.sleeping || restartingLeaves.has(leafId)) return
  const ok = leaf.kind === 'agent' ? await restartInPlace(leafId, { resume: true }) : await wakeShell(leafId)
  if (!ok && findLeaf(leafId) === leaf) showToast(t('app.sleep.wakeFailed', '{{name}} could not be woken: try Wake again.', { name: leaf.paneName || leaf.title }), { kind: 'error', timeout: 8000 })
}
// A terminal asleep (since launch, Settings > General, or from the sidebar's
// Sleep): a new shell in the same pane and folder, what it showed last time
// above it.
async function wakeShell(leafId) {
  if (restartingLeaves.has(leafId)) return false
  restartingLeaves.add(leafId)
  try {
    const old = findLeaf(leafId)
    const ws = wsOfLeaf(leafId)
    if (!old || !ws || old.kind === 'agent') return false
    const fresh = await createLeaf(old.shellId, null, ws.cwd, old.worktree, {
      id: leafId,
      savedOutput: old.restoredText || '',
      startDir: old.startDir,
      keepOnFailure: true,
      ...(old.remoteHostId ? { remoteHostId: old.remoteHostId } : {}),
      ...(old.remoteHostId && old.remotePath ? { remotePath: old.remotePath } : {})
    })
    if (!fresh) return false
    if (findLeaf(leafId) !== old) {
      // Closed while it was starting: do not leave its terminal running.
      window.shellApi.killPty(leafId)
      return false
    }
    Object.assign(fresh, {
      title: old.title,
      ...(old.titleSet ? { titleSet: true } : {}),
      ...(old.autoTitle ? { autoTitle: old.autoTitle } : {}),
      ...(Number.isInteger(old.fontZoom) ? { fontZoom: old.fontZoom } : {}),
      broadcast: old.broadcast,
      num: old.num,
      paneName: old.paneName,
      team: old.team
    })
    // The workspace it is in now (it may have been moved during the wait).
    const now = wsOfLeaf(leafId)
    if (!now) {
      window.shellApi.killPty(leafId)
      return false
    }
    now.tree = replaceNode(now.tree, leafId, () => fresh)
    return true
  } finally {
    restartingLeaves.delete(leafId)
  }
}
// A sleeping pane you open wakes up. Not one you just put to sleep while in
// it (sleepPanes), until you leave it. Not one held since a layout came from
// elsewhere: being shown is not a click, its button wakes it.
const wakesWhenOpened = (leaf) => !!leaf && !!leaf.sleeping && leaf.sleeping.held !== true
watch(
  () => {
    const leaf = activeId.value ? findLeaf(activeId.value) : null
    return wakesWhenOpened(leaf) ? leaf.id : null
  },
  (id) => {
    if (id && !sleptWhileOpen.has(id)) wakeLeaf(id)
  }
)
watch(activeId, (id, old) => {
  if (old && old !== id) sleptWhileOpen.delete(old)
})
const sleepTimer = setInterval(sleepTick, SLEEP_TICK_MS)
onBeforeUnmount(() => clearInterval(sleepTimer))

// Safe wake-up: an idle agent does not read its team messages by itself (it
// reads them when it works). When messages have waited 10 s, Tessel types
// ONE short reminder line into its terminal, only when the agent is quiet
// (no approval, no usage limit, nothing else being typed there) and the user
// is not in that pane nor typed there in the last 30 s. The messages
// themselves stay in the background. One pointer per batch of mail, Enter
// pressed apart, tried again 3 times 30 s apart while the mail stays unread
// and the agent idle (teamPointer, src/renderer/src/teamDelivery.js).
const WAKE_AFTER_MS = 10000 // an idle agent does not read by itself: remind it soon
const USER_AWAY_MS = 30000
// A reminder that did not work (the messages are still unread 5 minutes
// later, say its team tools were down) is sent again; an agent restarted
// since (gen) gets one at once.
const REWAKE_AFTER_MS = 5 * 60 * 1000
const WAKE_AFTER_RESTART_MS = 2 * 60 * 1000
const wakeState = {} // leafId -> { since, woken, wokenAt, gen }
// The user is not in this pane, has no line in progress there, and has not
// typed there for 30 s. anyState: also when its state is not confirmed
// (Settings > Orchestration, wake agents even without confirmation).
function wakeAllowed(id, anyState = false) {
  const leaf = findLeaf(id)
  if (!anyState && leaf && managedAgentStatus(leaf) && !agentStateKnown(id, leaf.agentLaunchToken)) return false
  if (id === activeId.value && document.hasFocus()) return false
  // A draft Codex's screen proves gone (its empty-prompt placeholder is back:
  // sent, cleared, or never a draft at all) no longer holds reminders back.
  if (userDraft[id] && Date.now() - (lastUserKey[id] || 0) >= USER_AWAY_MS && inputShownEmpty(id)) setDraft(id, false)
  if (userDraft[id]) return false
  // Unknown line: shown empty on screen now = known empty from here on (the
  // user's next key is tracked again by noteUserInput).
  if (draftUnknown[id]) {
    if (!inputShownEmpty(id)) return false
    setDraft(id, false) // proven empty: recorded as known empty
  }
  return Date.now() - (lastUserKey[id] || 0) >= USER_AWAY_MS
}

// Proof on screen that an agent's input line is empty: Codex shows its
// placeholder "Ask Codex to do anything" only when nothing is typed there.
// (Claude Code has no such sign: an unknown line there stays unknown.)
function inputShownEmpty(id) {
  const leaf = findLeaf(id)
  const pane = getPane(id)
  if (!leaf || leaf.agentId !== 'codex' || !pane || !pane.promptShowsPlaceholder) return false
  // Read from the terminal itself, not from text: the cursor's line is the
  // "›" prompt, the cursor sits at its start (nothing typed) and what follows
  // is drawn dim (the placeholder, not the same words typed).
  return pane.promptShowsPlaceholder('›')
}
// Messages wait for an agent whose state Tessel cannot confirm (a Codex
// relaunched in place reports nothing before its next turn): Tessel does not
// type into it on its own, it asks you once (a toast with a button), unless
// Settings > Orchestration says to wake agents even without confirmation.
function offerWake(leaf, _count) {
  if (!settings.teamWakeUps || leaf.kind !== 'agent' || !leaf.teamTools) return
  const w = (wakeState[leaf.id] = wakeState[leaf.id] || { since: Date.now(), woken: false, gen: leaf.gen || 0 })
  if (w.offered || Date.now() - w.since < WAKE_AFTER_MS) return
  w.offered = true
  const launchToken = leaf.agentLaunchToken
  const sessionId = leaf.sessionId
  // Typed: no count, no digit (a menu open in the agent took a "1" as its
  // answer). The same words as teamDelivery's pointer.
  const reminder = '[Tessel] You have new team messages: read them with team_inbox.' // i18n-ignore
  showToast(
    t('app.team.wakeOffer', '{{name}} has team messages waiting, but Tessel cannot confirm it is idle (it was just restarted), so it did not type anything.', {
      name: paneLabel(leaf)
    }),
    {
      kind: 'attention',
      timeout: 30000,
      action: {
        label: t('app.team.wakeOfferAction', 'Send it the reminder'),
        run: () => {
          // Checked at the click AND again right before it is typed (it can
          // wait while you type): the same launch, session and team,
          // messages still unread, nothing to approve, no line of yours
          // waiting there. Stale by then: dropped, never typed elsewhere.
          const team = leaf.team
          const stillFine = () => {
            const now = findLeaf(leaf.id)
            if (!now || now.agentLaunchToken !== launchToken || now.sessionId !== sessionId || now.team !== team) return false
            return !!(teamUnread[leaf.id] || 0) && !approvals[leaf.id] && !awaitingApproval(leaf.id) && !userDraft[leaf.id] && !unsent[leaf.id]
          }
          if (!stillFine()) return
          deliverToAgent(leaf.id, reminder, { source: 'user', scope: 'wake', teamId: team, guard: stillFine, dropIfNotNow: true })
          if (window.shellApi.log) window.shellApi.log('info', `team tools: reminder sent to ${paneLabel(leaf)} (${leaf.id}) at the user's request`)
        }
      }
    }
  )
}
// A Claude Code whose state is not confirmed yet (just started, no turn):
// its own inbox queues the reminder inside Claude (nothing typed), so it
// is used when it belongs to the pane's current session. Its state stays
// unconfirmed; a failed inbox never falls back to typing (the toast asks
// you instead). One try per episode, again after REWAKE_AFTER_MS.
function inboxWake(leaf, count) {
  if (!settings.teamWakeUps || leaf.agentId !== 'claude' || !leaf.teamTools) return false
  if (!leaf.sessionId || agentInboxes[leaf.id] !== leaf.sessionId || !window.shellApi.agentInbox) return false
  if (Date.now() - (inboxDownAt[leaf.id] || 0) < REWAKE_AFTER_MS) return false
  const w = (wakeState[leaf.id] = wakeState[leaf.id] || { since: Date.now(), woken: false, gen: leaf.gen || 0 })
  if (w.inboxAt && Date.now() - w.inboxAt < REWAKE_AFTER_MS) return true
  if (Date.now() - w.since < WAKE_AFTER_MS) return true
  w.inboxAt = Date.now()
  const sessionId = leaf.sessionId
  const reminder = `[Tessel] You have ${count} new team message${count > 1 ? 's' : ''}: read ${count > 1 ? 'them' : 'it'} with team_inbox.` // i18n-ignore
  window.shellApi
    .agentInbox({ paneId: leaf.id, sessionId, text: reminder })
    .then((res) => {
      if (res && res.ok) {
        if (window.shellApi.log) window.shellApi.log('info', `team tools: reminded ${paneLabel(leaf)} (${leaf.id}) of ${count} waiting message(s) through its inbox (state not confirmed yet)`)
        return
      }
      inboxDownAt[leaf.id] = Date.now()
      offerWake(leaf, count)
    })
    .catch(() => {
      inboxDownAt[leaf.id] = Date.now()
      offerWake(leaf, count)
    })
  return true
}
// Tessel launched this pane with a first prompt about its waiting messages
// (createLeaf, opts.wake): that was its reminder for them, so neither a
// typed one nor the toast follows for the same messages (a new one only
// after it has read everything, or REWAKE_AFTER_MS later if they still wait).
function noteLaunchWake(id, gen) {
  const now = Date.now()
  wakeState[id] = { since: now, woken: true, wokenAt: now, gen: gen || 0, offered: true, launchPrompt: true }
}
// How many team messages wait for a pane Tessel is about to launch: the
// last count seen, else (Tessel just started, nothing polled yet) its
// team's channel read now. 0 when unknown.
async function unreadAtLaunch(id, teamId) {
  if (teamUnread[id]) return teamUnread[id]
  const team = teamId ? teams.value.find((x) => x.id === teamId) : null
  const dir = team && team.channelDir
  if (!dir || !window.shellApi.channel || !window.shellApi.channel.poll) return 0
  try {
    // availableIds []: only the counts, nothing handed out for delivery (a
    // message taken in now gets its sender from the channel's membership).
    const res = await window.shellApi.channel.poll({ dir, teamId: team.id, availableIds: [] })
    return (res && res.ok && res.unreadCounts && res.unreadCounts[id]) || 0
  } catch {
    return 0
  }
}
function wakeIfNeeded(leaf) {
  // Its pointed mail is read: the pointer's delivery is confirmed (logged).
  if (!teamUnread[leaf.id] && teamPointer.state(leaf.id)) teamPointer.notify(leaf.id)
  if (managedAgentStatus(leaf) && !agentStateKnown(leaf.id, leaf.agentLaunchToken)) {
    const waiting = teamUnread[leaf.id] || 0
    if (!waiting) delete wakeState[leaf.id]
    else if (inboxWake(leaf, waiting)) return
    // Settings > Orchestration: typed like for a confirmed agent (the same
    // checks, again right before typing), else the user is asked.
    else if (settings.teamWakeUnconfirmed) typeWake(leaf, waiting, true)
    else offerWake(leaf, waiting)
    return
  }
  const count = teamUnread[leaf.id] || 0
  if (!count) {
    delete wakeState[leaf.id]
    return
  }
  typeWake(leaf, count, false)
}
// The reminder typed into the agent's terminal: a pointer to its inbox, by
// teamPointer (text, then Enter apart, a watermark, a bounded retry, logged
// step by step as "team delivery: ..."). unconfirmed: its state is not
// confirmed by its hooks (only with the setting on).
function typeWake(leaf, count, unconfirmed) {
  // Off in Settings: the messages stay in the background, never typed into
  // the terminal; the agent reads them when it next works.
  if (!settings.teamWakeUps) return
  // Only an agent that has the team tools to read them.
  if (leaf.kind !== 'agent' || !leaf.teamTools) return
  const w = (wakeState[leaf.id] = wakeState[leaf.id] || { since: Date.now(), woken: false, gen: leaf.gen || 0 })
  if ((leaf.gen || 0) !== w.gen) {
    w.gen = leaf.gen || 0
    w.woken = false
    w.launchPrompt = false
  }
  // Claude Code with its own inbox: the reminder goes there (it starts a turn
  // by itself), so the user's input line and prompts are never touched. It
  // failed lately (older Claude Code, process gone): typed as before.
  if (
    !unconfirmed &&
    leaf.agentId === 'claude' &&
    leaf.sessionId &&
    agentInboxes[leaf.id] === leaf.sessionId &&
    window.shellApi.agentInbox &&
    Date.now() - (inboxDownAt[leaf.id] || 0) >= REWAKE_AFTER_MS
  ) {
    if (w.woken && Date.now() - (w.wokenAt || 0) < REWAKE_AFTER_MS) return
    if (Date.now() - w.since < WAKE_AFTER_MS) return
    const t = trackedState[leaf.id]
    if (!t || t.state !== 'idle') return
    if (approvals[leaf.id] || limits[leaf.id] || pendingMessages[leaf.id] || unsent[leaf.id] || delivering.has(leaf.id) || restartingLeaves.has(leaf.id)) return
    w.woken = true
    w.wokenAt = Date.now()
    const reminder = `[Tessel] You have ${count} new team message${count > 1 ? 's' : ''}: read ${count > 1 ? 'them' : 'it'} with team_inbox.` // i18n-ignore
    const failed = (why) => {
      inboxDownAt[leaf.id] = Date.now()
      if (wakeState[leaf.id]) wakeState[leaf.id].woken = false // typed on the next round
      if (window.shellApi.log) window.shellApi.log('warn', `team tools: ${paneLabel(leaf)} (${leaf.id}) inbox unreachable (${why}); the reminder is typed instead`)
    }
    window.shellApi
      .agentInbox({ paneId: leaf.id, sessionId: leaf.sessionId, text: reminder })
      .then((res) => {
        if (!res || !res.ok) return failed((res && res.error) || 'no answer')
        if (window.shellApi.log) window.shellApi.log('info', `team tools: reminded ${paneLabel(leaf)} (${leaf.id}) of ${count} waiting message(s) through its inbox`)
      })
      .catch((err) => failed(err && err.message))
    return
  }
  teamPointer.notify(leaf.id)
}
// Why a pointer cannot be typed into this pane now ('' when it can). Only an
// agent pane (never the user's own terminal) with the team tools, whose idle
// was observed (its hooks, or Codex's rollout turn end), with nothing on
// screen to approve, no usage limit, no other message being typed there,
// and the user away from it. A state not confirmed yet: only with
// Settings > Orchestration > wake agents even without confirmation, and not
// just after its launch.
// ownPointer: only Tessel's own pointer waits in the input box, so the Enter
// that sends it may go even with the user in the pane.
function pointerBlocked(id, ownPointer = false) {
  const leaf = findLeaf(id)
  if (!leaf) return 'pane closed'
  if (!settings.teamWakeUps) return 'wake-ups are off in Settings'
  if (leaf.kind !== 'agent' || !leaf.teamTools) return 'not an agent pane with the team tools'
  // On an SSH host only some agents get the tools, and one whose tools never
  // connected (remoteToolsNote) could not read the messages either.
  if (leaf.remoteHostId && !REMOTE_TOOLS_AGENTS.includes(leaf.agentId)) return 'its agent has no Tessel tools on the host'
  if (leaf.remoteToolsNote) return 'its Tessel tools are not connected on the host'
  if (leaf.sleeping) return 'asleep'
  if (leaf.notConnected) return 'not connected'
  if (leaf.agentMissing) return 'its agent is not installed on the host'
  if (restartingLeaves.has(id)) return 'being restarted'
  const now = Date.now()
  const w = wakeState[id]
  if (w && now - w.since < WAKE_AFTER_MS) return 'the messages are new (it may read them by itself)'
  // Launched with a first prompt about these messages (noteLaunchWake).
  if (w && w.launchPrompt && w.woken && now - (w.wokenAt || 0) < REWAKE_AFTER_MS) return 'launched with a prompt about these messages'
  const unconfirmed = !!(leaf.agentLaunchToken && !agentStateKnown(id, leaf.agentLaunchToken))
  const t = trackedState[id]
  if (unconfirmed) {
    if (!settings.teamWakeUnconfirmed) return 'its state is not confirmed (Settings: wake agents even without confirmation is off)'
    if (t && !['idle', 'unknown'].includes(t.state)) return `state ${t.state}` // i18n-ignore
    if (awaitingApproval(id)) return 'waiting for an approval'
    const startedAt = leaf.restartedAt || leaf.launchedAt
    if (startedAt && now - startedAt < WAKE_AFTER_RESTART_MS) return 'just started'
  } else {
    if (!t || t.state !== 'idle') return `not idle (${t ? t.state : 'no state yet'})` // i18n-ignore
    // Just restarted: it is still loading (a line typed now can stay unsent).
    if (leaf.restartedAt && now - leaf.restartedAt < WAKE_AFTER_RESTART_MS) return 'just restarted'
  }
  if (approvals[id]) return 'waiting for an approval'
  if (limits[id]) return 'at its usage limit'
  if (pendingMessages[id] || unsent[id] || delivering.has(id)) return 'another message is being typed there'
  if (!ownPointer && !wakeAllowed(id, unconfirmed)) return 'the user is in this pane or typed there lately'
  return ''
}

const restartedForTools = new Set()
let restarting = false
async function restartForTeamTools() {
  if (!teamToolsReady || restarting) return
  const now = Date.now()
  for (const team of teams.value) {
    for (const leaf of teamMembers(team.id)) {
      if (leaf.kind !== 'agent' || leaf.agentMissing || hasCurrentTools(leaf) || restartedForTools.has(leaf.id)) continue
      // Only an agent that gets the tools (Claude Code, Codex) and whose
      // conversation Tessel can resume for sure: a quiet terminal is no proof
      // there is nothing to keep. Otherwise it is left running, and it says so.
      if (!['claude', 'codex'].includes(leaf.agentId) || !leaf.sessionId) {
        // Decided once: this agent is never restarted in this session.
        {
          restartedForTools.add(leaf.id)
          const why = ['claude', 'codex'].includes(leaf.agentId) ? 'its conversation could not be found to resume it' : 'it does not use the team tools'
          if (window.shellApi.log) window.shellApi.log('info', `team tools: left ${paneLabel(leaf)} (${leaf.id}) running: ${why}`)
        }
        continue
      }
      const tracked = trackedState[leaf.id]
      const quiet = tracked && tracked.state === 'idle' && now - tracked.since > 60000
      // Nor over a line that may hold an unsent draft: not known to be empty
      // (after a reload, or history recalled) and not proven empty on screen.
      const draftMaybe = !!userDraft[leaf.id] || (!!draftUnknown[leaf.id] && !inputShownEmpty(leaf.id))
      const inUse = (leaf.id === activeId.value && document.hasFocus()) || userIsTyping(leaf.id) || draftMaybe
      if (!quiet || inUse || approvals[leaf.id] || pendingMessages[leaf.id] || unsent[leaf.id] || delivering.has(leaf.id)) continue
      if (managedAgentStatus(leaf) && !agentStateKnown(leaf.id, leaf.agentLaunchToken)) continue
      // A reminder was typed there a moment ago: its Enter could reach the
      // new agent (Codex took one as "Update now").
      if (wakeState[leaf.id] && now - (wakeState[leaf.id].wokenAt || 0) < 60000) continue
      restarting = true
      restartedForTools.add(leaf.id)
      const title = paneLabel(leaf)
      try {
        const ok = await restartInPlace(leaf.id, { forTools: true })
        if (window.shellApi.log)
          window.shellApi.log(ok ? 'info' : 'error', `team tools: ${ok ? 'restarted' : 'could not restart'} ${title} (${leaf.id}) in place`)
        if (ok) showToast(t('app.team.toolsRestarted', 'Restarted {{pane}} so it has the latest team tools. Its conversation continues.', { pane: title }), { timeout: 6000 })
      } finally {
        restarting = false
      }
      return // one at a time
    }
  }
}

// --- Agent CLI updates (Settings > Agents) ------------------------------------------
// The main process finds which installed agents have a newer version
// (agentUpdates.js). An update runs in the background in the main process
// (agentUpdateRunner.js: output in the install log, result reported, kept in
// the update history), or in a new pane when asked (Run in a terminal). Panes running that agent then restart in
// place with their conversation resumed, each only at a safe moment (idle,
// nothing typed, no approval or limit, not the pane you are in: see
// src/shared/agentUpdatePlan.js); until then they wait, and you are told
// which. On Windows a running CLI can lock its own files (npm EBUSY/EPERM):
// then Tessel waits until every pane running it is safe to stop, stops them,
// runs the update again and relaunches each one in place, resumed.
const agentUpdateInfo = ref(null) // { checkedAt, agents: { id: row } }
const agentUpdateJobs = reactive({}) // agentId -> job (see startAgentUpdate)
const agentUpdateHistory = ref({ entries: [], last: {} }) // main's agentUpdateHistory.js
const restartAfterUpdate = reactive({}) // leafId -> { agentId, version }
const UPDATE_TICK_MS = 10 * 1000
const autoUpdateTried = {} // agentId -> version tried automatically (once)
let updateTickBusy = false

function agentPanesOf(agentId) {
  const out = []
  for (const ws of workspaces.value) {
    forEachLeaf(ws.tree, (leaf) => {
      if (leaf.kind === 'agent' && leaf.agentId === agentId && leaf.agentCommand) out.push({ leaf, ws })
    })
  }
  return out
}
function paneUpdateBlocker(leaf, ws, now = Date.now()) {
  const info = agentStates.value[leaf.id]
  const t = trackedState[leaf.id]
  const w = wakeState[leaf.id]
  return updateBlocker({
    pane: leaf,
    resumable: !!sessionKind({ id: leaf.agentId }) && safeSessionId(leaf.sessionId),
    managed: managedAgentStatus(leaf),
    confirmed: !!(leaf.agentLaunchToken && agentStateKnown(leaf.id, leaf.agentLaunchToken)),
    state: info ? info.state : null,
    trackedState: t ? t.state : null,
    since: t ? t.since : NaN,
    approval: !!approvals[leaf.id] || awaitingApproval(leaf.id),
    limited: !!limits[leaf.id],
    draft: !!userDraft[leaf.id] || (!!draftUnknown[leaf.id] && !inputShownEmpty(leaf.id)),
    lastKey: lastUserKey[leaf.id] || 0,
    focused: ws.id === currentWsId.value && leaf.id === activeId.value && document.hasFocus(),
    delivering: delivering.has(leaf.id) || !!pendingMessages[leaf.id] || !!unsent[leaf.id],
    recentReminder: !!(w && now - (w.wokenAt || 0) < 60000),
    restarting: restartingLeaves.has(leaf.id),
    now
  })
}
function updatePlanFor(agentId) {
  const now = Date.now()
  return planUpdate(
    agentPanesOf(agentId).map(({ leaf, ws }) => ({
      id: leaf.id,
      label: paneLabel(leaf),
      sleeping: !!leaf.sleeping,
      blocker: paneUpdateBlocker(leaf, ws, now)
    }))
  )
}
// Updates running now (the status bar shows them).
const agentUpdatingNow = computed(() =>
  Object.values(agentUpdateJobs)
    .filter((j) => ['updating', 'retrying'].includes(j.phase))
    .map((j) => ({ id: j.agentId, name: j.name }))
)
const agentUpdateCount = computed(() => {
  const rows = agentUpdateInfo.value ? Object.values(agentUpdateInfo.value.agents || {}) : []
  return rows.filter((r) => r.update).length
})

// An agent's new version can offer new models (Codex lists only those its
// version knows): its model list is asked again once per installed version.
const MODEL_VERSIONS_KEY = 'tessel.modelListVersions'
function refreshModelsOnNewVersion(list) {
  let seen = {}
  try {
    seen = JSON.parse(localStorage.getItem(MODEL_VERSIONS_KEY) || '{}') || {}
  } catch {
    seen = {}
  }
  let changed = false
  for (const [id, a] of Object.entries(list || {})) {
    const version = a && typeof a.installed === 'string' ? a.installed.slice(0, 40) : ''
    if (!version || seen[id] === version || !canProbeModels(id)) continue
    seen[id] = version
    changed = true
    const command = (settings.agentPrefs && settings.agentPrefs[id] && settings.agentPrefs[id].command) || ''
    Promise.resolve(refreshModels(id, command)).catch(() => {})
  }
  if (!changed) return
  try {
    localStorage.setItem(MODEL_VERSIONS_KEY, JSON.stringify(seen))
  } catch {
    /* asked again next time */
  }
}
function applyAgentUpdateInfo(r, { announce = true } = {}) {
  if (!r || !r.agents) return
  agentUpdateInfo.value = { checkedAt: r.checkedAt, agents: r.agents }
  refreshModelsOnNewVersion(r.agents)
  // Told once per new version (the main process remembers which).
  const found = announce && Array.isArray(r.newlyFound) ? r.newlyFound : []
  if (!found.length) return
  const list = found.map((f) => `${f.name} ${f.installed} → ${f.latest}`).join(', ')
  inboxNote('info', found.length === 1 ? t('app.agentUpdate.availableFor', 'Update available for {{name}}', { name: found[0].name }) : t('app.agentUpdate.availableCount', '{{count}} agent updates available', { count: found.length }), list, null)
  showToast(found.length === 1 ? t('app.agentUpdate.availableOne', 'Agent update available: {{list}}.', { list }) : t('app.agentUpdate.availableMany', 'Agent updates available: {{list}}.', { list }), {
    kind: 'attention',
    timeout: 12000,
    action: { label: t('app.common.show', 'Show'), run: () => openSettingsAt('agents') }
  })
}
async function checkAgentUpdates({ force = true, quiet = false } = {}) {
  const api = window.shellApi.agentUpdates
  if (!api) return null
  const r = await api.check({ force }).catch((err) => ({ error: err && err.message }))
  if (r && r.error && !quiet) showToast(t('app.agentUpdate.checkFailed', 'Could not check for agent updates: {{error}}', { error: r.error }), { kind: 'error', timeout: 8000 })
  if (r && !r.error && !quiet) {
    const n = Object.values(r.agents || {}).filter((a) => a.update).length
    if (!n) showToast(t('app.agentUpdate.upToDate', 'Your agents are up to date.'), { timeout: 4000 })
  }
  return r
}
if (window.shellApi.agentUpdates) {
  window.shellApi.agentUpdates.status().then((r) => r && applyAgentUpdateInfo(r, { announce: false })).catch(() => {})
  const off = window.shellApi.agentUpdates.onChanged((r) => applyAgentUpdateInfo(r))
  onBeforeUnmount(() => off && off())
  // The update history (Settings > Agents), kept by the main process.
  if (window.shellApi.agentUpdates.history) {
    window.shellApi.agentUpdates.history().then((h) => h && (agentUpdateHistory.value = h)).catch(() => {})
    const offHistory = window.shellApi.agentUpdates.onHistory((h) => h && (agentUpdateHistory.value = h))
    onBeforeUnmount(() => offHistory && offHistory())
  }
}

function logUpdate(level, text) {
  if (window.shellApi.log) window.shellApi.log(level, `agent update: ${text}`)
}

// Update one agent (Update button, Update all, or automatically). A job:
// { agentId, name, phase, from, target, via, paneId, retried, paused,
//   waiting, manual, auto, toldWaiting, kind, detail, file, inUse }. Phases:
// updating, waiting-stop (its files are locked: waiting until every pane
// running it may be stopped), retrying (stopped, updating again), restarting
// (updated; panes waiting for a safe moment to restart), done, failed.
// via: 'background' (the main process runs it, no pane: agentUpdateRunner.js)
// or 'pane' (Run in a terminal, for troubleshooting).
async function startAgentUpdate(agentId, { auto = false, pane = false } = {}) {
  const row = agentUpdateInfo.value && agentUpdateInfo.value.agents[agentId]
  if (!row || !row.update || !Array.isArray(row.steps) || !row.steps.length) return false
  const job = agentUpdateJobs[agentId]
  if (job && !['done', 'failed'].includes(job.phase)) {
    if (!auto) showToast(t('app.agentUpdate.already', '{{name}} is already being updated.', { name: row.name }), { timeout: 4000 })
    return false
  }
  const background = !pane && !!(window.shellApi.agentUpdates && window.shellApi.agentUpdates.run)
  agentUpdateJobs[agentId] = {
    agentId,
    name: row.name,
    phase: 'updating',
    from: row.installed,
    target: row.latest,
    via: background ? 'background' : 'pane',
    startedAt: Date.now(),
    paneId: null,
    retried: false,
    paused: [],
    waiting: [],
    manual: [],
    auto,
    toldWaiting: false
  }
  logUpdate('info', `${row.name} ${row.installed} -> ${row.latest}${auto ? ' (automatic)' : ''}${background ? '' : ' (in a pane)'}`)
  let ok = false
  try {
    ok = await runUpdate(agentId)
  } catch (err) {
    logUpdate('error', `${row.name}: ${err && err.message}`)
  }
  if (!ok) {
    Object.assign(agentUpdateJobs[agentId], {
      phase: 'failed',
      error: background ? t('app.agentUpdate.err.noStart', 'it could not be started') : t('app.agentUpdate.err.noPane', 'could not open a pane')
    })
    return false
  }
  return true
}
// Run (or run again, after its panes were stopped) the job's update, the way
// it was started. -> true once it runs.
function runUpdate(agentId) {
  const job = agentUpdateJobs[agentId]
  return job && job.via === 'pane' ? runUpdatePane(agentId) : runUpdateBackground(agentId)
}
// In the background: the main process runs it; its result comes back here.
async function runUpdateBackground(agentId) {
  const job = agentUpdateJobs[agentId]
  const api = window.shellApi.agentUpdates
  if (!job || !api || !api.run) return false
  job.phase = job.retried ? 'retrying' : 'updating'
  if (!job.retried && !job.auto)
    showToast(t('app.agentUpdate.updatingBackground', 'Updating {{name}} in the background. Tessel tells you when it has finished.', { name: job.name }), { timeout: 5000 })
  api
    .run({ agentId, auto: !!job.auto })
    .catch((err) => ({ ok: false, kind: 'failed', reason: (err && err.message) || '' }))
    .then((r) => {
      job.file = (r && r.file) || job.file || null
      if (r && r.kind === 'busy') {
        // Another run was going on in the main process (not one this window
        // started): try again later with Update.
        job.phase = 'failed'
        job.error = t('app.agentUpdate.err.busy', 'another agent was being updated')
        return
      }
      return onAgentUpdateResult(agentId, r || { ok: false })
    })
    .catch((err) => logUpdate('error', `${job.name}: ${err && err.message}`))
    .finally(() => startQueuedUpdate())
  return true
}
async function runUpdatePane(agentId) {
  const job = agentUpdateJobs[agentId]
  const row = agentUpdateInfo.value && agentUpdateInfo.value.agents[agentId]
  if (!job || !row) return false
  const shellId = selectedShell.value
  const leaf = await openPaneBelow(shellId)
  if (!leaf) return false
  const label = t('app.agentUpdate.paneTitle', 'Update {{name}}', { name: row.name })
  leaf.title = label
  job.paneId = leaf.id
  installRuns[leaf.id] = { label, agent: null, update: agentId }
  // Plain strings (a reactive array cannot be sent to the main process).
  const steps = Array.from(row.steps, String)
  const agentUpdate = { agentId, from: String(job.from || ''), to: String(job.target || '') }
  if (window.shellApi.installLogStart) {
    await window.shellApi.installLogStart({ paneId: leaf.id, name: label, shell: shellId, steps, agentUpdate }).catch(() => {})
  }
  const line = installChain(steps, null, shellId)
  setTimeout(() => window.shellApi.writePty(leaf.id, `${line}\r`), 700)
  if (!job.retried) showToast(t('app.agentUpdate.updating', 'Updating {{name}} below. Tessel tells you when it has finished.', { name: row.name }), { timeout: 6000 })
  return true
}

// Open an update's log in Tessel's editor (with the system's app when there
// is no workspace to show it in).
function openUpdateLog(file) {
  if (!file) return
  closeSettings()
  if (!openInTesselEditor({ file, preview: true })) window.shellApi.openInstallLog(file)
}
function logAction(file) {
  return file ? { label: t('app.common.openLog', 'Open log'), run: () => openUpdateLog(file) } : null
}
// Files in use by panes Tessel runs: stop them when idle, update again,
// reopen them with their conversation (the waiting-stop flow).
function closeAndReopenForUpdate(agentId) {
  const job = agentUpdateJobs[agentId]
  if (!job || job.phase !== 'failed' || !job.inUse) return
  job.inUse = false
  job.error = ''
  job.phase = 'waiting-stop'
  job.toldWaiting = false
  const queued = updateQueue.indexOf(agentId)
  if (queued >= 0) updateQueue.splice(queued, 1)
  logUpdate('info', `${job.name}: closing and reopening its panes to finish the update`) // i18n-ignore
  agentUpdateTick()
}

// The update ended (background: the main process's answer; pane:
// installLog.js told the result). r: { ok, kind?, detail?, reason, file,
// locked?, row? }.
async function onAgentUpdateResult(agentId, r) {
  const job = agentUpdateJobs[agentId]
  if (!job) return
  job.file = r.file || job.file || null
  job.kind = r.kind || (r.ok === true ? 'ok' : r.locked ? 'in-use' : 'failed')
  job.detail = r.detail || ''
  if (r.ok === true) {
    await loadAgents(true)
    // A new version can list new models: its list is asked again.
    void refreshModels(agentId, (settings.agentPrefs[agentId] && settings.agentPrefs[agentId].command) || '')
    // The main process checked the version after a background update.
    const res = r.row ? null : await checkAgentUpdates({ force: false, quiet: true })
    const row = r.row || (res && res.agents ? res.agents[agentId] : null)
    const version = (row && row.installed) || job.target
    job.version = version
    // The command succeeded but the version it reports did not change (a
    // copy elsewhere on PATH runs first, or the update did nothing): no pane
    // is restarted for nothing; stopped ones are relaunched as they were.
    if (row && row.installed && job.from && row.installed === job.from) {
      logUpdate('warn', `${job.name}: the update finished but it still reports ${version}`) // i18n-ignore
      if (job.paused.length) await relaunchPaused(job, 'resumed (still on the same version)', t('app.agentUpdate.what.sameVersion', 'resumed (still on the same version)')) // i18n-ignore
      job.phase = 'failed'
      job.kind = 'same-version'
      job.error = t('app.agentUpdate.err.sameVersion', 'the update finished, but {{name}} still reports {{version}}', { name: job.name, version })
      const text = `${t('app.agentUpdate.sameVersion', 'The update of {{name}} finished, but it still reports version {{version}}.', { name: job.name, version })} ${job.report || ''}`.trim()
      inboxNote('attention', t('app.agentUpdate.notUpdatedTitle', '{{name}} was not updated', { name: job.name }), text, null)
      showToast(text, { kind: 'attention', timeout: 15000, action: logAction(r.file) })
      return
    }
    logUpdate('info', `${job.name} updated to ${version}`) // i18n-ignore
    if (job.paused.length) {
      await relaunchPaused(job, `updated to ${version} and resumed`, t('app.agentUpdate.what.updated', 'updated to {{version}} and resumed', { version })) // i18n-ignore
      job.phase = 'done'
      inboxNote('done', t('app.agentUpdate.updatedTo', '{{name}} updated to {{version}}', { name: job.name, version }), job.report || '', null)
      return
    }
    // Panes running the old version: restarted in place when each is safe.
    const plan = updatePlanFor(agentId)
    for (const id of plan.running) if (!plan.manual.some((m) => m.id === id)) restartAfterUpdate[id] = { agentId, version }
    // Every pane still on the old version says so until it is restarted (a restart builds a
    // new pane without the note): a busy pane can wait long, and an old program next to new
    // files fails in ways that look like Tessel's (Codex 0.163 beside 0.166's files).
    for (const id of plan.running) {
      const stale = findLeaf(id)
      if (stale) stale.staleVersionNote = t('app.agentUpdate.paneStale', '{{name}} was updated to {{version}} while this pane was running: it still runs the old version, and its tools may fail. Restart it to use the new one.', { name: job.name, version })
    }
    job.manual = plan.manual
    job.phase = plan.running.length > plan.manual.length ? 'restarting' : 'done'
    const manualList = plan.manual.map((m) => m.label).join(', ')
    const tail = plan.manual.length
      ? ' ' +
        (plan.manual.length === 1
          ? t('app.agentUpdate.manualOne', '{{list}} still runs the old version: restart it yourself when it suits you (no conversation Tessel can resume).', { list: manualList })
          : t('app.agentUpdate.manualMany', '{{list}} still run the old version: restart them yourself when it suits you (no conversation Tessel can resume).', { list: manualList }))
      : ''
    showToast(
      t('app.agentUpdate.updatedToDot', '{{name}} updated to {{version}}.', { name: job.name, version }) +
        (job.phase === 'restarting' ? ' ' + t('app.agentUpdate.panesRestart', 'Its panes restart with their conversation as soon as each is idle.') : '') +
        tail,
      {
        timeout: tail ? 15000 : 7000
      }
    )
    inboxNote('done', t('app.agentUpdate.updatedTo', '{{name}} updated to {{version}}', { name: job.name, version }), tail.trim(), null)
    agentUpdateTick()
    return
  }
  // Its files are in use by the agents running it: stop them (when safe),
  // update again, relaunch them. Asked first (a button), unless the update
  // is automatic (you chose that it happens by itself at a safe moment).
  if ((r.locked || job.kind === 'in-use') && !job.retried) {
    job.kind = 'in-use'
    const plan = updatePlanFor(agentId)
    const title = t('app.agentUpdate.notUpdatedTitle', '{{name}} was not updated', { name: job.name })
    if (!plan.running.length) {
      job.phase = 'failed'
      job.error = t('app.agentUpdate.err.inUseOutside', 'its files are in use by a program outside Tessel')
      const text = updateFailureText('in-use', job.name, { panes: 0 })
      inboxNote('attention', title, text, null)
      showToast(text, { kind: 'error', timeout: 20000, action: logAction(r.file) })
      return
    }
    if (plan.manual.length) {
      job.phase = 'failed'
      job.manual = plan.manual
      job.error = t('app.agentUpdate.err.inUse', 'its files are in use')
      const list = plan.manual.map((m) => m.label).join(', ')
      const text =
        plan.manual.length === 1
          ? t('app.agentUpdate.inUseManualOne', '{{name}} was not updated: its files are in use by {{list}}, which Tessel cannot restart without losing its conversation. Close it, then click Update again.', { name: job.name, list })
          : t('app.agentUpdate.inUseManualMany', '{{name}} was not updated: its files are in use by {{list}}, which Tessel cannot restart without losing their conversation. Close them, then click Update again.', { name: job.name, list })
      inboxNote('attention', title, text, null)
      showToast(text, { kind: 'error', timeout: 20000 })
      return
    }
    if (!job.auto) {
      job.phase = 'failed'
      job.inUse = true
      job.error = t('app.agentUpdate.err.inUsePanes', 'its files are in use by its panes')
      const text = updateFailureText('in-use', job.name, { panes: plan.running.length })
      inboxNote('attention', title, text, null)
      showToast(text, {
        kind: 'attention',
        timeout: 30000,
        action: { label: t('app.agentUpdate.closeReopen', 'Close and reopen them'), run: () => closeAndReopenForUpdate(agentId) }
      })
      return
    }
    job.phase = 'waiting-stop'
    logUpdate('info', `${job.name}: files in use; waiting to stop ${plan.running.length} pane(s) safely`) // i18n-ignore
    showToast(
      plan.running.length === 1
        ? t('app.agentUpdate.stopOne', "{{name}}'s files are in use by its running agents. Tessel stops it when idle, updates, then resumes its conversation.", { name: job.name })
        : t('app.agentUpdate.stopMany', "{{name}}'s files are in use by its running agents. Tessel stops them when idle, updates, then resumes each conversation.", { name: job.name }),
      { timeout: 9000 }
    )
    agentUpdateTick()
    return
  }
  job.phase = 'failed'
  const why = updateFailureText(job.kind, job.name, { panes: 0 })
  job.error = r.ok === false ? updateKindLabel(job.kind) : t('app.agentUpdate.err.unfinished', 'the update did not finish')
  if (job.paused.length) await relaunchPaused(job, 'resumed (not updated)', t('app.agentUpdate.what.notUpdated', 'resumed (not updated)')) // i18n-ignore
  const text = `${t('app.agentUpdate.notUpdatedShort', '{{name}} was not updated.', { name: job.name })} ${why}${job.report ? ` ${job.report}` : ''}`
  inboxNote('attention', t('app.agentUpdate.notUpdatedTitle', '{{name}} was not updated', { name: job.name }), `${why}${job.detail ? `\n${job.detail}` : ''}`, null)
  showToast(text, { kind: 'error', timeout: 20000, action: logAction(r.file) })
}

// Stop every pane running this agent (each checked safe at this very
// moment), wait until their processes really ended, then update again.
// They are relaunched once it ends, whatever the result. If one does not
// end in time: no update and no relaunch; they stay stopped for you to
// restart (agentUpdateRetry.js).
async function stopAndRetryUpdate(job) {
  const plan = updatePlanFor(job.agentId)
  if (!plan.allReady || plan.manual.length) return
  // Nothing else restarts or types into them meanwhile.
  for (const id of plan.ready) restartingLeaves.add(id)
  const label = (id) => paneLabel(findLeaf(id))
  await stopThenRetry(job, plan.ready, {
    stopAndWait: (ids, timeoutMs) => window.shellApi.stopPtysAndWait(ids, timeoutMs),
    runUpdate: () => runUpdate(job.agentId),
    relaunch: relaunchPaused,
    release: (ids) => ids.forEach((id) => restartingLeaves.delete(id)),
    log: logUpdate,
    label,
    onStuck: (r) => {
      const text = stuckMessage(r, label)
      inboxNote('attention', t('app.agentUpdate.notUpdatedTitle', '{{name}} was not updated', { name: job.name }), text, r.stuck[0] || null)
      showToast(text, {
        kind: 'error',
        timeout: 30000,
        action: {
          label: t('app.common.restart', 'Restart'),
          // Same pane, conversation resumed (its session id is kept).
          run: async () => {
            for (const id of r.stopped) if (findLeaf(id)) await restartInPlace(id, { resume: true })
          }
        }
      })
    }
  })
}

// Relaunch the panes stopped for an update, in place, conversation resumed.
// what: for the log (English); whatText: the same, for the person.
async function relaunchPaused(job, what, whatText = what) {
  const done = []
  const failed = []
  for (const id of job.paused) {
    restartingLeaves.delete(id)
    const leaf = findLeaf(id)
    if (!leaf) continue
    const label = paneLabel(leaf)
    const ok = await restartInPlace(id, { resume: true })
    ;(ok ? done : failed).push(label)
    logUpdate(ok ? 'info' : 'error', `${label} ${ok ? what : 'could not be relaunched'}`)
    if (ok) showToast(t('app.agentUpdate.relaunched', '{{list}} {{what}}.', { list: label, what: whatText }), { timeout: 7000 })
  }
  job.paused = []
  const failedList = failed.join(', ')
  job.report = [
    done.length ? t('app.agentUpdate.relaunched', '{{list}} {{what}}.', { list: done.join(', '), what: whatText }) : '',
    failed.length
      ? failed.length === 1
        ? t('app.agentUpdate.relaunchFailedOne', '{{list}} could not be relaunched: use Restart on it.', { list: failedList })
        : t('app.agentUpdate.relaunchFailedMany', '{{list}} could not be relaunched: use Restart on them.', { list: failedList })
      : ''
  ]
    .filter(Boolean)
    .join(' ')
  if (failed.length)
    showToast(
      failed.length === 1
        ? t('app.agentUpdate.relaunchAfterFailedOne', '{{list}} could not be relaunched after the update: use Restart on it.', { list: failedList })
        : t('app.agentUpdate.relaunchAfterFailedMany', '{{list}} could not be relaunched after the update: use Restart on them.', { list: failedList }),
      { kind: 'error', timeout: 12000 }
    )
}

async function agentUpdateTick() {
  if (updateTickBusy) return
  updateTickBusy = true
  try {
    if (updateQueue.length) await startQueuedUpdate()
    const now = Date.now()
    // Panes still on the old version: one restart per tick, when safe.
    for (const id of Object.keys(restartAfterUpdate)) {
      const q = restartAfterUpdate[id]
      const leaf = findLeaf(id)
      const ws = leaf && wsOfLeaf(id)
      // Closed, asleep (it wakes on the new version) or another agent now.
      if (!leaf || !ws || leaf.sleeping || leaf.agentId !== q.agentId) {
        delete restartAfterUpdate[id]
        continue
      }
      const why = paneUpdateBlocker(leaf, ws, now)
      q.why = why
      if (why) continue
      delete restartAfterUpdate[id]
      const label = paneLabel(leaf)
      const ok = await restartInPlace(id, { resume: true })
      logUpdate(ok ? 'info' : 'error', `${label} ${ok ? `restarted on ${q.version}, conversation resumed` : 'could not be restarted'}`) // i18n-ignore
      if (ok) {
        showToast(t('app.agentUpdate.paneResumedDot', '{{pane}} updated to {{version}} and resumed.', { pane: label, version: q.version }), { timeout: 7000 })
        inboxNote('done', t('app.agentUpdate.paneResumed', '{{pane}} updated to {{version}} and resumed', { pane: label, version: q.version }), '', id)
      } else showToast(t('app.agentUpdate.paneRestartFailed', '{{pane}} could not be restarted on the new version: use Restart on it.', { pane: label }), { kind: 'error', timeout: 10000 })
      break
    }
    for (const job of Object.values(agentUpdateJobs)) {
      if (job.phase === 'restarting') {
        const left = Object.entries(restartAfterUpdate).filter(([, q]) => q.agentId === job.agentId)
        job.waiting = left.map(([id, q]) => ({ id, label: paneLabel(findLeaf(id)), why: q.why || 'waiting' }))
        if (!left.length) job.phase = 'done'
        else if (!job.toldWaiting && left.every(([, q]) => q.why)) {
          job.toldWaiting = true
          showToast(t('app.agentUpdate.waitingRestart', '{{name}} is updated. Waiting to restart: {{list}}.', { name: job.name, list: describeWaitingText(job.waiting) }), { timeout: 9000 })
        }
      } else if (job.phase === 'waiting-stop') {
        const plan = updatePlanFor(job.agentId)
        job.waiting = plan.waiting
        if (!plan.running.length || (plan.allReady && !plan.manual.length)) {
          await stopAndRetryUpdate(job)
        } else if (!job.toldWaiting) {
          job.toldWaiting = true
          showToast(t('app.agentUpdate.waitsFor', '{{name}} update waits for: {{list}}.', { name: job.name, list: describeWaitingText(plan.waiting) }), { timeout: 9000 })
        }
      }
    }
    // Automatic updates (off by default): one agent at a time, at a safe
    // moment, each new version tried once.
    if (settings.autoUpdateAgents && agentUpdateInfo.value && !Object.values(agentUpdateJobs).some((j) => !['done', 'failed'].includes(j.phase))) {
      const lastAnyKey = Math.max(0, ...Object.values(lastUserKey))
      for (const row of Object.values(agentUpdateInfo.value.agents || {})) {
        if (!row.update || autoUpdateTried[row.id] === row.latest) continue
        const why = autoUpdateMoment({ plan: updatePlanFor(row.id), lastAnyKey, now })
        if (why) continue
        autoUpdateTried[row.id] = row.latest
        await startAgentUpdate(row.id, { auto: true })
        break
      }
    }
  } finally {
    updateTickBusy = false
  }
}
const agentUpdateTimer = setInterval(agentUpdateTick, UPDATE_TICK_MS)
onBeforeUnmount(() => clearInterval(agentUpdateTimer))

// Update all: one npm install at a time (two at once can clash in npm's
// global folder); the next starts when the previous pane has finished.
const updateQueue = reactive([]) // agent ids waiting for their turn
function updateRunning() {
  return Object.values(agentUpdateJobs).some((j) => ['updating', 'retrying', 'waiting-stop'].includes(j.phase))
}
async function updateAllAgents() {
  const rows = agentUpdateInfo.value ? Object.values(agentUpdateInfo.value.agents || {}).filter((r) => r.update) : []
  for (const r of rows) if (!updateQueue.includes(r.id)) updateQueue.push(r.id)
  await startQueuedUpdate()
}
const updateInPane = new Set() // queued ids to run in a pane (Run in a terminal)
async function startQueuedUpdate() {
  while (updateQueue.length && !updateRunning()) {
    const id = updateQueue.shift()
    await startAgentUpdate(id, { pane: updateInPane.delete(id) })
  }
}
// The Update button of one agent (in the background), or its Run in a
// terminal (pane: true, to see the output as it goes).
async function requestAgentUpdate(agentId, { pane = false } = {}) {
  const job = agentUpdateJobs[agentId]
  if (updateQueue.includes(agentId) || (job && !['done', 'failed'].includes(job.phase))) return
  if (pane) updateInPane.add(agentId)
  updateQueue.push(agentId)
  if (updateRunning()) showToast(t('app.agentUpdate.queued', 'Another agent is being updated: this one follows.'), { timeout: 4000 })
  await startQueuedUpdate()
}
// Stop waiting (the update itself, if it already ran, stays).
function cancelAgentUpdate(agentId) {
  const job = agentUpdateJobs[agentId]
  if (!job) return
  for (const id of Object.keys(restartAfterUpdate)) if (restartAfterUpdate[id].agentId === agentId) delete restartAfterUpdate[id]
  if (job.phase === 'waiting-stop' || job.phase === 'restarting') {
    job.phase = job.phase === 'restarting' ? 'done' : 'failed'
    job.error = job.phase === 'failed' ? t('app.agentUpdate.err.cancelled', 'cancelled') : job.error
    job.waiting = []
  }
}

// Team messages are NOT typed into terminals any more: the user works in those
// same terminals, and typing there interfered with them. Messages stay on
// disk (pending) until they reach agents another way.
const TEAM_MESSAGES_IN_TERMINALS = false

// Messages between agents go in the Activity timeline (who to whom, the
// text, read or not yet), so you can follow what the team says to itself.
// Each channel message is logged once (msgId), then marked read when its
// recipient has read it. Tessel's own delivery receipts are left out.
let teamMsgEvents = null // msgId -> activity event (built once the log is loaded)
function logTeamMessages(team, res) {
  if (!activityLoaded || !Array.isArray(res.history)) return
  if (!teamMsgEvents) {
    teamMsgEvents = new Map()
    for (const e of activity) if (e.type === 'message' && e.msgId) teamMsgEvents.set(e.msgId, e)
  }
  const who = (id) => {
    const leaf = findLeaf(id)
    if (leaf) return paneLabel(leaf)
    const p = (res.participants || []).find((x) => x.id === id)
    return p ? p.paneName || p.title || t('app.pane.agent', 'Agent') : t('app.task.anAgent', 'An agent')
  }
  const changed = []
  for (const m of res.history) {
    if (!m || !m.id || typeof m.text !== 'string' || m.fromId === 'tessel') continue
    const read = m.status === 'delivered'
    const known = teamMsgEvents.get(m.id)
    if (known) {
      if (read && known.status !== 'read') {
        known.status = 'read'
        changed.push(known)
      }
      continue
    }
    const to = findLeaf(m.toId)
    const sender = findLeaf(m.fromId)
    const event = {
      t: m.createdAt || Date.now(),
      type: 'message',
      msgId: m.id,
      paneId: m.toId,
      agent: to ? agentInfo(to) : { title: who(m.toId), agentId: null },
      status: read ? 'read' : 'unread',
      source: 'agent',
      from: who(m.fromId),
      // The sender itself (the Conversations tab shows its logo and goes to
      // its pane): names are reused, so not by name.
      fromPaneId: m.fromId,
      fromAgentId: sender && sender.agentId ? sender.agentId : null,
      scope: 'team-chat',
      teamId: team.id,
      wsId: teamWsId(team.id),
      // Who sent it, as Tessel recorded it from the sending pane (none on
      // messages from before this record existed).
      ...(cleanSender(m.sender) ? { sender: cleanSender(m.sender) } : {}),
      preview: m.text.replace(/\s+/g, ' ').slice(0, 160),
      text: m.text.slice(0, 8000)
    }
    recordActivity(event)
    teamMsgEvents.set(m.id, activity[activity.length - 1])
  }
  if (changed.length) activityChanged(...changed)
}

// The task board for the agents of a team (team_tasks / team_task_add /
// team_task_move, src/main/teamTasks.js): their requests are applied here,
// Tessel being the board's only writer, and the team's cards (those of its
// workspace) are published back for them to read. A refused request is
// told to its agent in the background.
function syncTeamBoard(team, dir, members, round = teamRound) {
  writeTeamRoster(team, dir, members)
  return syncBoard({ key: team.id, dir, target: { teamId: team.id }, wsId: teamWsId(team.id), members, teamId: team.id }, round)
}

// Agents in no team use their workspace's board the same way
// (.tessel/board/<workspace>, see src/main/teamTasks.js): Tessel says which
// agents work alone where, applies their requests and publishes the cards.
const soloBoardsSeen = new Set() // workspaces whose board was published
async function syncSoloBoards(round) {
  if (!window.shellApi.team || !window.shellApi.team.boardPanes) return
  const byDir = {}
  for (const ws of workspaces.value) {
    const wsDir = wsDataDir(ws)
    if (!wsDir) continue
    const solo = []
    forEachLeaf(ws.tree, (l) => {
      if (isAgentLeaf(l) && l.num && !(l.team && teamById(l.team))) solo.push(l)
    })
    const panes = (byDir[wsDir] = byDir[wsDir] || {})
    for (const l of solo) panes[l.id] = { ws: ws.id, num: l.num, paneName: l.paneName }
    if (!solo.length && !soloBoardsSeen.has(ws.id)) continue
    soloBoardsSeen.add(ws.id)
    await syncBoard({ key: `ws/${ws.id}`, dir: wsDir, target: { board: ws.id }, wsId: ws.id, members: solo, teamId: null }, round) // i18n-ignore
    if (roundGone(round)) return
  }
  for (const [dir, panes] of Object.entries(byDir)) {
    await window.shellApi.team.boardPanes({ dir, panes })
    if (roundGone(round)) return
  }
}

// --- Orchestration on the board --------------------------------------------------
// A card's report (team_task_done): kept on the card; succeeded moves it to
// Done. Whoever gave the card is told, in the background.
function applyReport(task, r, from, teamId) {
  // Kept on the card; but a card that still waits (cards before it, your
  // decision) does not go to Done on a report.
  const blocked = r.outcome === 'succeeded' && blockedReason(task)
  // An agent on an SSH host: its paths are that host's files (the card opens
  // them there, TaskCard.vue), taken from its pane, never from the report.
  const onHost = paneRemote(from)
  updateTask(task.id, {
    report: { outcome: r.outcome, summary: r.summary, files: r.files || [], by: from.id, at: Date.now(), ...(onHost ? { remote: { hostId: onHost.hostId, path: onHost.path || '~', label: remoteHostLabel(onHost.hostId) } } : {}) },
    ...(r.outcome === 'succeeded' && !blocked ? { column: 'done' } : {})
  })
  if (blocked && teamId && from.team === teamId)
    tellAgents([from], `[Tessel] Your report on card ${task.id} is kept, but the card stays in ${task.column}: ${blocked}.`, teamId) // i18n-ignore
  // Who reported it, as Tessel sees the pane now (its model and effort).
  const reporter = senderSnapshotOf(from, teamId ? teamById(teamId) : null)
  recordActivity({
    type: 'task',
    action: 'reported',
    paneId: from.id,
    agent: agentInfo(from),
    title: task.title,
    wsId: task.wsId,
    by: paneLabel(from),
    detail: r.outcome === 'succeeded' ? 'succeeded' : 'failed',
    ...(reporter ? { sender: reporter } : {})
  })
  const giver = task.createdBy && task.createdBy !== from.id ? findLeaf(task.createdBy) : null
  const filesLine = r.files && r.files.length ? `
Files: ${r.files.slice(0, 20).join(', ')}${r.files.length > 20 ? ' …' : ''}` : '' // i18n-ignore
  const reportText = `${r.summary || ''}${filesLine}`
  recordActivity({
    type: 'reply',
    paneId: from.id,
    agent: agentInfo(from),
    kind: 'report',
    outcome: r.outcome,
    text: reportText.slice(0, 8000),
    preview: chatPreview(reportText),
    wsId: task.wsId,
    teamId: teamId || from.team || null,
    taskTitle: task.title,
    taskId: task.id,
    ...(giver ? { toPaneId: giver.id, to: paneLabel(giver) } : {}),
    ...(reporter ? { sender: reporter } : {})
  })
  if (giver && teamId && giver.team === teamId) {
    const files = filesLine
    tellAgents([giver], `[Tessel] ${paneLabel(from)} finished card ${task.id} "${task.title}": ${r.outcome}.
${r.summary}${files}`, teamId, { wake: true }) // i18n-ignore
  }
  if (r.outcome === 'failed') {
    inboxNote('attention', t('app.board.couldNotFinish', '{{pane}} could not finish "{{title}}"', { pane: paneLabel(from), title: task.title }), r.summary.slice(0, 200), from.id)
  }
}

// A decision only the user makes (team_task_gate): shown on the card with
// its choices; the answer goes back to the agent that asked.
function askDecision(task, r, from) {
  updateTask(task.id, { gate: { question: r.question, options: r.options || [], status: 'pending', by: from.id, askedAt: Date.now() } })
  const asker = senderSnapshotOf(from)
  recordActivity({ type: 'task', action: 'gate', paneId: from.id, agent: agentInfo(from), title: task.title, wsId: task.wsId, by: paneLabel(from), detail: r.question, ...(asker ? { sender: asker } : {}) })
  recordActivity({
    type: 'reply',
    paneId: from.id,
    agent: agentInfo(from),
    kind: 'decision',
    text: String(r.question || '').slice(0, 8000),
    preview: chatPreview(r.question),
    wsId: task.wsId,
    teamId: from.team || null,
    taskTitle: task.title,
    taskId: task.id,
    ...(asker ? { sender: asker } : {})
  })
  const needs = t('app.board.needsDecision', '{{pane}} needs your decision', { pane: paneLabel(from) })
  inboxNote('attention', needs, r.question, from.id)
  const text = t('app.board.needsDecisionOn', '{{pane}} needs your decision on "{{title}}": {{question}}', { pane: paneLabel(from), title: task.title, question: r.question })
  if (document.hasFocus() && settings.inAppAlerts)
    showToast(text, { kind: 'attention', timeout: 12000, action: { label: t('app.board.showBoard', 'Show the board'), run: () => showSideTab('tasks') } })
  nativeNotify({ title: needs, body: r.question, paneId: from.id })
}

// guest: a Live Share guest's name, when it answered (the agent is told so).
function resolveDecision(taskId, answer, { guest = null } = {}) {
  const task = boardTasks.find((t) => t.id === taskId)
  const text = String(answer || '').trim()
  if (!task || !task.gate || task.gate.status !== 'pending' || !text) return
  const by = typeof guest === 'string' && guest ? guest.slice(0, 40) : null
  if (!by && task.gate.by) shellEnterAt[task.gate.by] = Date.now()
  updateTask(task.id, { gate: { ...task.gate, status: 'resolved', answer: text.slice(0, 500), resolvedAt: Date.now(), ...(by ? { answeredBy: by } : {}) } })
  recordActivity({ type: 'task', action: 'decided', paneId: task.gate.by, title: task.title, wsId: task.wsId, detail: text })
  const asker = task.gate.by ? findLeaf(task.gate.by) : null
  recordActivity({
    type: 'message',
    paneId: task.gate.by,
    agent: agentInfo(asker),
    status: 'sent',
    source: 'you',
    scope: 'decision',
    text: text.slice(0, 8000),
    preview: chatPreview(text),
    wsId: task.wsId,
    teamId: asker?.team || null,
    taskTitle: task.title,
    taskId: task.id
  })
  if (asker) {
    const msg = by
      ? `[Tessel] ${by}, a Live Share guest (not the user), answered on card ${task.id} "${task.title}" (${task.gate.question}): ${text}` // i18n-ignore
      : `[Tessel] The user decided on card ${task.id} "${task.title}" (${task.gate.question}): ${text}` // i18n-ignore
    if (asker.team && teamById(asker.team)) tellAgents([asker], msg, asker.team)
    // Alone (no team channel): nothing is typed into its terminal; you
    // pass it on (the text is copied).
    else {
      if (navigator.clipboard) navigator.clipboard.writeText(msg.replace(/^\[Tessel\] /, '')).catch(() => {})
      showToast(t('app.board.tellDecision', 'Tell {{name}} your decision (copied): {{text}}', { name: asker.title, text }), {
        timeout: 12000,
        action: { label: t('app.common.show', 'Show'), run: () => focusPane(asker.id) }
      })
    }
  }
  scheduleTaskSave()
}
provide('resolveDecision', resolveDecision)

// --- Orchestration: coordinators and workers --------------------------------------
// A team's lead starts workers in new panes (team_worker_start and the other
// worker tools); src/renderer/src/orchestrator.js keeps their records
// (team.workers), limits and queue. Here: how Tessel does each step.
const workersSigs = {} // team id -> the workers list last published
// A task's own copy of the project (git worktree), for a worker or an
// automation's run. -> { worktree } | { error }
// A new copy's .tessel/setup.ps1 that failed, or was not run (not a tracked
// file, could not be checked or started safely): said, the copy is kept. No
// script at all says nothing.
function warnSetup(setup) {
  if (!setup || setup.ok) return
  const error = String(setup.error || t('app.task.seeScript', 'see the script')).replace(/\.$/, '')
  if (setup.ran) showToast(t('app.task.setupFailed', 'The copy is ready, but .tessel/setup.ps1 failed: {{error}}.', { error }), { kind: 'error', timeout: 9000 })
  else showToast(t('app.task.setupNotRun', 'The copy is ready, but .tessel/setup.ps1 was not run: {{error}}.', { error }), { kind: 'error', timeout: 9000 })
}
async function makeTaskCopy(ws, title) {
  const res = await window.shellApi.createWorktree(ws.cwd, title, worktreeSettings()).catch((err) => ({ ok: false, error: err && err.message }))
  if (!res || !res.ok) return { error: (res && res.error) || t('app.common.unknownError', 'unknown error') }
  warnSetup(res.setup)
  return { worktree: { path: res.path, branch: res.branch, baseBranch: res.baseBranch || null, root: res.root || ws.cwd } }
}
// A new pane in a workspace (its largest pane is split), launched with the
// user's settings for that agent (permissions, Yolo, account): a worker, or
// an automation's run. The pane you are in stays the active one.
async function openBackgroundAgentPane({ ws, agent, worktree, launchOptions, automationLaunch = null, near = null }) {
  if (!workspaces.value.includes(ws)) return null
  const keep = ws.activeId
  // A pane maximized there stays so (splitLeaf gives full screen to the new
  // pane); full screen ends if that pane closed meanwhile.
  const max = maximizedId.value
  // near: the agent that asked for it (a worker goes in its group).
  const group = backgroundGroup(ws, near)
  const back = holdScreen(ws)
  const target = roomyLeaf(ws, group)
  const extra = { group, launchOptions, ...(automationLaunch ? { automationLaunch } : {}) }
  const leaf =
    target && target.id
      ? await splitLeaf(target.id, target.dir, agent, selectedShell.value, worktree, extra)
      : await createLeaf(selectedShell.value, agent, ws.cwd, worktree, wsLeafOpts(ws, extra))
  if (!leaf) return null
  if (!ws.tree) {
    ws.tree = leaf
    ws.activeId = leaf.id
  } else if (keep && findLeaf(keep)) ws.activeId = keep
  else if (back) back()
  if (max && maximizedId.value === leaf.id) maximizedId.value = findLeaf(max) ? max : null
  numberPanes()
  return leaf
}
const orchestrator = createOrchestrator({
  settings,
  // One scheduler for every team (the global cap and queue).
  teams: () => teams.value,
  findLeaf,
  label: paneLabel,
  isLead: (team, id) => team.leadId === id && !!teamLead(team.id),
  wsOfLeaf,
  agentAvailable: (id) => (launchableAgents.value.some((a) => a.id === id && a.available !== false) ? agentById(id) : null),
  cardColumn: (id) => boardTasks.find((x) => x.id === id)?.column ?? null,
  createCard({ title, brief, wsId, by, teamId, deps, workerId }) {
    // On the team's board (the one its tools read).
    const task = addTask({ title, wsId: teamWsId(teamId) || wsId })
    updateTask(task.id, { brief, column: 'todo', createdBy: by, teamId, worker: workerId, ...(deps && deps.length ? { deps: [...deps] } : {}) })
    scheduleTaskSave()
    return task.id
  },
  updateCard(id, patch) {
    const task = boardTasks.find((x) => x.id === id)
    if (!task) return
    updateTask(id, patch.column === 'doing' && task.column !== 'doing' ? { ...patch, startedAt: Date.now(), doingSince: Date.now() } : patch)
    scheduleTaskSave()
  },
  removeCard(id) {
    if (boardTasks.some((x) => x.id === id)) removeTask(id)
  },
  reportCard(id, report, from, teamId) {
    const task = boardTasks.find((x) => x.id === id)
    if (!task) return
    applyReport(task, report, from, teamId)
    // Its own copy: the work waits in Review for the user to merge it.
    if (report.outcome === 'succeeded' && task.worktree && !task.mergedAt && task.column === 'done') updateTask(task.id, { column: 'review', doneAt: Date.now() })
    scheduleTaskSave()
  },
  createWorktree: makeTaskCopy,
  openWorkerPane: openBackgroundAgentPane,
  // A worker as a chat agent (Settings > Orchestration > Start workers as).
  openWorkerChat: (opts) => openWorkerChat(opts),
  sendChatTurn: (paneId, text) => sendChatTurn(paneId, text),
  readChat: (paneId, lines) => readChat(paneId, lines),
  chatWorking: (paneId) => {
    const leaf = findLeaf(paneId)
    return !!leaf && getAgentState(paneId, leaf.agentLaunchToken)?.state === 'working'
  },
  async joinTeam(leaf, team) {
    leaf.team = team.id
    logMembership(leaf, team.id)
    await syncChannel(team, { quiet: [leaf.id] })
    await publishCurrentTeams()
  },
  closePane: (id, { byUser } = {}) => closeLeaf(id, byUser ? {} : { force: true }),
  notice: (leaves, text, teamId, { wake = false } = {}) => noticeAgents(leaves, text, teamId, { source: 'tessel', scope: 'team', teamId, ...(wake ? { wake: true } : {}) }),
  // Sealed in the main process for the requester only (src/main/teamAuth.js).
  answer(team, rid, ok, text, toId) {
    const dir = channelDir(team)
    if (dir && window.shellApi.team && window.shellApi.team.answer) window.shellApi.team.answer({ dir, teamId: team.id, rid, ok, text, toId }).catch(() => {})
  },
  readScreen(id, lines) {
    const pane = findLeaf(id) ? getPane(id) : null
    return pane && pane.screenText ? pane.screenText(Math.max(20, lines)) : null
  },
  activity(e) {
    recordActivity({ ...e, agent: agentInfo(findLeaf(e.paneId)) })
  },
  attention(title, body, paneId) {
    inboxNote('attention', title, body, paneId)
    nativeNotify({ title, body, paneId })
  },
  toast(text, opts = {}) {
    showToast(text, {
      kind: opts.kind,
      timeout: opts.timeout,
      ...(opts.showTasks ? { action: { label: t('app.board.showBoard', 'Show the board'), run: () => showSideTab('tasks') } } : {})
    })
  },
  publish(team, payload) {
    const dir = channelDir(team)
    if (!dir || !window.shellApi.team || !window.shellApi.team.workers) return
    const sig = JSON.stringify(payload)
    if (workersSigs[team.id] === sig) return
    // Only when it changed: remembered once written.
    window.shellApi.team
      .workers({ dir, teamId: team.id, ...JSON.parse(sig) })
      .then((res) => {
        if (res && res.ok) workersSigs[team.id] = sig
      })
      .catch(() => {})
  }
})

// --- Scheduled automations -------------------------------------------------------
// The scheduler runs in the main process (src/main/automations.js) while
// Tessel is open; here each run opens its agent's pane like a worker's (a
// new pane in the project, the user's settings for that agent, its first
// prompt on the command line) with a card on the board (automationRunner.js).
function automationWorkspace(a) {
  const ws = wsById(a.wsId)
  if (!ws) return null
  // The host and the folder it was made for: a project moved since (a copy of the settings can do
  // that) is not where the person asked it to run by itself.
  if (a.remote) return ws.remote && ws.remote.hostId === a.remote.hostId && ws.remote.path === a.remote.path ? ws : null
  return !ws.remote && ws.cwd && samePath(ws.cwd, a.projectCwd) ? ws : null
}
function automationAgent(id) {
  if (!AUTOMATION_AGENTS.includes(id)) return null
  return launchableAgents.value.some((a) => a.id === id && a.available !== false) ? agentById(id) : null
}
const automationRunner = createAutomationRunner({
  findWorkspace: automationWorkspace,
  agentFor: automationAgent,
  shellFor: () => selectedShell.value,
  permissionSig: automationPermissionSig,
  // Panes left open by its previous runs, and copies not merged or
  // discarded yet (their cards not Done).
  openPanesOf: (id) => boardTasks.filter((x) => x.automation && x.automation.id === id && x.paneId && findLeaf(x.paneId)).length,
  copiesOf: (id) => boardTasks.filter((x) => x.automation && x.automation.id === id && x.worktree && !x.mergedAt && x.column !== 'done').length,
  createWorktree: makeTaskCopy,
  // A copy made for a run that did not start: nothing in it yet.
  async removeCopy(wt) {
    const res = await window.shellApi.review
      .remove({ root: wt.root, path: wt.path, branch: wt.branch, target: wt.baseBranch || 'main', force: true })
      .catch((err) => ({ ok: false, error: err && err.message }))
    if ((!res || res.ok === false) && window.shellApi.log) window.shellApi.log('warn', `automation copy not removed: ${wt.path}: ${(res && res.error) || '?'}`)
  },
  runStatus: (runId) => (window.shellApi.automations && window.shellApi.automations.status ? window.shellApi.automations.status(runId) : Promise.resolve('dispatching')),
  // The run's pane: a new pane of the project, the one you are in stays active.
  openPane: openBackgroundAgentPane,
  createCard({ title, brief, wsId, paneId, worktree, automation }) {
    const task = addTask({ title, wsId })
    updateTask(task.id, { brief, column: 'doing', paneId, startedAt: Date.now(), doingSince: Date.now(), automation, ...(worktree ? { worktree } : {}) })
    scheduleTaskSave()
    const leaf = findLeaf(paneId)
    recordActivity({ type: 'task', action: 'started', taskId: task.id, title, paneId, agent: agentInfo(leaf), wsId, branch: worktree ? worktree.branch : null })
    return task.id
  },
  updateCard(id, patch) {
    if (!boardTasks.some((x) => x.id === id)) return
    updateTask(id, patch.column === 'review' || patch.column === 'done' ? { ...patch, doneAt: Date.now() } : patch)
    scheduleTaskSave()
  },
  cardOf: (id) => boardTasks.find((x) => x.id === id) || null,
  removeCard(id) {
    if (boardTasks.some((x) => x.id === id)) removeTask(id)
    scheduleTaskSave()
  },
  findLeaf,
  agentProbe: automationAgentProbe,
  // What its pane's screen shows of the agent (TerminalPane's agentObservation).
  screenProbe: (id) => {
    const pane = findLeaf(id) ? getPane(id) : null
    return pane && pane.agentObservation ? pane.agentObservation() : null
  },
  // After the pane has shown its last answer (and outside its own callback).
  closePane: (id) => setTimeout(() => findLeaf(id) && closeLeaf(id, { force: true }), 1500),
  report: (result) => (window.shellApi.automations ? window.shellApi.automations.markResult(result).catch(() => null) : Promise.resolve(null)),
  notify({ kind, title, body, paneId }) {
    inboxNote(kind, title, body, paneId)
    nativeNotify({ title, body, paneId })
    if (document.hasFocus() && settings.inAppAlerts)
      showToast(title, { kind: kind === 'attention' ? 'attention' : undefined, timeout: 8000, ...(paneId ? { action: { label: t('app.common.show', 'Show'), run: () => focusPane(paneId) } } : {}) })
  },
  automationById: (id) => automationsState.automations.find((a) => a.id === id) || null
})
// Is a run's agent there? (probeRunAgent, automationRunner.js)
function automationAgentProbe(id) {
  const leaf = findLeaf(id)
  return probeRunAgent({
    leaf,
    managed: !!leaf && managedAgentStatus(leaf),
    state: leaf ? getAgentState(id, leaf.agentLaunchToken) : null,
    busy: agentStatus[id] === 'busy',
    waiting: !!approvals[id] || !!limits[id],
    now: Date.now(),
    runningWork: () => probeRunningWork(id)
  })
}
// TerminalPane: an agent ended its turn.
function automationTurnDone(paneId) {
  return automationRunner.turnDone(paneId)
}
watch(
  () => Object.keys(approvals).filter((id) => approvals[id] && automationRunner.runOfPane(id)),
  (ids) => {
    for (const id of ids) automationRunner.approval(id, true)
  }
)
// The fingerprint of what an agent runs with now (compared with the one you
// confirmed for an automation).
function automationPermissionSig(agentId) {
  const agent = agentById(agentId)
  if (!agent) return ''
  return permissionFingerprint(launchSignature(effectiveAgent(agent, settings.agentPrefs, settings.agentPermissions)))
}
// What Settings > Automations shows and does (AutomationsPage.vue).
function automationPermissions(agentId) {
  const agent = agentById(agentId)
  if (!agent) return null
  const launch = effectiveAgent(agent, settings.agentPrefs, settings.agentPermissions)
  const own = typeof (settings.agentPrefs[agentId] || {}).args === 'string' ? settings.agentPrefs[agentId].args.trim() : ''
  return { yolo: launchIsYolo(agentId, launch), args: launch.args || '', ownArgs: !!own, mode: settings.agentPermissions, sig: automationPermissionSig(agentId) }
}
provide('automations', {
  projects: computed(() =>
    workspaces.value
      .filter((ws) => ws.cwd || ws.remote)
      .map((ws) => ({
        wsId: ws.id,
        name: ws.name,
        cwd: ws.remote ? null : ws.cwd,
        remote: ws.remote ? { hostId: ws.remote.hostId, path: ws.remote.path } : null,
        hostLabel: ws.remote ? remoteHostLabel(ws.remote.hostId) : ''
      }))
  ),
  agents: computed(() =>
    launchableAgents.value.filter((a) => AUTOMATION_AGENTS.includes(a.id)).map((a) => ({ id: a.id, name: a.name, accent: a.accent || null, available: a.available !== false }))
  ),
  permissions: automationPermissions,
  paneOpen: (id) => !!(id && findLeaf(id)),
  cardOpen: (id) => !!(id && boardTasks.some((x) => x.id === id)),
  showPane(id) {
    settingsOpen.value = false
    focusPane(id)
  },
  showCard(id) {
    const task = boardTasks.find((x) => x.id === id)
    if (!task) return
    settingsOpen.value = false
    if (task.wsId) selectWorkspace(task.wsId)
    showSideTab('tasks')
  },
  openAgentSettings: () => openSettingsAt('agents')
})
let automationCheckTimer = 0
onBeforeUnmount(() => clearInterval(automationCheckTimer))
// The tessel command (cliRequests.js): what it asks the window, once the
// workspaces and the board are back.
const cliRequests = createCliRequests({
  workspaces: () => workspaces.value,
  currentWs: () => currentWs.value,
  selectWorkspace,
  addProjects,
  openInEditor: ({ file, line, col, ws }) => openInTesselEditor({ file, line, col, preview: false, ws }),
  viewFile,
  agentFor: (id) => launchableAgents.value.find((a) => a.id === id && a.available !== false) || null,
  agentIds: () => launchableAgents.value.filter((a) => a.available !== false).map((a) => a.id),
  modelsFor,
  shellFor: (id) => (shells.value.some((s) => s.id === id) ? id : null),
  async openPane({ ws, agent, shellId, sessionOptions }) {
    if (!workspaces.value.includes(ws)) return null
    const shell = shellId || selectedShell.value
    const group = shownPaneGroup(ws)
    const target = roomyLeaf(ws, group)
    const opts = { group, ...(sessionOptions ? { sessionOptions } : {}) }
    let leaf
    if (target && target.id) leaf = await splitLeaf(target.id, target.dir, agent, shell, null, opts)
    else {
      leaf = await createLeaf(shell, agent, ws.cwd, null, wsLeafOpts(ws, opts))
      if (leaf && !ws.tree) {
        ws.tree = leaf
        ws.activeId = leaf.id
      }
    }
    numberPanes()
    return leaf || null
  },
  focusPane,
  paneLabel,
  forEachLeaf,
  agentState: (id) => (agentStates.value[id] ? agentStates.value[id].state : null),
  addCard({ title, note, ws }) {
    if (boardLocked) throw new CliRequestError('board_locked', t('app.board.lockedAtStart', 'The saved board could not be read at start.'))
    const task = addTask({ title, wsId: ws ? ws.id : null })
    if (note) updateTask(task.id, { brief: note })
    scheduleTaskSave()
    return task
  },
  // A team for this agent, with it as the lead. The window creates it in its
  // own model (createTeam) and publishes the pane-to-team map itself, so a
  // team asked for by an agent with no team survives the next rewrite.
  async createTeam({ dir, teamName, pane: paneId }) {
    // Never substitute another pane: the caller must become the lead.
    const leaf = paneId ? findLeaf(paneId) : null
    if (!leaf) throw new CliRequestError('unknown_pane', t('app.cli.unknownPane', 'This pane is not in this window.'))
    if (!isAgentLeaf(leaf)) throw new CliRequestError('not_agent', t('app.cli.notAgentPane', 'Only an agent pane can create a team.'))
    const ws = wsOfLeaf(leaf.id)
    if (!ws || ws.remote || !ws.cwd || (dir && !sameFolder(ws.cwd, dir)))
      throw new CliRequestError('no_project', t('app.cli.paneProjectMismatch', 'The requested project is not the agent pane’s local project.'))
    const existing = leaf.team ? teamById(leaf.team) : null
    if (leaf.team && existing?.leadId !== leaf.id)
      throw new CliRequestError('already_in_team', t('app.cli.alreadyInTeam', 'This agent already belongs to a team.'))
    const name = String(teamName || '').trim().slice(0, 60)
    if (!existing && name && teams.value.some((team) => team.name === name))
      throw new CliRequestError('team_name_taken', t('app.cli.teamNameTaken', 'A team with this name already exists.'))
    const team = existing || createTeam([leaf.id], { name, announce: false })
    if (!team) throw new CliRequestError('failed', t('app.cli.teamFailed', 'Tessel could not create the team.'))
    try {
      if (existing) {
        // A lost reply is safe to retry, including recreating a missing inbox.
        if (!await assignLeadInbox(team, leaf)) throw new CliRequestError('failed', t('app.cli.teamFailed', 'Tessel could not create the team.'))
      } else await changeTeamLead(team.id, leaf.id)
      if (team.leadId !== leaf.id || leaf.team !== team.id || !team.inboxes?.[leaf.id])
        throw new CliRequestError('failed', t('app.cli.teamFailed', 'Tessel could not create the team.'))
      await publishCurrentTeams({ strict: true })
      scheduleSave()
      if (!existing) {
        tellTeam(team.id, null, { welcome: true })
        showToast(t('app.cli.teamCreated', 'Team created: {{team}}', { team: team.name }), { timeout: 5000 })
      }
      return { teamId: team.id, name: team.name, lead: { id: leaf.id, num: leaf.num }, inbox: inboxPathFor(teamDir(team.id), team.inboxes[leaf.id]) }
    } catch (error) {
      if (!existing) {
        try { dropInbox(team, leaf.id, ws.cwd) } catch { /* model rollback must still complete */ }
        if (leaf.team === team.id) {
          leaf.team = null
          logMembership(leaf, null)
        }
        teams.value = teams.value.filter((t) => t.id !== team.id)
        delete channelSigs[team.id]
        delete channelBoxes[team.id]
        scheduleSave()
        // The first map write may have failed before this window recorded
        // ownership, so retire this newly-created channel explicitly too.
        try { await window.shellApi.channel.ensure({ dir: ws.cwd, teamId: team.id, members: [] }) } catch { /* retried by normal cleanup */ }
        // Best effort disk cleanup; preserve the original error for the caller.
        await publishCurrentTeams().catch(() => {})
      }
      throw error
    }
  },
  notify: (text) => showToast(text, { timeout: 5000 })
})
// The agents' browser tools (src/main/agentBrowser.js): which page of the
// agent's own project and worktree they act on, a new one next to it.
const agentBrowserTargets = createAgentBrowserTargets({
  enabled: () => settings.agentBrowser !== false,
  separateSession: () => settings.browserAgentSeparateSession === true,
  workspaces: () => workspaces.value,
  forEachLeaf,
  sameView,
  guestOf: (paneId) => {
    const page = pageOf(paneId)
    return page && page.ready && page.guestId != null ? page.guestId : null
  },
  paneLabel,
  // Next to the agent's pane, in its grid; the screen and the keyboard stay
  // where they are.
  // Its next pages: stacked with the ones it opened (addPageNear).
  openPage({ ws, near, url, stack = false }) {
    if (!workspaces.value.includes(ws) || !findLeafIn(ws.tree, near.id)) return null
    const leaf = makeBrowserLeaf(null, url)
    // "Agents use a separate browser session": the page gets the agents' own
    // session, apart from the user's imported logins in the main one.
    if (settings.browserAgentSeparateSession) leaf.agentSession = true
    keepView(leaf, near, ws)
    ws.tree = addPageNear(ws.tree, near.id, leaf, {
      dir: stack ? 'col' : agentSplitDir(near.id),
      mine: (n) => n === leaf || (n.type === 'leaf' && n.kind === 'browser' && !!near.openedBy && n.openedBy === near.openedBy),
      makeSplit: (dir, children, sizes) => reactive({ type: 'split', id: newId('split'), dir, sizes, children })
    })
    refitSoon()
    return leaf
  }
})
// Settings > Agents > Let agents use the browser: the main process refuses
// the browser tools too while it is off.
watch(
  () => [settings.agentBrowser !== false, settings.browserAgentSeparateSession === true],
  ([enabled, separateSession]) => {
    const api = window.shellApi && window.shellApi.browser
    if (api && typeof api.agentSettings === 'function') api.agentSettings({ enabled, separateSession }).catch(() => {})
  },
  { immediate: true }
)
// The agents' terminal tools (src/main/agentTerminal.js): which terminal,
// the agents' own terminals, the approval card, the notices.
// One approval card on screen at a time, after any confirmation already
// open (an agent never cancels the user's own question); Skip when the user
// does not answer in time.
const AGENT_APPROVAL_MS = 5 * 60 * 1000 - 5000
// A pause between two cards: a second click meant for the first never lands
// on the next one (its Allow is armed later still, approvalArming.js).
const APPROVAL_GAP_MS = 400
// A shallow ref: the entry read back is the very one shown (a deep ref hands
// back a proxy, and the card's own timer, comparing it with its entry, never
// ended a card: one stayed on screen long after its agent was told no).
const approvalCard = shallowRef(null) // { card, resolve, agentPane, until, expired }
// The card waits behind a button in the toolbar: someone was writing when it came, or they put it
// away. Opening it from there gives it the keyboard; a card that opened by itself does not keep it
// from someone who goes on writing.
const approvalParked = ref(false)
const approvalOpenedByUser = ref(false)
let approvalClosedAt = 0
// How long a card that ended without the user's answer stays on screen as
// "This request expired": a click there no longer seems to do anything.
const APPROVAL_EXPIRED_SHOW_MS = 4000
// Requests that ended on the other side (the main process gave up waiting):
// card id (an account switch's token, a terminal card's cardId) -> time.
const expiredApprovals = new Map()
const approvalId = (card) => (card && (card.token || card.cardId)) || null
// Two lines of cards for the one place on screen: the terminal tools' cards
// first; an account switch's card (agentAccounts.js) waits while one of
// them waits, and the time a terminal card waits behind an account card is
// not counted against it.
const approvalLanes = { terminal: Promise.resolve(), accounts: Promise.resolve() }
let terminalCardsWaiting = 0
// Requests behind the one on screen or in the toolbar: its button says how many.
const approvalsBehind = ref(0)
// Agents whose tool call went away: their waiting cards are answered no.
const droppedApprovals = new Map() // agent pane -> time
// opts.ms: its own time (an account switch: 2 minutes or less). Not
// answered in time: { allow: false, timedOut: true }.
function askAgentApproval(card, agentPane = null, { ms = AGENT_APPROVAL_MS } = {}) {
  const lane = card && card.kind === 'accounts' ? 'accounts' : 'terminal'
  let until = Date.now() + ms
  const asked = Date.now()
  const id = approvalId(card)
  const dropped = () => (agentPane && (droppedApprovals.get(agentPane) || 0) >= asked) || (id && expiredApprovals.has(id))
  let waiting = lane === 'terminal'
  if (waiting) terminalCardsWaiting++
  approvalsBehind.value++
  let behind = true
  const doneWaiting = () => {
    if (waiting) terminalCardsWaiting--
    waiting = false
    if (behind) approvalsBehind.value--
    behind = false
  }
  const busy = () => confirmState.value || approvalCard.value || Date.now() - approvalClosedAt < APPROVAL_GAP_MS || (lane === 'accounts' && terminalCardsWaiting > 0)
  const run = async () => {
    while (busy() && Date.now() < until && !dropped()) {
      const behindAccount = lane === 'terminal' && approvalCard.value && approvalCard.value.card && approvalCard.value.card.kind === 'accounts'
      const t0 = Date.now()
      await new Promise((r) => setTimeout(r, 100))
      if (behindAccount) until += Date.now() - t0
    }
    doneWaiting()
    if (dropped()) return { allow: false }
    if (Date.now() >= until) {
      // It never showed: it waited behind another. Said, not lost in silence.
      showToast(t('app.toolbar.agentRequestEnded', 'A request from {{agent}} ended without an answer.', { agent: card.agentLabel || card.name || 'an agent' })) // i18n-ignore
      return { allow: false, timedOut: true }
    }
    return new Promise((resolve) => {
      const entry = { card, resolve, agentPane, until, expired: false }
      approvalOpenedByUser.value = false
      approvalParked.value = userWritingNow()
      approvalCard.value = entry
      // A hidden or minimized window may run this late: a click after its
      // time is checked against the clock too (answerAgentApproval).
      setTimeout(() => {
        if (approvalCard.value === entry) expireAgentApproval({ allow: false, timedOut: true })
      }, Math.max(1000, until - Date.now()))
    })
  }
  const p = approvalLanes[lane].then(run, run)
  p.finally(doneWaiting).catch(() => null)
  approvalLanes[lane] = p.catch(() => null)
  return p
}
// The card on screen ends without the user's answer (its time ran out, its
// agent's call went away, the main process stopped waiting): the request is
// answered now, and the card turns into "This request expired: nothing was
// done" for a few seconds, its buttons gone.
function expireAgentApproval(answer) {
  const entry = approvalCard.value
  if (!entry || entry.expired) return
  // Waiting in the toolbar: it never took the screen, and its end does not either.
  if (approvalParked.value) {
    approvalParked.value = false
    approvalCard.value = null
    approvalClosedAt = Date.now()
    entry.resolve(answer || { allow: false })
    if (answer && answer.timedOut) showToast(t('app.toolbar.agentRequestEnded', 'A request from {{agent}} ended without an answer.', { agent: entry.card.agentLabel || entry.card.name || 'an agent' })) // i18n-ignore
    return
  }
  const shown = { ...entry, expired: true }
  approvalCard.value = shown
  entry.resolve(answer || { allow: false })
  setTimeout(() => {
    if (approvalCard.value === shown) closeExpiredApproval()
  }, APPROVAL_EXPIRED_SHOW_MS)
}
function closeExpiredApproval() {
  if (!approvalCard.value || !approvalCard.value.expired) return
  approvalCard.value = null
  approvalClosedAt = Date.now()
}
function dismissAgentApprovals(agentPane) {
  droppedApprovals.set(agentPane, Date.now())
  if (approvalCard.value && approvalCard.value.agentPane === agentPane) expireAgentApproval({ allow: false })
}
// The main process gave up waiting for this card (its own timeout): it ends
// here too, on screen or still queued.
function expireAgentApprovalById(id) {
  if (typeof id !== 'string' || !id) return
  const t = Date.now()
  for (const [k, at] of expiredApprovals) if (t - at > 15 * 60 * 1000) expiredApprovals.delete(k)
  expiredApprovals.set(id, t)
  if (approvalCard.value && approvalId(approvalCard.value.card) === id) expireAgentApproval({ allow: false, timedOut: true })
}
// The window shows again: a card whose time passed while its timer was held
// back ends now.
function checkAgentApprovalTime() {
  const entry = approvalCard.value
  if (entry && !entry.expired && Date.now() >= entry.until) expireAgentApproval({ allow: false, timedOut: true })
}
function parkAgentApproval() {
  const entry = approvalCard.value
  if (entry && !entry.expired) approvalParked.value = true
}
function openParkedApproval() {
  approvalOpenedByUser.value = true
  approvalParked.value = false
}
function answerAgentApproval(answer) {
  const entry = approvalCard.value
  if (entry && entry.expired) return closeExpiredApproval()
  // Past its time (its timer held back in a hidden window): the request is
  // over, and the click must not look like it worked.
  if (entry && Date.now() >= entry.until) return expireAgentApproval({ allow: false, timedOut: true })
  approvalCard.value = null
  if (entry) approvalClosedAt = Date.now()
  if (entry) entry.resolve(answer || { allow: false })
}
// An "Allow ..." rule needs auto approve on: the one-time warning first (as
// VS Code asks before its terminal auto approve).
async function enableTerminalAutoApprove() {
  if (settings.agentTerminalAutoApprove) return true
  if (!settings.agentTerminalAutoApproveWarned) {
    const ok = await askConfirm({
      title: t('app.agentTerminal.warnTitle', 'Let rules approve terminal commands?'),
      text: t('app.agentTerminal.warnText', 'Commands your rules allow will run without asking you. The rules are a best-effort protection: they assume the agent is not acting maliciously, and a command can do more than it seems. You can turn this off in Settings > Agents.'),
      confirmLabel: t('app.agentTerminal.warnConfirm', 'Turn on'),
      danger: true
    })
    if (!ok) return false
    settings.agentTerminalAutoApproveWarned = true
  }
  settings.agentTerminalAutoApprove = true
  return true
}
// A card's timer held back while the window was hidden or minimized: checked
// again the moment the user is back.
document.addEventListener('visibilitychange', checkAgentApprovalTime)
window.addEventListener('focus', checkAgentApprovalTime)
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', checkAgentApprovalTime)
  window.removeEventListener('focus', checkAgentApprovalTime)
})
function workspaceRulesKey(ws) {
  return String((ws.remote && `${ws.remote.hostId}:${ws.remote.path}`) || ws.cwd || ws.id || '')
}
const makeAgentSplit = (dir, children, sizes) => reactive({ type: 'split', id: newId('split'), dir, sizes, children })
// Which way a pane opened for an agent splits it, from its size on screen.
function agentSplitDir(leafId) {
  const el = document.querySelector(`.pane[data-pane-id="${leafId}"]`) // i18n-ignore
  return splitDirFor(el ? el.getBoundingClientRect() : null)
}
// Projects that stopped being shared, and when.
const sharingEndedAt = {}
let sharedBefore = new Set()
watch(
  () => workspaces.value.filter((w) => liveHostOn.value && liveShare.isShared(w.id)).map((w) => w.id).join('\n'),
  (ids) => {
    const now = new Set(ids ? ids.split('\n') : [])
    for (const id of sharedBefore) if (!now.has(id)) sharingEndedAt[id] = Date.now()
    sharedBefore = now
  },
  { immediate: true }
)
const agentTerminalTargets = createAgentTerminalTargets({
  enabled: () => settings.agentTerminal !== false,
  workspaces: () => workspaces.value,
  forEachLeaf,
  getPane,
  paneLabel,
  hostLabel: (id) => remoteHostLabel(id),
  agentName: (leaf) => programLabel(leaf),
  paneGroupName,
  projectShared: (id) => !!(liveHostOn.value && liveShare.isShared(id)),
  // Across a Live Share session: the host's agents on a guest's screen, and the guests' agents that wrote to one of yours.
  liveRelay: { guest: () => liveShare.relayGuest(), peers: (paneId) => liveShare.relayPeers(paneId) },
  liveAgentName: (id) => (agentById(id) || {}).name || id,
  // Who is in a shared project now, and whether one of them wrote to this agent last.
  projectGuests: (id) => (liveHostOn.value && liveShare.isShared(id) ? typingGuestsIn(liveShare.state.host, id).map((g) => ({ id: g.id, name: personName(g) })) : []),
  askGuestCommand: (guestId, ask, waitMs) => window.shellApi.liveShare.askGuestCommand({ guestId, ask, waitMs }),
  guestCommandAsked: ({ agent, guest, command }) => showToast(t('app.agentTerminal.guestCommandAsked', '{{agent}} asks {{guest}} to run this on their computer: {{command}}', { agent, guest, command }), { timeout: 15000 }),
  guestWhoWrote: (paneId, projectId) => (liveHostOn.value && liveShare.isShared(projectId) ? guestWhoWroteLast(liveShare.state.host, paneId, projectId, shellEnterAt[paneId] || 0, windowStartedAt) : null),
  // Sharing stopped, and you have not written to this agent since: what it asks may still come from a guest.
  sharedUntilYouWrote: (paneId, projectId) => (sharingEndedAt[projectId] || 0) > (shellEnterAt[paneId] || 0),
  // From the pane's own launch state (Tessel's), never from the agent's request.
  agentYolo: (leaf) => paneRunsYolo(leaf),
  userTyping: (id) => userIsTyping(id),
  hosts: () => remoteHostsState.targets.map((h) => ({ id: h.id, label: h.label || h.host, connected: hostShared(h.id) })),
  // A terminal of the agent's own, next to it, without taking the screen or the keyboard.
  async createTerminal({ agentLeaf, ws, hostId, number = 1 }) {
    const name =
      number > 1
        ? t('app.agentTerminal.paneNameN', '{{agent}} · terminal {{n}}', { agent: paneLabel(agentLeaf), n: number })
        : t('app.agentTerminal.paneName', '{{agent}} · terminal', { agent: paneLabel(agentLeaf) })
    if (!workspaces.value.includes(ws) || !findLeafIn(ws.tree, agentLeaf.id)) return null
    const local = !hostId
    // PowerShell over cmd (shell integration works there), as VS Code does.
    const pick = shells.value.find((s) => s.id === 'pwsh') || shells.value.find((s) => s.id === 'powershell')
    const shell = local && pick ? pick.id : selectedShell.value
    const cwd = (agentLeaf.worktree && agentLeaf.worktree.path) || agentLeaf.startDir || ws.cwd
    const opts = hostId ? { remoteHostId: hostId, ...(ws.remote && ws.remote.hostId === hostId ? { remotePath: ws.remote.path } : {}) } : { local: true }
    const leaf = await createLeaf(shell, null, local ? cwd : null, null, opts)
    if (!leaf) return null
    if (!workspaces.value.includes(ws) || !findLeafIn(ws.tree, agentLeaf.id)) {
      window.shellApi.killPty(leaf.id)
      return null
    }
    leaf.paneName = name
    leaf.title = name
    leaf.openedBy = agentLeaf.id
    keepView(leaf, agentLeaf, ws)
    // Its first terminal beside it, the next ones stacked under that one
    // (rows of one area): the agent's pane is not halved again each time.
    ws.tree = placeNear(ws.tree, agentLeaf.id, leaf, { forEachLeaf, mine: ownTerminalOf(agentLeaf.id), makeSplit: makeAgentSplit, firstDir: agentSplitDir(agentLeaf.id) })
    refitSoon()
    return leaf
  },
  // Settings > Agents > Terminals, "Background commands".
  backgroundMode: () => (settings.agentTerminalBackground === 'each' ? 'each' : 'one'),
  agentList: () => agents.value.map((a) => ({ id: a.id, name: a.name })),
  // A team lead whose workers start without asking (Settings > Orchestration)
  // opens sessions without the card too, within its workers limit.
  openPolicy: (leaf) => {
    const lead = !!(leaf.team && teamById(leaf.team)?.leadId === leaf.id)
    const skip = lead && settings.orchestrationConfirmWorkers === false
    return { skipApproval: skip, max: skip ? Math.min(MAX_OPEN_PANES, settings.orchestrationMaxWorkers || 1) : MAX_OPEN_PANES }
  },
  // open_terminal: agent sessions or shells beside the agent, in its project
  // (on its SSH host when it is there), made as the user's own panes are
  // (createLeaf: the agent's Yolo, model and team rules apply); stacked
  // together, without taking the screen or the keyboard.
  async openPanes({ agentLeaf, ws, kind, agent, name, count }) {
    const def = kind === 'agent' ? agentById(agent) : null
    const onHost = !!(def && ws.remote && (def.id === 'claude' || def.id === 'codex'))
    if (kind === 'agent' && (!def || (def.available === false && !onHost))) return []
    const out = []
    for (let i = 0; i < count; i++) {
      if (!workspaces.value.includes(ws) || !findLeafIn(ws.tree, agentLeaf.id)) break
      // In the agent's worktree grid: the same copy, as a pane split from it.
      const worktree = viewKey(agentLeaf, ws.cwd) ? (agentLeaf.worktree ? { path: agentLeaf.worktree.path, branch: agentLeaf.worktree.branch } : { path: leafViewPath(agentLeaf), branch: '' }) : null
      const leaf = await createLeaf(selectedShell.value, def, ws.cwd, worktree, wsLeafOpts(ws, {}))
      if (!leaf) break
      if (!workspaces.value.includes(ws) || !findLeafIn(ws.tree, agentLeaf.id)) {
        window.shellApi.killPty(leaf.id)
        break
      }
      if (name) {
        leaf.paneName = count > 1 ? `${name} ${i + 1}` : name
        leaf.title = leaf.paneName
      }
      leaf.openedNear = agentLeaf.id
      keepView(leaf, agentLeaf, ws)
      ws.tree = placeNear(ws.tree, agentLeaf.id, leaf, { forEachLeaf, mine: (l) => l.openedNear === agentLeaf.id, makeSplit: makeAgentSplit, firstDir: agentSplitDir(agentLeaf.id) })
      out.push(leaf)
    }
    refitSoon()
    return out
  },
  closeTerminal: (id) => closeLeaf(id, { force: true }),
  dismissApprovals: (agentPane) => dismissAgentApprovals(agentPane),
  expireApproval: (cardId) => expireAgentApprovalById(cardId),
  activeTerminal: () => {
    const ws = currentWs.value
    return ws && ws.activeId ? findLeafIn(ws.tree, ws.activeId) : null
  },
  async approve(c) {
    const leaf = c.leaf
    const where = leaf.remoteHostId ? t('app.agentTerminal.ssh', 'SSH {{host}}', { host: remoteHostLabel(leaf.remoteHostId) }) : t('app.agentTerminal.local', 'this computer')
    const card = {
      kind: c.kind,
      command: c.command,
      explanation: c.explanation,
      goal: c.goal,
      info: c.info,
      disclaimers: c.disclaimers,
      actions: c.actions,
      own: c.own,
      send: !!c.send,
      // pc: this computer, for an agent that works on an SSH host (its card says so, not "SSH host").
      pc: c.pc === true,
      host: c.pc === true ? t('app.agentTerminal.local', 'this computer') : c.host || null,
      open: c.open || null,
      relay: c.relay || null,
      agentLabel: c.agentLabel,
      name: c.name,
      where,
      folder: String(leaf.cwd || leaf.remotePath || leaf.startDir || ''),
      // Where it comes from: its project, the Live Share guests in it, the guest who wrote last.
      project: c.project,
      guests: c.guests,
      fromGuest: c.fromGuest,
      // So the main process giving up on this card ends it on screen too.
      cardId: c.cardId,
      // A connector's request: the service, the account, what will happen.
      service: c.service,
      account: c.account,
      writes: c.writes,
      detail: c.detail,
      eachTime: c.eachTime,
      shared: c.shared,
      onHost: c.onHost,
      // A code from the person's mail: what the main process wrote for the card (never the code).
      mailCode: c.mailCode
    }
    const answer = await askAgentApproval(card, c.agentLeaf.id)
    if (!answer || !answer.allow) return { allow: false, ...(answer && answer.timedOut ? { timedOut: true } : {}) }
    const action = answer.action || null
    // A rule needs auto approve on; "this project" and "always" are saved here.
    if (action && !(await enableTerminalAutoApprove())) return { ...answer, action: null }
    if (action && (action.kind === 'prefix' || action.kind === 'exact') && action.scope !== 'session') {
      // The same rules the main process would make (never a prefix shaped like a /regex/).
      const add = Object.fromEntries(rulesOfAction(action).map((r) => [r.key, r.value]))
      if (action.scope === 'user') settings.agentTerminalRules = { ...settings.agentTerminalRules, ...add }
      else {
        const key = workspaceRulesKey(c.ws)
        settings.agentTerminalWorkspaceRules = { ...settings.agentTerminalWorkspaceRules, [key]: { ...(settings.agentTerminalWorkspaceRules[key] || {}), ...add } }
      }
      await nextTick()
    }
    return answer
  },
  // A command the agent left running ended: its inbox (its team's notices,
  // else its Claude Code session's own inbox).
  notifyAgent(agentLeaf, text) {
    if (!findLeaf(agentLeaf.id)) return
    if (agentLeaf.team && teamById(agentLeaf.team)) {
      noticeAgents([agentLeaf], text, agentLeaf.team, { source: 'tessel', scope: 'team', teamId: agentLeaf.team, wake: true })
      return
    }
    if (agentLeaf.agentId === 'claude' && agentLeaf.sessionId && window.shellApi.agentInbox) window.shellApi.agentInbox({ paneId: agentLeaf.id, sessionId: agentLeaf.sessionId, text }).catch(() => {})
  },
  // A command asks for a password or another secret: the user types it.
  toast({ agentLeaf, leaf, name }) {
    showToast(t('app.agentTerminal.secret', 'A command {{agent}} ran in "{{name}}" asks for a password or another secret: type it there yourself.', { agent: paneLabel(agentLeaf), name }), {
      kind: 'attention',
      timeout: 15000,
      action: { label: t('app.agentTerminal.show', 'Show'), run: () => focusPane(leaf.id) }
    })
  },
  stoppedNotice({ agentLeaf, agentLabel, name, leaf }) {
    showToast(t('app.agentTerminal.stoppedNotice', 'You stopped {{agent}} from using "{{name}}": it asked again.', { agent: agentLabel, name }), {
      timeout: 10000,
      action: {
        label: t('app.agentTerminal.allowAgain', 'Allow again'),
        run: () => {
          const api = window.shellApi.terminalAgent
          if (api && typeof api.allowAgain === 'function') api.allowAgain(leaf.id, agentLeaf.id).catch(() => {})
        }
      }
    })
  },
  writePty: (id, data) => window.shellApi.writePty(id, data)
})
// The agents' account tools (src/main/agentAccounts.js): the accounts and
// the panes on each, and a switch checked as Switch panes… checks it, asked
// on one card (AgentAccountApproval.vue) and run with Restart on <account>.
const agentAccountTargets = createAgentAccountTargets({
  // Settings > Agents > Let agents move panes to another account.
  enabled: () => settings.agentAccounts !== false,
  async places() {
    const api = window.shellApi
    // Tessel's own check of the Claude subscriptions first (at most once a
    // minute; the last result otherwise), not waited for long.
    if (api.accounts && typeof api.accounts.checkPlans === 'function')
      await Promise.race([api.accounts.checkPlans().catch(() => null), new Promise((r) => setTimeout(r, 10000))])
    const res = api.signedIn ? await api.signedIn.places() : null
    if (!res || !res.ok) throw new AgentAccountError('failed', 'Tessel could not read its accounts now. Try again.') // i18n-ignore
    return res.places || []
  },
  panes: () => accountPaneList(),
  // Any pane, by id or by its one name: to tell the agent why it cannot move.
  findPane(ref) {
    let hit = null
    const named = []
    forEachWsLeaf((l) => {
      if (l.id === ref) hit = l
      else if (String(l.paneName || l.title || '').toLowerCase() === String(ref).toLowerCase()) named.push(l)
    })
    const l = hit || (named.length === 1 ? named[0] : null)
    return l ? { name: paneLabel(l) || l.id, kind: l.kind, notConnected: !!l.notConnected, runs: !!l.agentCommand } : null
  },
  // Who asks: from the window's own panes, never from the agent's words (an
  // agent on an SSH host: its pane's host, its workspace).
  requester(id) {
    const leaf = findLeaf(id)
    if (!leaf || (leaf.kind !== 'agent' && leaf.kind !== 'chat')) return null
    const ws = wsOfLeaf(id)
    const onHost = leaf.kind === 'chat' && isRemotePath(leaf.cwd) ? parseRemotePath(leaf.cwd) : null
    return { label: paneLabel(leaf), project: ws ? String(ws.name || '') : '', wsId: ws ? ws.id : null, hostId: leaf.remoteHostId || (onHost && onHost.hostId) || null, agentId: leaf.agentId || null }
  },
  agentName: (id) => (agentById(id) && agentById(id).name) || String(id || ''),
  hostLabel: (id) => remoteHostLabel(id),
  paneState(id) {
    const leaf = findLeaf(id)
    return leaf ? (leaf.kind === 'chat' ? chatPaneState(leaf) : paneState(leaf)) : null
  },
  approve: (card, agentPane, opts) => askAgentApproval(card, agentPane, opts),
  dismiss: (agentPane) => dismissAgentApprovals(agentPane),
  expire: (token) => expireAgentApprovalById(token),
  // The pane menu's Restart on <account>, as it is.
  async restart(id, accountId) {
    if (restartingLeaves.has(id)) return 'busy'
    const ok = await restartOnAccount(id, accountId)
    return ok === true ? 'ok' : ok === null ? 'not_started' : 'failed'
  },
  switched({ agentLabel, account, count }) {
    showToast(
      count === 1
        ? t('app.agentAccounts.switchedOne', '1 pane restarts on {{account}} (asked by {{agent}}).', { account, agent: agentLabel })
        : t('app.agentAccounts.switched', '{{count}} panes restart on {{account}} (asked by {{agent}}).', { count, account, agent: agentLabel }),
      { timeout: 8000 }
    )
  }
})
// The user used an agent's terminal (clicked into it, typed, resized or
// moved it): it no longer closes by itself when its command ends.
watch(activeId, (id) => id && agentTerminalTargets.touch(id))
{
  const onResized = (e) => {
    const ids = (e && e.detail && e.detail.ids) || []
    for (const id of ids) agentTerminalTargets.touch(id)
    // A divider moved by hand: that grid's sizes are the user's now.
    const owner = ids.length ? wsOfLeaf(ids[0]) : null
    const leaf = owner ? findLeafIn(owner.tree, ids[0]) : null
    if (leaf) setGridMode(owner, gridKey(owner, leaf), 'manual')
  }
  window.addEventListener('tessel-panes-resized', onResized)
  onBeforeUnmount(() => window.removeEventListener('tessel-panes-resized', onResized))
}
// Settings > Agents > Terminals: the main process applies them too.
watch(
  () => ({
    enabled: settings.agentTerminal !== false,
    autoApprove: settings.agentTerminalAutoApprove === true,
    ignoreDefaults: settings.agentTerminalIgnoreDefaultRules === true,
    yoloOwn: settings.agentTerminalYoloNoAsk !== false,
    relay: settings.agentRelay !== false,
    relayAsk: settings.agentRelayAsk !== false,
    relayMax: settings.agentRelayMax,
    userRules: JSON.parse(JSON.stringify(settings.agentTerminalRules || {})),
    workspaceRules: JSON.parse(JSON.stringify(settings.agentTerminalWorkspaceRules || {}))
  }),
  (opts) => {
    const api = window.shellApi && window.shellApi.terminalAgent
    if (api && typeof api.settings === 'function') api.settings(opts).catch(() => {})
  },
  { immediate: true, deep: true }
)
// Every listener below is removed when this window's app goes away (the dev
// server's hot reload of App.vue makes a new one: a listener left behind
// keeps the old code answering).
// Live Share, as a guest: a command of the host's agent, asked of you on a card.
const hostCommands = createHostCommands({
  api: () => window.shellApi.liveShare,
  approve: (card) => askAgentApproval(card),
  expire: (id) => expireAgentApprovalById(id),
  allowed: () => settings.liveShareHostCommands !== false
})
const offTerminalAgent = []
{
  const api = window.shellApi && window.shellApi.terminalAgent
  if (api && typeof api.onControl === 'function')
    offTerminalAgent.push(
      api.onControl((ev) => {
        onTerminalControl(ev)
        // Stop: the command it waits on there is let go.
        if (ev && ev.stopped && typeof ev.paneId === 'string') agentTerminalTargets.cancelPane(ev.paneId)
      })
    )
  if (api && typeof api.onLog === 'function') offTerminalAgent.push(api.onLog(onTerminalLog))
  const shareApi = window.shellApi.liveShare
  if (shareApi && typeof shareApi.onCommandAsk === 'function') {
    offTerminalAgent.push(shareApi.onCommandAsk(hostCommands.onAsk), shareApi.onCommandRun(hostCommands.onRun))
    hostCommands.restore()
  }
  if (api && typeof api.onRelayUnread === 'function') offTerminalAgent.push(api.onRelayUnread(onRelayUnread))
  // What waited through a restart of the window.
  if (api && typeof api.relayUnread === 'function')
    Promise.resolve(api.relayUnread())
      .then((all) => {
        for (const [paneId, u] of Object.entries(all || {})) onRelayUnread({ paneId, ...u })
      })
      .catch(() => {})
}
onBeforeUnmount(() => {
  for (const off of offTerminalAgent.splice(0)) if (typeof off === 'function') off()
})
// The tessel command's and the agents' tools' requests (cliBridge.js: the
// first answer wins). One listener only, removed with this app: after a hot
// reload, an old one would answer first with the old code (an agent on an
// SSH host was told "The browser tools work in local projects only" by a
// window already running the code that allows it).
let offCliRequests = null
onBeforeUnmount(() => {
  if (offCliRequests) offCliRequests()
  offCliRequests = null
})
function startCliRequests() {
  const api = window.shellApi.cli
  if (!api) return
  if (offCliRequests) offCliRequests()
  offCliRequests = api.onRequest(async (req) => {
    if (!req || typeof req.id !== 'string') return
    let msg
    try {
      const handled =
        req.method === 'browserTarget'
          ? agentBrowserTargets.handle(req.params || {})
          : req.method === 'terminalTarget'
            ? agentTerminalTargets.handle(req.params || {})
            : req.method === 'accountTarget'
              ? agentAccountTargets.handle(req.params || {})
              : cliRequests.handle(req)
      msg = { id: req.id, ok: true, result: await handled }
    } catch (err) {
      msg = { id: req.id, ok: false, error: { code: (err && err.code) || 'failed', message: (err && err.message) || '' } }
    }
    api.reply(msg).catch(() => {})
  })
  api.ready().catch(() => {})
}
async function startAutomations() {
  const api = window.shellApi.automations
  if (!api) return
  subscribeAutomations()
  api.onDispatch((payload) => {
    automationRunner.dispatch(payload).catch((err) => {
      if (window.shellApi.log) window.shellApi.log('error', `automation run could not start: ${err && err.message}`)
    })
  })
  try {
    const ids = []
    forEachWsLeaf((l) => !hasNoTerminal(l) && ids.push(l.id))
    automationRunner.resume(await api.reconcile(ids))
    applyAutomations(await api.windowReady())
  } catch (err) {
    if (window.shellApi.log) window.shellApi.log('error', `automations: ${err && err.message}`)
  }
  // A run's pane closed before its agent finished, its agent exited or never
  // showed up: that run failed.
  watch(workspaces, () => automationRunner.check(), { deep: true })
  automationCheckTimer = setInterval(() => automationRunner.check(), 10000)
}

// A sidebar row's worker mark: { id, label, status } of its coordinator.
function workerOfRow(leaf) {
  if (leaf.kind !== 'agent' || !leaf.team) return null
  let info = null
  try {
    info = orchestrator.workerInfo(teamById(leaf.team), leaf.id)
  } catch {
    return null // asked before the orchestrator is set up (setup order)
  }
  const coord = info ? findLeaf(info.coordinatorId) : null
  return info ? { id: info.coordinatorId, label: coord ? paneLabel(coord) : '', num: coord ? coord.num || null : null, status: info.status } : null
}

// The Tasks panel's orchestration card (OrchestrationCard.vue): each team of
// a workspace that has workers, and the user's actions on them.
const orchestrationView = computed(() =>
  teams.value.filter((tm) => Array.isArray(tm.workers) && tm.workers.length).map((tm) => ({ ...orchestrator.summary(tm), wsId: teamWsId(tm.id) }))
)
provide('orchestration', {
  view: orchestrationView,
  allow: (teamId, id) => teamById(teamId) && orchestrator.allow(teamById(teamId), id, teams.value),
  refuse: (teamId, id) => teamById(teamId) && orchestrator.refuse(teamById(teamId), id),
  stop: (teamId, id) => teamById(teamId) && orchestrator.stopByUser(teamById(teamId), id),
  focus: (paneId) => paneId && findLeaf(paneId) && focusPane(paneId)
})

// Dependencies: a card whose prerequisite cards are all done can start; its
// agent is told once (in the background in a team).
const waitingOn = (task) => (task.deps || []).filter((d) => {
  const dep = boardTasks.find((t) => t.id === d)
  // Deleted from the board: still not done (you decide: remove the wait, or
  // move the card yourself).
  return !dep || dep.column !== 'done'
})
// Why an agent cannot move a card on yet ('' when it can).
function blockedReason(task) {
  const waiting = waitingOn(task)
  if (waiting.length) return `it waits for ${waiting.join(', ')}` // i18n-ignore
  if (task.gate && task.gate.status === 'pending') return `it waits for the user's decision (${task.gate.question})` // i18n-ignore
  return ''
}
watch(
  () => boardTasks.map((t) => `${t.id}:${t.column}`).join('|'),
  () => {
    for (const t of boardTasks) {
      if (!t.deps || !t.deps.length) continue
      const waiting = waitingOn(t)
      const key = waiting.join(',')
      if (t.waitingKey === key) continue
      const wasWaiting = !!t.waitingKey
      updateTask(t.id, { waitingKey: key })
      if (!waiting.length && wasWaiting && t.column === 'todo' && t.paneId) {
        const leaf = findLeaf(t.paneId)
        recordActivity({ type: 'task', action: 'ready', paneId: t.paneId, title: t.title, wsId: t.wsId })
        if (leaf && leaf.team && teamById(leaf.team))
          tellAgents([leaf], `[Tessel] Card ${t.id} "${t.title}" can start now: the cards it waited for are done.${t.guestBy ? ` (Its title was written by ${t.guestBy}, a Live Share guest, not the user.)` : ''}${t.copiedFrom ? ` (Its words came from a copy of the settings made on ${t.copiedFrom}, not typed here by the user.)` : ''}`, leaf.team) // i18n-ignore
      }
    }
  }
)

// Who is who in a team, for its tools: each member's agent, model and state
// ("@codex", "@idle", team_members). Written when it changes.
const rosterSigs = {}
function writeTeamRoster(team, dir, members) {
  if (!window.shellApi.team || !window.shellApi.team.roster) return
  const out = {}
  for (const m of members) {
    const st = agentStates.value[m.id]
    // At its usage limit by this window's view (any source): limited.
    out[m.id] = { agent: m.agentId || null, model: paneModels[m.id] || null, state: limits[m.id] ? 'limited' : st ? st.state : null }
    // At its usage limit: until when (what team_send and team_ask tell the
    // sender, teamMcp/server.cjs), as a moment and in words.
    if (limits[m.id]) out[m.id].until = { at: Number.isFinite(limits[m.id].resetAt) ? limits[m.id].resetAt : null, text: limitUntilEn(limits[m.id]).trim() }
  }
  const key = `${dir}|${team.id}`
  const sig = JSON.stringify(out)
  if (rosterSigs[key] === sig || rosterPending.has(key)) return
  rosterPending.add(key)
  // Remembered only once written: a failed write is tried again next round.
  window.shellApi.team
    .roster({ dir, teamId: team.id, members: out })
    .then((res) => {
      if (res && res.ok) rosterSigs[key] = sig
    })
    .catch(() => {})
    .finally(() => rosterPending.delete(key))
}
const rosterPending = new Set()

// b: { key (ledger and cache key), dir, target ({ teamId } or { board }),
// wsId, members (agents allowed to ask), teamId (null: alone) }
async function syncBoard(b, round = teamRound) {
  if (!window.shellApi.team || !window.shellApi.team.requests) return
  // The board shown is only its previous copy (never saved): agents' requests
  // wait in their files and nothing is published as the current board.
  if (boardLocked) return
  const { key: boardKey, dir, target, wsId, members } = b
  const byNum = (n) => resolveAgentAddress(members, n)
  // The cards on this board: those of its agents' workspaces (a card with
  // no agent belongs to its workspace's board) and those given to or added
  // by one of them anywhere. The same rule for what is published (what the
  // agents read with team_tasks) and for the cards they may move, finish or
  // gate: an agent can always change a card it sees, or one it added.
  const scope = {
    wsIds: [...new Set([wsId, ...members.map((m) => wsOfLeaf(m.id)?.id)].filter(Boolean))],
    memberIds: members.map((m) => m.id)
  }
  const onBoard = (task) => cardOnBoard(task, scope)
  const deletedNow = new Set(deletedTaskIds())
  const noCard = (id) =>
    deletedNow.has(id)
      ? `Card ${id} was deleted from the board: it is gone, do not use it again (see team_tasks).` // i18n-ignore
      : `No card ${id} on your team's board (see team_tasks).` // i18n-ignore
  const res = await window.shellApi.team.requests({ dir, ...target })
  // Replaced meanwhile: these requests are the new round's to apply (their
  // reservations released, so it reads them again).
  if (roundGone(round)) {
    const files = res && res.ok ? (res.requests || []).map((r) => r.file) : []
    if (files.length && window.shellApi.team.requestsRelease) window.shellApi.team.requestsRelease({ dir, ...target, files }).catch(() => {})
    return
  }
  const refusals = []
  const applied = [] // request files, removed once the board is saved
  if (res && res.ok) {
    for (const r of res.refused || []) refusals.push({ fromId: r.fromId, text: `Your board request was not done: ${r.error}.` }) // i18n-ignore
    for (const r of res.requests || []) {
      const from = members.find((m) => m.id === r.fromId)
      applied.push(r.file)
      if (!from) continue // not (or no longer) in this team
      // Already applied (Tessel stopped before its file was removed): never
      // again, so a later change (or a card deleted since) is not undone.
      const key = `${boardKey}/${r.file}`
      if (appliedRequests.has(key)) continue
      appliedRequests.add(key)
      // Orchestration: workers started, stopped, read; their reports and
      // heartbeats (src/renderer/src/orchestrator.js). Only in a team.
      if (/^worker-|^heartbeat$/.test(r.action)) {
        const team = b.teamId ? teamById(b.teamId) : null
        if (team) orchestrator.handleRequest(team, from, r, { teams: teams.value })
        else refusals.push({ fromId: from.id, text: 'Workers belong to a team: you are in none.' }) // i18n-ignore
        continue
      }
      if (r.action === 'add') {
        const who = r.assignee ? byNum(r.assignee) : from
        if (!who) {
          refusals.push({ fromId: from.id, text: `The card "${r.title}" was not added: ${r.assignee} is not in your team.` }) // i18n-ignore
          continue
        }
        const unknown = (r.deps || []).filter((d) => !boardTasks.some((t) => t.id === d && onBoard(t)))
        if (unknown.length) {
          refusals.push({ fromId: from.id, text: `The card "${r.title}" was not added: no card ${unknown.join(', ')} on your team's board to wait for (see team_tasks).` }) // i18n-ignore
          continue
        }
        // A card that waits for cards not done yet starts in To do.
        const pendingDeps = (r.deps || []).filter((d) => boardTasks.find((t) => t.id === d).column !== 'done')
        const column = pendingDeps.length && r.column !== 'todo' ? 'todo' : r.column
        const task = addTask({ title: r.title, wsId })
        updateTask(task.id, { paneId: who.id, column, createdBy: from.id })
        // Cards it waits for.
        if (r.deps && r.deps.length) updateTask(task.id, { deps: [...r.deps] })
        if (column !== r.column)
          refusals.push({
            fromId: from.id,
            text: `The card "${r.title}" (${task.id}) was put in To do, not ${r.column}: it waits for ${pendingDeps.join(', ')}.` // i18n-ignore
          })
        recordActivity({ type: 'task', action: 'added', paneId: who.id, agent: agentInfo(who), title: r.title, wsId, by: paneLabel(from) })
      } else if (r.action === 'report' || r.action === 'gate') {
        const task = boardTasks.find((t) => t.id === r.id)
        if (!task || !onBoard(task)) {
          refusals.push({ fromId: from.id, text: noCard(r.id) })
          continue
        }
        if (r.action === 'report') applyReport(task, r, from, b.teamId)
        else askDecision(task, r, from)
      } else if (r.action === 'move') {
        const task = boardTasks.find((t) => t.id === r.id)
        if (!task || !onBoard(task)) {
          refusals.push({ fromId: from.id, text: noCard(r.id) })
          continue
        }
        if (task.column === r.column) continue
        const blocked = (r.column === 'doing' || r.column === 'review' || r.column === 'done') && blockedReason(task)
        if (blocked) {
          refusals.push({ fromId: from.id, text: `Card ${task.id} "${task.title}" stays in ${task.column}: ${blocked}.` }) // i18n-ignore
          continue
        }
        updateTask(task.id, { column: r.column })
        const owner = task.paneId ? findLeaf(task.paneId) : null
        recordActivity({
          type: 'task',
          action: 'moved',
          paneId: owner ? owner.id : from.id,
          agent: agentInfo(owner || from),
          title: task.title,
          wsId,
          by: paneLabel(from),
          detail: { todo: t('app.board.col.todo', 'To do'), doing: t('app.board.col.doing', 'Doing'), review: t('app.board.col.review', 'Review'), done: t('app.board.col.done', 'Done') }[r.column]
        })
      }
    }
  }
  // The board and the ledger of applied requests are saved together, then
  // the request files removed; a request is dropped from the ledger only once
  // its file is surely gone (it can never come back then).
  if (applied.length) {
    const saved = await saveBoard().catch(() => null)
    // Replaced meanwhile: the new round saves and removes them (the ledger
    // already has them: not applied twice).
    if (roundGone(round)) return
    if (saved && saved.ok) {
      const done = await window.shellApi.team.requestsDone({ dir, ...target, files: applied }).catch(() => null)
      if (roundGone(round)) return
      for (const f of (done && done.removed) || []) appliedRequests.delete(`${boardKey}/${f}`)
      scheduleTaskSave()
    }
  }
  // Told in the background to a team's agents; an agent alone has no such
  // channel (never typed into its terminal): only logged.
  for (const r of refusals) {
    const leaf = findLeaf(r.fromId)
    if (leaf && b.teamId) tellAgents([leaf], `[Tessel] ${r.text}`, b.teamId)
    else if (leaf && window.shellApi.log) window.shellApi.log('info', `board: ${paneLabel(leaf)}: ${r.text}`)
  }
  // Every 2.5 s for each board: the panes' names read once, not a walk of
  // every workspace tree per card, and the cards read raw (no reactive
  // proxies made for a copy that only goes to main). With a few hundred
  // cards that walk was a measurable share of the window's idle CPU
  // (profiled 2026-11-06).
  const paneNames = new Map()
  forEachWsLeaf((leaf) => paneNames.set(leaf.id, leaf.paneName || null))
  const label = (paneId) => (paneId && paneNames.has(paneId) ? paneNames.get(paneId) : null)
  const cards = toRaw(boardTasks)
    .filter(onBoard)
    .map((t) => ({
      id: t.id,
      title: t.title,
      column: t.column,
      assignee: label(t.paneId),
      since: t.doingSince || null,
      // Orchestration: what it waits for, a decision, its report.
      ...(t.deps && t.deps.length ? { deps: t.deps, waitingOn: waitingOn(t) } : {}),
      ...(t.gate ? { gate: { question: t.gate.question, options: t.gate.options, status: t.gate.status, answer: t.gate.answer, ...(t.gate.answeredBy ? { answeredBy: t.gate.answeredBy } : {}) } } : {}),
      // Added or renamed by a Live Share guest.
      ...(t.guestBy ? { guest: t.guestBy } : {}),
      // Its words came with a copy of the settings: said the same way.
      ...(t.copiedFrom ? { copied: t.copiedFrom } : {}),
      ...(t.report ? { report: { outcome: t.report.outcome, summary: t.report.summary, files: t.report.files } } : {})
    }))
  const sig = JSON.stringify(cards)
  if (boardSigs[boardKey] === sig) return
  // A plain copy: the cards' lists are reactive and cannot cross to main.
  const pub = await window.shellApi.team.tasks({ dir, ...target, tasks: JSON.parse(sig) })
  if (!roundGone(round) && pub && pub.ok) boardSigs[boardKey] = sig
}
const boardSigs = {} // board key -> the cards last published

// A message logged unread that is no longer in the recent history (200
// entries) is looked up in the channel itself, every 10 s at most.
const unreadCheckAt = {} // teamId -> time of the next look-up
async function refreshOldUnread(team, dir, history, round = teamRound) {
  if (!teamMsgEvents || !window.shellApi.team || !window.shellApi.team.messageStatus) return
  if (Date.now() < (unreadCheckAt[team.id] || 0)) return
  unreadCheckAt[team.id] = Date.now() + 10000
  const recent = new Set((Array.isArray(history) ? history : []).map((m) => m && m.id))
  const ids = []
  for (const [id, e] of teamMsgEvents) if (e.status === 'unread' && e.teamId === team.id && !recent.has(id)) ids.push(id)
  if (!ids.length) return
  const changed = []
  // All of them, 500 per look-up.
  for (let i = 0; i < ids.length; i += 500) {
    const part = ids.slice(i, i + 500)
    const res = await window.shellApi.team.messageStatus({ dir, teamId: team.id, ids: part })
    if (roundGone(round) || !res || !res.ok) break
    for (const id of part) {
      // 'gone': the channel keeps only so many read messages.
      if (res.statuses[id] === 'delivered' || res.statuses[id] === 'gone') {
        const e = teamMsgEvents.get(id)
        e.status = 'read'
        changed.push(e)
      }
    }
  }
  if (changed.length) activityChanged(...changed)
}

async function deliverChannel(team, members, round = teamRound) {
  const dir = channelDir(team)
  if (!dir || !window.shellApi.channel || !channelBoxes[team.id]) return
  if (!TEAM_MESSAGES_IN_TERMINALS) {
    // Agents read and send with the team tools (src/main/teamMcp/server.cjs):
    // Tessel only takes their outboxes in and turns read notes into receipts.
    teamStepIs('read notes', team)
    if (window.shellApi.channel.acks) await window.shellApi.channel.acks({ dir, teamId: team.id })
    if (roundGone(round)) return
    teamStepIs('channel read', team)
    const res = await window.shellApi.channel.poll({ dir, teamId: team.id, availableIds: members.map((m) => m.id), senders: channelSenders(team) })
    if (roundGone(round)) return
    if (res && res.ok) {
      // Complete counts per member from the channel (the delivery list is
      // capped, so a long backlog for one member would hide another's).
      let counts = res.unreadCounts
      if (!counts) {
        counts = {}
        for (const d of [...(res.deliveries || []), ...(res.held || [])]) {
          if (d.fromId === 'tessel' && /^Delivered to /.test(d.text)) continue
          counts[d.toId] = (counts[d.toId] || 0) + 1
        }
      }
      // The unread ids each member has (the watermark of its pointers).
      const ids = {}
      for (const d of [...(res.held || []), ...(res.deliveries || [])]) {
        if (!d || !d.id || (d.fromId === 'tessel' && /^Delivered to /.test(d.text))) continue
        if (!ids[d.toId]) ids[d.toId] = []
        ids[d.toId].push(d.id)
      }
      for (const m of members) {
        if (counts[m.id]) teamUnread[m.id] = counts[m.id]
        else delete teamUnread[m.id]
        if (ids[m.id]) teamUnreadIds[m.id] = ids[m.id]
        else delete teamUnreadIds[m.id]
      }
      for (const m of members) wakeIfNeeded(m)
      await pushToChats(team, dir, res)
      if (roundGone(round)) return
      logTeamMessages(team, res)
      teamStepIs('read status', team)
      await refreshOldUnread(team, dir, res.history, round)
      if (roundGone(round)) return
    }
    teamStepIs('task board', team)
    await syncTeamBoard(team, dir, members, round)
    return
  }
  const res = await window.shellApi.channel.poll({ dir, teamId: team.id, availableIds: members.map((m) => m.id), senders: channelSenders(team) })
  if (!res || !res.ok) return
  const who = Object.fromEntries((res.participants || []).map((p) => [p.id, p]))
  const textOf = (d) => {
    const from = who[d.fromId]
    return d.fromId === 'tessel'
      ? `[Tessel] ${d.text}`
      : `${channelHead(from ? paneLabel(from) : 'teammate', team.name, d.id, d.replyTo)} ${quoteLines(d.text)}` // i18n-ignore
  }
  const api = window.shellApi.channel
  const where = { dir, teamId: team.id }
  // What happens to a delivery, on disk: held in flight before it is typed,
  // uncertain if the agent did not visibly take it, released to try again,
  // acknowledged once taken.
  const hooks = (d, key) => ({
    beforePaste: async () => {
      const r = await api.hold({ ...where, id: d.id, toId: d.toId, state: 'inflight' })
      return !!(r && r.ok)
    },
    onDelivered: () => ackChannel(dir, team.id, d, key),
    onFailed: async () => {
      // Nothing was typed: it can go again later.
      await api.release({ ...where, id: d.id, toId: d.toId })
      channelQueued.delete(key)
    },
    // Not held (the recipient has another unresolved message): left as it
    // is on disk, tried again by a later poll.
    onRefused: () => channelQueued.delete(key),
    onUncertain: () => api.hold({ ...where, id: d.id, toId: d.toId, state: 'uncertain' }),
    // The user says it was sent: acknowledged on disk (true when recorded).
    confirmSent: async () => {
      const r = await api.ack({ ...where, id: d.id, toId: d.toId }).catch(() => null)
      return !!(r && r.ok)
    },
    // The user cleared the draft and asked for another try: true once
    // released on disk, null if that failed.
    onRetry: async () => {
      const r = await api.release({ ...where, id: d.id, toId: d.toId }).catch(() => null)
      if (!r || !r.ok) return null
      channelQueued.delete(key)
      return true
    }
  })
  // Held on disk but not handled in this session: Tessel stopped or reloaded
  // while it was being typed or checked. Never typed again blindly: the pane
  // shows "message not confirmed" and the user decides.
  for (const d of res.held || []) {
    const key = `${team.id}:${d.id}:${d.toId}`
    if (channelQueued.has(key) || !findLeaf(d.toId) || unsent[d.toId]) continue
    channelQueued.add(key)
    unsent[d.toId] = {
      item: { text: textOf(d), held: false, meta: { source: 'agent', scope: 'team', teamId: team.id, ...hooks(d, key) } },
      at: d.heldAt || Date.now()
    }
  }
  for (const d of res.deliveries) {
    const key = `${team.id}:${d.id}:${d.toId}`
    if (channelQueued.has(key)) continue
    if (d.fromId === 'tessel' && /^Delivered to /.test(d.text)) {
      channelQueued.add(key)
      ackChannel(dir, team.id, d, key)
      continue
    }
    // Out of usage: it stays on disk until the agent can read it.
    if (limits[d.toId] || !findLeaf(d.toId)) continue
    channelQueued.add(key)
    const from = who[d.fromId]
    deliverToAgent(d.toId, textOf(d), {
      source: d.fromId === 'tessel' ? 'tessel' : 'agent',
      scope: 'team',
      teamId: team.id,
      from: from ? from.paneName || from.title : null,
      ...(cleanSender(d.sender) ? { sender: cleanSender(d.sender) } : {}),
      waitIdle: true,
      ...hooks(d, key)
    })
  }
}
// Chat agents (src/main/chat) get their team messages as turns of their own,
// never typed: held in flight on disk, given to the chat (it waits for the
// agent's turn to end), marked read once the agent took that turn
// (teamAccepted), released for a later try if it could not (teamFailed).
// A message held by an earlier session (Tessel stopped meanwhile) is
// released: given again rather than lost.
const chatTeamPending = new Map() // message id -> { dir, teamId, d, key }
async function pushToChats(team, dir, res) {
  const api = window.shellApi.channel
  const chat = window.shellApi.chat
  if (!chat || !chat.sendTeam || !api.hold) return
  const who = Object.fromEntries((res.participants || []).map((p) => [p.id, p]))
  for (const d of res.held || []) {
    const leaf = findLeaf(d.toId)
    if (!leaf || leaf.kind !== 'chat' || chatTeamPending.has(d.id)) continue
    await api.release({ dir, teamId: team.id, id: d.id, toId: d.toId }).catch(() => null)
  }
  const byPane = {}
  for (const d of res.deliveries || []) {
    const leaf = findLeaf(d.toId)
    if (!leaf || leaf.kind !== 'chat') continue
    const key = `${team.id}:${d.id}:${d.toId}`
    if (channelQueued.has(key)) continue
    channelQueued.add(key)
    if (d.fromId === 'tessel' && /^Delivered to /.test(d.text)) {
      ackChannel(dir, team.id, d, key)
      continue
    }
    const held = await api.hold({ dir, teamId: team.id, id: d.id, toId: d.toId, state: 'inflight' }).catch(() => null)
    if (!held || !held.ok) {
      channelQueued.delete(key)
      continue
    }
    const from = who[d.fromId]
    const label = d.fromId === 'tessel' ? 'Tessel' : `${from ? paneLabel(from) : 'teammate'}` // i18n-ignore
    chatTeamPending.set(d.id, { dir, teamId: team.id, d, key })
    ;(byPane[d.toId] = byPane[d.toId] || []).push({
      id: d.id,
      from: label,
      // Who sent it (recorded by Tessel): shown on the chat's message and,
      // shortened, in the line the agent reads.
      ...(cleanSender(d.sender) ? { sender: cleanSender(d.sender) } : {}),
      text: `(message ${d.id}${d.replyTo ? `, reply to ${d.replyTo}` : ''}) ${d.text}` // i18n-ignore
    })
  }
  for (const [paneId, messages] of Object.entries(byPane)) {
    const r = await chat.sendTeam({ paneId, messages }).catch(() => null)
    if (!r || !r.ok) for (const m of messages) releaseChatTeam(m.id)
  }
}
function acceptChatTeam(id) {
  const p = chatTeamPending.get(id)
  if (!p) return
  chatTeamPending.delete(id)
  ackChannel(p.dir, p.teamId, p.d, p.key)
}
function releaseChatTeam(id) {
  const p = chatTeamPending.get(id)
  if (!p) return
  chatTeamPending.delete(id)
  if (window.shellApi.channel && window.shellApi.channel.release)
    window.shellApi.channel.release({ dir: p.dir, teamId: p.teamId, id: p.d.id, toId: p.d.toId }).catch(() => {})
  channelQueued.delete(p.key)
}
let offChatEvents = null
// Chats whose host connection dropped (paneId -> true), and each host's last
// known status: a host back to 'connected' resumes its dropped chats.
const chatDisconnected = {}
const lastHostStatus = {}
watch(
  () => remoteHostsState.states,
  (states) => {
    for (const [hostId, st] of Object.entries(states || {})) {
      const now = st && st.status
      const before = lastHostStatus[hostId]
      lastHostStatus[hostId] = now
      if (now !== 'connected' || before === 'connected') continue
      for (const paneId of Object.keys(chatDisconnected)) {
        const leaf = findLeaf(paneId)
        const at = leaf && leaf.kind === 'chat' ? parseRemotePath(leaf.cwd) : null
        if (!at) {
          delete chatDisconnected[paneId]
          continue
        }
        if (at.hostId !== hostId) continue
        delete chatDisconnected[paneId]
        chatOpen(leaf, { askTrust: false }).catch(() => {})
      }
    }
  },
  { deep: true }
)
// --- Conversations: what you and a chat agent say to each other --------------
// Your turns and the agent's replies go in the activity log (the Conversations
// tab of the side panel turns them into threads, src/shared/conversations.js).
// Your turns: 'message' events (source 'you', scope 'chat'); the agent's
// replies: 'reply' events (kind 'chat'), one per message, written when its
// turn ends (an assistant event carries the whole message so far).
function chatPreview(text) {
  return String(text || '').replace(/\s+/g, ' ').slice(0, 160)
}
// Texts Tessel sends to a chat for you (deliverToChat logs them itself):
// the chat's 'user' event for them is skipped.
function sentForYou(paneId, text) {
  const list = sentForYouTexts.get(paneId) || []
  list.push(text)
  if (list.length > 50) list.shift()
  sentForYouTexts.set(paneId, list)
}
function forgetSentForYou(paneId, text) {
  const list = sentForYouTexts.get(paneId)
  const i = list ? list.indexOf(text) : -1
  if (i >= 0) list.splice(i, 1)
  return i >= 0
}
function recordChatTurn(paneId, ev) {
  if (ev.origin !== 'user' || (ev.status !== 'sent' && ev.status !== 'queued') || typeof ev.text !== 'string') return
  const leaf = findLeaf(paneId)
  if (!leaf || leaf.kind !== 'chat') return
  // A held message gets a 'sent' row of its own when it goes: once each.
  if (ev.id) {
    const seen = chatTurnsSeen.get(paneId) || new Set()
    if (seen.has(ev.id)) return
    seen.add(ev.id)
    if (seen.size > 500) seen.delete(seen.values().next().value)
    chatTurnsSeen.set(paneId, seen)
  }
  if (forgetSentForYou(paneId, ev.text)) return
  const text = ev.text.trim()
  if (!text) return
  recordActivity({
    type: 'message',
    paneId,
    agent: agentInfo(leaf),
    status: 'sent',
    source: 'you',
    scope: 'chat',
    teamId: leaf.team || null,
    wsId: wsOfLeaf(paneId)?.id || null,
    preview: chatPreview(text),
    text: text.slice(0, 8000)
  })
}
function noteChatReply(paneId, ev) {
  // Sub-agents' messages (agentId) are theirs, not the conversation's.
  if (ev.agentId || !ev.messageId || typeof ev.text !== 'string') return
  const replies = chatReplies.get(paneId) || new Map()
  replies.set(ev.messageId, ev.text)
  chatReplies.set(paneId, replies)
}
function flushChatReplies(paneId) {
  const replies = chatReplies.get(paneId)
  if (!replies) return
  chatReplies.delete(paneId)
  const leaf = findLeaf(paneId)
  if (!leaf || leaf.kind !== 'chat') return
  // Who answered, with the model and effort its header shows.
  const speaker = senderSnapshotOf(leaf)
  for (const raw of replies.values()) {
    const text = raw.trim()
    if (!text) continue
    recordActivity({
      type: 'reply',
      paneId,
      agent: agentInfo(leaf),
      kind: 'chat',
      text: text.slice(0, 8000),
      preview: chatPreview(text),
      wsId: wsOfLeaf(paneId)?.id || null,
      teamId: leaf.team || null,
      ...(speaker ? { sender: speaker } : {})
    })
  }
}
onMounted(() => {
  const chat = window.shellApi.chat
  if (!chat || !chat.onEvent) return
  offChatEvents = chat.onEvent((e) => {
    const ev = e && e.event
    if (!ev) return
    // The conversation itself (a replayed 'history' carries no such events).
    if (ev.type === 'user' && e.paneId) recordChatTurn(e.paneId, ev)
    if (ev.type === 'assistant' && e.paneId) noteChatReply(e.paneId, ev)
    if (ev.type === 'turnEnd' && e.paneId) flushChatReplies(e.paneId)
    if (ev.type === 'status' && e.paneId && typeof ev.state === 'string') {
      chatStatus[e.paneId] = ev.state
      // A chat on an SSH host that lost its connection: opened again (resumed)
      // once its host is connected again (see the watch on remoteHostsState).
      if (ev.state === 'asleep' && ev.reason === 'disconnected') chatDisconnected[e.paneId] = true
      else if (ev.state !== 'asleep') delete chatDisconnected[e.paneId]
      if (ev.state === 'working') delete chatInterrupted[e.paneId]
      // No process any more (or a new one): its background work is over.
      if (!['idle', 'working', 'approval'].includes(ev.state)) {
        chatBackground[e.paneId] = 0
        chatReplies.delete(e.paneId)
      }
    }
    if (ev.type === 'backgroundTasks' && e.paneId) chatBackground[e.paneId] = Number.isSafeInteger(ev.running) && ev.running > 0 ? ev.running : 0
    // Its last turn was interrupted (Esc, Stop): said so until the next one.
    if (ev.type === 'turnEnd' && e.paneId) {
      if (ev.status === 'interrupted') chatInterrupted[e.paneId] = true
      else delete chatInterrupted[e.paneId]
    }
    // An asleep chat got a message: open it again (resumed), with the
    // permissions and settings of now.
    if (ev.type === 'wake' && e.paneId) {
      const leaf = findLeaf(e.paneId)
      if (leaf && leaf.kind === 'chat') chatOpen(leaf, { askTrust: false }).catch(() => {})
    }
    // A chat worker's turn ended (orchestrator: reminded once if it did not report).
    if (ev.type === 'turnEnd' && e.paneId && findLeaf(e.paneId)?.worker) orchestrator.chatTurnEnded(e.paneId, { status: ev.status, error: ev.error || null })
    if (ev.type === 'teamAccepted' && Array.isArray(ev.ids)) for (const id of ev.ids) acceptChatTeam(id)
    else if (ev.type === 'teamFailed' && Array.isArray(ev.ids)) for (const id of ev.ids) releaseChatTeam(id)
    if ((ev.type === 'teamAccepted' || ev.type === 'teamFailed') && Array.isArray(ev.ids)) pointerSettled(ev.ids)
  })
})
onBeforeUnmount(() => offChatEvents && offChatEvents())
const leadTimer = setInterval(pollTeams, 2500)
onBeforeUnmount(() => clearInterval(leadTimer))

// --- Teams ----------------------------------------------------------------------
function isTeam(t) {
  return (
    t &&
    typeof t.id === 'string' &&
    typeof t.name === 'string' &&
    typeof t.color === 'string' &&
    /^#[0-9a-f]{6}$/i.test(t.color)
  )
}

function teamById(id) {
  return (id && teams.value.find((t) => t.id === id)) || null
}

function teamMembers(teamId) {
  const out = []
  forEachWsLeaf((l) => l.team === teamId && out.push(l))
  return out
}

// Teams nobody belongs to any more go away; each shows its own number
// (teamNumber.js dedupeTeamNumbers).
function pruneTeams() {
  const used = new Set()
  forEachWsLeaf((l) => l.team && used.add(l.team))
  teams.value = dedupeTeamNumbers(teams.value.filter((t) => used.has(t.id)))
}
// The language changed: teams under their default name show it in the new
// one ("Team 2" <-> "Équipe 2"), without waiting for a reload.
watch(
  () => currentLocale(),
  () => {
    const next = dedupeTeamNumbers(teams.value)
    if (next === teams.value) return
    teams.value = next
    scheduleSave()
  }
)

function createTeam(leafIds, { name = null, announce = true } = {}) {
  const ids = (leafIds || []).filter((id) => isAgentLeaf(findLeaf(id)) && !findLeaf(id).team)
  if (!ids.length) return null
  const names = new Set(teams.value.map((t) => t.name))
  // The number each team shows (its name's last number: "Team 2" and
  // "Équipe 2" are both 2), so a new team never takes one already shown.
  const numbers = new Set(teams.value.map((x) => (/(\d+)\s*$/.exec(String(x.name || '')) || [])[1]).filter(Boolean))
  let n = 1
  const teamName = (i) => t('app.team.defaultName', 'Team {{n}}', { n: i })
  while (names.has(teamName(n)) || numbers.has(String(n))) n++
  const used = new Set(teams.value.map((x) => x.color))
  const color = TEAM_COLORS.find((c) => !used.has(c)) || TEAM_COLORS[n % TEAM_COLORS.length]
  let team = { id: newId('team'), name: name || teamName(n), color }
  teams.value.push(team)
  // Agents taken from another team: that team hears they left.
  const leftFrom = new Map()
  for (const id of ids) {
    const leaf = findLeaf(id)
    if (leaf.team) leftFrom.set(leaf.team, [...(leftFrom.get(leaf.team) || []), leaf.title])
    leaf.team = team.id
    logMembership(leaf, team.id)
  }
  pruneTeams()
  team = teamById(team.id)
  for (const [oldId, names] of leftFrom) {
    if (teamById(oldId)) tellTeam(oldId, `${names.join(', ')} left the team.`) // i18n-ignore
  }
  recordActivity({
    type: 'team',
    action: 'created',
    teamId: team.id,
    wsId: teamWsId(team.id),
    name: team.name,
    detail: ids.map((id) => findLeaf(id)?.title).join(', ')
  })
  if (announce) tellTeam(team.id, null, { welcome: true })
  return team
}

// Add free agents to a team: they get the welcome, the others hear who joined.
function addToTeam(teamId, leafIds) {
  const team = teamById(teamId)
  if (!team) return
  const joining = (leafIds || []).map(findLeaf).filter((l) => l && isAgentLeaf(l) && !l.team)
  if (!joining.length) return
  const before = teamMembers(teamId)
  for (const leaf of joining) {
    leaf.team = teamId
    logMembership(leaf, teamId)
  }
  const names = joining.map((l) => l.paneName || l.title).join(', ')
  recordActivity({ type: 'team', action: 'joined', teamId, wsId: teamWsId(teamId), name: team.name, detail: names })
  if (before.length) {
    tellAgents(before, `[Tessel] Team "${team.name}": ${names} joined the team.`, teamId) // i18n-ignore
  }
  tellTeam(teamId, null, { welcome: true, only: joining.map((l) => l.id) })
}

function renameTeam(teamId, name) {
  const team = teamById(teamId)
  const clean = String(name || '')
    .trim()
    .slice(0, 40)
  if (!team || !clean || clean === team.name) return
  const old = team.name
  team.name = clean
  recordActivity({ type: 'team', action: 'renamed', teamId, wsId: teamWsId(teamId), name: clean, detail: old })
  tellTeam(teamId, `The team "${old}" is now called "${clean}".`) // i18n-ignore
}

function leaveTeam(leafId) {
  const leaf = findLeaf(leafId)
  if (!leaf || !leaf.team) return
  const teamId = leaf.team
  const name = teamById(teamId)?.name || 'the team' // i18n-ignore
  const wsId = wsOfLeaf(leaf.id)?.id || null
  leaf.team = null
  logMembership(leaf, null)
  pruneTeams()
  tellAgents([leaf], `[Tessel] You are no longer in team "${name}".`, teamId) // i18n-ignore
  recordActivity({ type: 'team', action: 'left', teamId, wsId, name, detail: leaf.paneName || leaf.title })
  if (teamById(teamId)) tellTeam(teamId, `${leaf.paneName || leaf.title} left the team.`) // i18n-ignore
}

// "Ungroup": the team goes away at once, its panes stay where they are. For a
// few seconds a toast offers Undo; only then are the agents told and the
// change logged, so an Undo leaves no trace.
const UNGROUP_UNDO_MS = 8000
function disbandTeam(teamId) {
  const team = teamById(teamId)
  if (!team) return
  const members = teamMembers(teamId)
  const wsId = teamWsId(teamId)
  for (const leaf of members) leaf.team = null
  teams.value = teams.value.filter((t) => t.id !== teamId)
  let undone = false
  const commit = setTimeout(() => {
    if (undone) return
    // Only agents still open and still in no team: one that joined another
    // team meanwhile is not told it works alone.
    const still = members.filter((l) => {
      const leaf = findLeaf(l.id)
      return leaf && !leaf.team
    })
    for (const leaf of still) logMembership(leaf, null)
    tellAgents(still, `[Tessel] Team "${team.name}" was ungrouped: you now work on your own.`, teamId) // i18n-ignore
    recordActivity({ type: 'team', action: 'ungrouped', teamId, wsId, name: team.name })
    const home = wsById(wsId)
    for (const id of Object.keys(team.inboxes || {})) dropInbox(team, id, home && home.cwd)
    team.leadId = null
    handOffLeadReviews(teamId)
  }, UNGROUP_UNDO_MS)
  showToast(t('app.team.ungrouped', '{{name}} ungrouped. Its sessions stay where they are.', { name: team.name }), {
    timeout: UNGROUP_UNDO_MS,
    action: {
      label: t('app.common.undo', 'Undo'),
      run: () => {
        undone = true
        clearTimeout(commit)
        if (!teams.value.some((t) => t.id === team.id)) teams.value.push(team)
        // Members still open and not moved to another team meanwhile come back.
        for (const m of members) {
          const leaf = findLeaf(m.id)
          if (leaf && !leaf.team) leaf.team = team.id
        }
        pruneTeams()
      }
    }
  })
}

// Tell a team's agents what changed. With { welcome: true }, each member
// hears who its teammates are and where the shared notes are (created once in
// the project folder; see shareProjectNotes).
async function tellTeam(teamId, text, opts = {}) {
  const team = teamById(teamId)
  if (!team) return
  const members = teamMembers(teamId).filter((l) => isAgentLeaf(l))
  if (!members.length) return
  if (!opts.welcome) {
    tellAgents(members, `[Tessel] Team "${team.name}": ${text}`, teamId) // i18n-ignore
    return
  }
  const boxes = (await syncChannel(team, { quiet: members.map((l) => l.id) })) || {}
  const ws = wsOfLeaf(members[0].id)
  const dir = (ws && ws.cwd) || members[0].startDir
  let notes = ''
  if (dir && window.shellApi.projectNotes) {
    const res = await window.shellApi.projectNotes({ dir, content: projectNotesTemplate(ws) })
    if (res && res.ok) notes = res.path
  }
  for (const leaf of members) {
    if (opts.only && !opts.only.includes(leaf.id)) continue
    const mates = members.filter((l) => l.id !== leaf.id).map(agentLabel)
    const box = boxes[leaf.id]
    tellAgents(
      [leaf],
      `[Tessel] You are now in team "${team.name}"` + // i18n-ignore
        (mates.length ? ` with ${mates.join(', ')}.` : ' (no other agent yet).') + // i18n-ignore
        (notes
          ? ` Shared notes: ${notes} . Read them, agree there on who does what, and add a dated line to their Journal for each notable change.` // i18n-ignore
          : '') +
        ' Before editing a file a teammate may be editing, check with them. Do not commit the notes file.' + // i18n-ignore
        (box ? `\nTalk to your teammates directly through the team channel, not through the user.\n${box.guide}` : ''), // i18n-ignore
      teamId
    )
  }
  const told = members.filter((l) => !limits[l.id] && (!opts.only || opts.only.includes(l.id))).length
  showToast(told === 1 ? t('app.team.toldOne', 'Told 1 agent they are in {{team}}.', { team: team.name }) : t('app.team.told', 'Told {{count}} agents they are in {{team}}.', { count: told, team: team.name }), {
    timeout: 3000
  })
}

// A note from Tessel to some agents. For a team it is a background notice
// (read with the team tools, never typed into a terminal); outside a team,
// ones out of usage are skipped.
function tellAgents(list, text, teamId = null, { wake = false } = {}) {
  const meta = { source: 'tessel', scope: 'team-change', teamId, ...(wake ? { wake: true } : {}) }
  if (teamId) {
    noticeAgents(list, text, teamId, meta)
    return
  }
  for (const leaf of list) {
    if (!isAgentLeaf(leaf)) continue
    if (limits[leaf.id]) logMessage(leaf.id, 'skipped', text, meta)
    else deliverToAgent(leaf.id, text, meta)
  }
}

// Background notices to agents of a team (notices.json, read with the team
// tools). Without a project folder there is nowhere to keep them: skipped,
// and still never typed.
function noticeAgents(list, text, teamId, meta = { source: 'tessel', scope: 'team', teamId }) {
  const team = teamById(teamId)
  const dir = team ? channelDir(team) : null
  const agents = list.filter((l) => l && isAgentLeaf(l))
  if (!dir || !window.shellApi.team) {
    for (const l of agents) logMessage(l.id, 'skipped', text, meta)
    return false
  }
  // Each notice has its own id: a retry after a failed write can never add
  // it twice. It counts as sent only once the notices file really has it.
  const notices = agents.map((l) => ({ id: noticeId(), toId: l.id, text }))
  sendNotices({ dir, teamId, notices, text, meta, tries: 0 })
  return true
}
// A chat coordinator never reads team_inbox on its own while it is idle: a
// worker's result (kept in the notices, read once under its own identity)
// gets it a team turn that points it there, at once when idle, else after
// its turn. One pointer at a time per chat (it reads every result waiting);
// a new one once that turn was taken or failed. After Orca's coordinator
// mail delivery to a structured chat (MIT, Copyright (c) 2026 Lovecast Inc.).
const chatPointers = {} // pane id -> { id, at } of the pointer not taken yet
const POINTER_STALE_MS = 15 * 60 * 1000
function pointChatAtInbox(paneId) {
  const api = window.shellApi.chat
  const leaf = findLeaf(paneId)
  if (!api || !api.sendTeam || !leaf || leaf.kind !== 'chat') return
  const p = chatPointers[paneId]
  if (p && Date.now() - p.at < POINTER_STALE_MS) return
  const id = newId('msg')
  chatPointers[paneId] = { id, at: Date.now() }
  const drop = () => {
    if (chatPointers[paneId] && chatPointers[paneId].id === id) delete chatPointers[paneId]
  }
  Promise.resolve(api.sendTeam({ paneId, messages: [{ id, from: 'Tessel', text: CHAT_RESULTS_POINTER }] }))
    .then((r) => {
      if (!r || !r.ok) drop()
    })
    .catch(drop)
}
function pointerSettled(ids) {
  for (const [paneId, p] of Object.entries(chatPointers)) if (ids.includes(p.id) || !findLeaf(paneId)) delete chatPointers[paneId]
}
const noticeId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
const NOTICE_RETRY_MS = 5000
const NOTICE_TRIES = 60 // 5 minutes, then said failed in the activity log
function sendNotices(job) {
  const retry = (why) => {
    if (++job.tries >= NOTICE_TRIES) {
      for (const n of job.notices) logMessage(n.toId, 'unconfirmed', job.text, job.meta)
      if (window.shellApi.log) window.shellApi.log('error', `team notice not written after ${NOTICE_TRIES} tries: ${why}`)
      return
    }
    setTimeout(() => sendNotices(job), NOTICE_RETRY_MS)
  }
  Promise.resolve(window.shellApi.team.notice({ dir: job.dir, teamId: job.teamId, notices: job.notices }))
    .then((res) => {
      if (!(res && res.ok)) return retry((res && res.error) || 'no answer')
      for (const n of job.notices) logMessage(n.toId, 'sent', job.text, job.meta)
      // Results for a chat coordinator: once written, a turn points it at them.
      if (job.meta && job.meta.wake) for (const n of job.notices) pointChatAtInbox(n.toId)
    })
    .catch((err) => retry(err && err.message))
}

function messageTeam(teamId, text) {
  const team = teamById(teamId)
  if (team) messageAgents(teamMembers(teamId), text, team.name, { scope: 'team', teamId })
}

// Send one message to every agent of a workspace (never to plain shells,
// which would run it as a command).
function messageWorkspace(wsId, text) {
  const ws = wsById(wsId)
  if (ws) messageAgents(wsAgents(wsId), text, ws.name, { scope: 'workspace' })
}

function messageAgents(list, text, where, meta = {}) {
  const body = String(text || '').trim()
  if (!body) return
  const agents = list.filter((l) => isAgentLeaf(l))
  if (!agents.length) {
    showToast(t('app.message.noAgent', '{{where}} has no agent to message.', { where }), { kind: 'error' })
    return
  }
  // Agents out of usage would not act on it: skip them and say so.
  const limited = agents.filter((l) => limits[l.id])
  const reached = agents.filter((l) => !limits[l.id])
  for (const leaf of reached) deliverToAgent(leaf.id, body, meta)
  for (const leaf of limited) logMessage(leaf.id, 'skipped', body, meta)
  const held = reached.filter((l) => pendingMessages[l.id])
  const names = (list) => list.map((l) => l.paneName || l.title).join(', ')
  const parts = [t('app.message.sent', 'Sent to {{sent}} of {{count}} agents.', { sent: reached.length - held.length, count: agents.length })]
  if (held.length) {
    parts.push(
      held.length === 1
        ? t('app.message.heldOne', '{{names}} is waiting for your approval and will get it right after.', { names: names(held) })
        : t('app.message.heldMany', '{{names}} are waiting for your approval and will get it right after.', { names: names(held) })
    )
  }
  if (limited.length) {
    parts.push(
      t('app.message.skipped', 'Skipped {{list}}: usage limit reached.', { list: limited.map((l) => `${l.paneName || l.title}${limitWhen(l.id)}`).join(', ') })
    )
  }
  showToast(parts.join(' '), {
    kind: limited.length ? 'attention' : undefined,
    timeout: limited.length ? 8000 : 4000
  })
}

// " (resets at 15:00)" for an agent at its usage limit, else ''.
function limitWhen(leafId) {
  return limitWhenOf(limits[leafId])
}

// An agent just stopped because it hit its usage limit: you are told (a
// toast, the inbox, a desktop notice), with what can be done at once: give
// its card under way to an agent free now, restart it on another account of
// its agent, or go to it. hit: unused (the limit is in limits[]).
function notifyAgentLimit(node) {
  const ws = wsOfLeaf(node.id)
  const when = limitWhen(node.id)
  const others = ws ? wsAgents(ws.id).filter((l) => l.id !== node.id && !limits[l.id]) : []
  const handOver = others.length
    ? ' ' + t('app.limit.takeOver', '{{names}} can take over.', { names: others.map((l) => l.paneName || l.title).join(', ') })
    : ''
  const name = node.paneName || node.title
  const hitTitle = t('app.limit.hit', '{{name}} hit its usage limit', { name })
  const text = t('app.limit.hitWhen', '{{name}} hit its usage limit{{when}}.', { name, when }) + handOver
  inboxNote('limit', hitTitle, `${when.trim()}${handOver}`.trim(), node.id)
  if (document.hasFocus()) {
    const actions = []
    const card = boardTasks.find((x) => x.paneId === node.id && x.column === 'doing')
    const next = card ? replacementFor(card) : null
    if (card && next)
      actions.push({ label: t('app.limit.giveTo', 'Give its card to {{name}}', { name: next.paneName || next.title }), run: () => giveTaskToAnother(card.id, next.id) })
    const swap = accountSwapFor(node)
    if (swap) actions.push({ label: t('app.limit.restartOn', 'Restart on {{account}}', { account: swap.name }), run: () => restartOnAccount(node.id, swap.id) })
    actions.push({ label: t('app.common.show', 'Show'), run: () => focusPane(node.id) })
    showToast(text, { kind: 'attention', timeout: actions.length > 1 ? 15000 : 10000, action: actions[0], actions: actions.slice(1) })
  }
  nativeNotify({
    title: hitTitle,
    body: `${when.trim()}${ws ? ' ' + t('app.limit.workspace', 'Workspace: {{name}}.', { name: ws.name }) : ''}${handOver}`.trim(),
    paneId: node.id
  })
}

// Another account of its agent a pane at its limit could restart on (the
// pane menu's Restart on <account>): a Claude Code pane Tessel started on
// this computer, an account signed in that no other pane is at its limit on
// (its quota of the others is not known here). -> { id, name } or null.
function accountSwapFor(node) {
  if (!node || node.kind !== 'agent' || node.agentId !== 'claude' || node.remoteHostId || node.detected || !node.agentCommand) return null
  const ws = wsOfLeaf(node.id)
  if (ws && (ws.remote || liveShare.isGuestWs(ws))) return null
  const limitedOn = []
  forEachWsLeaf((l) => {
    if (l.id !== node.id && l.agentId === 'claude' && !l.remoteHostId && limits[l.id]) limitedOn.push(l.accountId == null ? null : l.accountId)
  })
  return otherAccounts(node.accountId, accountChoices('claude'), limitedOn)[0] || null
}

// Who can take a card over now: an agent of its project free now (busyReason),
// its own team's first (limitFlow.js pickReplacement). -> a leaf or null.
function replacementFor(task) {
  const from = task.paneId ? findLeaf(task.paneId) : null
  const ws = (task.wsId && wsById(task.wsId)) || (from && wsOfLeaf(from.id))
  if (!ws) return null
  const candidates = wsAgents(ws.id).map((l) => ({ id: l.id, agentId: l.agentId || null, team: l.team || null, wsId: ws.id, free: !busyReason(l) && !l.sleeping }))
  const pick = pickReplacement({ id: from ? from.id : null, agentId: from ? from.agentId : null, team: from ? from.team : null, wsId: ws.id }, candidates)
  return pick ? findLeaf(pick.id) : null
}

// A card whose agent is at its usage limit, given to another agent (the
// card's "Give to another agent", the limit toast): the card is its now, and
// it is told what to pick up. toId: that agent, else the one free now.
function giveTaskToAnother(taskId, toId = null) {
  const task = boardTasks.find((x) => x.id === taskId)
  if (!task) return false
  const from = task.paneId ? findLeaf(task.paneId) : null
  // Checked again now (the toast's choice may be minutes old): still free,
  // and of the card's own team when it has one.
  const named = toId ? findLeaf(toId) : null
  const team = from ? from.team || null : null
  const usable = (l) => !!l && isAgentLeaf(l) && (!from || l.id !== from.id) && !busyReason(l) && !l.sleeping && (team ? l.team === team : true)
  const to = usable(named) ? named : replacementFor(task)
  if (!usable(to)) {
    showToast(t('app.limit.noneFree', 'No other agent of this project is free now. Open one, or wait until the limit is over.'), { kind: 'attention', timeout: 8000 })
    return false
  }
  updateTask(task.id, { paneId: to.id })
  deliverToAgent(to.id, handOverText({ card: task, from: from ? paneLabel(from) : 'its agent' }), { source: 'tessel', scope: 'task', teamId: team, multilineSafe: true }) // i18n-ignore
  recordActivity({ type: 'task', action: 'added', taskId: task.id, paneId: to.id, agent: agentInfo(to), title: task.title, wsId: task.wsId, by: 'Tessel' }) // i18n-ignore
  showToast(t('app.limit.handedOver', '"{{title}}" is now {{name}}\'s.', { title: task.title, name: to.paneName || to.title }), { timeout: 5000 })
  return true
}
provide('giveTaskToAnother', giveTaskToAnother)

// Every agent pane that hits its usage limit, whatever said so (its screen,
// its hooks, its session file: agentStatus.js limits), is handled once here:
// you are told, and its team lead with the cards it had under way, so the
// project goes on without it. Once the limit is over, the lead hears that too.
const limitsSeen = new Set()
const limitsToldLead = new Map() // pane id -> the lead told
// Told at most once per pane in LIMIT_NOTICE_MS (a limit seen, over, seen
// again: one notice).
const LIMIT_NOTICE_MS = 10 * 60 * 1000
const limitNoticeAt = new Map() // pane id -> when it was last told
function onAgentLimited(id) {
  const leaf = findLeaf(id)
  if (!leaf || !isAgentLeaf(leaf)) return
  const last = limitNoticeAt.get(id)
  if (last && Date.now() - last < LIMIT_NOTICE_MS) return
  limitNoticeAt.set(id, Date.now())
  notifyAgentLimit(leaf)
  const team = leaf.team ? teamById(leaf.team) : null
  const lead = team ? teamLead(team.id) : null
  if (!lead || lead.id === id || limits[lead.id]) return
  const cards = boardTasks.filter((x) => x.paneId === id && x.column === 'doing').map((x) => ({ id: x.id, title: x.title }))
  const free = teamMembers(team.id)
    .filter((l) => l.id !== id && l.id !== lead.id && isAgentLeaf(l) && !busyReason(l))
    .map(paneLabel)
  tellAgents([lead], leadLimitText({ name: paneLabel(leaf), until: limitUntilEn(limits[id]), cards, free }), team.id)
  limitsToldLead.set(id, lead.id)
}
function onAgentFreed(id) {
  const leadId = limitsToldLead.get(id)
  limitsToldLead.delete(id)
  const leaf = findLeaf(id)
  if (!leaf) return
  inboxNote('limit', t('app.limit.over', '{{name}} can work again', { name: leaf.paneName || leaf.title }), '', id)
  const lead = leadId ? findLeaf(leadId) : null
  if (lead && leaf.team && lead.team === leaf.team && !limits[lead.id]) tellAgents([lead], leadFreeText(paneLabel(leaf)), leaf.team)
}
watch(
  () => Object.keys(limits).join(','),
  () => {
    for (const id of Object.keys(limits))
      if (!limitsSeen.has(id)) {
        limitsSeen.add(id)
        onAgentLimited(id)
      }
    for (const id of [...limitsSeen])
      if (!limits[id]) {
        limitsSeen.delete(id)
        onAgentFreed(id)
      }
  }
)

function slugify(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

function projectNotesTemplate(ws) {
  const today = new Date().toISOString().slice(0, 10)
  const members = wsAgents(ws.id)
    .map((l) => `- ${agentLabel(l)}`)
    .join('\n')
  // The notes file is written for the agents: English.
  return `# Project notes: ${ws.name}

Shared notes of the agents working in this project (made by Tessel). Every
agent reads this file before working and writes here what it does.

## Agents

${members || '- (none yet)'}

## Who does what

(Agree on it here: which agent owns which files or tasks.)

## Rules

- Edit only the files assigned to you above. To touch another agent's file,
  say so in the journal first.
- Commit only your own files (\`git add <file>\`, never \`git add -A\`). No
  \`git checkout\`, \`reset\` or \`stash\` on shared work.
- Do not commit this file.

## Journal

- ${today} Tessel: notes created.
` // i18n-ignore
}

// Create the workspace's shared notes file (once) and tell each agent who the
// others are and where the file is.
async function shareProjectNotes(wsId) {
  const ws = wsById(wsId)
  if (!ws) return
  const agents = wsAgents(wsId)
  if (!agents.length) {
    showToast(t('app.notes.openAgentFirst', 'Open an agent in {{name}} first.', { name: ws.name }), { kind: 'error' })
    return
  }
  const dir = ws.cwd || agents[0].startDir
  if (!dir) {
    showToast(t('app.notes.needFolder', 'Set a project folder for "{{name}}" first.', { name: ws.name }), { kind: 'error' })
    return
  }
  if (!window.shellApi.projectNotes) {
    showToast(t('app.notes.restart', 'Restart Tessel to enable project notes.'), { kind: 'error' })
    return
  }
  const res = await window.shellApi.projectNotes({ dir, content: projectNotesTemplate(ws) })
  if (!res || !res.ok) {
    showToast(t('app.notes.createFailed', 'Could not create the project notes: {{error}}', { error: (res && res.error) || t('app.common.unknownError', 'unknown error') }), {
      kind: 'error'
    })
    return
  }
  for (const leaf of agents) {
    if (limits[leaf.id]) continue // out of usage: it would not act on it
    const others = agents
      .filter((l) => l.id !== leaf.id)
      .map(agentLabel)
      .join(', ')
    deliverToAgent(
      leaf.id,
      `[Tessel] Other agents in this project: ${others || 'none yet'}.` + // i18n-ignore
        ` Shared notes: ${res.path} . Read that file now, agree there on who does what, ` + // i18n-ignore
        'and add a dated line to its Journal section for each notable change. ' + // i18n-ignore
        'Before editing a file another agent may be editing, check the notes. Do not commit that file.', // i18n-ignore
      { source: 'tessel', scope: 'notes' }
    )
    shellEnterAt[leaf.id] = Date.now()
  }
  const limited = agents.filter((l) => limits[l.id])
  const told = agents.length - limited.length
  showToast(
    (res.created
      ? told === 1
        ? t('app.notes.createdOne', 'Created the project notes with 1 agent. {{path}}', { path: res.path })
        : t('app.notes.created', 'Created the project notes with {{count}} agents. {{path}}', { count: told, path: res.path })
      : told === 1
        ? t('app.notes.sharedOne', 'Shared the project notes with 1 agent. {{path}}', { path: res.path })
        : t('app.notes.shared', 'Shared the project notes with {{count}} agents. {{path}}', { count: told, path: res.path })) +
      (limited.length
        ? ' ' + t('app.message.skipped', 'Skipped {{list}}: usage limit reached.', { list: limited.map((l) => `${l.paneName || l.title}${limitWhen(l.id)}`).join(', ') })
        : ''),
    { timeout: limited.length ? 8000 : 5000 }
  )
}

// The notes view inside Tessel (NotesPanel), for a workspace.
const notesView = ref(null) // { wsId, dir, wsName, template }
function openNotesView(wsId) {
  const ws = wsById(wsId)
  if (!ws) return
  const dir = ws.cwd || wsAgents(wsId)[0]?.startDir
  if (!dir) {
    showToast(t('app.notes.needFolder', 'Set a project folder for "{{name}}" first.', { name: ws.name }), { kind: 'error' })
    return
  }
  closeMenus()
  notesView.value = { wsId, dir, wsName: ws.name, template: projectNotesTemplate(ws) }
}

// Open the workspace's notes file in the user's text editor (created if missing).
async function openProjectNotes(wsId) {
  const ws = wsById(wsId)
  if (!ws) return
  const dir = ws.cwd || wsAgents(wsId)[0]?.startDir
  if (!dir) {
    showToast(t('app.notes.needFolder', 'Set a project folder for "{{name}}" first.', { name: ws.name }), { kind: 'error' })
    return
  }
  if (!window.shellApi.openProjectNotes) {
    showToast(t('app.notes.restartOpen', 'Restart Tessel to open the project notes.'), { kind: 'error' })
    return
  }
  const res = await window.shellApi.openProjectNotes({ dir, content: projectNotesTemplate(ws) })
  if (!res || !res.ok) {
    showToast(t('app.notes.openFailed', 'Could not open the project notes: {{error}}', { error: (res && res.error) || t('app.common.unknownError', 'unknown error') }), {
      kind: 'error'
    })
  }
}

// Open the sidebar's message box under a workspace.
function startWsMessage(wsId) {
  if (sidebarCollapsed.value) toggleSidebar()
  nextTick(() => sidebarEl.value && sidebarEl.value.startMessage(wsId))
}

// A pane's agent state for the sidebar: 'approval' (asks you to approve
// something) | 'limited' (usage limit reached) | 'working' | 'waiting' (done,
// waiting for you) | 'ready'.
function paneState(leaf) {
  return paneAgentState(leaf, { agent: isAgentLeaf(leaf), childrenRunning: childrenRunning[leaf.id] || 0 })
}

// The status bar's left side (Tessel's former footer): where typing goes,
// the current workspace's panes, its folder.
const statusInfo = computed(() => {
  const items = []
  forEachLeaf(tree.value, (leaf) => {
    // Terminals and chats (an agent in a chat counts too); not the editor
    // or browser panes.
    if (leaf.kind === 'editor' || leaf.kind === 'browser') return
    const state = leaf.kind === 'chat' ? chatPaneState(leaf) : paneState(leaf)
    items.push({ state, title: leaf.paneName || leaf.title || leaf.shellName || t('app.pane.terminal', 'Terminal'), active: leaf.id === activeId.value })
  })
  const count = (state) => items.filter((s) => s.state === state).length
  const parts = [items.length === 1 ? t('app.status.paneOne', '1 pane') : t('app.status.panes', '{{count}} panes', { count: items.length })]
  if (count('working')) parts.push(t('app.status.working', '{{count}} working', { count: count('working') }))
  if (count('waiting')) parts.push(t('app.status.waiting', '{{count}} waiting for you', { count: count('waiting') }))
  const active = items.find((s) => s.active)
  let target = active ? t('app.status.input', 'Input → {{name}}', { name: active.title }) : ''
  if (broadcast.value) {
    let n = 0
    forEachLeaf(tree.value, (leaf) => leaf.broadcast && n++)
    target = n === 1 ? t('app.status.broadcastOne', 'Broadcast → 1 pane') : t('app.status.broadcast', 'Broadcast → {{count}} panes', { count: n })
  }
  return { target, summary: parts.join(' · '), path: currentWs.value?.cwd || '' }
})

// Live terminals (not asleep) for the Resource Manager, grouped by workspace.
const statusTerminals = computed(() => {
  const out = []
  for (const p of sidebarProjects.value) {
    for (const card of buildProjectCards(p)) {
      for (const r of card.panes) {
        if (r.sleeping || !r.pid) continue
        out.push({
          id: r.id,
          pid: r.pid,
          label: r.paneName || r.title,
          group: `${p.name} / ${card.title}`,
          groupKey: card.key
        })
      }
    }
  }
  return out
})

// The browser's pages for the status bar's Resource Manager: each page that
// has (or had) a process, with its project. `asleep`: put to sleep there
// (BrowserPane.vue notes it on the page).
const statusBrowserPages = computed(() => {
  const out = []
  const add = (node, group, side) => {
    const guestId = pageGuests[node.id]
    if (!Number.isSafeInteger(guestId)) return
    out.push({ id: node.id, guestId, label: node.paneName || node.title || displayUrl(node.url) || t('app.pane.browser', 'Browser'), group, asleep: node.asleep === true, side })
  }
  for (const ws of workspaces.value) forEachLeaf(ws.tree, (l) => l.kind === 'browser' && add(l, ws.name || '', false))
  for (const b of sideBrowsers.value) add(b, t('statusBar.resources.sidePanel', 'Side panel'), true)
  return out
})
function onPagesSlept(res) {
  if (!res) return
  let text = t('statusBar.resources.slept', 'Browser pages put to sleep: {{n}}.', { n: res.slept })
  if (res.kept) text += ' ' + t('statusBar.resources.sleptKept', 'Left awake (playing sound, driven by an agent, or sharing its process with one that is): {{n}}.', { n: res.kept })
  showToast(text, { timeout: 6000 })
}

// Ports per workspace for the status bar popover.
const statusPortGroups = computed(() => {
  const groups = []
  for (const p of sidebarProjects.value) {
    for (const card of buildProjectCards(p)) {
      const ports = portScanner.state.byCard[card.key] || []
      if (ports.length) groups.push({ key: card.key, name: `${p.name} / ${card.title}`, ports })
    }
  }
  return groups
})

function closeMenus() {
  launcher.open = false
  openMenu.value = null
}

function onDocPointerDown(e) {
  if (
    e.target.closest('.menu-group') ||
    e.target.closest('.toolbar-menu') ||
    e.target.closest('.launch-menu') ||
    e.target.closest('.launch-trigger')
  )
    return
  closeMenus()
}

function selectedShellName() {
  return shells.value.find((shell) => shell.id === selectedShell.value)?.name || 'Shell'
}

// An overlay closes (palette, confirmation, notes, review): the keyboard
// goes back to the pane in use, unless something else took it meanwhile.
function focusActivePane() {
  nextTick(() => {
    const el = document.activeElement
    if (el && el !== document.body && !el.closest('.pal, .help-card, .notes-panel, .review-panel')) return
    focusActiveInput()
  })
}
// On screen, not waiting in the toolbar.
const approvalOnScreen = computed(() => !!approvalCard.value && !approvalParked.value)
const approvalWaitingTitle = computed(() => t('app.toolbar.agentRequestTitle', '{{agent}} is waiting for your answer', { agent: (approvalCard.value && (approvalCard.value.card.agentLabel || approvalCard.value.card.name)) || 'An agent' })) // i18n-ignore
watch(
  () => [paletteOpen.value, !!confirmState.value, !!notesView.value, !!reviewTask.value, !!imageView.value, !!fileView.value, approvalOnScreen.value],
  (now, before) => {
    if (before && now.some((v, i) => before[i] && !v)) focusActivePane()
  }
)

// A dialog is open over the panes: the pane shortcuts (split, close, restart,
// broadcast, move focus…) must not act on the terminals behind it.
function dialogOpen() {
  return (
    settingsOpen.value ||
    mcpOpen.value ||
    skillsOpen.value ||
    sessionsOpen.value ||
    helpOpen.value ||
    updateOpen.value ||
    newTaskOpen.value ||
    paletteOpen.value ||
    finderOpen.value ||
    githubOpen.value ||
    linearOpen.value ||
    !!confirmState.value ||
    !!groupNoteEdit.value ||
    approvalOnScreen.value ||
    !!imageView.value ||
    !!fileView.value ||
    launcher.open
  )
}

// Typing in a text field of Tessel (notes, review, a form, the sidebar):
// pane shortcuts must not act on the terminals behind it.
function typingInField(e) {
  const t = e.target
  if (!t || !t.closest) return false
  if (t.closest('.xterm')) return false // a terminal: shortcuts are for it
  // The code editor: its pane hands Tessel's shortcuts over itself
  // (EditorPane's capture handler, opts.fromEditor below).
  if (t.closest('.monaco-editor, .editor-pane')) return true
  return !!t.closest('input, textarea, select, [contenteditable="true"]')
}

// The floating terminal (Ctrl+` or the toolbar's button): a terminal of its
// own over the workspace, never one of the grid's panes (floatingTerminal.js).
// It starts in the current project's folder (on its host for a remote one).
function floatingStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}
const floating = createFloatingTerminal({
  createLeaf,
  killPty: (id) => window.shellApi.killPty(id),
  dropBuffer,
  storage: floatingStorage(),
  startOptions: () => {
    const ws = currentWs.value
    return { shellId: selectedShell.value, cwd: ws && !ws.remote ? ws.cwd || null : null, opts: wsLeafOpts(ws) }
  }
})
function toggleFloating() {
  closeMenus()
  floating.toggle()
}
// A key pressed in the floating terminal: the grid's pane shortcuts (split,
// close, restart, multi-write, moving between panes) are not for the grid's
// active pane behind it. Close and restart act on the floating terminal.
function floatingPaneKey(e) {
  const el = e.target
  if (!el || !el.closest || !el.closest('.floating-term')) return false
  if (e.ctrlKey && e.shiftKey && !e.altKey) {
    const k = e.key.toLowerCase()
    if (k === 'w') {
      e.preventDefault()
      floating.close()
      return true
    }
    if (k === 'r') {
      e.preventDefault()
      floating.restart()
      return true
    }
    return ['e', 'o', 'b'].includes(k)
  }
  return e.altKey && !e.ctrlKey && !e.shiftKey && e.key.startsWith('Arrow')
}

function onKey(e, opts = {}) {
  if (isFloatingToggleKey(e) && !dialogOpen()) {
    e.preventDefault()
    if (!e.repeat) toggleFloating()
    return
  }
  // Also while you type in a field: it writes nothing.
  if (isMicKey(e, settings.micKey)) {
    e.preventDefault()
    if (!e.repeat) micKeyPressed()
    return
  }
  if (!opts.fromEditor && typingInField(e) && e.key !== 'Escape' && e.key !== 'F1') return
  if (floatingPaneKey(e)) return
  if (dialogOpen()) {
    // Ctrl+, and F1 close their own dialog; they never open one over another.
    if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key === ',') {
      e.preventDefault()
      settingsOpen.value = false
    } else if (e.key === 'F1') {
      e.preventDefault()
      helpOpen.value = false
    }
    // Escape is left to the dialog itself (and to the closing code below).
    if (e.key !== 'Escape') return
  }
  if (e.ctrlKey && e.shiftKey) {
    const k = e.key.toLowerCase()
    if (k === 'e') {
      e.preventDefault()
      splitActive('row')
    } else if (k === 'o') {
      e.preventDefault()
      splitActive('col')
    } else if (k === 'w') {
      e.preventDefault()
      closeActive()
    } else if (k === 'b') {
      e.preventDefault()
      toggleBroadcast()
    } else if (k === 'k') {
      e.preventDefault()
      toggleTaskPanel()
    } else if (k === 'x') {
      e.preventDefault()
      toggleExplorer()
    } else if (k === 'g') {
      // Orca's Show Source Control (Mod+Shift+G).
      e.preventDefault()
      toggleSideTab('changes')
    } else if (k === 'n') {
      e.preventDefault()
      createWorkspace()
    } else if (k === 't') {
      e.preventDefault()
      newDefaultTerminal()
    } else if (k === ' ') {
      e.preventDefault()
      openLauncherCentered()
    } else if (k === 'r') {
      e.preventDefault()
      restartActive()
    } else if (k === 'p') {
      e.preventDefault()
      togglePalette()
    } else if (k === 'j') {
      e.preventDefault()
      openFinder()
    }
  }
  // (The key's place for 0 and the keypad: AZERTY's Ctrl+0 gives "à".)
  if (e.ctrlKey && !e.shiftKey && !e.altKey) {
    if (e.key === '=' || e.key === '+' || e.code === 'NumpadAdd') {
      e.preventDefault()
      zoom(1)
    } else if (e.key === '-' || e.code === 'NumpadSubtract') {
      e.preventDefault()
      zoom(-1)
    } else if (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0') {
      e.preventDefault()
      zoom(0)
    }
  }
  if (e.altKey && !e.ctrlKey && !e.shiftKey && e.key.startsWith('Arrow')) {
    e.preventDefault()
    moveFocus(e.key.slice(5).toLowerCase())
  }
  if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key === ',') {
    e.preventDefault()
    settingsOpen.value = !settingsOpen.value
  }
  if (e.key === 'F1') {
    e.preventDefault()
    helpOpen.value = !helpOpen.value
  }
  // Ctrl+PageUp / Ctrl+PageDown switch workspaces. (Ctrl+Alt is avoided: on
  // many European layouts it is AltGr, used to type characters like @ and {.)
  if (e.ctrlKey && !e.shiftKey && !e.altKey && (e.key === 'PageUp' || e.key === 'PageDown')) {
    e.preventDefault()
    cycleWorkspace(e.key === 'PageUp' ? -1 : 1)
  }
  if (e.key === 'Escape') {
    // Escape always restores a maximized pane — a safety net so a maximized
    // pane can never become a dead-end if its Restore button is obscured.
    if (maximizedId.value) maximizedId.value = null
    helpOpen.value = false
    settingsOpen.value = false
    mcpOpen.value = false
    skillsOpen.value = false
    sessionsOpen.value = false
    if (!githubBusy.value) githubOpen.value = false
    if (!linearBusy.value) linearOpen.value = false
    closeMenus()
  }
}

// Output saved when the app last closed, by pane id (read once at startup).
let savedOutput = {}
// For the startup line in the log: when the project you were in was shown,
// and how its terminals were re-attached (restoreAttach.js stats).
const restoreReport = { shownAt: null, attach: null }

async function restoreOrSeedLayout() {
  if (window.shellApi.loadScrollback) {
    try {
      savedOutput = (await window.shellApi.loadScrollback()) || {}
    } catch {
      savedOutput = {}
    }
  }
  const def = shells.value.find((s) => s.id === 'powershell') || shells.value[0]
  selectedShell.value = def ? def.id : null

  // Main says whether this layout came from elsewhere. Not knowing is the same as yes.
  try {
    holdRestore(window.shellApi.layoutHeld ? await window.shellApi.layoutHeld() : false)
  } catch {
    holdRestore(true)
  }
  let saved = null
  try {
    saved = await loadUnlocked(() => window.shellApi.loadLayout())
  } catch {
    saved = null
  }
  // Still locked (another program holds the file): start, but never save
  // over the user's saved workspaces during this session.
  if (saved && saved.locked === true) {
    layoutLocked = true
    // The previous copy is shown when there is one; nothing is saved.
    saved = saved.backup && typeof saved.backup === 'object' ? saved.backup : null
    showToast(t('app.layout.locked', 'Your saved workspaces could not be read (the file is in use by another program). Tessel shows its previous copy and will not save the layout until it is restarted, so the file stays intact.'), { kind: 'error', timeout: 20000 })
  }

  if (saved) {
    if (saved.selectedShell && shells.value.some((s) => s.id === saved.selectedShell)) {
      selectedShell.value = saved.selectedShell
    }
    broadcast.value = !!saved.broadcast
    sidebarCollapsed.value = !!saved.sidebarCollapsed
    // The task board opens again if it was open.
    if (saved.taskPanelOpen === true) taskPanelOpen.value = true
    // The side panel's tab (the file explorer was a panel of its own before).
    sideBrowsers.value = restoreSideBrowsers(saved.sideBrowsers)
    const restoredTab = restoredSideTab(saved.sidePanelTab, sideBrowsers.value)
    if (restoredTab) sideTab.value = restoredTab
    else if (saved.explorerOpen === true && saved.taskPanelOpen !== true) {
      sideTab.value = 'files'
      taskPanelOpen.value = true
    }
    if (Number.isFinite(saved.taskPanelWidth))
      taskPanelWidth.value = Math.round(Math.max(TASK_PANEL_MIN, saved.taskPanelWidth))
    if (Number.isFinite(saved.sidebarWidth)) {
      sidebarWidth.value = Math.min(sidebarMaxWidth(), Math.max(220, saved.sidebarWidth))
    }
    // Older saves kept only the font size at the top level.
    loadSettings(
      saved.settings || (Number.isFinite(saved.fontSize) ? { fontSize: saved.fontSize } : null)
    )
    // A Live Share session taken back before the settings came (a restart, a
    // reload): its projects are new ones here, and the saved project filter
    // just replaced the one they had joined.
    for (const w of workspaces.value) if (w.liveShare) settings.sidebarFilterRepoIds = filterWithProject(settings.sidebarFilterRepoIds, w.id, true)
    // (A saved "new workspace" from before is now Right: it has its own button.)
    if (['left', 'right', 'down'].includes(saved.placement)) placement.value = saved.placement
    if (Array.isArray(saved.teams)) teams.value = dedupeTeamNumbers(saved.teams.filter(isTeam))
    // v2 stores a list of workspaces; v1 stored a single tree.
    const snaps = !settings.restoreWorkspaces
      ? []
      : Array.isArray(saved.workspaces)
        ? saved.workspaces
        : saved.tree
          ? [{ name: defaultWorkspaceName(1), tree: saved.tree }]
          : []
    // Every project as saved, in the saved order; its panes come back below.
    const made = []
    for (const snap of snaps) {
      const ws = makeWorkspace(snap.name || nextWorkspaceName([...workspaces.value, ...made]))
      // Keep the saved id: task boards are linked to their workspace by it.
      if (
        typeof snap.id === 'string' &&
        /^ws-[\w-]+$/.test(snap.id) &&
        ![...workspaces.value, ...made].some((w) => w.id === snap.id)
      )
        ws.id = snap.id
      ws.cwd = typeof snap.cwd === 'string' && snap.cwd ? snap.cwd : null
      ws.remote = savedRemote(snap.remote)
      if (ws.remote) ws.cwd = null
      ws.group = savedGroup(snap.group)
      // Its folder came with a copy: never pre-trusted for an agent, which asks (main's chosenRootsOfLayout).
      if (snap.fromCopy === true) ws.fromCopy = true
      // Auto-tile: which grids were arranged by hand (none in an older layout).
      ws.gridModes = savedGridModes(snap)
      ws.paneGroups = savedPaneGroups(snap.paneGroups)
      made.push(ws)
    }
    // The project you were in comes back first and is shown at once, while
    // the others follow, each put in its saved place. Their terminals still
    // running in the terminal host are re-attached a few at a time in that
    // order (restoreAttach.js), not one after another.
    const first = snaps.length ? Math.min(Math.max(0, saved.currentIndex || 0), snaps.length - 1) : 0
    const order = snaps.map((_, i) => i).sort((a, b) => (a === first ? -1 : b === first ? 1 : a - b))
    const attaching = window.shellApi.attachPty
      ? prefetchAttaches(
          order.flatMap((i) => terminalLeafIds(snaps[i].tree, restoresTerminal)),
          { attach: (id) => window.shellApi.attachPty(id), seed: seedBuffer, limit: 6 }
        )
      : null
    const restored = []
    for (const i of order) {
      const snap = snaps[i]
      const ws = made[i]
      try {
        ws.tree = await deserializeNode(snap.tree, ws.cwd, attaching, !!settings.startAsleep)
      } catch {
        ws.tree = null
      }
      // Saved with no pane (its launcher was shown): it comes back so. One
      // whose panes could not come back gets a shell, as before.
      if (!ws.tree && snap.tree != null) {
        // Held like the rest, in a layout from elsewhere: it is that layout's folder.
        const leaf = restoreHeld
          ? await deserializeNode({ type: 'leaf', kind: 'shell', id: newId('pane'), shellId: selectedShell.value, ...(ws.remote ? { remoteHostId: ws.remote.hostId, remotePath: ws.remote.path } : {}) }, ws.cwd, null)
          : await createLeaf(selectedShell.value, null, ws.cwd, null, wsLeafOpts(ws))
        if (!leaf) continue
        ws.tree = leaf
      }
      // The group you were in comes back on screen.
      const group = hasPaneGroups(ws) ? pruneTree(ws.tree, inGridOf(ws, gridKey(ws, null))) : null
      ws.activeId = ws.tree ? firstAwakeLeafId(group || ws.tree) : null
      restored[i] = ws
      // Before the next project of the saved order already back, else last.
      const after = restored.slice(i + 1).find(Boolean)
      const at = after ? workspaces.value.indexOf(after) : -1
      if (at >= 0) workspaces.value.splice(at, 0, ws)
      else workspaces.value.push(ws)
      // A pane on an SSH host whose connection dropped since its answer came
      // (before it was in the tree, its end found no pane): waits for its
      // host again, as a live drop does.
      const ended = []
      forEachLeaf(ws.tree, (leaf) => {
        const end = leaf.attached && leaf.remoteHostId ? exitOf(leaf.id, leaf.pid, leaf.answeredAt) : null
        if (end) ended.push([leaf.id, { exitCode: end.exitCode, pid: leaf.pid || null }])
      })
      for (const [leafId, end] of ended) waitForHostAgain(leafId, end)
      if (i === first) {
        currentWsId.value = ws.id
        restoreReport.shownAt = performance.now()
      }
    }
    restoreReport.attach = attaching ? attaching.stats() : null
    if (workspaces.value.length) {
      // The project you were in could not come back: the one now at its
      // place, as before.
      if (!restored[first]) {
        const idx = Math.min(Math.max(0, saved.currentIndex || 0), workspaces.value.length - 1)
        currentWsId.value = workspaces.value[idx].id
      }
      return
    }
  }

  const ws = makeWorkspace(defaultWorkspaceName(1))
  workspaces.value.push(ws)
  currentWsId.value = ws.id
  await buildGrid(3, 2, ws)
}

// Startup that never finishes leaves teams off (teamsReady): logged, with
// the step it is at.
let startStep = 'shells'
// The panes rebuilt from here on leave what nobody waits for until the start
// is over (startupIdle.js).
startupBegins()
// How long each step took, for one line in the log once started (where a slow
// start spends its time).
const startSteps = []
let startStepAt = performance.now()
function startAt(step) {
  const now = performance.now()
  startSteps.push([startStep, now - startStepAt])
  startStep = step
  startStepAt = now
}
function logStartup() {
  if (!window.shellApi.log) return
  try {
    logStartupLine()
  } catch {
    /* the line is only a report */
  }
}
function logStartupLine() {
  const sec = (ms) => (ms / 1000).toFixed(1) + ' s'
  const steps = startSteps.map(([step, ms]) => step + ' ' + sec(ms)).join(', ')
  let panes = 0
  forEachWsLeaf(() => panes++)
  const a = restoreReport.attach
  const shown = restoreReport.shownAt === null ? '' : ', the project you were in shown at ' + sec(restoreReport.shownAt)
  const attached = a ? `; ${a.attached} of ${a.count} terminal(s) re-attached, ${a.limit} at a time, in ${sec(a.ms)} (slowest ${a.slowest} ms)` : '' // i18n-ignore
  window.shellApi.log('info', `startup: ${steps}; ready ${sec(performance.now())} after the page started loading${shown}; ${workspaces.value.length} project(s), ${panes} pane(s)${attached}`)
}
const startWatch = setTimeout(() => {
  if (!teamsReady && window.shellApi.log)
    window.shellApi.log('error', `startup not finished after 60 s, at "${startStep}": team work is waiting for it`)
  // What waited for the start runs anyway (a hidden pane's model...).
  startupFinished()
}, 60000)
onBeforeUnmount(() => clearTimeout(startWatch))

onMounted(async () => {
  // The finish below runs whatever happens in a step (a step that throws
  // would otherwise leave the held work and the tessel command waiting).
  try {
    shells.value = await window.shellApi.listShells()
    startAt('agents list')
    agents.value = await window.shellApi.listAgents()
    // The model lists the agents' CLIs gave last time (before any launch, so a
    // pane's model flags are the same at launch and when compared later).
    startAt('model lists')
    await loadModelLists()
    startAt('layout')
    await restoreOrSeedLayout()
    // The compact defaults are applied now (settings.js, deserializeNode): once.
    settings.compactDefaults = true
    layoutReady.value = true
    startAt('terminals')
    if (window.shellApi.reconcilePtys) {
      const ids = []
      forEachWsLeaf((l) => !hasNoTerminal(l) && ids.push(l.id))
      // The floating terminal's, still running while it is hidden.
      ids.push(...floating.ptyIds())
      window.shellApi.reconcilePtys(ids)
    }
    // Shown again if it was shown before the reload (its terminal re-attached).
    floating.restoreAtStart()
    // Settings > AI provider accounts asks for it too.
    window.addEventListener('tessel:finish-claude-switch', finishClaudeSwitch)
    void checkClaudeSwitch()
    // Windows' input languages (a PowerShell): once Tessel has started.
    afterStartup(loadVoiceLanguages)
    // Settings (incl. your own agents) are loaded now; detect agents with them.
    startAt('agent detection')
    await loadAgents()
    watch(
      () => settings.customAgents.map((a) => a.command).join('|'),
      () => loadAgents(),
      {}
    )

    // Persist on any structural / size / title / broadcast change (debounced).
    pruneTeams()
    loadActivity().then(hydrateTracking)
    persistReady = !layoutLocked
    watch(
      [
        workspaces,
        currentWsId,
        selectedShell,
        broadcast,
        sidebarCollapsed,
        sidebarWidth,
        taskPanelWidth,
        taskPanelOpen,
        sideTab,
        sideBrowsers,
        settings,
        placement,
        teams
      ],
      scheduleSave,
      {
        deep: true
      }
    )
    // Also capture the initial (seeded or restored) state so an untouched
    // workspace still persists across launches.
    scheduleSave()
    // A layout from elsewhere, now saved with its agents asleep and held: the next start reads that.
    if (restoreHeld && persistReady) {
      saveLayoutNow()
      window.shellApi.layoutHeldDone?.()
    }

    // Hydrate the task board from its own persisted store, then debounce-save on
    // any change. The watch is registered AFTER hydration so loading the saved
    // tasks doesn't immediately trigger a redundant save.
    try {
      startAt('task board')
      // The layout already waited for its lock: no second long wait.
      const saved = await loadUnlocked(() => window.shellApi.taskBoard.load({ withLedger: true }), layoutLocked ? 2 : 10)
      // Cards deleted (saved, and any deleted in this window before the board
      // was read again, e.g. while the interface restarted): never brought back
      // by the copy read here.
      addDeletedTasks(saved && saved.deleted)
      if (saved && saved.locked === true) {
        boardLocked = true
        if (Array.isArray(saved.tasks)) setTasks(saved.tasks) // its previous copy, shown only
        setTaskHistory(saved.history)
        showToast(t('app.board.locked', 'Your task board could not be read (the file is in use by another program). Tessel shows its previous copy and will not save it until it is restarted, so the file stays intact.'), { kind: 'error', timeout: 20000 })
      } else {
        const savedTasks = Array.isArray(saved) ? saved : saved && saved.tasks
        if (Array.isArray(savedTasks)) setTasks(savedTasks)
        setTaskHistory(saved && saved.history)
        for (const k of (saved && saved.appliedRequests) || []) appliedRequests.add(k)
      }
      endBoardLoad()
    } catch (err) {
      /* start with an empty board if persisted tasks can't be read */
      endBoardLoad((err && err.message) || String(err))
    }
    // Drop assignments to panes that didn't survive into this session, then start
    // saving. Reconciling before the watch is registered keeps it from writing the
    // file back on every launch (the cleanup is idempotent and persists on the
    // next real change).
    // Done cards from before the history was kept get their record (saved
    // with the next change).
    // The history as loaded is the main process's already; what backfill adds is not.
    historySync.markStored()
    if (!boardLocked) backfillHistory(boardTasks)
    reconcileTaskPanes()
    // Any change of a card, however deep, saves: each card has its own
    // watcher (taskBoardStore.js watchBoard; one deep watcher of the whole
    // board and history re-read about 80,000 values at every change). The
    // history saves on its version counter (taskHistory.js).
    if (!boardLocked) {
      const stopCards = watchBoard(scheduleTaskSave, boardTasks)
      const stopHistory = watch(historyVersion, scheduleTaskSave)
      stopBoardWatch = () => {
        stopCards()
        stopHistory()
      }
    }
    teamsReady = true
    // Scheduled automations start only now: panes, agents and the board are
    // there to run them (and to follow the runs still going).
    startAt('automations')
    await startAutomations()
  } finally {
    startAt('started')
    logStartup()
    // What waited for the start (a hidden pane's model, sub-agent lists, model
    // list probes: startupIdle.js) runs now, a moment apart.
    startupFinished()
    // The tessel command's requests (open, new pane, status, card) from now on.
    startCliRequests()
  }

  window.addEventListener('keydown', onKey)
  window.addEventListener('pointerdown', onDocPointerDown, true)
  // The code editor: its notices, files changed on disk, and closing the
  // window (the main process asks through here): unsaved files first, then
  // running agents and terminals (quitConfirm.js). Asked once at a time.
  setEditorHooks({ toast: (text, opts) => showToast(text, opts) })
  startDiskWatch()
  watch(() => [settings.editorAutoSave, settings.editorAutoSaveDelayMs], autoSaveSettingsChanged)
  if (window.shellApi.editor && window.shellApi.editor.onConfirmClose) {
    unsubEditorClose = window.shellApi.editor.onConfirmClose(async () => {
      if (window.shellApi.editor.ackClose) window.shellApi.editor.ackClose()
      if (closeAsking) return
      closeAsking = true
      try {
        const dirty = Object.values(editorDocs)
          .filter((d) => d.dirty)
          .map((d) => d.path)
        if (dirty.length && !(await askEditorClose(dirty))) return
        const leaves = []
        forEachWsLeaf((l) => leaves.push(l))
        const asleep = (l) => l.kind === 'chat' && (chatStatus[l.id] || l.liveStatus) === 'asleep'
        if (!(await askQuitRunning({ settings, leaves, isAgent: isAgentLeaf, noTerminal: hasNoTerminal, asleep, askConfirm }))) return
        saveLayoutNow()
        window.shellApi.editor.closeWindow()
      } finally {
        closeAsking = false
      }
    })
  }
  unsubFocusPane = window.shellApi.onFocusPane
    ? window.shellApi.onFocusPane(({ paneId }) => focusPane(paneId))
    : null
  initUpdates()
  tellInstallCount().catch(() => {})
})

let unsubFocusPane = null
let unsubEditorClose = null
let closeAsking = false

// A saved file another program holds for a moment (antivirus, backup): the
// main process answers { locked: true }; tried again every second (about 15 s
// in all, each try also waits briefly in the main process) before giving up.
// Given up: the file is left alone (never saved over).
let layoutLocked = false
let boardLocked = false
async function loadUnlocked(load, tries = 10) {
  let res = await load()
  for (let i = 1; i < tries && res && res.locked === true; i++) {
    await new Promise((r) => setTimeout(r, 1000))
    res = await load()
  }
  return res
}

// Closing or reloading the window: what is waiting to be saved (layout,
// board, activity; saved a moment after each change) is written now, so the
// last change before closing is not lost.
function flushSaves() {
  saveLayoutNow()
  taskSave.flush()
  saveActivityNow({ closing: true })
}
window.addEventListener('beforeunload', flushSaves)
window.addEventListener('pagehide', flushSaves)

onBeforeUnmount(() => {
  if (unsubFocusPane) unsubFocusPane()
  if (unsubEditorClose) unsubEditorClose()
  if (unsubUpdate) unsubUpdate()
  flushSaves()
  // Its watchers outlive the start that set them up (after an await): ended
  // here, so a reload of the interface does not leave a second set saving.
  if (stopBoardWatch) stopBoardWatch()
  window.removeEventListener('beforeunload', flushSaves)
  window.removeEventListener('pagehide', flushSaves)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('pointerdown', onDocPointerDown, true)
})
</script>

<template>
  <div class="app">
    <div ref="toolbarEl" class="toolbar" :class="toolbarTightClass">
      <!-- Left: who and where (app, then the workspace switcher). -->
      <div ref="tbLeftEl" class="tb-left">
        <div class="brand" :class="{ dev: isDev }">
          <!-- The app icon (build/icon.png): a T of tiles, fading down, a cursor tile. -->
          <svg
            class="brand-logo"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <!-- The icon's own colours: blue (the dev build: yellow), fading down, a light cursor tile. -->
            <rect x="2" y="2.5" width="5.5" height="5.5" rx="1.2" :fill="isDev ? '#f5c542' : '#6b8fff'" />
            <rect x="9.25" y="2.5" width="5.5" height="5.5" rx="1.2" :fill="isDev ? '#f5c542' : '#6b8fff'" />
            <rect x="16.5" y="2.5" width="5.5" height="5.5" rx="1.2" :fill="isDev ? '#f5c542' : '#6b8fff'" />
            <rect x="9.25" y="9.25" width="5.5" height="5.5" rx="1.2" :fill="isDev ? '#c9a23b' : '#5e78d4'" />
            <rect x="9.25" y="16" width="5.5" height="5.5" rx="1.2" :fill="isDev ? '#957a31' : '#44589b'" />
            <rect x="16.5" y="16" width="5.5" height="5.5" rx="1.2" fill="#e6e6e6" />
          </svg>
          <span class="brand-name" :title="isDev ? t('app.toolbar.devBuild', 'Development build (npm run dev)') : null">Tessel</span>
          <!-- The version running (the updater's status: app.getVersion()), then the build's number, the commits of the repository: 1.17.2.1692. It goes up with every push, the version stays the release's. -->
          <span v-if="updateStatus.current || build" class="brand-version" :title="build ? t('app.toolbar.build', 'Build {{build}} (commit {{hash}}): goes up with every push to GitHub; the version stays the release’s', { build: build.count, hash: build.hash }) : t('app.toolbar.version', 'Tessel version {{version}}', { version: updateStatus.current })" data-test="brand-version">{{ [updateStatus.current, build && build.count].filter(Boolean).join('.') }}</span>
          <button
            v-if="isDev && devRestart.needed"
            type="button"
            class="brand-dev-update restart"
            :title="t('app.toolbar.devRestart', 'The background code changed since Tessel started: restart to apply')"
            data-test="dev-restart-button"
            @click="devRestartOpen = true"
          >
            ↻ {{ t('app.toolbar.devRestartShort', 'restart') }}
          </button>
          <button
            v-if="devUpdateBadge"
            type="button"
            class="brand-dev-update"
            :title="devUpdate.state === 'updated' ? t('app.toolbar.devUpdated', 'Updated: see what to do next') : t('app.toolbar.devUpdate', 'New builds on GitHub: {{count}}. Update this development copy', { count: devUpdate.behind || 0 })"
            data-test="dev-update-button"
            @click="devUpdateOpen = true"
          >
            ↑ {{ devUpdate.state === 'updated' ? t('app.toolbar.devUpdatedShort', 'restart?') : devUpdate.newBuild ? `b${devUpdate.newBuild}` : devUpdate.behind }}
          </button>
        </div>
      </div>

      <!-- Middle: one search box that finds panes, workspaces and commands. -->
      <div class="tb-center">
        <button class="tb-command" :title="t('app.toolbar.palette', 'Command palette (Ctrl+Shift+P)')" @click="openPalette">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="7" cy="7" r="4.6" stroke="currentColor" stroke-width="1.4" />
            <path
              d="M10.4 10.4L14 14"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
            />
          </svg>
          <span class="tb-command-text">{{ t('app.toolbar.search', 'Search panes, run a command') }}</span>
          <kbd class="tb-command-kbd">Ctrl+Shift+P</kbd>
        </button>
      </div>

      <!-- Right: create, then icon-only toggles with tooltips. -->
      <div ref="tbRightEl" class="tb-right">
        <button
          v-if="approvalCard && approvalParked"
          class="tb-approval"
          data-test="approval-waiting"
          :title="approvalWaitingTitle"
          @click="openParkedApproval"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 1.8 13.6 4v3.7c0 3.1-2.2 5.5-5.6 6.5-3.4-1-5.6-3.4-5.6-6.5V4L8 1.8Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
          </svg>
          {{ t('app.toolbar.agentRequest', 'Agent request') }}<span v-if="approvalsBehind > 0" class="tb-approval-count" data-test="approval-behind">+{{ approvalsBehind }}</span>
        </button>
        <button
          v-if="updateStatus.state === 'ready'"
          class="tb-update"
          :title="t('app.toolbar.updateReady', 'Tessel {{version}} is ready: restart to update', { version: updateStatus.version })"
          @click="updateOpen = true"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M8 12.5V3.5M4.2 7.3L8 3.5l3.8 3.8"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          {{ updateLabel }}
        </button>

        <div class="tb-newsplit launch-trigger" @pointerdown.stop>
          <button
            class="tb-icon"
            :title="t('app.toolbar.newShell', 'New {{name}} (Ctrl+Shift+T)', { name: selectedShellName() })"
            :aria-label="t('app.toolbar.newTerminal', 'New terminal')"
            @click="newDefaultTerminal"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 3.2v9.6M3.2 8h9.6"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
          <button
            class="tb-icon tb-icon-narrow"
            :class="{ open: launcher.open }"
            :title="t('app.toolbar.launcher', 'Open a terminal or an agent (Ctrl+Shift+Space)')"
            aria-haspopup="menu"
            :aria-expanded="launcher.open"
            @click="toggleLauncher"
          >
            <svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4 6l4 4 4-4"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
        </div>

        <span v-if="barShowsAny('usage', 'notifications')" class="toolbar-sep"></span>

        <UsageMenu v-if="barShows('usage')" :host-usage="liveShare.hostUsage()" :host-name="liveShare.state.guest.host || ''" @details="openSettingsAt('stats')" @accounts="(where) => openSettingsAt('accounts', where)" />
        <NotificationsMenu v-if="barShows('notifications')" @focus-pane="focusPane" @open-url="openGitHubUrl" />
        <span v-if="barShowsPin" class="toolbar-sep"></span>
        <!-- The pin and, while pinned, the opacity slider and click-through:
             one group that never goes into the narrow window's menu (it
             shrinks instead), so they are always one click away. -->
        <div v-if="barShowsPin" class="tb-pin" :class="{ pinned: settings.alwaysOnTop }" data-test="pin-group">
          <button
            v-if="barShows('pin')"
            class="tb-icon"
            :class="{ on: settings.alwaysOnTop }"
            data-test="pin-window"
            :title="settings.alwaysOnTop ? t('app.toolbar.pinOn', 'Pinned: Tessel stays above every other window. Click to unpin.') : t('app.toolbar.pinOff', 'Pin Tessel above every other window')"
            :aria-label="t('app.toolbar.pin', 'Pin above other windows')"
            :aria-pressed="!!settings.alwaysOnTop"
            @click="toggleAlwaysOnTop"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M6 2.2h4M6.6 2.2v3.6L4.4 8.3v1.1h7.2V8.3L9.4 5.8V2.2M8 9.4v4.4"
                stroke="currentColor"
                stroke-width="1.3"
                stroke-linecap="round"
                stroke-linejoin="round"
                :fill="settings.alwaysOnTop ? 'currentColor' : 'none'"
              />
            </svg>
          </button>
          <template v-if="settings.alwaysOnTop">
            <!-- How opaque the window is (a see-through window: its backgrounds only). -->
            <label
              v-if="barShows('opacity')"
              class="tb-opacity"
              data-test="pin-opacity"
              :title="t('app.toolbar.pinOpacityTitle', 'Window opacity while pinned: {{percent}}%. Drag left, or Ctrl+wheel, to see through Tessel.', { percent: pinOpacityPercent })"
            >
              <input
                type="range"
                min="20"
                max="100"
                step="5"
                :value="pinOpacityPercent"
                :style="{ '--at': (pinOpacityPercent - 20) / 80 }"
                :aria-label="t('app.toolbar.pinOpacity', 'Window opacity while pinned')"
                @input="setPinOpacity($event.target.value)"
              />
              <span class="tb-opacity-value" aria-hidden="true">{{ pinOpacityPercent }}%</span>
            </label>
            <!-- Clicks go to the window underneath, except on this bar. -->
            <button
              v-if="barShows('clickThrough')"
              class="tb-icon"
              :class="{ on: clickThrough }"
              data-test="click-through"
              :title="clickThrough ? t('app.toolbar.clickThroughOn', 'Clicks go to the window underneath, except on this bar. Ctrl+- / Ctrl++ or Ctrl+wheel: less / more visible, Ctrl+0: opaque, even from that window. Click to stop.') : t('app.toolbar.clickThroughOff', 'Let clicks go to the window underneath (this bar stays clickable; Ctrl+- / Ctrl++ / Ctrl+0 then set the opacity from any window)')"
              :aria-label="t('app.toolbar.clickThrough', 'Clicks through Tessel')"
              :aria-pressed="clickThrough"
              @click="toggleClickThrough"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M4.2 2.4l8.2 5.3-3.7.9 2.1 4-1.6.8-2.1-4-2.9 2.5z"
                  stroke="currentColor"
                  stroke-width="1.3"
                  stroke-linejoin="round"
                  :fill="clickThrough ? 'currentColor' : 'none'"
                />
              </svg>
            </button>
          </template>
        </div>
        <span v-if="livePill || barShowsAny('liveShare', 'issues', 'broadcast')" class="toolbar-sep"></span>
        <!-- Live Share: a pill while you share or are in a session (its
             popover has the details), else the button that opens it. -->
        <LiveSharePill
          v-if="livePill"
          :pill="livePill"
          @open="openLiveShare"
          @goto="livePillGoto"
          @share="liveShare.setShared"
          @stop="liveShareStop"
          @leave="liveShareLeave"
          @follow="liveShare.followHost()"
          @unfollow="liveShare.stopFollowing()"
          @review="liveShare.showAsk"
          @copy-invite="livePillCopyInvite"
        />
        <button
          v-else-if="barShows('liveShare')"
          class="tb-icon tb-secondary"
          data-test="live-share-button"
          :title="t('liveShare.toolbar.title', 'Live Share: share your screen, or join someone’s')"
          :aria-label="t('liveShare.toolbar.label', 'Live Share')"
          @click="openLiveShare()"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="6" cy="5.2" r="2.3" stroke="currentColor" stroke-width="1.3" />
            <path d="M1.8 13.2c.5-2.3 2.2-3.6 4.2-3.6s3.7 1.3 4.2 3.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
            <path d="M10.6 3.2a2.3 2.3 0 010 4.2M12 9.9c1.1.5 1.9 1.6 2.2 3.3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
          </svg>
        </button>
        <div v-if="barShows('issues')" class="menu-group tb-secondary" @pointerdown.stop>
          <button class="tb-icon" :class="{ counted: githubFresh.length }" :aria-label="t('app.toolbar.issues', 'Issues')" :title="githubFresh.length ? t('app.github.count', 'GitHub: {{count}} new issues and pull requests', { count: githubFresh.length }) : t('app.toolbar.issuesTitle', 'GitHub and Linear issues')" data-test="toolbar-issues" aria-haspopup="menu" :aria-expanded="openMenu === 'issues'" @click="toggleMenu('issues')">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.7" stroke="currentColor" stroke-width="1.3" /><path d="M8 4.5v4M8 11h.01" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
            <span v-if="githubFresh.length" class="notif-badge" data-test="github-count">{{ githubFresh.length > 99 ? '99+' : githubFresh.length }}</span>
          </button>
          <div v-if="openMenu === 'issues'" class="toolbar-menu align-right" role="menu">
            <template v-if="githubFresh.length">
              <div class="menu-label">{{ t('app.github.new', 'New on GitHub') }}</div>
              <button v-for="item in githubFresh.slice(0, 8)" :key="item.url" class="toolbar-menu-item github-fresh" role="menuitem" data-test="github-fresh" :title="`${item.repo}#${item.number} ${item.title}`" @click="openGitHubItem(item)">
                <span class="github-fresh-title">#{{ item.number }} {{ item.title }}</span>
                <span class="github-fresh-meta">{{ item.repo }} · {{ item.author }}</span>
              </button>
              <button class="toolbar-menu-item" role="menuitem" data-test="github-seen" @click="githubWatch.seen(githubFresh.map((item) => item.url))">{{ t('app.github.markSeen', 'Mark all as seen') }}</button>
              <div class="menu-sep"></div>
            </template>
            <div v-else-if="githubState" class="menu-label" role="status" data-test="github-state">{{ githubState }}</div>
            <button v-if="githubWatch.state.signedOut || githubWatch.state.missing" class="toolbar-menu-item" role="menuitem" data-test="github-sign-in" @click="signInGitHub">{{ githubWatch.state.missing ? t('app.github.install', 'Install it…') : t('app.github.signIn', 'Sign in to GitHub') }}</button>
            <button class="toolbar-menu-item" role="menuitem" @click="openGitHub()">{{ t('app.toolbar.githubIssues', 'GitHub issues and PRs') }}</button>
            <button class="toolbar-menu-item" role="menuitem" @click="openLinear">{{ t('app.toolbar.linearIssues', 'Linear issues') }}</button>
          </div>
        </div>
        <button
          v-if="barShows('broadcast')"
          class="tb-icon tb-secondary"
          :class="{ on: broadcast, warn: broadcast }"
          :title="broadcast ? t('app.toolbar.broadcastOn', 'Broadcast is on: type once into every pane with write checked (Ctrl+Shift+B)') : t('app.toolbar.broadcastOff', 'Broadcast is off: type once into every pane with write checked (Ctrl+Shift+B)')"
          :aria-label="t('app.toolbar.broadcast', 'Broadcast')"
          :aria-pressed="broadcast"
          @click="toggleBroadcast"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="1.5" fill="currentColor" />
            <path
              d="M5.3 5.3a3.8 3.8 0 000 5.4M10.7 5.3a3.8 3.8 0 010 5.4M3.3 3.3a6.6 6.6 0 000 9.4M12.7 3.3a6.6 6.6 0 010 9.4"
              stroke="currentColor"
              stroke-width="1.3"
              stroke-linecap="round"
            />
          </svg>
        </button>
        <span v-if="barShowsAny('layout', 'floating', 'leftPanel', 'rightPanel')" class="toolbar-sep"></span>
        <div v-if="barShows('layout')" class="menu-group tb-secondary" @pointerdown.stop>
          <button
            class="tb-icon"
            :class="{ open: openMenu === 'layout' }"
            :title="t('app.toolbar.layoutTitle', 'Layout: split and arrange panes')"
            :aria-label="t('app.toolbar.layout', 'Layout')"
            aria-haspopup="menu"
            @click="toggleMenu('layout')"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect
                x="1.8"
                y="2.3"
                width="12.4"
                height="11.4"
                rx="2"
                stroke="currentColor"
                stroke-width="1.3"
              />
              <path d="M8 2.3v11.4M8 8h6.2" stroke="currentColor" stroke-width="1.3" />
            </svg>
          </button>
          <div
            v-if="openMenu === 'layout'"
            class="toolbar-menu align-right layout-menu"
            role="menu"
          >
            <button
              class="toolbar-menu-item"
              role="menuitem"
              @click="menuAction(() => splitActive('row'))"
            >
              <span class="menu-item-name">{{ t('app.toolbar.splitRight', 'Split right') }}</span>
              <span class="menu-shortcut">Ctrl+Shift+E</span>
            </button>
            <button
              class="toolbar-menu-item"
              role="menuitem"
              @click="menuAction(() => splitActive('col'))"
            >
              <span class="menu-item-name">{{ t('app.toolbar.splitDown', 'Split down') }}</span>
              <span class="menu-shortcut">Ctrl+Shift+O</span>
            </button>
            <button
              v-if="canArrangePanes(currentWs)"
              class="toolbar-menu-item"
              role="menuitem"
              :title="t('app.cmd.arrangeGridHint', 'Equal panes, as square as the room allows; new panes then tile too')"
              @click="menuAction(() => arrangePanes())"
            >
              <span class="menu-item-name">{{ t('app.cmd.arrangeGrid', 'Arrange panes in a grid') }}</span>
            </button>
            <div class="menu-sep"></div>
            <div class="menu-label">{{ t('app.toolbar.evenGrid', 'Even grid') }}</div>
            <div class="grid-chips">
              <button
                v-for="option in gridOptions"
                :key="option.value"
                class="grid-chip"
                :title="t('app.toolbar.arrangeGrid', 'Arrange this workspace into {{grid}}', { grid: option.label })"
                @click="applyGrid(option.value)"
              >
                {{ option.label }}
              </button>
            </div>
            <div class="menu-sep"></div>
            <button
              class="toolbar-menu-item danger"
              role="menuitem"
              @click="menuAction(closeActive)"
            >
              <span class="menu-item-name">{{ t('app.toolbar.closeActive', 'Close active pane') }}</span>
              <span class="menu-shortcut">Ctrl+Shift+W</span>
            </button>
          </div>
        </div>
        <!-- The floating terminal (Ctrl+`), over the workspace. -->
        <button
          v-if="barShows('floating')"
          class="tb-icon tb-secondary"
          :class="{ on: floating.state.open }"
          :title="t('app.toolbar.floatingTitle', 'Floating terminal (Ctrl+`)')"
          :aria-label="t('app.toolbar.floating', 'Floating terminal')"
          :aria-pressed="floating.state.open"
          data-test="floating-terminal-toggle"
          @click="toggleFloating"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="1.75" y="2.25" width="12.5" height="11.5" rx="2.25" stroke="currentColor" stroke-width="1.3" />
            <rect v-if="floating.state.open" x="2.4" y="2.9" width="11.2" height="5.2" rx="1.4" fill="currentColor" />
            <path v-else d="M2.5 8.5h11" stroke="currentColor" stroke-width="1.3" />
            <path v-if="!floating.state.open" d="M4.6 4.6l1.5 1.3-1.5 1.3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <!-- The two side panels, shown or hidden (filled half = shown). Never
             under "more" in a narrow window (not tb-secondary): they stay in the
             bar unless Settings > Accessories hides them. -->
        <button
          v-if="barShows('leftPanel')"
          class="tb-icon tb-panel-toggle"
          :title="t('app.toolbar.toggleSidebar', 'Toggle the left sidebar')"
          :aria-label="t('app.toolbar.toggleSidebar', 'Toggle the left sidebar')"
          :aria-pressed="!sidebarCollapsed"
          data-test="left-panel-toggle"
          @click="toggleSidebar"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="1.75" y="2.25" width="12.5" height="11.5" rx="2.25" stroke="currentColor" stroke-width="1.3" />
            <rect v-if="!sidebarCollapsed" x="2.4" y="2.9" width="4.1" height="10.2" rx="1.4" fill="currentColor" />
            <path v-else d="M6.5 2.5v11" stroke="currentColor" stroke-width="1.3" />
          </svg>
        </button>
        <button
          v-if="barShows('rightPanel')"
          class="tb-icon tb-panel-toggle"
          :title="t('app.toolbar.toggleRightPanel', 'Toggle the right sidebar')"
          :aria-label="t('app.toolbar.toggleRightPanel', 'Toggle the right sidebar')"
          :aria-pressed="taskPanelOpen"
          data-test="right-panel-toggle"
          @click="toggleRightPanel"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="1.75" y="2.25" width="12.5" height="11.5" rx="2.25" stroke="currentColor" stroke-width="1.3" />
            <rect v-if="taskPanelOpen" x="9.5" y="2.9" width="4.1" height="10.2" rx="1.4" fill="currentColor" />
            <path v-else d="M9.5 2.5v11" stroke="currentColor" stroke-width="1.3" />
          </svg>
        </button>
        <!-- A narrow window: the buttons above (tb-secondary) are hidden and
             this menu holds their actions (style.css, the toolbar's media
             queries); the new-terminal, usage, notifications, Live Share pill
             and Settings stay. -->
        <div class="menu-group tb-more" @pointerdown.stop>
          <button
            class="tb-icon"
            :class="{ open: openMenu === 'more', counted: githubFresh.length }"
            :title="t('app.toolbar.moreTitle', 'More: Live Share, issues, broadcast, layout, panels')"
            :aria-label="t('app.toolbar.more', 'More')"
            aria-haspopup="menu"
            :aria-expanded="openMenu === 'more'"
            data-test="toolbar-more"
            @click="toggleMenu('more')"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <circle cx="3.2" cy="8" r="1.5" /><circle cx="8" cy="8" r="1.5" /><circle cx="12.8" cy="8" r="1.5" />
            </svg>
            <span v-if="githubFresh.length" class="notif-badge">{{ githubFresh.length > 99 ? '99+' : githubFresh.length }}</span>
          </button>
          <div v-if="openMenu === 'more'" class="toolbar-menu align-right" role="menu" data-test="toolbar-more-menu">
            <template v-if="githubFresh.length">
              <div class="menu-label">{{ t('app.github.new', 'New on GitHub') }}</div>
              <button v-for="item in githubFresh.slice(0, 8)" :key="item.url" class="toolbar-menu-item github-fresh" role="menuitem" :title="`${item.repo}#${item.number} ${item.title}`" @click="openGitHubItem(item)">
                <span class="github-fresh-title">#{{ item.number }} {{ item.title }}</span>
                <span class="github-fresh-meta">{{ item.repo }} · {{ item.author }}</span>
              </button>
              <button class="toolbar-menu-item" role="menuitem" @click="githubWatch.seen(githubFresh.map((item) => item.url))">{{ t('app.github.markSeen', 'Mark all as seen') }}</button>
              <div class="menu-sep"></div>
            </template>
            <div v-else-if="githubState" class="menu-label" role="status" data-test="github-state">{{ githubState }}</div>
            <button v-if="githubWatch.state.signedOut || githubWatch.state.missing" class="toolbar-menu-item" role="menuitem" data-test="github-sign-in" @click="signInGitHub">{{ githubWatch.state.missing ? t('app.github.install', 'Install it…') : t('app.github.signIn', 'Sign in to GitHub') }}</button>
            <button class="toolbar-menu-item" role="menuitem" @click="menuAction(() => openLiveShare())">
              <span class="menu-item-name">{{ t('liveShare.toolbar.label', 'Live Share') }}</span>
            </button>
            <button class="toolbar-menu-item" role="menuitem" @click="menuAction(() => openGitHub())">
              <span class="menu-item-name">{{ t('app.toolbar.githubIssues', 'GitHub issues and PRs') }}</span>
            </button>
            <button class="toolbar-menu-item" role="menuitem" @click="menuAction(openLinear)">
              <span class="menu-item-name">{{ t('app.toolbar.linearIssues', 'Linear issues') }}</span>
            </button>
            <div class="menu-sep"></div>
            <button class="toolbar-menu-item" role="menuitemcheckbox" :aria-checked="broadcast" @click="menuAction(toggleBroadcast)">
              <span class="menu-item-name">{{ t('app.toolbar.broadcast', 'Broadcast') }}<span v-if="broadcast" class="menu-check" aria-hidden="true"> ✓</span></span>
              <span class="menu-shortcut">Ctrl+Shift+B</span>
            </button>
            <button class="toolbar-menu-item" role="menuitemcheckbox" :aria-checked="floating.state.open" @click="menuAction(toggleFloating)">
              <span class="menu-item-name">{{ t('app.toolbar.floating', 'Floating terminal') }}<span v-if="floating.state.open" class="menu-check" aria-hidden="true"> ✓</span></span>
              <span class="menu-shortcut">Ctrl+`</span>
            </button>
            <div class="menu-sep"></div>
            <button class="toolbar-menu-item" role="menuitem" @click="menuAction(() => splitActive('row'))">
              <span class="menu-item-name">{{ t('app.toolbar.splitRight', 'Split right') }}</span>
              <span class="menu-shortcut">Ctrl+Shift+E</span>
            </button>
            <button class="toolbar-menu-item" role="menuitem" @click="menuAction(() => splitActive('col'))">
              <span class="menu-item-name">{{ t('app.toolbar.splitDown', 'Split down') }}</span>
              <span class="menu-shortcut">Ctrl+Shift+O</span>
            </button>
            <button v-if="canArrangePanes(currentWs)" class="toolbar-menu-item" role="menuitem" @click="menuAction(() => arrangePanes())">
              <span class="menu-item-name">{{ t('app.cmd.arrangeGrid', 'Arrange panes in a grid') }}</span>
            </button>
            <div class="menu-sep"></div>
            <button class="toolbar-menu-item" role="menuitemcheckbox" :aria-checked="!sidebarCollapsed" @click="menuAction(toggleSidebar)">
              <span class="menu-item-name">{{ t('app.toolbar.toggleSidebar', 'Toggle the left sidebar') }}</span>
            </button>
            <button class="toolbar-menu-item" role="menuitemcheckbox" :aria-checked="taskPanelOpen" @click="menuAction(toggleRightPanel)">
              <span class="menu-item-name">{{ t('app.toolbar.toggleRightPanel', 'Toggle the right sidebar') }}</span>
            </button>
            <div class="menu-sep"></div>
            <button class="toolbar-menu-item danger" role="menuitem" @click="menuAction(closeActive)">
              <span class="menu-item-name">{{ t('app.toolbar.closeActive', 'Close active pane') }}</span>
              <span class="menu-shortcut">Ctrl+Shift+W</span>
            </button>
          </div>
        </div>
        <span class="toolbar-sep"></span>
        <button
          class="tb-icon"
          :title="t('app.toolbar.settingsTitle', 'Settings (Ctrl+,)')"
          :aria-label="t('app.toolbar.settings', 'Settings')"
          @click="settingsOpen = true"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" stroke="currentColor" stroke-width="1.6" />
            <path
              d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>

    <div v-if="broadcast" class="broadcast-banner">
      {{ t('app.toolbar.broadcastBanner', 'Broadcast is on. Keystrokes go to every pane with "write" checked.') }}
    </div>

    <div class="workspace">
      <WorkspaceSidebar
        v-if="workspaces.length"
        ref="sidebarEl"
        :projects="sidebarProjects"
        :current-id="currentWsId"
        :collapsed="sidebarCollapsed"
        :width="sidebarWidth"
        :teams="teams"
        :ports="portScanner.state.byCard"
        :now="clock"
        :live-share="sidebarLiveShare"
        @live-share-project="liveShare.setShared"
        @live-share-access="openLiveShareAccess"
        @create-team="createTeam"
        @add-to-team="addToTeam"
        @rename-team="renameTeam"
        @disband-team="disbandTeam"
        @leave-team="leaveTeam"
        @set-lead="setTeamLead"
        @message-team="messageTeam"
        @activity="openActivity"
        @focus-pane="focusPane"
        @message-ws="messageWorkspace"
        @notes-ws="openNotesView"
        @new-task="openNewTask"
        @select="selectWorkspace"
        @create="openAddProject"
        @rename="renameWorkspace"
        @reorder-projects="reorderWorkspaces"
        @remove="removeWorkspace"
        @folder="setWorkspaceFolder"
        @toggle="toggleSidebar"
        @resize="resizeSidebar"
        @resize-end="refitSoon"
        @search="openPalette"
        @open-card="openCard"
        @mark-read="markPanesRead"
        @mark-unread="markPaneUnread"
        @sleep="sleepPanes"
        @copy="copyText"
        @open-doc="openProjectDoc"
        @reveal="revealFolder"
        @delete-task="deleteTask"
        @review-task="openReview"
        @cleanup-worktrees="openWorktreeCleanup"
        @port-open="openPort"
        @port-copy="copyPort"
        @port-stop="stopPort"
      />
      <div class="workspace-main">
        <!-- Live Share: a thin line along the top of a shared project. -->
        <div
          v-for="ws in workspaces"
          :key="ws.id"
          class="ws-layer"
          :data-ws="ws.id"
          :class="{ hidden: ws.id !== currentWsId }"
          :aria-hidden="ws.id !== currentWsId"
        >
          <!-- One grid per worktree of the project (paneViews.js): the
               active pane's on screen, the others kept running out of sight. -->
          <div
            v-for="view in paneViews[ws.id]"
            :key="view.key"
            class="ws-layer view-layer"
            :class="{ hidden: !view.active }"
            :aria-hidden="!view.active"
          >
            <!-- The Terminal tab: the grid of terminals and agents, under the
                 tabs when the view has editors or browsers (paneViews.js). -->
            <div
              class="ws-layer view-pane view-grid"
              :class="{ hidden: view.shown !== 'terminal', 'with-tabs': view.tabs.length > 0 || tabsAlways(ws) }"
              :aria-hidden="view.shown !== 'terminal'"
            >
              <div v-if="view.tabs.length || tabsAlways(ws)" class="view-tabs-bar">
                <ViewTabs
                  :leaves="view.tabs"
                  :shown="view.shown"
                  :groups="groupStrip(ws, view)"
                  @select="(id, path) => showViewTab(ws, id, path)"
                  @close="(id, path) => closeViewTab(id, path)"
                  @keep="(id, path) => keepViewTab(id, path)"
                  @drag="(id, e) => id && beginPaneDrag(id, e)"
                />
              </div>
              <div class="view-room">
                <PaneGrid v-if="view.grid || view.others.length" :node="view.grid" :others="view.others" />
              </div>
            </div>
            <!-- Each editor and browser pane: a tab of its own, the whole room
                 (its header holds the tabs); kept mounted while another tab
                 shows. -->
            <div
              v-for="leaf in view.tabs"
              :key="leaf.id"
              class="ws-layer view-pane"
              :class="{ hidden: view.shown !== leaf.id }"
              :aria-hidden="view.shown !== leaf.id"
            >
              <div class="view-room">
                <SplitNode :node="leaf" />
              </div>
              <!-- Its page, outside the pane so a layout change never
                   reloads it (browser/pageHost.js). -->
              <div class="browser-host"></div>
            </div>
          </div>
        </div>
        <!-- A project with no pane: which program to start (projectLauncher.js). -->
        <ProjectLauncher
          v-if="launcherProps"
          :key="launcherWs.id"
          :class="{ 'under-tabs': !!launcherWs.tree }"
          v-bind="launcherProps"
          @pick="pickFromLauncher"
          @more-sessions="showSideTab('history')"
        />
        <div v-else-if="!tree" class="startup-message">
          {{ initError || t('app.main.starting', 'Starting...') }}
        </div>
        <FloatingTerminal :ctl="floating" @restore-focus="focusActiveInput" />
      </div>
      <div v-if="taskPanelOpen && !sideFullscreen" class="task-resize-slot" :class="{ resizing: taskResizing }">
        <div
          class="task-resize"
          :title="t('app.main.resizeHint', 'Drag to resize. Double-click to reset.')"
          @pointerdown="startTaskResize"
        >
          <div class="task-resize-line"></div>
        </div>
      </div>
      <aside
        v-if="taskPanelOpen"
        class="task-panel"
        :class="{
          resizing: taskResizing,
          'side-fullscreen': sideFullscreen,
          'page-drop': paneDrag.active && paneDrag.browser && !paneDrag.fromSide,
          'page-drop-over': paneDrag.active && !!paneDrag.target && paneDrag.target.kind === 'side'
        }"
        :style="taskPanelStyle"
      >
        <SidePanel
          ref="sidePanelRef"
          v-model:tab="sideTab"
          v-model:fullscreen="sideFullscreen"
          v-model:browsers="sideBrowsers"
          :projects="sidebarProjects"
          :projects-ready="layoutReady"
          :now="clock"
          :root="sideRoot"
          :root-title="sideRootTitle"
          :task-source="sideTaskSource"
          :history-source="sideHistorySource"
          :session-source="sideSessionSource"
          :activity-source="sideActivitySource"
          :can-insert="canInsertPath"
          :agent-panes="agentPanes"
          :activity="activity"
          :teams="teams"
          :workspace-id="currentWsId"
          :remote="sideRemote"
          :open-session-ids="openSessionIds"
          :open-editors="openEditors"
          @activate-editor="activateOpenEditor"
          @close-editor="closeOpenEditor"
          @save-all="saveAllEditors"
          @close-all="closeAllEditors"
          @resume-session="resumeSession"
          @close="closeSidePanel"
          @open="openExplorerFile"
          @open-diff="openScmDiff"
          @create-pr="openCreatePr"
          @open-editor="(file) => openInTesselEditor({ file, preview: false })"
          @open-external="(file) => openExternally({ file })"
          @terminal-here="terminalHere"
          @insert-path="insertPathInPane"
          @toast="(t) => showToast(t, { timeout: 5000 })"
          @new-task="openNewTask"
          @focus-pane="focusPane"
          @review="openReview"
          @sleep="sleepPanes"
          @close-pane="(id) => closeLeaf(id)"
          @page-drag="beginSidePageDrag"
        />
      </aside>
    </div>

    <StatusBar
      v-if="settings.statusBarVisible"
      ref="statusBarRef"
      :info="statusInfo"
      :keep-awake-active="wantAwake"
      :terminals="statusTerminals"
      :port-groups="statusPortGroups"
      :external-ports="portScanner.state.external"
      :ports-refreshing="portScanner.state.refreshing"
      :ports-unavailable="portScanner.state.unavailableReason"
      :agent-updating="agentUpdatingNow"
      :github-signed-out="githubWatch.state.signedOut"
      @github-sign-in="signInGitHub"
      :browser-pages="statusBrowserPages"
      @pages-slept="onPagesSlept"
      @open-agent-updates="openSettingsAt('agents')"
      @focus-pane="focusPane"
      @activate-card="activateCardByKey"
      @port-open="openPort"
      @port-copy="copyPort"
      @port-stop="stopPort"
      @refresh-ports="portScanner.refresh()"
    />

    <LaunchMenu
      v-if="launcher.open"
      :shells="shells"
      :agents="launchMenuAgents"
      :default-shell="selectedShell"
      :placement="placement"
      :auto-place="launcherAutoPlace"
      :target-title="launcherTargetTitle"
      :worktree="worktreeState"
      :use-worktree="useWorktree"
      :account-choice="launchMenuLocal"
      :host-menu="launchMenuHost"
      @worktree="(v) => (useWorktree = v)"
      @tools="openAgentInstalls"
      :x="launcher.x"
      :y="launcher.y"
      @launch="onLauncherLaunch"
      @set-default="setDefaultShell"
      @placement="(p) => (placement = p)"
      @close="launcher.open = false"
    />

    <div v-if="paneDrag.active" class="drag-layer">
      <div
        v-if="paneDrag.zoneRect"
        class="drop-zone"
        :style="{
          left: paneDrag.zoneRect.left + 'px',
          top: paneDrag.zoneRect.top + 'px',
          width: paneDrag.zoneRect.width + 'px',
          height: paneDrag.zoneRect.height + 'px'
        }"
      >
        <span class="drop-zone-label">{{ paneDrag.label }}</span>
      </div>
      <div
        class="drag-ghost"
        :style="{ left: paneDrag.x + 14 + 'px', top: paneDrag.y + 14 + 'px' }"
      >
        <BrandIcon :kind="paneDrag.kind || ''" :size="14" />
        <span>{{ paneDrag.title }}</span>
      </div>
    </div>

    <SessionsDialog
      v-if="sessionsOpen"
      :cwd="currentWs ? currentWs.cwd : null"
      :open-ids="openSessionIds"
      @resume="resumeSession"
      @show="
        (id) => {
          sessionsOpen = false
          focusPane(id)
        }
      "
      @open-editor="
        (file) => {
          sessionsOpen = false
          openInTesselEditor({ file, preview: false })
        }
      "
      @toast="(text) => showToast(text, { timeout: 5000 })"
      @close="closeSessions"
    />

    <McpDialog
      v-if="mcpOpen"
      :cwd="currentWs ? currentWs.cwd : null"
      :agents="agents"
      @run="
        (job) => {
          mcpOpen = false
          runInPane(job)
        }
      "
      @tools="
        () => {
          mcpOpen = false
          openTools()
        }
      "
      @skills="
        () => {
          mcpOpen = false
          skillsOpen = true
        }
      "
      @orchestration="
        () => {
          mcpOpen = false
          openSettingsAt('orchestration')
        }
      "
      @connections="
        () => {
          mcpOpen = false
          openSettingsAt('connections')
        }
      "
      @close="closeMcp"
    />

    <SkillsDialog
      v-if="skillsOpen"
      :cwd="currentWs ? currentWs.cwd : null"
      :agents="agents"
      @run="
        (job) => {
          skillsOpen = false
          runInPane(job)
        }
      "
      @close="closeSkills"
    />

    <DevUpdateDialog
      v-if="devRestartOpen && devRestart.needed"
      mode="restart"
      :status="devRestart"
      @restart="restartDevNow"
      @close="devRestartOpen = false"
    />
    <DevUpdateDialog
      v-if="devUpdateOpen && devUpdateShown"
      :status="devUpdate"
      :build="build"
      @apply="applyDevUpdate"
      @restart="restartDevNow"
      @copy="copyDevUpdateCommand"
      @close="devUpdateOpen = false"
    />

    <UpdateDialog
      v-if="updateOpen"
      :status="updateStatus"
      :panes="paneCount()"
      :installing="updateInstalling"
      :release-url="updateReleaseUrl"
      @install="installUpdate"
      @close="updateOpen = false"
    />

    <CommandPalette v-if="paletteOpen" :commands="paletteCommands" @close="paletteOpen = false" />
    <WorktreeCleanupDialog
      v-if="cleanupProject"
      :key="cleanupSeq"
      :project="cleanupProject"
      :tasks="cleanupTasks"
      :scan="scanWorktreeCleanup"
      :remove="removeCleanupWorktree"
      :now="clock"
      @removed="onWorktreesCleaned"
      @close="cleanupWsId = null"
    />
    <AddProjectDialog
      v-if="addProjectOpen"
      :project-count="workspaces.length"
      @add="addProjects"
      @close="addProjectOpen = false"
    />
    <RemoteFolderDialog
      v-if="remoteFolder && remoteFolderWs && remoteFolderWs.remote"
      :host-id="remoteFolderWs.remote.hostId"
      :host-label="remoteHostLabel(remoteFolderWs.remote.hostId)"
      :project-name="remoteFolderWs.name"
      :initial-path="remoteFolderWs.remote.path"
      :busy="remoteFolder.busy"
      :error="remoteFolder.error"
      @select="chooseRemoteFolder"
      @close="closeRemoteFolder"
    />
    <GitHubDialog v-if="githubOpen" :cwd="(issueWorkspace && gitKeyOf(issueWorkspace)) || ''" :pr-cwd="githubTaskContext?.cwd || ''" :pr-base="githubTaskContext?.base || ''" :initial-mode="githubTaskContext ? 'createPr' : ''" :initial-item="githubItem" @viewed="githubWatch.seen" :agents="taskAgentKinds" :default-agent="settings.defaultAgent || ''" :start-issue="prepareLinkedIssue" :pr-agents="githubPrAgents" :send-prompt="sendGithubPrompt" @busy="githubBusy = $event" @close="githubOpen = false" />
    <LinearDialog v-if="linearOpen" :cwd="issueWorkspace?.cwd || ''" :agents="taskAgentKinds" :default-agent="settings.defaultAgent || ''" :start-issue="prepareLinkedIssue" @busy="linearBusy = $event" @close="linearOpen = false" />
    <FileFinder
      v-if="finderOpen"
      :root="finderRoot()"
      :can-insert="canInsertPath"
      @open="openFoundFile"
      @insert="insertFoundPath"
      @close="finderOpen = false"
    />

    <FileViewer
      v-if="fileView"
      :file="fileView.file"
      :label="fileView.label"
      :line="fileView.line"
      @open-editor="openViewedInEditor"
      @open-external="openExternally"
      @open="openFromViewer"
      @close="fileView = null"
    />

    <ImageViewer
      v-if="imageView"
      :src="imageView.src"
      :title="imageView.title"
      :file="imageView.file"
      @close="imageView = null"
    />

    <GroupNoteDialog
      v-if="groupNoteEdit"
      :name="groupNoteEdit.name"
      :note="groupNoteEdit.note"
      :agents="groupNoteEdit.agents"
      @save="saveGroupNote"
      @cancel="groupNoteEdit = null"
    />

    <ConfirmDialog
      v-if="confirmState"
      :title="confirmState.title"
      :text="confirmState.text || ''"
      :confirm-label="confirmState.confirmLabel || 'OK'"
      :alt-label="confirmState.altLabel || ''"
      :code="confirmState.code || ''"
      :details="confirmState.details || []"
      :danger="!!confirmState.danger"
      :check-label="confirmState.checkLabel || ''"
      :focus-cancel="!!confirmState.focusCancel"
      @answer="answerConfirm"
    />

    <LiveShareDialog
      v-if="liveShareOpen"
      :open="liveShareOpen"
      :initial-tab="liveShareAt.tab"
      :initial-section="liveShareAt.section"
      :focus-project="liveShareAt.project"
      :pane-title="paneTitle"
      :projects="shareableProjects"
      :project-ids="liveShare.chosenIds()"
      :guest-projects="liveGuestProjects"
      @toggle-project="liveShare.setShared"
      @review-guest="liveShare.showAsk"
      @goto="liveGuestGoto"
      @follow="liveGuestFollow"
      @close="liveShareOpen = false"
    />
    <LiveShareAsk
      :ask="liveShare.state.asks[0] || null"
      :more="Math.max(0, liveShare.state.asks.length - 1)"
      :projects="sharedProjectList"
      :all-projects="shareableProjects"
      :agents="liveShare.state.host.agents || []"
      :share-rule="(liveShare.state.host.settings && liveShare.state.host.settings.agents) || null"
      @answer="liveShare.answerAsk"
      @share-project="shareFromAsk"
    />

    <CookieImportDialog
      v-if="cookieImportOpen"
      @imported="(s) => showToast(cookieImportToast(s), { timeout: 4000 })"
      @close="cookieImportOpen = false"
    />

    <AgentAccountApproval
      v-if="approvalCard && !approvalParked && !approvalCard.expired && approvalCard.card.kind === 'accounts'"
      :key="approvalCard.card.token"
      :card="approvalCard.card"
      :opened-by-user="approvalOpenedByUser"
      @answer="answerAgentApproval"
      @park="parkAgentApproval"
    />
    <HostCommandsPanel v-if="hostCommands.runs.length" :runs="hostCommands.runs" @stop="hostCommands.stop" @dismiss="hostCommands.dismiss" />
    <AgentCommandApproval
      v-if="approvalCard && !approvalParked && !approvalCard.expired && approvalCard.card.kind !== 'accounts'"
      :key="approvalCard.card.command + approvalCard.card.kind"
      :card="approvalCard.card"
      :opened-by-user="approvalOpenedByUser"
      @answer="answerAgentApproval"
      @park="parkAgentApproval"
      @configure="openSettingsAt('agents', 'set-agent-terminal')"
    />
    <AgentApprovalExpired v-if="approvalCard && approvalCard.expired" @close="closeExpiredApproval" />

    <NewTaskDialog
      v-if="newTaskOpen"
      :ws-name="currentWs ? currentWs.name : ''"
      :cwd="currentWs && currentWs.cwd ? currentWs.cwd : ''"
      :agent-kinds="taskAgentKinds"
      :open-agents="taskOpenAgents"
      :isolation="worktreeState"
      @start="startTask"
      @close="newTaskOpen = false"
    />

    <ReviewPanel
      v-if="reviewTask"
      :key="reviewTask.id"
      :task="reviewTask"
      :agent-label="reviewAgentLabel"
      :actions="reviewActions"
      @close="reviewTaskId = null"
    />
    <!-- A Live Share host's task branch: read only (the host merges). -->
    <ReviewPanel
      v-else-if="guestReview"
      :key="'ls:' + guestReview.task.id"
      :task="guestReview.task"
      :source="guestReview"
      :actions="{}"
      @close="liveShare.closeReview()"
    />

    <NotesPanel
      v-if="notesView"
      :key="notesView.wsId"
      :dir="notesView.dir"
      :ws-name="notesView.wsName"
      :template="notesView.template"
      @open-external="openProjectNotes(notesView.wsId)"
      @close="notesView = null"
    />

    <ActivityPanel
      v-if="activityOpen"
      v-model:scope="activityScope"
      :events="activityEvents"
      :live="agentStates"
      :scopes="activityScopes"
      @focus-pane="(id) => ((activityOpen = false), focusPane(id))"
      @close="activityOpen = false"
    />

    <SettingsDialog
      v-if="settingsOpen"
      :shells="shells"
      :default-shell="selectedShell"
      :update-status="updateStatus"
      :section="settingsSection"
      :anchor="settingsAnchor"
      :agents="agents"
      :worktree-paths="usageWorktreePaths"
      :project-cwd="currentWs ? currentWs.cwd : null"
      :agent-updates="agentUpdateInfo"
      :agent-update-jobs="agentUpdateJobs"
      :agent-update-queue="updateQueue"
      @detect-agents="(done) => loadAgents(true).finally(done)"
      @check-agent-updates="(done) => checkAgentUpdates({ force: true }).finally(done)"
      :agent-update-history="agentUpdateHistory"
      @update-agent="requestAgentUpdate"
      @update-agent-in-pane="(id) => requestAgentUpdate(id, { pane: true })"
      @close-reopen-agent-update="closeAndReopenForUpdate"
      @open-update-log="openUpdateLog"
      @update-all-agents="updateAllAgents"
      @cancel-agent-update="cancelAgentUpdate"
      @open-cookie-import="(((settingsOpen = false)), (cookieImportOpen = true))"
      @open-tool="openFromSettings"
      @run-job="runFromSettings"
      @check-updates="checkForUpdates"
      @open-update="((settingsOpen = false), (updateOpen = true))"
      @set-default-shell="setDefaultShell"
      @test-notification="sendTestNotification"
      @install-agent="(a) => { closeSettings(); installAgent(a) }"
      @agent-install-page="(a) => openExternalUrl(a.docsUrl)"
      @close="closeSettings"
    />

    <SshPasswordDialog />

    <div class="toasts" aria-live="polite">
      <UpdateCard :status="updateStatus" :release-url="updateReleaseUrl" @update="updateOpen = true" />
      <div v-for="toast in toasts" :key="toast.id" class="toast" :class="toast.kind">
        <span class="toast-text">{{ toast.text }}</span>
        <div v-if="toast.action || toast.actions.length" class="toast-actions">
          <button v-if="toast.action" class="toast-action" @click="runToastAction(toast)">
            {{ toast.action.label }}
          </button>
          <button v-for="(a, i) in toast.actions" :key="i" class="toast-action" @click="runToastAction(toast, a)">
            {{ a.label }}
          </button>
        </div>
        <button class="toast-close" :title="t('app.toast.dismiss', 'Dismiss')" @click="dismissToast(toast.id)">
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </div>
    </div>

    <HelpDialog v-if="helpOpen" @close="helpOpen = false" />
  </div>
</template>
