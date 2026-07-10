export interface ComparisonRow {
  name: string;
  ours: boolean;
  devtools: boolean;
  why: boolean;
  important: boolean;
}

export const COMPARISON_ROWS: readonly ComparisonRow[] = [
  { name: 'Real Hook Names', ours: true, devtools: false, why: false, important: true },
  {
    name: 'IDE Navigation (Click to Source)',
    ours: true,
    devtools: false,
    why: false,
    important: true,
  },
  { name: 'Visual Render Highlights', ours: true, devtools: false, why: false, important: true },
  { name: 'Color-Coded Intelligence', ours: true, devtools: false, why: false, important: true },
  { name: 'Before/After Value Diff', ours: true, devtools: false, why: true, important: false },
  { name: 'Props Tracking', ours: true, devtools: true, why: true, important: false },
  { name: 'State Tracking', ours: true, devtools: true, why: true, important: false },
  { name: 'Context Tracking', ours: true, devtools: false, why: true, important: false },
  { name: 'Hook Dependencies', ours: true, devtools: false, why: true, important: false },
  { name: 'Parent Re-render Detection', ours: true, devtools: false, why: true, important: false },
  { name: 'Render Timeline', ours: true, devtools: false, why: false, important: false },
  { name: 'Production Auto-Disable', ours: true, devtools: false, why: false, important: false },
  { name: 'Minimal Configuration', ours: true, devtools: true, why: false, important: false },
  { name: 'Dev-Only (No Prod Impact)', ours: true, devtools: true, why: false, important: false },
];

export interface SellingPoint {
  title: string;
  description: string;
  color: string;
}

export const SELLING_POINTS: readonly SellingPoint[] = [
  {
    title: 'Real Variable Names',
    description: 'The ONLY tool that shows actual hook names like "cartItems" instead of "Hook 0"',
    color: 'from-indigo-500 to-purple-500',
  },
  {
    title: 'Visual Intelligence',
    description: 'Color-coded highlights guide optimization decisions instantly',
    color: 'from-cyan-500 to-teal-500',
  },
  {
    title: 'Click to Source',
    description: 'IDE integration opens your code at the exact line. Zero friction debugging.',
    color: 'from-pink-500 to-rose-500',
  },
];
