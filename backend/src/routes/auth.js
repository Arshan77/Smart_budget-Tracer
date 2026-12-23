const express = require('express');
const bcrypt = require('bcryptjs');
const { prisma } = require('../lib/db');
const {
  signAccess, issueRefresh, rotateRefresh, revokeRefresh, revokeAllSessions,
  setRefreshCookie, clearRefreshCookie, REFRESH_COOKIE,
} = require('../lib/auth');
const { asyncRoute, bad, unauthorized, tooMany, normalizeEmail, validEmail, strongPassword, clampStr, isNonEmptyString } = require('../lib/http');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
const BCRYPT_ROUNDS = 12;
// constant-time-ish dummy hash so unknown emails take similar time to known ones
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_ROUNDS);

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt });

async function loginUser(req, res) {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const remember = req.body?.remember !== false;
  if (!validEmail(email) || !password) throw bad('Enter your email and password');

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH).catch(() => {});
    throw unauthorized('Invalid email or password');
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    throw tooMany(`Too many failed attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`);
  }
  const ok = await bcrypt.compare(password, user.passwordHash).catch(() => false);
  if (!ok) {
    const failed = user.failedAttempts + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedAttempts: failed >= MAX_FAILED ? 0 : failed,
        lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MS) : null,
      },
    });
    throw unauthorized('Invalid email or password');
  }
  if (user.status !== 'ACTIVE') throw unauthorized('This account has been deactivated. Contact an administrator.');

  await prisma.user.update({ where: { id: user.id }, data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } });
  const refresh = await issueRefresh(user, { remember, req });
  setRefreshCookie(res, refresh.token, refresh.maxAge);
  return { token: signAccess(user), user: publicUser(user) };
}

router.post('/register', asyncRoute(async (req, res) => {
  const name = clampStr(req.body?.name, 80);
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!isNonEmptyString(name) || name.length < 2) throw bad('Please enter your name');
  if (!validEmail(email)) throw bad('Please enter a valid email address');
  if (!strongPassword(password)) throw bad('Password must be 8+ characters and include a letter and a number');

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw bad('An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // Public signup can only ever create a USER. Admin accounts are seeded via script.
  const user = await prisma.user.create({ data: { name, email, passwordHash, role: 'USER' } });
  const refresh = await issueRefresh(user, { remember: true, req });
  setRefreshCookie(res, refresh.token, refresh.maxAge);
  res.status(201).json({ token: signAccess(user), user: publicUser(user) });
}));

router.post('/login', asyncRoute(async (req, res) => {
  res.json(await loginUser(req, res));
}));

// Admin login: same credential check, but refuses non-admin accounts without revealing which.
router.post('/admin/login', asyncRoute(async (req, res) => {
  const result = await loginUser(req, res);
  if (result.user.role !== 'ADMIN') {
    await prisma.session.deleteMany({ where: { userId: result.user.id } }).catch(() => {});
    clearRefreshCookie(res);
    throw unauthorized('Invalid admin credentials');
  }
  res.json(result);
}));

router.post('/refresh', asyncRoute(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  const rotated = await rotateRefresh(token, { req });
  if (!rotated) {
    clearRefreshCookie(res);
    throw unauthorized('Session expired');
  }
  setRefreshCookie(res, rotated.token, rotated.maxAge);
  res.json({ token: signAccess(rotated.user), user: publicUser(rotated.user) });
}));

router.post('/logout', asyncRoute(async (req, res) => {
  await revokeRefresh(req.cookies?.[REFRESH_COOKIE]);
  clearRefreshCookie(res);
  res.json({ ok: true });
}));

router.get('/me', authenticate, asyncRoute(async (req, res) => {
  res.json({ user: publicUser(req.user) });
}));

router.post('/logout-all', authenticate, asyncRoute(async (req, res) => {
  await revokeAllSessions(req.user.id);
  await prisma.user.update({ where: { id: req.user.id }, data: { tokenVersion: { increment: 1 } } });
  clearRefreshCookie(res);
  res.json({ ok: true });
}));

module.exports = router;
