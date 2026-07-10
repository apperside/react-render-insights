import type { LucideIcon } from 'lucide-react';
import {
  Eye,
  Tag,
  GitCompare,
  MousePointerClick,
  Zap,
  Palette,
  Activity,
  ShieldCheck,
} from 'lucide-react';

export interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
  color: string;
  demo?: string;
}

export const FEATURES: readonly Feature[] = [
  {
    icon: Eye,
    title: 'Visual Render Highlights',
    description:
      'Components flash with color-coded borders when they render. See exactly when and why components update in real-time.',
    color: 'from-indigo-500 to-blue-500',
    demo: '🔴 🔵 🟡 🟢',
  },
  {
    icon: Tag,
    title: 'Real Hook Names',
    description:
      'See "cartItems", "isLoading", "user" instead of "Hook 0", "Hook 1", "Hook 2". Finally, meaningful labels that actually help.',
    color: 'from-purple-500 to-pink-500',
    demo: 'cartItems ✓',
  },
  {
    icon: GitCompare,
    title: 'What Changed Tracker',
    description:
      'Complete before/after diff for every change. State: score 250 → 260. Prop: user.name changed. Know exactly what triggered the render.',
    color: 'from-cyan-500 to-teal-500',
    demo: '250 → 260',
  },
  {
    icon: MousePointerClick,
    title: 'IDE Integration',
    description:
      'Click any component to jump directly to its source code in your IDE. Opens at the exact line. Zero friction debugging.',
    color: 'from-yellow-500 to-orange-500',
    demo: '→ VSCode',
  },
  {
    icon: Zap,
    title: 'Zero Production Impact',
    description:
      'Automatically disabled in production builds. Lightweight Babel plugin with minimal overhead. Debug freely without worry.',
    color: 'from-green-500 to-emerald-500',
    demo: 'Auto ✓',
  },
  {
    icon: Palette,
    title: 'Color-Coded Intelligence',
    description:
      'Red = Hooks. Teal = Props. Yellow = Class State. Green = Parent. The color tells you the fix. Optimize with confidence.',
    color: 'from-red-500 to-rose-500',
    demo: '🎨 Smart',
  },
  {
    icon: Activity,
    title: 'Render Timeline',
    description:
      'See every render cycle with detailed breakdowns. Track performance patterns over time. Perfect for optimization work.',
    color: 'from-violet-500 to-purple-500',
    demo: '📊 Track',
  },
  {
    icon: ShieldCheck,
    title: 'Parent Re-render Detection',
    description:
      "Instantly identify unnecessary re-renders caused by parent updates. Wrap in React.memo with confidence knowing it'll help.",
    color: 'from-fuchsia-500 to-pink-500',
    demo: '🟢 Detect',
  },
] as const;
