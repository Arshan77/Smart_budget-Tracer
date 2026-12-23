// Route guards. Every protected route resolves the real user from DB on each request,
// so disabling an account or bumping tokenVersion takes effect immediately.

const { prisma } = require('../lib/db');
const { verifyAccess } = require('../lib/auth');
const { unauthorized, forbidden } = require('../lib/http');

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return next(unauthorized());
    let payload;
    try {
      payload = verifyAccess(token);
    } catch {
      return next(unauthorized('Session expired'));
    }
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, role: true, status: true, tokenVersion: true, createdAt: true },
    });
    if (!user || user.status !== 'ACTIVE' || user.tokenVersion !== payload.tv) {
      return next(unauthorized('Session is no longer valid'));
    }
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== 'ADMIN') return next(forbidden('Admin access required'));
  next();
}

module.exports = { authenticate, requireAdmin };
