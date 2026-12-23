// Auth core: password hashing, signed access tokens, httpOnly refresh cookies.
// Access token: short-lived JWT (15m) sent as `Authorization: Bearer ...`, kept in memory by the SPA.
// Refresh token: random opaque token stored as httpOnly cookie; only its SHA-256 hash is in DB.

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { prisma } = require('./db');

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const REFRESH_TTL_SHORT_MS = 12 * 60 * 60 * 1000; // "don't keep me signed in"
const REFRESH_COOKIE = 'ss_refresh';

function getSecrets() {
  const access = process.env.JWT_ACCESS_SECRET;
  const refresh = process.env.JWT_REFRESH_SECRET;
  if (!access || !refresh || access.length < 32 || refresh.length < 32) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set to 32+ char random strings');
  }
  return { access, refresh };
}

function signAccess(user) {
  const { access } = getSecrets();
  return jwt.sign({ sub: user.id, role: user.role, tv: user.tokenVersion }, access, {
    expiresIn: ACCESS_TTL_SECONDS,
    issuer: 'smartsaver',
  });
}

function verifyAccess(token) {
  const { access } = getSecrets();
  return jwt.verify(token, access, { issuer: 'smartsaver' });
}

const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

async function issueRefresh(user, { remember = true, req = null } = {}) {
  const token = crypto.randomBytes(48).toString('base64url');
  const expiresAt = new Date(Date.now() + (remember ? REFRESH_TTL_MS : REFRESH_TTL_SHORT_MS));
  await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt,
      remember: !!remember,
      userAgent: (req?.headers?.['user-agent'] || '').slice(0, 255),
      ip: (req?.ip || '').slice(0, 64),
    },
  });
  return { token, expiresAt, maxAge: remember ? REFRESH_TTL_MS : REFRESH_TTL_SHORT_MS };
}

/** Rotate: verify old refresh token, revoke it, issue a new one. Returns { user, token, ... } or null. */
async function rotateRefresh(oldToken, { req = null } = {}) {
  if (!oldToken) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(oldToken) }, include: { user: true } });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  // consume the old token atomically — a replay of an already-rotated token fails
  const consumed = await prisma.session.deleteMany({ where: { id: session.id } });
  if (consumed.count === 0) return null;
  const user = session.user;
  if (user.status !== 'ACTIVE') return null;
  const next = await issueRefresh(user, { remember: session.remember, req });
  return { user, ...next };
}

async function revokeRefresh(token) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } }).catch(() => {});
}

async function revokeAllSessions(userId) {
  await prisma.session.deleteMany({ where: { userId } });
}

function setRefreshCookie(res, token, maxAgeMs) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: maxAgeMs,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/api/auth' });
}

module.exports = {
  ACCESS_TTL_SECONDS,
  REFRESH_COOKIE,
  getSecrets,
  signAccess,
  verifyAccess,
  issueRefresh,
  rotateRefresh,
  revokeRefresh,
  revokeAllSessions,
  setRefreshCookie,
  clearRefreshCookie,
};
