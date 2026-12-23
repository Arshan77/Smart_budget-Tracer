require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { HttpError } = require('./lib/http');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

const isProd = process.env.NODE_ENV === 'production';
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean);

app.use(helmet({
  contentSecurityPolicy: isProd ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      frameAncestors: ["'none'"],
    },
  } : false,
  crossOriginResourcePolicy: { policy: 'same-site' },
}));

// Allow configured origins, plus same-origin requests (the SPA served from the same host,
// or behind Vercel's rewrite where the public host arrives as x-forwarded-host).
const sameOrigin = (req, origin) => {
  try {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    return !!host && new URL(origin).host === host;
  } catch { return false; }
};
app.use(cors((req, cb) => {
  const origin = req.headers.origin;
  if (!origin || allowedOrigins.includes(origin) || sameOrigin(req, origin)) {
    return cb(null, { origin: true, credentials: true });
  }
  return cb(new HttpError(403, 'Origin not allowed'));
}));
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());

// Rate limits
const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 600, standardHeaders: true, legacyHeaders: false });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Please wait and try again.' } });
const aiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { error: 'AI rate limit reached. Try again later.' } });
app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);
app.use('/api/chat', aiLimiter);

// Health (no auth)
app.get('/api/health', (req, res) => res.json({ ok: true, uptime: Math.round(process.uptime()) }));

const mount = (prefix, mod) => {
  const router = typeof mod === 'function' ? mod : mod?.default;
  if (typeof router !== 'function') {
    const info = mod && typeof mod === 'object' ? { keys: Object.keys(mod), def: typeof mod.default } : { type: typeof mod };
    console.error('[mount failed]', prefix, JSON.stringify(info));
    throw new Error(`Route handler for ${prefix} is not a function`);
  }
  app.use(prefix, router);
};
mount('/api/auth', require('./routes/auth'));
mount('/api/transactions', require('./routes/transactions'));
mount('/api/budgets', require('./routes/budgets'));
mount('/api/savings', require('./routes/savings'));
mount('/api/summary', require('./routes/summary'));
mount('/api/chat', require('./routes/chat'));
mount('/api/admin', require('./routes/admin'));
app.get('/api/announcements/active', async (req, res, next) => {
  try {
    const { prisma } = require('./lib/db');
    const ann = await prisma.announcement.findFirst({ where: { active: true }, orderBy: { createdAt: 'desc' } });
    res.json({ announcement: ann ? { message: ann.message, createdAt: ann.createdAt } : null });
  } catch (e) { next(e); }
});

// Serve the built SPA in production (single-container deploys). On Vercel the frontend is its own service.
const dist = path.resolve(__dirname, '../../frontend/dist');
if (isProd && fs.existsSync(path.join(dist, 'index.html'))) {
  app.use(express.static(dist, { index: false, maxAge: '1y', setHeaders: (res, p) => { if (p.endsWith('index.html')) res.setHeader('Cache-Control', 'no-store'); } }));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use('/api', (req, res, next) => next(new HttpError(404, 'Not found')));
app.use((req, res, next) => next(new HttpError(404, 'Not found')));

// Central error handler — never leaks stack traces or internals in production.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (res.headersSent) return res.end();
  let status = err instanceof HttpError ? err.status : 500;
  let message = err instanceof HttpError ? err.message : 'Something went wrong. Please try again.';
  if (err?.type === 'entity.too.large') { status = 413; message = 'Request is too large'; }
  if (err?.type === 'entity.parse.failed') { status = 400; message = 'Malformed JSON'; }
  if (status >= 500) console.error('[error]', req.method, req.path, err);
  res.status(status).json({ error: message });
});

module.exports = app;
