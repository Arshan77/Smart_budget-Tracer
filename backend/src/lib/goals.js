// Savings-goal math. Pure functions so they can be unit-tested without a DB.

const { format } = require('./money');

/**
 * Allocate funds to a goal.
 * Rule: the saved amount can never exceed the target and can never go below 0.
 * If a deposit would overshoot the target, only the remaining amount is accepted
 * and `capped: true` is returned so the UI can explain what happened.
 * Returns { error } for invalid input, otherwise { appliedCents, newSavedCents, capped, remainingBeforeCents }.
 */
function allocate(goal, amountCents) {
  if (!goal) return { error: 'Goal not found' };
  if (!Number.isInteger(amountCents) || amountCents === 0) return { error: 'Enter a valid amount' };
  if (!Number.isInteger(goal.targetCents) || goal.targetCents <= 0) return { error: 'Goal target is invalid' };
  if (!Number.isInteger(goal.savedCents) || goal.savedCents < 0) return { error: 'Goal data is invalid' };

  const saved = Math.min(goal.savedCents, goal.targetCents); // defensive clamp for legacy rows
  const remaining = goal.targetCents - saved;

  if (amountCents > 0) {
    if (remaining === 0) {
      return { error: `This goal is already complete — you have saved ${format(saved)} of ${format(goal.targetCents)}.` };
    }
    const applied = Math.min(amountCents, remaining);
    const newSaved = saved + applied;
    return {
      appliedCents: applied,
      newSavedCents: newSaved,
      capped: applied < amountCents,
      remainingBeforeCents: remaining,
      requestedCents: amountCents,
    };
  }

  // withdrawal (negative amount)
  const requested = Math.abs(amountCents);
  const applied = Math.min(requested, saved);
  return {
    appliedCents: -applied,
    newSavedCents: saved - applied,
    capped: applied < requested,
    remainingBeforeCents: remaining,
    requestedCents: amountCents,
  };
}

/** Progress percent 0..100 rounded to 1 decimal. */
function progressPct(savedCents, targetCents) {
  if (!targetCents || targetCents <= 0) return 0;
  const raw = (Math.min(savedCents, targetCents) / targetCents) * 100;
  return Math.round(raw * 10) / 10;
}

/** Days remaining until target date (nullable). Negative/0 when overdue or unset. */
function daysLeft(targetDate, now = new Date()) {
  if (!targetDate) return null;
  const end = new Date(targetDate);
  end.setHours(23, 59, 59, 999);
  return Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
}

/** Suggested daily / monthly saving to hit a target on time. null when impossible or complete. */
function pace(goal, now = new Date()) {
  const remaining = Math.max(0, goal.targetCents - goal.savedCents);
  const d = daysLeft(goal.targetDate, now);
  if (remaining === 0) return { remainingCents: 0, daysLeft: d, dailyCents: 0, monthlyCents: 0 };
  if (d === null || d <= 0) return { remainingCents: remaining, daysLeft: d, dailyCents: null, monthlyCents: null };
  const daily = Math.ceil(remaining / d);
  return { remainingCents: remaining, daysLeft: d, dailyCents: daily, monthlyCents: d >= 30 ? Math.ceil((remaining / d) * 30) : null };
}

module.exports = { allocate, progressPct, daysLeft, pace };
