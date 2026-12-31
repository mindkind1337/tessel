# Tools for agents

[← All the documentation](README.md)

What Tessel lets agents use (web pages, terminals, your accounts, other agents) and what they must ask you first.

**On this page:** [MCP servers and tools](#mcp-servers-and-tools) · [Connections](#connections) · [Terminal tools for agents](#terminal-tools-for-agents) · [Agents on an SSH host can reach your PC, with your approval](#agents-on-an-ssh-host-can-reach-your-pc-with-your-approval) · [An agent says why, and Tessel knows who wrote to it](#an-agent-says-why-and-tessel-knows-who-wrote-to-it) · [Commands on a Live Share guest's computer](#commands-on-a-live-share-guests-computer) · [Tessel's own connectors (tessel_apps)](#tessels-own-connectors-tessel_apps) · [A code sent by email, typed and submitted for you](#a-code-sent-by-email-typed-and-submitted-for-you) · [Messages between projects](#messages-between-projects)

- **Browser tools for agents**: an agent can open pages, click, fill, read and
  take screenshots in Tessel's browser; you see a badge on the page and can
  stop it. After you import cookies, agents use a separate session without
  your logins (Settings → Browser).
- **Allow every account shown to agents at once** (the switch in the saved passwords
  list's header): follows the search, asks first with the number of accounts, and
  turning it off needs no question. Agent access stays off for every account until you
  allow it.

## MCP servers and tools

See every MCP server for Claude Code and Codex, test the connection, copy a server to
another agent, and install from a catalog of popular servers and developer tools. A remote
server has a Sign in on each agent's line, and a Sign in all on its card that starts each
agent's own sign-in in turn (Codex and OpenCode in a pane; the card says what to type for
Claude Code, Gemini CLI and Qwen Code).

Each agent keeps its own token, so Tessel's test cannot see whether an agent has already
signed in: the badge says "Signs in from the agent" rather than "needs sign-in".

## Connections

_Settings → Connections_

Connect your accounts to your agents: Gmail, Google Calendar and Drive (nothing to set up
with a Tessel account; without one, or if you prefer, with your own free Google Cloud OAuth
client; Google warns that Tessel's app is not verified yet), Outlook and OneDrive for
personal Microsoft accounts, Dropbox, Todoist, Airtable, ClickUp and monday.com.

Gmail and Outlook can read mail and write drafts, and offer agents no tool to send mail.
There is one Connect button per service, for all your agents at once. It adds the server to
every agent that lacks it and starts the sign-in in your own browser; Google and Microsoft
sign in once for all agents, hosted services have one Sign in per agent.

The page shows whether a Google or Microsoft sign-in still works. A server from a project's
own settings is never started or copied from here.

## Terminal tools for agents

An agent runs commands in a terminal of its own next to its pane, or below it when there is
no room beside it (on the project's SSH host when it is there). Its web pages and the panes
it opens for you are placed the same way. Each command asks first, with rules like VS Code's
(allow a command for the session, the project or always; risky ones always ask).

Reading or typing in your own terminals needs your approval, shows a badge with Stop, and is
logged. Passwords never go through the agent. Each terminal keeps the list of what agents
ran in it (**Agent commands**): kind, agent, time, and the command, folded when long, with
Copy.

## Agents on an SSH host can reach your PC, with your approval

With `run_in_terminal` and `host: "local"`, a PowerShell opens on your computer. You are
asked first, then for every command, even for an agent in Yolo. The `tessel_logs` tool reads
Tessel's own logs, filtered and read only, with a single approval. Agents already running
get these after a restart.

## An agent says why, and Tessel knows who wrote to it

`run_in_terminal` and `open_terminal` need a reason, shown under **Why** on the card with
the project it comes from, and kept in the terminal's **Agent commands** list and the log.
In a project shared with Live Share, Tessel notes who pressed Enter last in each agent's
pane, because the person writing to an agent may be on another computer.

When that was a guest, `host: "local"` means **their** computer, not yours; the agent
reaches yours only with `ownerComputer: true`, on a card that names the guest and is asked
every time. `host: "guest"` asks for a guest's computer whoever wrote last.

## Commands on a Live Share guest's computer

The guest sees a card with the whole command, who asks, the project and the reason, starting
on **Deny**; nothing runs without that click, each time, with no rule, Yolo or "always" that
could skip it. So that what the card shows is what runs, a command holds only plain ASCII
and common accented letters: no curly quotes, no-break spaces, invisible marks, other
alphabets or letters that pass for another.

The card numbers each line, names anything that is not plain ASCII, and **Allow** waits
until the end of a long command has been on screen. It runs in a fresh Windows PowerShell,
for 60 s by default and 5 minutes at most, and what it prints goes back to the agent. A
panel on the guest's screen shows the command, its output and **Stop**.

**Do not ask again in this session** ends the questions, and **Settings > Agents** turns
them off. Only guests with the right to type can be asked, the person sharing is told each
time, and both sides need this version.

## Tessel's own connectors (`tessel_apps`)

Gmail, Google Calendar and Google Drive for every agent on your computer, and for Claude
Code, Codex and Antigravity on your SSH hosts, connected in **Settings > Connections**. The
same panel lists Outlook mail, Outlook Calendar, OneDrive, GitHub, Dropbox, Notion, Linear,
Jira, Confluence, Sentry, Vercel and Stripe; the server tells it which can be connected, and
one whose app is not registered yet says **Not available yet** and has no Connect button.

Reading a Gmail message or conversation gives all its headers (Reply-To, Received,
Authentication-Results...); a search shows its Reply-To and Sender. You sign in through
tesselcode.com on the service's own page, after a page that names the Tessel account asking,
so it takes a Tessel account and nothing to set up. An account can be an address, a login or
a workspace.

The refresh token stays encrypted on your computer and access tokens only in memory; Tessel
does not give them to agents (a program running as you could still read them). Calls go from
your computer straight to the service. Each agent asks, naming the account, before it first
reads a service and before it first changes something there, again after a restart of its
pane; while the project is shared in Live Share, it asks each time.

Deleting or changing an event, inviting someone, writing to a calendar other than your main
one, creating an issue, a comment or a Notion page, and any change made by an agent on an
SSH host are asked each time, with what will happen. Such an agent's reads can be allowed
until Tessel restarts; its card says that programs it started on that server can read too.

Mail can be read and drafted, never sent. Outlook mails an event's guests by itself, so
agents make no Outlook event with guests and leave one that has guests, or a whole repeating
series, alone. Dropbox, Sentry, Vercel and Stripe are read only, and no tool is there to
send mail, deploy, move money or delete a repository. Creating an issue or a comment on
GitHub, Linear or Jira does notify the people watching, by email too, and automation may
run: its card says so, shows the whole text with every mention, link and image found in it,
and what does not fit on the card (4000 characters) is refused.

When what a card shows does not fit on screen, Allow waits until all of it has been on
screen. What an agent reads from a service, a service's refusal included, is marked as
someone else's words, and its size is limited. Stripe's payment secrets and sign-in-free
invoice links never reach an agent. Disconnecting deletes the tokens and asks the service to
end its access; Microsoft, Atlassian, Sentry and Stripe give apps no way to do that, so
Tessel says where to end it yourself.

Signing out of your Tessel account ends the connections, and so does someone else signing
in: connections stay with the account that made them. Two accounts of a service with the
same address stay two connections. What you connect here replaces the same service in Claude
Code's connectors, and in Codex's where Tessel knows its id, in Tessel's panes here and on
hosts, so agents use Tessel's.

Codex keeps its own connector for Dropbox, Notion, Linear, Sentry and Stripe. All their
other tools stay. Agents already running get the tools after a restart. Connecting Google
also removes the older `google-workspace` server from the agents that have Tessel's tools,
once: one you add back from the MCP dialog stays until you connect Google again.

## A code sent by email, typed and submitted for you

When you asked an agent to sign in to a site in the built-in browser and it asks for a code
it sent by email, the agent asks and you allow it on a card, every time. The card names the
page with its path, the field, the button, the sender, the subject, how long ago the mail
came and the account, and shows the mail's own words around the code with the numbers
hidden. It warns when the sender is not that site, when the page is not on the host that
site signs people in on, when it is on another port, when the mail is addressed to someone
else or answers go to another domain, and when the mail or the page speaks of a payment, an
order, a new device, closing something, turning off a protection, a change of password or
email, or access for something else.

No warning does not mean it is a sign-in: read what the mail says. Tessel reads the code
from the Gmail you connected, types it, submits the form and empties the field, all in one
step with every browser tool waiting for at most 30 seconds, and its answer to the agent
says only whether the form was sent and whether the field was emptied.

Tessel does not hand it the code, but the agent controls the browser, so if the site shows
the code on a page or writes it to the page's console, the agent can read it. If Tessel
cannot confirm the field is empty, it says so and keeps that page out of snapshots and
screenshots until it navigates away, closes or the field is empty, for at most 10 minutes.
It never types over a browser command still running on that page.

Tessel refuses a field that is not made for a code, and everything while the project is
shared in Live Share. After you deny, that site and that mail get no new card for 15
minutes, and after two denies in 15 minutes nothing does.

## Messages between projects

An agent can write to an agent of any other project, on this computer or on any SSH host
(`project_agents`, `project_send`, `project_inbox`); Tessel relays the message, with no
terminal or SSH session to open, and tells the other agent when it is free. The first
message between two agents asks you, a message gives the reader no permission, and there is
an hourly limit per pair (Settings → Agents).

In a project shared in Live Share, every message asks you. Agents get these tools after a
restart.

**Across Live Share**: the agents of a project someone shares with you are listed
too ("Live Share, shared by …"), and your agents can write to them when the host gave you
the right to type. The host is asked on their screen (once for those two agents if they say
so), their agent answers the one that wrote to it and no one else, and both of you need a
Tessel that does this.

On your screen the host's agent panes show as agents, read-only for your agents' terminal
tools.
