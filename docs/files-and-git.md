# Files, editor and git

[← All the documentation](README.md)

The file explorer, the editor, Source Control and GitHub.

**On this page:** [Files, editor and Source Control](#files-editor-and-source-control) · [New issues and pull requests are said](#new-issues-and-pull-requests-are-said) · [Drag and drop in the file explorer](#drag-and-drop-in-the-file-explorer) · [Files the editor shows in their own view](#files-the-editor-shows-in-their-own-view) · [HTML preview like a real website](#html-preview-like-a-real-website) · [Folders that come from elsewhere](#folders-that-come-from-elsewhere)

## Files, editor and Source Control

A compact file explorer like VS Code's (compact folders, indent guides, only visible rows
drawn), an editor pane, and a Source Control panel (changes by folder, stage per file,
commit, commits graph with times, create a pull request, send failing checks or review
comments to an agent). The GitHub dialog (issues and pull requests) also works for a project
folder that is not a Git clone, such as an installed app: it asks once which repository to
show (`owner/name` or its URL), checks it with gh, remembers it for that folder, and a
**Change repository** link in its header picks another.

## New issues and pull requests are said

When someone else opens one in any repository of your GitHub account (its project open or
not, on this computer or an SSH host), or in an open project you maintain, the toolbar's
Issues button counts it, its menu lists it (a click opens it) and a notification says so
once. Tessel looks every 3 minutes, and at once when you open that menu, with the GitHub CLI
(`gh`); signed out of GitHub, the bar at the bottom says so and signs you in. Settings >
Notifications turns it off.

## Drag and drop in the file explorer

Drag a file or folder onto another folder to move it there (the folder lights up; a closed
folder opens when held under the pointer). Drop files or folders from Windows onto a folder
to copy them in (up to 20,000 files or 20 GB a drop), or to send them to the host in an SSH
project (up to 50 MB a file, 5,000 files or 1 GB a drop). Nothing already there is replaced,
links and junctions are not followed, and nothing goes into or out of a folder that is a
link to another place (such as a linked `node_modules`).

Dragging a row onto a terminal still types its path. Drag a file out of the window onto the
desktop or a folder to download it there, one file at a time: any size for a local file, up
to 50 MB from an SSH host, up to 8 MB from a Live Share host; for a folder, use
**Download…**. Windows gets it from an address made for that one file, on this computer
only, given up when the drag ends without a drop and gone after 2 minutes at most.

**Download…** in the right-click menu works for every file and folder, on this computer (a
copy) and on SSH hosts: a file is saved where you choose, a folder is copied into the folder
you choose (`name (2)` when the name is taken), with its progress shown under the header. A
Live Share project offers file downloads only.

## Files the editor shows in their own view

_Read-only, on this computer and on SSH hosts, up to 30 MB_

- **PDF** in an editor tab (pages drawn as they come into view, zoom);
- **Excel and OpenDocument sheets** (`.xlsx`, `.xlsm`, `.ods`): sheets as tabs,
  tables with column letters;
- **Word and OpenDocument text** (`.docx`, `.odt`): headings, lists, tables,
  links; **PowerPoint and OpenDocument slides** (`.pptx`, `.odp`): the text of
  each slide;
- **audio and video** in Chromium's player;
- Markdown, Mermaid diagrams, CSV/TSV tables, JSON and images, as before.

## HTML preview like a real website

The project's folder is served on this computer (for an SSH project, its files are read on
the host), so a page's CSS, images and fonts load by their paths. As with VS Code's
Workspace Trust, one question per folder decides whether its scripts run; without trust the
page shows without them. A link to another site is held back until you click.

Trust is specific to the served folder, including case-sensitive SSH paths; changing the
served root checks trust again. Static HTML and Markdown previews do not automatically
contact Windows network shares; a document opened on a share can load images from that same
share. Raw HTML inside Markdown cannot load external media or use inline styles to fetch
resources.

## Folders that come from elsewhere

A folder copied from someone else can carry git settings that run programs. Tessel asks
once before it lets git run them, and keeps them off until you say yes, in the Files and
Changes panels as in the review of a task. If it cannot read a project's git settings, it
runs no git there and says so. In a project that holds other repositories (submodules), a
submodule at another commit shows as changed; unsaved changes inside it do not: open that
folder as a project to see them.
