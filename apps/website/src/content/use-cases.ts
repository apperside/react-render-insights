import type { LucideIcon } from 'lucide-react';
import { Turtle, RefreshCw, HelpCircle, Zap } from 'lucide-react';

export interface UseCase {
  icon: LucideIcon;
  color: string;
  title: string;
  problem: string;
  solution: string;
  before: string;
  after: string;
  gradient: string;
  border: string;
}

export const USE_CASES: readonly UseCase[] = [
  {
    icon: Turtle,
    color: 'from-orange-500 to-red-500',
    title: 'My App Is Slow',
    problem: 'List of 100 items re-renders on every keystroke',
    solution: 'See green highlights → wrap list in React.memo',
    before: 'Hours debugging',
    after: 'Minutes to fix',
    gradient: 'from-orange-950/30 to-slate-900/50',
    border: 'border-orange-900/50',
  },
  {
    icon: RefreshCw,
    color: 'from-purple-500 to-pink-500',
    title: 'Infinite Re-render Loop',
    problem: 'useEffect keeps triggering, browser freezes',
    solution: 'See dependency changes in real-time, identify the culprit hook',
    before: 'Hours searching',
    after: 'Minutes to solve',
    gradient: 'from-purple-950/30 to-slate-900/50',
    border: 'border-purple-900/50',
  },
  {
    icon: HelpCircle,
    color: 'from-cyan-500 to-blue-500',
    title: 'Why Did This Render?',
    problem: 'Component renders but nothing seems to have changed',
    solution: 'Discover parent re-render causing unnecessary child updates',
    before: 'Confused',
    after: 'Understood instantly',
    gradient: 'from-cyan-950/30 to-slate-900/50',
    border: 'border-cyan-900/50',
  },
  {
    icon: Zap,
    color: 'from-yellow-500 to-orange-500',
    title: 'Performance Optimization',
    problem: "Need to optimize for production but don't know where to start",
    solution: 'Visual timeline shows expensive renders, prioritize optimizations',
    before: 'Guessing blindly',
    after: 'Data-driven fixes',
    gradient: 'from-yellow-950/30 to-slate-900/50',
    border: 'border-yellow-900/50',
  },
] as const;
