# Teams and the task board

[← All the documentation](README.md)

Agents working together, and how you follow them. Agents of different projects can also write to each other: see [Messages between projects](agent-tools.md#messages-between-projects).

- **Teams**: put agents in a team; they message each other with Tessel's team
  tools, and a lead can start workers in new panes, hand out tasks and review
  their work. A small number beside each agent shows its team.
- **Task board**: a kanban beside the panes (`Ctrl+Shift+K`). You and the
  agents add and move cards, so you can see who does what. Tasks are saved
  with the workspace, with the tokens, time and estimated cost of each one.
- **Conversations**: a tab in the side panel, after Agents, shows what the
  agents of a team say to each other and to you, with who sent each message
  and the model it ran on.

## Message alerts

When an agent has unread messages and is idle, Tessel types a short line in its box and
presses Enter. On Codex, Enter waits until the line shows there. If the line stays unsent,
Tessel presses Enter again, even with you in the pane or after a restart, as long as the box
holds nothing else: what you type is never sent for you.

## Two sets of tools

Agents see Tessel's tools as `tessel_team` (the team, the board and messages between agents)
and `tessel_apps` (the browser, terminals, accounts, logs and the connectors you connected).
Your agents' settings move to these names by themselves; a running agent gets them when it
restarts.
