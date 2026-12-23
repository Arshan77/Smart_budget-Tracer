// Savings goal icons (replaces the old emoji picker).
import { Target, Plane, Home, Car, Heart, GraduationCap, Rocket, PiggyBank, Gift, Gem } from 'lucide-react';

export const GOAL_ICONS = [
  { slug: 'target', label: 'Goal', icon: Target, tone: 'amber' },
  { slug: 'plane', label: 'Travel', icon: Plane, tone: 'amber' },
  { slug: 'home', label: 'Home', icon: Home, tone: 'leaf' },
  { slug: 'car', label: 'Vehicle', icon: Car, tone: 'forest' },
  { slug: 'heart', label: 'Health', icon: Heart, tone: 'coral' },
  { slug: 'grad', label: 'Education', icon: GraduationCap, tone: 'amber' },
  { slug: 'rocket', label: 'Startup', icon: Rocket, tone: 'leaf' },
  { slug: 'piggy', label: 'Savings', icon: PiggyBank, tone: 'leaf' },
  { slug: 'gift', label: 'Gift', icon: Gift, tone: 'coral' },
  { slug: 'gem', label: 'Luxury', icon: Gem, tone: 'forest' },
];

const MAP = Object.fromEntries(GOAL_ICONS.map((g) => [g.slug, g]));
export const getGoalIcon = (slug) => MAP[slug] || MAP.target;
