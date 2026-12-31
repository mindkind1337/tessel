# Everyday use

[← All the documentation](README.md)

Usage and search, the window, voice typing, keyboard shortcuts and updates.

**On this page:** [Usage meter](#usage-meter) · [Narrow windows](#narrow-windows) · [Pin above other windows](#pin-above-other-windows) · [The mic's key](#the-mics-key) · [Try it in your browser](#try-it-in-your-browser) · [Keyboard shortcuts](#keyboard-shortcuts) · [Updates](#updates)

- **Session search** (opt-in): find a conversation by what was said in it,
  across agents, from a local private index.
- Command palette (`Ctrl+Shift+P`), find in terminal, zoom, copy on select,
  notifications when an agent needs you, themed menus and lists everywhere.
- Low CPU and GPU use: hidden terminals stop drawing while agents work.

## Usage meter

The quotas of Claude, Codex and other providers (5-hour and weekly windows, plan, reset
times), refreshed every 2 minutes and live from running chats; the icon turns yellow at 60 %
and red at 80 %. With several Claude or Codex accounts signed in on this computer, each one
has its own row and limits in the menu (read when you open it).

Antigravity's plan comes from the Antigravity app; one it has not updated for a week is not
shown, since it may have changed.

## Narrow windows

When the toolbar runs out of room (measured, so the dev chips and the pills count), its
secondary buttons (Live Share, issues, broadcast, layout, floating terminal, the two side
panels) gather under one `⋯` button, then the version and the command box's words go (its
icon stays); the Live Share pill shows its dot and the number of people, its words in the
tooltip.

## Pin above other windows

The pin in the toolbar (also in the command palette) keeps Tessel's window in front of every
other window, even when you click elsewhere; it is saved, so Tessel comes back pinned at the
next launch. The pin and its controls stay in the toolbar however narrow the window is (they
shrink instead of moving into the `⋯` menu). While pinned, a slider beside the pin makes
Tessel see-through (20% to 100%, saved too), to watch what is behind it and still read its
terminals: only the backgrounds fade, the text and the top bar stay as they are. Unpinned,
the window is opaque again.

Windows only makes a window see-through when it is created: after the first pin, Tessel asks
to restart once (its terminals keep running) and stays opaque until then. A see-through
window still takes Windows' snap layouts (drag it to the top of the screen, or Win+arrows).
Also while pinned, **Clicks through Tessel** (the arrow beside the slider) sends every click
to the window underneath, except on Tessel's top bar, its menus and its dialogs (an open
search or menu closes with a click beside it, as usual); the bar is where it is turned off
again; unpinning or reloading the window turns it off too.

While it is on, Ctrl+- and Ctrl++ make Tessel less or more visible and Ctrl+0 makes it
opaque, even from the window underneath (a game: it does not get those keys meanwhile);
Ctrl+wheel sets it too, over a pinned Tessel and, with click-through on, from any window
(that window does not get the wheel while Ctrl is held). A pinned Tessel takes its place on
top again by itself when a window pushes it down (Alt+Tab to a game that keeps itself on
top), without taking the keyboard from that window; it stays under the screenshot tool and
other programs' menus.

**Settings → Accessories** holds all of this in one place, with the size of an opacity step,
whether those keys work from other windows, and which buttons the top bar shows.

## The mic's key

_Settings > Voice typing, `Ctrl+Shift+M` unless you choose another or none_

Turns the active pane's mic on or off. Turn on *Everywhere, games included* to use it from
another program or a game too, which then no longer gets that key; two short notes say
whether the mic opened or closed. In an agent's pane the mic can listen all the time and
send what you say when you pause, if a listening program of yours answers at
`127.0.0.1:48100` (Tessel does not come with one); without it the mic starts Windows voice
typing, as before.

## Try it in your browser

[tesselcode.com](https://tesselcode.com) runs Tessel's real interface in the page, built
from this code and rebuilt with every change, with scripted agents in place of real ones.
Click anything: nothing runs, and nothing leaves the page.

## Keyboard shortcuts

Press **F1** in the app for the full list.

| Shortcut                        | Action                            |
| ------------------------------- | --------------------------------- |
| `Ctrl+Shift+P`                  | Command palette                   |
| `Ctrl+Shift+T`                  | New terminal (default shell)      |
| `Ctrl+Shift+Space`              | Open a terminal or agent (picker) |
| `Ctrl+Shift+E` / `Ctrl+Shift+O` | Split right / split down          |
| `Ctrl+Shift+W`                  | Close pane                        |
| `Ctrl+Shift+R`                  | Restart pane                      |
| `Alt+Arrow`                     | Move focus between panes          |
| `Ctrl+Shift+F`                  | Find in terminal                  |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0`  | Bigger / smaller / reset text     |
| `Ctrl+Shift+N`                  | New workspace                     |
| `Ctrl+PageUp` / `Ctrl+PageDown` | Previous / next workspace         |
| `Ctrl+Shift+B`                  | Toggle Broadcast                  |
| `Ctrl+Shift+K`                  | Toggle Task Board                 |
| `Ctrl+Shift+X`                  | Toggle the file explorer          |
| ``Ctrl+` ``                     | Drop-down terminal                |
| `Ctrl+,`                        | Settings                          |
| `F1`                            | Keyboard shortcuts                |

## Updates

The installed app checks this repo's GitHub releases shortly after it starts,
then every few hours. A newer version downloads in the background, then an
**Update x.y.z** button appears in the toolbar (also under Settings →
Updates). **Restart and update** saves everything, installs silently and
reopens the app; each pane comes back where it was and agents resume their
conversations. Nothing installs until you click. Programs running in the
terminals do stop.

**Version and build**: the header shows the release version followed by a build
number, like `1.17.2.1692`. The version only changes with a release; the build
(the repository's number of commits, the commit on hover) goes up with every push
to GitHub, so you can tell which code is running.
