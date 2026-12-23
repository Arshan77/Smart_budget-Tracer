// Category slugs <-> labels + lucide icons. Emoji are gone; icons carry meaning.
import { Utensils, Home, Car, Sparkles, Zap, Package, MoreHorizontal, Briefcase, TrendingUp, Building2, Gift, Landmark } from 'lucide-react';

export const EXPENSE_CATEGORIES = [
  { slug: 'food', label: 'Food', icon: Utensils, tone: 'amber' },
  { slug: 'housing', label: 'Housing', icon: Home, tone: 'forest' },
  { slug: 'transport', label: 'Transport', icon: Car, tone: 'forest' },
  { slug: 'entertainment', label: 'Entertainment', icon: Sparkles, tone: 'amber' },
  { slug: 'utilities', label: 'Utilities', icon: Zap, tone: 'coral' },
  { slug: 'general', label: 'General', icon: Package, tone: 'forest' },
  { slug: 'other', label: 'Other', icon: MoreHorizontal, tone: 'forest' },
];

export const INCOME_CATEGORIES = [
  { slug: 'salary', label: 'Salary', icon: Briefcase, tone: 'leaf' },
  { slug: 'investment', label: 'Investment', icon: TrendingUp, tone: 'leaf' },
  { slug: 'business', label: 'Business', icon: Building2, tone: 'leaf' },
  { slug: 'gift', label: 'Gift', icon: Gift, tone: 'leaf' },
  { slug: 'other-income', label: 'Other income', icon: Landmark, tone: 'leaf' },
];

export const PAYMENT_METHODS = ['UPI', 'Cash', 'Card', 'Bank'];
export const CATEGORY_CHART_COLORS = ['#D98327', '#4A943E', '#186049', '#ECE8AF', '#C94F3D', '#B86B1B', '#3A7A31'];

const LOOKUP = Object.fromEntries([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((c) => [c.slug, c]));

export const getCategory = (slug) => LOOKUP[slug] || { slug: slug || 'other', label: (slug || 'Other').replace(/-/g, ' '), icon: Package, tone: 'forest' };

/** Normalize a legacy localStorage category like "🍔 Food" to its slug. */
export function legacyCategoryToSlug(raw) {
  const s = String(raw || '').toLowerCase();
  const map = [
    ['food', 'food'], ['housing', 'housing'], ['rent', 'housing'], ['transport', 'transport'],
    ['entertainment', 'entertainment'], ['utilities', 'utilities'], ['general', 'general'],
    ['salary', 'salary'], ['investment', 'investment'], ['business', 'business'],
    ['gift', 'gift'], ['other income', 'other-income'], ['other-income', 'other-income'],
  ];
  for (const [needle, slug] of map) if (s.includes(needle)) return slug;
  return 'other';
}
