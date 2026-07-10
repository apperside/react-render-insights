import type { LucideIcon } from 'lucide-react';
import { Activity, CheckSquare, Layers } from 'lucide-react';

export interface DemoEntry {
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
  path: '/examples/counter' | '/examples/todo' | '/examples/complex';
  issues: readonly string[];
}

export const DEMOS: readonly DemoEntry[] = [
  {
    title: 'Counter Demo',
    description:
      'Simple counter with unnecessary re-renders, inline functions, and expensive calculations.',
    icon: Activity,
    color: 'from-indigo-500 to-blue-500',
    path: '/examples/counter',
    issues: ['Static components re-rendering', 'Inline function creation', 'No memoization'],
  },
  {
    title: 'Todo List Demo',
    description: 'Todo app with list rendering issues, filter operations, and sibling re-renders.',
    icon: CheckSquare,
    color: 'from-purple-500 to-pink-500',
    path: '/examples/todo',
    issues: ['List items re-rendering', 'Expensive filters', 'Prop drilling'],
  },
  {
    title: 'Complex Dashboard',
    description:
      'Analytics dashboard demonstrating React Context performance issues and deep component nesting.',
    icon: Layers,
    color: 'from-orange-500 to-red-500',
    path: '/examples/complex',
    issues: ['React Context re-renders', 'Deep component tree', 'Context value creation'],
  },
] as const;
