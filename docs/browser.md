# The built-in browser

[← All the documentation](README.md)

A real browser in a pane or in the side panel: permissions, memory and saved passwords.

**On this page:** [Built-in browser](#built-in-browser) · [Site permissions, as in Chrome](#site-permissions-as-in-chrome) · [Memory, page by page](#memory-page-by-page) · [Saved passwords](#saved-passwords)

## Built-in browser

A real browser in a pane or in the side panel (drag a page between them), with a design mode
to pick an element and send feedback about it to an agent. **Import cookies** from Chrome,
Edge, Brave, Firefox… (your default browser first) to stay signed in to your sites. A site's
sign-in popup (Google, GitHub, Microsoft…) opens as a small window of its own and hands its
result back to the page, as in a browser, also in a page an agent opened or drives when the
click is yours.

While an agent uses a page, its tab above the panes shows a blinking robot in place of the
globe and a coloured line under it, and says which agent on hover; the page's own bar has
the agent's name and **Stop**.

A page prints only right after your own click (a page that prints by itself when it loads no
longer opens the print dialog); right-click > **Print…** prints any page.

## Site permissions, as in Chrome

A site that wants your microphone, camera, location, notifications, clipboard or MIDI
devices asks in its page: allow while visiting, only this time, or never. The button beside
the address shows what the site may use and changes it; it turns red while the site records
you, with **Stop**. Your answers are listed in Settings > Browser.

**Screen sharing** lets you pick a tab, a window or a whole screen, with its sound, each
time; a page that tries to go around that choice is stopped. An agent can never answer for
you, a page it drives asks again even on a site you allowed, and the agents' separate
session and Live Share guests' pages get none of it.

## Memory, page by page

The status bar's Resource Manager lists every browser page with the memory and CPU its
processes use, apart from Tessel's own (main, window, graphics). **Sleep all**, or the moon
on one page, ends the page's processes and gives their memory back: the page keeps its
address, its history and its sign-ins, and its pane shows **Wake** to load it again. Before a page
sleeps, and before Tessel restarts or quits, each page is told it is leaving and cookies are
written to disk, so sites stay signed in.

What was not saved in the page is lost. Pages playing sound or driven by an agent stay awake
when you sleep them all.

## Saved passwords

Import logins from your browsers into an encrypted, on-this-computer vault (never sent
through Live Share), then fill them on a private page. All profiles of every Chromium
browser are found — Chrome (and Beta/Dev/Canary), Edge, Brave, Vivaldi, Opera, Opera GX,
Chromium, Yandex, Arc — including Opera GX's `Default` layout, and Firefox and its relatives
(Developer Edition, Zen, LibreWolf, Waterfox, Floorp) by reading their
`logins.json`/`key4.db`.

Two cases cannot be read directly and are reported with the fix: Chrome/Edge 127+ entries
under **App-Bound Encryption** and Firefox profiles with a **Primary Password** — for both,
and for Safari, the dialog explains how to export a CSV and import that instead. **Import
from all browsers** reads every profile in one go and shows one result line per profile
(new, updated, already saved, skipped, what needs a CSV export); one failing profile does
not stop the others, and a login already saved is left as it is, its agent access included.

The saved list is one compact row per login, sorted by site, with an instant search over
sites and usernames ("12 of 73"), how many accounts agents may use, and a per-account agents
switch, Fill and Remove (asks first).
