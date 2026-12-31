# Live Share

[← All the documentation](README.md)

Others join your Tessel from their own Tessel and see a project of yours live,
like VS Code Live Share.

**On this page:** [Share a project](#share-a-project) · [Guests watch until you let them do more](#guests-watch-until-you-let-them-do-more) · [Editing files](#editing-files) · [Your own Cloudflare tunnel](#your-own-cloudflare-tunnel)

- Guests see that project's panes, splits and sizes, and its terminals and
  agents live, but not their history. Switching to another project does not
  show it to them.
- Guests never see a repository's own folder, its config or its hooks: `.git`,
  or a bare repository kept in the project under any name, on this PC or an
  SSH host. They can't make one either.
- Guests **Join** from the same window by pasting the code. A code works for
  an hour; **New code** makes another.
- A share goes through a free Cloudflare tunnel (no account; Tessel downloads
  `cloudflared` the first time you share, checked against its published
  SHA-256), and everything is end-to-end encrypted, so the tunnel only
  carries ciphertext.
- With the **Usage** right, a guest also sees your plans, how much of each is
  used and when they reset, each in a panel of its own with Claude's share of
  the week by category; never your accounts, email addresses or what you paid.

## Share a project

Click **Share** (people icon in the toolbar), pick the project to share and send the invite code.
Each guest waits until you click **Allow**; both of you see the same six-digit code, so you
can check who it is. That request lists the projects you share, the invitation's ticked;
**Add a project** there shares one more of yours and ticks it for them. On their side, a
project shared with them joins the sidebar's list, even when they show only some projects,
and stays in it after a restart.

The Share window is one page, like a document's Share dialog: who asks to come in (always on
top), the projects you share and only those (**Add a project** opens a search over all your
projects, grouped by computer and SSH host), each with the names of the people who have
access to it and what they can do, the people with access, each with one access menu (View
only, Collaborate, Full control, Remove access), and the invitation (its code, Copy, what
people who join can do, how long it works).

A click on a person opens their page: the invitation code to send them (**New invitation
for…** makes one of their own: one use, a day), each project with **Has access** or **No
access** and who else sees it, rights, agents, Trust. Giving **Full control** is always
asked first, since it lets that person run commands on your PC. Other invitations and
Settings (the gear) are pages of their own.

## Guests watch until you let them do more

Guests **only watch** until you let them, one by one: **Type** in your terminals and agents
(they can then run any command on your PC as you), **Open** terminals and agents (they run
on your computer), **Close** panes (an agent or a busy terminal still asks you first).
Remove anyone or **Stop sharing** at any time.

## Editing files

With **Edit files**, a guest changes the project's files, except the ones that tell agents,
git or CI what to run (agents' settings and instructions, git hooks and their managers,
`.gitignore`, the config files of CI and deploy services such as `.github/`,
`.gitlab-ci.yml`, a `Jenkinsfile` or `netlify.toml`): those also need **Type**.

The code a pipeline runs (scripts, tests, `package.json`) is not protected: check a guest's
changes before you push them. While git can't read the project (it fails, or refuses the
folder: another owner, or a WSL or network drive missing from git's `safe.directory`),
guests change no file and see none of the files git could ignore.

## Your own Cloudflare tunnel

_Optional_

A share normally gets a new `trycloudflare.com` address from Cloudflare at each start, which
Cloudflare limits. With a tunnel of your own Cloudflare account (`cloudflared tunnel login`,
`create`, `route dns`), the share keeps one address of yours, such as `live.example.com`:
say it in `liveshare-own-tunnel.json` in Tessel's data folder (`hostname`, `tunnel`: its id,
`credentials`: its `.json` file). Without that file nothing changes.
