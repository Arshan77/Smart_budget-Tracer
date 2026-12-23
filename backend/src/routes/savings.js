const express = require('express');
const { prisma } = require('../lib/db');
const { parsePositiveCents, toCents, format } = require('../lib/money');
const { allocate, progressPct, pace } = require('../lib/goals');
const { asyncRoute, bad, notFound, clampStr, isNonEmptyString, parseDate } = require('../lib/http');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// Allowed goal icons (slugs, rendered as lucide icons on the frontend — no emoji).
const ICONS = ['target', 'plane', 'home', 'car', 'heart', 'grad', 'rocket', 'piggy', 'gift', 'gem'];

const sanitizeTitle = (t) => {
  const title = clampStr(t, 80);
  if (!isNonEmptyString(title)) throw bad('Goal name is required');
  return title;
};

const serialize = (g) => ({
  ...g,
  progressPct: progressPct(g.savedCents, g.targetCents),
  isComplete: g.savedCents >= g.targetCents,
  pace: pace(g),
});

router.get('/', asyncRoute(async (req, res) => {
  const goals = await prisma.savingsGoal.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } });
  res.json({ goals: goals.map(serialize) });
}));

router.post('/', asyncRoute(async (req, res) => {
  const title = sanitizeTitle(req.body?.title);
  const targetCents = parsePositiveCents(req.body?.targetAmount);
  if (targetCents === null) throw bad('Target amount must be a positive number');
  if (targetCents < 100) throw bad('Target amount must be at least ₹1');
  const icon = ICONS.includes(req.body?.icon) ? req.body.icon : 'target';
  let targetDate = null;
  if (req.body?.targetDate) {
    targetDate = parseDate(req.body.targetDate);
    if (!targetDate) throw bad('Invalid target date');
  }
  const goal = await prisma.savingsGoal.create({ data: { userId: req.user.id, title, targetCents, icon, targetDate } });
  res.status(201).json({ goal: serialize(goal) });
}));

router.put('/:id', asyncRoute(async (req, res) => {
  const existing = await prisma.savingsGoal.findFirst({ where: { id: req.params.id, userId: req.user.id } });
  if (!existing) throw notFound('Goal not found');
  const data = {};
  if (req.body?.title !== undefined) data.title = sanitizeTitle(req.body.title);
  if (req.body?.icon !== undefined && ICONS.includes(req.body.icon)) data.icon = req.body.icon;
  if (req.body?.targetDate !== undefined) data.targetDate = req.body.targetDate ? parseDate(req.body.targetDate) : null;
  if (req.body?.targetAmount !== undefined) {
    const targetCents = parsePositiveCents(req.body.targetAmount);
    if (targetCents === null || targetCents < 100) throw bad('Target amount must be at least ₹1');
    // Target can never drop below what is already saved — otherwise saved > target.
    if (targetCents < existing.savedCents) {
      throw bad(`Target cannot be less than the amount already saved (${format(existing.savedCents)}).`);
    }
    data.targetCents = targetCents;
  }
  const goal = await prisma.savingsGoal.update({ where: { id: existing.id }, data });
  res.json({ goal: serialize(goal) });
}));

/**
 * Allocate (positive amount) or withdraw (negative amount) from a goal.
 * The math is enforced in goals.allocate(): deposits are capped at the remaining
 * amount so a ₹1,000 goal can never hold more than ₹1,000.
 */
router.post('/:id/allocate', asyncRoute(async (req, res) => {
  const raw = toCents(req.body?.amount);
  if (raw === null || raw === 0) throw bad('Enter an amount to add or withdraw');
  const goal = await prisma.savingsGoal.findFirst({ where: { id: req.params.id, userId: req.user.id } });
  if (!goal) throw notFound('Goal not found');

  const result = allocate(goal, raw);
  if (result.error) throw bad(result.error);

  const updated = await prisma.$transaction(async (tx) => {
    const g = await tx.savingsGoal.update({ where: { id: goal.id }, data: { savedCents: result.newSavedCents } });
    await tx.goalContribution.create({ data: { goalId: goal.id, userId: req.user.id, amountCents: result.appliedCents } });
    return g;
  });

  const message = result.capped
    ? result.appliedCents > 0
      ? `Added ₹${format(result.appliedCents)} — only ₹${format(result.remainingBeforeCents)} was left to reach your goal. Goal is now full.`
      : `Withdrew ₹${format(Math.abs(result.appliedCents))} — that was all that was saved.`
    : result.appliedCents > 0
      ? `Added ₹${format(result.appliedCents)} to ${updated.title}.`
      : `Withdrew ₹${format(Math.abs(result.appliedCents))} from ${updated.title}.`;

  res.json({
    goal: serialize(updated),
    appliedCents: result.appliedCents,
    requestedCents: result.requestedCents,
    capped: result.capped,
    message,
  });
}));

router.get('/:id/contributions', asyncRoute(async (req, res) => {
  const goal = await prisma.savingsGoal.findFirst({ where: { id: req.params.id, userId: req.user.id } });
  if (!goal) throw notFound('Goal not found');
  const rows = await prisma.goalContribution.findMany({ where: { goalId: goal.id, userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 100 });
  res.json({ contributions: rows });
}));

router.delete('/:id', asyncRoute(async (req, res) => {
  const deleted = await prisma.savingsGoal.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
  if (deleted.count === 0) throw notFound('Goal not found');
  res.json({ ok: true });
}));

module.exports = router;
