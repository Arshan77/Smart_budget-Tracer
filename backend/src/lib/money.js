// Money math lives here. All amounts are integer paise (cents) so sums,
// comparisons and budget/goal limits never suffer floating point drift.

const MAX_AMOUNT_CENTS = 1_000_000_000_000; // ₹1,00,00,00,000 — sane upper bound

/** Parse a rupee amount (number or numeric string) into integer paise. Returns null if invalid. */
function toCents(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n)) return null;
  const cents = Math.round(n * 100);
  if (!Number.isSafeInteger(cents) || Math.abs(cents) > MAX_AMOUNT_CENTS) return null;
  return cents;
}

/** Parse a strictly positive rupee amount. */
function parsePositiveCents(value) {
  const cents = toCents(value);
  if (cents === null || cents <= 0) return null;
  return cents;
}

const format = (cents) => (cents / 100).toFixed(2);

module.exports = { toCents, parsePositiveCents, format, MAX_AMOUNT_CENTS };
