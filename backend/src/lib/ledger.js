// Ledger + budget math. Pure functions, unit-testable.

/** Sum transaction rows (each has amountCents, type, category, date) into totals. */
function summarize(txs, range = {}) {
  const { start = null, end = null } = range;
  let incomeCents = 0;
  let expenseCents = 0;
  const byCategory = {}; // expense totals per category
  const byDay = {}; // ISO date -> { incomeCents, expenseCents }

  for (const t of txs) {
    const d = new Date(t.date);
    if (start && d < start) continue;
    if (end && d > end) continue;
    const amt = Math.round(t.amountCents);
    const day = d.toISOString().slice(0, 10);
    const bucket = (byDay[day] ||= { date: day, incomeCents: 0, expenseCents: 0 });
    if (t.type === 'income') {
      incomeCents += amt;
      bucket.incomeCents += amt;
    } else if (t.type === 'expense') {
      expenseCents += amt;
      bucket.expenseCents += amt;
      byCategory[t.category] = (byCategory[t.category] || 0) + amt;
    }
  }

  return {
    incomeCents,
    expenseCents,
    balanceCents: incomeCents - expenseCents,
    savingsRatePct: incomeCents > 0 ? Math.round(((incomeCents - expenseCents) / incomeCents) * 1000) / 10 : 0,
    byCategory,
    byDay: Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/**
 * Budget status for one category.
 * spentCents counts ONLY expenses in that category within the given period.
 * Returns { limitCents, spentCents, remainingCents, overCents, pct, status }.
 * status: 'none' (no limit) | 'ok' (<80%) | 'watch' (80–100%) | 'over' (>100%) | 'exact' (==100%)
 */
function budgetStatus(limitCents, spentCents) {
  const limit = Number.isInteger(limitCents) && limitCents > 0 ? limitCents : 0;
  const spent = Math.max(0, spentCents || 0);
  if (limit === 0) {
    return { limitCents: 0, spentCents: spent, remainingCents: null, overCents: 0, pct: null, status: 'none' };
  }
  const pct = Math.round((spent / limit) * 1000) / 10;
  const remaining = limit - spent;
  let status = 'ok';
  if (spent > limit) status = 'over';
  else if (spent === limit) status = 'exact';
  else if (pct > 80) status = 'watch';
  return {
    limitCents: limit,
    spentCents: spent,
    remainingCents: remaining,
    overCents: Math.max(0, -remaining),
    pct,
    status,
  };
}

/** Month range [start, end] in local time for a 'YYYY-MM' key; defaults to current month. */
function monthRange(monthKey, now = new Date()) {
  let y, m;
  if (monthKey && /^\d{4}-\d{2}$/.test(monthKey)) {
    [y, m] = monthKey.split('-').map(Number);
  } else {
    y = now.getFullYear();
    m = now.getMonth() + 1;
  }
  const start = new Date(y, m - 1, 1, 0, 0, 0, 0);
  const end = new Date(y, m, 1, 0, 0, 0, 0);
  return { start, end, key: `${y}-${String(m).padStart(2, '0')}` };
}

module.exports = { summarize, budgetStatus, monthRange };
