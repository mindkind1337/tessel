# Rules for agents working in this repository

These apply to every agent that pushes to this repository, whichever tool it runs on.

## Keep the documentation current

Every push that adds, changes or removes something a user can see updates the
documentation in the same push, without being asked:

- Write it in English, on the matching page of `docs/` (`docs/README.md` lists them), in the
  section it belongs to. Say what the user can do, in a few short sentences.
- `README.md` stays short: introduction, download, first steps and one line per key feature.
  Change it only when one of those is no longer true, or for a new key feature.
- Building, testing and releasing go in `CONTRIBUTING.md`; how the code works goes in
  `docs/architecture.md`.
- Correct or remove any sentence the change makes false.
- A bug fix with nothing a user would read about needs no line.
- Say in your report that the documentation was updated.

## This repository is public: some code is not for it

These live in private repositories of their own, never here, not even in a branch or a
commit removed later (the history is public too):

- the website and its demo: `tessel-site`;
- accounts, installation counts and the admin panel: `tessel-server`;
- the Rust source of `tessel-host`: only its built programs (`resources/host`) and the app's
  client for it (`src/main/host`) are here.

No key, token or deploy secret either. `src/main/__tests__/publicRepo.spec.js` checks it.

## Keep the website current

`tesselcode.com` and its demo, which is the app's real interface, are built from this
repository's `main` by `tessel-site` (on the owner's PC: `C:\tessel-site`; its `AGENTS.md`
has the rules). After a push that touches the interface, or a release, run there:

```sh
npm run update
```

A push that makes a sentence of the home page or of the privacy page false corrects it there,
in English and French.

## Leave the release version alone

`version` in `package.json` belongs to releases. Do not change it for a normal
fix or feature: only change it when the user asks for a release.

Tessel's header shows a build number after the version, like `1.17.2.1692`,
which comes from git and goes up by itself with every commit. After each push,
give the user the build so they know which code is running:

```sh
git rev-list --count HEAD      # the number after the version
git rev-parse --short=7 HEAD   # the commit
```

Report it as `b1692 (8e8df0d)`.
