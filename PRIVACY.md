# privacy

i don't collect anything. there's no analytics, no tracking, no
server, no account, no email signup. i don't know who you are and
i have no way to find out.

## the cli

everything lives in one folder on your disk: `~/.config/ghfind/`
(or `$XDG_CONFIG_HOME/ghfind/`, or `%USERPROFILE%\.config\ghfind\`
on windows). inside: your settings and presets, search history,
favorites, and the "seen" lists used by watch mode and `--seen`.
it's all plain text. it never leaves your machine.

wipe it with `--clear-seen` (seen lists only), the menu's settings
and history screens, or just `rm -rf ~/.config/ghfind`.

your github token, if you set one, lives where you put it: in
`GITHUB_TOKEN` or in `~/.config/ghfind/token`. that's your file,
your permissions, your problem. put `chmod 600` on it.

the script talks to `api.github.com` and nothing else. no other
server, no proxy, no middleman. whatever github does with the
requests is between you and github, not me.

## the website

the site keeps these in your browser (`localStorage` on the site's origin):

- your library: saved repos, collections, tags and notes
- search history and your "ask me" taste profile
- alert watches and the repos they have already seen
- theme, layout and other settings
- your game progress (XP, streak, badges, quest counters), tier lists, read-later queue and, if you set it, your GitHub username for the dashboard

if you paste a token it goes in `sessionStorage` (gone when the tab closes)
unless you tick "remember", which uses `localStorage`.

wipe everything: settings → "erase everything", or devtools → application →
clear storage.

there are **no third-party scripts and no web fonts**. requests go from your
browser to `api.github.com`. three optional buttons contact other hosts, only
when you press them:

- "load Hacker News stories" → `hn.algolia.com`
- "play demo" → `youtube-nocookie.com`
- "toggle live preview" in the badge maker → `img.shields.io`

share-card images (repo, developer, tier list) are drawn locally on a canvas and saved by your browser. nothing is uploaded.

the app can be installed (PWA). its service worker only caches the site's own
files so it works offline. it never caches GitHub API responses.

## what i don't do

- no cookies
- no analytics
- no error reporting
- no crash reporting
- no "product improvements"
- no fingerprinting
- no tracking pixels
- no ads
- no signing you up for anything
- no sharing with anyone because there's nothing to share

## changes

if this changes, the git history shows every edit. it's a static
site and a single lua file, you can diff it yourself.

## contact

open an issue on the repo if you have a question about any of
this. i'll answer.
