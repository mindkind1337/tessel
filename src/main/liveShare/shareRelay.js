// Live Share: messages between a guest's agent and an agent of a project the
// host shares with that guest (project_send / project_inbox, agentRelay.js).
//
// A guest's agent writes first: 'relay.send' (a channel request, the type
// right), which the host's window checks and shows its user on a card before
// the message waits for the host's agent. That agent answers the one who
// wrote to it, and only that one: { t: 'relay' } straight to that guest. The
// host's agent never writes first, and a guest's agent never reaches a pane
// its user cannot type in.
//
// What crosses is checked here field by field on both sides: plain bounded
// names, a pane id, the text as agentRelay.js cleans it. Who the sender is
// said to be ("Live Share guest Ana", "shared by Ada") is always the
// receiving Tessel's own words, never the sender's.
import crypto from 'crypto'
import { MAX_RELAY_TEXT, cleanText, isRelayId } from '../agentRelay'

export const RELAY_OPS = Object.freeze({ 'relay.send': Object.freeze({ right: 'type', kind: 'write', bulk: false }) })
// The host's user has this long to answer the card.
// Shorter than an agent's tool call can wait after its own user's card.
export const RELAY_WAIT_MS = 2 * 60 * 1000
// Messages one person's agents may bring to the host's window in an hour.
export const RELAY_HOURLY = 60
// The agents of guests a host's agent may answer, at most.
export const MAX_PEERS = 200

const PANE = /^pane-[A-Za-z0-9-]{1,74}$/
export const isRelayPane = (v) => typeof v === 'string' && PANE.test(v)
// A name the other side gives (an agent, its program, its project): plain
// words only, short; it is shown to an agent among Tessel's own words.
export const relayWords = (v, max = 60) =>
  String(typeof v === 'string' ? v : '')
    .replace(/[^\p{L}\p{M}\p{N} ._+-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim()

function cleanBody(a) {
  if (!a || typeof a !== 'object' || typeof a.text !== 'string' || a.text.length > MAX_RELAY_TEXT * 2) return null
  const text = cleanText(a.text)
  if (!text || text.length > MAX_RELAY_TEXT || !isRelayId(a.id)) return null
  return { id: a.id, text, ...(isRelayId(a.replyTo) ? { replyTo: a.replyTo } : {}) }
}
const who = (f) => ({ name: relayWords(f && f.name) || 'agent', agent: relayWords(f && f.agent, 40) || 'agent', project: relayWords(f && f.project, 100) })

// A guest's 'relay.send' args -> { pane, id, text, replyTo?, from: { id, name,
// agent, project } }, or null.
export function cleanRelaySend(a) {
  const body = cleanBody(a)
  if (!body || !isRelayPane(a.pane) || !a.from || typeof a.from !== 'object' || !isRelayPane(a.from.id)) return null
  return { pane: a.pane, ...body, from: { id: a.from.id, ...who(a.from) } }
}
// The host's { t: 'relay' } -> { to, from, id, text, replyTo?, name, agent,
// project }, or null. to: the guest's own pane; from: the host's pane.
export function cleanRelayMessage(m) {
  const body = cleanBody(m)
  if (!body || !isRelayPane(m.to) || !isRelayPane(m.from)) return null
  return { to: m.to, from: m.from, ...body, ...who(m) }
}
// The id a host's agent answers a guest's agent by: nothing of the guest in it.
// (guestId: the person, the same across its reconnections.)
export const relayPeerId = (guestId, pane) => `lsg-${crypto.createHash('sha256').update(`${guestId}\n${pane}`).digest('hex').slice(0, 20)}`
export const isRelayPeer = (v) => typeof v === 'string' && /^lsg-[0-9a-f]{20}$/.test(v)
