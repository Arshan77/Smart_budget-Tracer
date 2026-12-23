const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { prisma } = require('../lib/db');
const { signAccess, revokeAllSessions, clearRefreshCookie, REFRESH_COOKIE, revokeRefresh } = require('../lib/auth');
const { asyncRoute, bad, notFound, forbidden, clampStr, isNonEmptyString } = require('../lib/http');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();
// Every admin route requires a verified ADMIN JWT. Nothing here trusts a client flag.
router.use(authenticate, requireAdmin);

const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, status: u.status,
  lastLoginAt: u.lastLoginAt, createdAt: u.createdAt,
  _count: u._count,
});

async function audit(req, action, targetId = null, detail = null) {
  await prisma.auditLog.create({
    data: { actorId: req.user.id, actorEmail: req.user.email, action, targetId, detail: detail ? String(detail).slice(0, 500) : null, ip: (req.ip || '').slice(0, 64) },
  }).catch(() => {});
}

router.get('/stats', asyncRoute(async (req, res) => {
  const [totalUsers, activeUsers, disabledUsers, admins, txCount, goalCount, sessions, recentUsers, recentTx, announcements] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: 'ACTIVE' } }),
    prisma.user.count({ where: { status: 'DISABLED' } }),
    prisma.user.count({ where: { role: 'ADMIN' } }),
    prisma.transaction.count(),
    prisma.savingsGoal.count(),
    prisma.session.count({ where: { expiresAt: { gt: new Date() } } }),
    prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 200, select: { createdAt: true } }),
    prisma.transaction.findMany({ orderBy: { createdAt: 'desc' }, take: 200, select: { createdAt: true, amountCents: true } }),
    prisma.announcement.findFirst({ where: { active: true }, orderBy: { createdAt: 'desc' } }),
  ]);
  // signups per week (last 8 weeks) from the recent sample
  const now = new Date();
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    const start = new Date(now); start.setDate(start.getDate() - (i + 1) * 7); start.setHours(0, 0, 0, 0);
    const end = new Date(now); end.setDate(end.getDate() - i * 7); end.setHours(0, 0, 0, 0);
    weeks.push({ start: start.toISOString().slice(5, 10), count: recentUsers.filter((u) => u.createdAt >= start && u.createdAt < end).length });
  }
  const totalTxPaise = recentTx.reduce((s, t) => s + t.amountCents, 0);
  res.json({
    totalUsers, activeUsers, disabledUsers, admins, txCount, goalCount, activeSessions: sessions,
    weeks, recentTxVolumeCents: totalTxPaise,
    announcement: announcements?.message || null,
    aiConfigured: !!process.env.GEMINI_API_KEY,
    uptimeSeconds: Math.round(process.uptime()),
  });
}));

router.get('/users', asyncRoute(async (req, res) => {
  const q = clampStr(req.query.q, 80).toLowerCase();
  const status = ['ACTIVE', 'DISABLED'].includes(req.query.status) ? req.query.status : undefined;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(50, Math.max(5, parseInt(req.query.pageSize, 10) || 10));
  const where = {
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }] } : {}),
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true, name: true, email: true, role: true, status: true, lastLoginAt: true, createdAt: true,
        _count: { select: { transactions: true, savingsGoals: true, budgets: true } },
      },
    }),
  ]);
  res.json({ users: users.map(publicUser), total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) });
}));

router.get('/users/:id', asyncRoute(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    select: {
      id: true, name: true, email: true, role: true, status: true, lastLoginAt: true, createdAt: true,
      _count: { select: { transactions: true, savingsGoals: true, budgets: true } },
    },
  });
  if (!user) throw notFound('User not found');
  res.json({ user: publicUser(user) });
}));

// Toggle active/disabled. Revokes every session and bumps tokenVersion so access is cut immediately.
router.patch('/users/:id/status', asyncRoute(async (req, res) => {
  const status = req.body?.status;
  if (!['ACTIVE', 'DISABLED'].includes(status)) throw bad('Status must be ACTIVE or DISABLED');
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw notFound('User not found');
  if (target.id === req.user.id) throw bad('You cannot disable your own account');
  if (target.role === 'ADMIN') throw forbidden('Admin accounts cannot be disabled from the panel');
  const user = await prisma.user.update({
    where: { id: target.id },
    data: { status, ...(status === 'DISABLED' ? { tokenVersion: { increment: 1 } } : {}) },
    select: { id: true, name: true, email: true, role: true, status: true, lastLoginAt: true, createdAt: true, _count: { select: { transactions: true, savingsGoals: true, budgets: true } } },
  });
  if (status === 'DISABLED') await revokeAllSessions(target.id);
  await audit(req, status === 'DISABLED' ? 'USER_DISABLED' : 'USER_ENABLED', target.id, target.email);
  res.json({ user: publicUser(user) });
}));

// Reset password: sets a temporary password and revokes sessions.
router.post('/users/:id/reset-password', asyncRoute(async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw notFound('User not found');
  if (target.role === 'ADMIN' && target.id !== req.user.id) throw forbidden('Admin accounts cannot be reset from here');
  // randomBytes for a cryptographically strong temporary password (no Math.random)
  const tempPassword = req.body?.password || `Ss-${crypto.randomBytes(8).toString('base64url')}`;
  if (typeof tempPassword !== 'string' || tempPassword.length < 8) throw bad('Temporary password must be 8+ characters');
  const passwordHash = await bcrypt.hash(tempPassword, 12);
  await prisma.user.update({ where: { id: target.id }, data: { passwordHash, tokenVersion: { increment: 1 }, failedAttempts: 0, lockedUntil: null } });
  await revokeAllSessions(target.id);
  await audit(req, 'PASSWORD_RESET', target.id, target.email);
  res.json({ ok: true, temporaryPassword: tempPassword, message: 'Share this temporary password securely. All sessions were signed out.' });
}));

// Soft-delete is not needed: delete removes the user and cascade removes their data.
router.delete('/users/:id', asyncRoute(async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw notFound('User not found');
  if (target.id === req.user.id) throw bad('You cannot delete your own account');
  if (target.role === 'ADMIN') throw forbidden('Admin accounts cannot be deleted from the panel');
  await revokeAllSessions(target.id);
  await prisma.user.delete({ where: { id: target.id } });
  await audit(req, 'USER_DELETED', target.id, target.email);
  res.json({ ok: true });
}));

router.get('/audit', asyncRoute(async (req, res) => {
  const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  res.json({ logs });
}));

router.post('/announcements', asyncRoute(async (req, res) => {
  const message = clampStr(req.body?.message, 240);
  if (!isNonEmptyString(message)) throw bad('Message is required');
  await prisma.announcement.updateMany({ where: { active: true }, data: { active: false } });
  const ann = await prisma.announcement.create({ data: { message, active: true } });
  await audit(req, 'ANNOUNCEMENT_SET', ann.id, message);
  res.status(201).json({ announcement: ann });
}));

router.get('/announcements', asyncRoute(async (req, res) => {
  const ann = await prisma.announcement.findFirst({ where: { active: true }, orderBy: { createdAt: 'desc' } });
  res.json({ announcement: ann });
}));

module.exports = router;
