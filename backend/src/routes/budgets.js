const express = require('express');
const { prisma } = require('../lib/db');
const { parsePositiveCents } = require('../lib/money');
const { budgetStatus, monthRange, summarize } = require('../lib/ledger');
const { asyncRoute, bad, notFound, clampStr } = require('../lib/http');
const { EXPENSE } = require('../lib/categories');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncRoute(async (req, res) => {
  const range = monthRange(req.query.month);
  const [budgets, txs] = await Promise.all([
    prisma.budget.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'asc' } }),
    prisma.transaction.findMany({
      where: { userId: req.user.id, type: 'expense', date: { gte: range.start, lt: range.end } },
      select: { amountCents: true, type: true, category: true, date: true },
    }),
  ]);
  const { byCategory } = summarize(txs);
  const items = budgets.map((b) => ({
    id: b.id,
    category: b.category,
    ...budgetStatus(b.limitCents, byCategory[b.category] || 0),
  }));
  // categories that have spending but no budget yet, so the UI can offer to set one
  const unbudgeted = Object.keys(byCategory)
    .filter((c) => !budgets.some((b) => b.category === c))
    .map((c) => ({ category: c, spentCents: byCategory[c] }));
  res.json({ month: range.key, budgets: items, unbudgeted });
}));

router.post('/', asyncRoute(async (req, res) => {
  const category = clampStr(req.body?.category, 40).toLowerCase();
  if (!EXPENSE.includes(category)) throw bad('Unknown expense category');
  const limitCents = parsePositiveCents(req.body?.limit);
  if (limitCents === null) throw bad('Limit must be a positive number');
  const budget = await prisma.budget.upsert({
    where: { userId_category: { userId: req.user.id, category } },
    update: { limitCents },
    create: { userId: req.user.id, category, limitCents },
  });
  res.json({ budget });
}));

router.delete('/:category', asyncRoute(async (req, res) => {
  const category = clampStr(req.params.category, 40).toLowerCase();
  const deleted = await prisma.budget.deleteMany({ where: { userId: req.user.id, category } });
  if (deleted.count === 0) throw notFound('Budget not found');
  res.json({ ok: true });
}));

module.exports = router;
