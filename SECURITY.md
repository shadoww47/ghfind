# security

## versions

only `main` is supported. no releases, no backports, no LTS. fix
lands on main, you `git pull`, done.

## found a bug?

please don't open a public issue if it's a security thing. use
github's private advisory thing:

https://github.com/7helix/ghfind/security/advisories/new

or open a blank issue saying "security, need contact" and i'll
reply with an email. don't put the details in the issue itself.

tell me:

- what's broken
- how to make it happen
- what you expected
- what you think the damage is
- if you want credit when it's fixed

i'll get back to you in a few days. this is a hobby project, be
cool about it.

## not my problem

- github's api having issues → tell github
- github pages going down → tell github
- google fonts → tell google
- your `curl` being compromised → reinstall your system
- someone reading your token because you pasted it in a screenshot
  → revoke it now at https://github.com/settings/tokens
- rate limits → those are github's, not mine
- anything that needs physical access to your box

## how this thing actually trusts stuff

**your token** is a bearer credential. anyone who reads it can act
as it. put it in `~/.config/ghfind/token` with `chmod 600`. never
commit it. never paste it anywhere public. if you leak it, revoke
it immediately. that's the only real fix.

**the token never goes on the curl command line.** the cli hands it
to curl through a short-lived `curl-auth.tmp` file (mode 600) in the
config directory and deletes it right after the request. that keeps
it out of `ps` output. if you kill the tool mid-request that file
can stay behind; it holds the same secret as your token file, so
it has the same permissions.

**api data is untrusted.** repo names must look like `owner/repo`
before they get anywhere near a shell, and control characters
(terminal escape codes) are stripped from descriptions, topics and
readmes before printing. the web page escapes everything and only
links `http(s)` urls in readmes.

**the seen cache** is just a file. if something else on your
system can write to `~/.config/ghfind/`, it could inject fake
entries. cosmetic, not dangerous, but worth knowing.

**the website** keeps your token in `sessionStorage` by default (opt-in
"remember" uses `localStorage`). it only ever goes to `api.github.com`. a
content-security-policy limits scripts to the site itself and connections to
`api.github.com` and `hn.algolia.com`. README markdown is rendered by a small
DOM-building renderer: raw html is never inserted, images are shown as links,
and only `http(s)`/`mailto` links are made clickable. csv exports neutralise
spreadsheet formulas. shared links (tier lists, library lists) are decoded
defensively: names must look like `owner/name` and are length-limited.

**curl** does all the cli http. if your curl is compromised, that's
your system, not this tool.

**windows**: `cmd.exe` can't quote `% ^ & | < > "` safely, so the
cli removes them from anything it passes to a shell (and refuses
them in clone paths).

## good habits

- use a classic github token with **zero scopes checked**. this
  tool reads public data only, it doesn't need any permissions.
  `ghfind --recommend` shows you exactly this.
- run `ghfind --check-token` to see what your current token can do.
  it flags over-privileged ones and exits 1 if it finds any.
- rotate tokens once in a while.
- don't pipe `--json` output into `bash`. it's for `jq`. come on.
