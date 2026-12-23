// Small HTTP helpers shared by routes: async wrapper, validation, safe JSON.

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const bad = (msg = 'Invalid request', extra) => new HttpError(400, msg, extra);
const unauthorized = (msg = 'Please sign in') => new HttpError(401, msg);
const forbidden = (msg = 'You do not have access to this') => new HttpError(403, msg);
const notFound = (msg = 'Not found') => new HttpError(404, msg);
const tooMany = (msg = 'Too many attempts. Try again later.') => new HttpError(429, msg);

/** Wrap an async route so rejections reach the error handler. */
const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---- tiny validator (no external dep) ----
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const clampStr = (v, max) => String(v ?? '').trim().slice(0, max);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normalizeEmail = (e) => String(e || '').trim().toLowerCase();

function validEmail(e) {
  return typeof e === 'string' && e.length <= 254 && EMAIL_RE.test(e);
}

function strongPassword(p) {
  return typeof p === 'string' && p.length >= 8 && p.length <= 128 && /[A-Za-z]/.test(p) && /\d/.test(p);
}

/** Parse a date input; accepts ISO strings and YYYY-MM-DD. Returns Date or null. */
function parseDate(v) {
  if (v === undefined || v === null || v === '') return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v !== 'string') return null;
  // date-only strings: treat as local noon to avoid timezone day-shift
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const d = new Date(`${v}T12:00:00`);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

module.exports = {
  HttpError, bad, unauthorized, forbidden, notFound, tooMany, asyncRoute,
  isNonEmptyString, clampStr, validEmail, normalizeEmail, strongPassword, parseDate,
};
