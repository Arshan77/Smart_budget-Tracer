const express = require('express');
const { prisma } = require('../lib/db');
const { parsePositiveCents } = require('../lib/money');
const { asyncRoute, bad, notFound, clampStr, isNonEmptyString, parseDate } = require('../lib/http');
const { EXPENSE, INCOME, PAYMENT_METHODS } = require('../lib/categories');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

const CATEGORIES = { expense: EXPENSE, income: INCOME };

function readTransaction(body, { partial = false } = {}) {
  const out = {};
  if (!partial || body.title !== undefined) {
    const title = clampStr(body.title, 120);
    if (!isNonEmptyString(title)) throw bad('Title is required');
    out.title = title;
  }
  if (!partial || body.type !== undefined) {
    if (!['income', 'expense'].includes(body.type)) throw bad('Type must be income or expense');
    out.type = body.type;
  }
  if (!partial || body.amount !== undefined) {
    const cents = parsePositiveCents(body.amount);
    if (cents === null) throw bad('Amount must be a positive number');
    out.amountCents = cents;
  }
  if (!partial || body.category !== undefined) {
    const cat = clampStr(body.category, 40).toLowerCase();
    const allowed = CATEGORIES[out.type] || [...EXPENSE, ...INCOME];
    if (!allowed.includes(cat)) throw bad(`Unknown category for ${out.type || 'transaction'}`);
    out.category = cat;
  }
  if (body.paymentMethod !== undefined) {
    const pm = clampStr(body.paymentMethod, 20);
    if (!PAYMENT_METHODS.includes(pm)) throw bad('Unknown payment method');
    out.paymentMethod = pm;
  }
  if (!partial || body.date !== undefined) {
    const d = body.date === undefined || body.date === '' ? new Date() : parseDate(body.date);
    if (!d) throw bad('Invalid date');
    if (d.getFullYear() < 2000 || d.getFullYear() > 2100) throw bad('Date is out of range');
    out.date = d;
  }
  return out;
}

router.get('/', asyncRoute(async (req, res) => {
  const where = { userId: req.user.id };
  if (req.query.type && ['income', 'expense'].includes(req.query.type)) where.type = req.query.type;
  if (req.query.category) where.category = String(req.query.category).toLowerCase();
  const from = parseDate(req.query.from);
  const to = parseDate(req.query.to);
  if (from || to) {
    where.date = {};
    if (from) where.date.gte = from;
    if (to) { const end = new Date(to); end.setHours(23, 59, 59, 999); where.date.lte = end; }
  }
  const rows = await prisma.transaction.findMany({ where, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], take: 1000 });
  res.json({ transactions: rows });
}));

router.post('/', asyncRoute(async (req, res) => {
  const data = readTransaction(req.body || {});
  const created = await prisma.transaction.create({ data: { ...data, userId: req.user.id } });
  res.status(201).json({ transaction: created });
}));

router.put('/:id', asyncRoute(async (req, res) => {
  const existing = await prisma.transaction.findFirst({ where: { id: req.params.id, userId: req.user.id } });
  if (!existing) throw notFound('Transaction not found');
  const patch = readTransaction(req.body || {}, { partial: true });
  // if type changes without new category, validate old category against new type
  if (patch.type && !patch.category) {
    const allowed = CATEGORIES[patch.type] || [];
    if (!allowed.includes(existing.category)) throw bad('Pick a category that matches the new type');
  }
  const updated = await prisma.transaction.update({ where: { id: existing.id }, data: patch });
  res.json({ transaction: updated });
}));

router.delete('/:id', asyncRoute(async (req, res) => {
  const deleted = await prisma.transaction.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
  if (deleted.count === 0) throw notFound('Transaction not found');
  res.json({ ok: true });
}));

module.exports = router;
