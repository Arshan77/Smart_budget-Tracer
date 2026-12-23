// Categories are slugs, not emoji. Icons are mapped in the frontend.
// Legacy emoji-prefixed categories from the old localStorage app are normalized by slug.

const EXPENSE = [
  'food', 'housing', 'transport', 'entertainment', 'utilities', 'general', 'other',
];

const INCOME = [
  'salary', 'investment', 'business', 'gift', 'other-income',
];

const PAYMENT_METHODS = ['UPI', 'Cash', 'Card', 'Bank'];

module.exports = { EXPENSE, INCOME, PAYMENT_METHODS };
