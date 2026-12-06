<div align="center">

# 🐣ghfind

**Search and discover GitHub repositories, in your terminal and in your browser.**

Pure Lua CLI, single file, no dependencies beyond `curl`.
Plus a no-build, no-tracking, game-style website: XP, levels, quests, badges, a discovery feed, repo battles and more.

[![Lua](https://img.shields.io/badge/lua-5.1%2B-2C2D72?logo=lua&logoColor=white)](https://www.lua.org/)
[![License](https://img.shields.io/badge/license-MIT-3DA639.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20macOS%20%7C%20Windows%20%7C%20Termux-4A90D9)]()
[![Dependencies](https://img.shields.io/badge/dependencies-curl%20only-orange)]()
[![Status](https://img.shields.io/badge/status-stable-brightgreen)]()

[Report Bug](https://github.com/7helix/ghfind/issues) · [Request Feature](https://github.com/7helix/ghfind/issues)

</div>

---

`ghfind` searches GitHub from the command line and returns results in a
clean, color-coded list. It is designed for developers who want fast
repository discovery without leaving the terminal, and for scripts that
need structured search output.

There is no installer, no package manager, and no runtime environment to
configure. The entire program is a single Lua script that reads and writes
plain text files.

```
$ lua5.4 ghfind.lua

  ghfind  repo searcher

  1  search
  2  filters
  3  presets
  4  watch
  5  favorites
  6  history
  7  token
  8  settings
  9  help
  c  clear screen
  0  exit

  >
```

---

## Contents

- [Why ghfind](#why-ghfind)
- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Usage](#usage)
  - [Search](#search)
  - [Filters](#filters)
  - [Presets](#presets)
  - [Watch mode](#watch-mode)
  - [Favorites and history](#favorites-and-history)
  - [Settings](#settings)
- [Authentication](#authentication)
- [Configuration files](#configuration-files)
- [Environment variables](#environment-variables)
- [Cross-platform support](#cross-platform-support)
- [Website](#website)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)
- [Acknowledgements](#acknowledgements)

---

## Why ghfind

Most GitHub search tools fall into one of two categories. Either they are
web interfaces that require a browser and a mouse, or they are heavyweight
CLI tools with dozens of dependencies and a configuration language of
their own.

`ghfind` takes a third approach. It is a single Lua file that does one
thing: search GitHub and display the results. It stores its state as plain
text. It uses the tools already present on most systems. It runs equally
well on a laptop, a server, and an Android phone.

If you need something with more features, the GitHub CLI (`gh`) is
excellent and probably what you want. If you need something you can read
end-to-end in a coffee break, modify in five minutes, and carry in your
dotfiles, `ghfind` is designed for that.

---

## Features

| Feature | Description |
|---|---|
| **Interactive menu** | All operations behind numbered options. No flags to memorize. |
| **Structured search** | Filter by language, stars, forks, license, topic, archived state and last-push date. Sort by stars, forks, or recency. |
| **Pagination** | Page through results with `n` / `p` (GitHub serves the first 1000 hits). |
| **README viewer** | Read a repo's README in the terminal without leaving the tool. |
| **Scripting mode** | One-shot flags with `--json` and `--plain` output, stable exit codes. |
| **Presets** | Save a query with its filters and recall it with a single keystroke. |
| **Watch mode** | Poll a query on an interval. Only new repositories are displayed. |
| **Desktop notifications** | Optional system notifications on Linux and macOS when watch mode finds results. |
| **Favorites** | Bookmark repositories from search results and revisit them. |
| **Search history** | The last 30 queries are stored. Any of them can be rerun. |
| **Token management** | Paste, validate, and audit a GitHub token from inside the tool. The token never appears on a command line. |
| **Scope auditing** | Warns if a token has more permissions than necessary (`--check-token`). |
| **Zero dependencies** | The JSON parser is included. Only `curl` is required at runtime. |
| **Cross-platform** | Linux, macOS, Windows, and Termux from the same file. |

---

## Requirements

| Component | Minimum version | Notes |
|---|---|---|
| Lua | 5.1 | 5.4 recommended. LuaJIT works too |
| curl | any recent | Bundled with Windows 10+ |
| git | any | Optional, required only for the clone action |

---

## Installation

### Package managers

**Ubuntu / Debian**

```bash
sudo apt install lua5.4 curl git
```

**macOS**

```bash
brew install lua curl git
```

**Arch Linux**

```bash
sudo pacman -S lua curl git
```

**Termux**

```bash
pkg install lua54 curl git
```

**Windows**

```powershell
winget install DEVCOM.Lua
winget install Git.Git
```

`curl` is already included with Windows 10 and later. On Termux, install
`termux-api` if you want browser opening and notifications.

### Download the script

```bash
curl -sSL -o ghfind.lua https://raw.githubusercontent.com/7helix/ghfind/main/ghfind.lua
```

### Optional: install as a global command

Linux, macOS, Termux:

```bash
mkdir -p ~/bin
mv ghfind.lua ~/bin/ghfind
chmod +x ~/bin/ghfind
echo 'export PATH="$HOME/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc
```

Then run:

```bash
ghfind
```

---

## Quick start

```bash
lua5.4 ghfind.lua
```

Enter `1` to search. Type a query. Press Enter.

The first time you run `ghfind`, no configuration exists. Defaults are
applied automatically. Everything you change is saved and reused on the
next run.

---

## Usage

### Search

Menu option **1**. Enter a natural-language query. Results show the
repository name, description, primary language, star and fork counts,
last update date, and URL.

After a search, these commands are available. `N` is the result number;
leave it out and `o`, `c` and `r` use the top result.

| Key | Action |
|---|---|
| `o [N]` | Open a result in the default browser |
| `c [N]` | `git clone` a result into the current directory (or a directory you specify) |
| `f [N]` | Save a result to favorites (duplicates are ignored) |
| `r [N]` | Read the result's README in the terminal |
| `N` | Show full details for result `N` |
| `n` / `p` | Next / previous page |
| `s` | Save the query and current filters as a named preset |

### Filters

Menu option **2**. Filters persist across searches until changed.

| Filter | Accepted values |
|---|---|
| Language | Any language recognized by GitHub (`lua`, `rust`, `python`, `go`, ...) |
| Sort | `stars`, `forks`, or `updated` |
| Minimum stars | Integer. Repositories below this threshold are excluded. |
| Maximum age | Days since last push. Repositories older than this are excluded. |
| Minimum forks | Integer. |
| License | SPDX key such as `mit`, `apache-2.0`, `gpl-3.0`. |
| Topic | One or more topics, comma separated. |
| Archived | Hide archived repositories, show only archived, or both. |
| Limit | Results per page, 1-100. Default `5`. |

### Presets

Menu option **3**. Presets capture a query together with every active
filter at the time of saving.

- Press `r` to run a preset.
- Press `d` to delete it.

Presets are stored in the configuration file and survive upgrades.

### Watch mode

Menu option **4**. Runs a search on an interval and displays only
repositories not previously seen.

```
4  watch
   query > neovim plugin
   every how many seconds? > 300
   max passes (blank=forever) >
   desktop notifications? [y/N] > y
```

Every new repository from a pass is shown. Progress is tracked per query in
`~/.config/ghfind/seen_<query>.txt`, so restarting the tool does not repeat
previous results. The minimum interval is 15 seconds, and a rate-limit
response makes the loop wait at least a minute.

Notifications use `notify-send` on Linux, `osascript` on macOS and
`termux-notification` on Termux. They are silently skipped on Windows.

### Favorites and history

Menu options **5** and **6**.

Favorites list saved repositories with the option to open or delete any
entry. History lists the last 30 queries with the option to rerun or
clear.

### Settings

Menu option **8**.

| Setting | Description |
|---|---|
| Default limit | Result count used when `ghfind` starts |
| Default language | Language filter applied when `ghfind` starts |
| Default sort | Sort applied when `ghfind` starts |
| Notifications | Default answer for desktop notifications in watch mode |
| Auto-open | Open the top result automatically after each search |
| Clear seen cache | Delete all watch-mode progress files |
| Reset settings | Return every option to its default. Presets are kept. |

### Scripting

Pass a query (or any flag) and `ghfind` runs once and exits instead of
showing the menu.

```bash
ghfind -l lua -s stars --min-stars 100 "tui file manager"
ghfind --json -t neovim -n 20 "colorscheme" | jq -r '.items[].full_name'
ghfind --plain --max-age 30 --license mit "static site" | cut -f1,2
ghfind --seen --plain "lua http server"      # only repos not shown before
ghfind --readme folke/lazy.nvim | less
ghfind --check-token
```

| Flag | Meaning |
|---|---|
| `-l, --lang` | Language |
| `-s, --sort` | `stars`, `forks`, `updated`, `help-wanted-issues` |
| `--min-stars`, `--min-forks` | Minimums |
| `--max-age DAYS` | Pushed within the last DAYS days |
| `--license SPDX` | License key |
| `-t, --topic` | Topic. Repeat or comma separate |
| `--no-archived`, `--archived-only` | Archived filter |
| `-n, --limit`, `-p, --page` | Page size (1-100) and page number |
| `--json`, `--plain` | Output format. Plain is tab separated: name, stars, language, pushed, url |
| `--open` | Open the top result |
| `--seen`, `--clear-seen` | Show only unseen repos for the query / delete seen caches |
| `--readme OWNER/REPO` | Print a README |
| `--check-token`, `--recommend` | Audit the token / show the safe token recipe |
| `--no-color`, `-V`, `-h` | Plain output, version, help |

Exit codes: `0` success, `1` error or no results, `2` bad usage. `--check-token`
exits `1` when it finds an over-privileged scope.

---

## Authentication

`ghfind` works without authentication. Unauthenticated requests to
GitHub's search API are limited to **10 requests per minute**.

Providing a personal access token raises the limit to **30 requests per
minute**. A token with **no scopes selected** is sufficient — `ghfind`
only reads public data.

### Creating a token

1. Open https://github.com/settings/tokens
2. Select **Generate new token (classic)**
3. Name it, for example `ghfind`
4. Leave **every scope checkbox unchecked**
5. Click **Generate token**
6. Copy the value. It is shown only once.

### Providing the token

**Through the menu**

```
7  token
   1  paste token
```

**Through a file**

```bash
mkdir -p ~/.config/ghfind
echo 'ghp_xxxxxxxxxxxx' > ~/.config/ghfind/token
chmod 600 ~/.config/ghfind/token
```

**Through the environment**

```bash
export GITHUB_TOKEN=ghp_xxxxxxxxxxxx
```

Precedence order, from highest to lowest: environment variable, then
token file.

### Auditing the token

```
7  token
   2  check token
```

This reads the `X-OAuth-Scopes` response header from GitHub and reports
every scope granted to the token. These indicate an over-privileged token
that should be revoked: `repo`, `user`, `gist`, `security_events`,
`delete_repo`, `workflow`, and anything starting with `admin:` or `write:`.
Fine-grained tokens send no scope header and are reported as such.

`ghfind` passes the token to curl through a private temporary config file
(mode 600), so it never shows up in `ps` output.

---

## Configuration files

All state lives in a single directory. Plain text only.

```
~/.config/ghfind/
├── token            GitHub personal access token (mode 600)
├── config.txt       Defaults and presets, key=value format
├── history.txt      Last 30 queries, oldest first
├── favs.txt         Favorite repositories, name<TAB>url
└── seen_*.txt       Watch mode / --seen progress, one file per query
```

On Windows the directory is `%USERPROFILE%\.config\ghfind\`. The contents
are identical.

### `config.txt`

```
default_limit=5
default_lang=lua
notify=off
auto_open=off
preset_my_lua_tui_q=tui file manager
preset_my_lua_tui_lang=lua
preset_my_lua_tui_sort=stars
preset_my_lua_tui_topic=tui
preset_my_lua_tui_license=mit
```

Every line is `key=value`. Empty lines and lines beginning with `#` are
ignored. The file is re-read on every screen, so hand edits apply immediately. Saving
from the tool rewrites the file sorted by key and drops comments.

### `favs.txt`

```
folke/tokyonight.nvim	https://github.com/folke/tokyonight.nvim
catppuccin/nvim	https://github.com/catppuccin/nvim
```

Name and URL separated by a tab character.

---

## Environment variables

| Variable | Description |
|---|---|
| `GITHUB_TOKEN` | A GitHub personal access token. Overrides the token file. |
| `NO_COLOR` | When set to any value, disables ANSI color output. |
| `XDG_CONFIG_HOME` | Moves the config directory to `$XDG_CONFIG_HOME/ghfind` (Linux, macOS, Termux). |

---

## Cross-platform support

`ghfind` detects the host platform at startup and selects the appropriate
commands. No separate builds are required.

| Operation | Linux, macOS, Termux | Windows |
|---|---|---|
| Path separator | `/` | `\` |
| Config directory | `~/.config/ghfind/` | `%USERPROFILE%\.config\ghfind\` |
| Clear screen | `clear` | `cls` |
| Sleep | `sleep` | `ping -n` |
| Platform detection | `uname -s`, `TERMUX_VERSION` | Path separator |
| Notifications | `notify-send`, `osascript`, `termux-notification` | Not supported |
| Open URL | `xdg-open`, `open`, `termux-open-url` | `rundll32 url.dll` |
| File permissions | `chmod 600` | NTFS permissions |

Windows users on shared machines should protect the token file using
NTFS permissions. The `chmod` call in the script is a no-op on Windows
and produces no error.

---

## Website

The repository also contains a static website (no build step, no tracking, no
third-party scripts or fonts). Host it on GitHub Pages or open it from any
static server.

| Area | What it does |
|---|---|
| **Discover** | A full-screen, vertical, swipe-style feed of repositories. Tabs for *For you*, *Trending*, *Hidden gems* and *Random*. Double-tap or press `s` to save. Each card loads its README teaser and any YouTube demo it finds (click to play, loaded from `youtube-nocookie.com` only on click). |
| **Ask me** | A four-question quiz that builds a taste profile (interests, languages, goal, mood) used for the *For you* feed. Stored only in your browser. |
| **Search** | Four modes: repositories, people and organizations, code, issues and pull requests. Adaptive filters, pagination, shareable URLs, CSV/Markdown/JSON export, list or grid. |
| **Trending** | Brand-new repos gaining stars fastest, or active favorites, by day / week / month / quarter and language. |
| **No. 1 (Hall of Fame)** | The number one repository in every language (all-time, this year, rising 30 days) with a top ten per language, plus the most followed developers. |
| **Repository page** | README with demo videos, health score with a checklist, file browser with branch picker and syntax-coloured preview, issues and pull requests with inline comments, commits, releases with downloads, and insights: star history, commit activity, languages and contributors. |
| **People pages** | Profile, languages across repositories, top repos, organizations or public members. |
| **Library** | Collections, tags and private notes for saved repos. Export CSV / Markdown / JSON backup, import, and share a list as a link. |
| **Alerts** | Watch a search and get notified (toast, title badge, optional browser notification) when new repositories match. Runs while the tab is open. |
| **Compare** | Two to four repositories side by side, copy as a Markdown table. |
| **Badges** | Build shields.io badge code (Markdown, HTML, reStructuredText) for any repo. |
| **Command palette** | `Ctrl/Cmd+K`. Plus keyboard shortcuts: `/` search, `g d/s/t/h/l/a` navigate, `j/k` move, `f` save, `x` select, `?` help. |
| **Game layer** | XP for everything you do, levels with titles (Rookie to Legend), a daily streak, 28 badges with rarities, three daily and two weekly quests, and live leaderboards. HUD in the header, trophy room at `#/quests`. Everything is computed and stored in your browser. |
| **Rarity cards** | Every repo gets a rarity from its stars (Common to Legendary) with matching frames, and can be exported as a trading-card PNG. |
| **Repo Arena** | Two repos fight on POWER, REACH, SPEED, DEFENSE and STAMINA with fighting-game bars, K.O. and a shareable link. |
| **Tier lists** | Drag repos into S to D rows (or use keys S A B C D), keep several lists, export a PNG or share a link. |
| **Dev analyzer** | Public profile to RPG sheet: radar chart, class, rarity, 14-week activity heatmap, streaks, languages, duel mode and a share-card PNG. |
| **Awesome lists** | Find curated lists and browse any of them section by section with filter, peek, save and explored tracking. |
| **Reader** | Swipe README summaries (TL;DR, outline, install snippet): right to save, down for read later, left to skip. |
| **Dashboard** | Your public repos needing attention, release feed for saved and starred repos, issue radar and library star growth. |
| **Byte, sound and music** | A pixel mascot that reacts to level-ups, optional sound effects and a chiptune loop (both off by default). |
| **Themes and PWA** | Eleven palettes (several unlock as you level up) plus an accent picker, animations that respect *reduce motion*, installable offline app. |

**Run locally** (ES modules need http, not `file://`):

```bash
python3 -m http.server 8000   # then open http://localhost:8000
# open http://localhost:8000
```

**Deploy:** push to GitHub and enable *Pages* for the `main` branch root.

**Privacy and limits.** Requests go from your browser straight to
`api.github.com`. Anonymous use is limited to 60 core and 10 search requests
per hour/minute; a classic token with **zero scopes** (Settings) raises that
and unlocks code search. The token stays in `sessionStorage` unless you tick
*Remember*. Three optional buttons contact other hosts only when pressed:
Hacker News mentions (`hn.algolia.com`), demo videos (`youtube-nocookie.com`)
and badge previews (`img.shields.io`). Instagram and X do not offer public
embeds, so ghfind links out to their searches instead of loading their
scripts.

---

## Roadmap

Planned for future releases. Order is approximate.

- [x] JSON output for scripting (`--json`)
- [x] Non-interactive mode with command-line flags
- [x] Additional search fields (topics, license, forks, archived)
- [x] Pagination and README viewer
- [x] Website: discovery feed, hall of fame, collections, alerts, charts, PWA
- [ ] Self-update command
- [ ] Support for GitHub Enterprise API endpoints
- [ ] Optional shell completion scripts

Suggestions are welcome through
[GitHub Issues](https://github.com/7helix/ghfind/issues).

---

## Contributing

Contributions are welcome. The project follows a small set of rules to
keep it useful.

### Constraints

- **Single file.** The entire program is one `.lua` file. No modules, no
  build step, no code generation.
- **No new dependencies.** `curl` is the only external tool. If a library
  is needed, it is written inline.
- **Cross-platform.** Every change must work on Linux, macOS, Windows,
  and Termux.
- **Backwards compatible.** Existing menu options, key bindings, and file
  formats should not change without a strong reason.
- **Readable.** Lines under 80 characters. Meaningful variable names in
  new code. Comments where behavior is not obvious.

### Development setup

```bash
git clone https://github.com/7helix/ghfind.git
cd ghfind
lua5.4 ghfind.lua
```

No other setup is required.

### Before opening a pull request

```bash
bash tests/smoke.sh lua5.4     # offline, uses a fake curl
for f in js/*.js; do node --input-type=module --check < $f; done   # web syntax
node tests/web-e2e.cjs         # optional browser test (needs playwright)
```

The smoke test must pass on Lua 5.1, 5.3, 5.4 and LuaJIT. CI runs all four.
Avoid 5.3-only syntax (`//`, `&`, `>>`, `utf8`).

### Reporting bugs

Open an issue at
[github.com/7helix/ghfind/issues](https://github.com/7helix/ghfind/issues).
Include:

- Operating system and Lua version (`lua5.4 -v`)
- The exact command you ran
- Full output, including any error message
- Whether `GITHUB_TOKEN` was set

### Suggesting features

Describe the use case before the implementation. "I want to do X but
ghfind makes it hard" is more useful than "add flag Y".

---

## Security

- **Never commit a token.** `.gitignore` covers the common locations.
- **Never paste a token in a screenshot or a chat.** If you do, revoke
  it immediately at https://github.com/settings/tokens.
- **Use the minimum scope.** For `ghfind`, that means no scopes at all.
- **Report security issues privately.** Use the GitHub Security Advisory
  form at https://github.com/7helix/ghfind/security/advisories/new
  instead of opening a public issue.

---

## License

MIT. See [LICENSE](LICENSE).

You are free to use, modify, and redistribute this software, including
for commercial purposes. Attribution is appreciated but not required.

---

## Acknowledgements

- [Lua](https://www.lua.org/) — the language
- [GitHub REST API](https://docs.github.com/en/rest) — the data source
- Everyone who has filed an issue or opened a pull request

---

<div align="center">

<sub>Made with Lua. Maintained at <a href="https://github.com/7helix/ghfind">7helix/ghfind</a>.</sub>

</div>
