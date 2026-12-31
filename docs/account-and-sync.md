# Tessel account, sync and backup

[← All the documentation](README.md)

The account is optional: Tessel works the same without one.

**On this page:** [Tessel account](#tessel-account) · [Counting installations](#counting-installations) · [Your settings everywhere](#your-settings-everywhere) · [Export and import of your settings](#export-and-import-of-your-settings) · [Importing a settings file is safe by default](#importing-a-settings-file-is-safe-by-default)

## Tessel account

_Settings → Tessel account_

An optional account. You log in on a web page in your own browser, with Google, GitHub or an
email address and a password, so no password passes through the app, and the browser then
asks to open Tessel, which shows who is signed in. You confirm your address by email, can
reset a forgotten password by email, get a link to change it, sign out or delete the
account; security changes are confirmed by email.

Tessel works the same without an account. It keeps your email address, name, password as a
hash and Google or GitHub ID on Tessel's server, never your mail, calendar or files.

## Counting installations

_Settings → About & updates_

Once a day the installed app sends Tessel's server a random number, its version and Windows
10 or 11, so its owner knows how many copies are in use. No name, account, project, file or
address is kept. Tessel says so before the first time; turned off, the number is erased here
and on the server. A development copy sends nothing.

## Your settings everywhere

_Settings → Tessel account_

Once you turn it on, how Tessel looks, your projects and their layout, SSH hosts and task
cards follow you to every computer you sign in on. They are encrypted on your computer
before they leave it, with a key made from a sync phrase you choose, or one Tessel suggests
(at least 12 characters; it refuses the most common patterns, which proves little, so
several unrelated words or the suggested one are best).

Tessel's server keeps the last 5 versions of a copy it cannot read. What it can see is when
a version was sent, how often that happens, and a rough size: each copy is padded to one of
a few large sizes. The name of the computer that sent it and the time it says are inside the
encryption. The phrase is asked once per computer, and again after you sign out; it never
leaves the computer. If you lose it, nobody can recover it, and starting over erases the
copies on the server.

In a copy, encrypted: how Tessel looks and how its panels are arranged, your projects with
their folders, your panes with the names you gave them and each agent's conversation id,
your SSH hosts' names and addresses, and your task cards' words. Never in a copy: sign-ins,
saved passwords, agents' environment variables, the command a pane runs (each computer uses
its own for that agent, so a key in a custom command stays on its computer), what a browser
pane shows (its address and title), what decides what agents may do (agent commands and
rules, Yolo, trusted guests and folders), teams, the broadcast switch, side browsers, a
host's proxy command, jump host and key file, and the activity history and task history. Any
other setting stays what each computer has: only a fixed list of appearance and panel
settings travels.

Your setup uploads a few minutes after it changes, and at quit if that is quick. If most of
it just vanished (a file is gone, most of your projects are not there any more), nothing
goes up: you are asked, and can send it, or look at the copy. Earlier copies lists the
versions the server keeps, and you can go back to one.

A newer copy from another computer is never applied by itself: you see which computer, when,
and what it holds next to what this computer has, then use it, which applies at the next
start of Tessel and restarts only if you ask, or keep this computer's, which replaces it. A
copy older than the one this computer last saw says so; a computer new to the account has
nothing to compare with, and shows you when it was made.

A copy that is out of shape in any way is refused whole. Nothing starts by itself on the
computer that gets a copy: an agent or a terminal waits until you click Wake it and a chat
until you write to it, and that first start asks before acting, whatever a Yolo setting or
your own arguments for that agent say, so you choose Yolo from its menu if you want it. Only
a terminal that was already running here carries on as it is.

An agent whose folder or program is not on this computer comes back as a plain terminal in
your home folder, and that stays between you and this computer: the other computers keep
their agent. Agents ask before trusting a folder that came with a copy, and a folder on a
network share is refused without ever being looked at. SSH hosts keep this computer's name,
proxy command, jump host, key file and `~/.ssh/config` alias, and hosts only on this
computer stay.

If a copy adds a host, changes where one you have connects, or moves a project or a pane to
another host, you see it all in one question, and none of it happens unless you agree. Task
cards from a copy tell agents that their words came from a copy.

Being offline or signed out changes nothing and shows no alert. What needs you stays on
screen until it is dealt with: the copy is gone from the server, it was replaced under
another phrase, a file cannot be read so uploads stopped. What the server says never turns
anything off here or drops your key: you choose. You can sync now or turn it off, and choose
to erase the copies on the server too; deleting your account erases them as well.

What this cannot do: a server can hold back newer copies, which no computer can notice.
Someone with a stolen session cannot read a copy, but can erase the kept versions with one
request, or push them out with five writes; your setup on each computer survives, what they
wrote is refused or asked about, and a lasting alert shows.

## Export and import of your settings

_Settings → General → Backup_

One file with your settings, projects and their layout, SSH hosts, the task board, Live
Share's settings and the activity history; you choose the parts. Sign-ins (Claude, Codex…),
saved passwords, cookies, keys and agents' environment variables are never in it: you sign
in again. What decides what agents may do (agent commands and rules, Yolo, including a
pane's own, the browser and account tools, workers, SSH proxy commands and host keys,
trusted guests and folders) is a separate part, restored only if you tick it: otherwise
those settings stay as they are on this computer.

An import is checked, then put in place when Tessel starts again (the replaced files are
kept in `import-backups`), so it can bring back a deleted data folder or move your setup to
another computer. Nothing starts by itself at that start: its agents and terminals wait
until you click Wake it, and an agent's first start asks before acting.

## Importing a settings file is safe by default

Unless you tick the security part, a file from elsewhere cannot choose what a pane starts
with. Commands this computer does not know, a Yolo pin, a conversation id that is not one,
folders on a network share and a host's proxy or jump host are all left out. A layout nested
absurdly deep is refused. An export no longer holds how panes were launched.
