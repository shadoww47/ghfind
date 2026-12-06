#!/usr/bin/env lua
-- ghfind - GitHub repository search for the terminal.
-- Single file. Lua 5.1+ (also LuaJIT). Needs only curl.

local VERSION = "2.0.0"

local SEP = package.config:sub(1, 1)
local ISWIN = (SEP == "\\")
local COLOR = (os.getenv("NO_COLOR") == nil)
local HOME = os.getenv("HOME") or os.getenv("USERPROFILE") or "."
local XDG = os.getenv("XDG_CONFIG_HOME")
local CFG
if XDG and XDG ~= "" and not ISWIN then
  CFG = XDG .. SEP .. "ghfind"
else
  CFG = HOME .. SEP .. ".config" .. SEP .. "ghfind"
end

---------------------------------------------------------------------
-- small helpers
---------------------------------------------------------------------

local function trim(s)
  return (tostring(s or ""):gsub("^%s+", ""):gsub("%s+$", ""))
end

-- strip control characters (terminal escape injection from API data)
local function clean(s)
  s = tostring(s or "")
  return (s:gsub("[\1-\8\11\12\14-\31\127]", ""))
end

local function ulen(s)
  return select(2, tostring(s):gsub("[^\128-\191]", ""))
end

local function g(s, k)
  if not COLOR then return tostring(s) end
  return "\27[" .. (k or "0") .. "m" .. tostring(s) .. "\27[0m"
end

local function sh(s)
  s = tostring(s)
  if ISWIN then
    -- cmd.exe cannot quote these safely, so drop them
    return '"' .. (s:gsub('[%%%^&|<>"]', "")) .. '"'
  end
  return "'" .. (s:gsub("'", "'\\''")) .. "'"
end

local function ue(s)
  return (tostring(s):gsub("[^A-Za-z0-9%-_%.~]", function(c)
    return string.format("%%%02X", c:byte())
  end))
end

local function nb(n)
  n = tonumber(n) or 0
  if n >= 1e6 then return ("%.1fM"):format(n / 1e6) end
  if n >= 1e3 then return ("%.1fk"):format(n / 1e3) end
  return ("%d"):format(math.floor(n))
end

local function fsize(kb)
  kb = tonumber(kb) or 0
  if kb >= 1024 * 1024 then return ("%.1f GB"):format(kb / 1024 / 1024) end
  if kb >= 1024 then return ("%.1f MB"):format(kb / 1024) end
  return ("%d KB"):format(math.floor(kb))
end

