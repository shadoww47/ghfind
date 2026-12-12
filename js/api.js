// GitHub REST client: caching, rate-limit tracking, readable errors
import { token, emit } from './store.js';

const BASE = 'https://api.github.com';
export const rate = {};            // { core:{limit,remaining,reset}, search:{...} }

export class ApiError extends Error {
  constructor(msg, status = 0, extra = {}) { super(msg); this.status = status; Object.assign(this, extra); }
}

const cache = new Map();
const MAX_CACHE = 300;

function readRate(res) {
  const lim = res.headers.get('x-ratelimit-limit');
  if (lim == null) return;
  const key = res.headers.get('x-ratelimit-resource') || 'core';
  rate[key] = { limit: +lim, remaining: +res.headers.get('x-ratelimit-remaining'), reset: +res.headers.get('x-ratelimit-reset') * 1000 };
  emit('rate', key);
}

export function parseLink(v) {
  const out = {};
  for (const part of (v || '').split(',')) {
    const m = part.match(/<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="(\w+)"/);
    if (m) out[m[2]] = +m[1];
  }
  return out;
}

function explain(res, body) {
  const msg = body?.message || res.statusText || 'request failed';
  const remaining = res.headers.get('x-ratelimit-remaining');
  const reset = +res.headers.get('x-ratelimit-reset') * 1000;
  if (res.status === 401) return new ApiError('Your token was rejected. Remove or replace it in Settings.', 401);
  if (res.status === 429 || (res.status === 403 && (remaining === '0' || /rate limit/i.test(msg)))) {
    const mins = reset ? Math.max(1, Math.ceil((reset - Date.now()) / 60000)) : 1;
    return new ApiError(`Rate limited. Try again in about ${mins} min, or add a token in Settings for higher limits.`, 429, { reset });
  }
  if (res.status === 403 && /authenticat/i.test(msg)) return new ApiError('This needs a token. Add one in Settings (no scopes required).', 403, { needsToken: true });
  if (res.status === 422) return new ApiError(body?.errors?.[0]?.message || 'GitHub could not run that query.', 422);
  if (res.status === 404) return new ApiError('Not found.', 404);
  if (res.status === 451) return new ApiError('GitHub blocked this repository for legal reasons.', 451);
  return new ApiError(msg, res.status);
}

/** GET a GitHub API path. Returns { data, res, status, link }. */
export async function gh(path, o = {}) {
  const { params, accept, signal, ttl = 300000, raw = false, fresh = false } = o;
  let url = path.startsWith('http') ? path : BASE + path;
  if (params) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== '' && v != null) q.set(k, v);
    const s = q.toString(); if (s) url += (url.includes('?') ? '&' : '?') + s;
  }
  const key = url + '|' + (accept || '') + '|' + (token.get() ? 't' : '');
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.t < ttl) return hit.v;

  const headers = { Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const t = token.get();
  if (t) headers.Authorization = 'Bearer ' + t;
  let res;
  try { res = await fetch(url, { headers, signal }); }
  catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(navigator.onLine ? 'Network error. Could not reach GitHub.' : 'You are offline.', 0, { offline: !navigator.onLine });
  }
  readRate(res);
  if (res.status === 202) return { data: null, res, status: 202, link: {} };
  if (!res.ok) {
    let body = {};
    try { body = await res.json(); } catch {}
    throw explain(res, body);
  }
  const data = raw ? await res.text() : res.status === 204 ? null : await res.json();
  const v = { data, res, status: res.status, link: parseLink(res.headers.get('link')) };
  cache.set(key, { t: Date.now(), v });
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
  return v;
}

export const clearCache = () => cache.clear();
export const hasToken = () => !!token.get();
