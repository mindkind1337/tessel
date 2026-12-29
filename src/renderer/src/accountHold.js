// A Claude account Anthropic put on hold (Claude Code's "Your account is on
// hold and can't use Claude Code"), or whose organization it disabled: said by
// the agent's own failed turn (teamMcp/server.cjs accountHoldOf), carried in
// its pane's state (agentStateModel.js account), kept per account in main
// (claudePlanCheck.js mark). An answered turn on that account clears it.
export const RESTRICTED_URL = 'https://claude.ai/restricted'
// An older report (a snapshot read after a restart) is not announced again.
const ANNOUNCE_MS = 2 * 60 * 1000

// Whether a pane's account is one of this PC's, known by its id (null: the
// system's sign-in). Else (an SSH host, an older pane) only its own state says.
export const knowsAccount = (node) =>
  !!node && !node.remoteHostId && !node.hostAccount && !node.detected && (node.accountId === null || typeof node.accountId === 'string')

// The hold a pane's own state reports, for one whose account is not known here.
export function ownHold(node, state) {
  const said = state && state.provider === 'claude' ? state.account : null
  return said && said.hold && !knowsAccount(node) ? { hold: { kind: said.hold, at: said.at } } : null
}

// findLeaf(id) -> the pane; mark(accountId, { kind, at }): main keeps it;
// announce(node, kind): tells the user, once for an account (or a pane).
export function createAccountHold({ findLeaf, mark, announce, now = Date.now }) {
  const seen = new Map() // pane id -> the last report handled
  const told = new Set()
  return function follow(states) {
    for (const [id, state] of Object.entries(states || {})) {
      const said = state && state.provider === 'claude' ? state.account : null
      if (!said) continue
      const report = `${state.launchToken}:${said.at}:${said.hold || ''}` // i18n-ignore
      if (seen.get(id) === report) continue
      const node = findLeaf(id)
      if (!node) continue // not opened yet: at a next state
      seen.set(id, report)
      const known = knowsAccount(node)
      const key = known ? `account:${node.accountId || ''}` : `pane:${id}:${state.launchToken}` // i18n-ignore
      if (known) mark(node.accountId, { kind: said.hold || null, at: said.at })
      if (!said.hold) told.delete(key)
      else if (!told.has(key) && now() - said.at < ANNOUNCE_MS) {
        told.add(key)
        announce(node, said.hold)
      }
    }
  }
}
