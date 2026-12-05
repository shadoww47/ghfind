#!/usr/bin/env bash
# Offline smoke test: runs ghfind against a fake curl. Usage: tests/smoke.sh [lua-binary]
set -u
LUA="${1:-lua5.4}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin"; cp "$HERE/mock-curl" "$TMP/bin/curl"; chmod +x "$TMP/bin/curl"
export PATH="$TMP/bin:$PATH" HOME="$TMP/home" MOCK_LOG="$TMP/curl.log"; mkdir -p "$HOME"
fail=0
ok()  { echo "ok   $1"; }
bad() { echo "FAIL $1"; fail=1; }
check() { if eval "$2"; then ok "$1"; else bad "$1"; fi; }

check "syntax"            "$LUA -e \"assert(loadfile('$ROOT/ghfind.lua'))\""
check "version"           "[ \"\$($LUA $ROOT/ghfind.lua -V)\" = 'ghfind 2.0.0' ]"
check "menu exits on 0"   "printf '0\n' | $LUA $ROOT/ghfind.lua >/dev/null"
check "menu exits on EOF" "timeout 5 $LUA $ROOT/ghfind.lua </dev/null >/dev/null"
out="$($LUA $ROOT/ghfind.lua --plain -l lua foo)"
check "plain output"      "[ \"\$out\" = \"\$(printf 'a/b-c\t1500\tLua\t2022-01-02\thttps://github.com/a/b-c')\" ]"
check "bad repo dropped"  "! echo \"\$out\" | grep -q rm"
check "json output"       "$LUA $ROOT/ghfind.lua --json foo | grep -q '\"full_name\":\"a/b-c\"'"
check "bad sort exits 2"  "$LUA $ROOT/ghfind.lua --sort nope x 2>/dev/null; [ \$? -eq 2 ]"
GITHUB_TOKEN=ghp_abcdefghijklmnop1234 $LUA $ROOT/ghfind.lua --plain foo >/dev/null
check "token not in argv" "! grep -- '-sS' $TMP/curl.log | grep -q ghp_"
exit $fail
