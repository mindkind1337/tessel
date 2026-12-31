# Tessel

**Your terminals and AI coding agents, side by side in one Windows app.**

Split one window into as many panes as you need, run Claude Code, Codex, OpenCode and 20+ other
agent CLIs in them, and let them work together while you follow everything from a sidebar, a
task board and a usage meter.

![Tessel: four agents and a terminal in panes, one agent asking for approval, and the task board](docs/images/tessel.png)

**[Download](#download)** · **[Try it in your browser](https://tesselcode.com)** ·
**[Documentation](docs/README.md)** · **[Contributing](CONTRIBUTING.md)**

## Download

1. Get `Tessel-Setup-<version>.exe` from the
   [latest release](https://github.com/mindkind1337/tessel/releases/latest).
2. Run it. The installer is not code-signed, so Windows SmartScreen may warn the first time:
   choose **More info → Run anyway**.

Nothing else is needed (no Node.js, no `npm`), and the app updates itself afterwards.

> **Code → Download ZIP** gives the source code, for working on Tessel itself: see
> [CONTRIBUTING.md](CONTRIBUTING.md).

## First steps

1. **Add your project**: the folder button at the top of the left sidebar (**Add project**)
   opens a folder, or clones a repository.
2. **Start an agent or a terminal** from the page your project opens on. **Settings → Agents**
   installs the agents you do not have yet.
3. **Add more panes**: `Ctrl+Shift+E` splits to the right, `Ctrl+Shift+O` splits down. Drag a
   pane by its header to move it.
4. **Follow the work**: a dot on each agent says whether it works, is done, or waits for you.
   `Ctrl+Shift+K` opens the task board.

`Ctrl+Shift+P` finds any command, and `F1` lists every keyboard shortcut. The interface is in
English and French (**Settings → Appearance → Language**).

## Key features

| | |
| --- | --- |
| **[Panes and projects](docs/panes-and-projects.md)** | Split, drag and group panes. Your layout, terminals and conversations come back at the next launch. |
| **[Agents](docs/agents.md)** | 20+ agent CLIs, with their live state, model and effort, updates and past sessions. |
| **[Tools for agents](docs/agent-tools.md)** | Agents can use web pages, terminals and the accounts you connect, and ask you first. |
| **[Native chat](docs/chat.md)** | Claude Code, Codex and OpenCode as a chat instead of a terminal, on the same conversation. |
| **[Teams and the task board](docs/teams.md)** | Agents that message each other and share out the work, on a board you both use. |
| **[Files, editor and git](docs/files-and-git.md)** | File explorer, editor, previews, Source Control, GitHub issues and pull requests. |
| **[Built-in browser](docs/browser.md)** | A real browser beside your code, for you and for your agents. |
| **[Remote hosts over SSH](docs/remote-ssh.md)** | Terminals, files, git and agents on a server, like VS Code Remote-SSH. |
| **[Live Share](docs/live-share.md)** | Others join a project of yours live, end-to-end encrypted, with the rights you give them. |
| **[Account, sync and backup](docs/account-and-sync.md)** | An optional account to find your setup on every computer, encrypted before it leaves yours. |
| **[Everyday use](docs/everyday.md)** | Usage meter, search, pin above other windows, voice typing, shortcuts, updates. |

## Help and contributing

- A bug or an idea? [Open an issue](https://github.com/mindkind1337/tessel/issues).
- Want to change the code? [CONTRIBUTING.md](CONTRIBUTING.md) says how to build and test it, and
  [How Tessel works](docs/architecture.md) explains its parts.

Built with Electron, Vue 3, xterm.js and node-pty. [MIT license](LICENSE);
[third-party notices](THIRD_PARTY_NOTICES.md).

**Coming from Shell Panels**, Tessel's former name? Tessel installs next to it and, on its first
start, copies your workspaces, settings, tasks and saved terminal output from
`%APPDATA%\shell-panels`. Then uninstall Shell Panels from Windows Settings → Apps.
