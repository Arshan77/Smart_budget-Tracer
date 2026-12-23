// Unit tests for the pure math (no DB needed). Run: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { toCents, parsePositiveCents } = require('../src/lib/money');
const { allocate, progressPct, pace } = require('../src/lib/goals');
const { summarize, budgetStatus } = require('../src/lib/ledger');

test('toCents avoids float drift', () => {
  assert.equal(toCents(19.99), 1999);
  assert.equal(toCents('0.1'), 10);
  assert.equal(toCents(0.1 + 0.2), 30);
  assert.equal(toCents('abc'), null);
  assert.equal(toCents(NaN), null);
  assert.equal(toCents(Infinity), null);
  assert.equal(toCents(-5), -500);
});

test('parsePositiveCents rejects zero, negatives and junk', () => {
  assert.equal(parsePositiveCents(0), null);
  assert.equal(parsePositiveCents(-10), null);
  assert.equal(parsePositiveCents(''), null);
  assert.equal(parsePositiveCents('12.345'), 1235); // rounds to paise
  assert.equal(parsePositiveCents(1_000_000), 100_000_000);
});

test('goal 1000: adding more than the target is capped at 1000', () => {
  const goal = { targetCents: 100000, savedCents: 0 };
  const r = allocate(goal, 150000); // try to add ₹1500 to a ₹1000 goal
  assert.equal(r.appliedCents, 100000);
  assert.equal(r.newSavedCents, 100000);
  assert.equal(r.capped, true);
});

test('goal partial: saving the last bit fills exactly', () => {
  const goal = { targetCents: 100000, savedCents: 95000 };
  const r = allocate(goal, 20000);
  assert.equal(r.appliedCents, 5000);
  assert.equal(r.newSavedCents, 100000);
  assert.equal(r.capped, true);
});

test('goal already complete rejects further deposits', () => {
  const goal = { targetCents: 100000, savedCents: 100000 };
  const r = allocate(goal, 100);
  assert.match(r.error, /already complete/i);
});

test('goal withdrawal cannot go below zero', () => {
  const goal = { targetCents: 100000, savedCents: 30000 };
  const r = allocate(goal, -50000);
  assert.equal(r.appliedCents, -30000);
  assert.equal(r.newSavedCents, 0);
  assert.equal(r.capped, true);
});

test('goal deposit below remaining is applied in full', () => {
  const goal = { targetCents: 100000, savedCents: 10000 };
  const r = allocate(goal, 25000);
  assert.equal(r.appliedCents, 25000);
  assert.equal(r.newSavedCents, 35000);
  assert.equal(r.capped, false);
});

test('goal allocation rejects zero / invalid', () => {
  assert.ok(allocate({ targetCents: 1000, savedCents: 0 }, 0).error);
  assert.ok(allocate({ targetCents: 1000, savedCents: 0 }, NaN).error);
});

test('progressPct clamps and handles zero target', () => {
  assert.equal(progressPct(50000, 100000), 50);
  assert.equal(progressPct(150000, 100000), 100);
  assert.equal(progressPct(0, 0), 0);
  assert.equal(progressPct(33333, 100000), 33.3);
});

test('pace suggests daily amount, null when overdue', () => {
  const now = new Date('2026-12-01T00:00:00');
  const p = pace({ targetCents: 100000, savedCents: 40000, targetDate: new Date('2026-12-11T00:00:00') }, now);
  assert.equal(p.remainingCents, 60000);
  assert.equal(p.daysLeft, 11); // until end of Dec 11
  assert.equal(p.dailyCents, Math.ceil(60000 / 11));
  const overdue = pace({ targetCents: 100000, savedCents: 0, targetDate: new Date('2026-11-01T00:00:00') }, now);
  assert.equal(overdue.dailyCents, null);
});

test('ledger summarize: balance is income minus expenses, category totals', () => {
  const txs = [
    { amountCents: 500000, type: 'income', category: 'salary', date: new Date('2026-12-01') },
    { amountCents: 120000, type: 'expense', category: 'food', date: new Date('2026-12-02') },
    { amountCents: 30000, type: 'expense', category: 'food', date: new Date('2026-12-03') },
    { amountCents: 50000, type: 'expense', category: 'transport', date: new Date('2026-12-04') },
  ];
  const s = summarize(txs);
  assert.equal(s.incomeCents, 500000);
  assert.equal(s.expenseCents, 200000);
  assert.equal(s.balanceCents, 300000);
  assert.equal(s.byCategory.food, 150000);
  assert.equal(s.byCategory.transport, 50000);
  assert.equal(s.savingsRatePct, 60);
  assert.equal(s.byDay.length, 4);
});

test('ledger summarize range filters', () => {
  const txs = [
    { amountCents: 10000, type: 'expense', category: 'food', date: new Date('2026-11-01') },
    { amountCents: 20000, type: 'expense', category: 'food', date: new Date('2026-12-15') },
  ];
  const s = summarize(txs, { start: new Date('2026-12-01'), end: new Date('2026-12-31') });
  assert.equal(s.expenseCents, 20000);
  assert.equal(s.byCategory.food, 20000);
});

test('budgetStatus: ok / watch / exact / over / none', () => {
  assert.equal(budgetStatus(0, 5000).status, 'none');
  assert.equal(budgetStatus(10000, 5000).status, 'ok');
  assert.equal(budgetStatus(10000, 8500).status, 'watch');
  assert.equal(budgetStatus(10000, 10000).status, 'exact');
  const over = budgetStatus(10000, 12500);
  assert.equal(over.status, 'over');
  assert.equal(over.overCents, 2500);
  assert.equal(over.remainingCents, -2500);
});
