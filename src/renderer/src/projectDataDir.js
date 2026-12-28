// The folder on this computer that holds a project's .tessel data (team
// channel, board). A project can have no folder of its own; its agents then
// start in the user's folder, which is also the one their team tools are given
// (TESSEL_PROJECT_DIR) and look in. Without a folder here the team was never
// written anywhere: its members were told "You are not in a Tessel team".
//
// ws: a workspace that is not on an SSH host; leaves: its panes, in order.
// -> a folder, or null when there is none to use.
export function localDataDir(ws, leaves = []) {
  if (!ws) return null
  if (ws.cwd) return ws.cwd
  // Someone else's project: its panes' folders are on their computer.
  if (ws.liveShare) return null
  const started = leaves.find((l) => l && (l.kind === 'agent' || l.kind === 'chat') && !l.remoteHostId && typeof l.startDir === 'string' && l.startDir)
  return started ? started.startDir : null
}
