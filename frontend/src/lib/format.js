// Display helpers. All amounts arrive from the API as integer paise (cents).
const inr = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inr0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** paise -> "₹1,24,850.00" (or without decimals) */
export function fmtINR(cents, { decimals = true, sign = false } = {}) {
  const n = (cents || 0) / 100;
  const abs = decimals ? inr.format(Math.abs(n)) : inr0.format(Math.abs(n));
  const neg = n < 0;
  const prefix = neg ? '−' : sign && n > 0 ? '+' : '';
  return `${prefix}₹${abs}`;
}

/** paise -> input value string "1234.50" */
export const centsToInput = (cents) => ((cents || 0) / 100).toFixed(2);

/** Date -> "Dec 22, 2026" */
export const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });

/** Date -> "2026-12-22" for <input type=date> */
export const toDateInput = (d) => {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

export const initials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (name.trim().slice(0, 2) || 'SS').toUpperCase();
};

export const humanize = (slug = '') => slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
