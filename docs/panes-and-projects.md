# Panes and projects

[← All the documentation](README.md)

How to lay out your terminals and agents, and how Tessel keeps your projects.

**On this page:** [Groups of panes](#groups-of-panes) · [Workspaces and projects](#workspaces-and-projects) · [Sleep](#sleep) · [Add a project](#add-a-project) · [Side panel](#side-panel)

- **Real shells in one window**: PowerShell, PowerShell 7, Command Prompt, Git
  Bash and WSL are found automatically.
- **Split, drag and arrange**: split right or down, drag dividers, even grid
  presets (2×2, 3×2, …), drag a pane by its header to any side of another pane
  or of the whole workspace, maximize one pane.
- **Hide the task under agents** (the sidebar's options menu): the agent rows
  show only their names, without the board card's title under each.
- **Groups of projects**: put projects of the same kind in a group of your own
  (**Group** in a project's menu): a folding row with the projects under it, to
  make room in the sidebar. Groups are saved with your settings.
- **Markdown files of each project**: a folded line under a project lists its `.md`
  files, with when each was modified and created (as this disk knows it), sorted by
  either or by name; a click opens one. Claude's memory of the project (`MEMORY.md`)
  comes first. A warning shows when a file is over what its agent takes in: Claude
  Code's `MEMORY.md` (200 lines or 25 KB) and `CLAUDE.md`, Codex's `AGENTS.md`
  (32 KiB in all), Antigravity's rules. Hover it for the limit, by model where it
  depends on the model. Also on SSH hosts, once connected. Turn the line off in the
  sidebar's options menu.
- **Git branches in the sidebar**: a project's other worktrees are listed under
  one folded "N other branches" line; an agent can work in its own copy (its
  own worktree and branch) so two agents never overwrite each other.
- **Clean up worktrees**: one dialog lists every worktree with its git
  evidence (clean or dirty, merged or not, last activity); safe ones are ticked.
- **Drop-down terminal** (``Ctrl+` ``): a terminal over any view that keeps
  running while hidden.
- **Crash recovery**: if the window's page crashes, it reloads with the same
  layout and the same running terminals.
- **Broadcast**: type once into every pane you pick.

## Groups of panes

Split one project's terminals and agents into groups of your own (one per piece of work,
say), each a tab above the panes. The **+** after Terminal makes one, a click shows it, a
double-click renames it; move a pane by dropping its header on a group's tab, or from its
menu. A dot on a tab says an agent there is working or waits for you.

Panes in the other groups keep running, agents of different groups still write to each
other, and the groups come back on the next launch. Removing a group (the **×** on
its tab) asks first and closes nothing: its panes go to the first group.

**An instruction per group.** The scroll button on a group's tab lets you write an
instruction for its agents once ("work only on this part, leave the rest alone"). Tessel
gives it to every agent of the group, then to an agent that joins the group or starts a new
conversation; saving it again gives it again. An agent in a team reads it with its team
messages, another one has it typed once it is quiet. The button is lit while a group has
one; an empty instruction removes it, and its agents are told it no longer holds. Agents in
a task's copy are in no group, and the instruction stays on this computer.

## Workspaces and projects

The left sidebar groups workspaces by project folder; drag projects to put them in your
order (or Alt+Up / Alt+Down on one), and fold or open them all at once with the button at
the top of the list. With many projects, the magnifying glass next to it opens a search
field: type part of a name (of a project, its folder, its SSH host or its group) and only
those projects stay listed; Enter goes to the first one, Esc empties the field then closes
it. Switching never stops a running shell or agent, and everything (layout,
panes, conversations, tasks, terminal output) is restored on the next launch.

## Sleep

A pane put to sleep stops its terminal to free memory and keeps its place; opening it wakes
it (an agent resumes its conversation, a terminal starts again in the same folder under what
it showed). Put a pane, or every agent and terminal of a workspace, to sleep from its menu
in the sidebar; idle agents can sleep by themselves (Settings → Agents).

**Start terminals asleep** (Settings → General) brings every agent and terminal back asleep
at launch, so only the panes you open run.

## Add a project

Browse a folder, clone from a URL, create one, or import every repository in a folder, on
this computer or on an SSH host (its folder browser shows the whole path and has Refresh). A
new project opens on a **launcher** instead of a shell: pick an agent, a terminal, a web
page, or resume one of the project's recent sessions.

## Side panel

Dashboard of agents, agent session history, task history (time, tokens and estimated cost
per task), files, Source Control and web pages; each tab says when it is loading. In the
Dashboard, right-click an agent's card to go to its pane, put it to sleep (or wake it), or
close it.

**Scheduled by agents**, at the top of the Dashboard, lists the tasks agents set for
themselves for later ("check this every 30 minutes"): what it is, how often, when it runs
next and which agent will do it; a click goes to its pane. It reads Claude Code's scheduled
tasks and `/loop` (on SSH hosts too) and, on this computer, Antigravity's schedules. To stop
one, ask its agent. An agent runs them only while it is open, so one asleep lists none.