local function wrap(text, width)
  width = width or 66
  local lines, buf, blen = {}, "", 0
  for w in tostring(text):gmatch("%S+") do
    local wl = ulen(w)
    if buf == "" then
      buf, blen = w, wl
    elseif blen + 1 + wl > width then
      lines[#lines + 1] = buf
      buf, blen = w, wl
    else
      buf = buf .. " " .. w
      blen = blen + 1 + wl
    end
  end
  if buf ~= "" then lines[#lines + 1] = buf end
  if #lines == 0 then lines[1] = "" end
  return lines
end

local function exists(p)
  local f = io.open(p, "r")
  if f then f:close() return true end
  return false
end

local DIR_OK = false
local function mkdir(p)
  if DIR_OK then return end
  if ISWIN then
    os.execute('if not exist "' .. p .. '" mkdir "' .. p .. '" >nul 2>nul')
  else
    os.execute("mkdir -p " .. sh(p) .. " 2>/dev/null")
  end
  DIR_OK = true
end

local function slp(n)
  n = math.max(0, math.floor(tonumber(n) or 0))
  if n == 0 then return end
  if ISWIN then
    os.execute("ping -n " .. (n + 1) .. " 127.0.0.1 >nul")
  else
    os.execute("sleep " .. n)
  end
end

local OS_CACHE
local function os_name()
  if OS_CACHE then return OS_CACHE end
  if ISWIN then
    OS_CACHE = "windows"
  elseif os.getenv("TERMUX_VERSION")
      or (os.getenv("PREFIX") or ""):find("com.termux", 1, true) then
    OS_CACHE = "termux"
  else
    local p = io.popen("uname -s 2>/dev/null")
    local u = p and p:read("*l") or ""
    if p then p:close() end
    OS_CACHE = (u == "Darwin") and "mac" or "linux"
  end
  return OS_CACHE
end

-- owner/repo, as GitHub allows it; anything else never reaches a shell
local function valid_fn(fn)
  return type(fn) == "string"
    and fn:match("^[%w%-_%.]+/[%w%-_%.]+$") ~= nil
end

local function open_url(u)
  if not tostring(u):match("^https?://[%w%-_%./%?=&#%%:~+@]+$") then
    return false
  end
  local o = os_name()
  if o == "windows" then
    os.execute("rundll32 url.dll,FileProtocolHandler " .. sh(u))
  elseif o == "mac" then
    os.execute("open " .. sh(u) .. " >/dev/null 2>&1 &")
  elseif o == "termux" then
    os.execute("termux-open-url " .. sh(u) .. " >/dev/null 2>&1 &")
  else
    os.execute("xdg-open " .. sh(u) .. " >/dev/null 2>&1 &")
  end
  return true
end

local function notif(title, body)
  local o = os_name()
  if o == "windows" then return end
  if o == "mac" then
    local function q(x) return '"' .. tostring(x):gsub('[\\"]', "\\%0") .. '"' end
    os.execute("osascript -e " .. sh("display notification " .. q(body)
      .. " with title " .. q(title)) .. " >/dev/null 2>&1 &")
  elseif o == "termux" then
    os.execute("termux-notification --title " .. sh(title)
      .. " --content " .. sh(body) .. " >/dev/null 2>&1 &")
  else
    os.execute("notify-send " .. sh(title) .. " " .. sh(body)
      .. " >/dev/null 2>&1 &")
  end
end

---------------------------------------------------------------------
-- JSON (decode + minimal encode)
---------------------------------------------------------------------

local function utf8_char(cp)
  local floor, char = math.floor, string.char
  if cp < 0x80 then return char(cp) end
  if cp < 0x800 then
    return char(0xC0 + floor(cp / 0x40), 0x80 + cp % 0x40)
  end
  if cp < 0x10000 then
    return char(0xE0 + floor(cp / 0x1000),
                0x80 + floor(cp / 0x40) % 0x40, 0x80 + cp % 0x40)
  end
  return char(0xF0 + floor(cp / 0x40000),
              0x80 + floor(cp / 0x1000) % 0x40,
              0x80 + floor(cp / 0x40) % 0x40, 0x80 + cp % 0x40)
end

local ESC = { ['"'] = '"', ["\\"] = "\\", ["/"] = "/", b = "\b",
              f = "\f", n = "\n", r = "\r", t = "\t" }

local function json_decode(s)
  local pos = 1
  local function fail(m) error("json: " .. m .. " at " .. pos, 0) end
  local function ws() pos = s:find("[^ \t\r\n]", pos) or (#s + 1) end

  local function pstring()
    pos = pos + 1
    local buf = {}
    while true do
      local c = s:find('["\\]', pos)
      if not c then fail("unterminated string") end
      buf[#buf + 1] = s:sub(pos, c - 1)
      if s:sub(c, c) == '"' then pos = c + 1 break end
      local e = s:sub(c + 1, c + 1)
      if e == "u" then
        local hex = s:sub(c + 2, c + 5)
        if not hex:match("^%x%x%x%x$") then fail("bad \\u escape") end
        local cp = tonumber(hex, 16)
        pos = c + 6
        if cp >= 0xD800 and cp < 0xDC00 then
          local lo = s:match("^\\u(%x%x%x%x)", pos)
          lo = lo and tonumber(lo, 16)
          if lo and lo >= 0xDC00 and lo < 0xE000 then
            cp = 0x10000 + (cp - 0xD800) * 0x400 + (lo - 0xDC00)
            pos = pos + 6
          else
            cp = 0xFFFD
          end
        elseif cp >= 0xDC00 and cp < 0xE000 then
          cp = 0xFFFD
        end
        if cp > 0 then buf[#buf + 1] = utf8_char(cp) end
      else
        if not ESC[e] then fail("bad escape") end
        buf[#buf + 1] = ESC[e]
        pos = c + 2
      end
    end
    return table.concat(buf)
  end

  local function pvalue(depth)
    if depth > 100 then fail("nesting too deep") end
    ws()
    local c = s:sub(pos, pos)
    if c == "{" then
      pos = pos + 1
      local o = {}
      ws()
      if s:sub(pos, pos) == "}" then pos = pos + 1 return o end
      while true do
        ws()
        if s:sub(pos, pos) ~= '"' then fail("expected key") end
        local k = pstring()
        ws()
        if s:sub(pos, pos) ~= ":" then fail("expected ':'") end
        pos = pos + 1
        o[k] = pvalue(depth + 1)
        ws()
        local d = s:sub(pos, pos)
        pos = pos + 1
        if d == "}" then return o end
        if d ~= "," then fail("expected ',' or '}'") end
      end
    elseif c == "[" then
      pos = pos + 1
      local a = {}
      ws()
      if s:sub(pos, pos) == "]" then pos = pos + 1 return a end
      while true do
        local v = pvalue(depth + 1)
        if v ~= nil then a[#a + 1] = v end
        ws()
        local d = s:sub(pos, pos)
        pos = pos + 1
        if d == "]" then return a end
        if d ~= "," then fail("expected ',' or ']'") end
      end
    elseif c == '"' then
      return pstring()
    elseif s:sub(pos, pos + 3) == "true" then
      pos = pos + 4 return true
    elseif s:sub(pos, pos + 4) == "false" then
      pos = pos + 5 return false
    elseif s:sub(pos, pos + 3) == "null" then
      pos = pos + 4 return nil
    end
    local num = s:match("^-?%d+%.?%d*[eE]?[%+%-]?%d*", pos)
    if not num then fail("unexpected character") end
    pos = pos + #num
    return tonumber(num) or fail("bad number")
  end

  local v = pvalue(0)
  return v
end

local function jstr(s)
  local r = tostring(s):gsub('[%c"\\]', function(c)
    if c == '"' then return '\\"' end
    if c == "\\" then return "\\\\" end
    if c == "\n" then return "\\n" end
    if c == "\r" then return "\\r" end
    if c == "\t" then return "\\t" end
    return string.format("\\u%04x", c:byte())
  end)
  return '"' .. r .. '"'
end

local function jenc(v)
  local t = type(v)
  if t == "string" then return jstr(v) end
  if t == "number" then return ("%.14g"):format(v) end
  if t == "boolean" then return tostring(v) end
  if t == "table" then
    if #v > 0 or next(v) == nil then
      local out = {}
      for i = 1, #v do out[i] = jenc(v[i]) end
      return "[" .. table.concat(out, ",") .. "]"
    end
    local keys = {}
    for k in pairs(v) do keys[#keys + 1] = k end
    table.sort(keys)
    local out = {}
    for _, k in ipairs(keys) do
      out[#out + 1] = jstr(k) .. ":" .. jenc(v[k])
    end
    return "{" .. table.concat(out, ",") .. "}"
  end
  return "null"
end

---------------------------------------------------------------------
-- terminal io
---------------------------------------------------------------------

local function ask(p)
  io.write(p)
  io.flush()
  local l = io.read("*l")
  if l == nil then          -- EOF (ctrl-d, closed pipe): leave cleanly
    io.write("\n")
    os.exit(0)
  end
  return trim(l)
end

local function clr()
  io.write("\27[2J\27[H")
  io.flush()
end

local function hline(w)
  print(g(string.rep("-", w or 66), "2"))
end

---------------------------------------------------------------------
-- config files
---------------------------------------------------------------------

local function cfgpath() return CFG .. SEP .. "config.txt" end

local function load_cfg()
  local c = {}
  local f = io.open(cfgpath(), "r")
  if not f then return c end
  for l in f:lines() do
    l = l:gsub("\r$", "")
    if #l > 0 and l:sub(1, 1) ~= "#" then
      local k, v = l:match("^([^=]+)=(.*)$")
      if k then c[trim(k)] = v end
    end
  end
  f:close()
  return c
end

local function save_cfg(c)
  mkdir(CFG)
  local keys = {}
  for k in pairs(c) do keys[#keys + 1] = k end
  table.sort(keys)
  local f = io.open(cfgpath(), "w")
  if not f then return end
  for _, k in ipairs(keys) do
    local v = tostring(c[k]):gsub("[\r\n]", " ")
    f:write(k, "=", v, "\n")
  end
  f:close()
end

local function read_lines(path)
  local out = {}
  local f = io.open(path, "r")
  if not f then return out end
  for l in f:lines() do
    l = l:gsub("\r$", "")
    if #l > 0 then out[#out + 1] = l end
  end
  f:close()
  return out
end

local function write_lines(path, lines)
  mkdir(CFG)
  local f = io.open(path, "w")
  if not f then return false end
  for _, l in ipairs(lines) do f:write(l, "\n") end
  f:close()
  return true
end

---------------------------------------------------------------------
-- token + http
---------------------------------------------------------------------

local TOKEN, TOKEN_LOADED = nil, false

local function valid_token(t)
  return type(t) == "string" and #t >= 8 and #t <= 255
    and t:match("^[%w_%-%.]+$") ~= nil
end

local function tok()
  if TOKEN_LOADED then return TOKEN end
  TOKEN_LOADED = true
  local t = trim(os.getenv("GITHUB_TOKEN"))
  if t ~= "" then
    if valid_token(t) then TOKEN = t return t end
    io.stderr:write("ghfind: GITHUB_TOKEN looks malformed, ignoring\n")
  end
  local f = io.open(CFG .. SEP .. "token", "r")
  if f then
    local s = trim(f:read("*l"))
    f:close()
    if valid_token(s) then TOKEN = s return s end
  end
  return nil
end

local function forget_token() TOKEN, TOKEN_LOADED = nil, false end

local WFMT = ISWIN and '"\\n%{http_code}"' or "'\\n%{http_code}'"

-- GET (or HEAD) a URL. The token is handed to curl through a private
-- config file, never on the command line (visible in `ps`).
-- returns body, status   (nil, message on transport failure)
local function http(url, opts)
  opts = opts or {}
  local parts = { "curl -sS -L --max-time 25" }
  local authfile
  local t = tok()
  if t then
    mkdir(CFG)
    authfile = CFG .. SEP .. "curl-auth.tmp"
    local f = io.open(authfile, "w")
    if f then f:close() end
    if not ISWIN then
      os.execute("chmod 600 " .. sh(authfile) .. " 2>/dev/null")
    end
    f = io.open(authfile, "w")
    if f then
      f:write('header = "Authorization: Bearer ', t, '"\n')
      f:close()
      parts[#parts + 1] = "-K " .. sh(authfile)
    end
  end
  parts[#parts + 1] = "-H " .. sh("Accept: " ..
    (opts.accept or "application/vnd.github+json"))
  parts[#parts + 1] = "-H " .. sh("X-GitHub-Api-Version: 2022-11-28")
  parts[#parts + 1] = "-H " .. sh("User-Agent: ghfind-lua/" .. VERSION)
  if opts.head then
    parts[#parts + 1] = "-I"
  else
    parts[#parts + 1] = "--compressed -w " .. WFMT
  end
  parts[#parts + 1] = sh(url)
  local f = io.popen(table.concat(parts, " "), "r")
  local raw = f and f:read("*a") or nil
  if f then f:close() end
  if authfile then os.remove(authfile) end
  if not raw or raw == "" then
    return nil, "no response (is curl installed and are you online?)"
  end
  if opts.head then return raw, 200 end
  local body, code = raw:match("^(.*)\n(%d%d%d)$")
  if not body then return nil, "unreadable response" end
  code = tonumber(code)
  if code == 0 then return nil, "network error (could not reach GitHub)" end
  return body, code
end

local function api_error(body, code)
  local msg
  local ok, d = pcall(json_decode, body or "")
  if ok and type(d) == "table" and d.message then msg = clean(d.message) end
  if code == 401 then return "bad token (401). remove or replace it" end
  if code == 403 or code == 429 then
    return "rate limited (" .. code .. "). wait a minute or add a token"
  end
  return msg or ("http " .. tostring(code))
end

---------------------------------------------------------------------
-- filters + search
---------------------------------------------------------------------

local SORTS = { stars = true, forks = true, updated = true,
                ["help-wanted-issues"] = true }

local function new_filters()
  return { lang = "", sort = "", stars = "", forks = "", age = "",
           license = "", topic = "", arch = "", limit = 5 }
end

local F = new_filters()

local function reset_f()
  local n = new_filters()
  for k, v in pairs(n) do F[k] = v end
end

local function copy_f(src)
  local t = {}
  for k, v in pairs(src) do t[k] = v end
  return t
end

-- digits only, else ""
local function num_or_empty(v)
  v = trim(v)
  if v:match("^%d+$") then return v end
  return ""
end

local function clamp_limit(v)
  v = math.floor(tonumber(v) or 5)
  if v < 1 then v = 1 end
  if v > 100 then v = 100 end
  return v
end

local function build_q(q, f)
  local s = q
  if f.lang ~= "" then
    local l = f.lang
    if l:find("%s") then l = '"' .. l .. '"' end
    s = s .. " language:" .. l
  end
  if f.stars ~= "" then s = s .. " stars:>=" .. f.stars end
  if f.forks ~= "" then s = s .. " forks:>=" .. f.forks end
  if f.age ~= "" then
    local t = os.time() - tonumber(f.age) * 86400
    s = s .. " pushed:>" .. os.date("!%Y-%m-%d", t)
  end
  if f.license ~= "" then s = s .. " license:" .. f.license end
  for t in f.topic:gmatch("[^,%s]+") do s = s .. " topic:" .. t end
  if f.arch == "exclude" then s = s .. " archived:false"
  elseif f.arch == "only" then s = s .. " archived:true" end
  return s
end

local function map_item(r)
  local fn = r.full_name
  if not valid_fn(fn) then return nil end
  local lic = "-"
  if type(r.license) == "table" and r.license.spdx_id then
    lic = clean(r.license.spdx_id)
  end
  local topics = {}
  if type(r.topics) == "table" then
    for _, t in ipairs(r.topics) do topics[#topics + 1] = clean(t) end
  end
  return {
    fn = fn,
    owner = fn:match("^([^/]+)/"),
    name = fn:match("/([^/]+)$"),
    url = "https://github.com/" .. fn,
    clone = "https://github.com/" .. fn .. ".git",
    ds = clean(r.description or ""),
    lg = clean(r.language or "-"),
    st = tonumber(r.stargazers_count) or 0,
    fk = tonumber(r.forks_count) or 0,
    iss = tonumber(r.open_issues_count) or 0,
    wat = tonumber(r.watchers_count) or 0,
    sz = tonumber(r.size) or 0,
    created = tostring(r.created_at or ""):sub(1, 10),
    updated = tostring(r.updated_at or ""):sub(1, 10),
    pushed = tostring(r.pushed_at or ""):sub(1, 10),
    homepage = clean(r.homepage or ""),
    branch = clean(r.default_branch or "main"),
    license = lic,
    archived = r.archived and true or false,
    fork = r.fork and true or false,
    topics = topics,
  }
end

-- returns items, total, pages   |   nil, message
local function search(q, f, page)
  f = f or F
  page = math.max(1, math.floor(tonumber(page) or 1))
  local per = clamp_limit(f.limit)
  local u = "https://api.github.com/search/repositories?q="
    .. ue(build_q(q, f)) .. "&per_page=" .. per .. "&page=" .. page
  if f.sort ~= "" and SORTS[f.sort] then
    u = u .. "&sort=" .. f.sort .. "&order=desc"
  end
  local body, code = http(u)
  if not body then return nil, code end
  local ok, d = pcall(json_decode, body)
  if not ok or type(d) ~= "table" then return nil, "bad response from github" end
  if code ~= 200 or (d.message and not d.items) then
    return nil, api_error(body, code)
  end
  local items = {}
  for _, r in ipairs(d.items or {}) do
    local it = map_item(r)
    if it then items[#items + 1] = it end
  end
  local total = tonumber(d.total_count) or #items
  -- GitHub only serves the first 1000 search hits
  local pages = math.max(1, math.ceil(math.min(total, 1000) / per))
  return items, total, pages
end

local function fetch_readme(fn)
  if not valid_fn(fn) then return nil, "bad repo name" end
  local body, code = http("https://api.github.com/repos/" .. fn .. "/readme",
    { accept = "application/vnd.github.raw+json" })
  if not body then return nil, code end
  if code == 404 then return nil, "no readme" end
  if code ~= 200 then return nil, api_error(body, code) end
  return clean((body:gsub("\r", "")))
end

---------------------------------------------------------------------
-- display
---------------------------------------------------------------------

local function show_one(r, i)
  print("  " .. g(tostring(i) .. ". " .. r.fn, "1;36"))
  if r.archived then print("     " .. g("[archived]", "1;31")) end
  if r.fork then print("     " .. g("[fork]", "2")) end
  hline(66)
  if r.ds ~= "" then
    for _, ln in ipairs(wrap(r.ds, 66)) do print("  " .. ln) end
  else
    print("  " .. g("(no description)", "2"))
  end
  print("")
  local function k(s) return g(s, "1;33") end
  print("  " .. k("language:") .. "   " .. (r.lg ~= "-" and r.lg or g("-", "2")))
  print("  " .. k("stars:") .. "      " .. g(nb(r.st), "1;32")
    .. "    " .. k("forks:") .. "  " .. g(nb(r.fk), "1;32")
    .. "    " .. k("issues:") .. "  " .. g(nb(r.iss), "1;32"))
  print("  " .. k("watchers:") .. "   " .. nb(r.wat)
    .. "    " .. k("size:") .. "   " .. fsize(r.sz)
    .. "    " .. k("license:") .. "  " .. r.license)
  print("  " .. k("created:") .. "    " .. r.created
    .. "    " .. k("updated:") .. " " .. r.updated)
  print("  " .. k("pushed:") .. "     " .. r.pushed
    .. "    " .. k("branch:") .. "  " .. r.branch)
  if r.homepage ~= "" then
    print("  " .. k("homepage:") .. "   " .. g(r.homepage, "4;34"))
  end
  if #r.topics > 0 then
    print("  " .. k("topics:") .. "     " .. g(table.concat(r.topics, ", "), "1;35"))
  end
  print("  " .. k("repo:") .. "       " .. g(r.url, "4;34"))
  print("  " .. k("clone:") .. "      " .. g(r.clone, "90"))
  print("")
end

local function show(items, n, first_index)
  if not items or #items == 0 then
    print("  " .. g("nothing found", "2"))
    return
  end
  first_index = first_index or 1
  for i = 1, math.min(n or #items, #items) do
    show_one(items[i], i + first_index - 1)
  end
end

local function banner()
  print("")
  print("  " .. g("ghfind", "1;36") .. "  " .. g("repo searcher", "2"))
  print("")
end

local function page_text(text, per)
  local n = 0
  for line in (text .. "\n"):gmatch("(.-)\n") do
    print("  " .. line)
    n = n + 1
    if n % per == 0 then
      local a = ask("  " .. g("-- enter = more, q = stop --", "2") .. " ")
      if a:lower() == "q" then return end
    end
  end
end

---------------------------------------------------------------------
-- history, favorites, presets, seen cache
---------------------------------------------------------------------

local HIST_MAX = 30
local function hist_path() return CFG .. SEP .. "history.txt" end

-- newest first, no duplicates
local function hist_read()
  local lines, out, seen = read_lines(hist_path()), {}, {}
  for i = #lines, 1, -1 do
    if not seen[lines[i]] and #out < HIST_MAX then
      seen[lines[i]] = true
      out[#out + 1] = lines[i]
    end
  end
  return out
end

local function hist_push(q)
  local list = hist_read()             -- newest first
  local keep = { q }
  for _, h in ipairs(list) do
    if h ~= q and #keep < HIST_MAX then keep[#keep + 1] = h end
  end
  -- store oldest first, as always
  local rev = {}
  for i = #keep, 1, -1 do rev[#rev + 1] = keep[i] end
  write_lines(hist_path(), rev)
end

local function favs_path() return CFG .. SEP .. "favs.txt" end

local function favs_read()
  local list = {}
  for _, l in ipairs(read_lines(favs_path())) do
    local nm, u = l:match("^(.-)\t(.*)$")
    if nm then list[#list + 1] = { n = nm, u = u } end
  end
  return list
end

local function favs_write(list)
  local lines = {}
  for _, f in ipairs(list) do lines[#lines + 1] = f.n .. "\t" .. f.u end
  write_lines(favs_path(), lines)
end

local function fav_add(item)
  local list = favs_read()
  for _, f in ipairs(list) do
    if f.n == item.fn then return false end
  end
  list[#list + 1] = { n = item.fn, u = item.url }
  favs_write(list)
  return true
end

local function preset_names(c)
  local names = {}
  for k in pairs(c) do
    local n = k:match("^preset_(.+)_q$")
    if n then names[#names + 1] = n end
  end
  table.sort(names)
  return names
end

local PRESET_KEYS = { "q", "lang", "sort", "stars", "forks", "age",
                      "license", "topic", "limit" }

local function preset_save(name, q, f)
  name = trim(name):gsub("[=\r\n]", "-")
  if name == "" then return false end
  local c = load_cfg()
  local p = "preset_" .. name .. "_"
  c[p .. "q"] = q
  c[p .. "lang"] = f.lang
  c[p .. "sort"] = f.sort
  c[p .. "stars"] = f.stars
  c[p .. "forks"] = f.forks
  c[p .. "age"] = f.age
  c[p .. "license"] = f.license
  c[p .. "topic"] = f.topic
  c[p .. "limit"] = tostring(f.limit)
  save_cfg(c)
  return true
end

local function preset_load(c, name)
  local p = "preset_" .. name .. "_"
  local f = new_filters()
  f.lang = c[p .. "lang"] or ""
  f.sort = c[p .. "sort"] or ""
  f.stars = c[p .. "stars"] or ""
  f.forks = c[p .. "forks"] or ""
  f.age = c[p .. "age"] or ""
  f.license = c[p .. "license"] or ""
  f.topic = c[p .. "topic"] or ""
  f.limit = clamp_limit(c[p .. "limit"])
  return c[p .. "q"] or "", f
end

local SEEN_CAP = 5000

local function seen_path(q)
  local slug = tostring(q):gsub("%W", "_"):sub(1, 80)
  return CFG .. SEP .. "seen_" .. slug .. ".txt"
end

local function seen_load(path)
  local set, order = {}, {}
  for _, l in ipairs(read_lines(path)) do
    if not set[l] then set[l] = true order[#order + 1] = l end
  end
  return set, order
end

-- remember names; trims to the newest SEEN_CAP/2 once over the cap
local function seen_add(path, set, order, names)
  mkdir(CFG)
  local f = io.open(path, "a")
  for _, n in ipairs(names) do
    if not set[n] then
      set[n] = true
      order[#order + 1] = n
      if f then f:write(n, "\n") end
    end
  end
  if f then f:close() end
  if #order > SEEN_CAP then
    local keep = {}
    for i = #order - math.floor(SEEN_CAP / 2) + 1, #order do
      keep[#keep + 1] = order[i]
    end
    write_lines(path, keep)
    set, order = {}, {}
    for _, n in ipairs(keep) do set[n] = true order[#order + 1] = n end
  end
  return set, order
end

---------------------------------------------------------------------
-- token audit
---------------------------------------------------------------------

local RISKY = { repo = true, user = true, security_events = true,
                delete_repo = true, workflow = true, gist = true,
                notifications = true }

local function risky_scope(s)
  return RISKY[s] or s:match("^admin:") or s:match("^write:")
    or s:match("^delete") or s:match("^manage_") or false
end

-- prints a report, returns an exit code (0 ok, 1 problem)
local function token_report()
  if not tok() then
    print("  " .. g("no token set", "1;33")
      .. "  (unauthenticated: 10 searches/min)")
    return 0
  end
  local h = http("https://api.github.com/user", { head = true })
  if not h then
    print("  " .. g("could not reach github", "1;31"))
    return 1
  end
  local code, scopes, limit, left
  for l in h:gmatch("[^\r\n]+") do
    local low = l:lower()
    local m = low:match("^http/%S+%s+(%d+)")
    if m then code = m end
    local sc = l:match("^[Xx]%-[Oo][Aa]uth%-[Ss]copes:%s*(.*)$")
    if sc then scopes = sc end
    limit = low:match("^x%-ratelimit%-limit:%s*(%d+)") or limit
    left = low:match("^x%-ratelimit%-remaining:%s*(%d+)") or left
  end
  if code == "401" then
    print("  " .. g("invalid or expired token", "1;31"))
    return 1
  end
  local bad = false
  if scopes == nil then
    print("  no scope header: fine-grained token, which is safe here")
  elseif trim(scopes) == "" then
    print("  scopes: none  " .. g("perfect", "1;32"))
  else
    for s in scopes:gmatch("[^,%s]+") do
      if risky_scope(s) then
        bad = true
        print("  " .. g("[!!] " .. s, "1;31") .. "  not needed, revoke it")
      else
        print("  " .. g("[ok] " .. s, "1;32"))
      end
    end
  end
  if limit then
    print("  rate limit: " .. tostring(left) .. "/" .. limit .. " core requests left")
  end
  return bad and 1 or 0
end

local function print_recommend()
  print("  " .. g("recommended token", "1;36"))
  hline()
  print("  " .. g("none", "1;32") .. "  classic token, every scope box unchecked")
  print("  " .. g("public_repo", "1;36") .. "  not needed, avoid it")
  print("")
  print("  " .. g("avoid:", "1;31"))
  print("  repo  user  gist  security_events  delete_repo")
  print("  workflow  admin:*  write:*")
  print("")
  print("  " .. g("https://github.com/settings/tokens", "2"))
end

---------------------------------------------------------------------
-- interactive screens
---------------------------------------------------------------------

local function pick(arg, items, default)
  local n = tonumber(arg)
  if not n and default then n = default end
  if not n then n = tonumber(ask("  number > ")) end
  n = n and math.floor(n)
  if n and items[n] then return items[n] end
  print("  " .. g("no such result", "1;31"))
  slp(1)
  return nil
end

local function read_readme_ui(r)
  print("  " .. g("loading readme...", "2"))
  local text, err = fetch_readme(r.fn)
  clr() banner()
  print("  " .. g(r.fn .. " readme", "1;36"))
  hline()
  if not text then
    print("  " .. g(tostring(err), "1;31"))
    ask("  [enter]")
    return
  end
  page_text(text, 40)
  ask("  [enter]")
end

local function clone_ui(r)
  local d = ask("  clone to (blank=cwd) > ")
  if ISWIN and d:find('[%%%^&|<>"]') then
    print("  " .. g("unsupported character in path", "1;31"))
    ask("  [enter]")
    return
  end
  local cmd = "git clone -- " .. sh(r.clone)
  if d ~= "" then cmd = cmd .. " " .. sh(d) end
  print("  " .. g(cmd, "2"))
  os.execute(cmd)
  ask("  [enter]")
end

-- results screen with paging; used by search, presets and history
local function search_ui(q, f)
  f = f or F
  local page, first = 1, true
  local c0 = load_cfg()
  while true do
    clr() banner()
    print("  " .. g("searching...", "2"))
    local items, total, pages = search(q, f, page)
    clr() banner()
    if not items then
      print("  " .. g("error: " .. tostring(total), "1;31"))
      ask("  [enter]")
      return
    end
    if first then
      hist_push(q)
      if c0.auto_open == "on" and items[1] then open_url(items[1].url) end
      first = false
    end
    print("  " .. g("query", "2") .. "  " .. g(q, "1;33"))
    print("  " .. g(nb(total) .. " total, page " .. page .. "/" .. pages, "2"))
    print("")
    local base = (page - 1) * clamp_limit(f.limit)
    show(items, #items, base + 1)
    print("  " .. g("actions:", "1;33")
      .. "  o [N] open  c [N] clone  f [N] fav  r [N] readme")
    print("           N detail  n/p page  s save preset  enter back")
    print("")
    local a = ask("  " .. g(">", "1;36") .. " ")
    local cmd, arg = a:match("^(%S+)%s*(.*)$")
    if not cmd then return end
    cmd = cmd:lower()
    local idx = tonumber(cmd)
    if idx then
      local pos = idx - base
      if items[pos] then
        clr() banner()
        show_one(items[pos], idx)
        ask("  [enter]")
      end
    elseif cmd == "n" then
      if page < pages then page = page + 1 end
    elseif cmd == "p" then
      if page > 1 then page = page - 1 end
    elseif cmd == "o" then
      -- numbers are 1..limit on page 1, global afterwards
      local r = pick(arg ~= "" and tostring((tonumber(arg) or 0) - base) or "",
                     items, 1)
      if r and open_url(r.url) then
        print("  " .. g("opened", "1;32"))
        slp(1)
      end
    elseif cmd == "c" then
      local r = pick(arg ~= "" and tostring((tonumber(arg) or 0) - base) or "",
                     items, 1)
      if r then clone_ui(r) end
    elseif cmd == "f" then
      local r = pick(arg ~= "" and tostring((tonumber(arg) or 0) - base) or "",
                     items, nil)
      if r then
        if fav_add(r) then
          print("  " .. g("saved " .. r.fn, "1;32"))
        else
          print("  " .. g("already in favorites", "2"))
        end
        slp(1)
      end
    elseif cmd == "r" then
      local r = pick(arg ~= "" and tostring((tonumber(arg) or 0) - base) or "",
                     items, 1)
      if r then read_readme_ui(r) end
    elseif cmd == "s" then
      local name = ask("  preset name > ")
      if preset_save(name, q, f) then
        print("  " .. g("saved " .. name, "1;32"))
        slp(1)
      end
    else
      return
    end
  end
end

local function do_search()
  clr() banner()
  local q = ask("  " .. g("query", "1;36") .. " > ")
  if q == "" then return end
  search_ui(q, F)
end

local function ask_num(prompt)
  local v = ask(prompt)
  if v == "" then return "" end
  local n = num_or_empty(v)
  if n == "" then
    print("  " .. g("numbers only", "1;31"))
    slp(1)
  end
  return n
end

local function do_filters()
  while true do
    clr() banner()
    local function val(v) return g(v ~= "" and v or "-", "1;33") end
    print("  " .. g("filters", "1;36"))
    hline()
    print("  language  " .. val(F.lang))
    print("  sort      " .. val(F.sort))
    print("  min stars " .. val(F.stars))
    print("  min forks " .. val(F.forks))
    print("  max age   " .. val(F.age ~= "" and (F.age .. "d") or ""))
    print("  license   " .. val(F.license))
    print("  topic     " .. val(F.topic))
    print("  archived  " .. val(F.arch))
    print("  limit     " .. g(tostring(F.limit), "1;33"))
    print("")
    local items = { "language", "sort", "min stars", "max age (days)",
                    "limit", "min forks", "license (mit, apache-2.0)",
                    "topic (comma separated)", "archived (hide/only/any)",
                    "reset" }
    for i, t in ipairs(items) do
      print("  " .. g(tostring(i), "1;33") .. "  " .. t)
    end
    print("  " .. g("0", "1;33") .. "  back")
    print("")
    local c = ask("  " .. g(">", "1;36") .. " ")
    if c == "0" then return end
    if c == "1" then
      F.lang = ask("  language > ")
    elseif c == "2" then
      local s = ask("  sort (stars/forks/updated/help-wanted-issues) > ")
      F.sort = SORTS[s] and s or ""
    elseif c == "3" then F.stars = ask_num("  min stars > ")
    elseif c == "4" then F.age = ask_num("  max age (days) > ")
    elseif c == "5" then F.limit = clamp_limit(ask("  limit (1-100) > "))
    elseif c == "6" then F.forks = ask_num("  min forks > ")
    elseif c == "7" then F.license = ask("  license > "):lower():gsub("[^%w%.%-]", "")
    elseif c == "8" then F.topic = ask("  topic > "):lower():gsub("[^%w%-, ]", "")
    elseif c == "9" then
      local a = ask("  hide archived / only archived / any [h/o/a] > "):lower()
      F.arch = (a == "h" and "exclude") or (a == "o" and "only") or ""
    elseif c == "10" then reset_f()
    end
  end
end

local function do_presets()
  while true do
    clr() banner()
    local c = load_cfg()
    local names = preset_names(c)
    print("  " .. g("presets", "1;36") .. "  (" .. #names .. ")")
    hline()
    if #names == 0 then
      print("  " .. g("no presets yet", "2"))
      print("  " .. g("save one from search results with [s]", "2"))
    else
      for i, n in ipairs(names) do
        local p = "preset_" .. n .. "_"
        local tag = ""
        for _, k in ipairs({ "lang", "sort", "license", "topic" }) do
          local v = c[p .. k] or ""
          if v ~= "" then tag = tag .. " [" .. v .. "]" end
        end
        print("  " .. g(i .. ".", "1;35") .. " " .. g(n, "1;36") .. g(tag, "2"))
        print("     " .. g(c[p .. "q"] or "", "90"))
      end
    end
    print("")
    print("  " .. g("r", "1;33") .. "  run #   " .. g("d", "1;33")
      .. "  delete   " .. g("0", "1;33") .. "  back")
    print("")
    local a = ask("  " .. g(">", "1;36") .. " ")
    if a == "0" then return end
    if a == "r" or a == "d" then
      local i = tonumber(ask("  number > "))
      local n = i and names[math.floor(i)]
      if n and a == "r" then
        local q, f = preset_load(c, n)
        search_ui(q, f)
      elseif n then
        for _, k in ipairs(PRESET_KEYS) do c["preset_" .. n .. "_" .. k] = nil end
        save_cfg(c)
      end
    end
  end
end

local function do_watch()
  clr() banner()
  local q = ask("  query > ")
  if q == "" then return end
  local secs = tonumber(ask("  every how many seconds? (min 15) > ")) or 60
  if secs < 15 then secs = 15 end
  local maxp = tonumber(ask("  max passes (blank=forever) > "))
  local c = load_cfg()
  local def = (c.notify == "on") and "Y/n" or "y/N"
  local nyn = ask("  desktop notifications? [" .. def .. "] > "):lower()
  local notify = (nyn == "y") or (nyn == "" and c.notify == "on")
  local sp = seen_path(q)
  local set, order = seen_load(sp)
  local n = 0
  print("")
  print("  " .. g("watching - ctrl-c to stop", "1;36"))
  while true do
    n = n + 1
    local items, err = search(q, F, 1)
    local wait = secs
    if not items then
      print("  " .. g("error: " .. tostring(err), "1;31"))
      if tostring(err):find("rate limited", 1, true) then wait = math.max(secs, 60) end
    else
      local fresh, names = {}, {}
      for _, r in ipairs(items) do
        if not set[r.fn] then
          fresh[#fresh + 1] = r
          names[#names + 1] = r.fn
        end
      end
      if #fresh > 0 then
        print("")
        print("  " .. g(#fresh .. " new", "1;32")
          .. "  pass " .. n .. "  " .. os.date("%H:%M:%S"))
        show(fresh, #fresh)
        set, order = seen_add(sp, set, order, names)
        if notify then notif("ghfind: " .. q, #fresh .. " new") end
      else
        io.write("  pass " .. n .. "  no change\n")
      end
    end
    if maxp and n >= maxp then break end
    slp(wait)
  end
  ask("  [enter]")
end

local function do_favs()
  while true do
    clr() banner()
    local list = favs_read()
    print("  " .. g("favorites", "1;36") .. "  (" .. #list .. ")")
    hline()
    if #list == 0 then
      print("  " .. g("empty", "2"))
    else
      for i, fv in ipairs(list) do
        print("  " .. g(i .. ".", "1;35") .. " " .. g(fv.n, "1;36"))
      end
    end
    print("")
    print("  " .. g("o", "1;33") .. "  open #   " .. g("r", "1;33")
      .. "  readme #   " .. g("d", "1;33") .. "  delete   "
      .. g("c", "1;33") .. "  clear   " .. g("0", "1;33") .. "  back")
    print("")
    local c = ask("  " .. g(">", "1;36") .. " ")
    if c == "0" then return end
    if c == "o" or c == "d" or c == "r" then
      local i = tonumber(ask("  number > "))
      i = i and math.floor(i)
      if i and list[i] then
        if c == "o" then
          open_url(list[i].u) slp(1)
        elseif c == "r" then
          read_readme_ui({ fn = list[i].n })
        else
          table.remove(list, i)
          favs_write(list)
        end
      end
    elseif c == "c" then
      os.remove(favs_path())
    end
  end
end

local function do_hist()
  while true do
    clr() banner()
    local list = hist_read()
    print("  " .. g("history", "1;36") .. "  (" .. #list .. ")")
    hline()
    if #list == 0 then
      print("  " .. g("empty", "2"))
    else
      for i, h in ipairs(list) do
        print("  " .. g(i .. ".", "1;35") .. " " .. g(h, "1;36"))
      end
    end
    print("")
    print("  " .. g("r", "1;33") .. "  rerun   " .. g("c", "1;33")
      .. "  clear   " .. g("0", "1;33") .. "  back")
    print("")
    local c = ask("  " .. g(">", "1;36") .. " ")
    if c == "0" then return end
    if c == "c" then
      os.remove(hist_path())
    elseif c == "r" then
      local i = tonumber(ask("  number > "))
      i = i and math.floor(i)
      if i and list[i] then search_ui(list[i], F) end
    end
  end
end

local function do_token()
  while true do
    clr() banner()
    print("  " .. g("token", "1;36"))
    hline()
    local t = tok()
    if t then
      print("  status  " .. g("set", "1;32") .. "  "
        .. g(t:sub(1, 4) .. "..." .. t:sub(-2), "2"))
    else
      print("  status  " .. g("not set", "1;33"))
    end
    print("")
    print("  " .. g("1", "1;33") .. "  paste token")
    print("  " .. g("2", "1;33") .. "  check token")
    print("  " .. g("3", "1;33") .. "  remove token")
    print("  " .. g("4", "1;33") .. "  recommended scopes")
    print("  " .. g("0", "1;33") .. "  back")
    print("")
    local c = ask("  " .. g(">", "1;36") .. " ")
    if c == "0" then return end
    if c == "1" then
      local v = ask("  token > ")
      if v ~= "" then
        if not valid_token(v) then
          print("  " .. g("that does not look like a github token", "1;31"))
        else
          mkdir(CFG)
          local tp = CFG .. SEP .. "token"
          local f = io.open(tp, "w")
          if f then f:close() end
          if not ISWIN then os.execute("chmod 600 " .. sh(tp) .. " 2>/dev/null") end
          f = io.open(tp, "w")
          if f then f:write(v, "\n") f:close() end
          forget_token()
          print("  " .. g("saved", "1;32"))
        end
        ask("  [enter]")
      end
    elseif c == "2" then
      token_report()
      ask("  [enter]")
    elseif c == "3" then
      os.remove(CFG .. SEP .. "token")
      forget_token()
      print("  " .. g("removed", "1;32"))
      ask("  [enter]")
    elseif c == "4" then
      clr() banner()
      print_recommend()
      ask("  [enter]")
    end
  end
end

local function do_settings()
  while true do
    clr() banner()
    local c = load_cfg()
    print("  " .. g("settings", "1;36"))
    hline()
    print("  default limit   " .. g(c.default_limit or "-", "1;33"))
    print("  default sort    " .. g((c.default_sort or "") ~= "" and c.default_sort or "-", "1;33"))
    print("  default lang    " .. g((c.default_lang or "") ~= "" and c.default_lang or "-", "1;33"))
    print("  notify          " .. g(c.notify or "off", "1;33"))
    print("  auto-open       " .. g(c.auto_open or "off", "1;33"))
    print("")
    local rows = { "default limit", "toggle notify (watch default)",
      "toggle auto-open (open top hit after a search)", "default language",
      "wipe seen caches", "reset settings (keeps presets)",
      "default sort" }
    for i, t in ipairs(rows) do
      print("  " .. g(tostring(i), "1;33") .. "  " .. t)
    end
    print("  " .. g("0", "1;33") .. "  back")
    print("")
    local k = ask("  " .. g(">", "1;36") .. " ")
    if k == "0" then return end
    if k == "1" then
      local v = tonumber(ask("  limit (1-100) > "))
      if v then
        c.default_limit = tostring(clamp_limit(v))
        save_cfg(c)
        F.limit = clamp_limit(v)
      end
    elseif k == "2" then
      c.notify = (c.notify == "on") and "off" or "on"
      save_cfg(c)
    elseif k == "3" then
      c.auto_open = (c.auto_open == "on") and "off" or "on"
      save_cfg(c)
    elseif k == "4" then
      c.default_lang = ask("  language > ")
      save_cfg(c)
    elseif k == "5" then
      if ISWIN then
        os.execute('del /q "' .. CFG .. '\\seen_*.txt" >nul 2>nul')
      else
        os.execute("rm -f " .. sh(CFG) .. "/seen_*.txt 2>/dev/null")
      end
      print("  " .. g("wiped", "1;32"))
      slp(1)
    elseif k == "6" then
      for key in pairs(c) do
        if not key:match("^preset_") then c[key] = nil end
      end
      save_cfg(c)
      reset_f()
      print("  " .. g("reset (presets kept)", "1;32"))
      slp(1)
    elseif k == "7" then
      local s = ask("  sort (stars/forks/updated/help-wanted-issues/blank) > ")
      c.default_sort = SORTS[s] and s or ""
      save_cfg(c)
      F.sort = c.default_sort
    end
  end
end

local function do_help()
  clr() banner()
  print("  " .. g("help", "1;36"))
  hline()
  print("")
  local function row(a, b) print("  " .. g(a, "1;33") .. "  " .. b) end
  row("search ", "type words, hit enter. n/p change page, r reads a readme")
  row("filters", "language, sort, stars, forks, age, license, topic, limit")
  row("presets", "saved searches with their filters")
  row("watch  ", "loop and show only repos you have not seen")
  row("favs   ", "saved repos")
  row("history", "last 30 searches")
  row("token  ", "paste one to raise the rate limit, check its scopes")
  row("settings", "defaults and cache control")
  print("")
  print("  " .. g("scripting", "1;33") .. "   ghfind --help")
  print("")
  print("  " .. g("files", "1;33"))
  for _, f in ipairs({ "token", "config.txt", "history.txt", "favs.txt",
                       "seen_*.txt" }) do
    print("  " .. CFG .. SEP .. f)
  end
  print("")
  print("  " .. g("license", "1;33") .. "  MIT")
  print("")
  ask("  [enter]")
end

---------------------------------------------------------------------
-- command line mode
---------------------------------------------------------------------

local USAGE = [[
ghfind ]] .. VERSION .. [[  - GitHub repository search

usage:
  ghfind                          interactive menu
  ghfind [options] QUERY...       one-shot search

search options:
  -l, --lang LANG        language (lua, rust, "vim script")
  -s, --sort KEY         stars | forks | updated | help-wanted-issues
      --min-stars N      minimum stars
      --min-forks N      minimum forks
      --max-age DAYS     pushed within the last DAYS days
      --license SPDX     mit, apache-2.0, gpl-3.0 ...
  -t, --topic TOPIC      repeatable, or comma separated
      --no-archived      hide archived repos
      --archived-only    only archived repos
  -n, --limit N          results per page, 1-100 (default 5)
  -p, --page N           page number (GitHub serves the first 1000 hits)

output:
      --json             machine readable
      --plain            tab separated: name stars lang pushed url
      --no-color         no ANSI colors (NO_COLOR also works)
      --open             open the top result in the browser
      --seen             show only repos not seen before for this query

other:
      --readme OWNER/REPO  print a repo readme
      --check-token        audit the token's scopes
      --recommend          how to make a safe token
      --clear-seen         delete all seen caches
  -V, --version
  -h, --help

exit codes: 0 ok, 1 error or nothing found, 2 bad usage]]

local function die(msg, code)
  io.stderr:write("ghfind: ", msg, "\n")
  os.exit(code or 1)
end

local function item_json(r)
  return {
    full_name = r.fn, url = r.url, clone_url = r.clone,
    description = r.ds, language = (r.lg ~= "-") and r.lg or nil,
    stars = r.st, forks = r.fk, open_issues = r.iss, watchers = r.wat,
    size_kb = r.sz, license = (r.license ~= "-") and r.license or nil,
    created = r.created, updated = r.updated, pushed = r.pushed,
    homepage = (r.homepage ~= "") and r.homepage or nil,
    default_branch = r.branch, archived = r.archived, fork = r.fork,
    topics = r.topics,
  }
end

local function parse_args(argv)
  local o = { q = {}, f = copy_f(F), page = 1 }
  local i = 1
  local function val(name, inline)
    if inline ~= nil then return inline end
    i = i + 1
    if argv[i] == nil then die("missing value for " .. name, 2) end
    return argv[i]
  end
  while i <= #argv do
    local a = argv[i]
    local name, inline = a:match("^(%-%-[%w%-]+)=(.*)$")
    name = name or a
    if name == "-h" or name == "--help" then o.help = true
    elseif name == "-V" or name == "--version" then o.version = true
    elseif name == "-l" or name == "--lang" then o.f.lang = val(name, inline)
    elseif name == "-s" or name == "--sort" then
      local s = val(name, inline)
      if not SORTS[s] then die("unknown sort: " .. s, 2) end
      o.f.sort = s
    elseif name == "--min-stars" then o.f.stars = num_or_empty(val(name, inline))
    elseif name == "--min-forks" then o.f.forks = num_or_empty(val(name, inline))
    elseif name == "--max-age" then o.f.age = num_or_empty(val(name, inline))
    elseif name == "--license" then o.f.license = val(name, inline):lower()
    elseif name == "-t" or name == "--topic" then
      local t = val(name, inline):lower()
      o.f.topic = (o.f.topic ~= "" and (o.f.topic .. ",") or "") .. t
    elseif name == "--no-archived" then o.f.arch = "exclude"
    elseif name == "--archived-only" then o.f.arch = "only"
    elseif name == "-n" or name == "--limit" then
      local n = tonumber(val(name, inline))
      if not n then die("limit must be a number", 2) end
      o.f.limit = clamp_limit(n)
    elseif name == "-p" or name == "--page" then
      local n = tonumber(val(name, inline))
      if not n or n < 1 then die("page must be 1 or more", 2) end
      o.page = math.floor(n)
    elseif name == "--json" then o.json = true
    elseif name == "--plain" then o.plain = true
    elseif name == "--no-color" then COLOR = false
    elseif name == "--open" then o.open = true
    elseif name == "--seen" then o.seen = true
    elseif name == "--readme" then o.readme = val(name, inline)
    elseif name == "--check-token" then o.check = true
    elseif name == "--recommend" then o.recommend = true
    elseif name == "--clear-seen" then o.clear_seen = true
    elseif name == "--" then
      for k = i + 1, #argv do o.q[#o.q + 1] = argv[k] end
      break
    elseif a:sub(1, 1) == "-" and #a > 1 then
      die("unknown option: " .. a .. " (try --help)", 2)
    else
      o.q[#o.q + 1] = a
    end
    i = i + 1
  end
  return o
end

local function clear_seen()
  if ISWIN then
    os.execute('del /q "' .. CFG .. '\\seen_*.txt" >nul 2>nul')
  else
    os.execute("rm -f " .. sh(CFG) .. "/seen_*.txt 2>/dev/null")
  end
end

-- returns true when it handled the command line (and never returns),
-- false when the interactive menu should start
local function cli(argv)
  if #argv == 0 then return false end
  local o = parse_args(argv)
  if o.help then print(USAGE) os.exit(0) end
  if o.version then print("ghfind " .. VERSION) os.exit(0) end
  if o.recommend then print_recommend() os.exit(0) end
  if o.check then os.exit(token_report()) end
  if o.clear_seen then
    clear_seen()
    print("seen caches cleared")
    os.exit(0)
  end
  if o.readme then
    local text, err = fetch_readme(o.readme)
    if not text then die(tostring(err)) end
    io.write(text, "\n")
    os.exit(0)
  end
  local q = table.concat(o.q, " ")
  if trim(q) == "" then die("no query given (try --help)", 2) end

  local items, total, pages = search(q, o.f, o.page)
  if not items then die(tostring(total)) end

  local shown = items
  if o.seen then
    local sp = seen_path(q)
    local set, order = seen_load(sp)
    shown = {}
    local names = {}
    for _, r in ipairs(items) do
      if not set[r.fn] then shown[#shown + 1] = r end
      names[#names + 1] = r.fn
    end
    seen_add(sp, set, order, names)
  end

  if o.json then
    local out = {}
    for _, r in ipairs(shown) do out[#out + 1] = item_json(r) end
    print(jenc({ query = q, total = total, page = o.page, pages = pages,
                 items = out }))
  elseif o.plain then
    for _, r in ipairs(shown) do
      print(table.concat({ r.fn, r.st, r.lg, r.pushed, r.url }, "\t"))
    end
  else
    print("")
    print("  " .. g("query", "2") .. "  " .. g(q, "1;33"))
    print("  " .. g(nb(total) .. " total, page " .. o.page .. "/" .. pages, "2"))
    print("")
    show(shown, #shown, (o.page - 1) * clamp_limit(o.f.limit) + 1)
  end
  if o.open and shown[1] then open_url(shown[1].url) end
  os.exit(#shown > 0 and 0 or 1)
end

---------------------------------------------------------------------
-- main
---------------------------------------------------------------------

do
  local c0 = load_cfg()
  if c0.default_limit then F.limit = clamp_limit(c0.default_limit) end
  if c0.default_lang and c0.default_lang ~= "" then F.lang = c0.default_lang end
  if c0.default_sort and SORTS[c0.default_sort] then F.sort = c0.default_sort end
end

local argv = arg or {}
cli(argv)

if ISWIN then os.execute("chcp 65001 >nul 2>nul") end

while true do
  clr() banner()
  local menu = { "search", "filters", "presets", "watch", "favorites",
                 "history", "token", "settings", "help" }
  for i, t in ipairs(menu) do
    print("  " .. g(tostring(i), "1;33") .. "  " .. t)
  end
  print("  " .. g("c", "1;33") .. "  clear screen")
  print("  " .. g("0", "1;33") .. "  exit")
  print("")
  local k = ask("  " .. g(">", "1;36") .. " ")
  if k == "0" or k == "q" then
    clr() print("  bye") print("")
    break
  elseif k == "1" then do_search()
  elseif k == "2" then do_filters()
  elseif k == "3" then do_presets()
  elseif k == "4" then do_watch()
  elseif k == "5" then do_favs()
  elseif k == "6" then do_hist()
  elseif k == "7" then do_token()
  elseif k == "8" then do_settings()
  elseif k == "9" then do_help()
  elseif k == "c" then clr()
  end
end
