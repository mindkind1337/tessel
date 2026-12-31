# Agents

[← All the documentation](README.md)

Running Claude Code, Codex, OpenCode and the other agent CLIs in Tessel. What they can *do* with your browser, terminals and accounts is in [Tools for agents](agent-tools.md).

**On this page:** [Requests wait while you write](#requests-wait-while-you-write) · [Resume and history](#resume-and-history) · [Agent updates](#agent-updates) · [Antigravity CLI on an SSH host picks its conversation back up](#antigravity-cli-on-an-ssh-host-picks-its-conversation-back-up) · [Agents updated while a pane runs them](#agents-updated-while-a-pane-runs-them) · [Sign-in from a terminal](#sign-in-from-a-terminal)

- **20+ agent CLIs** detected on your computer (Claude Code, Codex, OpenCode,
  Gemini CLI, GitHub Copilot CLI, Kimi, Cline, Cursor, Grok, Qwen Code, Amp,
  Aider and more). Missing ones can be installed from Tessel.
- **Unique names**: every agent gets its own name (Ada, Bohr, Curie…) shown in
  its pane, the sidebar, the task board and team messages. Rename it any time.
- **Model and effort per pane**: pick them when you start an agent or later
  from the pane menu. The header shows the model and effort the agent really
  runs with, read from its own conversation, in your language.
- **Shift+Enter** adds a line to your message to an agent instead of sending it.
- **Live state for every agent**: working, waiting for you, approval needed,
  usage limit, interrupted, idle. It comes from the agents' own hooks, with the
  screen as a fallback, and shows as a dot on the agent's logo in its pane and
  in the sidebar.
- **Suspended accounts**: when Anthropic puts a Claude account on hold or disables its
  organization, Tessel says so once, with a link to the details, and marks that account in its
  panes, in the usage menu and in the account settings, until it answers again.
- **Sub-agents**: the ones an agent starts (Claude Code, Codex, OpenCode,
  Cline…) show under it, with their type, model and state.
- **Yolo mode**: run agents without permission prompts, everywhere or only in
  chosen folders; it is kept when an agent or Tessel restarts.

## Requests wait while you write

When an agent asks for your OK while you are writing, the request waits behind an **Agent
request** button in the toolbar instead of opening over your text, until you click it. If a
card opened by itself and you keep typing, or you click beside it, it goes to that button
too, and your keys go to what you were writing.

## Resume and history

Agent panes come back with their conversation after a restart; you can browse and reopen
past sessions of every agent. The Conversations view of a terminal agent (on your computer
or on a host) shows a long turn's answer with the prompt you typed above it, even when hours
of tool output lie between the two.

## Agent updates

Tessel checks for new versions of your agents, updates them in the background, and restarts
each pane on the new version when it is idle, with its conversation resumed. A new version's
models appear by themselves: the model menu reads the agent's list again as soon as its
program has changed, however it was updated.

## Antigravity CLI on an SSH host picks its conversation back up

When its pane restarts, as on your computer. Tessel finds which conversation the pane is in
from the host's own files, and resumes it if it is still there. It starts fresh until you
have sent it a first message.

## Agents updated while a pane runs them

When Tessel (or you) updates an agent's program, panes still running the old one restart by
themselves with their conversation when idle, and each of them shows a note with a
**Restart** button until then (an old program next to new files can fail in odd ways).

## Sign-in from a terminal

When an agent prints a sign-in page (Claude, Codex, Grok, Gemini, Antigravity…), a banner
offers **Open in Tessel**, **Open in my browser** and **Copy the link**, with the whole
address even if the program cut it over several rows. It takes the page under the sign-in
text, so an older link higher on the screen does not hide it; it names the pane's account to
sign in with, and **Use another account** restarts the pane on another account already
signed in.
