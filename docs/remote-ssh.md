# Remote hosts over SSH

[← All the documentation](README.md)

Work on a server as if it were your computer, like VS Code Remote-SSH.

**On this page:** [Your hosts](#your-hosts) · [Agents run on the host](#agents-run-on-the-host) · [No "trust this folder?" question in your remote projects](#no-trust-this-folder-question-in-your-remote-projects) · [The host's own models](#the-hosts-own-models) · [Agent updates on a host](#agent-updates-on-a-host) · [tessel-host on the server](#tessel-host-on-the-server) · [Sessions that survive a dropped connection](#sessions-that-survive-a-dropped-connection) · [Stable on slow or dropped links](#stable-on-slow-or-dropped-links) · [Light on a production server](#light-on-a-production-server)

- The agents' conversations, history, model, cost and skills are read on the host;
  file links open the host's files (those of the project; a picture the agent rendered in its own scratch
  folder, `/tmp/claude-…/scratchpad`, opens in the image viewer too).

## Your hosts

Hosts from `~/.ssh/config` or Settings → SSH Hosts; one shared connection per host for
terminals, files and git, the password asked once. A host that does not answer is tried
once, then says so at once for the next 20 seconds: the other panes of its projects fail
right away with the same reason instead of each waiting through its own tries.

## Agents run on the host

Claude Code, Codex and Antigravity start on the server, in the project's folder, with **all
of Tessel's tools** (team, task board, browser, terminals, connectors) through a small
helper Tessel puts in your home folder there (no root needed; Antigravity gets the tools,
not yet its live status). An agent started while the connection was down gets its tools as
soon as it is back, without a restart. A missing agent shows a card in its pane to install
it.

## No "trust this folder?" question in your remote projects

With Settings → Agents → "Trust the folder when Tessel starts an agent" on, Tessel marks the
folder of a project you added on the host as trusted in Claude Code's own config there (its
subfolders follow, as Claude Code does), for the account the pane runs on, just before it
starts. Only that one entry changes; a config file Tessel cannot read is left alone, the
home folder, anything above it and a folder that is a link to another place are never
trusted, and it happens only on a connection that is already signed in. Codex still asks.

## The host's own models

_Codex_

A pane on a host lists the models the Codex installed there can run (its version, the
account it runs on), not this computer's. A model the host's Codex does not have is not
asked for when the pane starts: the host's default model runs instead of every message being
refused.

## Agent updates on a host

_Claude Code, Codex_

When a host connects, Tessel reads which version it runs and tells you when a newer one is
out, once a day while the host stays behind. *Update on the host…* (the toast, or Settings →
Agents → *On your SSH hosts*) shows the exact command, then runs it in a terminal on the
host: npm in the folder the agent is really installed in (sudo only when that folder is the
system's), Codex's own `codex update` when its own installer put it there, or Claude Code's
own `claude update`. Nothing is updated by itself; an install Tessel does not recognise is
only reported. After a Codex update its model list is read again.

## tessel-host on the server

A small daemon of Tessel's (like VS Code's server; experimental, off by default: per
host, Advanced → *Tessel daemon on the server*): at the next connection to that host, Tessel
looks for it there and puts it under `~/.tessel-server/host` when missing
(Linux x86_64 and arm64, no root, over the signed-in connection, checked against its
checksum before and after the copy).

The Files panel then gets its folder listings and its change notices from the daemon's file
watcher, and its git letters from the daemon's status cache, kept current from file system
events, instead of a `find` every few seconds and a `git status` over the whole tree after
every change; the Changes tab reads its list from the same cache (a repository with tens of
thousands of changes no longer holds the host's session), and both follow the daemon's
notices at once.

A host where the daemon cannot run (another kind of machine, a home folder that refuses to
run programs) keeps the shell-based path as before, and a build without the programs
(`resources/host`, a plain checkout) too.

## Sessions that survive a dropped connection

_On by default (per host, Advanced → *Keep sessions alive on the server* turns it off)_

The host's terminals run inside a `tmux` session on the server, with no status bar, and a
lost connection re-attaches to the same session instead of starting a new shell, so an agent
running there keeps going. The mouse wheel scrolls that session's history (the arrow keys
stay the shell's history; a full-screen program such as Claude Code's full-screen view,
`less` or `vim` gets PageUp/PageDown per notch), and a selection made in it reaches the
clipboard.

A link an agent writes there with a text of its own opens with a click, as on this computer
(tmux 3.4 or later). The server's own `tmux` is used; when it has none, Tessel puts its own
statically built `tmux` in `~/.tessel-server/bin` there (Linux x86_64 and arm64, no root
needed, checked against its checksum on the host, run once to prove the home folder may run
it) before the terminal opens, or in the background for the next terminal when the first one
opens on a host not connected yet.

A host where that is impossible (another kind of machine, a home folder that refuses to run
programs) says so in the pane and runs as before, as does every host when Tessel was built
without the bundled binaries (`resources/tmux`, a plain checkout). Closing the pane ends its
session. Hosts reached through a jump host or a proxy command use the system `ssh` and are
not covered.

## Stable on slow or dropped links

Your clicks go first, every remote call has a time limit, a slow host says so, and when the
connection comes back the project's panes reopen and agents resume their conversations. A
stall of up to 3 minutes on the link does not drop the session. When a connection ends, the
terminal host log (`pty-host.log`) gets one line with what ended it, the local port (to
match the server's own log), its age, the time since a byte last moved, the keepalive in
force and how late the process's timers were, then a probe of whether the server answers.

## Light on a production server

Tessel's own commands on the host run at the lowest priority (`renice`, `ionice`), and git
reads never take its locks. Above 2,000 changes the line counts are skipped, and after a
slow `git status` the automatic reads wait three times as long (up to 5 minutes).
