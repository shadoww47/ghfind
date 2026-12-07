<div align="center">

# 🐣 ghfind

**Discover GitHub repositories from your terminal or browser.**

A single-file Lua CLI for repository search, plus a static, no-build
website with discovery feeds, search, collections, comparisons, and more.

[![Lua](https://img.shields.io/badge/lua-5.1%2B-2C2D72?logo=lua&logoColor=white)](https://www.lua.org/)
[![License](https://img.shields.io/badge/license-MIT-3DA639.svg)](LICENSE)
[![Platforms](https://img.shields.io/badge/platform-Linux%20%7C%20macOS%20%7C%20Windows%20%7C%20Termux-4A90D9)]()
[![CLI dependency](https://img.shields.io/badge/CLI%20dependency-curl-orange)]()

[Open the website](https://shadoww47.github.io/ghfind/) ·
[Report a bug](https://github.com/shadoww47/ghfind/issues) ·
[Request a feature](https://github.com/shadoww47/ghfind/issues)

</div>

---

`ghfind` is two ways to explore GitHub:

- **CLI:** a single Lua script for interactive and one-shot repository
  searches. It stores settings and saved data in plain-text files.
- **Website:** a static JavaScript app that runs in a browser, with no build
  step or tracking. It can be hosted on GitHub Pages.



## Contents

- [CLI](#cli)
  - [Requirements](#requirements)
  - [Install](#install)
  - [Quick start](#quick-start)
  - [Interactive use](#interactive-use)
  - [Command-line use](#command-line-use)
  - [Authentication](#authentication)
  - [Configuration](#configuration)
- [Website](#website)
- [Development and tests](#development-and-tests)
- [Security](#security)
- [License](#license)

---

## CLI

### Requirements

- Lua 5.1 or later (Lua 5.4 recommended; LuaJIT is supported).
- `curl` for GitHub API requests.
- `git` is optional and is needed only for the interactive clone action.

### Install

Install Lua and curl with your platform's package manager. For example:

```bash
# Ubuntu / Debian
sudo apt install lua5.4 curl git

# macOS
brew install lua curl git

# Arch Linux
sudo pacman -S lua curl git

# Termux
pkg install lua54 curl git
```

On Windows 10 and later, curl is included. Install Lua and (if you want the
clone action) Git, for example:

```powershell
winget install DEVCOM.Lua
winget install Git.Git
```

Download and run the script:

```bash
curl -fsSL -o ghfind.lua https://raw.githubusercontent.com/shadoww47/ghfind/main/ghfind.lua
lua5.4 ghfind.lua
```

To install it as a command on Linux, macOS, or Termux:

```bash
mkdir -p "$HOME/bin"
mv ghfind.lua "$HOME/bin/ghfind"
chmod +x "$HOME/bin/ghfind"
```

Add `"$HOME/bin"` to your `PATH` if it is not already there. On Windows,
run the script with your Lua interpreter, for example `lua ghfind.lua`.

### Quick start

Run `lua5.4 ghfind.lua`, choose **1** to search, enter a query, and press
Enter. With no arguments, `ghfind` opens its interactive menu. Defaults are
applied automatically; saved settings are reused on later runs.

### Interactive use

The menu provides search, filters, presets, watch mode, favorites, history,
token management, settings, and help.

After a search, use these actions (`N` is a result number; `o`, `c`, and `r`
use the first result when no number is given):

| Key | Action |
|---|---|
| `o [N]` | Open a result in your default browser |
| `c [N]` | Clone a result with Git |
| `f [N]` | Add a result to favorites |
| `r [N]` | Read a result's README in the terminal |
| `N` | Show details for a result |
| `n` / `p` | Next / previous page |
| `s` | Save the query and filters as a preset |

Filters include language, sort order, minimum stars and forks, maximum age
since last push, license, topic, archived state, and page size (1–100).
GitHub search results are paginated; GitHub limits search pagination to the
first 1,000 matches.

Watch mode polls a query and displays new repositories. Its minimum interval
is 15 seconds. Seen results are saved locally by query. Optional notifications
use `notify-send` (Linux), `osascript` (macOS), or `termux-notification`
(Termux); notifications are skipped on Windows.

Presets save a query and its filters. Favorites and the 30 most recent
queries can be revisited from their menu screens.

### Command-line use

Passing arguments runs one search and exits instead of opening the menu:

```bash
lua5.4 ghfind.lua -l lua -s stars --min-stars 100 "tui file manager"
lua5.4 ghfind.lua --json -t neovim -n 20 "colorscheme"
lua5.4 ghfind.lua --plain --max-age 30 --license mit "static site"
lua5.4 ghfind.lua --seen --plain "lua http server"
lua5.4 ghfind.lua --readme folke/lazy.nvim
lua5.4 ghfind.lua --check-token
```

| Option | Meaning |
|---|---|
| `-l, --lang LANG` | Filter by language |
| `-s, --sort KEY` | Sort by `stars`, `forks`, `updated`, or `help-wanted-issues` |
| `--min-stars N`, `--min-forks N` | Set minimum counts |
| `--max-age DAYS` | Restrict to repositories pushed within this many days |
| `--license SPDX` | Filter by license key, such as `mit` |
| `-t, --topic TOPIC` | Filter by topic; repeat or comma-separate topics |
| `--no-archived`, `--archived-only` | Filter archived repositories |
| `-n, --limit N` | Results per page (1–100; default 5) |
| `-p, --page N` | Page number |
| `--json`, `--plain` | Emit JSON or tab-separated output |
| `--open` | Open the first displayed result |
| `--seen` | Display only results not already saved for this query |
| `--clear-seen` | Delete saved seen-result caches and exit |
| `--readme OWNER/REPO` | Print a repository README |
| `--check-token` | Check token validity and report scopes |
| `--recommend` | Print the recommended token setup |
| `--no-color` | Disable ANSI colors (`NO_COLOR` also works) |
| `-V, --version` | Print the version |
| `-h, --help` | Show command help |

Plain output is tab-separated: repository name, stars, language, pushed date,
and URL. JSON output contains query and pagination metadata plus an `items`
array. Exit codes: `0` for success, `1` for an error or no displayed results,
and `2` for invalid command usage. `--check-token` exits with `1` if it
finds a risky scope or cannot validate the token.

### Authentication

Authentication is optional. GitHub allows unauthenticated search, but its
search rate limit is lower. A token can increase the search limit. For
searching public repositories, use a token with no permissions/scopes; do
not grant access that the tool does not need.

Set `GITHUB_TOKEN` or save a token using the interactive token menu. The CLI
checks the environment variable first, then the token file. To create a
classic token, use [GitHub token settings](https://github.com/settings/tokens)
and leave all scope checkboxes unchecked. Treat tokens as secrets and never
paste a real token into a command, issue, or screenshot.

The CLI passes the token to curl via a temporary config file rather than a
command-line argument, and removes that file after the request. On Unix-like
systems it attempts to restrict the file's permissions. `--check-token`
reports classic-token scopes from GitHub's response header; fine-grained
tokens may not provide that header.

### Configuration

CLI state is stored under `~/.config/ghfind/` (or
`%USERPROFILE%\.config\ghfind\` on Windows). On Linux, macOS, and Termux,
`XDG_CONFIG_HOME` changes the parent directory.

| File | Contents |
|---|---|
| `config.txt` | Defaults and saved presets (`key=value`) |
| `token` | Optional GitHub token; protect this file as a secret |
| `history.txt` | Recent search queries |
| `favs.txt` | Favorite repository names and URLs |
| `seen_*.txt` | Repositories previously seen by watch mode or `--seen` |

Environment variables:

| Variable | Effect |
|---|---|
| `GITHUB_TOKEN` | Token used for API requests; takes precedence over the token file |
| `NO_COLOR` | Any set value disables CLI color output |
| `XDG_CONFIG_HOME` | Changes the CLI config parent on Linux, macOS, and Termux |

---

## Website

Visit the live site at **[shadoww47.github.io/ghfind](https://shadoww47.github.io/ghfind/)**.
It is a static site with ES modules and does not require a build step. Its
main areas include:

- Repository discovery feeds, personalized recommendations, trending and
  hidden-gem views.
- Search for repositories, people, code, issues, and pull requests, with
  filters, pagination, shareable URLs, and data exports.
- Repository and people pages, README viewing, file browsing, project
  insights, and release information.
- A browser-local library with collections, notes, alerts, and comparisons.
- Hall of fame, developer analyzer, tier lists, badges, and repo battles.
- Keyboard shortcuts, themes, optional sound, and an installable PWA.

Run the site locally from the repository root (ES modules need HTTP, not
`file://`):

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. GitHub Pages is enabled for this
repository; the live site is linked above.

**Privacy:** the website calls the GitHub API directly from your browser.
Its optional token is kept in `sessionStorage` unless you opt to remember it.
See [PRIVACY.md](PRIVACY.md) for details. Some optional features contact
other services only when you use them.

---

## Development and tests

Clone the correct repository and enter its directory:

```bash
git clone https://github.com/shadoww47/ghfind.git
cd ghfind
```

Run the CLI with `lua5.4 ghfind.lua`. The offline Lua smoke test uses a fake
curl executable and does not need a GitHub token:

```bash
bash tests/smoke.sh lua5.4
```

Check JavaScript module syntax and the service worker with Node.js:

```bash
for f in js/*.js; do node --input-type=module --check < "$f" || exit 1; done
node --check sw.js
```

An optional browser end-to-end test is available. It needs Playwright and a
local HTTP server:

```bash
python3 -m http.server 8765
# In another terminal:
node tests/web-e2e.cjs
```

CI runs the Lua smoke test with Lua 5.1, 5.3, 5.4, and LuaJIT, plus the
JavaScript syntax checks. Keep CLI changes compatible with Lua 5.1; avoid
syntax introduced in Lua 5.3 such as `//`, bitwise operators, and `utf8`.

Contributions and bug reports are welcome through
[GitHub Issues](https://github.com/shadoww47/ghfind/issues). For bug reports,
include your operating system, Lua version, exact command, complete output,
and whether `GITHUB_TOKEN` was set. Report security issues privately using
[GitHub's Security Advisory form](https://github.com/shadoww47/ghfind/security/advisories/new).

---

## Security

- Never commit a token. If exposed, revoke it immediately.
- Use only a token with the minimum permissions required; public repository
  search does not need repository write access.
- Protect the token file on shared machines.
- Review [SECURITY.md](SECURITY.md) and [PRIVACY.md](PRIVACY.md) for more
  information.

## License

MIT. See [LICENSE](LICENSE).

---

<div align="center">

<sub>Made with Lua and JavaScript. Maintained at
<a href="https://github.com/shadoww47/ghfind">shadoww47/ghfind</a>.</sub>

</div>
