import { memo } from 'react';
import { Card } from '../ui/card';

export interface DemoIssue {
  /** Bolded lead-in (component or concept name); omitted for plain items */
  strong?: string;
  /** Rest of the line, INCLUDING its leading space or ' - ' separator */
  text: string;
}

interface PerformanceIssuesCardProps {
  issues: readonly DemoIssue[];
  footer: string;
}

/**
 * The red "Performance Issues in This Demo" card shown under each demo.
 * Memoized with module-static props so it never re-renders during demo
 * interaction (and thus never shows up in the library's highlights).
 */
export const PerformanceIssuesCard = memo(function PerformanceIssuesCard({
  issues,
  footer,
}: PerformanceIssuesCardProps) {
  return (
    <Card className="p-6 bg-red-500/10 border-red-500/20">
      <h3 className="text-lg mb-2 text-red-400">Performance Issues in This Demo</h3>
      <ul className="space-y-2 text-sm text-slate-300">
        {issues.map((issue) => (
          <li key={issue.text}>
            • {issue.strong && <strong>{issue.strong}</strong>}
            {issue.text}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-slate-400">{footer}</p>
    </Card>
  );
});
