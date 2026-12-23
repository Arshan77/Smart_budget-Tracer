const express = require('express');
const { prisma } = require('../lib/db');
const { summarize, budgetStatus, monthRange } = require('../lib/ledger');
const { progressPct, pace } = require('../lib/goals');
const { asyncRoute, parseDate } = require('../lib/http');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

/**
 * GET /api/summary?range=30d|3m|all|custom&from=&to=
 * Balance always reflects ALL-TIME records; income/expense/breakdown reflect the selected period.
 */
router.get('/', asyncRoute(async (req, res) => {
  const now = new Date();
  const range = String(req.query.range || '30d');
  let start = null;
  let end = null;
  if (range === '30d') {
    start = new Date(now); start.setDate(start.getDate() - 30); start.setHours(0, 0, 0, 0);
  } else if (range === '3m') {
    start = new Date(now); start.setMonth(start.getMonth() - 3); start.setHours(0, 0, 0, 0);
  } else if (range === 'custom') {
    start = parseDate(req.query.from);
    end = parseDate(req.query.to);
    if (end) { end = new Date(end); end.setHours(23, 59, 59, 999); }
  }

  const txSelect = { amountCents: true, type: true, category: true, date: true };
  const [allTx, periodTx, goals, budgets] = await Promise.all([
    prisma.transaction.findMany({ where: { userId: req.user.id }, select: txSelect }),
    prisma.transaction.findMany({
      where: { userId: req.user.id, ...(start || end ? { date: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}) },
      select: txSelect,
    }),
    prisma.savingsGoal.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } }),
    prisma.budget.findMany({ where: { userId: req.user.id } }),
  ]);

  const all = summarize(allTx);
  const period = summarize(periodTx);

  // current-month budget snapshot
  const mr = monthRange();
  const monthTx = allTx.filter((t) => { const d = new Date(t.date); return d >= mr.start && d < mr.end; });
  const monthSum = summarize(monthTx);
  const budgetItems = budgets.map((b) => ({ category: b.category, ...budgetStatus(b.limitCents, monthSum.byCategory[b.category] || 0) }));
  const overBudget = budgetItems.filter((b) => b.status === 'over');

  const monthProgress = Math.min(100, Math.round((now.getDate() / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()) * 100));

  res.json({
    balanceCents: all.balanceCents,
    allTime: { incomeCents: all.incomeCents, expenseCents: all.expenseCents },
    period: {
      range: ['30d', '3m', 'all', 'custom'].includes(range) ? range : '30d',
      incomeCents: period.incomeCents,
      expenseCents: period.expenseCents,
      savingsRatePct: period.savingsRatePct,
      byCategory: Object.entries(period.byCategory).map(([category, valueCents]) => ({ category, valueCents })).sort((a, b) => b.valueCents - a.valueCents),
      byDay: period.byDay,
    },
    month: {
      key: mr.key,
      dayOfMonth: now.getDate(),
      daysInMonth: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
      incomeCents: monthSum.incomeCents,
      expenseCents: monthSum.expenseCents,
      spentPctOfIncome: monthSum.incomeCents > 0 ? Math.round((monthSum.expenseCents / monthSum.incomeCents) * 1000) / 10 : null,
      idealPct: monthProgress,
      overBudget,
    },
    goals: goals.map((g) => ({
      id: g.id, title: g.title, icon: g.icon, targetCents: g.targetCents, savedCents: g.savedCents,
      targetDate: g.targetDate, progressPct: progressPct(g.savedCents, g.targetCents), pace: pace(g),
    })),
  });
}));

module.exports = router;
