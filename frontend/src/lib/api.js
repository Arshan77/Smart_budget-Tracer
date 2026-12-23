// API client. Access token lives only in memory; refresh token is an httpOnly cookie
// the browser sends automatically. A 401 triggers one silent refresh + retry.
const BASE = import.meta.env.VITE_API_URL || '/api';

let accessToken = null;
let adminToken = null;
let refreshHandler = null;
let onAuthLost = null;

export const setAccessToken = (t) => { accessToken = t; };
// Admin screens use their own token so signing in as admin never clobbers a user session (and vice versa).
export const setAdminToken = (t) => { adminToken = t; };
const tokenFor = (path) => (path.startsWith('/admin') ? adminToken : accessToken);
export const setRefreshHandler = (fn) => { refreshHandler = fn; };
export const setOnAuthLost = (fn) => { onAuthLost = fn; };

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function rawRequest(path, { method = 'GET', body, headers = {}, auth = true, raw = false } = {}) {
  const h = { ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const tok = auth ? tokenFor(path) : null;
  if (tok) h.Authorization = `Bearer ${tok}`;
  const res = await fetch(BASE + path, {
    method,
    credentials: 'include',
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (raw) return res;
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  return { res, data };
}

async function request(path, opts = {}) {
  let { res, data } = await rawRequest(path, opts);
  if (res.status === 401 && opts.auth !== false && !opts._retried && refreshHandler) {
    opts._retried = true;
    // refreshHandler resolves to { token, user } or null
    const refreshed = await refreshHandler();
    if (refreshed?.token) {
      if (path.startsWith('/admin')) setAdminToken(refreshed.token); else setAccessToken(refreshed.token);
      ({ res, data } = await rawRequest(path, opts));
    } else {
      onAuthLost?.();
    }
  }
  if (!res.ok) {
    const msg = data?.error || (res.status === 429 ? 'Too many attempts. Try again shortly.' : 'Something went wrong. Please try again.');
    throw new ApiError(res.status, msg);
  }
  return data;
}

export const api = {
  get: (p, o) => request(p, { ...o, method: 'GET' }),
  post: (p, body, o) => request(p, { ...o, method: 'POST', body }),
  put: (p, body, o) => request(p, { ...o, method: 'PUT', body }),
  patch: (p, body, o) => request(p, { ...o, method: 'PATCH', body }),
  del: (p, o) => request(p, { ...o, method: 'DELETE' }),
};

/**
 * POST a chat message and consume the server SSE stream.
 * Returns an async function to cancel the stream.
 */
export async function streamChat(sessionId, message, { onDelta, onDone, onError }) {
  const res = await fetch(`${BASE}/chat/sessions/${sessionId}/messages`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    body: JSON.stringify({ message }),
  });
  if (!res.ok) {
    let msg = 'AI request failed';
    try { msg = (await res.json()).error || msg; } catch { /* */ }
    throw new ApiError(res.status, msg);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload) continue;
      try {
        const evt = JSON.parse(payload);
        if (evt.text) { full += evt.text; onDelta?.(full); }
        if (evt.error) { onError?.(evt.error); return full; }
        if (evt.done) { onDone?.(full); return full; }
      } catch { /* ignore */ }
    }
  }
  onDone?.(full);
  return full;
}
