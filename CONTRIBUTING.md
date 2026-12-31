# Contributing to Tessel

Bug reports, ideas and pull requests are welcome.

- **Report a problem or suggest something**: open an
  [issue](https://github.com/mindkind1337/tessel/issues). For a bug, say your Tessel version (in
  the header), what you did and what happened.
- **Change the code**: fork the repository, work on a branch, and open a pull request against
  `main`.

[How Tessel works](docs/architecture.md) explains the parts of the code.

## Build from source

For developing Tessel. Requires Node.js 22+ on Windows.

```sh
npm install
npm run dev          # the development version (hot reload)
npm run dev:hidden   # the same, in the background with no console window
npm test             # the unit tests
```

If Electron's download was skipped during `npm install`, `npm run dev` fetches
it by itself before starting.

To build your own installer:

```sh
npm install
npm run dist     # writes dist/Tessel-Setup-<version>.exe
```

The installer is not code-signed, so Windows SmartScreen may warn the first
time; choose **More info → Run anyway**. `npm run dist:dir` builds an unpacked
copy in `dist/win-unpacked/` without the installer.

Saved workspaces, settings and tasks live in `%APPDATA%\tessel` for the
installed app and `%APPDATA%\tessel-dev` for the dev build, so one of each can
be open at the same time. The dev build shows a yellow icon and "(dev)".

## Before you open a pull request

- `npm test` and `npm run build` pass. Add a test for what you fix or add.
- Say in the pull request what changed, why, what you tried, and what you did not.
- Text a user sees goes through `t('key', 'English text')`, with its French in
  `src/renderer/src/i18n/locales/fr/`.
- A change a user can see updates the matching page in [docs/](docs/README.md).
- Leave `version` in `package.json` alone: it changes only with a release.
- No key, token or password in the code.

Using an AI agent? [AGENTS.md](AGENTS.md) has the rules it must follow here.

## Updating a development copy

A Tessel started with `npm run dev` checks GitHub every 30 minutes (`git fetch` of the
branch it follows) and, when there are newer builds, shows a yellow `↑ b1700` next to the
version. It lists them and brings them in with a fast-forward; changes of your own that are
not committed are left as they are, and stop the update only when they touch a file the new
builds change too (it names them and gives you the command). It says whether to restart
(main process changed).

`npm run dev` installs the packages the code needs by itself when they are missing or out of
date, without changing `package-lock.json`. An installed Tessel keeps its own updater: it
downloads each release and asks you to restart.

## Restarting after a change

A development Tessel does not restart by itself when the code of its background part
changes (`src/main`, `src/preload`, `launch.mjs`): that would cut sessions every time an agent
merged into the folder. The window still reloads by itself for the interface. When the
background code changed since Tessel started, a yellow **↻ restart** button next to the
version lists the files and says to restart when it suits you; your terminals and agents
keep running.

`TESSEL_WATCH=1 npm run dev` brings the automatic restart back. **Restart now**, in that
window (and after an update), starts the new Tessel in the background and closes this one
without stopping the terminal host: terminals, SSH sessions and agents keep running and the
new window reattaches to them; editor files are asked about first.

## Publishing a release

1. Bump `version` in `package.json`.
2. `npm run dist` (from a clean checkout with its own `npm ci`).
3. Create a GitHub release tagged `vX.Y.Z` and upload **all three** files from
   `dist/`: `Tessel-Setup-X.Y.Z.exe`, its `.blockmap`, and `latest.yml` (the
   app reads `latest.yml` to find the new version).
